/**
 * Hoje (Dashboard Objetivo)
 * - Missão do Dia (3 metas binárias adaptadas ao dia da semana e TAF)
 * - Próxima Ação Automática + Intervalo (5–15m) + Mentor IA
 * - Simulador de Nota de Corte GCM (60 questões ponderadas)
 * - 7 dias, Constância (12 semanas) e Pontos de atenção
 */
import { ROUTINE_PROFILES } from '../../data/roadmap-data.js';
import { computeCutScoreProjection, computeDailyMission, computeMetrics, getNextAction, getWeakPointsDiagnostic } from '../analytics.js';
import { icon } from '../icons.js';
import { todayISO, updateState } from '../state.js';
import { escapeHtml, formatDateBR, formatMinutesHuman, showToast } from '../ui.js';

function getExamTitle(state) {
  const t = state.profile?.targetExam;
  if (t === 'natal') return 'GCM Natal/RN';
  if (t === 'sjm') return 'GCM São José de Mipibu/RN';
  if (t === 'outro' && state.dailyConfig?.customExamName) return state.dailyConfig.customExamName;
  return 'GCM Natal/RN · São José de Mipibu/RN';
}

export function renderDashboardView(container, state, ctx) {
  const m = computeMetrics(state);
  const mission = computeDailyMission(state, m);
  const cut = computeCutScoreProjection(state, m);
  const nextAction = getNextAction(state, m);
  const weakPoints = getWeakPointsDiagnostic(state, m);
  const userName = state.profile?.name?.trim();
  const examTitle = getExamTitle(state);

  const daysLeft = m.routineMeta.examDaysLeft;
  const countdownText = daysLeft === null
    ? ''
    : daysLeft > 0
      ? ` · Faltam ${daysLeft} dias`
      : daysLeft === 0
        ? ' · Prova hoje'
        : ' · Pós-prova';

  const maxMin = Math.max(m.dailyGoal, 60, ...m.last7.map((d) => d.minutes));
  const barsHtml = m.last7.map((d) => {
    const hPct = Math.round((d.minutes / maxMin) * 100);
    return `
      <div class="bar-col" title="${formatDateBR(d.date)} · ${d.minutes} min · ${d.questions} questões">
        <span class="bar-val">${d.minutes > 0 ? formatMinutesHuman(d.minutes) : '0m'}</span>
        <div class="bar-track">
          <div class="bar-fill ${d.goalMet ? 'is-goal' : ''}" style="height:${d.minutes > 0 ? Math.max(6, hPct) : 2}%"></div>
        </div>
        <span class="bar-lbl ${d.isToday ? 'is-today' : ''}">${d.label}</span>
      </div>
    `;
  }).join('');

  const heatHtml = m.heatmap.map((cell) => {
    const tip = `${formatDateBR(cell.date)}: ${cell.minutes} min, ${cell.questions} q., ${cell.cards} cards${cell.taf ? `, ${cell.taf} TAF` : ''}`;
    return `<div class="heat-cell ${cell.isToday ? 'is-today' : ''}" data-level="${cell.level}" title="${escapeHtml(tip)}"></div>`;
  }).join('');

  const nextTagCls = nextAction.tone === 'err' ? 'tag-err' : nextAction.tone === 'warn' ? 'tag-warn' : nextAction.tone === 'ok' ? 'tag-ok' : 'tag-accent';
  const cutRatio = Math.min(100, Math.round((cut.projectedScore / cut.totalQuestions) * 100));
  const cutMarkPct = Math.min(98, Math.round((cut.cutScorePoints / cut.totalQuestions) * 100));

  const announcements = ctx.getAnnouncements?.() || [];
  const annHtml = announcements.length > 0 ? announcements.map((a) => `
    <div class="notice-bar ${a.level === 'urgent' ? 'is-warn' : a.level === 'warn' ? 'is-warn' : 'is-accent'}" style="margin:0">
      <span class="row" style="gap:8px; align-items:flex-start">
        ${icon('megaphone', 14)}
        <span><strong>${escapeHtml(a.title)}</strong>${a.body ? ` — ${escapeHtml(a.body)}` : ''}</span>
      </span>
    </div>
  `).join('') : '';

  container.innerHTML = `
    <div class="stack">
      ${annHtml}
      <!-- Cabecalho enxuto -->
      <section class="row-between" style="flex-wrap:wrap; gap:10px">
        <div>
          <h1 style="margin:0; font-size:1.3rem; font-weight:600; letter-spacing:-0.02em">
            ${userName ? `Olá, ${escapeHtml(userName)}` : 'Hoje'}
          </h1>
          <p class="text-xs text-muted" style="margin:3px 0 0">
            ${escapeHtml(examTitle)}${countdownText} · ${m.routineMeta.weekdayName} · <span class="num text-primary">${m.streak} ${m.streak === 1 ? 'dia seguido' : 'dias seguidos'}</span>
          </p>
        </div>
        <div class="tabs" role="group" aria-label="Ajustar apenas hoje">
          ${Object.values(ROUTINE_PROFILES).map((p) => `
            <button type="button" class="tab-btn ${m.routineMeta.mode === p.id ? 'is-active' : ''}" data-override-today="${p.id}" title="Ajustar meta somente para hoje">
              ${escapeHtml(p.label)}
            </button>
          `).join('')}
        </div>
      </section>

      <!-- Missao de Hoje (3 metas binarias) -->
      <section class="mission-grid" aria-label="Missão de hoje">
        ${mission.items.map((item) => `
          <button type="button" class="mission-item ${item.done ? 'is-done' : ''}" data-goto="${item.route}">
            <span class="mission-check">${item.done ? icon('check', 12) : ''}</span>
            <span style="min-width:0; flex:1; text-align:left">
              <div class="text-sm font-medium ${item.done ? 'text-ok' : 'text-primary'}">${escapeHtml(item.label)}</div>
              <div class="num text-xs text-muted">${escapeHtml(item.progress)}</div>
            </span>
            ${icon('chevron-right', 14, 'text-muted')}
          </button>
        `).join('')}
      </section>

      <!-- Acao principal unica -->
      <section class="focus-panel">
        <div style="min-width:0; flex:1">
          <div class="row-wrap" style="margin-bottom:8px; gap:8px">
            <span class="section-label">Próxima ação</span>
            <span class="tag ${nextTagCls}">${escapeHtml(nextAction.meta)}</span>
          </div>
          <h2 style="margin:0; font-size:1.12rem; font-weight:600; letter-spacing:-0.015em; line-height:1.35">
            ${escapeHtml(nextAction.title)}
          </h2>
          <p class="text-sm text-secondary prose-read" style="margin:6px 0 0">
            ${escapeHtml(nextAction.reason)}
          </p>
        </div>
        <div class="row-wrap shrink-0">
          <button type="button" class="btn btn-primary btn-lg" data-next-action>
            ${escapeHtml(nextAction.actionLabel)}
            ${icon('arrow-right', 15)}
          </button>
          <button type="button" class="btn btn-lg" data-open-intervalo>
            ${icon('zap', 15)}
            Intervalo
          </button>
          <button type="button" class="btn btn-lg" data-goto="mentor">
            ${icon('sparkles', 15)}
            Mentor IA
          </button>
        </div>
      </section>

      <!-- Faixa de 4 metricas tabulares -->
      <section class="metric-strip">
        <div class="metric-cell">
          <div class="metric-label">Prontidão geral</div>
          <div class="metric-value">${m.readiness}%</div>
          <div class="metric-sub num">Edital ${m.editalPct}% · Acerto ${m.accuracyPct}% · TAF ${m.tafPct}%</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Nota projetada (60q)</div>
          <div class="metric-value ${cut.gapPoints <= 0 ? 'text-ok' : 'text-primary'}">${cut.projectedScore}<span class="text-xs text-muted">/${cut.totalQuestions}</span></div>
          <div class="metric-sub num">Corte: ${cut.cutScorePoints} (${cut.cutScorePct}%)</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Questões registradas</div>
          <div class="metric-value">${m.totalQ}</div>
          <div class="metric-sub ${m.totalQ > 0 ? (m.accuracyPct >= 80 ? 'text-ok' : m.accuracyPct >= 60 ? 'text-warn' : 'text-err') : ''}">
            ${m.totalQ > 0 ? `${m.accuracyPct}% de acerto` : 'Nenhuma ainda'}
          </div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Pendências e TAF</div>
          <div class="metric-value">${m.dueTopics.length} <span class="text-xs text-muted">rev.</span> · ${m.tafPassed}/4 <span class="text-xs text-muted">TAF</span></div>
          <div class="metric-sub num">${m.fcStats.due} cards na fila</div>
        </div>
      </section>

      <!-- Simulador de Nota de Corte GCM -->
      <section class="panel">
        <div class="row-between" style="flex-wrap:wrap; gap:8px; margin-bottom:10px">
          <div>
            <h3 class="panel-title">Simulador de nota de corte (prova padrão 60 questões)</h3>
            <p class="panel-subtitle">
              ${cut.gapPoints > 0
                ? `Faltam <strong class="num text-primary">${cut.gapPoints} pontos</strong> para o corte estimado. Maior retorno imediato: <strong class="text-primary">${escapeHtml(cut.bestGainSubject.label)}</strong> (+${cut.bestGainSubject.potentialGain} pts potenciais).`
                : `Projeção acima do corte estimado (${cut.cutScorePct}%). Mantenha revisões e simulados completos.`}
            </p>
          </div>
          <button type="button" class="btn btn-sm" data-attack-subj="${cut.bestGainSubject.id}">
            Praticar ${escapeHtml(cut.bestGainSubject.label)}
          </button>
        </div>

        <div class="cutscore-bar" aria-label="Projeção de nota vs nota de corte">
          <div class="cutscore-fill ${cut.gapPoints <= 0 ? 'ok' : ''}" style="width:${cutRatio}%"></div>
          <div class="cutscore-mark" style="left:${cutMarkPct}%" title="Corte estimado: ${cut.cutScorePoints}/60"></div>
        </div>
        <div class="row-between text-xs text-muted num" style="margin-top:6px">
          <span>0</span>
          <span>Atual: ${cut.projectedScore}/60 (${cut.projectedPct}%)</span>
          <span>Corte: ${cut.cutScorePoints}/60 (${cut.cutScorePct}%)</span>
          <span>60</span>
        </div>
      </section>

      <!-- Graficos e pontos de atencao -->
      <section class="grid-split">
        <div class="stack">
          <div class="panel">
            <div class="panel-head">
              <div>
                <h3 class="panel-title">Últimos 7 dias</h3>
                <p class="panel-subtitle num">Total: ${formatMinutesHuman(m.weekMinutes)} · Meta hoje: ${formatMinutesHuman(m.dailyGoal)}</p>
              </div>
              <button type="button" class="inline-link" data-goto="rotina">
                Timer ${icon('arrow-right', 13)}
              </button>
            </div>
            <div class="chart-7d">${barsHtml}</div>
          </div>

          <div class="panel">
            <div class="panel-head">
              <div>
                <h3 class="panel-title">Constância (12 semanas)</h3>
                <p class="panel-subtitle">Qualquer estudo, questão, flashcard ou treino TAF marca o dia.</p>
              </div>
              <div class="row" style="gap:4px; font-size:0.7rem; color:var(--text-muted)">
                <span>Menos</span>
                <span class="heat-cell" data-level="0"></span>
                <span class="heat-cell" data-level="1"></span>
                <span class="heat-cell" data-level="2"></span>
                <span class="heat-cell" data-level="3"></span>
                <span class="heat-cell" data-level="4"></span>
                <span>Mais</span>
              </div>
            </div>
            <div class="heatmap-scroll">
              <div class="heatmap-grid">${heatHtml}</div>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">Prioridades da semana</h3>
              <p class="panel-subtitle">Cruzamento de peso na prova, revisões e acerto.</p>
            </div>
            <button type="button" class="inline-link" data-goto="backup">
              Ajustar dia a dia ${icon('arrow-right', 13)}
            </button>
          </div>
          <div class="row-list">
            ${weakPoints.map((w, i) => `
              <div class="row-item">
                <div style="min-width:0; flex:1">
                  <div class="row" style="gap:8px">
                    <span class="num text-xs text-muted">0${i + 1}</span>
                    <span class="text-sm font-medium truncate">${escapeHtml(w.shortName)}</span>
                  </div>
                  <div class="text-xs text-muted" style="margin-top:2px; padding-left:24px">
                    Camada ${w.layer} · ${escapeHtml(w.reason)}
                  </div>
                </div>
                <button type="button" class="btn btn-sm" data-attack-subj="${w.id}">Treinar</button>
              </div>
            `).join('')}
          </div>
          <div class="divider"></div>
          <div class="row-between text-xs text-muted">
            <span>Missão diária</span>
            <span class="num font-semibold ${mission.doneCount === mission.totalCount ? 'text-ok' : 'text-primary'}">${mission.doneCount}/${mission.totalCount} concluídas</span>
          </div>
        </div>
      </section>
    </div>
  `;

  container.querySelector('[data-open-intervalo]')?.addEventListener('click', () => ctx.openIntervaloModal());

  container.querySelectorAll('[data-override-today]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.overrideToday;
      updateState((s) => {
        s.ui.todayProfileOverride = id;
        s.ui.todayProfileOverrideDate = todayISO();
      });
      showToast(`Meta de hoje ajustada para ${ROUTINE_PROFILES[id].label}.`, 'info');
    });
  });

  container.querySelector('[data-next-action]')?.addEventListener('click', () => {
    if (nextAction.filter) {
      updateState((s) => { s.ui.editalFilter = nextAction.filter; }, { save: false, render: false });
    }
    if (nextAction.route === 'simulados' && nextAction.subjectId) {
      ctx.startQuickQuiz({ subjectId: nextAction.subjectId, count: 5 });
      return;
    }
    ctx.navigate(nextAction.route, { subjectId: nextAction.subjectId });
  });

  container.querySelectorAll('[data-attack-subj]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.startQuickQuiz({ subjectId: btn.dataset.attackSubj, count: 5 }));
  });

  container.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.navigate(btn.dataset.goto));
  });
}
