/**
 * View Mentor IA — Mestre dos Concursos GCM
 * Funciona com API gratuita (Gemini / OpenAI-compatível) e também 100% offline.
 */
import {
  askAIMentor,
  buildCopyablePrompt,
  buildLocalMasterDiagnosis,
  GCM_PARETO_GUIDE,
  generateFlashcardsWithAI,
  generateQuestionsWithAI,
  isAIConfigured
} from '../ai-mentor.js';
import { icon } from '../icons.js';
import { mergeContentPack } from '../storage.js';
import { getState, updateState } from '../state.js';
import { copyToClipboard, escapeHtml, showToast } from '../ui.js';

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
      generated, // { type: 'questions'|'flashcards', items: [...], imported: false }
      ts: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    });
    if (s.ai.chatHistory.length > 24) {
      s.ai.chatHistory = s.ai.chatHistory.slice(-24);
    }
  });
}

async function handleSendPrompt(userText, container, ctx) {
  const s = getState();
  const prompt = String(userText || '').trim();
  if (!prompt || isBusy) return;

  if (!isAIConfigured(s)) {
    const ok = await copyToClipboard(prompt);
    pushMessage('user', prompt);
    pushMessage(
      'assistant',
      ok
        ? 'Modo offline ativo: o prompt já foi copiado com seu contexto real. Cole no Gemini ou ChatGPT gratuito — ou adicione uma chave gratuita em Ajustes > Mentor IA para responder direto aqui.'
        : 'Modo offline ativo. Configure uma chave gratuita em Ajustes > Mentor IA para conversar direto aqui.'
    );
    showToast(ok ? 'Prompt copiado para área de transferência.' : 'Configure uma chave API em Ajustes.', 'info');
    return;
  }

  pushMessage('user', prompt);
  isBusy = true;
  busyLabel = 'Consultando Mentor IA...';
  renderMentorView(container, getState(), ctx);

  try {
    const reply = await askAIMentor(getState(), prompt);
    pushMessage('assistant', reply);
  } catch (err) {
    pushMessage('assistant', `Não foi possível consultar a IA: ${err.message}`);
    showToast(err.message || 'Erro ao consultar IA.', 'err');
  } finally {
    isBusy = false;
    busyLabel = '';
    renderMentorView(container, getState(), ctx);
  }
}

export function renderMentorView(container, state, ctx) {
  const connected = isAIConfigured(state);
  const history = state.ai?.chatHistory || [];
  const providerLabel = state.ai?.provider === 'openai' ? 'OpenAI-compatível' : `Gemini (${state.ai?.model || 'gemini-2.5-flash'})`;

  // Processa payload vindo de Simulados ("Explicar com IA") ou Lei 13.022 ("Tirar dúvida")
  if (ctx?.params?.mentorRequest) {
    const req = ctx.params.mentorRequest;
    ctx.params.mentorRequest = null;
    const prompt = buildCopyablePrompt(state, req.kind, req);
    setTimeout(() => handleSendPrompt(prompt, container, ctx), 50);
  }

  container.innerHTML = `
    <div class="stack">
      <!-- Barra de status e acoes rapidas -->
      <section class="panel">
        <div class="panel-head">
          <div>
            <div class="row-wrap" style="gap:8px">
              <h3 class="panel-title">Mentor GCM — Mestre dos Concursos</h3>
              <span class="tag ${connected ? 'tag-ok' : ''}">
                ${connected ? `Conectado · ${escapeHtml(providerLabel)}` : 'Modo offline (sem chave API)'}
              </span>
            </div>
            <p class="panel-subtitle">
              ${connected
                ? 'Lê seu progresso real, banca, rotina e TAF para responder, explicar erros e gerar questões/cards.'
                : 'Diagnóstico técnico e prompts prontos funcionam 100% offline. Opcionalmente conecte uma chave gratuita do Gemini.'}
            </p>
          </div>
          <button type="button" class="btn btn-sm" id="btn-config-ai">
            ${icon('key', 13)} ${connected ? 'Configurar IA' : 'Conectar chave grátis'}
          </button>
        </div>

        <div class="row-between" style="flex-wrap:wrap; gap:10px; margin-bottom:12px">
          <div class="row-wrap" style="gap:8px">
            <button type="button" class="btn btn-sm btn-primary" data-mentor-act="diagnose" ${isBusy ? 'disabled' : ''}>
              ${icon('target', 13)} Diagnóstico completo
            </button>
            <button type="button" class="btn btn-sm" data-mentor-act="plan" ${isBusy ? 'disabled' : ''}>
              ${icon('calendar', 13)} Plano de hoje
            </button>
          </div>
          <div class="row-wrap" style="gap:8px">
            <select id="mentor-subj-select" class="select input-sm" style="width:170px">
              ${state.edital.map((s) => `<option value="${s.id}" ${selectedSubjId === s.id ? 'selected' : ''}>${escapeHtml(s.shortName)}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-sm" data-mentor-act="gen_q" ${isBusy ? 'disabled' : ''}>
              ${icon('file-text', 13)} ${connected ? 'Gerar 5 questões' : 'Prompt 5 questões'}
            </button>
            <button type="button" class="btn btn-sm" data-mentor-act="gen_fc" ${isBusy ? 'disabled' : ''}>
              ${icon('layers', 13)} ${connected ? 'Gerar 5 cards' : 'Prompt 5 cards'}
            </button>
          </div>
        </div>

        ${isBusy ? `<div class="text-xs text-accent num">${escapeHtml(busyLabel)}</div>` : ''}
      </section>

      <!-- Feed de conversa editorial -->
      <section class="panel">
        <div class="panel-head">
          <h3 class="panel-title">Orientação</h3>
          ${history.length > 0 ? `<button type="button" class="inline-link" id="btn-clear-chat">${icon('trash', 12)} Limpar conversa</button>` : ''}
        </div>

        <div class="chat-feed" id="mentor-chat-feed">
          ${history.length === 0 ? `
            <div class="empty-state" style="text-align:left; padding:12px 0">
              <div class="text-sm text-secondary prose-read">
                Use os botões acima para gerar um diagnóstico imediato dos seus dados, montar o plano de hoje ou criar questões/flashcards inéditos no estilo da sua banca.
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
              <div class="prose-read text-sm" style="white-space:pre-line; line-height:1.6">${escapeHtml(msg.text)}</div>
              ${msg.generated && Array.isArray(msg.generated.items) && msg.generated.items.length > 0 ? `
                <div style="margin-top:10px">
                  <button type="button" class="btn btn-sm ${msg.generated.imported ? 'btn-ok' : 'btn-primary'}"
                    data-import-msg="${msg.id}" ${msg.generated.imported ? 'disabled' : ''}>
                    ${msg.generated.imported
                      ? `${icon('check', 13)} Adicionado ao banco`
                      : `${icon('plus', 13)} Adicionar ${msg.generated.items.length} ${msg.generated.type === 'questions' ? 'questões' : 'flashcards'} ao app`}
                  </button>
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
            <span class="hide-mobile">${connected ? 'Enviar' : 'Copiar prompt'}</span>
          </button>
        </form>
      </section>

      <!-- Dossiê 80/20 GCM -->
      <section class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Dossiê 80/20 — O que mais cai em GCM</h3>
            <p class="panel-subtitle">Checklist de custo-benefício baseado nos editais mais cobrados de Guarda Municipal.</p>
          </div>
          <span class="tag">Offline</span>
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
    updateState((s) => { s.ai.chatHistory = []; });
  });

  container.querySelectorAll('[data-mentor-act]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const act = btn.dataset.mentorAct;
      const s = getState();
      const subj = s.edital.find((x) => x.id === selectedSubjId) || s.edital[1];

      if (act === 'diagnose') {
        if (!isAIConfigured(s)) {
          const text = buildLocalMasterDiagnosis(s);
          pushMessage('assistant', text);
          showToast('Diagnóstico offline gerado.');
          return;
        }
        await handleSendPrompt('Faça um diagnóstico técnico direto do meu momento atual, apontando meu maior gargalo para bater a nota de corte, o ajuste do TAF e o que priorizar nos próximos 7 dias.', container, ctx);
        return;
      }

      if (act === 'plan') {
        const prompt = buildCopyablePrompt(s, 'plan_today');
        await handleSendPrompt(prompt, container, ctx);
        return;
      }

      if (act === 'gen_q' || act === 'gen_fc') {
        const kind = act === 'gen_q' ? 'generate_questions_json' : 'generate_flashcards_json';
        if (!isAIConfigured(s)) {
          const prompt = buildCopyablePrompt(s, kind, { subjectId: subj.id, subjectName: subj.shortName, count: 5 });
          await copyToClipboard(prompt);
          pushMessage('assistant', `Prompt copiado para gerar 5 ${act === 'gen_q' ? 'questões' : 'flashcards'} de ${subj.shortName} no formato exato do app.\n\nCole em qualquer IA gratuita (Gemini ou ChatGPT), copie o JSON retornado e importe em Praticar > Banco e JSON ou Ajustes > Compartilhar.`);
          showToast('Prompt JSON copiado.', 'info');
          return;
        }

        isBusy = true;
        busyLabel = act === 'gen_q' ? `Gerando 5 questões de ${subj.shortName}...` : `Gerando 5 flashcards de ${subj.shortName}...`;
        renderMentorView(container, getState(), ctx);
        try {
          if (act === 'gen_q') {
            const items = await generateQuestionsWithAI(getState(), { subjectId: subj.id, subjectName: subj.shortName, count: 5 });
            pushMessage(
              'assistant',
              `Gerei ${items.length} questões inéditas de ${subj.shortName}. Clique abaixo para mesclar direto no seu banco offline sem duplicados.`,
              { type: 'questions', items, imported: false }
            );
          } else {
            const items = await generateFlashcardsWithAI(getState(), { subjectId: subj.id, subjectName: subj.shortName, count: 5 });
            pushMessage(
              'assistant',
              `Gerei ${items.length} flashcards de ${subj.shortName}. Clique abaixo para enviar direto à fila de revisão SRS.`,
              { type: 'flashcards', items, imported: false }
            );
          }
        } catch (err) {
          pushMessage('assistant', `Erro ao gerar conteúdo: ${err.message}`);
          showToast(err.message || 'Falha ao gerar conteúdo.', 'err');
        } finally {
          isBusy = false;
          busyLabel = '';
          renderMentorView(container, getState(), ctx);
        }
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
        const payload = msg.generated.type === 'questions'
          ? { questions: msg.generated.items }
          : { flashcards: msg.generated.items };
        summary = mergeContentPack(s, payload);
        msg.generated.imported = true;
      });
      if (summary) {
        const added = summary.addedQuestions + summary.addedCards;
        const skipped = summary.skippedQuestions + summary.skippedCards;
        showToast(`${added} adicionado(s), ${skipped} já existiam.`);
      }
    });
  });

  container.querySelector('#mentor-ask-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const inp = container.querySelector('#mentor-input');
    const txt = inp?.value.trim();
    if (!txt) return;
    inp.value = '';
    await handleSendPrompt(txt, container, ctx);
  });

  container.querySelectorAll('[data-pareto-go]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const route = btn.dataset.paretoGo;
      const subj = btn.dataset.paretoSubj;
      if (route === 'simulados' && subj) {
        ctx.startQuickQuiz({ subjectId: subj, count: 5 });
        return;
      }
      ctx.navigate(route);
    });
  });

  const feed = container.querySelector('#mentor-chat-feed');
  if (feed) feed.scrollTop = feed.scrollHeight;
}
