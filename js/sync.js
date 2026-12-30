/**
 * Sincronização Local-First + Nuvem (Supabase) com debounce e fila offline.
 */
import { isSupabaseConfigured } from './config.js';
import { getCurrentUser, getSupabaseClient, initSupabase } from './supabase-client.js';
import { getPendingSyncFlag, sanitizeStateForBackup, setPendingSyncFlag } from './storage.js';
import { getInitials } from './ui.js';

let syncStatus = isSupabaseConfigured() ? 'local' : 'local'; // 'local' | 'synced' | 'syncing' | 'pending' | 'error'
let syncTimer = null;
let lastSyncError = '';
const syncListeners = new Set();

export function getSyncStatus() {
  return { status: syncStatus, error: lastSyncError };
}

export function subscribeSync(fn) {
  syncListeners.add(fn);
  return () => syncListeners.delete(fn);
}

function setSyncStatus(status, error = '') {
  syncStatus = status;
  lastSyncError = error;
  syncListeners.forEach((fn) => fn({ status, error }));
}

export function markSyncLocal() {
  setPendingSyncFlag(false);
  setSyncStatus('local');
}

export function scheduleCloudSync(state) {
  if (!isSupabaseConfigured()) {
    setSyncStatus('local');
    return;
  }
  setPendingSyncFlag(true);
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    setSyncStatus('pending');
    return;
  }
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    pushStateToCloud(state).catch(() => {});
  }, 1500);
}

export async function pushStateToCloud(state) {
  const sb = await initSupabase();
  const user = await getCurrentUser();
  if (!sb || !user) {
    setSyncStatus('local');
    return false;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    setPendingSyncFlag(true);
    setSyncStatus('pending');
    return false;
  }

  setSyncStatus('syncing');
  try {
    const cleanState = sanitizeStateForBackup(state);
    const displayName = (state.profile?.name || user.email?.split('@')[0] || 'Candidato').trim();
    const initials = getInitials(displayName);

    // 1. Atualiza perfil publico (sem tocar em role)
    await sb.from('profiles').update({
      display_name: displayName,
      initials,
      target_exam: state.profile?.targetExam || 'ambos',
      banca: state.dailyConfig?.banca || 'geral',
      routine_config: {
        workLabel: state.profile?.workLabel || 'Trabalho',
        tafDays: state.dailyConfig?.tafDays || [1, 3, 5],
        studyWindow: state.dailyConfig?.studyWindow || 'quebrado'
      }
    }).eq('id', user.id);

    // 2. Salva user_state
    const { error: stateErr } = await sb.from('user_state').upsert({
      user_id: user.id,
      schema_version: 3,
      state_json: cleanState
    }, { onConflict: 'user_id' });
    if (stateErr) throw stateErr;

    // 3. Upsert dos logs diarios recentes (ultimos 14 dias ativos)
    const dates = Object.keys(state.activityLog || {}).sort().slice(-14);
    if (dates.length > 0) {
      const rows = dates.map((d) => {
        const log = state.activityLog[d] || {};
        const questions = Math.max(0, Math.min(1000, Math.round(log.questions || 0)));
        const correct = Math.max(0, Math.min(questions, Math.round(log.correct || 0)));
        return {
          user_id: user.id,
          log_date: d,
          minutes: Math.max(0, Math.min(1440, Math.round(log.minutes || 0))),
          questions,
          correct,
          cards: Math.max(0, Math.min(1000, Math.round(log.cards || 0))),
          taf_sessions: Math.max(0, Math.min(10, Math.round(log.taf || 0)))
        };
      });
      await sb.from('study_logs').upsert(rows, { onConflict: 'user_id,log_date' });
    }

    setPendingSyncFlag(false);
    setSyncStatus('synced');
    return true;
  } catch (err) {
    console.warn('Falha na sincronização:', err?.message || err);
    setPendingSyncFlag(true);
    setSyncStatus('pending', err?.message || 'Erro de rede');
    return false;
  }
}

export async function pullRemoteBundle(userId) {
  const sb = await initSupabase();
  if (!sb || !userId) return null;

  const [{ data: stateRow }, { data: profileRow }] = await Promise.all([
    sb.from('user_state').select('state_json, updated_at').eq('user_id', userId).maybeSingle(),
    sb.from('profiles').select('id, display_name, initials, target_exam, banca, role').eq('id', userId).maybeSingle()
  ]);

  return {
    remoteState: stateRow?.state_json || null,
    remoteUpdatedAt: stateRow?.updated_at || null,
    profile: profileRow || null
  };
}

export async function fetchActiveAnnouncements() {
  const sb = getSupabaseClient();
  if (!sb) return [];
  try {
    const { data } = await sb
      .from('announcements')
      .select('id, title, body, level, created_at')
      .eq('active', true)
      .order('created_at', { ascending: false })
      .limit(3);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function fetchMyAIQuota(limitDefault = 20) {
  const sb = await initSupabase();
  const user = await getCurrentUser();
  if (!sb || !user) return null;
  try {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const { count } = await sb
      .from('ai_usage_logs')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .gte('created_at', startOfDay.toISOString());
    const used = count || 0;
    return { used, limit: limitDefault, remaining: Math.max(0, limitDefault - used) };
  } catch {
    return null;
  }
}

export async function saveAIConversation(state) {
  const sb = await initSupabase();
  const user = await getCurrentUser();
  if (!sb || !user) return null;
  const msgs = (state.ai?.chatHistory || []).slice(-24);
  if (msgs.length === 0) return null;
  const title = String(msgs.find((m) => m.role === 'user')?.text || 'Conversa Mentor GCM').slice(0, 60);

  if (state.cloud?.activeConversationId) {
    await sb.from('ai_conversations')
      .update({ title, messages: msgs })
      .eq('id', state.cloud.activeConversationId)
      .eq('user_id', user.id);
    return state.cloud.activeConversationId;
  }
  const { data } = await sb.from('ai_conversations')
    .insert({ user_id: user.id, title, messages: msgs })
    .select('id')
    .single();
  return data?.id || null;
}

export async function listAIConversations() {
  const sb = await initSupabase();
  const user = await getCurrentUser();
  if (!sb || !user) return [];
  const { data } = await sb
    .from('ai_conversations')
    .select('id, title, messages, updated_at')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })
    .limit(12);
  return Array.isArray(data) ? data : [];
}

export async function deleteAccountAndData() {
  const sb = await initSupabase();
  if (!sb) throw new Error('Supabase não configurado.');
  const { error } = await sb.rpc('delete_my_account_data');
  if (error) throw error;
}

export function attachOnlineSyncListener(getStateFn) {
  if (typeof window === 'undefined') return;
  window.addEventListener('online', () => {
    if (getPendingSyncFlag() && isSupabaseConfigured()) {
      pushStateToCloud(getStateFn()).catch(() => {});
    }
  });
  window.addEventListener('offline', () => {
    if (isSupabaseConfigured()) setSyncStatus('pending');
  });
}
