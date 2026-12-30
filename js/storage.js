/**
 * Camada de Persistência Isolada e Híbrida (Local-First + Cloud Merge).
 * Único módulo autorizado a acessar localStorage.
 */
import { cloneDefaultEdital } from '../data/edital-data.js';
import { cloneSeedFlashcards } from '../data/flashcards-seed.js';
import { cloneSeedQuestions } from '../data/questions-seed.js';
import { cloneRoadmapDefaults } from '../data/roadmap-data.js';

export const STORAGE_KEY = 'qg_gcm_2027_v2';
const LEGACY_V1_KEY = 'qg_gcm_2027_state_v1';
const AUTH_MODE_KEY = 'qg_gcm_2027_auth_mode';
const PENDING_SYNC_KEY = 'qg_gcm_2027_pending_sync';
const INVITE_CODE_KEY = 'qg_gcm_2027_invite_code';

export function localDateISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeKey(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function getDefaultDailyConfig() {
  return {
    examDate: '',
    customExamName: '',
    banca: 'geral',
    studyWindow: 'quebrado',
    breakMinutes: 10,
    dailyQuestionsGoal: 15,
    dailyCardsGoal: 10,
    tafDays: [1, 3, 5],
    weekPlan: {
      0: { mode: 'folga', minutes: 180 },
      1: { mode: 'normal', minutes: 180 },
      2: { mode: 'normal', minutes: 180 },
      3: { mode: 'normal', minutes: 180 },
      4: { mode: 'normal', minutes: 180 },
      5: { mode: 'corrido', minutes: 90 },
      6: { mode: 'corrido', minutes: 90 }
    },
    subjectLevels: {
      port: 'medio',
      direito: 'basico',
      rlm: 'basico',
      info: 'forte'
    },
    cutScorePct: 78
  };
}

export function getDefaultAI() {
  return {
    provider: 'gemini',
    apiKey: '',
    model: 'gemini-2.5-flash',
    customEndpoint: '',
    chatHistory: []
  };
}

export function getDefaultCloud() {
  return {
    role: 'user',
    activeGroupId: null,
    activeConversationId: null,
    aiQuota: null // { used, limit, remaining }
  };
}

export function getDefaultState() {
  const roadmap = cloneRoadmapDefaults();
  const today = localDateISO();
  return {
    version: 3,
    meta: {
      createdAt: new Date().toISOString(),
      lastBackupAt: null,
      lastUpdatedAt: new Date().toISOString()
    },
    profile: {
      onboarded: false,
      name: '',
      targetExam: 'ambos',
      workLabel: 'Trabalho',
      customDailyGoal: null
    },
    dailyConfig: getDefaultDailyConfig(),
    ai: getDefaultAI(),
    cloud: getDefaultCloud(),
    settings: {
      theme: 'dark',
      soundEnabled: true,
      activeTab: 'dashboard',
      activeProfile: 'normal'
    },
    activityLog: {},
    studySessions: [],
    edital: cloneDefaultEdital(),
    schedules: roadmap.schedules,
    flashcards: cloneSeedFlashcards(),
    questions: cloneSeedQuestions(),
    simulados: [],
    taf: {
      targets: { corrida: 2400, barra: 6, abdominal: 38, flexao: 28 },
      logs: []
    },
    lei13022: {
      readIds: [],
      highlightedIds: []
    },
    posse: {
      timeline: roadmap.timeline,
      documents: roadmap.documents,
      concursos: roadmap.concursos,
      finance: {
        goal: 1500,
        saved: 0,
        entries: []
      }
    },
    ui: {
      editalFilter: 'all',
      editalSearch: '',
      fcFilter: 'due',
      fcSubject: 'all',
      leiFilter: 'all',
      leiSearch: '',
      simSubTab: 'run',
      tafChartEx: 'corrida',
      selectedStageId: 'st1',
      estudarSub: 'edital',
      praticarSub: 'simulados',
      aprovacaoSub: 'taf',
      ajustesSub: 'dia',
      todayProfileOverride: null,
      todayProfileOverrideDate: null,
      todayDate: today
    }
  };
}

export function applyTargetExamToConcursos(state, targetExam, customExamName = '') {
  if (!state.posse?.concursos) return;
  if (targetExam === 'outro' && customExamName) {
    state.posse.concursos.forEach((c) => {
      if (c.role === 'Foco principal') c.role = 'Secundário';
    });
    const existing = state.posse.concursos.find((c) => normalizeKey(c.name) === normalizeKey(customExamName));
    if (existing) {
      existing.role = 'Foco principal';
    } else {
      state.posse.concursos.unshift({
        id: 'c_custom_' + Date.now(),
        name: customExamName,
        role: 'Foco principal',
        status: 'Em preparação',
        vagas: '-',
        obs: 'Concurso alvo definido pelo estudante.'
      });
    }
    return;
  }

  state.posse.concursos.forEach((c) => {
    const isNatal = /natal/i.test(c.name || '');
    const isSjm = /mipibu|sjm/i.test(c.name || '');
    if (targetExam === 'natal') {
      if (isNatal) c.role = 'Foco principal';
      if (isSjm) c.role = 'Secundário';
    } else if (targetExam === 'sjm') {
      if (isSjm) c.role = 'Foco principal';
      if (isNatal) c.role = 'Secundário';
    } else {
      if (isNatal) c.role = 'Foco principal';
      if (isSjm) c.role = 'Concurso-treino';
    }
  });
}

function migrateFromV1(defaults) {
  try {
    const raw = localStorage.getItem(LEGACY_V1_KEY);
    if (!raw) return null;
    const old = JSON.parse(raw);
    const merged = JSON.parse(JSON.stringify(defaults));
    merged.profile.onboarded = true;

    if (old.theme === 'light' || old.theme === 'dark') merged.settings.theme = old.theme;
    if (Array.isArray(old.concursos) && old.concursos.length) {
      merged.posse.concursos = old.concursos.map((c) => ({
        id: c.id || 'c_' + Date.now(),
        name: c.name || 'GCM',
        role: c.name?.includes('Natal') ? 'Foco principal' : 'Concurso-treino',
        status: c.status || 'No radar',
        vagas: c.vagas || '-',
        obs: c.obs || ''
      }));
    }
    if (old.taf?.targets) merged.taf.targets = { ...merged.taf.targets, ...old.taf.targets };
    if (Array.isArray(old.taf?.logs)) merged.taf.logs = old.taf.logs;
    if (Array.isArray(old.simulados)) {
      merged.simulados = old.simulados.map((s) => ({
        ...s,
        source: 'external',
        title: s.name || s.title || 'Simulado',
        pct: Number(s.pct || 0)
      }));
    }
    if (Array.isArray(old.edital)) {
      old.edital.forEach((oldSubj) => {
        const targetSubj = merged.edital.find((s) => s.id === oldSubj.id);
        if (!targetSubj || !Array.isArray(oldSubj.topics)) return;
        oldSubj.topics.forEach((ot) => {
          const tt = targetSubj.topics.find((x) => x.id === ot.id);
          if (!tt) return;
          tt.theory = Boolean(ot.theory);
          tt.qTotal = Number(ot.qTotal || 0);
          tt.qCorrect = Number(ot.qCorrect || 0);
        });
      });
    }
    if (Array.isArray(old.flashcards)) {
      const existingFronts = new Set(merged.flashcards.map((c) => normalizeKey(c.front)));
      old.flashcards.forEach((fc) => {
        const key = normalizeKey(fc.front);
        if (fc.front && !existingFronts.has(key)) {
          existingFronts.add(key);
          merged.flashcards.unshift({
            id: fc.id || 'fc_mig_' + Math.random().toString(36).slice(2, 8),
            subjectId: 'port',
            subject: fc.subject || 'Geral',
            front: fc.front,
            back: fc.back || '',
            ease: 2.5,
            interval: 0,
            reps: 0,
            lapses: 0,
            dueDate: null,
            createdAt: localDateISO()
          });
        }
      });
    }
    return merged;
  } catch (err) {
    console.warn('Falha ao migrar estado v1:', err);
    return null;
  }
}

export function mergeWithDefaults(parsed, { assumeOnboarded = false } = {}) {
  const d = getDefaultState();
  if (!parsed || typeof parsed !== 'object') return d;

  const profile = {
    ...d.profile,
    ...(parsed.profile || {}),
    onboarded: typeof parsed.profile?.onboarded === 'boolean' ? parsed.profile.onboarded : assumeOnboarded
  };

  const pDaily = parsed.dailyConfig || {};
  const mergedWeekPlan = { ...d.dailyConfig.weekPlan };
  if (pDaily.weekPlan && typeof pDaily.weekPlan === 'object') {
    for (let i = 0; i <= 6; i++) {
      if (pDaily.weekPlan[i]) mergedWeekPlan[i] = { ...mergedWeekPlan[i], ...pDaily.weekPlan[i] };
    }
  }
  const dailyConfig = {
    ...d.dailyConfig,
    ...pDaily,
    tafDays: Array.isArray(pDaily.tafDays) ? pDaily.tafDays : d.dailyConfig.tafDays,
    weekPlan: mergedWeekPlan,
    subjectLevels: { ...d.dailyConfig.subjectLevels, ...(pDaily.subjectLevels || {}) }
  };

  const ai = {
    ...d.ai,
    ...(parsed.ai || {}),
    chatHistory: Array.isArray(parsed.ai?.chatHistory) ? parsed.ai.chatHistory.slice(-24) : []
  };

  const cloud = {
    ...d.cloud,
    ...(parsed.cloud || {})
  };

  return {
    ...d,
    ...parsed,
    version: 3,
    meta: { ...d.meta, ...(parsed.meta || {}) },
    profile,
    dailyConfig,
    ai,
    cloud,
    settings: { ...d.settings, ...(parsed.settings || {}) },
    activityLog: parsed.activityLog && typeof parsed.activityLog === 'object' ? parsed.activityLog : {},
    studySessions: Array.isArray(parsed.studySessions) ? parsed.studySessions : [],
    edital: Array.isArray(parsed.edital) && parsed.edital.length ? parsed.edital : d.edital,
    schedules: { ...d.schedules, ...(parsed.schedules || {}) },
    flashcards: Array.isArray(parsed.flashcards) ? parsed.flashcards : d.flashcards,
    questions: Array.isArray(parsed.questions) && parsed.questions.length ? parsed.questions : d.questions,
    simulados: Array.isArray(parsed.simulados) ? parsed.simulados : [],
    taf: {
      targets: { ...d.taf.targets, ...(parsed.taf?.targets || {}) },
      logs: Array.isArray(parsed.taf?.logs) ? parsed.taf.logs : []
    },
    lei13022: {
      readIds: Array.isArray(parsed.lei13022?.readIds) ? parsed.lei13022.readIds : [],
      highlightedIds: Array.isArray(parsed.lei13022?.highlightedIds) ? parsed.lei13022.highlightedIds : []
    },
    posse: {
      timeline: Array.isArray(parsed.posse?.timeline) && parsed.posse.timeline.length ? parsed.posse.timeline : d.posse.timeline,
      documents: Array.isArray(parsed.posse?.documents) ? parsed.posse.documents : d.posse.documents,
      concursos: Array.isArray(parsed.posse?.concursos) ? parsed.posse.concursos : d.posse.concursos,
      finance: {
        goal: Number(parsed.posse?.finance?.goal ?? d.posse.finance.goal),
        saved: Number(parsed.posse?.finance?.saved ?? 0),
        entries: Array.isArray(parsed.posse?.finance?.entries) ? parsed.posse.finance.entries : []
      }
    },
    ui: { ...d.ui, ...(parsed.ui || {}), todayDate: localDateISO() }
  };
}

/**
 * Verifica se ha progresso real salvo localmente (para migração assistida).
 */
export function hasMeaningfulLocalProgress(state) {
  if (!state) return false;
  if (Object.keys(state.activityLog || {}).length > 0) return true;
  if ((state.studySessions || []).length > 0) return true;
  if ((state.simulados || []).length > 0) return true;
  if ((state.taf?.logs || []).length > 0) return true;
  if ((state.lei13022?.readIds || []).length > 0) return true;
  if ((state.posse?.finance?.entries || []).length > 0) return true;
  const anyTopic = (state.edital || []).some((s) => (s.topics || []).some((t) => t.theory || t.leiSeca || t.qTotal > 0 || t.notes));
  return anyTopic;
}

/**
 * Mescla nao destrutiva entre estado local e remoto (preserva progresso de ambos os lados).
 */
export function mergeStatesForCloud(localRaw, remoteRaw) {
  const local = mergeWithDefaults(localRaw, { assumeOnboarded: true });
  const remote = mergeWithDefaults(remoteRaw, { assumeOnboarded: true });
  const localTime = new Date(local.meta?.lastUpdatedAt || 0).getTime();
  const remoteTime = new Date(remote.meta?.lastUpdatedAt || 0).getTime();
  const base = JSON.parse(JSON.stringify(localTime >= remoteTime ? local : remote));
  const other = localTime >= remoteTime ? remote : local;

  // activityLog: maior valor por dia em cada metrica
  const allDates = new Set([...Object.keys(base.activityLog || {}), ...Object.keys(other.activityLog || {})]);
  allDates.forEach((d) => {
    const a = base.activityLog[d] || { minutes: 0, questions: 0, correct: 0, cards: 0, taf: 0 };
    const b = other.activityLog[d] || { minutes: 0, questions: 0, correct: 0, cards: 0, taf: 0 };
    base.activityLog[d] = {
      minutes: Math.max(a.minutes || 0, b.minutes || 0),
      questions: Math.max(a.questions || 0, b.questions || 0),
      correct: Math.max(a.correct || 0, b.correct || 0),
      cards: Math.max(a.cards || 0, b.cards || 0),
      taf: Math.max(a.taf || 0, b.taf || 0)
    };
  });

  // Edital: uniao de checkboxes + maior contador de questoes + notas preservadas
  other.edital.forEach((oSubj) => {
    const bSubj = base.edital.find((s) => s.id === oSubj.id);
    if (!bSubj) { base.edital.push(oSubj); return; }
    oSubj.topics.forEach((ot) => {
      const bt = bSubj.topics.find((t) => t.id === ot.id);
      if (!bt) { bSubj.topics.push(ot); return; }
      bt.theory = Boolean(bt.theory || ot.theory);
      bt.leiSeca = Boolean(bt.leiSeca || ot.leiSeca);
      bt.qTotal = Math.max(bt.qTotal || 0, ot.qTotal || 0);
      bt.qCorrect = Math.min(bt.qTotal, Math.max(bt.qCorrect || 0, ot.qCorrect || 0));
      if (!bt.notes && ot.notes) bt.notes = ot.notes;
      if ((ot.reviewStage || 0) > (bt.reviewStage || 0)) {
        bt.reviewStage = ot.reviewStage;
        bt.nextReviewDate = ot.nextReviewDate;
      }
    });
  });

  // Lei 13.022: uniao de lidos e grifados
  base.lei13022.readIds = [...new Set([...(base.lei13022.readIds || []), ...(other.lei13022.readIds || [])])];
  base.lei13022.highlightedIds = [...new Set([...(base.lei13022.highlightedIds || []), ...(other.lei13022.highlightedIds || [])])];

  // Helper de uniao por id
  const unionById = (arrA, arrB, keyFn = null) => {
    const seenIds = new Set(arrA.map((x) => x.id));
    const seenKeys = keyFn ? new Set(arrA.map((x) => keyFn(x))) : null;
    const out = [...arrA];
    arrB.forEach((item) => {
      if (item.id && seenIds.has(item.id)) return;
      if (seenKeys && seenKeys.has(keyFn(item))) return;
      if (item.id) seenIds.add(item.id);
      if (seenKeys) seenKeys.add(keyFn(item));
      out.push(item);
    });
    return out;
  };

  base.flashcards = unionById(base.flashcards, other.flashcards, (c) => normalizeKey(c.front));
  base.questions = unionById(base.questions, other.questions, (q) => normalizeKey(q.statement));
  base.simulados = unionById(base.simulados, other.simulados).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  base.taf.logs = unionById(base.taf.logs, other.taf.logs).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  base.studySessions = unionById(base.studySessions, other.studySessions).slice(0, 60);
  base.posse.finance.entries = unionById(base.posse.finance.entries, other.posse.finance.entries);

  // Recalcula saldo a partir dos lancamentos mesclados
  if (base.posse.finance.entries.length > 0) {
    base.posse.finance.saved = Math.max(
      0,
      base.posse.finance.entries.reduce((acc, e) => acc + (e.type === 'deposit' ? Number(e.amount || 0) : -Number(e.amount || 0)), 0)
    );
  }

  // Preserva apiKey local caso usuario use BYOK
  if (!base.ai.apiKey && local.ai.apiKey) base.ai.apiKey = local.ai.apiKey;
  base.profile.onboarded = true;
  base.meta.lastUpdatedAt = new Date().toISOString();
  return base;
}

const LocalStorageAdapter = {
  loadSync() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return mergeWithDefaults(JSON.parse(raw), { assumeOnboarded: true });
    const migrated = migrateFromV1(getDefaultState());
    if (migrated) {
      this.saveSync(migrated);
      return migrated;
    }
    return getDefaultState();
  },
  saveSync(state) {
    state.meta = state.meta || {};
    state.meta.lastUpdatedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }
};

// Metadados auxiliares isolados no storage.js
export function getAuthMode() {
  try { return localStorage.getItem(AUTH_MODE_KEY) || ''; } catch { return ''; }
}
export function setAuthMode(mode) {
  try {
    if (mode) localStorage.setItem(AUTH_MODE_KEY, mode);
    else localStorage.removeItem(AUTH_MODE_KEY);
  } catch {}
}
export function getPendingSyncFlag() {
  try { return localStorage.getItem(PENDING_SYNC_KEY) === '1'; } catch { return false; }
}
export function setPendingSyncFlag(flag) {
  try {
    if (flag) localStorage.setItem(PENDING_SYNC_KEY, '1');
    else localStorage.removeItem(PENDING_SYNC_KEY);
  } catch {}
}
export function getPendingInviteCode() {
  try { return localStorage.getItem(INVITE_CODE_KEY) || ''; } catch { return ''; }
}
export function setPendingInviteCode(code) {
  try {
    if (code) localStorage.setItem(INVITE_CODE_KEY, String(code).trim().toUpperCase());
    else localStorage.removeItem(INVITE_CODE_KEY);
  } catch {}
}
export function clearAllLocalData() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(PENDING_SYNC_KEY);
  } catch {}
}

export function downloadJsonFile(dataObj, filename) {
  const payload = JSON.stringify(dataObj, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function sanitizeStateForBackup(state) {
  const clone = JSON.parse(JSON.stringify(state));
  if (clone.ai) clone.ai.apiKey = '';
  return clone;
}

export function buildContentPack(state, { includeFlashcards = true, includeQuestions = true, onlyCustom = false } = {}) {
  const seedCardIds = new Set(cloneSeedFlashcards().map((c) => c.id));
  const seedQIds = new Set(cloneSeedQuestions().map((q) => q.id));

  const flashcards = includeFlashcards
    ? (state.flashcards || [])
        .filter((c) => !onlyCustom || !seedCardIds.has(c.id))
        .map((c) => ({ id: c.id, subjectId: c.subjectId || 'port', subject: c.subject || 'Geral', front: c.front, back: c.back }))
    : [];

  const questions = includeQuestions
    ? (state.questions || [])
        .filter((q) => !onlyCustom || !seedQIds.has(q.id))
        .map((q) => ({
          id: q.id,
          subjectId: q.subjectId || 'lei13022',
          subject: q.subject || 'Geral',
          difficulty: q.difficulty || 'Média',
          lawRef: q.lawRef || '',
          statement: q.statement,
          options: q.options,
          answerIndex: q.answerIndex,
          explanation: q.explanation || ''
        }))
    : [];

  return { format: 'qg-gcm-content-pack', version: 1, exportedAt: new Date().toISOString(), author: state.profile?.name || '', flashcards, questions };
}

export function mergeContentPack(state, rawJsonText) {
  const parsed = typeof rawJsonText === 'string' ? JSON.parse(rawJsonText) : rawJsonText;
  if (!parsed || typeof parsed !== 'object') throw new Error('Arquivo JSON inválido.');

  const incomingCards = Array.isArray(parsed.flashcards) ? parsed.flashcards : [];
  const incomingQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];
  if (incomingCards.length === 0 && incomingQuestions.length === 0) {
    throw new Error('O pacote não contém flashcards nem questões.');
  }

  const cardIds = new Set(state.flashcards.map((c) => c.id));
  const cardFronts = new Set(state.flashcards.map((c) => normalizeKey(c.front)));
  let addedCards = 0;
  let skippedCards = 0;
  let invalidCount = 0;

  incomingCards.forEach((raw) => {
    const front = String(raw?.front || '').trim();
    const back = String(raw?.back || '').trim();
    if (!front || !back) { invalidCount += 1; return; }
    const norm = normalizeKey(front);
    if ((raw.id && cardIds.has(raw.id)) || cardFronts.has(norm)) { skippedCards += 1; return; }
    const newId = raw.id && !cardIds.has(raw.id) ? String(raw.id) : `fc_pack_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    cardIds.add(newId);
    cardFronts.add(norm);
    state.flashcards.unshift({
      id: newId,
      subjectId: String(raw.subjectId || 'port'),
      subject: String(raw.subject || 'Geral'),
      front,
      back,
      ease: 2.5,
      interval: 0,
      reps: 0,
      lapses: 0,
      dueDate: null,
      createdAt: localDateISO()
    });
    addedCards += 1;
  });

  const qIds = new Set(state.questions.map((q) => q.id));
  const qStatements = new Set(state.questions.map((q) => normalizeKey(q.statement)));
  let addedQuestions = 0;
  let skippedQuestions = 0;

  incomingQuestions.forEach((raw) => {
    const statement = String(raw?.statement || '').trim();
    const options = Array.isArray(raw?.options) ? raw.options.map((o) => String(o).trim()).filter(Boolean) : [];
    const answerIndex = Number(raw?.answerIndex);
    if (!statement || options.length < 2 || Number.isNaN(answerIndex) || answerIndex < 0 || answerIndex >= options.length) {
      invalidCount += 1;
      return;
    }
    const norm = normalizeKey(statement);
    if ((raw.id && qIds.has(raw.id)) || qStatements.has(norm)) { skippedQuestions += 1; return; }
    const newId = raw.id && !qIds.has(raw.id) ? String(raw.id) : `q_pack_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    qIds.add(newId);
    qStatements.add(norm);
    state.questions.unshift({
      id: newId,
      subjectId: String(raw.subjectId || 'lei13022'),
      subject: String(raw.subject || 'Geral'),
      difficulty: String(raw.difficulty || 'Média'),
      lawRef: String(raw.lawRef || ''),
      statement,
      options,
      answerIndex,
      explanation: String(raw.explanation || 'Sem comentário informado.')
    });
    addedQuestions += 1;
  });

  return { addedCards, skippedCards, addedQuestions, skippedQuestions, invalidCount };
}

export const StorageRepository = {
  adapter: LocalStorageAdapter,
  loadSync() {
    try { return this.adapter.loadSync(); } catch (e) { console.error('Erro ao carregar dados:', e); return getDefaultState(); }
  },
  saveSync(state) {
    try { this.adapter.saveSync(state); return true; } catch (e) { console.error('Erro ao salvar dados:', e); return false; }
  },
  async load() { return this.loadSync(); },
  async save(state) { return this.saveSync(state); },
  async exportFullBackup(state) { downloadJsonFile(sanitizeStateForBackup(state), `qg-gcm-2027-backup-${localDateISO()}.json`); },
  async importFullBackup(jsonText) { return parseBackupText(jsonText); },
  async exportContentPack(state, opts) {
    const pack = buildContentPack(state, opts);
    downloadJsonFile(pack, `qg-gcm-2027-pacote-${localDateISO()}.json`);
    return pack;
  },
  async importContentPack(state, jsonText) { return mergeContentPack(state, jsonText); }
};

export function daysSinceLastBackup(state) {
  const ref = state.meta?.lastBackupAt || state.meta?.createdAt;
  if (!ref) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(ref).getTime()) / (1000 * 60 * 60 * 24)));
}

export function downloadBackupFile(state) {
  downloadJsonFile(sanitizeStateForBackup(state), `qg-gcm-2027-backup-${localDateISO()}.json`);
}

export function parseBackupText(jsonText, existingApiKey = '') {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object') throw new Error('Estrutura de arquivo inválida.');
  if (!Array.isArray(parsed.edital) && !parsed.taf && !Array.isArray(parsed.flashcards)) {
    throw new Error('Este JSON não corresponde a um backup completo do Q.G. GCM 2027.');
  }
  const merged = mergeWithDefaults(parsed, { assumeOnboarded: true });
  if (!merged.ai.apiKey && existingApiKey) merged.ai.apiKey = existingApiKey;
  return merged;
}
