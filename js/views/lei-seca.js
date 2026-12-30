/**
 * Leitor Editorial Offline — Lei nº 13.022/2014 (Estatuto Geral das Guardas Municipais)
 */
import { LEI_13022_ARTICLES } from '../../data/lei13022-data.js';
import { icon } from '../icons.js';
import { logActivity, todayISO, uid, updateState } from '../state.js';
import { escapeHtml, showToast } from '../ui.js';

export function renderLeiSecaView(container, state, ctx) {
  const filter = state.ui.leiFilter || 'all';
  const search = (state.ui.leiSearch || '').trim().toLowerCase();
  const readSet = new Set(state.lei13022.readIds || []);
  const hiSet = new Set(state.lei13022.highlightedIds || []);

  const readCount = readSet.size;
  const totalCount = LEI_13022_ARTICLES.length;
  const readPct = Math.round((readCount / totalCount) * 100);

  const visible = LEI_13022_ARTICLES.filter((a) => {
    if (filter === 'high' && !a.highYield) return false;
    if (filter === 'highlighted' && !hiSet.has(a.id)) return false;
    if (filter === 'unread' && readSet.has(a.id)) return false;
    if (!search) return true;
    return `${a.number} ${a.title} ${a.text} ${a.examTip}`.toLowerCase().includes(search);
  });

  container.innerHTML = `
    <div class="stack-md">
      <section class="panel">
        <div class="row-between" style="flex-wrap:wrap; gap:10px; margin-bottom:10px">
          <div>
            <h3 class="panel-title">Lei 13.022/2014 — Estatuto Geral das Guardas Municipais</h3>
            <p class="panel-subtitle">Leitura offline em blocos, com marcação e observações de prova.</p>
          </div>
          <a href="https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l13022.htm" target="_blank" rel="noopener" class="btn btn-sm">
            Planalto ${icon('external-link', 13)}
          </a>
        </div>
        <div class="row-between text-xs" style="margin-bottom:6px">
          <span class="num text-secondary">${readCount}/${totalCount} blocos lidos</span>
          <span class="num text-ok">${readPct}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ok" style="width:${readPct}%"></div>
        </div>
      </section>

      <div class="row-between" style="flex-wrap:wrap; gap:10px">
        <div class="tabs">
          ${[
            { id: 'all', label: `Todos (${totalCount})` },
            { id: 'high', label: 'Mais cobrados' },
            { id: 'highlighted', label: `Grifados (${hiSet.size})` },
            { id: 'unread', label: `Não lidos (${totalCount - readCount})` }
          ].map((f) => `
            <button type="button" class="tab-btn ${filter === f.id ? 'is-active' : ''}" data-lei-filter="${f.id}">
              ${f.label}
            </button>
          `).join('')}
        </div>
        <input type="search" id="lei-search-input" class="input input-sm" style="max-width:260px"
          value="${escapeHtml(state.ui.leiSearch || '')}" placeholder="Buscar artigo ou termo...">
      </div>

      <section class="panel" style="padding:0; overflow:hidden">
        ${visible.map((art) => {
          const isRead = readSet.has(art.id);
          const isHi = hiSet.has(art.id);
          return `
            <article class="article-row ${isRead ? 'is-read' : ''} ${isHi ? 'is-highlighted' : ''}">
              <div class="row-between" style="flex-wrap:wrap; gap:8px; margin-bottom:10px">
                <div class="row-wrap" style="gap:8px">
                  <span class="num text-xs font-semibold text-accent">${escapeHtml(art.number)}</span>
                  <strong class="text-sm">${escapeHtml(art.title)}</strong>
                  ${art.highYield ? `<span class="tag tag-err">Alta incidência</span>` : ''}
                </div>
                <span class="text-xs text-muted">${escapeHtml(art.chapter)}</span>
              </div>

              <p class="prose-read text-sm" style="margin:0; white-space:pre-line; line-height:1.65">${escapeHtml(art.text)}</p>

              <div class="exam-note">
                <strong class="text-primary">Atenção em prova:</strong> ${escapeHtml(art.examTip)}
              </div>

              <div class="row-wrap" style="margin-top:12px">
                <button type="button" class="btn btn-sm ${isRead ? 'btn-ok' : ''}" data-toggle-read="${art.id}">
                  ${icon('check', 13)} ${isRead ? 'Lido' : 'Marcar lido'}
                </button>
                <button type="button" class="btn btn-sm ${isHi ? 'btn-warn' : ''}" data-toggle-hi="${art.id}">
                  ${icon('bookmark', 13)} ${isHi ? 'Grifado' : 'Grifar'}
                </button>
                <button type="button" class="btn btn-sm" data-art-to-fc="${art.id}">
                  ${icon('layers', 13)} Criar flashcard
                </button>
                <button type="button" class="btn btn-sm" data-art-ask-ai="${art.id}">
                  ${icon('sparkles', 13)} Tirar dúvida (IA)
                </button>
              </div>
            </article>
          `;
        }).join('')}
        ${visible.length === 0 ? `<div class="empty-state">Nenhum artigo encontrado nesse filtro.</div>` : ''}
      </section>
    </div>
  `;

  container.querySelectorAll('[data-lei-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateState((s) => { s.ui.leiFilter = btn.dataset.leiFilter; });
    });
  });

  container.querySelector('#lei-search-input')?.addEventListener('input', (e) => {
    updateState((s) => { s.ui.leiSearch = e.target.value; }, { save: false, render: false });
    renderLeiSecaView(container, state);
    const inp = container.querySelector('#lei-search-input');
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
  });

  container.querySelectorAll('[data-toggle-read]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.toggleRead;
      updateState((s) => {
        const list = s.lei13022.readIds;
        const idx = list.indexOf(id);
        if (idx >= 0) list.splice(idx, 1);
        else { list.push(id); logActivity({ minutes: 2 }); }
      });
    });
  });

  container.querySelectorAll('[data-toggle-hi]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.toggleHi;
      updateState((s) => {
        const list = s.lei13022.highlightedIds;
        const idx = list.indexOf(id);
        if (idx >= 0) list.splice(idx, 1);
        else list.push(id);
      });
    });
  });

  container.querySelectorAll('[data-art-ask-ai]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const art = LEI_13022_ARTICLES.find((a) => a.id === btn.dataset.artAskAi);
      if (art && ctx?.askMentorAbout) ctx.askMentorAbout({ kind: 'explain_article', article: art });
    });
  });

  container.querySelectorAll('[data-art-to-fc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const art = LEI_13022_ARTICLES.find((a) => a.id === btn.dataset.artToFc);
      if (!art) return;
      const front = `Lei 13.022/2014 — ${art.number}: ${art.title}?`;
      if (state.flashcards.some((c) => c.front === front)) {
        showToast('Este artigo já está nos flashcards.', 'info');
        return;
      }
      updateState((s) => {
        s.flashcards.unshift({
          id: uid('fc'),
          subjectId: 'lei13022',
          subject: 'Lei 13.022/2014',
          front,
          back: `${art.text}\n\nAtenção em prova: ${art.examTip}`,
          ease: 2.5,
          interval: 0,
          reps: 0,
          lapses: 0,
          dueDate: null,
          createdAt: todayISO()
        });
      });
      showToast(`${art.number} adicionado aos flashcards.`);
    });
  });
}
