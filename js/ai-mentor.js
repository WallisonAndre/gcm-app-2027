/**
 * Mentor IA — Mestre dos Concursos GCM (Híbrido: API gratuita + Motor Offline)
 * Suporta:
 * - Gemini API (Google AI Studio — chave gratuita)
 * - Qualquer endpoint OpenAI-compatível (OpenAI, Groq, OpenRouter)
 * - Modo 100% offline: diagnóstico técnico real + prompts prontos + Dossiê 80/20
 */
import { computeCutScoreProjection, computeMetrics, getWeakPointsDiagnostic, TAF_META } from './analytics.js';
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

/**
 * Dossiê 80/20 — Os 6 núcleos que mais definem aprovação em GCM.
 */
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
    focus: 'Treinar corrida 12 min (pace alvo 5:00/km para 2.400m) e execução estrita de barra fixa, abdominal e flexão desde o pré-edital.',
    route: 'taf',
    actionLabel: 'Abrir TAF'
  }
];

export function isAIConfigured(state) {
  return Boolean(state.ai?.apiKey && String(state.ai.apiKey).trim().length >= 8);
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
    'Você é o Mestre dos Concursos especialista em Guarda Civil Municipal (GCM) no Brasil, com foco especial no Rio Grande do Norte (Natal e São José de Mipibu).',
    'Estilo obrigatório: direto, técnico, objetivo, realista, em português do Brasil. Sem emojis, sem entusiasmo exagerado, sem frases motivacionais genéricas.',
    'Sempre que orientar estudo, priorize custo-benefício (Lei 13.022/2014, Português, CF/88 Arts. 5/37/144, Direito Penal e TAF) e recomende materiais gratuitos (Lei Seca do Planalto, questões comentadas, revisão ativa).',
    '',
    'DADOS ATUAIS DO CANDIDATO:',
    `- Aluno: ${state.profile?.name || 'Candidato'}`,
    `- Concurso alvo: ${examName}`,
    `- Banca foco: ${banca}`,
    `- Data prevista da prova: ${cfg.examDate || 'não definida'}`,
    `- Rotina de hoje (${m.routineMeta.weekdayName}): ${m.routineMeta.mode}, meta ${formatMinutesHuman(m.dailyGoal)}, TAF agendado hoje: ${m.routineMeta.isTafDay ? 'sim' : 'não'}`,
    `- Janela preferida: ${windowLabel} | Pausas: ${cfg.breakMinutes || 10} min`,
    `- Metas diárias: ${cfg.dailyQuestionsGoal || 15} questões, ${cfg.dailyCardsGoal || 10} flashcards`,
    `- Sequência (streak): ${m.streak} dia(s) | Últimos 7 dias: ${formatMinutesHuman(m.weekMinutes)}`,
    `- Edital concluído: ${m.editalPct}% | Revisões pendentes hoje: ${m.dueTopics.length} | Flashcards pendentes: ${m.fcStats.due}`,
    `- Questões feitas: ${m.totalQ} (${m.accuracyPct}% de acerto)`,
    `- Projeção prova 60q: ${cut.projectedScore}/60 (${cut.projectedPct}%) vs corte ${cut.cutScorePoints}/60 (${cut.cutScorePct}%)`,
    `- Principais gargalos: ${weak.map((w) => `${w.shortName} (${w.reason})`).join(', ')}`,
    `- TAF: ${tafSummary}`
  ].join('\n');
}

/**
 * Diagnóstico completo 100% offline baseado nos dados reais do candidato.
 */
export function buildLocalMasterDiagnosis(state) {
  const { m, cut, weak, cfg, examName } = buildContextSummary(state);
  const lines = [];

  lines.push(`DIAGNÓSTICO TÉCNICO — ${examName}`);
  lines.push(`Banca: ${BANCA_LABELS[cfg.banca] || BANCA_LABELS.geral}`);
  if (m.routineMeta.examDaysLeft !== null) {
    lines.push(`Contagem para a prova: ${m.routineMeta.examDaysLeft >= 0 ? `${m.routineMeta.examDaysLeft} dias` : 'data já passou (atualize em Ajustes)'}`);
  }
  lines.push('');

  // 1. Nota de corte
  if (cut.gapPoints > 0) {
    lines.push(`1. Nota projetada: ${cut.projectedScore}/60 (${cut.projectedPct}%). Faltam ${cut.gapPoints} pontos para o corte estimado de ${cut.cutScorePoints}/60 (${cut.cutScorePct}%).`);
    if (cut.bestGainSubject) {
      lines.push(`   Maior alavanca imediata: ${cut.bestGainSubject.label} (peso ${cut.bestGainSubject.weight}q, potencial de +${cut.bestGainSubject.potentialGain} pts).`);
    }
  } else {
    lines.push(`1. Nota projetada: ${cut.projectedScore}/60 (${cut.projectedPct}%), acima do corte estimado (${cut.cutScorePoints}/60). Agora o foco é manter consistência e reduzir erros bobos.`);
  }
  lines.push('');

  // 2. Gargalos
  lines.push('2. Três prioridades para os próximos 7 dias:');
  weak.forEach((w, i) => {
    lines.push(`   ${i + 1}. ${w.shortName} (Camada ${w.layer}) — ${w.reason}.`);
  });
  lines.push('');

  // 3. Revisões e prática
  lines.push(`3. Retenção: ${m.dueTopics.length} tópico(s) vencendo no edital e ${m.fcStats.due} flashcard(s) na fila SRS.`);
  if (m.dueTopics.length > 0 || m.fcStats.due >= 5) {
    lines.push('   Regra de prova: não avance em teoria nova antes de limpar revisões atrasadas.');
  } else {
    lines.push('   Fila sob controle. Dedique 60% do tempo a questões comentadas e lei seca.');
  }
  lines.push('');

  // 4. TAF
  const below = Object.keys(TAF_META).filter((k) => m.tafClasses[k].status === 'abaixo');
  if (below.length > 0) {
    lines.push('4. TAF — Pontos abaixo da meta:');
    below.forEach((k) => {
      const cls = m.tafClasses[k];
      lines.push(`   - ${TAF_META[k].short}: faltam ${cls.diff} ${TAF_META[k].unit}.`);
    });
    lines.push('   Recomendação: mantenha 3 sessões semanais com descanso entre elas.');
  } else {
    lines.push('4. TAF: todas as 4 marcas atingiram o índice mínimo. Busque margem de +10% para segurança.');
  }
  lines.push('');

  // 5. Plano de hoje
  lines.push(`5. Execução de hoje (${m.routineMeta.weekdayName} · ${m.routineMeta.mode}):`);
  lines.push(`   - Tempo alvo: ${formatMinutesHuman(m.dailyGoal)} (${STUDY_WINDOW_LABELS[cfg.studyWindow] || 'livre'}).`);
  lines.push(`   - Bloco prático: ${cfg.dailyQuestionsGoal || 15} questões + ${cfg.dailyCardsGoal || 10} flashcards.`);
  if (m.routineMeta.isTafDay) {
    lines.push('   - Treino TAF agendado para hoje.');
  }

  return lines.join('\n');
}

export function buildCopyablePrompt(state, kind, extra = {}) {
  const { m, cut, weak, cfg, examName } = buildContextSummary(state);
  const banca = BANCA_LABELS[cfg.banca] || BANCA_LABELS.geral;
  const subjName = extra.subjectName || 'Lei 13.022/2014';
  const subjId = extra.subjectId || 'lei13022';
  const count = extra.count || 5;

  if (kind === 'plan_today') {
    return `Atue como um especialista em concursos de Guarda Civil Municipal. Monte meu plano objetivo para hoje (${m.routineMeta.weekdayName}).
- Concurso: ${examName}
- Banca: ${banca}
- Tempo disponível hoje: ${formatMinutesHuman(m.dailyGoal)} (janela: ${STUDY_WINDOW_LABELS[cfg.studyWindow]})
- TAF hoje: ${m.routineMeta.isTafDay ? 'sim' : 'não'}
- Nota projetada atual: ${cut.projectedScore}/60 (corte: ${cut.cutScorePoints}/60)
- Pontos fracos: ${weak.map((w) => `${w.shortName} (${w.reason})`).join(', ')}
- Revisões vencidas: ${m.dueTopics.length} tópicos e ${m.fcStats.due} flashcards.
Entregue em blocos cronometrados sem enrolação.`;
  }

  if (kind === 'generate_questions_json') {
    return `Gere exatamente ${count} questões inéditas de múltipla escolha (4 alternativas A–D) sobre "${subjName}" para concurso de ${examName} (estilo ${banca}).
Responda APENAS com um array JSON válido neste formato (para eu importar direto no meu app):
[
  {
    "subjectId": "${subjId}",
    "subject": "${subjName}",
    "difficulty": "Média",
    "lawRef": "Artigo ou tema",
    "statement": "Enunciado claro e realista",
    "options": ["Alt A", "Alt B", "Alt C", "Alt D"],
    "answerIndex": 0,
    "explanation": "Explicação objetiva citando a regra/lei."
  }
]`;
  }

  if (kind === 'generate_flashcards_json') {
    return `Gere exatamente ${count} flashcards objetivos de alta incidência sobre "${subjName}" para ${examName} (estilo ${banca}).
Responda APENAS com um array JSON válido neste formato:
[
  {
    "subjectId": "${subjId}",
    "subject": "${subjName}",
    "front": "Pergunta direta / pegadinha de prova",
    "back": "Resposta curta e precisa"
  }
]`;
  }

  if (kind === 'explain_question' && extra.question) {
    const q = extra.question;
    const opts = q.options.map((o, i) => `${['A', 'B', 'C', 'D'][i]}) ${o}`).join('\n');
    return `Explique de forma direta como um professor de concursos GCM por que o gabarito da questão abaixo é a letra ${['A', 'B', 'C', 'D'][q.answerIndex]} e o erro de cada alternativa incorreta. Depois crie 1 frase de memorização rápida.

Matéria: ${q.subject} (${q.lawRef || 'sem ref.'})
Enunciado: ${q.statement}
${opts}`;
  }

  if (kind === 'explain_article' && extra.article) {
    const a = extra.article;
    return `Explique de forma prática como o ${a.number} da Lei 13.022/2014 cai em provas de Guarda Civil Municipal (${banca}), quais as trocas de palavras mais usadas pelas bancas e dê 1 exemplo rápido de situação real.

Texto base:
${a.text}`;
  }

  return buildLocalMasterDiagnosis(state);
}

export function extractJsonArray(text) {
  const clean = String(text || '').trim();
  const fenced = clean.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : clean;
  const start = candidate.indexOf('[');
  const end = candidate.lastIndexOf(']');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('A IA não retornou um array JSON válido.');
  }
  const parsed = JSON.parse(candidate.slice(start, end + 1));
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('Lista JSON vazia.');
  }
  return parsed;
}

export async function askAIMentor(state, userMessage, { includeHistory = true } = {}) {
  const ai = state.ai || {};
  const apiKey = String(ai.apiKey || '').trim();
  if (!apiKey) {
    throw new Error('Configure sua chave API em Ajustes > Mentor IA.');
  }

  const systemPrompt = buildMasterSystemPrompt(state);
  const history = includeHistory ? (ai.chatHistory || []).slice(-8) : [];

  if (ai.provider === 'openai') {
    const endpoint = String(ai.customEndpoint || '').trim() || 'https://api.openai.com/v1/chat/completions';
    const model = String(ai.model || '').trim() || 'gpt-4o-mini';
    const messages = [
      { role: 'system', content: systemPrompt },
      ...history.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.text || '') })),
      { role: 'user', content: String(userMessage) }
    ];

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({ model, messages, temperature: 0.4 })
    });

    if (!res.ok) {
      const errTxt = await res.text().catch(() => '');
      throw new Error(`Erro na API (${res.status}): ${errTxt.slice(0, 140) || 'verifique chave, modelo e endpoint.'}`);
    }
    const data = await res.json();
    const out = data?.choices?.[0]?.message?.content;
    if (!out) throw new Error('Resposta vazia do provedor IA.');
    return String(out).trim();
  }

  // Padrão: Gemini REST API (Google AI Studio — gratuito)
  const model = String(ai.model || '').trim() || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const contents = [
    ...history.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(m.text || '') }]
    })),
    { role: 'user', parts: [{ text: String(userMessage) }] }
  ];

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: { temperature: 0.4 }
    })
  });

  if (!res.ok) {
    const errTxt = await res.text().catch(() => '');
    throw new Error(`Erro Gemini (${res.status}): ${errTxt.slice(0, 160) || 'verifique sua chave e o nome do modelo.'}`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  if (!text.trim()) throw new Error('Resposta vazia da API Gemini.');
  return text.trim();
}

export async function generateQuestionsWithAI(state, { subjectId = 'lei13022', subjectName = 'Lei 13.022/2014', count = 5 } = {}) {
  const prompt = buildCopyablePrompt(state, 'generate_questions_json', { subjectId, subjectName, count });
  const raw = await askAIMentor(state, prompt, { includeHistory: false });
  const arr = extractJsonArray(raw);
  return arr.map((item) => ({
    subjectId: item.subjectId || subjectId,
    subject: item.subject || subjectName,
    difficulty: item.difficulty || 'Média',
    lawRef: item.lawRef || '',
    statement: String(item.statement || '').trim(),
    options: Array.isArray(item.options) ? item.options.map(String) : [],
    answerIndex: Number(item.answerIndex),
    explanation: String(item.explanation || '')
  })).filter((q) => q.statement && q.options.length >= 2 && q.answerIndex >= 0 && q.answerIndex < q.options.length);
}

export async function generateFlashcardsWithAI(state, { subjectId = 'lei13022', subjectName = 'Lei 13.022/2014', count = 5 } = {}) {
  const prompt = buildCopyablePrompt(state, 'generate_flashcards_json', { subjectId, subjectName, count });
  const raw = await askAIMentor(state, prompt, { includeHistory: false });
  const arr = extractJsonArray(raw);
  return arr.map((item) => ({
    subjectId: item.subjectId || subjectId,
    subject: item.subject || subjectName,
    front: String(item.front || '').trim(),
    back: String(item.back || '').trim()
  })).filter((c) => c.front && c.back);
}
