/**
 * Caderno de Erros & Flashcards 3D com Repetição Espaçada (SM-2)
 * Atalhos de teclado: Espaço vira o card · teclas 1–4 avaliam após virar.
 */
import { icon } from '../icons.js';
import { getFlashcardStats, isCardDue, isCardMastered, previewIntervals, rateFlashcardSRS } from '../srs.js';
import { logActivity, todayISO, uid, updateState } from '../state.js';
import { publishSharedFlashcard } from '../turma-service.js';
import { confirmDialog, escapeHtml, formatDateBR, showToast } from '../ui.js';

let currentIdx = 0;
let isFlipped = false;
let keyHandler = null;

function getFilteredCards(state) {
  const mode = state.ui.fcFilter || 'due';
  const subj = state.ui.fcSubject || 'all';
  const todayStr = todayISO();

  return state.flashcards.filter((c) => {
    if (subj !== 'all' && c.subjectId !== subj) return false;
    if (mode === 'due') return isCardDue(c, todayStr);
    if (mode === 'hard') return c.lastRating === 'again' || c.lastRating === 'hard' || (c.lapses || 0) > 0;
    if (mode === 'mastered') return isCardMastered(c);
    return true;
  });
}

export function renderFlashcardsView(container, state, ctx) {
  const canPublish = Boolean(ctx?.getCloudUser?.() && state.cloud?.activeGroupId);
  const stats = getFlashcardStats(state.flashcards);
  const queue = getFilteredCards(state);
  if (currentIdx >= queue.length) currentIdx = 0;
  const activeCard = queue[currentIdx] || null;
  const previews = activeCard ? previewIntervals(activeCard) : null;
  const subjects = [...new Map(state.flashcards.map((c) => [c.subjectId, c.subject])).entries()];

  container.innerHTML = `
    <div class="stack">
      <section class="metric-strip">
        <div class="metric-cell">
          <div class="metric-label">Para hoje</div>
          <div class="metric-value ${stats.due > 0 ? 'text-warn' : 'text-ok'}">${stats.due}</div>
          <div class="metric-sub">Fila prioritária</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Novos</div>
          <div class="metric-value text-accent">${stats.fresh}</div>
          <div class="metric-sub">Nunca revisados</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Dominados</div>
          <div class="metric-value text-ok">${stats.mastered}</div>
          <div class="metric-sub">Intervalo de 14d ou mais</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Total</div>
          <div class="metric-value">${stats.total}</div>
          <div class="metric-sub">${stats.hard} marcados difíceis</div>
        </div>
      </section>

      <section class="grid-split">
        <div class="stack-md">
          <div class="row-between" style="flex-wrap:wrap; gap:8px">
            <div class="tabs">
              ${[
                { id: 'due', label: `Hoje (${stats.due})` },
                { id: 'hard', label: 'Difíceis' },
                { id: 'mastered', label: 'Dominados' },
                { id: 'all', label: 'Todos' }
              ].map((f) => `
                <button type="button" class="tab-btn ${state.ui.fcFilter === f.id ? 'is-active' : ''}" data-fc-filter="${f.id}">
                  ${f.label}
                </button>
              `).join('')}
            </div>

            <select id="fc-subject-filter" class="select input-sm" style="max-width:190px">
              <option value="all" ${state.ui.fcSubject === 'all' ? 'selected' : ''}>Todas as matérias</option>
              ${subjects.map(([id, name]) => `<option value="${id}" ${state.ui.fcSubject === id ? 'selected' : ''}>${escapeHtml(name)}</option>`).join('')}
            </select>
          </div>

          ${!activeCard ? `
            <div class="panel empty-state" style="padding:44px 20px">
              <div style="margin-bottom:8px; color:var(--status-ok)">${icon('check-circle', 28)}</div>
              <div class="text-sm font-medium text-primary">Nenhum card pendente neste filtro.</div>
              <p class="text-xs text-muted" style="margin:6px 0 14px">Você pode revisar todo o deck ou criar novos cards a partir de erros.</p>
              <button type="button" class="btn btn-sm btn-primary" data-fc-filter="all">Ver todos os cards</button>
            </div>
          ` : `
            <div class="row-between text-xs text-muted">
              <span class="num">Card ${currentIdx + 1} de ${queue.length}</span>
              <span class="hide-mobile"><span class="kbd">Espaço</span> virar · <span class="kbd">1</span>–<span class="kbd">4</span> avaliar</span>
            </div>

            <div class="fc-scene" id="fc-scene" role="button" tabindex="0" aria-label="Virar flashcard">
              <div class="fc-card ${isFlipped ? 'is-flipped' : ''}" id="fc-card-inner">
                <div class="fc-face">
                  <div class="row-between">
                    <span class="tag">${escapeHtml(activeCard.subject)}</span>
                    <span class="num text-xs text-muted">${activeCard.reps ? `Rev. ${activeCard.reps}x` : 'Novo'}</span>
                  </div>
                  <div class="fc-question">${escapeHtml(activeCard.front)}</div>
                  <div class="text-xs text-muted">Toque no card para revelar a resposta</div>
                </div>
                <div class="fc-face fc-face-back">
                  <div class="row-between">
                    <span class="tag tag-accent">Resposta</span>
                    <span class="num text-xs text-muted">${activeCard.dueDate ? `Próxima: ${formatDateBR(activeCard.dueDate)}` : 'Primeira revisão'}</span>
                  </div>
                  <div class="fc-answer" style="white-space:pre-line">${escapeHtml(activeCard.back)}</div>
                  <div class="text-xs text-muted">Selecione abaixo sua avaliação de memória</div>
                </div>
              </div>
            </div>

            <div class="srs-rating-grid">
              <button type="button" class="srs-btn srs-again" data-rate="again">
                <span>Errei</span><small>${previews.again}</small>
              </button>
              <button type="button" class="srs-btn srs-hard" data-rate="hard">
                <span>Difícil</span><small>${previews.hard}</small>
              </button>
              <button type="button" class="srs-btn srs-good" data-rate="good">
                <span>Bom</span><small>${previews.good}</small>
              </button>
              <button type="button" class="srs-btn srs-easy" data-rate="easy">
                <span>Fácil</span><small>${previews.easy}</small>
              </button>
            </div>
          `}
        </div>

        <div class="stack-md">
          <form id="add-fc-form" class="panel stack-sm">
            <h3 class="panel-title">Novo flashcard</h3>
            <p class="panel-subtitle">Adicione erros de questões ou artigos importantes.</p>
            <div class="field">
              <label for="fc-new-subj">Matéria</label>
              <select id="fc-new-subj" class="select input-sm">
                ${state.edital.map((s) => `<option value="${s.id}">${escapeHtml(s.shortName)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="fc-new-front">Frente (pergunta)</label>
              <textarea id="fc-new-front" class="textarea" required placeholder="Ex.: Diferença entre concussão e corrupção passiva?"></textarea>
            </div>
            <div class="field">
              <label for="fc-new-back">Verso (resposta)</label>
              <textarea id="fc-new-back" class="textarea" required placeholder="Concussão: exigir vantagem. Corrupção passiva: solicitar, receber ou aceitar promessa."></textarea>
            </div>
            <button type="submit" class="btn btn-primary w-full">Salvar card</button>
          </form>

          <div class="panel">
            <div class="panel-head">
              <h3 class="panel-title">Lista do filtro</h3>
              <span class="num text-xs text-muted">${queue.length}</span>
            </div>
            <div class="row-list" style="max-height:260px; overflow-y:auto">
              ${queue.slice(0, 30).map((c, idx) => `
                <div class="row-item">
                  <button type="button" style="flex:1; min-width:0; text-align:left; background:none; border:none; padding:0" data-jump-idx="${idx}">
                    <div class="text-xs text-muted num">${escapeHtml(c.subject)} · ${c.dueDate ? formatDateBR(c.dueDate) : 'Novo'}</div>
                    <div class="text-xs truncate text-primary" style="margin-top:2px">${escapeHtml(c.front)}</div>
                  </button>
                  <div class="row" style="gap:2px">
                    ${canPublish ? `<button type="button" class="btn btn-sm btn-icon btn-ghost" data-pub-fc="${c.id}" title="Publicar na turma">${icon('users', 13)}</button>` : ''}
                    <button type="button" class="btn btn-sm btn-icon btn-ghost" data-del-fc="${c.id}" aria-label="Excluir">${icon('trash', 14)}</button>
                  </div>
                </div>
              `).join('')}
              ${queue.length === 0 ? `<div class="empty-state" style="padding:12px">Nenhum card neste filtro.</div>` : ''}
            </div>
          </div>
        </div>
      </section>
    </div>
  `;

  if (keyHandler) document.removeEventListener('keydown', keyHandler);
  keyHandler = (e) => {
    if (document.activeElement?.matches('input, textarea, select')) return;
    if (state.settings.activeTab !== 'flashcards') return;
    if (e.code === 'Space' && activeCard) {
      e.preventDefault();
      isFlipped = !isFlipped;
      container.querySelector('#fc-card-inner')?.classList.toggle('is-flipped', isFlipped);
    } else if (isFlipped && activeCard && ['1', '2', '3', '4'].includes(e.key)) {
      const map = { '1': 'again', '2': 'hard', '3': 'good', '4': 'easy' };
      container.querySelector(`[data-rate="${map[e.key]}"]`)?.click();
    }
  };
  document.addEventListener('keydown', keyHandler);

  container.querySelectorAll('[data-fc-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentIdx = 0;
      isFlipped = false;
      updateState((s) => { s.ui.fcFilter = btn.dataset.fcFilter; });
    });
  });

  container.querySelector('#fc-subject-filter')?.addEventListener('change', (e) => {
    currentIdx = 0;
    isFlipped = false;
    updateState((s) => { s.ui.fcSubject = e.target.value; });
  });

  const scene = container.querySelector('#fc-scene');
  if (scene) {
    const flip = () => {
      isFlipped = !isFlipped;
      container.querySelector('#fc-card-inner')?.classList.toggle('is-flipped', isFlipped);
    };
    scene.addEventListener('click', flip);
    scene.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        flip();
      }
    });
  }

  container.querySelectorAll('[data-rate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!activeCard) return;
      const rating = btn.dataset.rate;
      let res = null;
      updateState((s) => {
        const card = s.flashcards.find((x) => x.id === activeCard.id);
        if (!card) return;
        res = rateFlashcardSRS(card, rating);
        logActivity({ cards: 1, minutes: 1 });
      });
      isFlipped = false;
      if (rating === 'again') {
        currentIdx = (currentIdx + 1) % Math.max(1, queue.length);
        showToast('Reagendado para hoje.', 'warn');
      } else {
        if (state.ui.fcFilter !== 'due') currentIdx += 1;
        showToast(`Próxima revisão: ${res.interval === 0 ? 'hoje' : `em ${res.interval}d`}.`);
      }
    });
  });

  container.querySelectorAll('[data-jump-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentIdx = Number(btn.dataset.jumpIdx);
      isFlipped = false;
      renderFlashcardsView(container, state);
    });
  });

  container.querySelectorAll('[data-pub-fc]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const fc = state.flashcards.find((x) => x.id === btn.dataset.pubFc);
      if (!fc || !state.cloud?.activeGroupId) return;
      btn.disabled = true;
      try {
        await publishSharedFlashcard(state.cloud.activeGroupId, fc);
        showToast('Flashcard publicado na turma.');
      } catch (err) {
        showToast(err?.message || 'Erro ao publicar.', 'err');
        btn.disabled = false;
      }
    });
  });

  container.querySelectorAll('[data-del-fc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.delFc;
      confirmDialog({
        title: 'Excluir flashcard?',
        message: 'O card será removido permanentemente deste dispositivo.',
        confirmLabel: 'Excluir',
        danger: true,
        onConfirm() {
          updateState((s) => { s.flashcards = s.flashcards.filter((c) => c.id !== id); });
          showToast('Card excluído.');
        }
      });
    });
  });

  container.querySelector('#add-fc-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const subjectId = container.querySelector('#fc-new-subj').value;
    const subjObj = state.edital.find((s) => s.id === subjectId);
    const front = container.querySelector('#fc-new-front').value.trim();
    const back = container.querySelector('#fc-new-back').value.trim();
    if (!front || !back) return;
    updateState((s) => {
      s.flashcards.unshift({
        id: uid('fc'),
        subjectId,
        subject: subjObj ? subjObj.shortName : 'Geral',
        front,
        back,
        ease: 2.5,
        interval: 0,
        reps: 0,
        lapses: 0,
        dueDate: null,
        createdAt: todayISO()
      });
    });
    currentIdx = 0;
    isFlipped = false;
    showToast('Flashcard salvo na fila de hoje.');
  });
}
