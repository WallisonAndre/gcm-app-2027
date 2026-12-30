/**
 * Rotina de Trabalho Adaptativa + Timer Tático (timestamp-accurate)
 */
import { ROUTINE_PROFILES } from '../../data/roadmap-data.js';
import { playChime } from '../audio.js';
import { icon } from '../icons.js';
import { getState, logActivity, todayISO, updateState } from '../state.js';
import { confirmDialog, escapeHtml, formatDateBR, formatMinutesHuman, formatTimerClock, showToast } from '../ui.js';

export const TIMER_MODES = {
  gcm3: {
    id: 'gcm3',
    label: 'Ciclo 3 etapas',
    countUp: false,
    phases: [
      { label: '1/3 · Teoria ou lei seca', mins: 20 },
      { label: '2/3 · Questões', mins: 30 },
      { label: '3/3 · Revisão', mins: 10 }
    ]
  },
  pomo25: {
    id: 'pomo25',
    label: 'Pomodoro 25/5',
    countUp: false,
    phases: [
      { label: 'Foco', mins: 25 },
      { label: 'Pausa', mins: 5 }
    ]
  },
  foco50: {
    id: 'foco50',
    label: 'Bloco 50/10',
    countUp: false,
    phases: [
      { label: 'Foco prolongado', mins: 50 },
      { label: 'Descanso', mins: 10 }
    ]
  },
  livre: {
    id: 'livre',
    label: 'Livre',
    countUp: true,
    phases: [{ label: 'Contagem progressiva', mins: 0 }]
  }
};

const timer = {
  mode: 'gcm3',
  phaseIdx: 0,
  subjectId: 'port',
  running: false,
  startedAt: 0,
  accumulatedSec: 0,
  tickInterval: null,
  onTickCallback: null
};

export function setTimerTickListener(fn) {
  timer.onTickCallback = fn;
}

export function getTimerSnapshot() {
  const cfg = TIMER_MODES[timer.mode];
  const phase = cfg.phases[timer.phaseIdx];
  const elapsed = timer.running
    ? timer.accumulatedSec + (Date.now() - timer.startedAt) / 1000
    : timer.accumulatedSec;

  if (cfg.countUp) {
    return {
      running: timer.running,
      mode: timer.mode,
      phaseLabel: phase.label,
      display: formatTimerClock(elapsed),
      seconds: Math.floor(elapsed),
      elapsedSec: Math.floor(elapsed)
    };
  }
  const targetSec = phase.mins * 60;
  const remaining = Math.max(0, Math.ceil(targetSec - elapsed));
  return {
    running: timer.running,
    mode: timer.mode,
    phaseLabel: phase.label,
    display: formatTimerClock(remaining),
    seconds: remaining,
    elapsedSec: Math.floor(elapsed),
    progressPct: Math.min(100, Math.round((elapsed / Math.max(1, targetSec)) * 100))
  };
}

function saveElapsedMinutes(elapsedSec, modeName) {
  const mins = Math.round(elapsedSec / 60);
  if (mins < 1) {
    showToast('Menos de 1 minuto — nada registrado.', 'info');
    return 0;
  }
  const s = getState();
  const subj = s.edital.find((x) => x.id === timer.subjectId);
  updateState(() => {
    logActivity({
      minutes: mins,
      subjectId: timer.subjectId,
      subjectName: subj ? subj.shortName : 'Geral',
      mode: modeName
    });
  });
  return mins;
}

function handleTick() {
  const snap = getTimerSnapshot();
  const cfg = TIMER_MODES[timer.mode];

  if (!cfg.countUp && timer.running && snap.seconds <= 0) {
    const phase = cfg.phases[timer.phaseIdx];
    playChime('complete');
    saveElapsedMinutes(phase.mins * 60, cfg.label);
    showToast(`Etapa concluída. +${phase.mins} min salvos.`);

    clearInterval(timer.tickInterval);
    timer.tickInterval = null;
    timer.running = false;
    timer.accumulatedSec = 0;
    timer.phaseIdx = (timer.phaseIdx + 1) % cfg.phases.length;
  }

  const nextSnap = getTimerSnapshot();
  const displayEl = document.getElementById('active-timer-clock');
  const barEl = document.getElementById('active-timer-progress');
  const phaseEl = document.getElementById('active-timer-phase');
  const startBtn = document.getElementById('active-timer-toggle');
  if (displayEl) displayEl.textContent = nextSnap.display;
  if (barEl && !cfg.countUp) barEl.style.width = `${nextSnap.progressPct}%`;
  if (phaseEl) phaseEl.textContent = nextSnap.phaseLabel;
  if (startBtn) startBtn.innerHTML = timer.running ? `${icon('pause', 15)} Pausar` : `${icon('play', 15)} Iniciar`;

  if (typeof timer.onTickCallback === 'function') timer.onTickCallback(nextSnap);
}

export function startTimer() {
  if (timer.running) return;
  timer.running = true;
  timer.startedAt = Date.now();
  playChime('start');
  timer.tickInterval = setInterval(handleTick, 500);
  handleTick();
}

export function pauseTimer() {
  if (!timer.running) return;
  timer.accumulatedSec += (Date.now() - timer.startedAt) / 1000;
  timer.running = false;
  clearInterval(timer.tickInterval);
  timer.tickInterval = null;
  handleTick();
}

export function resetTimer() {
  clearInterval(timer.tickInterval);
  timer.tickInterval = null;
  timer.running = false;
  timer.accumulatedSec = 0;
  handleTick();
}

export function renderRotinaTimerView(container, state, ctx) {
  if (ctx?.params?.subjectId && state.edital.some((s) => s.id === ctx.params.subjectId)) {
    timer.subjectId = ctx.params.subjectId;
  }
  const activeProfile = ROUTINE_PROFILES[state.settings.activeProfile] || ROUTINE_PROFILES.normal;
  const workLabel = state.profile?.workLabel?.trim() || 'Trabalho';
  const days = state.schedules[state.settings.activeProfile] || [];
  const cfg = TIMER_MODES[timer.mode];
  const snap = getTimerSnapshot();
  const recentSessions = state.studySessions.slice(0, 7);

  container.innerHTML = `
    <div class="stack">
      <!-- Perfis de rotina -->
      <section class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Rotina de ${escapeHtml(workLabel)}</h3>
            <p class="panel-subtitle">${escapeHtml(activeProfile.desc)}</p>
          </div>
          <div class="tabs">
            ${Object.values(ROUTINE_PROFILES).map((p) => `
              <button type="button" class="tab-btn ${state.settings.activeProfile === p.id ? 'is-active' : ''}" data-profile="${p.id}">
                ${escapeHtml(p.label)} (${p.range})
              </button>
            `).join('')}
          </div>
        </div>
        <div class="row-between text-xs text-muted" style="flex-wrap:wrap">
          <span>Meta padrão deste perfil: <strong class="num text-primary">${formatMinutesHuman(activeProfile.dailyGoalMinutes)}/dia</strong></span>
          <button type="button" class="inline-link" id="btn-reset-week-checks">${icon('rotate-ccw', 12)} Limpar marcações da semana</button>
        </div>
      </section>

      <!-- Timer + Manual -->
      <section class="grid-split">
        <div class="panel text-center">
          <div class="tabs" style="margin-bottom:14px">
            ${Object.values(TIMER_MODES).map((m) => `
              <button type="button" class="tab-btn ${timer.mode === m.id ? 'is-active' : ''}" data-timer-mode="${m.id}">
                ${escapeHtml(m.label)}
              </button>
            `).join('')}
          </div>

          <div class="row" style="justify-content:center; gap:8px; margin-bottom:12px; flex-wrap:wrap">
            <select id="timer-subject-select" class="select input-sm" style="max-width:260px">
              ${state.edital.map((s) => `<option value="${s.id}" ${timer.subjectId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-sm btn-icon" id="btn-toggle-sound" title="${state.settings.soundEnabled ? 'Silenciar alertas' : 'Ativar alertas'}">
              ${state.settings.soundEnabled ? icon('volume-2', 15) : icon('volume-x', 15)}
            </button>
          </div>

          <div id="active-timer-phase" class="text-xs text-secondary">${escapeHtml(snap.phaseLabel)}</div>
          <div id="active-timer-clock" class="timer-display">${snap.display}</div>

          ${!cfg.countUp ? `
            <div class="progress-track" style="max-width:340px; margin:0 auto 12px">
              <div id="active-timer-progress" class="progress-fill" style="width:${snap.progressPct}%"></div>
            </div>
            <div class="row" style="justify-content:center; gap:8px; margin-bottom:16px">
              ${cfg.phases.map((p, idx) => `
                <span class="num text-xs ${idx === timer.phaseIdx ? 'text-accent font-semibold' : 'text-muted'}">${p.mins}m</span>
              `).join('<span class="text-muted">·</span>')}
            </div>
          ` : ''}

          <div class="row-wrap" style="justify-content:center">
            <button type="button" id="active-timer-toggle" class="btn btn-primary btn-lg">
              ${timer.running ? `${icon('pause', 15)} Pausar` : `${icon('play', 15)} Iniciar`}
            </button>
            <button type="button" id="btn-timer-finish" class="btn btn-ok">${icon('check', 14)} Salvar tempo</button>
            <button type="button" id="btn-timer-reset" class="btn">${icon('rotate-ccw', 14)} Zerar</button>
            ${cfg.phases.length > 1 ? `<button type="button" id="btn-timer-next" class="btn">Avançar ${icon('arrow-right', 14)}</button>` : ''}
          </div>
        </div>

        <div class="stack-md">
          <form id="manual-study-form" class="panel stack-sm">
            <h3 class="panel-title">Registro manual</h3>
            <p class="panel-subtitle">Adicione blocos estudados fora do cronômetro.</p>
            <div class="grid grid-2" style="gap:10px">
              <div class="field">
                <label for="manual-date">Data</label>
                <input type="date" id="manual-date" class="input input-sm" value="${todayISO()}" required>
              </div>
              <div class="field">
                <label for="manual-mins">Minutos</label>
                <input type="number" id="manual-mins" class="input input-sm num" min="1" max="600" value="45" required>
              </div>
            </div>
            <div class="field">
              <label for="manual-subj">Matéria</label>
              <select id="manual-subj" class="select input-sm">
                ${state.edital.map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('')}
              </select>
            </div>
            <button type="submit" class="btn btn-primary w-full">Salvar sessão</button>
          </form>

          <div class="panel">
            <h3 class="panel-title" style="margin-bottom:8px">Sessões recentes</h3>
            ${recentSessions.length === 0 ? `<div class="empty-state" style="padding:12px">Nenhuma sessão registrada ainda.</div>` : `
              <div class="row-list">
                ${recentSessions.map((ses) => `
                  <div class="row-item">
                    <div style="min-width:0">
                      <div class="text-xs font-medium">${escapeHtml(ses.subjectName)}</div>
                      <div class="text-xs text-muted num">${formatDateBR(ses.date)} · ${escapeHtml(ses.time)} · ${escapeHtml(ses.mode)}</div>
                    </div>
                    <span class="num text-xs text-accent">+${ses.minutes}m</span>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>
      </section>

      <!-- Grade semanal editável -->
      <section class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Grade semanal — ${escapeHtml(activeProfile.label)}</h3>
            <p class="panel-subtitle">Clique no texto de qualquer bloco para editar conforme seus horários.</p>
          </div>
          <div class="row-wrap text-xs text-muted" style="gap:10px">
            <span class="row" style="gap:5px"><span style="width:8px;height:2px;background:var(--accent)"></span>Estudo</span>
            <span class="row" style="gap:5px"><span style="width:8px;height:2px;background:var(--status-ok)"></span>TAF</span>
            <span class="row" style="gap:5px"><span style="width:8px;height:2px;background:var(--status-warn)"></span>${escapeHtml(workLabel)}</span>
            <span class="row" style="gap:5px"><span style="width:8px;height:2px;background:var(--text-secondary)"></span>Intervalo</span>
          </div>
        </div>

        <div class="grid grid-3" style="gap:18px">
          ${days.map((d, dIdx) => `
            <div>
              <div class="row-between" style="padding-bottom:6px; margin-bottom:4px; border-bottom:1px solid var(--border-strong)">
                <span class="text-sm font-semibold">${escapeHtml(d.day)}</span>
                <span class="num text-xs text-muted">${d.blocks.filter((b) => b.done).length}/${d.blocks.length}</span>
              </div>
              <div>
                ${d.blocks.map((b, bIdx) => {
                  const displayText = (b.type === 'work' || b.type === 'barber')
                    ? b.text.replace(/^Rotina de trabalho/i, workLabel)
                    : b.text;
                  return `
                    <div class="schedule-block type-${escapeHtml(b.type)}">
                      <input type="checkbox" class="checkbox" ${b.done ? 'checked' : ''} data-sch-check data-d="${dIdx}" data-b="${bIdx}">
                      <input type="text" class="schedule-text-input ${b.done ? 'is-done' : ''}" value="${escapeHtml(displayText)}"
                        data-sch-text data-d="${dIdx}" data-b="${bIdx}">
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </section>
    </div>
  `;

  container.querySelectorAll('[data-profile]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateState((s) => {
        s.settings.activeProfile = btn.dataset.profile;
        s.profile.customDailyGoal = null;
      });
    });
  });

  container.querySelector('#btn-reset-week-checks')?.addEventListener('click', () => {
    confirmDialog({
      title: 'Limpar marcações da semana?',
      message: 'Todos os blocos marcados neste perfil serão desmarcados.',
      confirmLabel: 'Limpar',
      onConfirm() {
        updateState((s) => {
          s.schedules[s.settings.activeProfile].forEach((d) => d.blocks.forEach((b) => { b.done = false; }));
        });
        showToast('Marcações limpas.');
      }
    });
  });

  container.querySelectorAll('[data-timer-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      resetTimer();
      timer.mode = btn.dataset.timerMode;
      timer.phaseIdx = 0;
      renderRotinaTimerView(container, getState(), ctx);
      if (typeof timer.onTickCallback === 'function') timer.onTickCallback(getTimerSnapshot());
    });
  });

  container.querySelector('#timer-subject-select')?.addEventListener('change', (e) => {
    timer.subjectId = e.target.value;
  });

  container.querySelector('#btn-toggle-sound')?.addEventListener('click', () => {
    updateState((s) => { s.settings.soundEnabled = !s.settings.soundEnabled; });
    showToast(getState().settings.soundEnabled ? 'Alertas sonoros ativados.' : 'Alertas sonoros desativados.', 'info');
  });

  container.querySelector('#active-timer-toggle')?.addEventListener('click', () => {
    if (timer.running) pauseTimer();
    else startTimer();
  });

  container.querySelector('#btn-timer-reset')?.addEventListener('click', resetTimer);

  container.querySelector('#btn-timer-finish')?.addEventListener('click', () => {
    const snapNow = getTimerSnapshot();
    pauseTimer();
    const saved = saveElapsedMinutes(snapNow.elapsedSec, TIMER_MODES[timer.mode].label);
    if (saved > 0) {
      resetTimer();
      showToast(`+${saved} min registrados.`);
    }
  });

  container.querySelector('#btn-timer-next')?.addEventListener('click', () => {
    resetTimer();
    timer.phaseIdx = (timer.phaseIdx + 1) % TIMER_MODES[timer.mode].phases.length;
    handleTick();
    renderRotinaTimerView(container, getState(), ctx);
  });

  container.querySelector('#manual-study-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const dateStr = container.querySelector('#manual-date').value || todayISO();
    const minutes = Math.max(1, Number(container.querySelector('#manual-mins').value || 0));
    const subjectId = container.querySelector('#manual-subj').value;
    const subj = state.edital.find((x) => x.id === subjectId);
    updateState(() => {
      logActivity({ dateStr, minutes, subjectId, subjectName: subj ? subj.shortName : 'Geral', mode: 'Manual' });
    });
    showToast(`+${minutes} min salvos em ${formatDateBR(dateStr)}.`);
  });

  container.querySelectorAll('[data-sch-check]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const d = Number(chk.dataset.d);
      const b = Number(chk.dataset.b);
      updateState((s) => { s.schedules[s.settings.activeProfile][d].blocks[b].done = chk.checked; });
    });
  });

  container.querySelectorAll('[data-sch-text]').forEach((inp) => {
    inp.addEventListener('change', () => {
      const d = Number(inp.dataset.d);
      const b = Number(inp.dataset.b);
      updateState((s) => { s.schedules[s.settings.activeProfile][d].blocks[b].text = inp.value; }, { save: true, render: false });
    });
  });
}
