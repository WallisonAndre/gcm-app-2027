/**
 * Central do TAF — Classificação automática, cronômetros específicos (12 min e 1 min),
 * calculadora de ritmo (pace) e gráfico SVG de evolução.
 */
import { calcCooperPace, classifyTaf, getBestTafMarks, TAF_META } from '../analytics.js';
import { playChime } from '../audio.js';
import { icon } from '../icons.js';
import { logActivity, todayISO, uid, updateState } from '../state.js';
import { escapeHtml, formatDateBR, formatTimerClock, renderEvolutionLineSVG, showToast } from '../ui.js';

const tafTimer = {
  preset: 'cooper',
  running: false,
  prepPhase: false,
  startedAt: 0,
  elapsedSec: 0,
  halfAlertDone: false,
  finalMinAlertDone: false,
  intervalId: null
};

function getTafDuration() {
  return tafTimer.preset === 'cooper' ? 12 * 60 : 60;
}

function stopTafTimer() {
  if (tafTimer.intervalId) {
    clearInterval(tafTimer.intervalId);
    tafTimer.intervalId = null;
  }
  tafTimer.running = false;
  tafTimer.prepPhase = false;
}

function updateTafClockDom() {
  const clockEl = document.getElementById('taf-clock-display');
  const labelEl = document.getElementById('taf-clock-status');
  const barEl = document.getElementById('taf-clock-bar');
  const btnEl = document.getElementById('taf-clock-toggle');
  if (!clockEl) return;

  const total = getTafDuration();
  if (tafTimer.prepPhase) {
    const left = Math.max(0, Math.ceil(3 - (Date.now() - tafTimer.startedAt) / 1000));
    clockEl.textContent = left > 0 ? String(left) : 'VAI';
    if (labelEl) labelEl.textContent = 'Preparação';
    if (barEl) barEl.style.width = '0%';
    return;
  }

  const elapsed = tafTimer.running
    ? tafTimer.elapsedSec + (Date.now() - tafTimer.startedAt) / 1000
    : tafTimer.elapsedSec;
  const remaining = Math.max(0, Math.ceil(total - elapsed));
  const pct = Math.min(100, Math.round((elapsed / total) * 100));

  clockEl.textContent = formatTimerClock(remaining);
  if (barEl) barEl.style.width = `${pct}%`;
  if (labelEl) {
    labelEl.textContent = tafTimer.running
      ? (tafTimer.preset === 'cooper' ? 'Em andamento — mantenha o ritmo' : 'Em andamento — 1 minuto')
      : (elapsed >= total ? 'Tempo encerrado' : 'Pronto para iniciar');
  }
  if (btnEl) {
    btnEl.innerHTML = tafTimer.running || tafTimer.prepPhase
      ? `${icon('pause', 15)} Pausar`
      : `${icon('play', 15)} Iniciar`;
  }
}

function tickTaf() {
  if (tafTimer.prepPhase) {
    if ((Date.now() - tafTimer.startedAt) / 1000 >= 3) {
      tafTimer.prepPhase = false;
      tafTimer.startedAt = Date.now();
      tafTimer.elapsedSec = 0;
      playChime('start');
    }
    updateTafClockDom();
    return;
  }

  const total = getTafDuration();
  const elapsed = tafTimer.elapsedSec + (Date.now() - tafTimer.startedAt) / 1000;

  if (!tafTimer.halfAlertDone && elapsed >= total / 2) {
    tafTimer.halfAlertDone = true;
    playChime('halfway');
    showToast(tafTimer.preset === 'cooper' ? '6:00 — metade da prova.' : '30s — metade do tempo.', 'info');
  }
  if (tafTimer.preset === 'cooper' && !tafTimer.finalMinAlertDone && elapsed >= total - 60) {
    tafTimer.finalMinAlertDone = true;
    playChime('countdown');
    showToast('Último minuto.', 'warn');
  }
  if (elapsed >= total) {
    tafTimer.elapsedSec = total;
    stopTafTimer();
    playChime('complete');
    showToast('Tempo encerrado. Registre sua marca.');
  }
  updateTafClockDom();
}

export function renderTafView(container, state) {
  const bestMarks = getBestTafMarks(state.taf);
  const chartEx = state.ui.tafChartEx || 'corrida';
  const chartMeta = TAF_META[chartEx];
  const chartTarget = Number(state.taf.targets[chartEx] || chartMeta.defaultTarget);
  const chartLogs = state.taf.logs.filter((l) => l.exercise === chartEx);
  const pace = calcCooperPace(state.taf.targets.corrida, bestMarks.corrida);

  container.innerHTML = `
    <div class="stack">
      <!-- 4 indicadores em faixa única -->
      <section class="metric-strip">
        ${Object.keys(TAF_META).map((k) => {
          const info = TAF_META[k];
          const target = Number(state.taf.targets[k] || info.defaultTarget);
          const best = bestMarks[k] || 0;
          const cls = classifyTaf(best, target, k);
          const pct = Math.min(100, Math.round((best / Math.max(1, target)) * 100));
          return `
            <div class="metric-cell">
              <div class="row-between" style="margin-bottom:4px">
                <span class="metric-label" style="margin:0">${escapeHtml(info.short)}</span>
                <span class="tag tag-${cls.tone}">${escapeHtml(cls.label)}</span>
              </div>
              <div class="row" style="align-items:baseline; gap:5px; margin:6px 0">
                <span class="metric-value">${best}</span>
                <span class="text-xs text-muted">/</span>
                <input type="number" min="1" class="input input-sm num" style="width:66px; text-align:center"
                  value="${target}" data-taf-target="${k}" aria-label="Meta ${escapeHtml(info.short)}">
                <span class="text-xs text-muted">${info.unit}</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill ${cls.tone}" style="width:${pct}%"></div>
              </div>
            </div>
          `;
        }).join('')}
      </section>

      <!-- Cronômetro TAF + Calculadora de Ritmo -->
      <section class="grid-split">
        <div class="panel text-center">
          <div class="tabs" style="margin-bottom:14px">
            <button type="button" class="tab-btn ${tafTimer.preset === 'cooper' ? 'is-active' : ''}" data-taf-preset="cooper">Cooper 12 min</button>
            <button type="button" class="tab-btn ${tafTimer.preset === '1min' ? 'is-active' : ''}" data-taf-preset="1min">1 min (Abd / Flexão)</button>
          </div>
          <div id="taf-clock-status" class="text-xs text-secondary">Pronto para iniciar</div>
          <div id="taf-clock-display" class="timer-display">${formatTimerClock(getTafDuration() - tafTimer.elapsedSec)}</div>
          <div class="progress-track" style="max-width:340px; margin:0 auto 16px">
            <div id="taf-clock-bar" class="progress-fill ok" style="width:0%"></div>
          </div>
          <div class="row-wrap" style="justify-content:center">
            <button type="button" id="taf-clock-toggle" class="btn btn-primary btn-lg">
              ${tafTimer.running || tafTimer.prepPhase ? `${icon('pause', 15)} Pausar` : `${icon('play', 15)} Iniciar`}
            </button>
            <button type="button" id="taf-clock-reset" class="btn">${icon('rotate-ccw', 14)} Zerar</button>
          </div>
          <p class="text-xs text-muted" style="margin:12px 0 0">
            ${tafTimer.preset === 'cooper'
              ? 'Alertas sonoros aos 6:00, 1:00 restante e término.'
              : 'Contagem regressiva 3-2-1, aviso aos 30s e término.'}
          </p>
        </div>

        <div class="panel">
          <div class="panel-head">
            <h3 class="panel-title">Ritmo alvo (Cooper)</h3>
            <span class="num text-xs text-muted">Meta ${state.taf.targets.corrida}m</span>
          </div>
          <div class="row-list">
            <div class="row-item">
              <span class="text-sm text-secondary">Pace necessário</span>
              <span class="num font-semibold text-accent">${pace.paceStr}</span>
            </div>
            <div class="row-item">
              <span class="text-sm text-secondary">Volta de 400m</span>
              <span class="num font-semibold">${pace.lap400Str}</span>
            </div>
            <div class="row-item">
              <span class="text-sm text-secondary">Metros por minuto</span>
              <span class="num font-semibold">${pace.metersPerMin} m/min</span>
            </div>
            <div class="row-item">
              <span class="text-sm text-secondary">Velocidade média</span>
              <span class="num font-semibold">${pace.speedKmh} km/h</span>
            </div>
          </div>
          <p class="text-xs text-muted" style="margin:12px 0 0; line-height:1.5">
            ${pace.gapMeters > 0
              ? `Distância restante até a meta: <span class="num text-primary">${pace.gapMeters}m</span>.`
              : `Meta atingida. Margem de folga sugerida (+10%): <span class="num text-ok">${Math.round(state.taf.targets.corrida * 1.1)}m</span>.`}
          </p>
        </div>
      </section>

      <!-- Evolução -->
      <section class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Evolução — ${escapeHtml(chartMeta.name)}</h3>
            <p class="panel-subtitle">Linha tracejada verde indica a meta atual.</p>
          </div>
          <div class="tabs">
            ${Object.keys(TAF_META).map((k) => `
              <button type="button" class="tab-btn ${chartEx === k ? 'is-active' : ''}" data-chart-ex="${k}">
                ${escapeHtml(TAF_META[k].short)}
              </button>
            `).join('')}
          </div>
        </div>
        ${renderEvolutionLineSVG(chartLogs, chartTarget, chartMeta.unit)}
      </section>

      <!-- Lançamento + Histórico -->
      <section class="grid-split">
        <form id="taf-log-form" class="panel stack-sm">
          <h3 class="panel-title">Registrar marca</h3>
          <div class="grid grid-2" style="gap:10px">
            <div class="field">
              <label for="taf-date">Data</label>
              <input type="date" id="taf-date" class="input input-sm" value="${todayISO()}" required>
            </div>
            <div class="field">
              <label for="taf-ex">Exercício</label>
              <select id="taf-ex" class="select input-sm">
                ${Object.keys(TAF_META).map((k) => `<option value="${k}">${escapeHtml(TAF_META[k].name)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="grid grid-2" style="gap:10px">
            <div class="field">
              <label for="taf-val">Resultado</label>
              <input type="number" id="taf-val" min="1" class="input input-sm num" required placeholder="Ex.: 2250 ou 5">
            </div>
            <div class="field">
              <label for="taf-obs">Observação</label>
              <input id="taf-obs" class="input input-sm" placeholder="Opcional">
            </div>
          </div>
          <button type="submit" class="btn btn-primary w-full">Salvar registro</button>
        </form>

        <div class="panel">
          <div class="panel-head">
            <h3 class="panel-title">Histórico de treinos</h3>
            <span class="num text-xs text-muted">${state.taf.logs.length}</span>
          </div>
          ${state.taf.logs.length === 0 ? `<div class="empty-state">Nenhum treino registrado ainda.</div>` : `
            <div class="row-list" style="max-height:240px; overflow-y:auto">
              ${state.taf.logs.map((l) => {
                const meta = TAF_META[l.exercise] || { short: l.exercise, unit: '' };
                const t = Number(state.taf.targets[l.exercise] || 1);
                const cls = classifyTaf(l.value, t, l.exercise);
                return `
                  <div class="row-item">
                    <div style="min-width:0">
                      <div class="row-wrap" style="gap:8px">
                        <span class="text-xs font-medium">${escapeHtml(meta.short)}</span>
                        <span class="num text-sm font-semibold">${l.value} ${meta.unit}</span>
                        <span class="tag tag-${cls.tone}">${cls.label}</span>
                      </div>
                      <div class="text-xs text-muted num">${formatDateBR(l.date)}${l.obs ? ` · ${escapeHtml(l.obs)}` : ''}</div>
                    </div>
                    <button type="button" class="btn btn-sm btn-icon btn-ghost" data-del-taf="${l.id}" aria-label="Excluir">${icon('trash', 14)}</button>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>
      </section>
    </div>
  `;

  updateTafClockDom();

  container.querySelectorAll('[data-taf-target]').forEach((inp) => {
    inp.addEventListener('change', () => {
      const k = inp.dataset.tafTarget;
      const val = Math.max(1, Number(inp.value || 1));
      updateState((s) => { s.taf.targets[k] = val; });
      showToast('Meta atualizada.');
    });
  });

  container.querySelectorAll('[data-taf-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopTafTimer();
      tafTimer.preset = btn.dataset.tafPreset;
      tafTimer.elapsedSec = 0;
      tafTimer.halfAlertDone = false;
      tafTimer.finalMinAlertDone = false;
      renderTafView(container, state);
    });
  });

  container.querySelector('#taf-clock-toggle')?.addEventListener('click', () => {
    if (tafTimer.running || tafTimer.prepPhase) {
      if (tafTimer.running) tafTimer.elapsedSec += (Date.now() - tafTimer.startedAt) / 1000;
      stopTafTimer();
      updateTafClockDom();
      return;
    }
    if (tafTimer.elapsedSec >= getTafDuration()) {
      tafTimer.elapsedSec = 0;
      tafTimer.halfAlertDone = false;
      tafTimer.finalMinAlertDone = false;
    }
    tafTimer.startedAt = Date.now();
    if (tafTimer.preset === '1min' && tafTimer.elapsedSec === 0) {
      tafTimer.prepPhase = true;
      playChime('countdown');
    } else {
      playChime('start');
    }
    tafTimer.running = true;
    tafTimer.intervalId = setInterval(tickTaf, 200);
    updateTafClockDom();
  });

  container.querySelector('#taf-clock-reset')?.addEventListener('click', () => {
    stopTafTimer();
    tafTimer.elapsedSec = 0;
    tafTimer.halfAlertDone = false;
    tafTimer.finalMinAlertDone = false;
    updateTafClockDom();
  });

  container.querySelectorAll('[data-chart-ex]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateState((s) => { s.ui.tafChartEx = btn.dataset.chartEx; });
    });
  });

  container.querySelector('#taf-log-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const date = container.querySelector('#taf-date').value || todayISO();
    const exercise = container.querySelector('#taf-ex').value;
    const value = Number(container.querySelector('#taf-val').value);
    const obs = container.querySelector('#taf-obs').value.trim();
    updateState((s) => {
      s.taf.logs.unshift({ id: uid('taf'), date, exercise, value, obs });
      s.ui.tafChartEx = exercise;
      logActivity({ taf: 1, minutes: 15, dateStr: date });
    });
    showToast('Marca registrada.');
  });

  container.querySelectorAll('[data-del-taf]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateState((s) => { s.taf.logs = s.taf.logs.filter((l) => l.id !== btn.dataset.delTaf); });
    });
  });
}
