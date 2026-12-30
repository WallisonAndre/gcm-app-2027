/**
 * View Mentor IA v3.0 — Proxy seguro no servidor (sem pedir chave ao aluno logado),
 * cota diária, Markdown seguro contra XSS, publicação na turma e modo offline.
 */
import {
  buildCopyablePrompt,
  buildLocalMasterDiagnosis,
  GCM_PARETO_GUIDE,
  getAIModeInfo,
  runAIMentorAction
} from '../ai-mentor.js';
import { icon } from '../icons.js';
import { mergeContentPack } from '../storage.js';
import { getState, updateState } from '../state.js';
import { saveAIConversation } from '../sync.js';
import { publishSharedFlashcard, publishSharedQuestion } from '../turma-service.js';
import { copyToClipboard, escapeHtml, renderSafeMarkdown, showToast } from '../ui.js';

let isBusy = false;
let busyLabel = '';
let selectedSubjId = 'lei13022';

function pushMessage(role, text, generated = null) {
  updateState((s) => {
    if (!s.ai.chatHistory) s.ai.chatHistory = [];
    s.ai.chatHistory.push({
      id: 'msg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      role,
      text,
      generated,
      ts: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    });
    if (s.ai.chatHistory.length > 24) s.ai.chatHistory = s.ai.chatHistory.slice(-24);
  });
}

async function handleAction(opts, userDisplayText, container, ctx) {
  const s = getState();
  const modeInfo = getAIModeInfo(s, ctx.getCloudUser?.());
  if (isBusy) return;

  if (modeInfo.mode === 'offline') {
    const prompt = opts.copyPrompt || opts.prompt || '';
    const ok = await copyToClipboard(prompt);
    if (userDisplayText) pushMessage('user', userDisplayText);
    pushMessage(
      'assistant',
      ok
        ? 'Modo offline ativo: o prompt já foi copiado com seu contexto real. Cole no Gemini/ChatGPT gratuito — ou entre em uma conta para usar a IA segura do servidor.'
        : 'Modo offline ativo. Entre em sua conta ou configure uma chave própria em **Ajustes → Mentor IA**.'
    );
    showToast(ok ? 'Prompt copiado.' : 'Modo offline ativo.', 'info');
    return;
  }

  if (userDisplayText) pushMessage('user', userDisplayText);
  isBusy = true;
  busyLabel = opts.busyLabel || 'Consultando Mentor IA...';
  renderMentorView(container, getState(), ctx);

  try {
    const res = await runAIMentorAction(getState(), opts);
    if (res.usage) {
      updateState((st) => { st.cloud.aiQuota = res.usage; }, { save: true, render: false });
    }
    const generated = res.items && res.items.length > 0
      ? {
          type: opts.action === 'generate_questions' ? 'questions' : 'flashcards',
          items: res.items,
          imported: false,
          published: false
        }
      : null;
    pushMessage('assistant', res.reply, generated);

    if (res.source === 'cloud') {
      saveAIConversation(getState()).then((cid) => {
        if (cid) updateState((st) => { st.cloud.activeConversationId = cid; }, { save: true, render: false });
      }).catch(() => {});
    }
  } catch (err) {
    if (err?.usage) {
      updateState((st) => { st.cloud.aiQuota = err.usage; }, { save: true, render: false });
    }
    pushMessage('assistant', `Não foi possível concluir: ${err.message}`);
    showToast(err.message || 'Erro ao consultar IA.', 'err');
  } finally {
    isBusy = false;
    busyLabel = '';
    renderMentorView(container, getState(), ctx);
  }
}

export function renderMentorView(container, state, ctx) {
  const cloudUser = ctx.getCloudUser?.() || null;
  const modeInfo = getAIModeInfo(state, cloudUser);
  const history = state.ai?.chatHistory || [];
  const activeGroupId = state.cloud?.activeGroupId || null;

  if (ctx?.params?.mentorRequest) {
    const req = ctx.params.mentorRequest;
    ctx.params.mentorRequest = null;
    const isQ = req.kind === 'explain_question';
    const prompt = buildCopyablePrompt(state, req.kind, req);
    setTimeout(() => handleAction({
      action: isQ ? 'explain_error' : 'explain_law',
      question: req.question,
      article: req.article,
      copyPrompt: prompt,
      busyLabel: isQ ? 'Analisando questão...' : 'Explicando artigo...'
    }, isQ ? `Explicar questão: ${req.question.subject}` : `Explicar ${req.article.number}`, container, ctx), 50);
  }

  const quotaText = modeInfo.mode === 'cloud' && modeInfo.quota
    ? `${modeInfo.quota.remaining}/${modeInfo.quota.limit} consultas restantes hoje`
    : '';

  container.innerHTML = `
    <div class="stack">
      <section class="panel">
        <div class="panel-head">
          <div>
            <div class="row-wrap" style="gap:8px">
              <h3 class="panel-title">Mentor GCM — Mestre dos Concursos</h3>
              <span class="tag ${modeInfo.mode === 'offline' ? '' : 'tag-ok'}">${escapeHtml(modeInfo.label)}</span>
              ${quotaText ? `<span class="num text-xs text-muted">${escapeHtml(quotaText)}</span>` : ''}
            </div>
            <p class="panel-subtitle">
              ${modeInfo.mode === 'cloud'
                ? 'IA segura no servidor com seu progresso real. Publique bons lotes direto na turma para economizar cota.'
                : modeInfo.mode === 'byok'
                  ? 'Usando sua chave própria salva localmente neste aparelho.'
                  : 'Diagnóstico local e prompts prontos funcionam offline sem conta.'}
            </p>
          </div>
          <button type="button" class="btn btn-sm" id="btn-config-ai">
            ${icon('sliders', 13)} Ajustes IA
          </button>
        </div>

        <div class="row-between" style="flex-wrap:wrap; gap:10px">
          <div class="row-wrap" style="gap:8px">
            <button type="button" class="btn btn-sm btn-primary" data-mentor-act="diagnose" ${isBusy ? 'disabled' : ''}>
              ${icon('target', 13)} Diagnóstico
            </button>
            <button type="button" class="btn btn-sm" data-mentor-act="plan" ${isBusy ? 'disabled' : ''}>
              ${icon('calendar', 13)} Plano de hoje
            </button>
          </div>
          <div class="row-wrap" style="gap:8px">
            <select id="mentor-subj-select" class="select input-sm" style="width:160px">
              ${state.edital.map((s) => `<option value="${s.id}" ${selectedSubjId === s.id ? 'selected' : ''}>${escapeHtml(s.shortName)}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-sm" data-mentor-act="gen_q" ${isBusy ? 'disabled' : ''}>
              ${icon('file-text', 13)} ${modeInfo.mode === 'offline' ? 'Prompt 5q' : 'Gerar 5 questões'}
            </button>
            <button type="button" class="btn btn-sm" data-mentor-act="gen_fc" ${isBusy ? 'disabled' : ''}>
              ${icon('layers', 13)} ${modeInfo.mode === 'offline' ? 'Prompt 5 cards' : 'Gerar 5 cards'}
            </button>
          </div>
        </div>

        ${isBusy ? `<div class="text-xs text-accent num" style="margin-top:10px">${escapeHtml(busyLabel)}</div>` : ''}
      </section>

      <section class="panel">
        <div class="panel-head">
          <h3 class="panel-title">Conversa</h3>
          ${history.length > 0 ? `<button type="button" class="inline-link" id="btn-clear-chat">${icon('plus', 12)} Nova conversa</button>` : ''}
        </div>

        <div class="chat-feed" id="mentor-chat-feed">
          ${history.length === 0 ? `
            <div class="empty-state" style="text-align:left; padding:10px 0">
              <div class="text-sm text-secondary prose-read">
                Use as ações acima para gerar diagnóstico técnico, plano de hoje, questões inéditas ou flashcards prontos para revisão espaçada.
              </div>
            </div>
          ` : history.map((msg) => `
            <article class="chat-msg ${msg.role === 'user' ? 'is-user' : 'is-ai'}">
              <div class="row-between" style="margin-bottom:4px">
                <span class="text-xs font-semibold ${msg.role === 'user' ? 'text-secondary' : 'text-accent'}">
                  ${msg.role === 'user' ? 'Você' : 'Mestre GCM'}
                </span>
                <span class="num text-xs text-muted">${escapeHtml(msg.ts || '')}</span>
              </div>
              <div class="prose-read text-sm">${msg.role === 'assistant' ? renderSafeMarkdown(msg.text) : escapeHtml(msg.text)}</div>
              ${msg.generated && Array.isArray(msg.generated.items) && msg.generated.items.length > 0 ? `
                <div class="row-wrap" style="margin-top:10px; gap:8px">
                  <button type="button" class="btn btn-sm ${msg.generated.imported ? 'btn-ok' : 'btn-primary'}"
                    data-import-msg="${msg.id}" ${msg.generated.imported ? 'disabled' : ''}>
                    ${msg.generated.imported
                      ? `${icon('check', 13)} Adicionado ao app`
                      : `${icon('plus', 13)} Adicionar ${msg.generated.items.length} ao app`}
                  </button>
                  ${cloudUser && activeGroupId ? `
                    <button type="button" class="btn btn-sm ${msg.generated.published ? 'btn-ok' : ''}"
                      data-publish-msg="${msg.id}" ${msg.generated.published ? 'disabled' : ''}>
                      ${msg.generated.published
                        ? `${icon('check', 13)} Publicado na turma`
                        : `${icon('users', 13)} Publicar na turma`}
                    </button>
                  ` : ''}
                </div>
              ` : ''}
            </article>
          `).join('')}
        </div>

        <form id="mentor-ask-form" class="row" style="margin-top:14px; padding-top:14px; border-top:1px solid var(--border); gap:8px; align-items:flex-end">
          <textarea id="mentor-input" class="textarea" style="min-height:46px; max-height:140px; flex:1"
            placeholder="Pergunte sobre lei seca, pegadinha de banca, revisão ou treino TAF..." ${isBusy ? 'disabled' : ''}></textarea>
          <button type="submit" class="btn btn-primary btn-lg shrink-0" ${isBusy ? 'disabled' : ''}>
            ${icon('send', 15)}
            <span class="hide-mobile">${modeInfo.mode === 'offline' ? 'Copiar prompt' : 'Enviar'}</span>
          </button>
        </form>
      </section>

      <section class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Dossiê 80/20 — O que mais cai em GCM</h3>
            <p class="panel-subtitle">Referência offline dos pontos mais cobrados em provas.</p>
          </div>
        </div>
        <div class="row-list">
          ${GCM_PARETO_GUIDE.map((item) => `
            <div class="row-item" style="align-items:flex-start">
              <div style="min-width:0; flex:1">
                <div class="text-sm font-medium">${escapeHtml(item.title)}</div>
                <p class="text-xs text-secondary prose-read" style="margin:3px 0 0; line-height:1.5">${escapeHtml(item.focus)}</p>
              </div>
              <button type="button" class="btn btn-sm shrink-0" data-pareto-go="${item.route}" data-pareto-subj="${item.subjectId || ''}">
                ${escapeHtml(item.actionLabel)}
              </button>
            </div>
          `).join('')}
        </div>
      </section>
    </div>
  `;

  container.querySelector('#btn-config-ai')?.addEventListener('click', () => {
    updateState((s) => { s.ui.ajustesSub = 'ia'; }, { save: false, render: false });
    ctx.navigate('backup');
  });

  container.querySelector('#mentor-subj-select')?.addEventListener('change', (e) => {
    selectedSubjId = e.target.value;
  });

  container.querySelector('#btn-clear-chat')?.addEventListener('click', () => {
    updateState((s) => {
      s.ai.chatHistory = [];
      s.cloud.activeConversationId = null;
    });
  });

  container.querySelectorAll('[data-mentor-act]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const act = btn.dataset.mentorAct;
      const s = getState();
      const subj = s.edital.find((x) => x.id === selectedSubjId) || s.edital[1];

      if (act === 'diagnose') {
        if (modeInfo.mode === 'offline') {
          pushMessage('assistant', buildLocalMasterDiagnosis(s));
          showToast('Diagnóstico offline gerado.');
          return;
        }
        await handleAction({
          action: 'chat',
          prompt: 'Faça um diagnóstico técnico direto do meu momento atual: maior gargalo para bater o corte, ajuste do TAF e prioridades dos próximos 7 dias.',
          busyLabel: 'Gerando diagnóstico...'
        }, 'Diagnóstico completo', container, ctx);
        return;
      }

      if (act === 'plan') {
        const prompt = buildCopyablePrompt(s, 'plan_today');
        await handleAction({ action: 'chat', prompt, copyPrompt: prompt, busyLabel: 'Montando plano de hoje...' }, 'Plano de hoje', container, ctx);
        return;
      }

      if (act === 'gen_q') {
        const prompt = buildCopyablePrompt(s, 'generate_questions_json', { subjectId: subj.id, subjectName: subj.shortName, count: 5 });
        await handleAction({
          action: 'generate_questions',
          subjectId: subj.id,
          subjectName: subj.shortName,
          count: 5,
          copyPrompt: prompt,
          busyLabel: `Gerando 5 questões de ${subj.shortName}...`
        }, `Gerar 5 questões de ${subj.shortName}`, container, ctx);
        return;
      }

      if (act === 'gen_fc') {
        const prompt = buildCopyablePrompt(s, 'generate_flashcards_json', { subjectId: subj.id, subjectName: subj.shortName, count: 5 });
        await handleAction({
          action: 'generate_flashcards',
          subjectId: subj.id,
          subjectName: subj.shortName,
          count: 5,
          copyPrompt: prompt,
          busyLabel: `Gerando 5 flashcards de ${subj.shortName}...`
        }, `Gerar 5 flashcards de ${subj.shortName}`, container, ctx);
      }
    });
  });

  container.querySelectorAll('[data-import-msg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const msgId = btn.dataset.importMsg;
      let summary = null;
      updateState((s) => {
        const msg = s.ai.chatHistory.find((m) => m.id === msgId);
        if (!msg?.generated || msg.generated.imported) return;
        const payload = msg.generated.type === 'questions' ? { questions: msg.generated.items } : { flashcards: msg.generated.items };
        summary = mergeContentPack(s, payload);
        msg.generated.imported = true;
      });
      if (summary) showToast(`${summary.addedQuestions + summary.addedCards} adicionado(s), ${summary.skippedQuestions + summary.skippedCards} já existiam.`);
    });
  });

  container.querySelectorAll('[data-publish-msg]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const msgId = btn.dataset.publishMsg;
      const msg = getState().ai.chatHistory.find((m) => m.id === msgId);
      if (!msg?.generated || !activeGroupId) return;
      btn.disabled = true;
      try {
        if (msg.generated.type === 'questions') {
          await Promise.all(msg.generated.items.map((q) => publishSharedQuestion(activeGroupId, q)));
        } else {
          await Promise.all(msg.generated.items.map((fc) => publishSharedFlashcard(activeGroupId, fc)));
        }
        updateState((s) => {
          const target = s.ai.chatHistory.find((m) => m.id === msgId);
          if (target?.generated) target.generated.published = true;
        });
        showToast('Publicado no banco da turma.');
      } catch (err) {
        btn.disabled = false;
        showToast(err?.message || 'Erro ao publicar na turma.', 'err');
      }
    });
  });

  container.querySelector('#mentor-ask-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const inp = container.querySelector('#mentor-input');
    const txt = inp?.value.trim();
    if (!txt) return;
    inp.value = '';
    await handleAction({ action: 'chat', prompt: txt, copyPrompt: txt }, txt, container, ctx);
  });

  container.querySelectorAll('[data-pareto-go]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const route = btn.dataset.paretoGo;
      const subj = btn.dataset.paretoSubj;
      if (route === 'simulados' && subj) { ctx.startQuickQuiz({ subjectId: subj, count: 5 }); return; }
      ctx.navigate(route);
    });
  });

  const feed = container.querySelector('#mentor-chat-feed');
  if (feed) feed.scrollTop = feed.scrollHeight;
}
