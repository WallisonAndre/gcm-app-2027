/**
 * Roteiro até a Posse & Controle Financeiro
 */
import { icon } from '../icons.js';
import { todayISO, uid, updateState } from '../state.js';
import { escapeHtml, formatCurrencyBRL, formatDateBR, showToast } from '../ui.js';

export function renderPosseView(container, state) {
  const { timeline, documents, concursos, finance } = state.posse;
  const selectedId = state.ui.selectedStageId || timeline[0]?.id;
  const activeStage = timeline.find((s) => s.id === selectedId) || timeline[0];
  const stagesDone = timeline.filter((s) => s.done).length;
  const docsDone = documents.filter((d) => d.done).length;
  const docsEstimate = documents.reduce((a, d) => a + Number(d.costEstimate || 0), 0);

  const finGoal = Math.max(1, Number(finance.goal || 1500));
  const finSaved = Number(finance.saved || 0);
  const finPct = Math.min(100, Math.round((finSaved / finGoal) * 100));
  const finSpent = (finance.entries || []).filter((e) => e.type === 'expense').reduce((a, e) => a + Number(e.amount || 0), 0);

  container.innerHTML = `
    <div class="stack">
      <!-- Linha do tempo das 6 etapas -->
      <section class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Roteiro até a posse</h3>
            <p class="panel-subtitle">Selecione uma etapa para acompanhar tarefas e anotações.</p>
          </div>
          <span class="num text-xs text-muted">${stagesDone}/6 concluídas</span>
        </div>

        <div class="timeline-stepper" style="margin-bottom:16px">
          ${timeline.map((st) => `
            <button type="button" class="stage-node ${st.id === activeStage.id ? 'is-selected' : ''} ${st.done ? 'is-done' : ''}" data-select-stage="${st.id}">
              <span class="stage-num">${st.done ? icon('check', 13) : st.order}</span>
              <span>${escapeHtml(st.shortTitle)}</span>
            </button>
          `).join('')}
        </div>

        <div style="padding-top:14px; border-top:1px solid var(--border)">
          <div class="row-between" style="flex-wrap:wrap; margin-bottom:12px">
            <div>
              <strong class="text-sm">${escapeHtml(activeStage.title)}</strong>
              <div class="text-xs text-muted">${escapeHtml(activeStage.subtitle)}</div>
            </div>
            <button type="button" class="btn btn-sm ${activeStage.done ? 'btn-ok' : ''}" data-toggle-stage-done="${activeStage.id}">
              ${icon('check', 13)}
              ${activeStage.done ? 'Concluída' : 'Marcar concluída'}
            </button>
          </div>

          <div class="row-list" style="margin-bottom:12px">
            ${activeStage.milestones.map((ms) => `
              <label class="row-item" style="cursor:pointer; justify-content:flex-start">
                <input type="checkbox" class="checkbox" ${ms.done ? 'checked' : ''} data-ms-toggle data-stage="${activeStage.id}" data-ms="${ms.id}">
                <span class="text-sm" style="${ms.done ? 'text-decoration:line-through; color:var(--text-muted)' : ''}">${escapeHtml(ms.text)}</span>
              </label>
            `).join('')}
          </div>

          <div class="field">
            <label for="stage-notes-input">Notas desta etapa</label>
            <textarea class="textarea" id="stage-notes-input" placeholder="Prazos do edital, clínicas ou observações...">${escapeHtml(activeStage.notes || '')}</textarea>
          </div>
        </div>
      </section>

      <!-- Reserva Financeira + Documentos -->
      <section class="grid-split">
        <div class="panel stack-sm">
          <div class="row-between" style="flex-wrap:wrap">
            <div>
              <h3 class="panel-title">Reserva financeira</h3>
              <p class="panel-subtitle">Taxas, exames médicos, atestado TAF e documentação.</p>
            </div>
            <div class="row" style="gap:6px">
              <span class="text-xs text-muted">Meta R$</span>
              <input type="number" min="100" step="50" id="fin-goal-input" class="input input-sm num" style="width:94px; text-align:right" value="${finance.goal}">
            </div>
          </div>

          <div style="padding:12px 0">
            <div class="row-between" style="align-items:baseline; margin-bottom:8px">
              <span class="num" style="font-size:1.45rem; font-weight:600; color:${finSaved >= finGoal ? 'var(--status-ok)' : 'var(--text-primary)'}">${formatCurrencyBRL(finSaved)}</span>
              <span class="num text-xs text-muted">${finPct}%</span>
            </div>
            <div class="progress-track" style="margin-bottom:8px">
              <div class="progress-fill ${finPct >= 100 ? 'ok' : ''}" style="width:${finPct}%"></div>
            </div>
            <div class="row-between text-xs text-muted num">
              <span>Restante: ${formatCurrencyBRL(Math.max(0, finGoal - finSaved))}</span>
              <span>Gastos: ${formatCurrencyBRL(finSpent)}</span>
            </div>
          </div>

          <form id="fin-entry-form" class="grid grid-3" style="gap:8px">
            <select id="fin-type" class="select input-sm">
              <option value="deposit">Entrada (+)</option>
              <option value="expense">Gasto (−)</option>
            </select>
            <input id="fin-amount" type="number" min="1" step="0.01" class="input input-sm num" required placeholder="Valor">
            <input id="fin-label" class="input input-sm" required placeholder="Ex.: Depósito semanal">
            <button type="submit" class="btn btn-primary" style="grid-column:1 / -1">Registrar movimentação</button>
          </form>

          <div class="row-list" style="max-height:190px; overflow-y:auto">
            ${(finance.entries || []).length === 0 ? `<div class="empty-state" style="padding:12px">Nenhuma movimentação registrada.</div>` : ''}
            ${(finance.entries || []).map((en) => `
              <div class="row-item">
                <div style="min-width:0">
                  <div class="text-xs font-medium">${escapeHtml(en.label)}</div>
                  <div class="text-xs text-muted num">${formatDateBR(en.date)}</div>
                </div>
                <div class="row" style="gap:6px">
                  <span class="num text-xs ${en.type === 'deposit' ? 'text-ok' : 'text-err'}">
                    ${en.type === 'deposit' ? '+' : '−'}${formatCurrencyBRL(en.amount)}
                  </span>
                  <button type="button" class="btn btn-sm btn-icon btn-ghost" data-del-fin="${en.id}" aria-label="Remover">${icon('x', 13)}</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="panel stack-sm">
          <div class="row-between" style="flex-wrap:wrap">
            <div>
              <h3 class="panel-title">Checklist documental</h3>
              <p class="panel-subtitle num">Estimativa: ${formatCurrencyBRL(docsEstimate)}</p>
            </div>
            <span class="num text-xs text-muted">${docsDone}/${documents.length}</span>
          </div>

          <div class="row-list" style="max-height:290px; overflow-y:auto">
            ${documents.map((d) => `
              <div class="row-item">
                <label class="row" style="gap:9px; flex:1; min-width:0; cursor:pointer">
                  <input type="checkbox" class="checkbox" ${d.done ? 'checked' : ''} data-doc-toggle="${d.id}">
                  <div style="min-width:0">
                    <div class="text-xs font-medium" style="${d.done ? 'text-decoration:line-through; color:var(--text-muted)' : ''}">${escapeHtml(d.name)}</div>
                    <div class="text-xs text-muted">${escapeHtml(d.category)}${d.costEstimate > 0 ? ` · ${formatCurrencyBRL(d.costEstimate)}` : ''}</div>
                  </div>
                </label>
                <button type="button" class="btn btn-sm btn-icon btn-ghost" data-del-doc="${d.id}" aria-label="Remover">${icon('x', 13)}</button>
              </div>
            `).join('')}
          </div>

          <form id="add-doc-form" class="row" style="gap:8px; flex-wrap:wrap; margin-top:4px">
            <input id="new-doc-name" class="input input-sm" style="flex:2; min-width:150px" required placeholder="Novo documento ou exame">
            <input id="new-doc-cost" type="number" min="0" class="input input-sm num" style="width:90px" placeholder="R$ est.">
            <button type="submit" class="btn btn-sm btn-primary">Adicionar</button>
          </form>
        </div>
      </section>

      <!-- Radar RN -->
      <section class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Concursos acompanhados</h3>
            <p class="panel-subtitle">Adicione ou remova editais conforme seu planejamento.</p>
          </div>
        </div>
        <div class="row-list" style="margin-bottom:14px">
          ${concursos.map((c) => `
            <div class="row-item" style="align-items:flex-start">
              <div style="min-width:0; flex:1">
                <div class="row-wrap" style="gap:8px">
                  <strong class="text-sm">${escapeHtml(c.name)}</strong>
                  ${c.role ? `<span class="tag tag-accent">${escapeHtml(c.role)}</span>` : ''}
                  <span class="text-xs text-muted">${escapeHtml(c.status)} · ${escapeHtml(c.vagas)}</span>
                </div>
                <p class="text-xs text-secondary" style="margin:4px 0 0">${escapeHtml(c.obs)}</p>
              </div>
              <button type="button" class="btn btn-sm btn-icon btn-ghost" data-del-conc="${c.id}" aria-label="Remover">${icon('trash', 14)}</button>
            </div>
          `).join('')}
        </div>

        <form id="add-conc-form" class="grid grid-3" style="gap:8px">
          <input id="conc-name" class="input input-sm" required placeholder="Ex.: GCM Parnamirim (RN)">
          <input id="conc-vagas" class="input input-sm" required placeholder="Vagas">
          <div class="row" style="gap:8px">
            <input id="conc-obs" class="input input-sm" placeholder="Status ou observação">
            <button type="submit" class="btn btn-sm btn-primary shrink-0">Adicionar</button>
          </div>
        </form>
      </section>
    </div>
  `;

  container.querySelectorAll('[data-select-stage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateState((s) => { s.ui.selectedStageId = btn.dataset.selectStage; });
    });
  });

  container.querySelector('[data-toggle-stage-done]')?.addEventListener('click', () => {
    updateState((s) => {
      const st = s.posse.timeline.find((x) => x.id === activeStage.id);
      if (st) st.done = !st.done;
    });
  });

  container.querySelectorAll('[data-ms-toggle]').forEach((chk) => {
    chk.addEventListener('change', () => {
      updateState((s) => {
        const st = s.posse.timeline.find((x) => x.id === chk.dataset.stage);
        const ms = st?.milestones.find((m) => m.id === chk.dataset.ms);
        if (ms) ms.done = chk.checked;
        if (st && st.milestones.every((m) => m.done)) st.done = true;
      });
    });
  });

  container.querySelector('#stage-notes-input')?.addEventListener('blur', (e) => {
    updateState((s) => {
      const st = s.posse.timeline.find((x) => x.id === activeStage.id);
      if (st) st.notes = e.target.value;
    }, { save: true, render: false });
  });

  container.querySelector('#fin-goal-input')?.addEventListener('change', (e) => {
    updateState((s) => { s.posse.finance.goal = Math.max(100, Number(e.target.value || 1500)); });
    showToast('Meta atualizada.');
  });

  container.querySelector('#fin-entry-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const type = container.querySelector('#fin-type').value;
    const amount = Math.max(0.01, Number(container.querySelector('#fin-amount').value));
    const label = container.querySelector('#fin-label').value.trim();
    updateState((s) => {
      s.posse.finance.entries.unshift({ id: uid('fin'), date: todayISO(), type, amount, label });
      if (type === 'deposit') s.posse.finance.saved += amount;
      else s.posse.finance.saved = Math.max(0, s.posse.finance.saved - amount);
    });
    showToast(type === 'deposit' ? `+${formatCurrencyBRL(amount)} registrados.` : 'Gasto registrado.');
  });

  container.querySelectorAll('[data-del-fin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.delFin;
      updateState((s) => {
        const entry = s.posse.finance.entries.find((e) => e.id === id);
        if (!entry) return;
        if (entry.type === 'deposit') s.posse.finance.saved = Math.max(0, s.posse.finance.saved - entry.amount);
        else s.posse.finance.saved += entry.amount;
        s.posse.finance.entries = s.posse.finance.entries.filter((e) => e.id !== id);
      });
    });
  });

  container.querySelectorAll('[data-doc-toggle]').forEach((chk) => {
    chk.addEventListener('change', () => {
      updateState((s) => {
        const doc = s.posse.documents.find((d) => d.id === chk.dataset.docToggle);
        if (doc) doc.done = chk.checked;
      });
    });
  });

  container.querySelector('#add-doc-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = container.querySelector('#new-doc-name').value.trim();
    const costEstimate = Math.max(0, Number(container.querySelector('#new-doc-cost').value || 0));
    updateState((s) => {
      s.posse.documents.push({ id: uid('doc'), name, category: 'Personalizado', done: false, costEstimate });
    });
    showToast('Documento adicionado.');
  });

  container.querySelectorAll('[data-del-doc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateState((s) => { s.posse.documents = s.posse.documents.filter((d) => d.id !== btn.dataset.delDoc); });
    });
  });

  container.querySelector('#add-conc-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    updateState((s) => {
      s.posse.concursos.push({
        id: uid('c'),
        name: container.querySelector('#conc-name').value.trim(),
        role: 'Radar',
        status: 'No radar',
        vagas: container.querySelector('#conc-vagas').value.trim(),
        obs: container.querySelector('#conc-obs').value.trim() || 'Acompanhando edital.'
      });
    });
    showToast('Concurso adicionado.');
  });

  container.querySelectorAll('[data-del-conc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateState((s) => { s.posse.concursos = s.posse.concursos.filter((c) => c.id !== btn.dataset.delConc); });
    });
  });
}
