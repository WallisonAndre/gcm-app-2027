/**
 * Motor Analítico: Prontidão, Rotina Automática por Dia da Semana,
 * Missão do Dia, Simulador de Nota de Corte GCM (60 questões),
 * Streak, Últimos 7 Dias, Heatmap 12 Semanas e TAF.
 */
import { ROUTINE_PROFILES } from '../data/roadmap-data.js';
import { addDaysISO, daysDiffISO, todayISO } from './state.js';
import { getDueTopics, getFlashcardStats } from './srs.js';

export const WEEKDAY_NAMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export const TAF_META = {
  corrida: { name: 'Corrida 12 min (Cooper)', short: 'Corrida 12 min', unit: 'm', defaultTarget: 2400 },
  barra: { name: 'Barra fixa', short: 'Barra fixa', unit: 'reps', defaultTarget: 6 },
  abdominal: { name: 'Abdominal (1 min)', short: 'Abdominal', unit: 'reps', defaultTarget: 38 },
  flexao: { name: 'Flexão de braço (1 min)', short: 'Flexão', unit: 'reps', defaultTarget: 28 }
};

const EXAM_WEIGHTS_60 = [
  { id: 'port', label: 'Português', questions: 15, levelKey: 'port' },
  { id: 'lei13022', label: 'Lei 13.022/14', questions: 10, levelKey: 'direito' },
  { id: 'const', label: 'Constitucional', questions: 8, levelKey: 'direito' },
  { id: 'penal', label: 'Dir. Penal', questions: 8, levelKey: 'direito' },
  { id: 'rlm', label: 'RLM / Mat.', questions: 6, levelKey: 'rlm' },
  { id: 'transito_mun', label: 'CTB e Municipal', questions: 5, levelKey: 'direito' },
  { id: 'cpp_extra', label: 'CPP e Leis', questions: 4, levelKey: 'direito' },
  { id: 'info', label: 'Informática', questions: 4, levelKey: 'info' }
];

const LEVEL_BASELINE_PCT = {
  basico: 45,
  medio: 65,
  forte: 82
};

export function classifyTaf(best, target, key) {
  const b = Number(best || 0);
  const t = Number(target || 1);
  if (b < t) return { status: 'abaixo', label: 'Abaixo', tone: 'err', diff: t - b };
  const marginThreshold = key === 'barra' ? t + 2 : Math.ceil(t * 1.1);
  if (b < marginThreshold) return { status: 'limite', label: 'No limite', tone: 'warn', diff: marginThreshold - b };
  return { status: 'folga', label: 'Com folga', tone: 'ok', diff: b - t };
}

export function getBestTafMarks(taf) {
  const best = {};
  Object.keys(TAF_META).forEach((k) => {
    const logs = (taf?.logs || []).filter((l) => l.exercise === k);
    best[k] = logs.length ? Math.max(...logs.map((l) => Number(l.value || 0))) : 0;
  });
  return best;
}

export function calcCooperPace(targetMeters = 2400, currentMeters = 0) {
  const t = Math.max(100, Number(targetMeters || 2400));
  const metersPerMin = t / 12;
  const speedKmh = (t / 1000) / (12 / 60);
  const paceMinPerKm = 12 / (t / 1000);
  const paceMin = Math.floor(paceMinPerKm);
  const paceSec = Math.round((paceMinPerKm - paceMin) * 60);
  const lap400Sec = Math.round((400 / t) * 720);
  const lapMin = Math.floor(lap400Sec / 60);
  const lapRemSec = lap400Sec % 60;
  return {
    metersPerMin: Math.round(metersPerMin),
    speedKmh: speedKmh.toFixed(1),
    paceStr: `${paceMin}:${String(paceSec).padStart(2, '0')} /km`,
    lap400Str: `${lapMin}:${String(lapRemSec).padStart(2, '0')}`,
    gapMeters: Math.max(0, t - Number(currentMeters || 0))
  };
}

function hasAnyActivity(dayLog) {
  if (!dayLog) return false;
  return (dayLog.minutes || 0) > 0 || (dayLog.questions || 0) > 0 || (dayLog.cards || 0) > 0 || (dayLog.taf || 0) > 0;
}

export function computeStreak(activityLog, todayStr = todayISO()) {
  let streak = 0;
  let cursor = hasAnyActivity(activityLog[todayStr]) ? todayStr : addDaysISO(todayStr, -1);
  while (hasAnyActivity(activityLog[cursor])) {
    streak += 1;
    cursor = addDaysISO(cursor, -1);
    if (streak > 3650) break;
  }
  return streak;
}

export function getTodayRoutineMeta(state, dateObj = new Date()) {
  const todayStr = todayISO();
  const weekdayIdx = dateObj.getDay();
  const weekdayName = WEEKDAY_NAMES[weekdayIdx];
  const dayPlan = state.dailyConfig?.weekPlan?.[weekdayIdx] || {
    mode: state.settings?.activeProfile || 'normal',
    minutes: (ROUTINE_PROFILES[state.settings?.activeProfile] || ROUTINE_PROFILES.normal).dailyGoalMinutes
  };

  const hasOverrideToday = state.ui?.todayProfileOverrideDate === todayStr && state.ui?.todayProfileOverride;
  const activeMode = hasOverrideToday ? state.ui.todayProfileOverride : (dayPlan.mode || 'normal');
  const isRestDay = activeMode === 'descanso';
  const baseMinutes = hasOverrideToday
    ? (ROUTINE_PROFILES[activeMode]?.dailyGoalMinutes || 180)
    : Number(dayPlan.minutes || ROUTINE_PROFILES[activeMode]?.dailyGoalMinutes || 180);

  const tafDays = Array.isArray(state.dailyConfig?.tafDays) ? state.dailyConfig.tafDays : [1, 3, 5];
  const isTafDay = tafDays.includes(weekdayIdx);

  const examDate = state.dailyConfig?.examDate || '';
  const examDaysLeft = examDate ? daysDiffISO(todayStr, examDate) : null;

  return {
    weekdayIdx,
    weekdayName,
    mode: activeMode,
    minutes: isRestDay ? 0 : Math.max(15, baseMinutes),
    isRestDay,
    isTafDay,
    isOverride: Boolean(hasOverrideToday),
    examDaysLeft
  };
}

export function resolveDailyGoal(state, dateObj = new Date()) {
  const meta = getTodayRoutineMeta(state, dateObj);
  if (meta.isOverride) return meta.minutes;
  if (meta.isRestDay) return 30; // revisao leve opcional
  const custom = Number(state.profile?.customDailyGoal || 0);
  if (state.dailyConfig?.weekPlan?.[dateObj.getDay()]) {
    return meta.minutes;
  }
  return custom >= 15 ? custom : meta.minutes;
}

export function computeLast7Days(activityLog, dailyGoalMinutes, todayStr = todayISO()) {
  const arr = [];
  for (let i = 6; i >= 0; i--) {
    const iso = addDaysISO(todayStr, -i);
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const log = activityLog[iso] || { minutes: 0, questions: 0, correct: 0, cards: 0, taf: 0 };
    arr.push({
      date: iso,
      label: WEEKDAY_SHORT[dt.getDay()],
      isToday: i === 0,
      minutes: Number(log.minutes || 0),
      questions: Number(log.questions || 0),
      cards: Number(log.cards || 0),
      taf: Number(log.taf || 0),
      goalMet: Number(log.minutes || 0) >= dailyGoalMinutes
    });
  }
  return arr;
}

export function computeHeatmap84(activityLog, todayStr = todayISO()) {
  const cells = [];
  for (let i = 83; i >= 0; i--) {
    const iso = addDaysISO(todayStr, -i);
    const log = activityLog[iso] || { minutes: 0, questions: 0, cards: 0, taf: 0 };
    const score = (log.minutes || 0) + (log.questions || 0) * 2 + (log.cards || 0) + (log.taf || 0) * 20;
    let level = 0;
    if (score >= 180) level = 4;
    else if (score >= 90) level = 3;
    else if (score >= 35) level = 2;
    else if (score > 0) level = 1;
    cells.push({
      date: iso, level, isToday: i === 0,
      minutes: log.minutes || 0, questions: log.questions || 0, cards: log.cards || 0, taf: log.taf || 0
    });
  }
  return cells;
}

export function computeSubjectStats(state) {
  return state.edital.map((s) => {
    const qTotal = s.topics.reduce((acc, t) => acc + Number(t.qTotal || 0), 0);
    const qCorrect = s.topics.reduce((acc, t) => acc + Number(t.qCorrect || 0), 0);
    const pct = qTotal > 0 ? Math.round((qCorrect / qTotal) * 100) : null;
    const totalChecks = s.topics.reduce((acc, t) => acc + 2 + (t.hasLei ? 1 : 0), 0);
    const doneChecks = s.topics.reduce(
      (acc, t) => acc + (t.theory ? 1 : 0) + (t.qTotal > 0 ? 1 : 0) + (t.hasLei && t.leiSeca ? 1 : 0),
      0
    );
    const editalPct = totalChecks > 0 ? Math.round((doneChecks / totalChecks) * 100) : 0;
    return { id: s.id, name: s.name, shortName: s.shortName || s.name, layer: s.layer, qTotal, qCorrect, pct, editalPct };
  });
}

export function computeMetrics(state, dateObj = new Date()) {
  const todayStr = todayISO();
  const routineMeta = getTodayRoutineMeta(state, dateObj);
  const profile = ROUTINE_PROFILES[routineMeta.mode] || ROUTINE_PROFILES.normal;
  const dailyGoal = resolveDailyGoal(state, dateObj);
  const todayLog = state.activityLog[todayStr] || { minutes: 0, questions: 0, correct: 0, cards: 0, taf: 0 };

  let totalTopics = 0;
  let totalChecks = 0;
  let doneChecks = 0;
  let topicsComplete = 0;
  let totalQ = 0;
  let correctQ = 0;

  state.edital.forEach((s) => {
    s.topics.forEach((t) => {
      totalTopics += 1;
      const needed = 2 + (t.hasLei ? 1 : 0);
      totalChecks += needed;
      const got = (t.theory ? 1 : 0) + (t.qTotal > 0 ? 1 : 0) + (t.hasLei && t.leiSeca ? 1 : 0);
      doneChecks += got;
      if (got === needed) topicsComplete += 1;
      totalQ += Number(t.qTotal || 0);
      correctQ += Number(t.qCorrect || 0);
    });
  });

  const editalPct = totalChecks > 0 ? Math.round((doneChecks / totalChecks) * 100) : 0;
  const accuracyPct = totalQ > 0 ? Math.round((correctQ / totalQ) * 100) : 0;

  const bestTaf = getBestTafMarks(state.taf);
  const tafKeys = Object.keys(TAF_META);
  let tafPassed = 0;
  let tafProgressSum = 0;
  const tafClasses = {};
  tafKeys.forEach((k) => {
    const target = Number(state.taf.targets[k] || TAF_META[k].defaultTarget);
    const best = bestTaf[k] || 0;
    const cls = classifyTaf(best, target, k);
    tafClasses[k] = cls;
    if (best >= target) tafPassed += 1;
    tafProgressSum += Math.min(1, best / Math.max(1, target));
  });
  const tafPct = Math.round((tafProgressSum / tafKeys.length) * 100);

  const readiness = Math.round(editalPct * 0.4 + accuracyPct * 0.3 + tafPct * 0.3);
  const streak = computeStreak(state.activityLog, todayStr);
  const last7 = computeLast7Days(state.activityLog, dailyGoal, todayStr);
  const weekMinutes = last7.reduce((a, d) => a + d.minutes, 0);
  const heatmap = computeHeatmap84(state.activityLog, todayStr);
  const dueTopics = getDueTopics(state.edital, todayStr);
  const fcStats = getFlashcardStats(state.flashcards, todayStr);
  const subjectStats = computeSubjectStats(state);

  return {
    todayStr,
    routineMeta,
    profile,
    dailyGoal,
    todayMinutes: Number(todayLog.minutes || 0),
    todayQuestions: Number(todayLog.questions || 0),
    todayCards: Number(todayLog.cards || 0),
    todayTaf: Number(todayLog.taf || 0),
    todayPct: Math.min(100, Math.round((Number(todayLog.minutes || 0) / Math.max(1, dailyGoal)) * 100)),
    totalTopics,
    topicsComplete,
    editalPct,
    totalQ,
    correctQ,
    accuracyPct,
    bestTaf,
    tafClasses,
    tafPassed,
    tafPct,
    readiness,
    streak,
    last7,
    weekMinutes,
    heatmap,
    dueTopics,
    fcStats,
    subjectStats
  };
}

/**
 * Missão de Hoje (3 metas binárias claras baseadas no dia da semana configurado).
 */
export function computeDailyMission(state, metrics = null) {
  const m = metrics || computeMetrics(state);
  const cfg = state.dailyConfig || {};
  const qGoal = Math.max(1, Number(cfg.dailyQuestionsGoal || 15));
  const cGoal = Math.max(1, Number(cfg.dailyCardsGoal || 10));

  const items = [
    {
      id: 'time',
      label: m.routineMeta.isRestDay ? 'Revisão leve' : 'Tempo de estudo',
      progress: `${m.todayMinutes}/${m.dailyGoal} min`,
      done: m.todayMinutes >= m.dailyGoal,
      route: 'rotina'
    },
    {
      id: 'questions',
      label: 'Questões do dia',
      progress: `${m.todayQuestions}/${qGoal}`,
      done: m.todayQuestions >= qGoal,
      route: 'simulados'
    }
  ];

  if (m.routineMeta.isTafDay) {
    items.push({
      id: 'taf',
      label: 'Treino TAF agendado',
      progress: m.todayTaf > 0 ? 'Concluído' : 'Pendente',
      done: m.todayTaf > 0,
      route: 'taf'
    });
  } else {
    items.push({
      id: 'cards',
      label: 'Flashcards SRS',
      progress: `${m.todayCards}/${cGoal}`,
      done: m.todayCards >= cGoal,
      route: 'flashcards'
    });
  }

  return {
    items,
    doneCount: items.filter((i) => i.done).length,
    totalCount: items.length
  };
}

/**
 * Simulador de Nota de Corte GCM (prova padrão 60 questões ponderadas).
 */
export function computeCutScoreProjection(state, metrics = null) {
  const m = metrics || computeMetrics(state);
  const levels = state.dailyConfig?.subjectLevels || {};
  const cutScorePct = Math.max(50, Math.min(95, Number(state.dailyConfig?.cutScorePct || 78)));
  const totalQuestions = 60;
  const cutScorePoints = Math.round((cutScorePct / 100) * totalQuestions * 10) / 10;

  let projectedSum = 0;
  const breakdown = EXAM_WEIGHTS_60.map((w) => {
    const stat = m.subjectStats.find((s) => s.id === w.id);
    const hasRealData = Boolean(stat && stat.qTotal >= 3 && stat.pct !== null);
    const basePct = LEVEL_BASELINE_PCT[levels[w.levelKey]] || 60;
    const estPct = hasRealData ? stat.pct : Math.min(88, Math.round(basePct + (stat?.editalPct || 0) * 0.15));
    const expectedPts = (w.questions * estPct) / 100;
    projectedSum += expectedPts;
    const potentialGain = (w.questions * Math.max(0, 88 - estPct)) / 100;
    return {
      id: w.id,
      label: w.label,
      weight: w.questions,
      pct: estPct,
      expectedPts: Number(expectedPts.toFixed(1)),
      potentialGain: Number(potentialGain.toFixed(1)),
      source: hasRealData ? 'real' : 'estimado'
    };
  });

  const projectedScore = Number(projectedSum.toFixed(1));
  const projectedPct = Math.round((projectedScore / totalQuestions) * 100);
  const gapPoints = Number((cutScorePoints - projectedScore).toFixed(1));
  const bestGainSubject = [...breakdown].sort((a, b) => b.potentialGain - a.potentialGain)[0];

  return {
    projectedScore,
    totalQuestions,
    projectedPct,
    cutScorePct,
    cutScorePoints,
    gapPoints,
    bestGainSubject,
    breakdown
  };
}

export function getNextAction(state, metrics = null) {
  const m = metrics || computeMetrics(state);

  if (m.dueTopics.length > 0) {
    const first = m.dueTopics[0];
    return {
      meta: `${m.dueTopics.length} revisão(ões) pendente(s)`,
      tone: first.info.status === 'overdue' ? 'err' : 'warn',
      title: `Revisar: ${first.topic.title}`,
      reason: `${first.subjectName} · ${first.info.label}. Revisar dentro da janela preserva a retenção.`,
      actionLabel: 'Abrir revisões',
      route: 'edital',
      filter: 'due'
    };
  }

  if (m.fcStats.due >= 5) {
    return {
      meta: `${m.fcStats.due} flashcards para hoje`,
      tone: 'accent',
      title: 'Revisar fila de flashcards pendentes',
      reason: 'Sessão curta de 5 a 10 minutos para consolidar Lei 13.022, Art. 5º, Art. 144 e jurisprudência básica.',
      actionLabel: 'Abrir flashcards',
      route: 'flashcards'
    };
  }

  const weakWithData = m.subjectStats
    .filter((s) => s.qTotal >= 3 && s.pct !== null && s.pct < 80)
    .sort((a, b) => (a.layer - b.layer) || (a.pct - b.pct));

  if (weakWithData.length > 0) {
    const w = weakWithData[0];
    return {
      meta: `Acerto atual: ${w.pct}%`,
      tone: w.pct < 60 ? 'err' : 'warn',
      title: `Praticar questões de ${w.shortName}`,
      reason: `Desempenho em ${w.pct}% (${w.qCorrect}/${w.qTotal}). Foco direcionado aqui eleva a nota geral.`,
      actionLabel: 'Iniciar 5 questões',
      route: 'simulados',
      subjectId: w.id
    };
  }

  const layer1 = state.edital.filter((s) => s.layer === 1);
  for (const s of layer1) {
    const pending = s.topics.find((t) => !t.theory);
    if (pending) {
      return {
        meta: 'Camada 1 · Prioridade',
        tone: 'accent',
        title: `Estudar ${s.shortName}: ${pending.title}`,
        reason: 'Sugestão de ciclo: 20 min teoria ou lei seca, 30 min questões e 10 min revisão.',
        actionLabel: 'Abrir timer',
        route: 'rotina',
        subjectId: s.id
      };
    }
  }

  if (m.routineMeta.isTafDay && m.todayTaf === 0) {
    return {
      meta: 'TAF agendado hoje',
      tone: 'warn',
      title: 'Registrar treino do TAF',
      reason: 'Hoje é um dos seus dias fixos de treino físico na semana.',
      actionLabel: 'Abrir TAF',
      route: 'taf'
    };
  }

  return {
    meta: 'Rotina em dia',
    tone: 'ok',
    title: 'Resolver bloco de 10 questões',
    reason: 'Revisões em dia. Use um simulado curto com cronômetro para validar retenção.',
    actionLabel: 'Abrir simulados',
    route: 'simulados'
  };
}

export function getWeakPointsDiagnostic(state, metrics = null) {
  const m = metrics || computeMetrics(state);
  const scored = m.subjectStats.map((s) => {
    const layerWeight = s.layer === 1 ? 35 : s.layer === 2 ? 20 : 8;
    const dueCount = m.dueTopics.filter((d) => d.subjectId === s.id).length;
    const accuracyPenalty = s.pct === null ? 24 : Math.max(0, 85 - s.pct);
    const progressPenalty = Math.round((100 - s.editalPct) * 0.25);
    const urgency = layerWeight + accuracyPenalty + progressPenalty + dueCount * 15;
    let reason = '';
    if (dueCount > 0) reason = `${dueCount} revisão(ões) pendente(s)`;
    else if (s.pct !== null && s.pct < 70) reason = `${s.pct}% de acerto`;
    else if (s.pct === null) reason = 'Sem questões registradas';
    else reason = `${s.editalPct}% concluído`;
    return { ...s, urgency, dueCount, reason };
  });

  return scored.sort((a, b) => b.urgency - a.urgency).slice(0, 3);
}
