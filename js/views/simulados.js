/**
 * Simulados & Banco de Questões Offline
 * Atalhos no simulado ativo: 1–4 selecionam alternativas · Enter avança/finaliza.
 */
import { LEI_SECA_LINKS } from '../../data/roadmap-data.js';
import { icon } from '../icons.js';
import { getState, logActivity, todayISO, uid, updateState } from '../state.js';
import { publishSharedQuestion } from '../turma-service.js';
import { confirmDialog, escapeHtml, formatDateBR, formatTimerClock, showToast } from '../ui.js';

let quiz = {
  active: false,
  finished: false,
  questions: [],
  answers: {},
  currentIdx: 0,
  startedAt: 0,
  elapsedSec: 0,
  timerId: null,
  result: null,
  sentToFc: new Set()
};

let quizKeyHandler = null;

const JSON_TEMPLATE = `[
  {
    "subjectId": "lei13022",
    "subject": "Lei 13.022/2014",
    "difficulty": "Média",
    "statement": "Enunciado da questão...",
    "options": ["Alternativa A", "Alternativa B", "Alternativa C", "Alternativa D"],
    "answerIndex": 0,
    "lawRef": "Art. Xº",
    "explanation": "Comentário explicando o gabarito."
  }
]`;

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function stopQuizTimer() {
  if (quiz.timerId) {
    clearInterval(quiz.timerId);
    quiz.timerId = null;
  }
}

export function beginQuickQuiz({ count = 5, subjectId = 'all' } = {}) {
  const s = getState();
  let pool = s.questions;
  if (subjectId && subjectId !== 'all') {
    const filtered = s.questions.filter((q) => q.subjectId === subjectId);
    if (filtered.length > 0) pool = filtered;
  }
  if (pool.length === 0) {
    showToast('Adicione questões ao banco antes de iniciar.', 'warn');
    return false;
  }
  const selected = shuffle(pool).slice(0, Math.min(count, pool.length));
  stopQuizTimer();
  quiz = {
    active: true,
    finished: false,
    questions: selected,
    answers: {},
    currentIdx: 0,
    startedAt: Date.now(),
    elapsedSec: 0,
    timerId: null,
    result: null,
    sentToFc: new Set()
  };
  quiz.timerId = setInterval(() => {
    quiz.elapsedSec = Math.floor((Date.now() - quiz.startedAt) / 1000);
    const el = document.getElementById('quiz-live-clock');
    if (el) el.textContent = formatTimerClock(quiz.elapsedSec);
  }, 1000);
  updateState((st) => { st.ui.simSubTab = 'run'; }, { save: false, render: false });
  return true;
}

function finishQuiz() {
  stopQuizTimer();
  quiz.elapsedSec = Math.floor((Date.now() - quiz.startedAt) / 1000);
  let correct = 0;
  const bySubject = {};
  quiz.questions.forEach((q) => {
    const userAns = quiz.answers[q.id];
    const ok = userAns === q.answerIndex;
    if (ok) correct += 1;
    if (!bySubject[q.subjectId]) {
      bySubject[q.subjectId] = { subjectId: q.subjectId, subject: q.subject, total: 0, correct: 0 };
    }
    bySubject[q.subjectId].total += 1;
    if (ok) bySubject[q.subjectId].correct += 1;
  });
  const total = quiz.questions.length;
  const wrong = total - correct;
  const pct = total > 0 ? Math.round((correct / total) * 100) : 0;

  const result = {
    id: uid('sim'),
    date: todayISO(),
    title: total === 5 ? 'Simulado 5Q' : total === 10 ? 'Simulado 10Q' : `Simulado ${total}Q`,
    source: 'offline',
    total,
    correct,
    wrong,
    pct,
    durationSec: quiz.elapsedSec,
    bySubject: Object.values(bySubject)
  };
  quiz.active = false;
  quiz.finished = true;
  quiz.result = result;

  updateState((s) => {
    s.simulados.unshift(result);
    const mins = Math.max(1, Math.round(quiz.elapsedSec / 60));
    logActivity({ minutes: mins, questions: total, correct, mode: 'Simulado' });
    Object.values(bySubject).forEach((bs) => {
      const subj = s.edital.find((e) => e.id === bs.subjectId);
      if (subj && subj.topics.length > 0) {
        const target = subj.topics[0];
        target.qTotal = Number(target.qTotal || 0) + bs.total;
        target.qCorrect = Number(target.qCorrect || 0) + bs.correct;
      }
    });
  });
  showToast(`Simulado concluído: ${pct}% (${correct}/${total}).`);
}

function renderRunTab(state) {
  const letters = ['A', 'B', 'C', 'D'];

  if (quiz.active && quiz.questions.length > 0) {
    const q = quiz.questions[quiz.currentIdx];
    const picked = quiz.answers[q.id];
    const answeredCount = Object.keys(quiz.answers).length;
    const progressPct = Math.round((answeredCount / quiz.questions.length) * 100);

    return `
      <div class="stack-md">
        <div class="panel panel-tight">
          <div class="row-between" style="flex-wrap:wrap; margin-bottom:10px">
            <div class="row-wrap" style="gap:8px">
              <span class="num text-xs font-semibold">Questão ${quiz.currentIdx + 1}/${quiz.questions.length}</span>
              <span class="tag">${escapeHtml(q.subject)}</span>
              ${q.difficulty ? `<span class="text-xs text-muted">${escapeHtml(q.difficulty)}</span>` : ''}
            </div>
            <div class="row" style="gap:8px">
              <span class="num text-xs text-secondary" id="quiz-live-clock">${formatTimerClock(quiz.elapsedSec)}</span>
              <button type="button" class="btn btn-sm btn-ghost" id="btn-cancel-quiz">Sair</button>
            </div>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${progressPct}%"></div>
          </div>
        </div>

        <div class="panel">
          <p class="prose-read" style="margin:0 0 18px; font-size:0.96rem; font-weight:500; line-height:1.58">${escapeHtml(q.statement)}</p>
          <div class="stack-sm prose-read">
            ${q.options.map((opt, idx) => `
              <button type="button" class="quiz-option ${picked === idx ? 'is-selected' : ''}" data-pick-opt="${idx}">
                <span class="quiz-letter">${letters[idx]}</span>
                <span>${escapeHtml(opt)}</span>
              </button>
            `).join('')}
          </div>

          <div class="row-between" style="margin-top:20px; padding-top:14px; border-top:1px solid var(--border); flex-wrap:wrap">
            <button type="button" class="btn" id="btn-prev-q" ${quiz.currentIdx === 0 ? 'disabled' : ''}>${icon('arrow-left', 14)} Anterior</button>
            <span class="text-xs text-muted hide-mobile"><span class="kbd">1</span>–<span class="kbd">4</span> marcar · <span class="kbd">Enter</span> avançar</span>
            ${quiz.currentIdx < quiz.questions.length - 1
              ? `<button type="button" class="btn btn-primary" id="btn-next-q">Próxima ${icon('arrow-right', 14)}</button>`
              : `<button type="button" class="btn btn-primary" id="btn-finish-quiz">${icon('check', 14)} Finalizar</button>`
            }
          </div>
        </div>
      </div>
    `;
  }

  if (quiz.finished && quiz.result) {
    const r = quiz.result;
    const tone = r.pct >= 80 ? 'ok' : r.pct >= 60 ? 'warn' : 'err';
    return `
      <div class="stack-md">
        <div class="panel">
          <div class="row-between" style="flex-wrap:wrap; gap:12px">
            <div>
              <span class="tag tag-${tone}">${r.pct >= 80 ? 'Acima do corte' : r.pct >= 60 ? 'Intermediário' : 'Abaixo do corte'}</span>
              <h3 class="num" style="margin:8px 0 4px; font-size:1.35rem; font-weight:600">${r.correct}/${r.total} acertos (${r.pct}%)</h3>
              <p class="text-xs text-muted num" style="margin:0">Tempo: ${formatTimerClock(r.durationSec)} · Salvo no histórico e no edital</p>
            </div>
            <button type="button" class="btn btn-primary" id="btn-new-quiz">Novo simulado</button>
          </div>
          <div class="divider"></div>
          <div class="row-wrap" style="gap:16px">
            ${r.bySubject.map((bs) => {
              const p = Math.round((bs.correct / bs.total) * 100);
              return `<span class="text-xs"><span class="text-secondary">${escapeHtml(bs.subject)}:</span> <strong class="num ${p >= 80 ? 'text-ok' : p >= 60 ? 'text-warn' : 'text-err'}">${p}% (${bs.correct}/${bs.total})</strong></span>`;
            }).join('')}
          </div>
        </div>

        <div class="panel" style="padding:0">
          ${quiz.questions.map((q, idx) => {
            const userAns = quiz.answers[q.id];
            const isCorrect = userAns === q.answerIndex;
            const sent = quiz.sentToFc.has(q.id);
            return `
              <div style="padding:18px 20px; border-bottom:1px solid var(--border); border-left:2px solid ${isCorrect ? 'var(--status-ok)' : 'var(--status-err)'}">
                <div class="row-between" style="flex-wrap:wrap; gap:8px; margin-bottom:10px">
                  <div class="row-wrap" style="gap:8px">
                    <span class="tag ${isCorrect ? 'tag-ok' : 'tag-err'}">${isCorrect ? 'Acerto' : 'Erro'}</span>
                    <span class="text-xs text-muted">${escapeHtml(q.subject)}${q.lawRef ? ` · ${escapeHtml(q.lawRef)}` : ''}</span>
                  </div>
                  <div class="row-wrap" style="gap:6px">
                    <button type="button" class="btn btn-sm" data-ask-ai-q="${q.id}">
                      ${icon('sparkles', 13)} Explicar com IA
                    </button>
                    <button type="button" class="btn btn-sm ${sent ? 'btn-ok' : ''}" data-send-fc="${q.id}" ${sent ? 'disabled' : ''}>
                      ${sent ? `${icon('check', 13)} Nos flashcards` : `${icon('layers', 13)} Enviar para flashcard`}
                    </button>
                  </div>
                </div>

                <p class="text-sm font-medium prose-read" style="margin:0 0 12px; line-height:1.5">${idx + 1}. ${escapeHtml(q.statement)}</p>

                <div class="stack-sm prose-read" style="margin-bottom:12px">
                  ${q.options.map((opt, oi) => {
                    const cls = oi === q.answerIndex ? 'is-correct' : oi === userAns && !isCorrect ? 'is-wrong' : '';
                    return `
                      <div class="quiz-option ${cls}" style="cursor:default; padding:8px 12px; font-size:0.83rem; min-height:auto">
                        <span class="quiz-letter">${letters[oi]}</span>
                        <span>${escapeHtml(opt)}</span>
                      </div>
                    `;
                  }).join('')}
                </div>

                <div class="exam-note" style="border-left-color:var(--accent)">
                  <strong class="text-primary">Comentário:</strong> ${escapeHtml(q.explanation)}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  const subjects = [...new Map(state.questions.map((q) => [q.subjectId, q.subject])).entries()];
  return `
    <div class="grid-split">
      <div class="panel">
        <h3 class="panel-title">Simulado offline</h3>
        <p class="panel-subtitle" style="margin-bottom:16px">Banco local com <span class="num text-primary">${state.questions.length}</span> questões comentadas.</p>

        <div class="field" style="margin-bottom:16px">
          <label for="sim-start-subj">Matéria</label>
          <select id="sim-start-subj" class="select">
            <option value="all">Todas as matérias (${state.questions.length})</option>
            ${subjects.map(([id, name]) => {
              const cnt = state.questions.filter((q) => q.subjectId === id).length;
              return `<option value="${id}">${escapeHtml(name)} (${cnt})</option>`;
            }).join('')}
          </select>
        </div>

        <div class="grid grid-3" style="gap:10px">
          <button type="button" class="btn btn-primary btn-lg" data-start-count="5">5 questões</button>
          <button type="button" class="btn btn-lg" data-start-count="10">10 questões</button>
          <button type="button" class="btn btn-lg" data-start-count="20">20 questões</button>
        </div>
        <p class="text-xs text-muted" style="margin:12px 0 0">Ao finalizar, cada erro pode ser enviado diretamente para os flashcards SRS.</p>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h3 class="panel-title">Distribuição do banco</h3>
        </div>
        <div class="stack-sm">
          ${subjects.map(([id, name]) => {
            const cnt = state.questions.filter((q) => q.subjectId === id).length;
            const pct = Math.round((cnt / Math.max(1, state.questions.length)) * 100);
            return `
              <div>
                <div class="row-between text-xs" style="margin-bottom:4px">
                  <span class="text-secondary">${escapeHtml(name)}</span>
                  <span class="num text-muted">${cnt}</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" style="width:${pct}%"></div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderBankTab(state, ctx) {
  const canPublish = Boolean(ctx?.getCloudUser?.() && state.cloud?.activeGroupId);
  return `
    <div class="grid-split">
      <form id="add-question-form" class="panel stack-sm">
        <h3 class="panel-title">Nova questão</h3>
        <div class="grid grid-2" style="gap:10px">
          <div class="field">
            <label for="nq-subj">Matéria</label>
            <select id="nq-subj" class="select input-sm">
              ${state.edital.map((s) => `<option value="${s.id}">${escapeHtml(s.shortName)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="nq-ref">Referência legal</label>
            <input id="nq-ref" class="input input-sm" placeholder="Ex.: Art. 144, §8º CF">
          </div>
        </div>
        <div class="field">
          <label for="nq-statement">Enunciado</label>
          <textarea id="nq-statement" class="textarea" required placeholder="Digite o enunciado da questão..."></textarea>
        </div>
        <div class="grid grid-2" style="gap:8px">
          <input id="nq-opt-0" class="input input-sm" required placeholder="Alternativa A">
          <input id="nq-opt-1" class="input input-sm" required placeholder="Alternativa B">
          <input id="nq-opt-2" class="input input-sm" required placeholder="Alternativa C">
          <input id="nq-opt-3" class="input input-sm" required placeholder="Alternativa D">
        </div>
        <div class="field">
          <label for="nq-ans">Gabarito</label>
          <select id="nq-ans" class="select input-sm">
            <option value="0">Alternativa A</option>
            <option value="1">Alternativa B</option>
            <option value="2">Alternativa C</option>
            <option value="3">Alternativa D</option>
          </select>
        </div>
        <div class="field">
          <label for="nq-exp">Comentário</label>
          <textarea id="nq-exp" class="textarea" required placeholder="Fundamentação do gabarito..."></textarea>
        </div>
        <button type="submit" class="btn btn-primary w-full">Salvar no banco</button>
      </form>

      <div class="stack-md">
        <div class="panel stack-sm">
          <div class="row-between">
            <h3 class="panel-title">Importar lote (JSON)</h3>
            <button type="button" class="inline-link" id="btn-fill-json-tpl">Inserir modelo</button>
          </div>
          <p class="panel-subtitle">Evita duplicados pelo texto do enunciado.</p>
          <textarea id="bulk-json-input" class="textarea num" style="min-height:140px; font-size:0.75rem" placeholder='[ { "subjectId": "lei13022", "statement": "...", "options": ["A","B","C","D"], "answerIndex": 0, "explanation": "..." } ]'></textarea>
          <button type="button" class="btn btn-ok" id="btn-import-bulk-json">${icon('upload', 14)} Importar questões</button>
        </div>

        <div class="panel">
          <div class="panel-head">
            <h3 class="panel-title">Questões cadastradas</h3>
            <span class="num text-xs text-muted">${state.questions.length}</span>
          </div>
          <div class="row-list" style="max-height:260px; overflow-y:auto">
            ${state.questions.map((q) => `
              <div class="row-item">
                <div style="min-width:0; flex:1">
                  <div class="text-xs text-muted num">${escapeHtml(q.subject)}${q.lawRef ? ` · ${escapeHtml(q.lawRef)}` : ''}</div>
                  <div class="text-xs truncate text-primary" style="margin-top:2px">${escapeHtml(q.statement)}</div>
                </div>
                <div class="row" style="gap:4px">
                  ${canPublish ? `<button type="button" class="btn btn-sm btn-ghost" data-pub-q="${q.id}" title="Publicar na turma">${icon('users', 13)}</button>` : ''}
                  <button type="button" class="btn btn-sm btn-icon btn-ghost" data-del-q="${q.id}" aria-label="Remover">${icon('trash', 14)}</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderHistoryTab(state) {
  const recent = state.simulados.slice(0, 10).reverse();
  const bySubj = {};
  state.simulados.forEach((s) => {
    (s.bySubject || []).forEach((bs) => {
      if (!bySubj[bs.subject]) bySubj[bs.subject] = { total: 0, correct: 0 };
      bySubj[bs.subject].total += bs.total;
      bySubj[bs.subject].correct += bs.correct;
    });
  });
  const subjEntries = Object.entries(bySubj);

  return `
    <div class="stack-md">
      <div class="grid-split">
        <form id="ext-sim-form" class="panel stack-sm">
          <h3 class="panel-title">Registrar prova externa</h3>
          <p class="panel-subtitle">Provas anteriores ou simulados em PDF.</p>
          <div class="grid grid-2" style="gap:10px">
            <input id="ext-sim-name" required class="input input-sm" placeholder="Ex.: GCM Natal simulado 02">
            <input id="ext-sim-banca" class="input input-sm" placeholder="Banca">
          </div>
          <div class="grid grid-3" style="gap:8px">
            <div class="field"><label for="ext-sim-total">Total</label><input id="ext-sim-total" type="number" min="1" value="60" class="input input-sm num" required></div>
            <div class="field"><label for="ext-sim-correct">Acertos</label><input id="ext-sim-correct" type="number" min="0" value="44" class="input input-sm num" required></div>
            <div class="field"><label for="ext-sim-wrong">Erros</label><input id="ext-sim-wrong" type="number" min="0" value="16" class="input input-sm num" required></div>
          </div>
          <label class="check-label">
            <input type="checkbox" id="ext-sim-cebraspe" class="checkbox">
            <span>Regra Cebraspe (1 errada anula 1 certa)</span>
          </label>
          <button type="submit" class="btn btn-primary w-full">Salvar placar</button>
        </form>

        <div class="panel">
          <div class="panel-head">
            <h3 class="panel-title">Histórico</h3>
            <span class="num text-xs text-muted">${state.simulados.length}</span>
          </div>
          ${state.simulados.length === 0 ? `<div class="empty-state">Nenhum simulado salvo ainda.</div>` : `
            <div class="row" style="align-items:flex-end; gap:6px; height:80px; padding-bottom:10px; border-bottom:1px solid var(--border); margin-bottom:10px">
              ${recent.map((s) => `
                <div style="flex:1; display:flex; flex-direction:column; align-items:center; gap:3px" title="${escapeHtml(s.title)} · ${s.pct}%">
                  <span class="num" style="font-size:0.64rem; color:var(--text-muted)">${s.pct}%</span>
                  <div style="width:100%; max-width:26px; height:52px; background:var(--bg-elevated); border-radius:2px; display:flex; align-items:flex-end; overflow:hidden">
                    <div style="width:100%; height:${Math.max(6, s.pct)}%; background:${s.pct >= 80 ? 'var(--status-ok)' : s.pct >= 60 ? 'var(--status-warn)' : 'var(--status-err)'}"></div>
                  </div>
                </div>
              `).join('')}
            </div>
            <div class="row-list" style="max-height:210px; overflow-y:auto">
              ${state.simulados.map((s) => `
                <div class="row-item">
                  <div style="min-width:0">
                    <div class="text-xs font-medium">${escapeHtml(s.title || s.name)}</div>
                    <div class="text-xs text-muted num">${s.correct}/${s.total} · ${formatDateBR(s.date)} · ${s.source === 'offline' ? 'App' : 'Externa'}</div>
                  </div>
                  <div class="row" style="gap:6px">
                    <span class="num text-xs font-semibold ${s.pct >= 80 ? 'text-ok' : s.pct >= 60 ? 'text-warn' : 'text-err'}">${s.pct}%</span>
                    <button type="button" class="btn btn-sm btn-icon btn-ghost" data-del-sim="${s.id}" aria-label="Remover">${icon('x', 13)}</button>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>

      ${subjEntries.length > 0 ? `
        <div class="panel">
          <div class="panel-head"><h3 class="panel-title">Desempenho por matéria (simulados no app)</h3></div>
          <div class="grid grid-2" style="gap:14px">
            ${subjEntries.map(([subj, d]) => {
              const p = Math.round((d.correct / d.total) * 100);
              return `
                <div>
                  <div class="row-between text-xs" style="margin-bottom:5px">
                    <span>${escapeHtml(subj)}</span>
                    <span class="num ${p >= 80 ? 'text-ok' : p >= 60 ? 'text-warn' : 'text-err'}">${p}% (${d.correct}/${d.total})</span>
                  </div>
                  <div class="progress-track">
                    <div class="progress-fill ${p >= 80 ? 'ok' : p >= 60 ? 'warn' : 'err'}" style="width:${p}%"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}

      <div class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Legislação oficial (Planalto)</h3>
            <p class="panel-subtitle">Acesso direto à fonte atualizada.</p>
          </div>
        </div>
        <div class="grid grid-4" style="gap:10px">
          ${LEI_SECA_LINKS.map((l) => `
            <a href="${l.url}" target="_blank" rel="noopener" style="padding:10px 0; border-bottom:1px solid var(--border); display:flex; flex-direction:column; gap:3px">
              <div class="row-between">
                <span class="text-xs font-semibold">${escapeHtml(l.title)}</span>
                ${icon('external-link', 12, 'text-muted')}
              </div>
              <span class="text-xs text-muted">${escapeHtml(l.desc)}</span>
            </a>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

export function renderSimuladosView(container, state, ctx) {
  const sub = state.ui.simSubTab || 'run';
  container.innerHTML = `
    <div class="stack-md">
      <div>
        <div class="tabs">
          <button type="button" class="tab-btn ${sub === 'run' ? 'is-active' : ''}" data-sim-sub="run">Simulado</button>
          <button type="button" class="tab-btn ${sub === 'bank' ? 'is-active' : ''}" data-sim-sub="bank">Banco e JSON (${state.questions.length})</button>
          <button type="button" class="tab-btn ${sub === 'history' ? 'is-active' : ''}" data-sim-sub="history">Histórico e leis</button>
        </div>
      </div>

      ${sub === 'run' ? renderRunTab(state) : sub === 'bank' ? renderBankTab(state, ctx) : renderHistoryTab(state)}
    </div>
  `;

  if (quizKeyHandler) document.removeEventListener('keydown', quizKeyHandler);
  quizKeyHandler = (e) => {
    if (document.activeElement?.matches('input, textarea, select')) return;
    if (state.settings.activeTab !== 'simulados' || !quiz.active) return;
    if (['1', '2', '3', '4'].includes(e.key)) {
      const idx = Number(e.key) - 1;
      const btn = container.querySelector(`[data-pick-opt="${idx}"]`);
      btn?.click();
    } else if (e.key === 'Enter') {
      const next = container.querySelector('#btn-next-q') || container.querySelector('#btn-finish-quiz');
      if (next) {
        e.preventDefault();
        next.click();
      }
    }
  };
  document.addEventListener('keydown', quizKeyHandler);

  container.querySelectorAll('[data-sim-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateState((s) => { s.ui.simSubTab = btn.dataset.simSub; });
    });
  });

  container.querySelectorAll('[data-start-count]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const count = Number(btn.dataset.startCount);
      const subjectId = container.querySelector('#sim-start-subj')?.value || 'all';
      beginQuickQuiz({ count, subjectId });
      renderSimuladosView(container, getState());
    });
  });

  container.querySelectorAll('[data-pick-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = quiz.questions[quiz.currentIdx];
      quiz.answers[q.id] = Number(btn.dataset.pickOpt);
      renderSimuladosView(container, getState());
    });
  });

  container.querySelector('#btn-prev-q')?.addEventListener('click', () => {
    if (quiz.currentIdx > 0) {
      quiz.currentIdx -= 1;
      renderSimuladosView(container, getState());
    }
  });

  container.querySelector('#btn-next-q')?.addEventListener('click', () => {
    if (quiz.currentIdx < quiz.questions.length - 1) {
      quiz.currentIdx += 1;
      renderSimuladosView(container, getState());
    }
  });

  container.querySelector('#btn-finish-quiz')?.addEventListener('click', finishQuiz);

  container.querySelector('#btn-cancel-quiz')?.addEventListener('click', () => {
    confirmDialog({
      title: 'Sair do simulado?',
      message: 'As respostas desta tentativa serão descartadas.',
      confirmLabel: 'Sair',
      danger: true,
      onConfirm() {
        stopQuizTimer();
        quiz.active = false;
        quiz.finished = false;
        renderSimuladosView(container, getState());
      }
    });
  });

  container.querySelector('#btn-new-quiz')?.addEventListener('click', () => {
    quiz.active = false;
    quiz.finished = false;
    quiz.result = null;
    renderSimuladosView(container, getState());
  });

  container.querySelectorAll('[data-ask-ai-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = quiz.questions.find((x) => x.id === btn.dataset.askAiQ);
      if (q && ctx?.askMentorAbout) ctx.askMentorAbout({ kind: 'explain_question', question: q });
    });
  });

  container.querySelectorAll('[data-send-fc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = quiz.questions.find((x) => x.id === btn.dataset.sendFc);
      if (!q) return;
      const letters = ['A', 'B', 'C', 'D'];
      const correctTxt = `${letters[q.answerIndex]}) ${q.options[q.answerIndex]}`;
      updateState((s) => {
        s.flashcards.unshift({
          id: uid('fc'),
          subjectId: q.subjectId || 'port',
          subject: q.subject || 'Geral',
          front: q.statement,
          back: `Correta: ${correctTxt}\n\n${q.explanation}`,
          ease: 2.5,
          interval: 0,
          reps: 0,
          lapses: 1,
          dueDate: null,
          createdAt: todayISO()
        });
      });
      quiz.sentToFc.add(q.id);
      renderSimuladosView(container, getState());
      showToast('Questão enviada para os flashcards.');
    });
  });

  container.querySelector('#add-question-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const subjectId = container.querySelector('#nq-subj').value;
    const subjObj = state.edital.find((s) => s.id === subjectId);
    const q = {
      id: uid('q'),
      subjectId,
      subject: subjObj ? subjObj.shortName : 'Geral',
      difficulty: 'Média',
      lawRef: container.querySelector('#nq-ref').value.trim(),
      statement: container.querySelector('#nq-statement').value.trim(),
      options: [0, 1, 2, 3].map((i) => container.querySelector(`#nq-opt-${i}`).value.trim()),
      answerIndex: Number(container.querySelector('#nq-ans').value),
      explanation: container.querySelector('#nq-exp').value.trim()
    };
    updateState((s) => { s.questions.unshift(q); });
    showToast('Questão salva no banco.');
  });

  container.querySelector('#btn-fill-json-tpl')?.addEventListener('click', () => {
    const ta = container.querySelector('#bulk-json-input');
    if (ta) ta.value = JSON_TEMPLATE;
  });

  container.querySelector('#btn-import-bulk-json')?.addEventListener('click', () => {
    const raw = container.querySelector('#bulk-json-input')?.value.trim();
    if (!raw) return showToast('Cole o JSON das questões primeiro.', 'warn');
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) throw new Error('Informe um array JSON.');
      let added = 0;
      let skipped = 0;
      updateState((s) => {
        const existing = new Set(s.questions.map((x) => x.statement.trim().toLowerCase()));
        parsed.forEach((item) => {
          if (!item.statement || !Array.isArray(item.options) || item.options.length < 2) return;
          const ans = Number(item.answerIndex);
          if (Number.isNaN(ans) || ans < 0 || ans >= item.options.length) return;
          const key = String(item.statement).trim().toLowerCase();
          if (existing.has(key)) { skipped += 1; return; }
          existing.add(key);
          s.questions.unshift({
            id: uid('q'),
            subjectId: item.subjectId || 'lei13022',
            subject: item.subject || 'Geral',
            difficulty: item.difficulty || 'Média',
            statement: String(item.statement).trim(),
            options: item.options.map(String),
            answerIndex: ans,
            lawRef: String(item.lawRef || ''),
            explanation: String(item.explanation || 'Sem comentário informado.')
          });
          added += 1;
        });
      });
      showToast(`${added} adicionada(s), ${skipped} já existiam.`);
    } catch (err) {
      showToast(`JSON inválido: ${err.message}`, 'err');
    }
  });

  container.querySelectorAll('[data-pub-q]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const q = state.questions.find((x) => x.id === btn.dataset.pubQ);
      if (!q || !state.cloud?.activeGroupId) return;
      btn.disabled = true;
      try {
        await publishSharedQuestion(state.cloud.activeGroupId, q);
        showToast('Questão publicada na turma.');
      } catch (err) {
        showToast(err?.message || 'Erro ao publicar.', 'err');
        btn.disabled = false;
      }
    });
  });

  container.querySelectorAll('[data-del-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.delQ;
      confirmDialog({
        title: 'Remover questão?',
        message: 'A questão será removida do banco local.',
        confirmLabel: 'Remover',
        danger: true,
        onConfirm() {
          updateState((s) => { s.questions = s.questions.filter((q) => q.id !== id); });
        }
      });
    });
  });

  container.querySelector('#ext-sim-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const total = Math.max(1, Number(container.querySelector('#ext-sim-total').value));
    const correct = Math.max(0, Number(container.querySelector('#ext-sim-correct').value));
    const wrong = Math.max(0, Number(container.querySelector('#ext-sim-wrong').value));
    const cebraspe = container.querySelector('#ext-sim-cebraspe').checked;
    const net = cebraspe ? Math.max(0, correct - wrong) : correct;
    const pct = Math.round((net / total) * 100);
    updateState((s) => {
      s.simulados.unshift({
        id: uid('sim'),
        date: todayISO(),
        title: container.querySelector('#ext-sim-name').value.trim(),
        banca: container.querySelector('#ext-sim-banca').value.trim(),
        source: 'external',
        total,
        correct: net,
        wrong,
        pct,
        durationSec: 0,
        bySubject: []
      });
      logActivity({ questions: total, correct: Math.min(total, correct) });
    });
    showToast(`Prova externa registrada: ${pct}%.`);
  });

  container.querySelectorAll('[data-del-sim]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateState((s) => { s.simulados = s.simulados.filter((x) => x.id !== btn.dataset.delSim); });
    });
  });
}
