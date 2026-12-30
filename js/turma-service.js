/**
 * Serviço de Turma / Grupos Privados, Ranking Semanal, Desafio Relâmpago,
 * Banco Colaborativo e Moderação Admin.
 */
import { getCurrentUser, initSupabase } from './supabase-client.js';

async function requireSb() {
  const sb = await initSupabase();
  if (!sb) throw new Error('Conecte o Supabase para usar recursos de turma.');
  const user = await getCurrentUser();
  if (!user) throw new Error('Entre na sua conta para acessar sua turma.');
  return { sb, user };
}

export async function listMyGroups() {
  const { sb, user } = await requireSb();
  const { data, error } = await sb
    .from('group_members')
    .select('group_id, member_role, study_groups ( id, name, invite_code, weekly_questions_goal, created_by )')
    .eq('user_id', user.id);
  if (error) throw error;
  return (data || [])
    .filter((row) => row.study_groups)
    .map((row) => ({
      ...row.study_groups,
      member_role: row.member_role
    }));
}

export async function createGroup(name, weeklyGoal = 600) {
  const { sb } = await requireSb();
  const { data, error } = await sb.rpc('create_study_group', {
    p_name: name,
    p_weekly_goal: Number(weeklyGoal || 600)
  });
  if (error) throw error;
  return data;
}

export async function joinGroupByCode(code) {
  const { sb } = await requireSb();
  const { data, error } = await sb.rpc('join_group_by_code', {
    p_code: String(code || '').trim().toUpperCase()
  });
  if (error) throw error;
  return data;
}

export async function leaveGroup(groupId) {
  const { sb, user } = await requireSb();
  const { error } = await sb.from('group_members').delete().eq('group_id', groupId).eq('user_id', user.id);
  if (error) throw error;
}

export async function getWeeklyRanking(groupId) {
  const { sb } = await requireSb();
  const { data, error } = await sb.rpc('get_group_weekly_ranking', { p_group_id: groupId });
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

export async function getCollectiveProgress(groupId) {
  const { sb } = await requireSb();
  const { data, error } = await sb.rpc('get_group_collective_progress', { p_group_id: groupId });
  if (error) throw error;
  return Array.isArray(data) ? data[0] : data;
}

export async function listSharedQuestions(groupId, includeFlagged = false) {
  const { sb } = await requireSb();
  let query = sb
    .from('shared_questions')
    .select('id, group_id, author_id, subject_id, subject, difficulty, law_ref, statement, options, answer_index, explanation, upvotes, report_count, status, created_at')
    .eq('group_id', groupId)
    .order('upvotes', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(60);
  if (!includeFlagged) query = query.eq('status', 'active');
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function publishSharedQuestion(groupId, q) {
  const { sb, user } = await requireSb();
  const { data, error } = await sb.from('shared_questions').insert({
    group_id: groupId,
    author_id: user.id,
    subject_id: q.subjectId || 'lei13022',
    subject: q.subject || 'Geral',
    difficulty: q.difficulty || 'Média',
    law_ref: q.lawRef || '',
    statement: q.statement,
    options: q.options,
    answer_index: Number(q.answerIndex),
    explanation: q.explanation || '',
    status: 'active'
  }).select('id').single();
  if (error) throw error;
  return data;
}

export async function listSharedFlashcards(groupId, includeFlagged = false) {
  const { sb } = await requireSb();
  let query = sb
    .from('shared_flashcards')
    .select('id, group_id, author_id, subject_id, subject, front, back, upvotes, report_count, status, created_at')
    .eq('group_id', groupId)
    .order('upvotes', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(60);
  if (!includeFlagged) query = query.eq('status', 'active');
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function publishSharedFlashcard(groupId, fc) {
  const { sb, user } = await requireSb();
  const { data, error } = await sb.from('shared_flashcards').insert({
    group_id: groupId,
    author_id: user.id,
    subject_id: fc.subjectId || 'port',
    subject: fc.subject || 'Geral',
    front: fc.front,
    back: fc.back,
    status: 'active'
  }).select('id').single();
  if (error) throw error;
  return data;
}

export async function voteSharedContent(contentType, contentId, voteType, reason = '') {
  const { sb } = await requireSb();
  const { data, error } = await sb.rpc('vote_shared_content', {
    p_content_type: contentType,
    p_content_id: contentId,
    p_vote_type: voteType,
    p_reason: reason
  });
  if (error) throw error;
  return data;
}

export async function listGroupChallenges(groupId) {
  const { sb, user } = await requireSb();
  const { data, error } = await sb
    .from('group_challenges')
    .select('id, group_id, title, week_start, week_end, questions_snapshot, status, created_at')
    .eq('group_id', groupId)
    .order('created_at', { ascending: false })
    .limit(8);
  if (error) throw error;

  const ids = (data || []).map((c) => c.id);
  let myAttempts = {};
  if (ids.length > 0) {
    const { data: att } = await sb
      .from('challenge_attempts')
      .select('challenge_id, correct, total, duration_sec')
      .eq('user_id', user.id)
      .in('challenge_id', ids);
    (att || []).forEach((a) => { myAttempts[a.challenge_id] = a; });
  }
  return (data || []).map((c) => ({ ...c, myAttempt: myAttempts[c.id] || null }));
}

export async function createWeeklyChallenge(groupId, title, questions) {
  const { sb, user } = await requireSb();
  const snapshot = questions.slice(0, 10).map((q) => ({
    id: q.id,
    subjectId: q.subjectId || 'lei13022',
    subject: q.subject || 'Geral',
    lawRef: q.lawRef || q.law_ref || '',
    statement: q.statement,
    options: q.options,
    answerIndex: Number(q.answerIndex ?? q.answer_index ?? 0),
    explanation: q.explanation || ''
  }));
  const { data, error } = await sb.from('group_challenges').insert({
    group_id: groupId,
    title: title || 'Desafio semanal da turma',
    questions_snapshot: snapshot,
    created_by: user.id,
    status: 'active'
  }).select('*').single();
  if (error) throw error;
  return data;
}

export async function submitChallengeAttempt(challengeId, { correct, total, durationSec, answers }) {
  const { sb, user } = await requireSb();
  const { data, error } = await sb.from('challenge_attempts').insert({
    challenge_id: challengeId,
    user_id: user.id,
    correct,
    total,
    duration_sec: Math.round(durationSec),
    answers: answers || {}
  }).select('*').single();
  if (error) throw error;
  return data;
}

export async function getChallengeLeaderboard(challengeId) {
  const { sb } = await requireSb();
  const { data, error } = await sb.rpc('get_challenge_leaderboard', { p_challenge_id: challengeId });
  if (error) throw error;
  return data || [];
}

// --- Funcoes Administrativas ---
export async function listFlaggedContentAdmin() {
  const { sb } = await requireSb();
  const [{ data: qs }, { data: fcs }] = await Promise.all([
    sb.from('shared_questions').select('id, subject, statement, report_count, status, group_id').in('status', ['flagged', 'hidden']).order('report_count', { ascending: false }).limit(30),
    sb.from('shared_flashcards').select('id, subject, front, report_count, status, group_id').in('status', ['flagged', 'hidden']).order('report_count', { ascending: false }).limit(30)
  ]);
  return { questions: qs || [], flashcards: fcs || [] };
}

export async function moderateSharedContent(contentType, contentId, status) {
  const { sb } = await requireSb();
  const tbl = contentType === 'question' ? 'shared_questions' : 'shared_flashcards';
  const { error } = await sb.from(tbl).update({ status }).eq('id', contentId);
  if (error) throw error;
}

export async function listAnnouncementsAdmin() {
  const { sb } = await requireSb();
  const { data, error } = await sb.from('announcements').select('*').order('created_at', { ascending: false }).limit(20);
  if (error) throw error;
  return data || [];
}

export async function publishAnnouncement({ title, body, level = 'info' }) {
  const { sb, user } = await requireSb();
  const { data, error } = await sb.from('announcements').insert({
    title,
    body,
    level,
    active: true,
    created_by: user.id
  }).select('*').single();
  if (error) throw error;
  return data;
}

export async function toggleAnnouncement(id, active) {
  const { sb } = await requireSb();
  const { error } = await sb.from('announcements').update({ active }).eq('id', id);
  if (error) throw error;
}

export async function getAdminAIUsage() {
  const { sb } = await requireSb();
  const { data, error } = await sb.rpc('get_admin_ai_usage_summary');
  if (error) throw error;
  return data;
}
