/**
 * Camada de Persistência Isolada e Pronta para Supabase.
 * Único módulo autorizado a acessar localStorage.
 * Inclui:
 * - Migração automática de qg_gcm_2027_state_v1 (sem travar no onboarding)
 * - Configuração avançada do dia a dia (dailyConfig) e Mentor IA (ai)
 * - Backup completo (.json) sem vazar chave API
 * - Pacotes de Conteúdo Compartilháveis (.json) com mesclagem inteligente sem duplicados
 */
import { cloneDefaultEdital } from '../data/edital-data.js';
import { cloneSeedFlashcards } from '../data/flashcards-seed.js';
import { cloneSeedQuestions } from '../data/questions-seed.js';
import { cloneRoadmapDefaults } from '../data/roadmap-data.js';

export const STORAGE_KEY = 'qg_gcm_2027_v2';
const LEGACY_V1_KEY = 'qg_gcm_2027_state_v1';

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
    examDate: '', // 'YYYY-MM-DD' opcional p/ contagem regressiva
    customExamName: '',
    banca: 'geral', // 'geral' | 'idecan' | 'funcern' | 'ibfc' | 'fgv' | 'cebraspe'
    studyWindow: 'quebrado', // 'manha' | 'tarde' | 'noite' | 'quebrado'
    breakMinutes: 10, // 0 | 5 | 10 | 15
    dailyQuestionsGoal: 15,
    dailyCardsGoal: 10,
    tafDays: [1, 3, 5], // 0=Dom .. 6=Sab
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
    provider: 'gemini', // 'gemini' | 'openai'
    apiKey: '',
    model: 'gemini-2.5-flash',
    customEndpoint: '',
    chatHistory: []
  };
}

export function getDefaultState() {
  const roadmap = cloneRoadmapDefaults();
  const today = localDateISO();
  return {
    version: 2,
    meta: {
      createdAt: new Date().toISOString(),
      lastBackupAt: null,
      lastUpdatedAt: new Date().toISOString()
    },
    profile: {
      onboarded: false,
      name: '',
      targetExam: 'ambos', // 'natal' | 'sjm' | 'ambos' | 'outro'
      workLabel: 'Trabalho',
      customDailyGoal: null
    },
    dailyConfig: getDefaultDailyConfig(),
    ai: getDefaultAI(),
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

    if (old.theme === 'light' || old.theme === 'dark') {
      merged.settings.theme = old.theme;
    }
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
    onboarded: typeof parsed.profile?.onboarded === 'boolean'
      ? parsed.profile.onboarded
      : assumeOnboarded
  };

  const pDaily = parsed.dailyConfig || {};
  const mergedWeekPlan = { ...d.dailyConfig.weekPlan };
  if (pDaily.weekPlan && typeof pDaily.weekPlan === 'object') {
    for (let i = 0; i <= 6; i++) {
      if (pDaily.weekPlan[i]) {
        mergedWeekPlan[i] = { ...mergedWeekPlan[i], ...pDaily.weekPlan[i] };
      }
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

  return {
    ...d,
    ...parsed,
    meta: { ...d.meta, ...(parsed.meta || {}) },
    profile,
    dailyConfig,
    ai,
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

const LocalStorageAdapter = {
  loadSync() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return mergeWithDefaults(JSON.parse(raw), { assumeOnboarded: true });
    }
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

/**
 * Gera cópia segura do estado para backup (remove ai.apiKey para evitar vazamento acidental).
 */
export function sanitizeStateForBackup(state) {
  const clone = JSON.parse(JSON.stringify(state));
  if (clone.ai) {
    clone.ai.apiKey = '';
  }
  return clone;
}

export function buildContentPack(state, { includeFlashcards = true, includeQuestions = true, onlyCustom = false } = {}) {
  const seedCardIds = new Set(cloneSeedFlashcards().map((c) => c.id));
  const seedQIds = new Set(cloneSeedQuestions().map((q) => q.id));

  const flashcards = includeFlashcards
    ? (state.flashcards || [])
        .filter((c) => !onlyCustom || !seedCardIds.has(c.id))
        .map((c) => ({
          id: c.id,
          subjectId: c.subjectId || 'port',
          subject: c.subject || 'Geral',
          front: c.front,
          back: c.back
        }))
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

  return {
    format: 'qg-gcm-content-pack',
    version: 1,
    exportedAt: new Date().toISOString(),
    author: state.profile?.name || '',
    flashcards,
    questions
  };
}

export function mergeContentPack(state, rawJsonText) {
  const parsed = typeof rawJsonText === 'string' ? JSON.parse(rawJsonText) : rawJsonText;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Arquivo JSON inválido.');
  }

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
    if ((raw.id && cardIds.has(raw.id)) || cardFronts.has(norm)) {
      skippedCards += 1;
      return;
    }
    const newId = raw.id && !cardIds.has(raw.id)
      ? String(raw.id)
      : `fc_pack_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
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
    if ((raw.id && qIds.has(raw.id)) || qStatements.has(norm)) {
      skippedQuestions += 1;
      return;
    }
    const newId = raw.id && !qIds.has(raw.id)
      ? String(raw.id)
      : `q_pack_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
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
    try {
      return this.adapter.loadSync();
    } catch (e) {
      console.error('Erro ao carregar dados:', e);
      return getDefaultState();
    }
  },
  saveSync(state) {
    try {
      this.adapter.saveSync(state);
      return true;
    } catch (e) {
      console.error('Erro ao salvar dados:', e);
      return false;
    }
  },
  async load() { return this.loadSync(); },
  async save(state) { return this.saveSync(state); },
  async exportFullBackup(state) {
    downloadJsonFile(sanitizeStateForBackup(state), `qg-gcm-2027-backup-${localDateISO()}.json`);
  },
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
  const ms = Date.now() - new Date(ref).getTime();
  return Math.max(0, Math.floor(ms / (1000 * 60 * 60 * 24)));
}

export function downloadBackupFile(state) {
  downloadJsonFile(sanitizeStateForBackup(state), `qg-gcm-2027-backup-${localDateISO()}.json`);
}

export function parseBackupText(jsonText, existingApiKey = '') {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Estrutura de arquivo inválida.');
  }
  if (!Array.isArray(parsed.edital) && !parsed.taf && !Array.isArray(parsed.flashcards)) {
    throw new Error('Este JSON não corresponde a um backup completo do Q.G. GCM 2027.');
  }
  const merged = mergeWithDefaults(parsed, { assumeOnboarded: true });
  // Preserva chave API local caso o backup tenha vindo sanitizado
  if (!merged.ai.apiKey && existingApiKey) {
    merged.ai.apiKey = existingApiKey;
  }
  return merged;
}
