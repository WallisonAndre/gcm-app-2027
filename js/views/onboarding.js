/**
 * Onboarding limpo na primeira abertura (pulado automaticamente se já houver dados salvos).
 */
import { BANCA_LABELS } from '../ai-mentor.js';
import { WEEKDAY_SHORT } from '../analytics.js';
import { ROUTINE_PROFILES } from '../../data/roadmap-data.js';
import { icon } from '../icons.js';
import { applyTargetExamToConcursos } from '../storage.js';
import { updateState } from '../state.js';
import { escapeHtml } from '../ui.js';

export function renderOnboardingView(container, state, onComplete) {
  let targetExam = state.profile?.targetExam || 'ambos';
  let customExamName = state.dailyConfig?.customExamName || '';
  let banca = state.dailyConfig?.banca || 'geral';
  let activeProfile = state.settings?.activeProfile || 'normal';
  let customGoal = state.profile?.customDailyGoal || ROUTINE_PROFILES[activeProfile].dailyGoalMinutes;
  let name = state.profile?.name || '';
  let workLabel = state.profile?.workLabel || 'Trabalho';
  let tafDays = new Set(state.dailyConfig?.tafDays || [1, 3, 5]);

  const draw = () => {
    container.innerHTML = `
      <div class="onboarding-wrap">
        <form id="onboarding-form" class="onboarding-card stack-md">
          <div>
            <div class="row" style="gap:10px; margin-bottom:14px">
              <div class="brand-mark">${icon('shield', 16)}</div>
              <span class="font-semibold text-sm">Q.G. GCM 2027</span>
            </div>
            <h1 style="margin:0; font-size:1.25rem; font-weight:600; letter-spacing:-0.02em">Configurar seu painel</h1>
            <p class="text-sm text-secondary" style="margin:6px 0 0">
              Ajuste rápido para adaptar metas, rotina e Mentor IA ao seu dia a dia. Tudo editável depois em Ajustes.
            </p>
          </div>

          <div class="grid grid-2" style="gap:10px">
            <div class="field">
              <label for="ob-name">Nome ou apelido</label>
              <input id="ob-name" class="input" type="text" maxlength="40" value="${escapeHtml(name)}" placeholder="Ex.: João, Maria">
            </div>
            <div class="field">
              <label for="ob-banca">Banca foco</label>
              <select id="ob-banca" class="select">
                ${Object.entries(BANCA_LABELS).map(([k, v]) => `<option value="${k}" ${banca === k ? 'selected' : ''}>${escapeHtml(v)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="field">
            <label>Concurso alvo</label>
            <div class="choice-grid" style="grid-template-columns:repeat(2, minmax(0, 1fr))">
              ${[
                { id: 'natal', title: 'GCM Natal/RN' },
                { id: 'sjm', title: 'São José de Mipibu' },
                { id: 'ambos', title: 'Ambos (Natal + SJM)' },
                { id: 'outro', title: 'Outra GCM' }
              ].map((opt) => `
                <button type="button" class="choice-btn ${targetExam === opt.id ? 'is-active' : ''}" data-ob-exam="${opt.id}">
                  <span class="font-semibold">${opt.title}</span>
                </button>
              `).join('')}
            </div>
            ${targetExam === 'outro' ? `<input id="ob-custom-exam" class="input input-sm" style="margin-top:8px" value="${escapeHtml(customExamName)}" placeholder="Ex.: GCM Mossoró/RN">` : ''}
          </div>

          <div class="field">
            <label>Perfil de rotina padrão</label>
            <div class="choice-grid" style="grid-template-columns:repeat(3, minmax(0, 1fr))">
              ${Object.values(ROUTINE_PROFILES).map((p) => `
                <button type="button" class="choice-btn ${activeProfile === p.id ? 'is-active' : ''}" data-ob-profile="${p.id}">
                  <span class="font-semibold">${p.label}</span>
                  <span class="text-xs text-muted num">${p.range}</span>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="grid grid-2" style="gap:10px">
            <div class="field">
              <label for="ob-goal">Meta diária (min)</label>
              <input id="ob-goal" class="input num" type="number" min="15" max="720" value="${customGoal}" required>
            </div>
            <div class="field">
              <label for="ob-work">Rótulo do trabalho</label>
              <input id="ob-work" class="input" type="text" maxlength="28" value="${escapeHtml(workLabel)}" placeholder="Ex.: Trabalho, Turno">
            </div>
          </div>

          <div class="field">
            <label>Dias de treino do TAF na semana</label>
            <div class="row-wrap" style="gap:6px">
              ${WEEKDAY_SHORT.map((d, idx) => `
                <button type="button" class="day-chip ${tafDays.has(idx) ? 'is-active' : ''}" data-ob-taf="${idx}">${d}</button>
              `).join('')}
            </div>
          </div>

          <div class="stack-sm" style="margin-top:4px">
            <button type="submit" class="btn btn-primary btn-lg w-full">
              Começar
              ${icon('arrow-right', 16)}
            </button>
            <button type="button" id="ob-skip" class="btn btn-ghost btn-sm w-full">
              Pular por agora
            </button>
          </div>
        </form>
      </div>
    `;

    const captureInputs = () => {
      name = container.querySelector('#ob-name')?.value.trim() || '';
      banca = container.querySelector('#ob-banca')?.value || 'geral';
      workLabel = container.querySelector('#ob-work')?.value.trim() || 'Trabalho';
      const customInp = container.querySelector('#ob-custom-exam');
      if (customInp) customExamName = customInp.value.trim();
      const g = Number(container.querySelector('#ob-goal')?.value || 0);
      if (g >= 15) customGoal = g;
    };

    container.querySelectorAll('[data-ob-exam]').forEach((btn) => {
      btn.addEventListener('click', () => { captureInputs(); targetExam = btn.dataset.obExam; draw(); });
    });

    container.querySelectorAll('[data-ob-profile]').forEach((btn) => {
      btn.addEventListener('click', () => {
        captureInputs();
        activeProfile = btn.dataset.obProfile;
        customGoal = ROUTINE_PROFILES[activeProfile].dailyGoalMinutes;
        draw();
      });
    });

    container.querySelectorAll('[data-ob-taf]').forEach((btn) => {
      btn.addEventListener('click', () => {
        captureInputs();
        const idx = Number(btn.dataset.obTaf);
        if (tafDays.has(idx)) tafDays.delete(idx);
        else tafDays.add(idx);
        draw();
      });
    });

    const finish = (skip = false) => {
      captureInputs();
      updateState((s) => {
        s.profile.onboarded = true;
        if (!skip) {
          s.profile.name = name;
          s.profile.targetExam = targetExam;
          s.profile.workLabel = workLabel || 'Trabalho';
          s.profile.customDailyGoal = customGoal >= 15 ? customGoal : null;
          s.settings.activeProfile = activeProfile;
          s.dailyConfig.banca = banca;
          s.dailyConfig.customExamName = customExamName;
          s.dailyConfig.tafDays = [...tafDays].sort((a, b) => a - b);
          for (let d = 1; d <= 5; d++) {
            s.dailyConfig.weekPlan[d] = { mode: activeProfile, minutes: customGoal };
          }
          applyTargetExamToConcursos(s, targetExam, customExamName);
        }
      });
      if (onComplete) onComplete();
    };

    container.querySelector('#onboarding-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      finish(false);
    });

    container.querySelector('#ob-skip')?.addEventListener('click', () => finish(true));
  };

  draw();
}
