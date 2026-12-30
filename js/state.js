/**
 * Store reativo central + helpers de data local e log de atividade.
 * Nenhuma chamada direta a localStorage aqui — tudo passa por StorageRepository.
 */
import { StorageRepository, getDefaultState, localDateISO } from './storage.js';

let currentState = StorageRepository.loadSync();
const listeners = new Set();

export function todayISO() {
  return localDateISO(new Date());
}

export function addDaysISO(baseISO, days) {
  const [y, m, d] = (baseISO || todayISO()).split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + Number(days));
  return localDateISO(dt);
}

export function daysDiffISO(fromISO, toISO) {
  if (!fromISO || !toISO) return 0;
  const [y1, m1, d1] = fromISO.split('-').map(Number);
  const [y2, m2, d2] = toISO.split('-').map(Number);
  const dt1 = new Date(y1, m1 - 1, d1);
  const dt2 = new Date(y2, m2 - 1, d2);
  return Math.round((dt2 - dt1) / (1000 * 60 * 60 * 24));
}

export function getState() {
  return currentState;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify(meta = { save: true, render: true }) {
  if (meta.save) {
    StorageRepository.saveSync(currentState);
  }
  listeners.forEach((fn) => fn(currentState, meta));
}

export function updateState(mutator, opts = { save: true, render: true }) {
  mutator(currentState);
  notify(opts);
}

export function replaceState(newState) {
  currentState = newState;
  notify({ save: true, render: true, themeChanged: true });
}

export function resetFactoryState({ keepOnboarded = false } = {}) {
  const fresh = getDefaultState();
  fresh.profile.onboarded = keepOnboarded;
  currentState = fresh;
  notify({ save: true, render: true, themeChanged: true });
}

export function ensureDayLog(state, dateStr = todayISO()) {
  if (!state.activityLog[dateStr]) {
    state.activityLog[dateStr] = {
      minutes: 0,
      questions: 0,
      correct: 0,
      cards: 0,
      taf: 0
    };
  }
  return state.activityLog[dateStr];
}

export function logActivity({
  minutes = 0,
  questions = 0,
  correct = 0,
  cards = 0,
  taf = 0,
  subjectId = null,
  subjectName = null,
  mode = 'Estudo',
  dateStr = todayISO()
}) {
  const entry = ensureDayLog(currentState, dateStr);
  entry.minutes += Math.max(0, Math.round(minutes));
  entry.questions += Math.max(0, Math.round(questions));
  entry.correct += Math.max(0, Math.round(correct));
  entry.cards += Math.max(0, Math.round(cards));
  entry.taf += Math.max(0, Math.round(taf));

  if (minutes > 0 && subjectName) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    currentState.studySessions.unshift({
      id: 'ses_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      date: dateStr,
      time: `${hh}:${mm}`,
      subjectId: subjectId || 'geral',
      subjectName,
      minutes: Math.max(1, Math.round(minutes)),
      mode
    });
    if (currentState.studySessions.length > 60) {
      currentState.studySessions.length = 60;
    }
  }
}

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}
