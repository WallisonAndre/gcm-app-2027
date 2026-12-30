/**
 * Q.G. GCM 2027 v3.0 — Bootstrap, Roteador (6 destinos),
 * Autenticação Supabase (opcional), Sync Local-First + Nuvem e Convite de Turma.
 */
import { LEI_13022_ARTICLES } from '../data/lei13022-data.js';
import { isAIConfigured } from './ai-mentor.js';
import { APP_CONFIG, isSupabaseConfigured } from './config.js';
import { icon } from './icons.js';
import {
  clearAllLocalData,
  daysSinceLastBackup,
  downloadBackupFile,
  getAuthMode,
  hasMeaningfulLocalProgress,
  mergeStatesForCloud,
  parseBackupText,
  setAuthMode,
  setPendingInviteCode
} from './storage.js';
import { getCurrentUser, initSupabase, signOut } from './supabase-client.js';
import { getState, replaceState, resetFactoryState, subscribe, updateState } from './state.js';
import {
  attachOnlineSyncListener,
  fetchActiveAnnouncements,
  fetchMyAIQuota,
  getSyncStatus,
  markSyncLocal,
  pullRemoteBundle,
  pushStateToCloud,
  scheduleCloudSync,
  subscribeSync
} from './sync.js';
import { getDueTopics, getFlashcardStats } from './srs.js';
import { closeModal, escapeHtml, openModal, showToast } from './ui.js';

import { openCloudMigrationModal, renderAuthView } from './views/auth.js';
import { renderOnboardingView } from './views/onboarding.js';
import { renderDashboardView } from './views/dashboard.js';
import { renderAprovacaoHub, renderEstudarHub, renderPraticarHub } from './views/hubs.js';
import { renderMentorView } from './views/mentor.js';
import { setTimerTickListener } from './views/rotina-timer.js';
import { beginQuickQuiz } from './views/simulados.js';
import { renderBackupSettingsView } from './views/backup-settings.js';

const ROUTES = [
  { id: 'dashboard', label: 'Hoje', short: 'Hoje', iconName: 'home', title: 'Hoje', section: 'Estudo', desc: 'Missão e próxima ação' },
  { id: 'estudar', label: 'Estudar', short: 'Estudar', iconName: 'book-open', title: 'Estudar', section: 'Estudo', desc: 'Edital, Lei 13.022 e timer' },
  { id: 'praticar', label: 'Praticar', short: 'Praticar', iconName: 'file-text', title: 'Praticar', section: 'Estudo', desc: 'Simulados, flashcards e turma' },
  { id: 'mentor', label: 'Mentor IA', short: 'Mentor', iconName: 'sparkles', title: 'Mentor IA', section: 'Estudo', desc: 'Mestre dos concursos GCM' },
  { id: 'aprovacao', label: 'TAF e Posse', short: 'TAF', iconName: 'activity', title: 'TAF e Posse', section: 'Aprovação', desc: 'Treino físico, etapas e reserva' },
  { id: 'backup', label: 'Ajustes', short: 'Ajustes', iconName: 'sliders', title: 'Ajustes', section: 'Sistema', desc: 'Dia a dia, conta, IA e backup' }
];

const ROUTE_ALIASES = {
  edital: { hub: 'estudar', key: 'estudarSub', sub: 'edital' },
  lei: { hub: 'estudar', key: 'estudarSub', sub: 'lei' },
  rotina: { hub: 'estudar', key: 'estudarSub', sub: 'rotina' },
  simulados: { hub: 'praticar', key: 'praticarSub', sub: 'simulados' },
  flashcards: { hub: 'praticar', key: 'praticarSub', sub: 'flashcards' },
  turma: { hub: 'praticar', key: 'praticarSub', sub: 'turma' },
  taf: { hub: 'aprovacao', key: 'aprovacaoSub', sub: 'taf' },
  posse: { hub: 'aprovacao', key: 'aprovacaoSub', sub: 'posse' }
};

const VIEW_MAP = {
  dashboard: renderDashboardView,
  estudar: renderEstudarHub,
  praticar: renderPraticarHub,
  mentor: renderMentorView,
  aprovacao: renderAprovacaoHub,
  backup: renderBackupSettingsView
};

const MOBILE_PRIMARY = ['dashboard', 'estudar', 'praticar', 'mentor'];
const MOBILE_SHEET_ITEMS = ['aprovacao', 'backup'];

let deferredInstallPrompt = null;
let waitingServiceWorker = null;
let reloadingForSw = false;
let bannerDismissed = false;
let forceOnboarding = false;
let showingAuth = false;
let cloudUser = null;
let announcements = [];
let lastNavParams = {};

function normalizeRoute(routeId) {
  if (VIEW_MAP[routeId]) return { hub: routeId, key: null, sub: null };
  if (ROUTE_ALIASES[routeId]) return ROUTE_ALIASES[routeId];
  return { hub: 'dashboard', key: null, sub: null };
}

function applyTheme(theme) {
  const safe = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', safe);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', safe === 'dark' ? '#0B0D10' : '#F6F7F9');
  const btn = document.getElementById('header-theme-btn');
  if (btn) btn.innerHTML = safe === 'dark' ? icon('sun', 15) : icon('moon', 15);
}

function updateSyncIndicatorUI() {
  const el = document.getElementById('save-indicator');
  if (!el) return;
  const { status } = getSyncStatus();
  const labels = {
    local: 'Apenas local',
    synced: 'Sincronizado',
    syncing: 'Sincronizando...',
    pending: 'Pendente (offline)',
    error: 'Erro de sync'
  };
  el.textContent = labels[status] || 'Apenas local';
  el.className = `topbar-save hide-mobile sync-text-${status}`;
}

function hydrateStaticChrome() {
  const sbIcon = document.getElementById('sidebar-brand-icon');
  if (sbIcon) sbIcon.innerHTML = icon('shield', 16);
  const mbIcon = document.getElementById('mobile-brand-icon');
  if (mbIcon) mbIcon.innerHTML = icon('shield', 16);
  const ivBtn = document.getElementById('header-intervalo-btn');
  if (ivBtn) ivBtn.innerHTML = `${icon('zap', 14)}<span class="hide-mobile">Intervalo</span>`;
  const bkBtn = document.getElementById('header-backup-btn');
  if (bkBtn) bkBtn.innerHTML = icon('download', 15);
}

function toggleTheme() {
  updateState((s) => {
    s.settings.theme = s.settings.theme === 'dark' ? 'light' : 'dark';
  }, { save: true, render: true, themeChanged: true });
}

function exportBackup() {
  const state = getState();
  downloadBackupFile(state);
  updateState((s) => { s.meta.lastBackupAt = new Date().toISOString(); }, { save: true, render: true });
  showToast('Backup JSON exportado (sem chave API).');
}

function importBackup(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const currentKey = getState().ai?.apiKey || '';
      const next = parseBackupText(String(e.target.result || ''), currentKey);
      forceOnboarding = false;
      replaceState(next);
      showToast('Backup restaurado.');
    } catch (err) {
      showToast(err.message || 'Arquivo de backup inválido.', 'err');
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

function openMobileSheet() {
  document.getElementById('sheet-backdrop')?.classList.add('is-open');
  document.getElementById('mobile-sheet')?.classList.add('is-open');
}

function closeMobileSheet() {
  document.getElementById('sheet-backdrop')?.classList.remove('is-open');
  document.getElementById('mobile-sheet')?.classList.remove('is-open');
}

function navigate(routeId, params = {}) {
  const resolved = normalizeRoute(routeId);
  lastNavParams = params || {};
  showingAuth = false;
  closeMobileSheet();
  updateState((s) => {
    s.settings.activeTab = resolved.hub;
    if (resolved.key && resolved.sub) s.ui[resolved.key] = resolved.sub;
  }, { save: true, render: true });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function startQuickQuiz(opts = {}) {
  const ok = beginQuickQuiz(opts);
  if (ok) navigate('simulados');
}

function askMentorAbout(payload) {
  navigate('mentor', { mentorRequest: payload });
}

function openIntervaloModal() {
  const state = getState();
  const fcStats = getFlashcardStats(state.flashcards);
  const unreadLei = LEI_13022_ARTICLES.filter((a) => !state.lei13022.readIds.includes(a.id)).length;
  const breakMins = Number(state.dailyConfig?.breakMinutes || 10) || 10;

  openModal({
    title: `Sessão rápida (${breakMins} min)`,
    maxWidth: '460px',
    html: `
      <p class="text-sm text-secondary" style="margin:0 0 14px; line-height:1.5">
        Escolha uma tarefa curta para pausas do dia. O progresso entra automaticamente na missão diária.
      </p>
      <div class="row-list">
        <button type="button" class="row-item" style="width:100%; background:none; border-left:none; border-right:none; border-top:none; text-align:left" data-iv-quiz>
          <span class="row" style="gap:10px">
            ${icon('file-text', 16, 'text-accent')}
            <span><div class="text-sm font-medium text-primary">5 questões rápidas</div><div class="text-xs text-muted">Simulado offline com gabarito comentado</div></span>
          </span>
          <span class="num text-xs text-muted">~6 min</span>
        </button>
        <button type="button" class="row-item" style="width:100%; background:none; border-left:none; border-right:none; border-top:none; text-align:left" data-iv-cards>
          <span class="row" style="gap:10px">
            ${icon('layers', 16, 'text-accent')}
            <span><div class="text-sm font-medium text-primary">Revisão de flashcards</div><div class="text-xs text-muted num">${fcStats.due} pendente(s) para hoje</div></span>
          </span>
          <span class="num text-xs text-muted">~5 min</span>
        </button>
        <button type="button" class="row-item" style="width:100%; background:none; border-left:none; border-right:none; border-top:none; text-align:left" data-iv-lei>
          <span class="row" style="gap:10px">
            ${icon('book-open', 16, 'text-accent')}
            <span><div class="text-sm font-medium text-primary">Ler Lei 13.022/2014</div><div class="text-xs text-muted num">${unreadLei} bloco(s) não lido(s)</div></span>
          </span>
          <span class="num text-xs text-muted">~5 min</span>
        </button>
      </div>
    `,
    onMount(root) {
      root.querySelector('[data-iv-quiz]')?.addEventListener('click', () => { closeModal(); startQuickQuiz({ count: 5, subjectId: 'all' }); });
      root.querySelector('[data-iv-cards]')?.addEventListener('click', () => {
        closeModal();
        updateState((s) => { s.ui.fcFilter = 'due'; }, { save: false, render: false });
        navigate('flashcards');
      });
      root.querySelector('[data-iv-lei]')?.addEventListener('click', () => {
        closeModal();
        updateState((s) => { s.ui.leiFilter = unreadLei > 0 ? 'unread' : 'high'; }, { save: false, render: false });
        navigate('lei');
      });
    }
  });
}

function renderNavigation(state) {
  const activeResolved = normalizeRoute(state.settings.activeTab || 'dashboard');
  const active = activeResolved.hub;
  const routeObj = ROUTES.find((r) => r.id === active) || ROUTES[0];
  document.getElementById('header-title').textContent = routeObj.title;

  const examSub = document.getElementById('sidebar-exam-sub');
  if (examSub) {
    examSub.textContent = state.profile?.targetExam === 'natal'
      ? 'GCM Natal/RN'
      : state.profile?.targetExam === 'sjm'
        ? 'GCM S. J. de Mipibu/RN'
        : state.profile?.targetExam === 'outro' && state.dailyConfig?.customExamName
          ? state.dailyConfig.customExamName
          : 'Natal/RN · SJM/RN';
  }

  const dueTopicsCount = getDueTopics(state.edital).length;
  const dueCardsCount = getFlashcardStats(state.flashcards).due;
  const backupDays = daysSinceLastBackup(state);
  const aiOn = isAIConfigured(state, cloudUser);

  const sidebar = document.getElementById('desktop-nav');
  if (sidebar) {
    const sections = ['Estudo', 'Aprovação', 'Sistema'];
    sidebar.innerHTML = sections.map((sec) => {
      const items = ROUTES.filter((r) => r.section === sec);
      return `
        <div class="nav-section-label">${sec}</div>
        ${items.map((r) => {
          const count = r.id === 'estudar' && dueTopicsCount > 0 ? dueTopicsCount
            : r.id === 'praticar' && dueCardsCount > 0 ? dueCardsCount
            : r.id === 'backup' && backupDays >= 7 ? '!'
            : null;
          return `
            <button type="button" class="nav-btn ${active === r.id ? 'is-active' : ''}" data-nav="${r.id}">
              ${icon(r.iconName, 16)}
              <span class="truncate">${escapeHtml(r.label)}</span>
              ${count ? `<span class="nav-count is-warn">${count}</span>` : r.id === 'mentor' && aiOn ? `<span class="nav-count text-ok">IA</span>` : ''}
            </button>
          `;
        }).join('')}
      `;
    }).join('');
    sidebar.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.nav));
    });
  }

  const bnav = document.getElementById('mobile-bottom-nav');
  if (bnav) {
    const isSecondaryActive = MOBILE_SHEET_ITEMS.includes(active);
    bnav.innerHTML = `
      ${MOBILE_PRIMARY.map((id) => {
        const r = ROUTES.find((x) => x.id === id);
        const showDot = (id === 'estudar' && dueTopicsCount > 0) || (id === 'praticar' && dueCardsCount > 0);
        return `
          <button type="button" class="bnav-btn ${active === id ? 'is-active' : ''}" data-nav="${id}">
            ${icon(r.iconName, 19)}
            <span>${escapeHtml(r.short)}</span>
            ${showDot ? '<span class="bnav-dot"></span>' : ''}
          </button>
        `;
      }).join('')}
      <button type="button" class="bnav-btn ${isSecondaryActive ? 'is-active' : ''}" id="mobile-more-btn">
        ${icon('menu', 19)}
        <span>Mais</span>
        ${backupDays >= 7 ? '<span class="bnav-dot"></span>' : ''}
      </button>
    `;
    bnav.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.nav));
    });
    bnav.querySelector('#mobile-more-btn')?.addEventListener('click', openMobileSheet);
  }

  const sheetList = document.getElementById('sheet-list');
  if (sheetList) {
    sheetList.innerHTML = MOBILE_SHEET_ITEMS.map((id) => {
      const r = ROUTES.find((x) => x.id === id);
      const meta = id === 'backup' && backupDays >= 7 ? `Backup ${backupDays}d` : r.desc;
      return `
        <button type="button" class="sheet-row ${active === id ? 'is-active' : ''}" data-nav="${id}">
          <span class="row" style="gap:10px">${icon(r.iconName, 18)}<span>${escapeHtml(r.label)}</span></span>
          <span class="text-xs text-muted num">${escapeHtml(meta)}</span>
        </button>
      `;
    }).join('');
    sheetList.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.nav));
    });
  }

  const banner = document.getElementById('backup-banner');
  if (banner) {
    const show = !bannerDismissed && backupDays >= 7 && active !== 'backup';
    banner.classList.toggle('hidden', !show);
    const txt = document.getElementById('backup-banner-text');
    if (txt) {
      txt.textContent = state.meta?.lastBackupAt
        ? `Faz ${backupDays} dias desde seu último backup JSON.`
        : `Recomendado exportar um backup JSON (${backupDays} dias de uso).`;
    }
  }
}

async function handleCloudSignInSuccess(user, { askMigration = true } = {}) {
  cloudUser = user;
  setAuthMode('cloud');
  showingAuth = false;

  try {
    const bundle = await pullRemoteBundle(user.id);
    if (bundle?.profile?.role) {
      updateState((s) => { s.cloud.role = bundle.profile.role; }, { save: true, render: false });
    }
    const localState = getState();
    const remoteState = bundle?.remoteState || null;
    const localHasData = hasMeaningfulLocalProgress(localState);

    if (askMigration && localHasData) {
      openCloudMigrationModal({
        hasRemote: Boolean(remoteState),
        async onMerge() {
          const merged = remoteState ? mergeStatesForCloud(localState, remoteState) : { ...localState, profile: { ...localState.profile, onboarded: true } };
          if (bundle?.profile?.role) merged.cloud.role = bundle.profile.role;
          replaceState(merged);
          await pushStateToCloud(merged);
          showToast('Progresso sincronizado com a nuvem.');
        },
        onUseRemote() {
          if (!remoteState) return;
          const next = mergeStatesForCloud(getState(), remoteState);
          replaceState(remoteState ? { ...next, ...remoteState, cloud: { ...next.cloud, role: bundle?.profile?.role || 'user' }, profile: { ...(remoteState.profile || next.profile), onboarded: true } } : next);
          showToast('Dados da nuvem carregados.');
        },
        onSkipUpload() {
          markSyncLocal();
        }
      });
    } else if (remoteState) {
      const merged = mergeStatesForCloud(localState, remoteState);
      if (bundle?.profile?.role) merged.cloud.role = bundle.profile.role;
      replaceState(merged);
      await pushStateToCloud(merged);
    } else {
      await pushStateToCloud(getState());
    }

    const [anns, quota] = await Promise.all([
      fetchActiveAnnouncements(),
      fetchMyAIQuota(APP_CONFIG.AI_DAILY_LIMIT_DEFAULT)
    ]);
    announcements = anns;
    if (quota) updateState((s) => { s.cloud.aiQuota = quota; }, { save: true, render: false });
  } catch (err) {
    console.warn('Erro ao inicializar nuvem:', err?.message || err);
  }

  renderShell(getState());
}

const appCtx = {
  navigate,
  openIntervaloModal,
  startQuickQuiz,
  askMentorAbout,
  toggleTheme,
  exportBackup,
  importBackup,
  getCloudUser: () => cloudUser,
  getAnnouncements: () => announcements,
  openAuthScreen() {
    showingAuth = true;
    renderShell(getState());
  },
  async syncNow() {
    return pushStateToCloud(getState());
  },
  async signOutAccount({ clearLocal = false } = {}) {
    await signOut();
    cloudUser = null;
    announcements = [];
    setAuthMode('local');
    markSyncLocal();
    if (clearLocal) {
      clearAllLocalData();
      resetFactoryState({ keepOnboarded: false });
    } else {
      updateState((s) => { s.cloud.role = 'user'; s.cloud.aiQuota = null; });
    }
    showToast('Sessão encerrada.');
  },
  reopenOnboarding() {
    forceOnboarding = true;
    renderShell(getState());
  },
  canInstallPwa: () => Boolean(deferredInstallPrompt),
  async triggerInstallPwa() {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === 'accepted') showToast('Aplicativo instalado.');
    deferredInstallPrompt = null;
    renderCurrentView(getState());
  },
  params: {}
};

function renderCurrentView(state) {
  const viewEl = document.getElementById('app-view');
  if (!viewEl) return;
  const resolved = normalizeRoute(state.settings.activeTab || 'dashboard');
  if (resolved.key && resolved.sub) {
    state.ui[resolved.key] = resolved.sub;
    state.settings.activeTab = resolved.hub;
  }
  appCtx.params = lastNavParams;
  lastNavParams = {};
  viewEl.className = 'workspace view-enter';
  VIEW_MAP[resolved.hub](viewEl, state, appCtx);
}

function renderShell(state) {
  const obRoot = document.getElementById('onboarding-root');
  const shell = document.getElementById('app-shell');
  const bnav = document.getElementById('mobile-bottom-nav');

  if (showingAuth) {
    shell?.classList.add('hidden');
    bnav?.classList.add('hidden');
    obRoot?.classList.remove('hidden');
    renderAuthView(obRoot, {
      canCancel: Boolean(state.profile?.onboarded),
      onCancel: () => { showingAuth = false; renderShell(getState()); },
      onUseLocal: () => { setAuthMode('local'); showingAuth = false; markSyncLocal(); renderShell(getState()); },
      onAuthenticated: (user) => handleCloudSignInSuccess(user, { askMigration: true })
    });
    return;
  }

  if (forceOnboarding || !state.profile?.onboarded) {
    shell?.classList.add('hidden');
    bnav?.classList.add('hidden');
    obRoot?.classList.remove('hidden');
    if (obRoot) {
      renderOnboardingView(obRoot, state, () => {
        forceOnboarding = false;
        renderShell(getState());
      });
    }
    return;
  }

  obRoot?.classList.add('hidden');
  if (obRoot) obRoot.innerHTML = '';
  shell?.classList.remove('hidden');
  bnav?.classList.remove('hidden');
  renderNavigation(state);
  renderCurrentView(state);
  updateSyncIndicatorUI();
}

function showSwUpdateBanner(worker) {
  waitingServiceWorker = worker;
  document.getElementById('sw-update-banner')?.classList.remove('hidden');
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadingForSw) return;
    reloadingForSw = true;
    window.location.reload();
  });
  navigator.serviceWorker.register('./sw.js', { scope: './' })
    .then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) showSwUpdateBanner(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) showSwUpdateBanner(nw);
        });
      });
    })
    .catch((err) => console.warn('SW não registrado:', err));
}

async function initCloudIfAvailable() {
  if (!isSupabaseConfigured()) {
    markSyncLocal();
    return;
  }
  const sb = await initSupabase();
  if (!sb) {
    markSyncLocal();
    return;
  }
  const existingUser = await getCurrentUser();
  if (existingUser) {
    await handleCloudSignInSuccess(existingUser, { askMigration: false });
  } else if (!getAuthMode()) {
    markSyncLocal();
  }
  sb.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_IN' && session?.user && !cloudUser) {
      handleCloudSignInSuccess(session.user, { askMigration: true });
    } else if (event === 'SIGNED_OUT') {
      cloudUser = null;
      markSyncLocal();
    }
  });
}

function boot() {
  // Captura link de convite (?convite=GCM-XXXX)
  try {
    const params = new URLSearchParams(window.location.search);
    const invite = params.get('convite');
    if (invite) {
      setPendingInviteCode(invite);
      showToast(`Convite detectado: ${invite.toUpperCase()}`, 'info');
    }
  } catch {}

  hydrateStaticChrome();
  const state = getState();
  applyTheme(state.settings.theme);
  renderShell(state);

  document.getElementById('header-intervalo-btn')?.addEventListener('click', openIntervaloModal);
  document.getElementById('header-backup-btn')?.addEventListener('click', exportBackup);
  document.getElementById('header-theme-btn')?.addEventListener('click', toggleTheme);
  document.getElementById('header-live-timer')?.addEventListener('click', () => navigate('rotina'));
  document.getElementById('sheet-backdrop')?.addEventListener('click', closeMobileSheet);
  document.getElementById('close-sheet-btn')?.addEventListener('click', closeMobileSheet);
  document.getElementById('banner-export-btn')?.addEventListener('click', exportBackup);
  document.getElementById('banner-dismiss-btn')?.addEventListener('click', () => {
    bannerDismissed = true;
    document.getElementById('backup-banner')?.classList.add('hidden');
  });

  document.getElementById('sw-update-btn')?.addEventListener('click', () => {
    if (waitingServiceWorker) waitingServiceWorker.postMessage({ type: 'SKIP_WAITING' });
    else window.location.reload();
  });
  document.getElementById('sw-dismiss-btn')?.addEventListener('click', () => {
    document.getElementById('sw-update-banner')?.classList.add('hidden');
  });

  setTimerTickListener((snap) => {
    const pill = document.getElementById('header-live-timer');
    const txt = document.getElementById('header-live-timer-text');
    if (!pill || !txt) return;
    pill.classList.toggle('hidden', !snap.running);
    txt.textContent = snap.display;
  });

  subscribe((nextState, meta) => {
    if (meta.themeChanged) applyTheme(nextState.settings.theme);
    if (meta.save && cloudUser) scheduleCloudSync(nextState);
    if (meta.render) renderShell(nextState);
  });

  subscribeSync(() => updateSyncIndicatorUI());
  attachOnlineSyncListener(getState);

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (getState().settings.activeTab === 'backup' && !forceOnboarding && !showingAuth) renderCurrentView(getState());
  });

  registerServiceWorker();
  initCloudIfAvailable();
}

document.addEventListener('DOMContentLoaded', boot);
