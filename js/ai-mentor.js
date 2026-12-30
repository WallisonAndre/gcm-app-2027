/**
 * Mentor IA — Mestre dos Concursos GCM (v3.0 Híbrido)
 * Ordem de prioridade:
 * 1) Edge Function segura no servidor Supabase (JWT + cota diária real no Postgres)
 * 2) Chave própria opcional (BYOK no aparelho)
 * 3) Motor 100% offline (Diagnóstico técnico + Dossiê 80/20 + prompts copiáveis)
 */
import { isSupabaseConfigured } from './config.js';
import { computeCutScoreProjection, computeMetrics, getWeakPointsDiagnostic, TAF_META } from './analytics.js';
import { getCurrentUser, invokeEdgeFunction } from './supabase-client.js';
import { formatMinutesHuman } from './ui.js';

export const BANCA_LABELS = {
  geral: 'Banca indefinida (foco padrão GCM)',
  idecan: 'IDECAN',
  funcern: 'FUNCERN',
  ibfc: 'IBFC',
  fgv: 'FGV',
  cebraspe: 'Cebraspe'
};

export const STUDY_WINDOW_LABELS = {
  manha: 'Manhã',
  tarde: 'Tarde',
  noite: 'Noite',
  quebrado: 'Intervalos ao longo do dia'
};

export const GCM_PARETO_GUIDE = [
  {
    id: 'p_lei13022',
    subjectId: 'lei13022',
    title: 'Lei 13.022/2014 (Estatuto das GMs)',
    focus: 'Arts. 2º, 3º (princípios), 4º (bens), 5º (VI, XIV, XVI, XVII), 7º (efetivo 0,4/0,3/0,2%), 10 (requisitos), 13 (corregedoria/ouvidoria), 15 (cargos em comissão) e 19 (vedação militar).',
    route: 'lei',
    actionLabel: 'Abrir leitor'
  },
  {
    id: 'p_const',
    subjectId: 'const',
    title: 'Direito Constitucional (CF/88)',
    focus: 'Art. 5º (inciso XI domicílio, XLII–XLIV inafiançáveis/imprescritíveis, remédios), Art. 37 (LIMPE) e Art. 144 (rol dos órgãos + §8º Guardas Municipais).',
    route: 'simulados',
    actionLabel: 'Treinar'
  },
  {
    id: 'p_penal',
    subjectId: 'penal',
    title: 'Direito Penal (CP)',
    focus: 'Arts. 23–25 (excludentes e legítima defesa), 312 (peculato culposo e reparação), 316 vs 317 (concussão x corrupção passiva), 319 (prevaricação) e 329–331 (resistência/desobediência/desacato).',
    route: 'simulados',
    actionLabel: 'Treinar'
  },
  {
    id: 'p_port',
    subjectId: 'port',
    title: 'Língua Portuguesa',
    focus: 'Interpretação de texto, crase (casos proibidos), concordância (haver/fazer impessoais), regência (assistir/visar/obedecer) e pontuação (não separar sujeito e verbo).',
    route: 'simulados',
    actionLabel: 'Treinar'
  },
  {
    id: 'p_rlm',
    subjectId: 'rlm',
    title: 'RLM e Matemática',
    focus: 'Negação de condicional (MANÉ: P e não Q), Leis de De Morgan, porcentagem sucessiva, regra de três simples e proporção.',
    route: 'simulados',
    actionLabel: 'Treinar'
  },
  {
    id: 'p_taf',
    subjectId: null,
    title: 'TAF (Eliminatório)',
    focus: 'Corrida 12 min (pace alvo 5:00/km para 2.400m) e execução estrita de barra fixa, abdominal e flexão desde o pré-edital.',
    route: 'taf',
    actionLabel: 'Abrir TAF'
  }
];

export function hasBYOKKey(state) {
  return Boolean(state.ai?.apiKey && String(state.ai.apiKey).trim().length >= 8);
}

export function isAIConfigured(state, cloudUser = null) {
  if (isSupabaseConfigured() && cloudUser) return true;
  return hasBYOKKey(state);
}

export function getAIModeInfo(state, cloudUser = null) {
  if (isSupabaseConfigured() && cloudUser) {
    return {
      mode: 'cloud',
      label: 'Servidor seguro (conta logada)',
      quota: state.cloud?.aiQuota || null
    };
  }
  if (hasBYOKKey(state)) {
    const lbl = state.ai?.provider === 'openai' ? 'Chave própria (OpenAI-compatível)' : `Chave própria (${state.ai?.model || 'gemini-2.5-flash'})`;
    return { mode: 'byok', label: lbl, quota: null };
  }
  return { mode: 'offline', label: 'Modo offline (sem conta/chave)', quota: null };
}

export function buildContextSummary(state) {
  const m = computeMetrics(state);
  const cut = computeCutScoreProjection(state, m);
  const weak = getWeakPointsDiagnostic(state, m);
  const cfg = state.dailyConfig || {};
  const examName = state.profile?.targetExam === 'natal'
    ? 'GCM Natal/RN'
    : state.profile?.targetExam === 'sjm'
      ? 'GCM São José de Mipibu/RN'
      : state.profile?.targetExam === 'outro' && cfg.customExamName
        ? cfg.customExamName
        : 'GCM Natal/RN (principal) e GCM São José de Mipibu/RN (treino)';

  const tafSummary = Object.keys(TAF_META).map((k) => {
    const best = m.bestTaf[k] || 0;
    const target = state.taf.targets[k] || TAF_META[k].defaultTarget;
    return `${TAF_META[k].short}: ${best}/${target}${TAF_META[k].unit} (${m.tafClasses[k].label})`;
  }).join('; ');

  return { m, cut, weak, cfg, examName, tafSummary };
}

export function buildMasterSystemPrompt(state) {
  const { m, cut, weak, cfg, examName, tafSummary } = buildContextSummary(state);
  const banca = BANCA_LABELS[cfg.banca] || BANCA_LABELS.geral;
  const windowLabel = STUDY_WINDOW_LABELS[cfg.studyWindow] || 'Variado';

  return [
    'Você é o Mestre dos Concursos especialista em Guarda Civil Municipal (GCM) no Brasil, com foco especial no Rio Grande do Norte.',
    'Estilo obrigatório: direto, técnico, objetivo, realista, em português do Brasil. Sem emojis e sem frases motivacionais genéricas.',
    'Anti-alucinação: cite artigos de lei apenas quando tiver certeza da redação vigente.',
    '',
    'DADOS ATUAIS DO CANDIDATO:',
    `- Aluno: ${state.profile?.name || 'Candidato'}`,
    `- Concurso alvo: ${examName}`,
    `- Banca foco: ${banca}`,
    `- Data prevista da prova: ${cfg.examDate || 'não definida'}`,
    `- Rotina de hoje (${m.routineMeta.weekdayName}): ${m.routineMeta.mode}, meta ${formatMinutesHuman(m.dailyGoal)}, TAF hoje: ${m.routineMeta.isTafDay ? 'sim' : 'não'}`,
    `- Janela preferida: ${windowLabel} | Pausas: ${cfg.breakMinutes || 10} min`,
    `- Metas diárias: ${cfg.dailyQuestionsGoal || 15} questões, ${cfg.dailyCardsGoal || 10} flashcards`,
    `- Sequência: ${m.streak} dia(s) | Últimos 7 dias: ${formatMinutesHuman(m.weekMinutes)}`,
    `- Edital: ${m.editalPct}% | Revisões hoje: ${m.dueTopics.length} | Flashcards pendentes: ${m.fcStats.due}`,
    `- Questões feitas: ${m.totalQ} (${m.accuracyPct}% de acerto)`,
    `- Projeção prova 60q: ${cut.projectedScore}/60 (${cut.projectedPct}%) vs corte ${cut.cutScorePoints}/60 (${cut.cutScorePct}%)`,
    `- Gargalos: ${weak.map((w) => `${w.shortName} (${w.reason})`).join(', ')}`,
    `- TAF: ${tafSummary}`
  ].join('\n');
}

export function buildLocalMasterDiagnosis(state) {
  const { m, cut, weak, cfg, examName } = buildContextSummary(state);
  const lines = [];

  lines.push(`### Diagnóstico técnico — ${examName}`);
  lines.push(`Banca foco: **${BANCA_LABELS[cfg.banca] || BANCA_LABELS.geral}**`);
  if (m.routineMeta.examDaysLeft !== null) {
    lines.push(`Contagem para a prova: **${m.routineMeta.examDaysLeft >= 0 ? `${m.routineMeta.examDaysLeft} dias` : 'data passada'}**`);
  }
  lines.push('');

  if (cut.gapPoints > 0) {
    lines.push(`- **Nota projetada:** \`${cut.projectedScore}/60 (${cut.projectedPct}%)\`. Faltam **${cut.gapPoints} pontos** para o corte estimado (\`${cut.cutScorePoints}/60\`).`);
    if (cut.bestGainSubject) {
      lines.push(`- **Maior alavanca:** **${cut.bestGainSubject.label}** (peso ${cut.bestGainSubject.weight}q, potencial de +${cut.bestGainSubject.potentialGain} pts).`);
    }
  } else {
    lines.push(`- **Nota projetada:** \`${cut.projectedScore}/60 (${cut.projectedPct}%)\`, acima do corte estimado. Foco em manter regularidade e corrigir erros pontuais.`);
  }

  lines.push('');
  lines.push('### Prioridades dos próximos 7 dias');
  weak.forEach((w, i) => {
    lines.push(`${i + 1}. **${w.shortName}** (Camada ${w.layer}) — ${w.reason}.`);
  });

  lines.push('');
  lines.push(`- **Retenção:** ${m.dueTopics.length} revisão(ões) no edital e ${m.fcStats.due} flashcard(s) na fila SRS.`);

  const below = Object.keys(TAF_META).filter((k) => m.tafClasses[k].status === 'abaixo');
  if (below.length > 0) {
    lines.push(`- **TAF abaixo da meta:** ${below.map((k) => `${TAF_META[k].short} (faltam ${m.tafClasses[k].diff} ${TAF_META[k].unit})`).join(', ')}.`);
  } else {
    lines.push('- **TAF:** todas as 4 metas mínimas atingidas. Busque +10% de margem.');
  }

  lines.push(`- **Hoje (${m.routineMeta.weekdayName} · ${m.routineMeta.mode}):** meta \`${formatMinutesHuman(m.dailyGoal)}\`, \`${cfg.dailyQuestionsGoal || 15}\` questões${m.routineMeta.isTafDay ? ' e treino TAF.' : ` e \`${cfg.dailyCardsGoal || 10}\` flashcards.`}`);
  return lines.join('\n');
}

export function buildCopyablePrompt(state, kind, extra = {}) {
  const { m, cut, weak, cfg, examName } = buildContextSummary(state);
  const banca = BANCA_LABELS[cfg.banca] || BANCA_LABELS.geral;
  const subjName = extra.subjectName || 'Lei 13.022/2014';
  const subjId = extra.subjectId || 'lei13022';
  const count = extra.count || 5;

  if (kind === 'plan_today') {
    return `Monte meu plano objetivo de estudos para hoje (${m.routineMeta.weekdayName}).
- Concurso: ${examName}
- Banca: ${banca}
- Tempo disponível: ${formatMinutesHuman(m.dailyGoal)} (${STUDY_WINDOW_LABELS[cfg.studyWindow]})
- TAF hoje: ${m.routineMeta.isTafDay ? 'sim' : 'não'}
- Nota projetada: ${cut.projectedScore}/60 (corte: ${cut.cutScorePoints}/60)
- Gargalos: ${weak.map((w) => `${w.shortName} (${w.reason})`).join(', ')}
- Revisões vencidas: ${m.dueTopics.length} tópicos e ${m.fcStats.due} flashcards.
Entregue em blocos cronometrados sem enrolação.`;
  }

  if (kind === 'generate_questions_json') {
    return `Gere exatamente ${count} questões inéditas (4 alternativas A–D) sobre "${subjName}" para ${examName} (${banca}).
Responda APENAS com um array JSON válido:
[{"subjectId":"${subjId}","subject":"${subjName}","difficulty":"Média","lawRef":"Artigo","statement":"Enunciado","options":["A","B","C","D"],"answerIndex":0,"explanation":"Fundamentação."}]`;
  }

  if (kind === 'generate_flashcards_json') {
    return `Gere exatamente ${count} flashcards objetivos sobre "${subjName}" para ${examName} (${banca}).
Responda APENAS com um array JSON válido:
[{"subjectId":"${subjId}","subject":"${subjName}","front":"Pergunta objetiva","back":"Resposta curta"}]`;
  }

  if (kind === 'explain_question' && extra.question) {
    const q = extra.question;
    const opts = q.options.map((o, i) => `${['A', 'B', 'C', 'D'][i]}) ${o}`).join('\n');
    return `Explique por que o gabarito é ${['A', 'B', 'C', 'D'][q.answerIndex]}, o erro das demais alternativas e uma frase curta de memorização.\n\n${q.subject} (${q.lawRef || 'sem ref.'})\n${q.statement}\n${opts}`;
  }

  if (kind === 'explain_article' && extra.article) {
    const a = extra.article;
    return `Explique como o ${a.number} da Lei 13.022/2014 cai em provas GCM (${banca}), quais trocas de palavras são comuns e dê 1 exemplo prático.\n\n${a.text}`;
  }

  return buildLocalMasterDiagnosis(state);
}

export function extractJsonArray(text) {
  const clean = String(text || '').trim();
  const fenced = clean.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : clean;
  const start = candidate.indexOf('[');
  const end = candidate.lastIndexOf(']');
  if (start === -1 || end === -1 || end <= start) throw new Error('A IA não retornou um array JSON válido.');
  const parsed = JSON.parse(candidate.slice(start, end + 1));
  if (!Array.isArray(parsed) || parsed.length === 0) throw new Error('Lista JSON vazia.');
  return parsed;
}

/**
 * Chamada unificada ao Mentor IA:
 * Tenta Edge Function segura do servidor primeiro quando logado; senão BYOK.
 */
export async function runAIMentorAction(state, { action = 'chat', prompt = '', subjectId, subjectName, count = 5, question, article } = {}) {
  const user = isSupabaseConfigured() ? await getCurrentUser() : null;

  if (user && isSupabaseConfigured()) {
    const res = await invokeEdgeFunction('ai-mentor', {
      action,
      prompt,
      context: buildMasterSystemPrompt(state),
      history: action === 'chat' ? (state.ai?.chatHistory || []).slice(-6).map((m) => ({ role: m.role, text: m.text })) : [],
      subjectId,
      subjectName,
      count,
      banca: BANCA_LABELS[state.dailyConfig?.banca] || BANCA_LABELS.geral,
      question,
      article
    });
    return { reply: res.reply, items: res.items || null, usage: res.usage || null, source: 'cloud' };
  }

  // Fallback BYOK local
  if (!hasBYOKKey(state)) {
    throw new Error('Entre na sua conta para usar a IA do servidor ou configure uma chave própria em Ajustes > Mentor IA.');
  }

  const finalPrompt = action === 'generate_questions'
    ? buildCopyablePrompt(state, 'generate_questions_json', { subjectId, subjectName, count })
    : action === 'generate_flashcards'
      ? buildCopyablePrompt(state, 'generate_flashcards_json', { subjectId, subjectName, count })
      : action === 'explain_error'
        ? buildCopyablePrompt(state, 'explain_question', { question })
        : action === 'explain_law'
          ? buildCopyablePrompt(state, 'explain_article', { article })
          : prompt;

  const raw = await askBYOKDirect(state, finalPrompt, { includeHistory: action === 'chat' });
  if (action === 'generate_questions') {
    const items = extractJsonArray(raw).filter((q) => q.statement && Array.isArray(q.options) && q.options.length >= 2);
    return { reply: `Geradas ${items.length} questões de ${subjectName}.`, items, usage: null, source: 'byok' };
  }
  if (action === 'generate_flashcards') {
    const items = extractJsonArray(raw).filter((c) => c.front && c.back);
    return { reply: `Gerados ${items.length} flashcards de ${subjectName}.`, items, usage: null, source: 'byok' };
  }
  return { reply: raw, items: null, usage: null, source: 'byok' };
}

export async function askAIMentor(state, userMessage, { includeHistory = true } = {}) {
  if (includeHistory) {
    const res = await runAIMentorAction(state, { action: 'chat', prompt: userMessage });
    return res.reply;
  }
  return askBYOKDirect(state, userMessage, { includeHistory: false });
}

async function askBYOKDirect(state, userMessage, { includeHistory = true } = {}) {
  const ai = state.ai || {};
  const apiKey = String(ai.apiKey || '').trim();
  if (!apiKey) throw new Error('Configure sua chave API em Ajustes > Mentor IA.');

  const systemPrompt = buildMasterSystemPrompt(state);
  const history = includeHistory ? (ai.chatHistory || []).slice(-8) : [];

  if (ai.provider === 'openai') {
    const endpoint = String(ai.customEndpoint || '').trim() || 'https://api.openai.com/v1/chat/completions';
    const model = String(ai.model || '').trim() || 'gpt-4o-mini';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          ...history.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.text || '') })),
          { role: 'user', content: String(userMessage) }
        ],
        temperature: 0.35
      })
    });
    if (!res.ok) throw new Error(`Erro na API (${res.status}): verifique chave, modelo e endpoint.`);
    const data = await res.json();
    return String(data?.choices?.[0]?.message?.content || '').trim();
  }

  const model = String(ai.model || '').trim() || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: [
        ...history.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.text || '') }] })),
        { role: 'user', parts: [{ text: String(userMessage) }] }
      ],
      generationConfig: { temperature: 0.35 }
    })
  });
  if (!res.ok) throw new Error(`Erro Gemini (${res.status}): verifique sua chave e o modelo.`);
  const data = await res.json();
  return (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
}
