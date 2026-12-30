/**
 * Edital Verticalizado Inteligente + Revisão Espaçada (24h, 7d, 15d, 30d)
 */
import { icon } from '../icons.js';
import { advanceTopicReview, autoScheduleFirstReview, getDueTopics, getTopicReviewStatus } from '../srs.js';
import { logActivity, todayISO, uid, updateState } from '../state.js';
import { escapeHtml, formatDateBR, showToast } from '../ui.js';

const openNotesIds = new Set();

function renderSubjectList(state) {
  const filter = state.ui.editalFilter || 'all';
  const search = (state.ui.editalSearch || '').trim().toLowerCase();
  const todayStr = todayISO();

  const subjects = state.edital
    .map((subj) => {
      if (['1', '2', '3'].includes(filter) && String(subj.layer) !== filter) return null;
      const topics = subj.topics.filter((t) => {
        if (filter === 'due') {
          const st = getTopicReviewStatus(t, todayStr).status;
          if (st !== 'overdue' && st !== 'due') return false;
        }
        if (!search) return true;
        return t.title.toLowerCase().includes(search)
          || subj.name.toLowerCase().includes(search)
          || (t.notes || '').toLowerCase().includes(search);
      });
      if (topics.length === 0) return null;
      return { ...subj, visibleTopics: topics };
    })
    .filter(Boolean);

  if (subjects.length === 0) {
    return `<div class="panel empty-state">
      ${filter === 'due'
        ? 'Nenhuma revisão espaçada vencendo hoje.'
        : 'Nenhum tópico encontrado para esse filtro.'}
    </div>`;
  }

  return subjects.map((subj) => {
    const totalChecks = subj.topics.reduce((a, t) => a + 2 + (t.hasLei ? 1 : 0), 0);
    const doneChecks = subj.topics.reduce((a, t) => a + (t.theory ? 1 : 0) + (t.qTotal > 0 ? 1 : 0) + (t.hasLei && t.leiSeca ? 1 : 0), 0);
    const pct = totalChecks > 0 ? Math.round((doneChecks / totalChecks) * 100) : 0;
    const qTotal = subj.topics.reduce((a, t) => a + Number(t.qTotal || 0), 0);
    const qCorrect = subj.topics.reduce((a, t) => a + Number(t.qCorrect || 0), 0);
    const qPct = qTotal > 0 ? Math.round((qCorrect / qTotal) * 100) : null;

    return `
      <section class="subject-section">
        <div class="subject-head">
          <div class="row-between" style="flex-wrap:wrap; margin-bottom:10px">
            <div class="row-wrap" style="gap:8px">
              <span class="num text-xs text-muted">Camada ${subj.layer}</span>
              <h3 class="panel-title">${escapeHtml(subj.name)}</h3>
              ${subj.tag ? `<span class="tag">${escapeHtml(subj.tag)}</span>` : ''}
            </div>
            <div class="row-wrap" style="gap:10px">
              ${qPct !== null ? `<span class="num text-xs ${qPct >= 80 ? 'text-ok' : qPct >= 60 ? 'text-warn' : 'text-err'}">${qPct}% (${qCorrect}/${qTotal})</span>` : ''}
              <span class="num text-xs font-semibold text-primary">${pct}%</span>
            </div>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${pct === 100 ? 'ok' : ''}" style="width:${pct}%"></div>
          </div>
        </div>

        <div>
          ${subj.visibleTopics.map((t) => {
            const topicQ = t.qTotal > 0 ? Math.round((t.qCorrect / t.qTotal) * 100) : null;
            const qCls = topicQ === null ? 'text-muted' : topicQ >= 80 ? 'text-ok' : topicQ >= 60 ? 'text-warn' : 'text-err';
            const rev = getTopicReviewStatus(t, todayStr);
            const revCls = rev.tone === 'rose' ? 'tag-err' : rev.tone === 'amber' ? 'tag-warn' : rev.tone === 'emerald' ? 'tag-ok' : '';
            const notesOpen = openNotesIds.has(t.id);
            const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(t.title + ' ' + subj.shortName + ' concurso GCM')}`;
            const qcUrl = `https://www.google.com/search?q=${encodeURIComponent('site:qconcursos.com ' + t.title + ' ' + subj.shortName)}`;

            return `
              <div class="topic-row">
                <div class="row-between" style="flex-wrap:wrap; align-items:flex-start; gap:10px">
                  <div style="flex:1; min-width:220px">
                    <div class="text-sm font-medium" style="line-height:1.4">${escapeHtml(t.title)}</div>
                    <div class="row-wrap" style="margin-top:6px; gap:12px">
                      <a href="${ytUrl}" target="_blank" rel="noopener" class="inline-link">${icon('play', 12)} YouTube</a>
                      <a href="${qcUrl}" target="_blank" rel="noopener" class="inline-link">${icon('external-link', 12)} Qconcursos</a>
                      ${subj.leiUrl ? `<a href="${subj.leiUrl}" target="_blank" rel="noopener" class="inline-link">${icon('book-open', 12)} Planalto</a>` : ''}
                      ${subj.hasInternalReader ? `<button type="button" class="inline-link text-accent" data-open-reader>${icon('book-open', 12)} Leitor offline</button>` : ''}
                      <button type="button" class="inline-link" data-toggle-note="${t.id}">${icon('note', 12)} ${t.notes ? 'Nota salva' : 'Nota'}</button>
                    </div>
                  </div>

                  <div class="topic-controls">
                    <label class="check-label">
                      <input type="checkbox" class="checkbox" ${t.theory ? 'checked' : ''} data-toggle-field="theory" data-subj="${subj.id}" data-topic="${t.id}">
                      <span>Teoria</span>
                    </label>
                    ${t.hasLei ? `
                      <label class="check-label">
                        <input type="checkbox" class="checkbox" ${t.leiSeca ? 'checked' : ''} data-toggle-field="leiSeca" data-subj="${subj.id}" data-topic="${t.id}">
                        <span>Lei seca</span>
                      </label>
                    ` : ''}

                    <div class="topic-q-box" title="Questões feitas / Acertos">
                      <input type="number" min="0" class="input input-sm" value="${t.qTotal}" aria-label="Questões feitas"
                        data-q-field="qTotal" data-subj="${subj.id}" data-topic="${t.id}">
                      <span class="text-muted text-xs">/</span>
                      <input type="number" min="0" class="input input-sm" value="${t.qCorrect}" aria-label="Acertos"
                        data-q-field="qCorrect" data-subj="${subj.id}" data-topic="${t.id}">
                      <span class="num text-xs font-medium ${qCls}" style="min-width:36px; text-align:right">${topicQ !== null ? `${topicQ}%` : '--'}</span>
                    </div>

                    <div class="row" style="gap:6px">
                      <span class="tag ${revCls} num" title="${t.nextReviewDate ? `Próxima: ${formatDateBR(t.nextReviewDate)}` : 'Marque teoria ou lei para agendar'}">
                        ${escapeHtml(rev.label)}
                      </span>
                      <button type="button" class="btn btn-sm ${rev.status === 'overdue' || rev.status === 'due' ? 'btn-ok' : ''}"
                        data-mark-reviewed data-subj="${subj.id}" data-topic="${t.id}">
                        ${icon('check', 13)}
                        ${rev.status === 'none' ? 'Agendar' : 'Revisei'}
                      </button>
                    </div>
                  </div>
                </div>

                ${notesOpen ? `
                  <div class="topic-notes-panel">
                    <textarea class="textarea" placeholder="Anotações rápidas, artigos ou erros frequentes deste tópico..."
                      data-note-input data-subj="${subj.id}" data-topic="${t.id}">${escapeHtml(t.notes || '')}</textarea>
                    <div class="row-between">
                      <span class="text-xs text-muted">Salvo automaticamente ao sair do campo.</span>
                      <button type="button" class="btn btn-sm btn-primary" data-save-note data-subj="${subj.id}" data-topic="${t.id}">Salvar nota</button>
                    </div>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </section>
    `;
  }).join('');
}

export function renderEditalView(container, state, ctx) {
  const dueTopics = getDueTopics(state.edital);
  const filters = [
    { id: 'all', label: 'Todas' },
    { id: '1', label: 'Camada 1' },
    { id: '2', label: 'Camada 2' },
    { id: '3', label: 'Camada 3' },
    { id: 'due', label: `Revisões (${dueTopics.length})` }
  ];

  container.innerHTML = `
    <div class="stack">
      ${dueTopics.length > 0 ? `
        <div class="notice-bar is-warn" style="margin:0">
          <span class="row" style="gap:8px">
            ${icon('alert-circle', 15)}
            <span><strong class="num">${dueTopics.length}</strong> tópico(s) com revisão pendente hoje (ciclo 24h · 7d · 15d · 30d).</span>
          </span>
          <button type="button" class="btn btn-sm btn-warn" data-filter="due">Filtrar revisões</button>
        </div>
      ` : ''}

      <div class="row-between" style="flex-wrap:wrap; gap:10px">
        <div class="tabs" role="tablist">
          ${filters.map((f) => `
            <button type="button" class="tab-btn ${state.ui.editalFilter === f.id ? 'is-active' : ''}" data-filter="${f.id}">
              ${escapeHtml(f.label)}
            </button>
          `).join('')}
        </div>

        <div class="row" style="flex:1; min-width:220px; max-width:380px">
          <input type="search" id="edital-search-input" class="input input-sm" value="${escapeHtml(state.ui.editalSearch || '')}"
            placeholder="Buscar tópico, matéria ou nota...">
          <button type="button" class="btn btn-sm btn-primary shrink-0" id="toggle-add-topic">
            ${icon('plus', 14)} Tópico
          </button>
        </div>
      </div>

      <form id="add-topic-form" class="panel panel-tight hidden">
        <div class="grid grid-3" style="gap:10px">
          <select id="new-topic-subj" class="select input-sm">
            ${state.edital.map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('')}
          </select>
          <input id="new-topic-title" required class="input input-sm" placeholder="Título do novo tópico">
          <button type="submit" class="btn btn-sm btn-primary">Adicionar tópico</button>
        </div>
      </form>

      <div id="edital-list-wrap" class="stack-md">${renderSubjectList(state)}</div>
    </div>
  `;

  function bindListEvents() {
    const listWrap = container.querySelector('#edital-list-wrap');
    if (!listWrap) return;

    listWrap.querySelectorAll('[data-open-reader]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.navigate('lei'));
    });

    listWrap.querySelectorAll('[data-toggle-note]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.toggleNote;
        if (openNotesIds.has(id)) openNotesIds.delete(id);
        else openNotesIds.add(id);
        listWrap.innerHTML = renderSubjectList(state);
        bindListEvents();
      });
    });

    listWrap.querySelectorAll('[data-toggle-field]').forEach((chk) => {
      chk.addEventListener('change', () => {
        const { subj, topic, toggleField } = chk.dataset;
        let scheduled = false;
        updateState((s) => {
          const item = s.edital.find((x) => x.id === subj)?.topics.find((t) => t.id === topic);
          if (!item) return;
          const beforeDate = item.nextReviewDate;
          item[toggleField] = chk.checked;
          if (chk.checked) {
            autoScheduleFirstReview(item);
            if (!beforeDate && item.nextReviewDate) scheduled = true;
          }
        });
        if (scheduled) showToast('Revisão de 24h agendada.', 'info');
      });
    });

    listWrap.querySelectorAll('[data-q-field]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const { subj, topic, qField } = inp.dataset;
        const val = Math.max(0, Math.floor(Number(inp.value || 0)));
        updateState((s) => {
          const item = s.edital.find((x) => x.id === subj)?.topics.find((t) => t.id === topic);
          if (!item) return;
          const prevQ = Number(item.qTotal || 0);
          const prevC = Number(item.qCorrect || 0);
          item[qField] = val;
          if (item.qCorrect > item.qTotal) item.qCorrect = item.qTotal;
          const deltaQ = Math.max(0, item.qTotal - prevQ);
          const deltaC = Math.max(0, item.qCorrect - prevC);
          if (deltaQ > 0 || deltaC > 0) logActivity({ questions: deltaQ, correct: deltaC });
        });
      });
    });

    listWrap.querySelectorAll('[data-mark-reviewed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const { subj, topic } = btn.dataset;
        let res = null;
        updateState((s) => {
          const item = s.edital.find((x) => x.id === subj)?.topics.find((t) => t.id === topic);
          if (!item) return;
          res = advanceTopicReview(item);
          logActivity({ minutes: 0 });
        });
        if (res) showToast(`Próxima revisão em ${res.days}d (${formatDateBR(res.nextReviewDate)}).`);
      });
    });

    const persistNote = (subj, topic, text) => {
      updateState((s) => {
        const item = s.edital.find((x) => x.id === subj)?.topics.find((t) => t.id === topic);
        if (item) item.notes = text;
      }, { save: true, render: false });
      showToast('Anotação salva.');
    };

    listWrap.querySelectorAll('[data-note-input]').forEach((ta) => {
      ta.addEventListener('blur', () => persistNote(ta.dataset.subj, ta.dataset.topic, ta.value));
    });

    listWrap.querySelectorAll('[data-save-note]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const { subj, topic } = btn.dataset;
        const ta = listWrap.querySelector(`[data-note-input][data-topic="${topic}"]`);
        if (ta) persistNote(subj, topic, ta.value);
      });
    });
  }

  container.querySelectorAll('[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateState((s) => { s.ui.editalFilter = btn.dataset.filter; });
    });
  });

  const searchInput = container.querySelector('#edital-search-input');
  searchInput?.addEventListener('input', () => {
    updateState((s) => { s.ui.editalSearch = searchInput.value; }, { save: false, render: false });
    const listWrap = container.querySelector('#edital-list-wrap');
    if (listWrap) {
      listWrap.innerHTML = renderSubjectList(state);
      bindListEvents();
    }
  });

  container.querySelector('#toggle-add-topic')?.addEventListener('click', () => {
    container.querySelector('#add-topic-form')?.classList.toggle('hidden');
  });

  container.querySelector('#add-topic-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const subjId = container.querySelector('#new-topic-subj').value;
    const title = container.querySelector('#new-topic-title').value.trim();
    if (!title) return;
    updateState((s) => {
      const subj = s.edital.find((x) => x.id === subjId);
      if (subj) {
        subj.topics.push({
          id: uid('tp'),
          title,
          theory: false,
          leiSeca: false,
          hasLei: Boolean(subj.leiUrl),
          qTotal: 0,
          qCorrect: 0,
          notes: '',
          reviewStage: 0,
          nextReviewDate: null,
          lastStudiedDate: null
        });
      }
    });
    showToast('Tópico adicionado ao edital.');
  });

  bindListEvents();
}
