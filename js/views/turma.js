/**
 * Turma / Grupos Privados, Ranking Semanal Justo, Meta Coletiva,
 * Desafio Relâmpago (1 tentativa oficial) e Banco Colaborativo com Curadoria.
 */
import { isSupabaseConfigured } from '../config.js';
import { icon } from '../icons.js';
import { mergeContentPack, getPendingInviteCode, setPendingInviteCode } from '../storage.js';
import { getState, logActivity, updateState } from '../state.js';
import {
  createGroup,
  createWeeklyChallenge,
  getChallengeLeaderboard,
  getCollectiveProgress,
  getWeeklyRanking,
  joinGroupByCode,
  leaveGroup,
  listGroupChallenges,
  listMyGroups,
  listSharedFlashcards,
  listSharedQuestions,
  submitChallengeAttempt,
  voteSharedContent
} from '../turma-service.js';
import { confirmDialog, copyToClipboard, escapeHtml, formatMinutesHuman, formatTimerClock, renderSkeletonRows, showToast } from '../ui.js';

let turmaState = {
  loaded: false,
  loading: false,
  error: '',
  groups: [],
  activeGroupId: null,
  ranking: [],
  collective: null,
  challenges: [],
  sharedQuestions: [],
  sharedFlashcards: [],
  subView: 'ranking', // 'ranking' | 'desafio' | 'banco_q' | 'banco_fc'
  activeChallengeRun: null,
  challengeLeaderboard: null
};

async function loadTurmaData(container, state, ctx) {
  turmaState.loading = true;
  turmaState.error = '';
  drawTurma(container, state, ctx);

  try {
    const groups = await listMyGroups();
    turmaState.groups = groups;
    const savedId = state.cloud?.activeGroupId;
    const active = groups.find((g) => g.id === savedId) || groups[0] || null;
    turmaState.activeGroupId = active?.id || null;

    if (active) {
      updateState((s) => { s.cloud.activeGroupId = active.id; }, { save: true, render: false });
      const [ranking, collective, challenges, sq, sfc] = await Promise.all([
        getWeeklyRanking(active.id),
        getCollectiveProgress(active.id),
        listGroupChallenges(active.id),
        listSharedQuestions(active.id, active.member_role !== 'member' || state.cloud?.role === 'admin'),
        listSharedFlashcards(active.id, active.member_role !== 'member' || state.cloud?.role === 'admin')
      ]);
      turmaState.ranking = ranking;
      turmaState.collective = collective;
      turmaState.challenges = challenges;
      turmaState.sharedQuestions = sq;
      turmaState.sharedFlashcards = sfc;
    }
    turmaState.loaded = true;
  } catch (err) {
    turmaState.error = err?.message || 'Erro ao carregar dados da turma.';
  } finally {
    turmaState.loading = false;
    drawTurma(container, getState(), ctx);
  }
}

function drawChallengeRunner(container, state, ctx) {
  const run = turmaState.activeChallengeRun;
  const q = run.questions[run.idx];
  const letters = ['A', 'B', 'C', 'D'];
  const picked = run.answers[q.id || run.idx];
  const elapsed = Math.floor((Date.now() - run.startedAt) / 1000);

  container.innerHTML = `
    <div class="stack-md">
      <div class="panel panel-tight row-between" style="flex-wrap:wrap">
        <div class="row" style="gap:8px">
          <span class="tag tag-accent">Desafio oficial · 1 tentativa</span>
          <span class="num text-xs">Questão ${run.idx + 1}/${run.questions.length}</span>
        </div>
        <div class="row" style="gap:8px">
          <span class="num text-xs text-muted">${formatTimerClock(elapsed)}</span>
          <button type="button" class="btn btn-sm btn-ghost" id="ch-cancel">Sair</button>
        </div>
      </div>

      <div class="panel">
        <p class="prose-read text-sm font-medium" style="margin:0 0 16px; line-height:1.58">${escapeHtml(q.statement)}</p>
        <div class="stack-sm prose-read">
          ${q.options.map((opt, i) => `
            <button type="button" class="quiz-option ${picked === i ? 'is-selected' : ''}" data-ch-pick="${i}">
              <span class="quiz-letter">${letters[i] || i}</span>
              <span>${escapeHtml(opt)}</span>
            </button>
          `).join('')}
        </div>
        <div class="row-between" style="margin-top:18px; padding-top:12px; border-top:1px solid var(--border)">
          <button type="button" class="btn" id="ch-prev" ${run.idx === 0 ? 'disabled' : ''}>Anterior</button>
          ${run.idx < run.questions.length - 1
            ? `<button type="button" class="btn btn-primary" id="ch-next">Próxima</button>`
            : `<button type="button" class="btn btn-primary" id="ch-submit">Enviar resultado</button>`}
        </div>
      </div>
    </div>
  `;

  container.querySelector('#ch-cancel')?.addEventListener('click', () => {
    turmaState.activeChallengeRun = null;
    drawTurma(container, state, ctx);
  });
  container.querySelectorAll('[data-ch-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      run.answers[q.id || run.idx] = Number(btn.dataset.chPick);
      drawChallengeRunner(container, state, ctx);
    });
  });
  container.querySelector('#ch-prev')?.addEventListener('click', () => {
    if (run.idx > 0) { run.idx -= 1; drawChallengeRunner(container, state, ctx); }
  });
  container.querySelector('#ch-next')?.addEventListener('click', () => {
    if (run.idx < run.questions.length - 1) { run.idx += 1; drawChallengeRunner(container, state, ctx); }
  });
  container.querySelector('#ch-submit')?.addEventListener('click', async () => {
    const durationSec = Math.max(1, Math.floor((Date.now() - run.startedAt) / 1000));
    let correct = 0;
    run.questions.forEach((item, i) => {
      if (run.answers[item.id || i] === Number(item.answerIndex)) correct += 1;
    });
    try {
      await submitChallengeAttempt(run.challenge.id, {
        correct,
        total: run.questions.length,
        durationSec,
        answers: run.answers
      });
      updateState(() => {
        logActivity({ minutes: Math.max(1, Math.round(durationSec / 60)), questions: run.questions.length, correct, mode: 'Desafio' });
      }, { save: true, render: false });
      turmaState.activeChallengeRun = null;
      showToast(`Resultado oficial enviado: ${correct}/${run.questions.length}.`);
      await loadTurmaData(container, getState(), ctx);
    } catch (err) {
      showToast(err?.message || 'Erro ao enviar tentativa.', 'err');
    }
  });
}

function drawTurma(container, state, ctx) {
  if (!isSupabaseConfigured()) {
    container.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Turma e grupos privados</h3>
            <p class="panel-subtitle">Ranking semanal, desafio relâmpago e banco colaborativo.</p>
          </div>
          ${icon('users', 16, 'text-muted')}
        </div>
        <p class="text-sm text-secondary prose-read" style="margin:0 0 12px">
          Os recursos de turma usam o Supabase gratuito. Para ativar, siga o passo a passo curto em <code>SETUP_SUPABASE.md</code> e preencha <code>js/config.js</code>.
        </p>
        <p class="text-xs text-muted" style="margin:0">
          Enquanto isso, você pode compartilhar questões e flashcards com amigos via pacotes JSON em <strong>Ajustes → Compartilhar e backup</strong>.
        </p>
      </div>
    `;
    return;
  }

  if (!ctx.getCloudUser?.()) {
    container.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Entre para participar de uma turma</h3>
            <p class="panel-subtitle">Ranking semanal justo, meta coletiva, desafio de 10 questões e banco colaborativo.</p>
          </div>
          ${icon('users', 16, 'text-muted')}
        </div>
        <p class="text-xs text-muted" style="margin:0 0 14px">
          Privacidade: apenas apelido, iniciais, streak e pontuação semanal ficam visíveis para colegas do mesmo grupo.
        </p>
        <button type="button" class="btn btn-primary" id="turma-go-login">
          ${icon('log-in', 14)} Entrar ou criar conta
        </button>
      </div>
    `;
    container.querySelector('#turma-go-login')?.addEventListener('click', () => ctx.openAuthScreen?.());
    return;
  }

  if (turmaState.activeChallengeRun) {
    drawChallengeRunner(container, state, ctx);
    return;
  }

  if (turmaState.loading && !turmaState.loaded) {
    container.innerHTML = `<div class="panel">${renderSkeletonRows(4)}</div>`;
    return;
  }

  const pendingInvite = getPendingInviteCode();
  const activeGroup = turmaState.groups.find((g) => g.id === turmaState.activeGroupId) || null;

  if (!activeGroup) {
    container.innerHTML = `
      <div class="grid grid-2" style="gap:16px">
        <form id="turma-create-form" class="panel stack-sm">
          <h3 class="panel-title">Criar nova turma</h3>
          <p class="panel-subtitle">Você recebe um código único para convidar amigos pelo WhatsApp.</p>
          <div class="field">
            <label for="new-group-name">Nome da turma</label>
            <input id="new-group-name" class="input input-sm" required maxlength="60" placeholder="Ex.: GCM Natal 2027">
          </div>
          <div class="field">
            <label for="new-group-goal">Meta coletiva semanal (questões)</label>
            <input id="new-group-goal" type="number" min="50" max="50000" class="input input-sm num" value="600" required>
          </div>
          <button type="submit" class="btn btn-primary">Criar turma</button>
        </form>

        <form id="turma-join-form" class="panel stack-sm">
          <h3 class="panel-title">Entrar com código de convite</h3>
          <p class="panel-subtitle">Peça o código ao criador da turma (formato GCM-XXXX).</p>
          <div class="field">
            <label for="join-group-code">Código</label>
            <input id="join-group-code" class="input input-sm num" required value="${escapeHtml(pendingInvite)}" placeholder="GCM-84K2">
          </div>
          <button type="submit" class="btn btn-ok">Entrar na turma</button>
        </form>
      </div>
      ${turmaState.error ? `<div class="notice-bar is-warn" style="margin:12px 0 0">${escapeHtml(turmaState.error)}</div>` : ''}
    `;
    bindGroupJoinCreate(container, state, ctx);
    return;
  }

  const col = turmaState.collective || { total_questions: 0, total_minutes: 0, member_count: turmaState.ranking.length, weekly_questions_goal: activeGroup.weekly_questions_goal };
  const colPct = Math.min(100, Math.round(((col.total_questions || 0) / Math.max(1, col.weekly_questions_goal || 600)) * 100));
  const inviteUrl = `${window.location.origin}${window.location.pathname}?convite=${encodeURIComponent(activeGroup.invite_code)}`;
  const isManager = activeGroup.member_role === 'owner' || activeGroup.member_role === 'moderator' || state.cloud?.role === 'admin';

  container.innerHTML = `
    <div class="stack-md">
      <!-- Cabecalho da turma -->
      <section class="panel">
        <div class="row-between" style="flex-wrap:wrap; gap:10px; margin-bottom:12px">
          <div class="row-wrap" style="gap:10px">
            ${turmaState.groups.length > 1 ? `
              <select id="turma-switcher" class="select input-sm" style="width:auto">
                ${turmaState.groups.map((g) => `<option value="${g.id}" ${g.id === activeGroup.id ? 'selected' : ''}>${escapeHtml(g.name)}</option>`).join('')}
              </select>
            ` : `<h3 class="panel-title">${escapeHtml(activeGroup.name)}</h3>`}
            <span class="tag num">Código: ${escapeHtml(activeGroup.invite_code)}</span>
            <span class="text-xs text-muted num">${col.member_count || 1} membro(s)</span>
          </div>
          <div class="row-wrap" style="gap:6px">
            <button type="button" class="btn btn-sm" id="btn-copy-invite">${icon('copy', 13)} Copiar convite</button>
            <button type="button" class="btn btn-sm btn-ghost" id="btn-refresh-turma">${icon('refresh-cw', 13)}</button>
            <button type="button" class="btn btn-sm btn-danger" id="btn-leave-turma">Sair</button>
          </div>
        </div>

        <div class="row-between text-xs" style="margin-bottom:5px">
          <span class="text-secondary">Meta coletiva da semana</span>
          <span class="num"><strong class="text-primary">${col.total_questions || 0}</strong> / ${col.weekly_questions_goal || 600} questões (${colPct}%)</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${colPct >= 100 ? 'ok' : ''}" style="width:${colPct}%"></div>
        </div>
      </section>

      <!-- Sub-abas da turma -->
      <div class="tabs">
        <button type="button" class="tab-btn ${turmaState.subView === 'ranking' ? 'is-active' : ''}" data-t-sub="ranking">Ranking</button>
        <button type="button" class="tab-btn ${turmaState.subView === 'desafio' ? 'is-active' : ''}" data-t-sub="desafio">Desafio semanal</button>
        <button type="button" class="tab-btn ${turmaState.subView === 'banco_q' ? 'is-active' : ''}" data-t-sub="banco_q">Questões (${turmaState.sharedQuestions.length})</button>
        <button type="button" class="tab-btn ${turmaState.subView === 'banco_fc' ? 'is-active' : ''}" data-t-sub="banco_fc">Flashcards (${turmaState.sharedFlashcards.length})</button>
      </div>

      ${turmaState.subView === 'ranking' ? `
        <section class="panel">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">Ranking semanal (últimos 7 dias)</h3>
              <p class="panel-subtitle">Calculado no servidor com teto diário anti-spam. Pontos: minutos + questões + acertos + cards + TAF.</p>
            </div>
            ${icon('trophy', 16, 'text-muted')}
          </div>
          <div class="row-list">
            ${turmaState.ranking.length === 0 ? `<div class="empty-state">Sem registros nesta semana ainda.</div>` : turmaState.ranking.map((r, i) => `
              <div class="row-item">
                <div class="row" style="gap:10px; min-width:0">
                  <span class="num text-xs text-muted" style="width:20px">${String(i + 1).padStart(2, '0')}</span>
                  <span class="avatar-mono">${escapeHtml(r.initials || 'GC')}</span>
                  <div style="min-width:0">
                    <div class="text-sm font-medium truncate">${escapeHtml(r.display_name)}</div>
                    <div class="text-xs text-muted num">${formatMinutesHuman(r.week_minutes)} · ${r.week_questions}q · ${r.streak_days}d seq.</div>
                  </div>
                </div>
                <span class="num text-sm font-semibold ${i === 0 ? 'text-accent' : ''}">${r.score} pts</span>
              </div>
            `).join('')}
          </div>
        </section>
      ` : ''}

      ${turmaState.subView === 'desafio' ? `
        <section class="panel stack-md">
          <div class="panel-head" style="margin-bottom:0">
            <div>
              <h3 class="panel-title">Desafio Relâmpago da turma</h3>
              <p class="panel-subtitle">Mesmas 10 questões para todos. Uma tentativa oficial por pessoa.</p>
            </div>
            ${isManager ? `<button type="button" class="btn btn-sm btn-primary" id="btn-create-challenge">${icon('plus', 13)} Novo desafio (10q)</button>` : ''}
          </div>
          <div class="row-list">
            ${turmaState.challenges.length === 0 ? `<div class="empty-state">Nenhum desafio criado nesta turma ainda.</div>` : turmaState.challenges.map((ch) => `
              <div class="row-item" style="flex-wrap:wrap">
                <div>
                  <div class="text-sm font-medium">${escapeHtml(ch.title)}</div>
                  <div class="text-xs text-muted num">${(ch.questions_snapshot || []).length} questões · ${ch.myAttempt ? `Sua marca: ${ch.myAttempt.correct}/${ch.myAttempt.total} (${formatTimerClock(ch.myAttempt.duration_sec)})` : 'Ainda não realizado'}</div>
                </div>
                <div class="row" style="gap:6px">
                  ${!ch.myAttempt ? `<button type="button" class="btn btn-sm btn-primary" data-start-ch="${ch.id}">Iniciar agora</button>` : ''}
                  <button type="button" class="btn btn-sm" data-board-ch="${ch.id}">Ver placar</button>
                </div>
              </div>
            `).join('')}
          </div>
          ${turmaState.challengeLeaderboard ? `
            <div style="padding-top:12px; border-top:1px solid var(--border)">
              <div class="text-xs font-semibold text-secondary" style="margin-bottom:8px">Placar — ${escapeHtml(turmaState.challengeLeaderboard.title)}</div>
              <div class="row-list">
                ${turmaState.challengeLeaderboard.rows.length === 0 ? `<div class="text-xs text-muted">Ninguém concluiu ainda.</div>` : turmaState.challengeLeaderboard.rows.map((r, i) => `
                  <div class="row-item">
                    <span class="row" style="gap:8px">
                      <span class="num text-xs text-muted">${i + 1}</span>
                      <span class="avatar-mono">${escapeHtml(r.initials || 'GC')}</span>
                      <span class="text-sm">${escapeHtml(r.display_name)}</span>
                    </span>
                    <span class="num text-xs">${r.correct}/${r.total} · ${formatTimerClock(r.duration_sec)}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </section>
      ` : ''}

      ${turmaState.subView === 'banco_q' ? `
        <section class="panel">
          <div class="panel-head">
            <h3 class="panel-title">Questões compartilhadas pela turma</h3>
          </div>
          <div class="row-list">
            ${turmaState.sharedQuestions.length === 0 ? `<div class="empty-state">Nenhuma questão compartilhada ainda. Publique a partir do Mentor IA ou do seu banco.</div>` : turmaState.sharedQuestions.map((q) => `
              <div class="row-item" style="flex-direction:column; align-items:stretch; gap:8px">
                <div class="row-between" style="flex-wrap:wrap; gap:6px">
                  <span class="text-xs text-muted num">${escapeHtml(q.subject)}${q.law_ref ? ` · ${escapeHtml(q.law_ref)}` : ''}${q.status === 'flagged' ? ' · Em revisão' : ''}</span>
                  <div class="row" style="gap:6px">
                    <button type="button" class="btn btn-sm" data-vote-type="question" data-vote-id="${q.id}" data-vote-act="upvote">${icon('thumbs-up', 12)} <span class="num">${q.upvotes || 0}</span></button>
                    <button type="button" class="btn btn-sm btn-primary" data-imp-sq="${q.id}">Importar</button>
                    <button type="button" class="btn btn-sm btn-ghost" data-vote-type="question" data-vote-id="${q.id}" data-vote-act="report" title="Reportar erro">${icon('shield-alert', 13)}</button>
                  </div>
                </div>
                <div class="text-sm prose-read">${escapeHtml(q.statement)}</div>
              </div>
            `).join('')}
          </div>
        </section>
      ` : ''}

      ${turmaState.subView === 'banco_fc' ? `
        <section class="panel">
          <div class="panel-head">
            <h3 class="panel-title">Flashcards compartilhados pela turma</h3>
          </div>
          <div class="row-list">
            ${turmaState.sharedFlashcards.length === 0 ? `<div class="empty-state">Nenhum flashcard compartilhado ainda.</div>` : turmaState.sharedFlashcards.map((fc) => `
              <div class="row-item" style="flex-direction:column; align-items:stretch; gap:6px">
                <div class="row-between" style="flex-wrap:wrap; gap:6px">
                  <span class="text-xs text-muted">${escapeHtml(fc.subject)}${fc.status === 'flagged' ? ' · Em revisão' : ''}</span>
                  <div class="row" style="gap:6px">
                    <button type="button" class="btn btn-sm" data-vote-type="flashcard" data-vote-id="${fc.id}" data-vote-act="upvote">${icon('thumbs-up', 12)} <span class="num">${fc.upvotes || 0}</span></button>
                    <button type="button" class="btn btn-sm btn-primary" data-imp-sfc="${fc.id}">Importar</button>
                    <button type="button" class="btn btn-sm btn-ghost" data-vote-type="flashcard" data-vote-id="${fc.id}" data-vote-act="report" title="Reportar erro">${icon('shield-alert', 13)}</button>
                  </div>
                </div>
                <div class="text-sm font-medium prose-read">${escapeHtml(fc.front)}</div>
                <div class="text-xs text-secondary prose-read">${escapeHtml(fc.back)}</div>
              </div>
            `).join('')}
          </div>
        </section>
      ` : ''}
    </div>
  `;

  container.querySelector('#turma-switcher')?.addEventListener('change', (e) => {
    updateState((s) => { s.cloud.activeGroupId = e.target.value; }, { save: true, render: false });
    turmaState.activeGroupId = e.target.value;
    turmaState.challengeLeaderboard = null;
    loadTurmaData(container, getState(), ctx);
  });

  container.querySelector('#btn-copy-invite')?.addEventListener('click', async () => {
    const ok = await copyToClipboard(inviteUrl);
    showToast(ok ? 'Link de convite copiado.' : `Código: ${activeGroup.invite_code}`);
  });

  container.querySelector('#btn-refresh-turma')?.addEventListener('click', () => loadTurmaData(container, getState(), ctx));

  container.querySelector('#btn-leave-turma')?.addEventListener('click', () => {
    confirmDialog({
      title: 'Sair desta turma?',
      message: 'Você poderá entrar novamente usando o código de convite.',
      confirmLabel: 'Sair',
      danger: true,
      async onConfirm() {
        await leaveGroup(activeGroup.id);
        turmaState.activeGroupId = null;
        turmaState.loaded = false;
        updateState((s) => { s.cloud.activeGroupId = null; }, { save: true, render: false });
        loadTurmaData(container, getState(), ctx);
      }
    });
  });

  container.querySelectorAll('[data-t-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      turmaState.subView = btn.dataset.tSub;
      drawTurma(container, getState(), ctx);
    });
  });

  container.querySelector('#btn-create-challenge')?.addEventListener('click', async () => {
    const pool = turmaState.sharedQuestions.length >= 10 ? turmaState.sharedQuestions : state.questions;
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 10);
    try {
      await createWeeklyChallenge(activeGroup.id, `Desafio semanal (${new Date().toLocaleDateString('pt-BR')})`, shuffled);
      showToast('Desafio criado.');
      loadTurmaData(container, getState(), ctx);
    } catch (err) {
      showToast(err?.message || 'Erro ao criar desafio.', 'err');
    }
  });

  container.querySelectorAll('[data-start-ch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ch = turmaState.challenges.find((c) => c.id === btn.dataset.startCh);
      if (!ch) return;
      turmaState.activeChallengeRun = {
        challenge: ch,
        questions: ch.questions_snapshot || [],
        idx: 0,
        answers: {},
        startedAt: Date.now()
      };
      drawChallengeRunner(container, getState(), ctx);
    });
  });

  container.querySelectorAll('[data-board-ch]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ch = turmaState.challenges.find((c) => c.id === btn.dataset.boardCh);
      try {
        const rows = await getChallengeLeaderboard(ch.id);
        turmaState.challengeLeaderboard = { title: ch.title, rows };
        drawTurma(container, getState(), ctx);
      } catch (err) {
        showToast(err?.message || 'Erro ao buscar placar.', 'err');
      }
    });
  });

  container.querySelectorAll('[data-vote-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const { voteType, voteId, voteAct } = btn.dataset;
      try {
        await voteSharedContent(voteType, voteId, voteAct, voteAct === 'report' ? 'Sinalizado por membro' : '');
        showToast(voteAct === 'report' ? 'Sinalizado para revisão.' : 'Voto registrado.');
        loadTurmaData(container, getState(), ctx);
      } catch (err) {
        showToast(err?.message || 'Erro ao votar.', 'err');
      }
    });
  });

  container.querySelectorAll('[data-imp-sq]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = turmaState.sharedQuestions.find((x) => x.id === btn.dataset.impSq);
      if (!q) return;
      let sum = null;
      updateState((s) => {
        sum = mergeContentPack(s, {
          questions: [{
            id: `sq_${q.id}`,
            subjectId: q.subject_id,
            subject: q.subject,
            difficulty: q.difficulty,
            lawRef: q.law_ref,
            statement: q.statement,
            options: q.options,
            answerIndex: q.answer_index,
            explanation: q.explanation
          }]
        });
      }, { save: true, render: false });
      showToast(sum.addedQuestions > 0 ? 'Questão importada para seu banco offline.' : 'Esta questão já está no seu banco.');
    });
  });

  container.querySelectorAll('[data-imp-sfc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const fc = turmaState.sharedFlashcards.find((x) => x.id === btn.dataset.impSfc);
      if (!fc) return;
      let sum = null;
      updateState((s) => {
        sum = mergeContentPack(s, {
          flashcards: [{ id: `sfc_${fc.id}`, subjectId: fc.subject_id, subject: fc.subject, front: fc.front, back: fc.back }]
        });
      }, { save: true, render: false });
      showToast(sum.addedCards > 0 ? 'Flashcard importado para sua fila SRS.' : 'Este flashcard já existe.');
    });
  });
}

function bindGroupJoinCreate(container, state, ctx) {
  container.querySelector('#turma-create-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = container.querySelector('#new-group-name').value.trim();
    const goal = Number(container.querySelector('#new-group-goal').value || 600);
    try {
      const g = await createGroup(name, goal);
      updateState((s) => { s.cloud.activeGroupId = g.id; }, { save: true, render: false });
      showToast(`Turma criada. Código: ${g.invite_code}`);
      loadTurmaData(container, getState(), ctx);
    } catch (err) {
      showToast(err?.message || 'Erro ao criar turma.', 'err');
    }
  });

  container.querySelector('#turma-join-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = container.querySelector('#join-group-code').value.trim();
    try {
      const g = await joinGroupByCode(code);
      setPendingInviteCode('');
      updateState((s) => { s.cloud.activeGroupId = g.id; }, { save: true, render: false });
      showToast(`Você entrou em ${g.name}.`);
      loadTurmaData(container, getState(), ctx);
    } catch (err) {
      showToast(err?.message || 'Código inválido.', 'err');
    }
  });
}

export function renderTurmaView(container, state, ctx) {
  if (!isSupabaseConfigured() || !ctx.getCloudUser?.()) {
    drawTurma(container, state, ctx);
    return;
  }
  if (!turmaState.loaded && !turmaState.loading) {
    loadTurmaData(container, state, ctx);
    return;
  }
  drawTurma(container, state, ctx);
}
