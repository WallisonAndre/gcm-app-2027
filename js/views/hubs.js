/**
 * Hubs Unificados — 6 destinos principais no desktop, 5 no mobile.
 */
import { updateState } from '../state.js';
import { renderEditalView } from './edital.js';
import { renderLeiSecaView } from './lei-seca.js';
import { renderRotinaTimerView } from './rotina-timer.js';
import { renderSimuladosView } from './simulados.js';
import { renderFlashcardsView } from './flashcards.js';
import { renderTurmaView } from './turma.js';
import { renderTafView } from './taf.js';
import { renderPosseView } from './posse.js';

function mountHub(container, tabs, activeId, onSwitch, renderInner) {
  container.innerHTML = `
    <div class="stack-md">
      <div class="hub-bar">
        <div class="tabs" role="tablist">
          ${tabs.map((t) => `
            <button type="button" class="tab-btn ${activeId === t.id ? 'is-active' : ''}" data-hub-tab="${t.id}">
              ${t.label}
            </button>
          `).join('')}
        </div>
      </div>
      <div id="hub-inner"></div>
    </div>
  `;

  container.querySelectorAll('[data-hub-tab]').forEach((btn) => {
    btn.addEventListener('click', () => onSwitch(btn.dataset.hubTab));
  });

  const inner = container.querySelector('#hub-inner');
  if (inner) renderInner(inner);
}

export function renderEstudarHub(container, state, ctx) {
  const active = state.ui.estudarSub || 'edital';
  const tabs = [
    { id: 'edital', label: 'Edital e revisões' },
    { id: 'lei', label: 'Lei 13.022' },
    { id: 'rotina', label: 'Rotina e timer' }
  ];
  mountHub(
    container,
    tabs,
    active,
    (id) => updateState((s) => { s.ui.estudarSub = id; }),
    (inner) => {
      if (active === 'lei') renderLeiSecaView(inner, state, ctx);
      else if (active === 'rotina') renderRotinaTimerView(inner, state, ctx);
      else renderEditalView(inner, state, ctx);
    }
  );
}

export function renderPraticarHub(container, state, ctx) {
  const active = state.ui.praticarSub || 'simulados';
  const tabs = [
    { id: 'simulados', label: 'Simulados e banco' },
    { id: 'flashcards', label: 'Flashcards 3D' },
    { id: 'turma', label: 'Turma' }
  ];
  mountHub(
    container,
    tabs,
    active,
    (id) => updateState((s) => { s.ui.praticarSub = id; }),
    (inner) => {
      if (active === 'flashcards') renderFlashcardsView(inner, state, ctx);
      else if (active === 'turma') renderTurmaView(inner, state, ctx);
      else renderSimuladosView(inner, state, ctx);
    }
  );
}

export function renderAprovacaoHub(container, state, ctx) {
  const active = state.ui.aprovacaoSub || 'taf';
  const tabs = [
    { id: 'taf', label: 'TAF' },
    { id: 'posse', label: 'Posse e financeiro' }
  ];
  mountHub(
    container,
    tabs,
    active,
    (id) => updateState((s) => { s.ui.aprovacaoSub = id; }),
    (inner) => {
      if (active === 'posse') renderPosseView(inner, state, ctx);
      else renderTafView(inner, state, ctx);
    }
  );
}
