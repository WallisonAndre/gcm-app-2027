/**
 * Motor de Repetição Espaçada (SRS):
 * 1) Flashcards estilo Anki (SM-2 simplificado)
 * 2) Revisão Espaçada do Edital Verticalizado (24h → 7d → 15d → 30d)
 */
import { REVIEW_INTERVALS } from '../data/edital-data.js';
import { addDaysISO, daysDiffISO, todayISO } from './state.js';

function computeNext(card, rating) {
  let ease = Number(card.ease || 2.5);
  let interval = Number(card.interval || 0);
  let reps = Number(card.reps || 0);
  let lapses = Number(card.lapses || 0);

  if (rating === 'again') {
    reps = 0;
    lapses += 1;
    interval = 0;
    ease = Math.max(1.3, Number((ease - 0.2).toFixed(2)));
  } else if (rating === 'hard') {
    interval = Math.max(1, Math.round(interval * 1.2) || 1);
    ease = Math.max(1.3, Number((ease - 0.15).toFixed(2)));
    reps += 1;
  } else if (rating === 'good') {
    if (reps === 0) interval = 1;
    else if (reps === 1) interval = 3;
    else interval = Math.max(interval + 1, Math.round(interval * ease));
    reps += 1;
  } else if (rating === 'easy') {
    if (reps === 0) interval = 4;
    else interval = Math.max(interval + 2, Math.round(interval * ease * 1.3));
    ease = Number((ease + 0.15).toFixed(2));
    reps += 1;
  }

  const dueDate = interval === 0 ? todayISO() : addDaysISO(todayISO(), interval);
  return { ease, interval, reps, lapses, dueDate };
}

export function rateFlashcardSRS(card, rating) {
  const next = computeNext(card, rating);
  card.ease = next.ease;
  card.interval = next.interval;
  card.reps = next.reps;
  card.lapses = next.lapses;
  card.dueDate = next.dueDate;
  card.lastRating = rating;
  return next;
}

export function formatIntervalLabel(days) {
  if (days <= 0) return 'Hoje';
  if (days === 1) return '1 dia';
  if (days < 30) return `${days}d`;
  const months = Math.round(days / 30);
  return months === 1 ? '1 mês' : `${months} meses`;
}

export function previewIntervals(card) {
  return {
    again: formatIntervalLabel(computeNext(card, 'again').interval),
    hard: formatIntervalLabel(computeNext(card, 'hard').interval),
    good: formatIntervalLabel(computeNext(card, 'good').interval),
    easy: formatIntervalLabel(computeNext(card, 'easy').interval)
  };
}

export function isCardDue(card, todayStr = todayISO()) {
  if (!card.dueDate) return true;
  return card.dueDate <= todayStr;
}

export function isCardMastered(card) {
  return Number(card.interval || 0) >= 14 && Number(card.reps || 0) >= 2;
}

export function getFlashcardStats(cards, todayStr = todayISO()) {
  let due = 0;
  let fresh = 0;
  let mastered = 0;
  let hard = 0;
  cards.forEach((c) => {
    if (!c.dueDate && (c.reps || 0) === 0) fresh += 1;
    if (isCardDue(c, todayStr)) due += 1;
    if (isCardMastered(c)) mastered += 1;
    if (c.lastRating === 'again' || c.lastRating === 'hard') hard += 1;
  });
  return { total: cards.length, due, fresh, mastered, hard };
}

/* ==================== EDITAL (24h, 7d, 15d, 30d) ==================== */

export function autoScheduleFirstReview(topic, todayStr = todayISO()) {
  if (!topic.nextReviewDate && (topic.theory || topic.leiSeca)) {
    topic.reviewStage = 1; // 24h
    topic.lastStudiedDate = todayStr;
    topic.nextReviewDate = addDaysISO(todayStr, REVIEW_INTERVALS[0]);
  }
}

export function advanceTopicReview(topic, todayStr = todayISO()) {
  const currentStage = Number(topic.reviewStage || 0);
  const nextStage = Math.min(REVIEW_INTERVALS.length + 1, currentStage + 1);
  const intervalIdx = Math.min(REVIEW_INTERVALS.length - 1, Math.max(0, nextStage - 1));
  const days = REVIEW_INTERVALS[intervalIdx];
  topic.reviewStage = nextStage;
  topic.lastStudiedDate = todayStr;
  topic.nextReviewDate = addDaysISO(todayStr, days);
  return { stage: nextStage, days, nextReviewDate: topic.nextReviewDate };
}

export function getTopicReviewStatus(topic, todayStr = todayISO()) {
  if (!topic.nextReviewDate) {
    return { status: 'none', label: 'Não agendada', tone: 'muted', daysDiff: null, stageLabel: '' };
  }
  const stageIdx = Math.min(REVIEW_INTERVALS.length - 1, Math.max(0, (topic.reviewStage || 1) - 1));
  const stageLabels = ['24h', '7d', '15d', '30d'];
  const stageLabel = stageLabels[stageIdx] || '30d';
  const diff = daysDiffISO(todayStr, topic.nextReviewDate);

  if (diff < 0) {
    return {
      status: 'overdue',
      label: `Atrasada ${Math.abs(diff)}d (${stageLabel})`,
      tone: 'rose',
      daysDiff: diff,
      stageLabel
    };
  }
  if (diff === 0) {
    return {
      status: 'due',
      label: `Vence hoje (${stageLabel})`,
      tone: 'amber',
      daysDiff: 0,
      stageLabel
    };
  }
  return {
    status: 'upcoming',
    label: `Em ${diff}d (${stageLabel})`,
    tone: 'emerald',
    daysDiff: diff,
    stageLabel
  };
}

export function getDueTopics(edital, todayStr = todayISO()) {
  const due = [];
  edital.forEach((subj) => {
    subj.topics.forEach((topic) => {
      const info = getTopicReviewStatus(topic, todayStr);
      if (info.status === 'overdue' || info.status === 'due') {
        due.push({
          subjectId: subj.id,
          subjectName: subj.shortName || subj.name,
          layer: subj.layer,
          topic,
          info
        });
      }
    });
  });
  return due.sort((a, b) => {
    if (a.info.daysDiff !== b.info.daysDiff) return a.info.daysDiff - b.info.daysDiff;
    return a.layer - b.layer;
  });
}
