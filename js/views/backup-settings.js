/**
 * Ajustes — 3 sub-abas limpas:
 * 1) Meu dia a dia (agenda Seg–Dom, TAF, banca, data da prova, metas, níveis)
 * 2) Mentor IA (Gemini gratuito / OpenAI-compatível + teste de conexão)
 * 3) Compartilhar e backup (pacotes .json, link, PWA, backup completo, tema e som)
 */
import { askAIMentor, BANCA_LABELS, hasBYOKKey, STUDY_WINDOW_LABELS } from '../ai-mentor.js';
import { isSupabaseConfigured } from '../config.js';
import { WEEKDAY_NAMES, WEEKDAY_SHORT } from '../analytics.js';
import { icon } from '../icons.js';
import { applyTargetExamToConcursos, daysSinceLastBackup, mergeContentPack, StorageRepository } from '../storage.js';
import { resetFactoryState, updateState } from '../state.js';
import { deleteAccountAndData, getSyncStatus } from '../sync.js';
import {
  getAdminAIUsage,
  listAnnouncementsAdmin,
  listFlaggedContentAdmin,
  moderateSharedContent,
  publishAnnouncement,
  toggleAnnouncement
} from '../turma-service.js';
import { confirmDialog, copyToClipboard, escapeHtml, formatDateBR, showToast } from '../ui.js';

let lastMergeSummary = null;
let showApiKey = false;
let testingAI = false;
let adminCache = { loaded: false, flagged: { questions: [], flashcards: [] }, announcements: [], aiUsage: null };

function renderDiaTab(state) {
  const profile = state.profile || {};
  const cfg = state.dailyConfig || {};
  const tafSet = new Set(cfg.tafDays || [1, 3, 5]);
  const weekPlan = cfg.weekPlan || {};
  const levels = cfg.subjectLevels || { port: 'medio', direito: 'basico', rlm: 'basico', info: 'forte' };

  return `
    <div class="stack-md">
      <!-- Perfil e Concurso -->
      <form id="dia-profile-form" class="panel stack-sm">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Perfil e concurso</h3>
            <p class="panel-subtitle">Dados usados no painel, na contagem regressiva e no contexto do Mentor IA.</p>
          </div>
          <button type="button" class="inline-link" id="btn-reopen-onboarding">${icon('user', 13)} Reabrir boas-vindas</button>
        </div>

        <div class="grid grid-2" style="gap:12px">
          <div class="field">
            <label for="prof-name">Nome ou apelido</label>
            <input id="prof-name" class="input input-sm" maxlength="40" value="${escapeHtml(profile.name || '')}" placeholder="Como prefere ser chamado">
          </div>
          <div class="field">
            <label for="prof-work">Rótulo da rotina de trabalho</label>
            <input id="prof-work" class="input input-sm" maxlength="28" value="${escapeHtml(profile.workLabel || 'Trabalho')}" placeholder="Ex.: Trabalho, Turno, Comércio">
          </div>
          <div class="field">
            <label for="prof-exam">Concurso alvo</label>
            <select id="prof-exam" class="select input-sm">
              <option value="natal" ${profile.targetExam === 'natal' ? 'selected' : ''}>GCM Natal/RN</option>
              <option value="sjm" ${profile.targetExam === 'sjm' ? 'selected' : ''}>GCM São José de Mipibu/RN</option>
              <option value="ambos" ${!profile.targetExam || profile.targetExam === 'ambos' ? 'selected' : ''}>Ambos (Natal + SJM)</option>
              <option value="outro" ${profile.targetExam === 'outro' ? 'selected' : ''}>Outra GCM</option>
            </select>
          </div>
          <div class="field">
            <label for="prof-custom-exam">Nome personalizado (se "Outra GCM")</label>
            <input id="prof-custom-exam" class="input input-sm" value="${escapeHtml(cfg.customExamName || '')}" placeholder="Ex.: GCM Mossoró/RN">
          </div>
          <div class="field">
            <label for="prof-banca">Banca foco</label>
            <select id="prof-banca" class="select input-sm">
              ${Object.entries(BANCA_LABELS).map(([k, v]) => `<option value="${k}" ${cfg.banca === k ? 'selected' : ''}>${escapeHtml(v)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="prof-exam-date">Data prevista da prova (opcional)</label>
            <input id="prof-exam-date" type="date" class="input input-sm num" value="${escapeHtml(cfg.examDate || '')}">
          </div>
        </div>

        <div class="divider"></div>

        <!-- Metas diarias e janela -->
        <div class="grid grid-3" style="gap:12px">
          <div class="field">
            <label for="cfg-window">Melhor janela de estudo</label>
            <select id="cfg-window" class="select input-sm">
              ${Object.entries(STUDY_WINDOW_LABELS).map(([k, v]) => `<option value="${k}" ${cfg.studyWindow === k ? 'selected' : ''}>${escapeHtml(v)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="cfg-break">Duração das pausas</label>
            <select id="cfg-break" class="select input-sm num">
              ${[0, 5, 10, 15].map((m) => `<option value="${m}" ${Number(cfg.breakMinutes) === m ? 'selected' : ''}>${m === 0 ? 'Sem pausa fixa' : `${m} min`}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="cfg-cutscore">Nota de corte alvo (%)</label>
            <input id="cfg-cutscore" type="number" min="50" max="95" class="input input-sm num" value="${cfg.cutScorePct || 78}">
          </div>
          <div class="field">
            <label for="cfg-q-goal">Meta diária de questões</label>
            <input id="cfg-q-goal" type="number" min="5" max="150" class="input input-sm num" value="${cfg.dailyQuestionsGoal || 15}">
          </div>
          <div class="field">
            <label for="cfg-c-goal">Meta diária de flashcards</label>
            <input id="cfg-c-goal" type="number" min="5" max="100" class="input input-sm num" value="${cfg.dailyCardsGoal || 10}">
          </div>
        </div>

        <div class="field" style="margin-top:6px">
          <label>Dias fixos de treino TAF na semana</label>
          <div class="row-wrap" style="gap:6px">
            ${WEEKDAY_SHORT.map((d, idx) => `
              <button type="button" class="day-chip ${tafSet.has(idx) ? 'is-active' : ''}" data-cfg-taf="${idx}">${d}</button>
            `).join('')}
          </div>
        </div>

        <div class="divider"></div>

        <!-- Nivel atual por bloco (alimenta projeção e IA) -->
        <div class="text-xs font-semibold text-secondary">Seu nível atual por bloco (ajusta a projeção inicial)</div>
        <div class="grid grid-4" style="gap:10px">
          ${[
            { key: 'port', label: 'Português' },
            { key: 'direito', label: 'Direito / Leis' },
            { key: 'rlm', label: 'RLM / Mat.' },
            { key: 'info', label: 'Informática' }
          ].map((blk) => `
            <div class="field">
              <label for="lvl-${blk.key}">${blk.label}</label>
              <select id="lvl-${blk.key}" class="select input-sm">
                <option value="basico" ${levels[blk.key] === 'basico' ? 'selected' : ''}>Básico</option>
                <option value="medio" ${levels[blk.key] === 'medio' ? 'selected' : ''}>Médio</option>
                <option value="forte" ${levels[blk.key] === 'forte' ? 'selected' : ''}>Forte</option>
              </select>
            </div>
          `).join('')}
        </div>

        <div style="margin-top:8px">
          <button type="submit" class="btn btn-primary">Salvar configurações do dia a dia</button>
        </div>
      </form>

      <!-- Agenda por dia da semana (Seg -> Dom) -->
      <section class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Agenda automática por dia da semana</h3>
            <p class="panel-subtitle">O painel Hoje detecta automaticamente o dia atual e aplica a meta configurada abaixo.</p>
          </div>
        </div>
        <div class="row-list">
          ${[1, 2, 3, 4, 5, 6, 0].map((idx) => {
            const p = weekPlan[idx] || { mode: 'normal', minutes: 180 };
            return `
              <div class="week-plan-row">
                <span class="text-sm font-medium">${WEEKDAY_NAMES[idx]}</span>
                <div class="row" style="gap:8px">
                  <select class="select input-sm" style="width:128px" data-wp-mode="${idx}">
                    <option value="corrido" ${p.mode === 'corrido' ? 'selected' : ''}>Corrido</option>
                    <option value="normal" ${p.mode === 'normal' ? 'selected' : ''}>Normal</option>
                    <option value="folga" ${p.mode === 'folga' ? 'selected' : ''}>Folga</option>
                    <option value="descanso" ${p.mode === 'descanso' ? 'selected' : ''}>Descanso</option>
                  </select>
                  <div class="row" style="gap:4px">
                    <input type="number" min="0" max="720" step="15" class="input input-sm num" style="width:74px; text-align:right"
                      value="${p.mode === 'descanso' ? 0 : p.minutes}" ${p.mode === 'descanso' ? 'disabled' : ''} data-wp-min="${idx}">
                    <span class="text-xs text-muted">min</span>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    </div>
  `;
}

function renderIATab(state, ctx) {
  const ai = state.ai || {};
  const cloudUser = ctx.getCloudUser?.();
  const hasServerAI = Boolean(isSupabaseConfigured() && cloudUser);
  const byok = hasBYOKKey(state);
  const quota = state.cloud?.aiQuota;

  return `
    <div class="stack-md">
      <section class="panel stack-sm">
        <div class="panel-head" style="margin-bottom:0">
          <div>
            <h3 class="panel-title">Mentor IA seguro no servidor</h3>
            <p class="panel-subtitle">
              ${hasServerAI
                ? 'Conectado via Edge Function do Supabase. Nenhuma chave privada fica exposta no seu navegador.'
                : 'Entre na sua conta (em Conta e nuvem) para usar a IA segura do servidor sem configurar chave.'}
            </p>
          </div>
          <span class="tag ${hasServerAI ? 'tag-ok' : ''}">${hasServerAI ? 'Ativo' : 'Offline'}</span>
        </div>
        ${hasServerAI && quota ? `<div class="num text-xs text-secondary">Cota de hoje: ${quota.used}/${quota.limit} usadas · ${quota.remaining} restantes</div>` : ''}
        ${!hasServerAI ? `<div><button type="button" class="btn btn-sm btn-primary" id="ia-goto-auth">${icon('log-in', 13)} Entrar ou criar conta</button></div>` : ''}
      </section>

      <details class="panel details-box" ${byok ? 'open' : ''}>
        <summary class="text-sm font-medium" style="cursor:pointer">
          Avançado: usar chave própria opcional (BYOK)
        </summary>

        <form id="ai-config-form" class="stack-md" style="margin-top:14px">
          <p class="text-xs text-muted" style="margin:0">
            Salva apenas neste aparelho e removida automaticamente de backups <code>.json</code>.
          </p>
          <div class="grid grid-2" style="gap:12px">
            <div class="field">
              <label for="ai-provider">Provedor</label>
              <select id="ai-provider" class="select input-sm">
                <option value="gemini" ${ai.provider !== 'openai' ? 'selected' : ''}>Google Gemini</option>
                <option value="openai" ${ai.provider === 'openai' ? 'selected' : ''}>OpenAI / Groq / OpenRouter</option>
              </select>
            </div>
            <div class="field">
              <label for="ai-model">Modelo</label>
              <input id="ai-model" class="input input-sm num" value="${escapeHtml(ai.model || 'gemini-2.5-flash')}" placeholder="gemini-2.5-flash">
            </div>
          </div>

          <div class="field">
            <label for="ai-key">Chave API</label>
            <div class="row" style="gap:8px">
              <input id="ai-key" class="input input-sm num" style="flex:1" type="${showApiKey ? 'text' : 'password'}"
                value="${escapeHtml(ai.apiKey || '')}" placeholder="AIza... ou sk-...">
              <button type="button" class="btn btn-sm" id="btn-toggle-key">${showApiKey ? 'Ocultar' : 'Mostrar'}</button>
            </div>
          </div>

          <div class="field ${ai.provider === 'openai' ? '' : 'hidden'}" id="ai-endpoint-wrap">
            <label for="ai-endpoint">Endpoint (opcional para OpenAI-compatível)</label>
            <input id="ai-endpoint" class="input input-sm num" value="${escapeHtml(ai.customEndpoint || '')}"
              placeholder="https://api.openai.com/v1/chat/completions">
          </div>

          <div class="row-wrap" style="gap:8px">
            <button type="submit" class="btn btn-primary btn-sm">Salvar chave</button>
            <button type="button" class="btn btn-sm" id="btn-test-ai" ${testingAI ? 'disabled' : ''}>
              ${testingAI ? 'Testando...' : 'Testar conexão'}
            </button>
            ${byok ? `<button type="button" class="btn btn-sm btn-danger" id="btn-clear-ai-key">Remover chave</button>` : ''}
          </div>
        </form>
      </details>
    </div>
  `;
}

function renderContaTab(state, ctx) {
  const configured = isSupabaseConfigured();
  const user = ctx.getCloudUser?.() || null;
  const sync = getSyncStatus();
  const statusMap = {
    local: { label: 'Apenas local', cls: '' },
    synced: { label: 'Sincronizado', cls: 'tag-ok' },
    syncing: { label: 'Sincronizando...', cls: 'tag-accent' },
    pending: { label: 'Pendente (offline)', cls: 'tag-warn' },
    error: { label: 'Erro ao sincronizar', cls: 'tag-err' }
  };
  const badge = statusMap[sync.status] || statusMap.local;

  return `
    <div class="stack-md">
      <section class="panel stack-md">
        <div class="panel-head" style="margin-bottom:0">
          <div>
            <h3 class="panel-title">Conta e sincronização</h3>
            <p class="panel-subtitle">Local-first: salva instantaneamente no aparelho e envia à nuvem em segundo plano.</p>
          </div>
          <span class="tag ${badge.cls}">${escapeHtml(badge.label)}</span>
        </div>

        ${!configured ? `
          <p class="text-sm text-secondary" style="margin:0">
            Supabase ainda não configurado. Consulte <code>SETUP_SUPABASE.md</code> para ativar login, nuvem, IA no servidor e grupos privados.
          </p>
        ` : !user ? `
          <p class="text-sm text-secondary" style="margin:0">
            Você está no modo local. Crie uma conta ou entre para sincronizar entre celular e PC e participar da turma.
          </p>
          <div>
            <button type="button" class="btn btn-primary" id="btn-conta-login">${icon('log-in', 14)} Entrar ou criar conta</button>
          </div>
        ` : `
          <div class="row-list">
            <div class="row-item">
              <span class="text-sm text-secondary">E-mail</span>
              <span class="num text-sm">${escapeHtml(user.email || '-')}</span>
            </div>
            <div class="row-item">
              <span class="text-sm text-secondary">Papel</span>
              <span class="tag ${state.cloud?.role === 'admin' ? 'tag-accent' : ''}">${state.cloud?.role === 'admin' ? 'Administrador' : 'Estudante'}</span>
            </div>
          </div>
          <div class="row-wrap" style="gap:8px">
            <button type="button" class="btn btn-sm btn-primary" id="btn-sync-now">${icon('refresh-cw', 13)} Sincronizar agora</button>
            <button type="button" class="btn btn-sm" id="btn-sign-out">${icon('log-out', 13)} Sair da conta</button>
            <button type="button" class="btn btn-sm btn-danger" id="btn-delete-account">Excluir minha conta e dados</button>
          </div>
        `}
      </section>
    </div>
  `;
}

function renderAdminTab() {
  const { flagged, announcements, aiUsage, loaded } = adminCache;
  if (!loaded) {
    return `<div class="panel"><div class="text-sm text-muted">Carregando painel administrativo...</div></div>`;
  }
  return `
    <div class="stack-md">
      <section class="metric-strip">
        <div class="metric-cell">
          <div class="metric-label">IA hoje</div>
          <div class="metric-value">${aiUsage?.calls_today ?? 0}</div>
          <div class="metric-sub">consultas</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Usuários IA hoje</div>
          <div class="metric-value">${aiUsage?.users_today ?? 0}</div>
          <div class="metric-sub">únicos</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">IA últimos 7d</div>
          <div class="metric-value">${aiUsage?.calls_7d ?? 0}</div>
          <div class="metric-sub">chamadas</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Em revisão</div>
          <div class="metric-value">${(flagged.questions?.length || 0) + (flagged.flashcards?.length || 0)}</div>
          <div class="metric-sub">itens sinalizados</div>
        </div>
      </section>

      <form id="admin-ann-form" class="panel stack-sm">
        <h3 class="panel-title">Publicar aviso ou atualização de edital</h3>
        <div class="grid grid-2" style="gap:10px">
          <input id="ann-title" class="input input-sm" required placeholder="Título curto do aviso">
          <select id="ann-level" class="select input-sm">
            <option value="info">Informativo</option>
            <option value="warn">Atenção</option>
            <option value="urgent">Urgente</option>
          </select>
        </div>
        <textarea id="ann-body" class="textarea" placeholder="Detalhes opcionais..."></textarea>
        <button type="submit" class="btn btn-primary btn-sm">Publicar aviso</button>
      </form>

      <section class="panel">
        <div class="panel-head"><h3 class="panel-title">Avisos publicados</h3></div>
        <div class="row-list">
          ${announcements.length === 0 ? `<div class="empty-state" style="padding:10px">Nenhum aviso publicado.</div>` : announcements.map((a) => `
            <div class="row-item">
              <div>
                <div class="text-sm font-medium">${escapeHtml(a.title)}</div>
                <div class="text-xs text-muted">${escapeHtml(a.level)} · ${a.active ? 'Ativo' : 'Arquivado'}</div>
              </div>
              <button type="button" class="btn btn-sm" data-toggle-ann="${a.id}" data-ann-active="${a.active ? '1' : '0'}">
                ${a.active ? 'Arquivar' : 'Ativar'}
              </button>
            </div>
          `).join('')}
        </div>
      </section>

      <section class="panel">
        <div class="panel-head"><h3 class="panel-title">Moderação de conteúdos reportados</h3></div>
        <div class="row-list">
          ${flagged.questions.length === 0 && flagged.flashcards.length === 0
            ? `<div class="empty-state" style="padding:10px">Nenhum item pendente de revisão.</div>`
            : [
                ...flagged.questions.map((q) => ({ type: 'question', id: q.id, text: q.statement, subject: q.subject, reports: q.report_count, status: q.status })),
                ...flagged.flashcards.map((f) => ({ type: 'flashcard', id: f.id, text: f.front, subject: f.subject, reports: f.report_count, status: f.status }))
              ].map((it) => `
                <div class="row-item" style="flex-wrap:wrap">
                  <div style="min-width:0; flex:1">
                    <div class="text-xs text-muted num">${it.type === 'question' ? 'Questão' : 'Card'} · ${escapeHtml(it.subject)} · ${it.reports} denúncia(s) · ${escapeHtml(it.status)}</div>
                    <div class="text-xs truncate">${escapeHtml(it.text)}</div>
                  </div>
                  <div class="row" style="gap:6px">
                    <button type="button" class="btn btn-sm btn-ok" data-mod-type="${it.type}" data-mod-id="${it.id}" data-mod-st="active">Aprovar</button>
                    <button type="button" class="btn btn-sm btn-danger" data-mod-type="${it.type}" data-mod-id="${it.id}" data-mod-st="hidden">Ocultar</button>
                  </div>
                </div>
              `).join('')}
        </div>
      </section>
    </div>
  `;
}

function renderShareTab(state, ctx) {
  const days = daysSinceLastBackup(state);
  const needsBackup = days >= 7;
  const lastBackupLabel = state.meta?.lastBackupAt
    ? `${formatDateBR(state.meta.lastBackupAt)} (há ${days} dia(s))`
    : `Ainda não exportado (${days} dia(s) de uso)`;
  const shareUrl = `${window.location.origin}${window.location.pathname}`;

  return `
    <div class="stack-md">
      <section class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Pacotes de estudo compartilháveis (.json)</h3>
            <p class="panel-subtitle">Compartilhe apenas flashcards e/ou questões. A importação mescla sem apagar seu progresso.</p>
          </div>
          ${icon('package', 16, 'text-muted')}
        </div>

        <div class="grid grid-2" style="gap:20px">
          <div class="stack-sm">
            <div class="text-xs font-semibold text-secondary">Exportar pacote</div>
            <label class="check-label">
              <input type="checkbox" class="checkbox" id="pack-inc-fc" checked>
              <span>Incluir flashcards (<span class="num">${state.flashcards.length}</span>)</span>
            </label>
            <label class="check-label">
              <input type="checkbox" class="checkbox" id="pack-inc-q" checked>
              <span>Incluir questões (<span class="num">${state.questions.length}</span>)</span>
            </label>
            <label class="check-label">
              <input type="checkbox" class="checkbox" id="pack-only-custom">
              <span>Apenas itens criados por mim</span>
            </label>
            <div>
              <button type="button" class="btn btn-sm" id="btn-export-pack">
                ${icon('download', 14)} Exportar pacote (.json)
              </button>
            </div>
          </div>

          <div class="stack-sm">
            <div class="text-xs font-semibold text-secondary">Importar pacote de um amigo</div>
            <p class="text-xs text-muted" style="margin:0; line-height:1.5">
              Itens repetidos são ignorados automaticamente. Histórico, streaks e SRS permanecem intactos.
            </p>
            <div>
              <label class="btn btn-sm btn-primary" style="cursor:pointer">
                ${icon('upload', 14)} Importar pacote (.json)
                <input type="file" id="input-import-pack" accept=".json,application/json" class="hidden">
              </label>
            </div>
            ${lastMergeSummary ? `<div class="summary-box num">${escapeHtml(lastMergeSummary)}</div>` : ''}
          </div>
        </div>
      </section>

      <section class="grid grid-2" style="gap:16px">
        <div class="panel stack-sm">
          <div class="panel-head" style="margin-bottom:4px">
            <h3 class="panel-title">Compartilhar e instalar</h3>
            ${icon('smartphone', 16, 'text-muted')}
          </div>
          <p class="text-xs text-secondary" style="margin:0; line-height:1.5">
            Cada estudante que abrir o link mantém seu próprio progresso salvo localmente.
          </p>
          <div class="row-wrap">
            <button type="button" class="btn btn-sm" id="btn-copy-link">${icon('copy', 14)} Copiar link</button>
            ${typeof navigator.share === 'function' ? `<button type="button" class="btn btn-sm" id="btn-native-share">${icon('share', 14)} Compartilhar</button>` : ''}
            ${ctx.canInstallPwa() ? `<button type="button" class="btn btn-sm btn-primary" id="btn-install-pwa">${icon('download', 14)} Instalar app</button>` : ''}
          </div>
          <div class="text-xs text-muted" style="padding-top:6px; border-top:1px solid var(--border); line-height:1.55">
            <div><strong class="text-secondary">Android (Chrome):</strong> menu → Instalar app / Adicionar à tela inicial.</div>
            <div><strong class="text-secondary">iPhone (Safari):</strong> Compartilhar → Adicionar à Tela de Início.</div>
          </div>
        </div>

        <div class="panel stack-sm">
          <div class="panel-head" style="margin-bottom:4px">
            <h3 class="panel-title">Backup completo (.json)</h3>
            <span class="tag ${needsBackup ? 'tag-warn' : 'tag-ok'}">${needsBackup ? `${days}d sem backup` : 'Em dia'}</span>
          </div>
          <p class="text-xs text-secondary" style="margin:0; line-height:1.5">
            Último backup: <strong class="text-primary">${escapeHtml(lastBackupLabel)}</strong>.<br>
            A chave API da IA não é incluída no arquivo por segurança.
          </p>
          <div class="row-wrap" style="margin-top:4px">
            <button type="button" class="btn btn-sm btn-primary" id="btn-export-backup">${icon('download', 14)} Exportar backup</button>
            <label class="btn btn-sm" style="cursor:pointer">
              ${icon('upload', 14)} Restaurar backup
              <input type="file" id="input-import-backup" accept=".json,application/json" class="hidden">
            </label>
          </div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head"><h3 class="panel-title">Preferências do sistema</h3></div>
        <div class="row-list">
          <div class="row-item">
            <div>
              <div class="text-sm font-medium">Tema visual</div>
              <div class="text-xs text-muted">Escuro fosco (padrão) ou claro papel.</div>
            </div>
            <button type="button" class="btn btn-sm" id="btn-pref-theme">
              ${state.settings.theme === 'dark' ? `${icon('sun', 14)} Claro` : `${icon('moon', 14)} Escuro`}
            </button>
          </div>
          <div class="row-item">
            <div>
              <div class="text-sm font-medium">Alertas sonoros</div>
              <div class="text-xs text-muted">Avisos discretos para timers e TAF.</div>
            </div>
            <button type="button" class="btn btn-sm ${state.settings.soundEnabled ? 'btn-ok' : ''}" id="btn-pref-sound">
              ${state.settings.soundEnabled ? `${icon('volume-2', 14)} Ativado` : `${icon('volume-x', 14)} Desativado`}
            </button>
          </div>
          <div class="row-item">
            <div>
              <div class="text-sm font-medium">Imprimir / PDF</div>
              <div class="text-xs text-muted">Versão limpa da página atual.</div>
            </div>
            <button type="button" class="btn btn-sm" id="btn-print-pdf">${icon('printer', 14)} Imprimir</button>
          </div>
          <div class="row-item">
            <div>
              <div class="text-sm font-medium">Camada de dados</div>
              <div class="text-xs text-muted">Isolada em <code>js/storage.js</code> (pronta para Supabase).</div>
            </div>
            <button type="button" class="btn btn-sm btn-danger" id="btn-factory-reset">Restaurar padrão</button>
          </div>
        </div>
      </section>
    </div>
  `;
}

export function renderBackupSettingsView(container, state, ctx) {
  const isAdmin = state.cloud?.role === 'admin' && Boolean(ctx.getCloudUser?.());
  const sub = state.ui.ajustesSub || 'dia';
  const safeSub = sub === 'admin' && !isAdmin ? 'dia' : sub;

  if (safeSub === 'admin' && isAdmin && !adminCache.loaded) {
    Promise.all([listFlaggedContentAdmin(), listAnnouncementsAdmin(), getAdminAIUsage()])
      .then(([flagged, announcements, aiUsage]) => {
        adminCache = { loaded: true, flagged, announcements, aiUsage };
        renderBackupSettingsView(container, state, ctx);
      })
      .catch((err) => showToast(err?.message || 'Erro ao carregar admin.', 'err'));
  }

  container.innerHTML = `
    <div class="stack-md">
      <div class="hub-bar">
        <div class="tabs" role="tablist">
          <button type="button" class="tab-btn ${safeSub === 'dia' ? 'is-active' : ''}" data-aj-sub="dia">Meu dia a dia</button>
          <button type="button" class="tab-btn ${safeSub === 'conta' ? 'is-active' : ''}" data-aj-sub="conta">Conta e nuvem</button>
          <button type="button" class="tab-btn ${safeSub === 'ia' ? 'is-active' : ''}" data-aj-sub="ia">Mentor IA</button>
          <button type="button" class="tab-btn ${safeSub === 'share' ? 'is-active' : ''}" data-aj-sub="share">Compartilhar e backup</button>
          ${isAdmin ? `<button type="button" class="tab-btn ${safeSub === 'admin' ? 'is-active' : ''}" data-aj-sub="admin">Administração</button>` : ''}
        </div>
      </div>

      ${safeSub === 'conta'
        ? renderContaTab(state, ctx)
        : safeSub === 'ia'
          ? renderIATab(state, ctx)
          : safeSub === 'share'
            ? renderShareTab(state, ctx)
            : safeSub === 'admin' && isAdmin
              ? renderAdminTab()
              : renderDiaTab(state)}
    </div>
  `;

  container.querySelectorAll('[data-aj-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateState((s) => { s.ui.ajustesSub = btn.dataset.ajSub; });
    });
  });

  // --- Sub-aba Meu dia a dia ---
  container.querySelectorAll('[data-cfg-taf]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.cfgTaf);
      updateState((s) => {
        const set = new Set(s.dailyConfig.tafDays || []);
        if (set.has(idx)) set.delete(idx);
        else set.add(idx);
        s.dailyConfig.tafDays = [...set].sort((a, b) => a - b);
      });
    });
  });

  container.querySelector('#dia-profile-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = container.querySelector('#prof-name').value.trim();
    const workLabel = container.querySelector('#prof-work').value.trim() || 'Trabalho';
    const targetExam = container.querySelector('#prof-exam').value;
    const customExamName = container.querySelector('#prof-custom-exam').value.trim();
    const banca = container.querySelector('#prof-banca').value;
    const examDate = container.querySelector('#prof-exam-date').value;
    const studyWindow = container.querySelector('#cfg-window').value;
    const breakMinutes = Number(container.querySelector('#cfg-break').value);
    const cutScorePct = Math.max(50, Math.min(95, Number(container.querySelector('#cfg-cutscore').value || 78)));
    const dailyQuestionsGoal = Math.max(5, Number(container.querySelector('#cfg-q-goal').value || 15));
    const dailyCardsGoal = Math.max(5, Number(container.querySelector('#cfg-c-goal').value || 10));

    updateState((s) => {
      s.profile.name = name;
      s.profile.workLabel = workLabel;
      s.profile.targetExam = targetExam;
      s.dailyConfig.customExamName = customExamName;
      s.dailyConfig.banca = banca;
      s.dailyConfig.examDate = examDate;
      s.dailyConfig.studyWindow = studyWindow;
      s.dailyConfig.breakMinutes = breakMinutes;
      s.dailyConfig.cutScorePct = cutScorePct;
      s.dailyConfig.dailyQuestionsGoal = dailyQuestionsGoal;
      s.dailyConfig.dailyCardsGoal = dailyCardsGoal;
      s.dailyConfig.subjectLevels = {
        port: container.querySelector('#lvl-port').value,
        direito: container.querySelector('#lvl-direito').value,
        rlm: container.querySelector('#lvl-rlm').value,
        info: container.querySelector('#lvl-info').value
      };
      applyTargetExamToConcursos(s, targetExam, customExamName);
    });
    showToast('Configurações do dia a dia salvas.');
  });

  container.querySelectorAll('[data-wp-mode]').forEach((sel) => {
    sel.addEventListener('change', () => {
      const idx = Number(sel.dataset.wpMode);
      const mode = sel.value;
      const defaultMins = mode === 'corrido' ? 90 : mode === 'normal' ? 180 : mode === 'folga' ? 300 : 0;
      updateState((s) => {
        s.dailyConfig.weekPlan[idx] = { mode, minutes: defaultMins };
      });
    });
  });

  container.querySelectorAll('[data-wp-min]').forEach((inp) => {
    inp.addEventListener('change', () => {
      const idx = Number(inp.dataset.wpMin);
      const mins = Math.max(0, Math.min(720, Number(inp.value || 0)));
      updateState((s) => {
        if (!s.dailyConfig.weekPlan[idx]) s.dailyConfig.weekPlan[idx] = { mode: 'normal', minutes: mins };
        s.dailyConfig.weekPlan[idx].minutes = mins;
      });
    });
  });

  container.querySelector('#btn-reopen-onboarding')?.addEventListener('click', () => ctx.reopenOnboarding());

  // --- Sub-aba Mentor IA ---
  container.querySelector('#ia-goto-auth')?.addEventListener('click', () => ctx.openAuthScreen?.());

  // --- Sub-aba Conta e nuvem ---
  container.querySelector('#btn-conta-login')?.addEventListener('click', () => ctx.openAuthScreen?.());
  container.querySelector('#btn-sync-now')?.addEventListener('click', async () => {
    const ok = await ctx.syncNow?.();
    showToast(ok ? 'Dados sincronizados.' : 'Sem conexão ou pendente.', ok ? 'ok' : 'warn');
    renderBackupSettingsView(container, state, ctx);
  });
  container.querySelector('#btn-sign-out')?.addEventListener('click', () => {
    confirmDialog({
      title: 'Sair da conta?',
      message: 'Você pode manter o progresso local neste aparelho ou limpar o cache local.',
      confirmLabel: 'Sair e manter local',
      onConfirm: () => ctx.signOutAccount?.({ clearLocal: false })
    });
  });
  container.querySelector('#btn-delete-account')?.addEventListener('click', () => {
    confirmDialog({
      title: 'Excluir conta e todos os dados?',
      message: 'Esta ação apaga permanentemente seus dados na nuvem e neste dispositivo (LGPD). Não pode ser desfeita.',
      confirmLabel: 'Excluir permanentemente',
      danger: true,
      async onConfirm() {
        try {
          await deleteAccountAndData();
          await ctx.signOutAccount?.({ clearLocal: true });
          showToast('Conta e dados excluídos.', 'warn');
        } catch (err) {
          showToast(err?.message || 'Erro ao excluir conta.', 'err');
        }
      }
    });
  });

  // --- Sub-aba Administração ---
  container.querySelector('#admin-ann-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await publishAnnouncement({
        title: container.querySelector('#ann-title').value.trim(),
        body: container.querySelector('#ann-body').value.trim(),
        level: container.querySelector('#ann-level').value
      });
      adminCache.loaded = false;
      showToast('Aviso publicado.');
      renderBackupSettingsView(container, state, ctx);
    } catch (err) {
      showToast(err?.message || 'Erro ao publicar.', 'err');
    }
  });
  container.querySelectorAll('[data-toggle-ann]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await toggleAnnouncement(btn.dataset.toggleAnn, btn.dataset.annActive !== '1');
        adminCache.loaded = false;
        renderBackupSettingsView(container, state, ctx);
      } catch (err) {
        showToast(err?.message || 'Erro ao atualizar aviso.', 'err');
      }
    });
  });
  container.querySelectorAll('[data-mod-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await moderateSharedContent(btn.dataset.modType, btn.dataset.modId, btn.dataset.modSt);
        adminCache.loaded = false;
        showToast('Moderação aplicada.');
        renderBackupSettingsView(container, state, ctx);
      } catch (err) {
        showToast(err?.message || 'Erro ao moderar.', 'err');
      }
    });
  });
  container.querySelector('#ai-provider')?.addEventListener('change', (e) => {
    const prov = e.target.value;
    const epWrap = container.querySelector('#ai-endpoint-wrap');
    const modelInp = container.querySelector('#ai-model');
    if (epWrap) epWrap.classList.toggle('hidden', prov !== 'openai');
    if (modelInp) {
      modelInp.value = prov === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash';
    }
  });

  container.querySelector('#btn-toggle-key')?.addEventListener('click', () => {
    showApiKey = !showApiKey;
    renderBackupSettingsView(container, state, ctx);
  });

  container.querySelector('#ai-config-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const provider = container.querySelector('#ai-provider').value;
    const model = container.querySelector('#ai-model').value.trim();
    const apiKey = container.querySelector('#ai-key').value.trim();
    const customEndpoint = container.querySelector('#ai-endpoint')?.value.trim() || '';
    updateState((s) => {
      s.ai.provider = provider;
      s.ai.model = model || (provider === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash');
      s.ai.apiKey = apiKey;
      s.ai.customEndpoint = customEndpoint;
    });
    showToast(apiKey ? 'Chave IA salva localmente.' : 'Modo offline ativo.');
  });

  container.querySelector('#btn-test-ai')?.addEventListener('click', async () => {
    const provider = container.querySelector('#ai-provider').value;
    const model = container.querySelector('#ai-model').value.trim();
    const apiKey = container.querySelector('#ai-key').value.trim();
    const customEndpoint = container.querySelector('#ai-endpoint')?.value.trim() || '';
    if (!apiKey) return showToast('Cole uma chave API antes de testar.', 'warn');

    testingAI = true;
    renderBackupSettingsView(container, state, ctx);
    try {
      const tempState = { ...state, ai: { provider, model, apiKey, customEndpoint, chatHistory: [] } };
      await askAIMentor(tempState, 'Responda apenas: OK.', { includeHistory: false });
      updateState((s) => {
        s.ai.provider = provider;
        s.ai.model = model;
        s.ai.apiKey = apiKey;
        s.ai.customEndpoint = customEndpoint;
      }, { save: true, render: false });
      showToast('Conexão com Mentor IA confirmada.');
    } catch (err) {
      showToast(err.message || 'Falha ao conectar.', 'err');
    } finally {
      testingAI = false;
      renderBackupSettingsView(container, state, ctx);
    }
  });

  container.querySelector('#btn-clear-ai-key')?.addEventListener('click', () => {
    updateState((s) => { s.ai.apiKey = ''; });
    showToast('Chave removida. Modo offline ativado.', 'info');
  });

  // --- Sub-aba Compartilhar e Backup ---
  container.querySelector('#btn-export-pack')?.addEventListener('click', async () => {
    const includeFlashcards = container.querySelector('#pack-inc-fc').checked;
    const includeQuestions = container.querySelector('#pack-inc-q').checked;
    const onlyCustom = container.querySelector('#pack-only-custom').checked;
    if (!includeFlashcards && !includeQuestions) return showToast('Selecione flashcards e/ou questões.', 'warn');
    const pack = await StorageRepository.exportContentPack(state, { includeFlashcards, includeQuestions, onlyCustom });
    if (pack.flashcards.length === 0 && pack.questions.length === 0) return showToast('Nenhum item encontrado.', 'info');
    showToast(`Pacote exportado: ${pack.questions.length} questões, ${pack.flashcards.length} flashcards.`);
  });

  container.querySelector('#input-import-pack')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        let summary = null;
        updateState((s) => { summary = mergeContentPack(s, String(ev.target.result || '')); });
        const parts = [];
        if (summary.addedQuestions || summary.skippedQuestions) parts.push(`${summary.addedQuestions} questões adicionadas, ${summary.skippedQuestions} já existiam`);
        if (summary.addedCards || summary.skippedCards) parts.push(`${summary.addedCards} flashcards adicionados, ${summary.skippedCards} já existiam`);
        if (summary.invalidCount > 0) parts.push(`${summary.invalidCount} ignorados`);
        lastMergeSummary = parts.length ? parts.join(' · ') : 'Nenhum item novo.';
        renderBackupSettingsView(container, state, ctx);
        showToast('Pacote mesclado.');
      } catch (err) {
        showToast(err.message || 'Erro ao importar pacote.', 'err');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  container.querySelector('#btn-copy-link')?.addEventListener('click', async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}`;
    const ok = await copyToClipboard(shareUrl);
    showToast(ok ? 'Link copiado.' : 'Não foi possível copiar.', ok ? 'ok' : 'warn');
  });

  container.querySelector('#btn-native-share')?.addEventListener('click', async () => {
    try {
      await navigator.share({
        title: 'Q.G. GCM 2027',
        text: 'Painel de estudos offline-first para concursos de Guarda Civil Municipal.',
        url: `${window.location.origin}${window.location.pathname}`
      });
    } catch (e) {}
  });

  container.querySelector('#btn-install-pwa')?.addEventListener('click', () => ctx.triggerInstallPwa());
  container.querySelector('#btn-export-backup')?.addEventListener('click', () => ctx.exportBackup());
  container.querySelector('#input-import-backup')?.addEventListener('change', (e) => ctx.importBackup(e));
  container.querySelector('#btn-pref-theme')?.addEventListener('click', () => ctx.toggleTheme());
  container.querySelector('#btn-pref-sound')?.addEventListener('click', () => {
    updateState((s) => { s.settings.soundEnabled = !s.settings.soundEnabled; });
    showToast('Preferência de som atualizada.');
  });
  container.querySelector('#btn-print-pdf')?.addEventListener('click', () => window.print());

  container.querySelector('#btn-factory-reset')?.addEventListener('click', () => {
    confirmDialog({
      title: 'Restaurar padrão de fábrica?',
      message: 'Todo o progresso local será apagado e substituído pelos dados iniciais.',
      confirmLabel: 'Apagar e restaurar',
      danger: true,
      onConfirm() {
        lastMergeSummary = null;
        resetFactoryState({ keepOnboarded: false });
        showToast('Aplicativo restaurado.', 'warn');
      }
    });
  });
}
