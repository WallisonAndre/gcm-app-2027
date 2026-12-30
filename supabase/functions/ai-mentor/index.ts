// =============================================================================
// Supabase Edge Function: ai-mentor
// Proxy seguro de IA com validacao JWT, CORS restrito e rate limit no Postgres.
// Deploy: supabase functions deploy ai-mentor
// Secrets obrigatorios:
//   AI_PROVIDER       = "gemini" | "openai_compatible"
//   AI_API_KEY        = sua chave privada (nunca exponha no frontend)
//   AI_MODEL          = ex.: "gemini-2.5-flash" ou "gpt-4o-mini"
//   AI_DAILY_LIMIT    = ex.: "20"
//   ALLOWED_ORIGINS   = ex.: "https://usuario.github.io,http://localhost:8000"
//   AI_CUSTOM_ENDPOINT (opcional se AI_PROVIDER = "openai_compatible")
// =============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

const AI_PROVIDER = (Deno.env.get('AI_PROVIDER') ?? 'gemini').toLowerCase();
const AI_API_KEY = Deno.env.get('AI_API_KEY') ?? '';
const AI_MODEL = Deno.env.get('AI_MODEL') ?? (AI_PROVIDER === 'openai_compatible' ? 'gpt-4o-mini' : 'gemini-2.5-flash');
const AI_CUSTOM_ENDPOINT = Deno.env.get('AI_CUSTOM_ENDPOINT') ?? 'https://api.openai.com/v1/chat/completions';
const AI_DAILY_LIMIT = Math.max(1, Number(Deno.env.get('AI_DAILY_LIMIT') ?? '20'));
const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const VALID_ACTIONS = new Set([
  'chat',
  'generate_questions',
  'generate_flashcards',
  'explain_error',
  'explain_law'
]);

function resolveCorsOrigin(origin: string | null): string {
  if (!origin) return '*';
  if (ALLOWED_ORIGINS.length === 0) {
    // Fallback restrito a localhost em desenvolvimento se ALLOWED_ORIGINS nao foi definido
    if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin;
    return 'null';
  }
  if (ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(origin)) return origin;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin;
  return 'null';
}

function corsHeaders(origin: string | null) {
  return {
    'Access-Control-Allow-Origin': resolveCorsOrigin(origin),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json; charset=utf-8'
  };
}

function jsonResp(origin: string | null, status: number, payload: Record<string, unknown>) {
  return new Response(JSON.stringify(payload), { status, headers: corsHeaders(origin) });
}

function extractJsonArray(rawText: string): unknown[] {
  const clean = rawText.trim();
  const fenced = clean.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : clean;
  const start = candidate.indexOf('[');
  const end = candidate.lastIndexOf(']');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('Modelo nao retornou array JSON valido.');
  }
  const parsed = JSON.parse(candidate.slice(start, end + 1));
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('Lista JSON vazia.');
  }
  return parsed;
}

function buildSystemPrompt(contextText: string): string {
  return [
    'Voce e o Mestre dos Concursos especialista em Guarda Civil Municipal (GCM) no Brasil, com foco em Natal/RN e Sao Jose de Mipibu/RN.',
    'Regras de estilo: direto, tecnico, objetivo, em portugues do Brasil. Sem emojis, sem hype e sem frases motivacionais genericas.',
    'Anti-alucinacao: cite artigos de lei apenas quando tiver certeza da redacao vigente; se houver duvida sobre norma municipal especifica, indique explicitamente que o candidato deve confirmar no edital ou texto oficial.',
    contextText ? `\nCONTEXTO DO CANDIDATO:\n${contextText.slice(0, 2400)}` : ''
  ].join('\n');
}

function buildActionPrompt(action: string, body: Record<string, unknown>): string {
  const count = Math.min(10, Math.max(1, Number(body.count ?? 5)));
  const subjectName = String(body.subjectName ?? 'Lei 13.022/2014').slice(0, 80);
  const subjectId = String(body.subjectId ?? 'lei13022').slice(0, 40);
  const banca = String(body.banca ?? 'estilo padrao GCM').slice(0, 60);

  if (action === 'generate_questions') {
    return `Gere exatamente ${count} questoes ineditas de multipla escolha (4 alternativas A-D) sobre "${subjectName}" para concurso GCM (${banca}).
Responda SOMENTE com um array JSON valido neste formato exato:
[{"subjectId":"${subjectId}","subject":"${subjectName}","difficulty":"Media","lawRef":"Art. exato","statement":"Enunciado","options":["A","B","C","D"],"answerIndex":0,"explanation":"Fundamentacao objetiva."}]`;
  }

  if (action === 'generate_flashcards') {
    return `Gere exatamente ${count} flashcards concisos e de alta incidencia sobre "${subjectName}" para concurso GCM (${banca}).
Responda SOMENTE com um array JSON valido neste formato exato:
[{"subjectId":"${subjectId}","subject":"${subjectName}","front":"Pergunta objetiva","back":"Resposta curta e precisa"}]`;
  }

  if (action === 'explain_error' && body.question && typeof body.question === 'object') {
    const q = body.question as Record<string, unknown>;
    const options = Array.isArray(q.options) ? q.options.map((o, i) => `${['A', 'B', 'C', 'D'][i] ?? i}) ${String(o)}`).join('\n') : '';
    const ansIdx = Number(q.answerIndex ?? 0);
    return `Explique de forma objetiva por que o gabarito da questao abaixo e ${['A', 'B', 'C', 'D'][ansIdx] ?? ansIdx}, aponte a pegadinha da banca nas alternativas erradas e finalize com uma ancora curta de memorizacao.
Materia: ${String(q.subject ?? '')} (${String(q.lawRef ?? 'sem ref.')})
Enunciado: ${String(q.statement ?? '')}
${options}`;
  }

  if (action === 'explain_law' && body.article && typeof body.article === 'object') {
    const a = body.article as Record<string, unknown>;
    return `Explique de modo pratico como o ${String(a.number ?? '')} da Lei 13.022/2014 e cobrado em provas GCM (${banca}), quais trocas de palavras as bancas fazem e de um exemplo curto de aplicacao.
Texto base:
${String(a.text ?? '').slice(0, 2000)}`;
  }

  return String(body.prompt ?? '').slice(0, 2000);
}

async function callUpstreamAI(systemPrompt: string, userPrompt: string, history: Array<{ role: string; text: string }>): Promise<string> {
  if (AI_PROVIDER === 'openai_compatible') {
    const messages = [
      { role: 'system', content: systemPrompt },
      ...history.slice(-6).map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: String(m.text ?? '').slice(0, 1200)
      })),
      { role: 'user', content: userPrompt }
    ];
    const res = await fetch(AI_CUSTOM_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${AI_API_KEY}`
      },
      body: JSON.stringify({ model: AI_MODEL, messages, temperature: 0.35 })
    });
    if (!res.ok) {
      throw new Error(`Provedor IA retornou HTTP ${res.status}`);
    }
    const data = await res.json();
    return String(data?.choices?.[0]?.message?.content ?? '').trim();
  }

  // Gemini REST API
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(AI_MODEL)}:generateContent?key=${encodeURIComponent(AI_API_KEY)}`;
  const contents = [
    ...history.slice(-6).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(m.text ?? '').slice(0, 1200) }]
    })),
    { role: 'user', parts: [{ text: userPrompt }] }
  ];
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: { temperature: 0.35 }
    })
  });
  if (!res.ok) {
    throw new Error(`Gemini retornou HTTP ${res.status}`);
  }
  const data = await res.json();
  return (data?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('').trim();
}

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin');
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (req.method !== 'POST') {
    return jsonResp(origin, 405, { ok: false, error: 'Metodo nao permitido.' });
  }
  if (resolveCorsOrigin(origin) === 'null') {
    return jsonResp(origin, 403, { ok: false, error: 'Origem nao autorizada.' });
  }
  if (!AI_API_KEY) {
    return jsonResp(origin, 503, {
      ok: false,
      code: 'AI_UNCONFIGURED',
      error: 'Servidor de IA sem chave configurada. Use o modo offline ou sua chave propria em Ajustes.'
    });
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResp(origin, 401, { ok: false, error: 'Token de autenticacao ausente.' });
  }

  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } }
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) {
    return jsonResp(origin, 401, { ok: false, error: 'Sessao invalida ou expirada.' });
  }

  const userId = userData.user.id;
  const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonResp(origin, 400, { ok: false, error: 'JSON de entrada invalido.' });
  }

  const action = String(body.action ?? 'chat');
  if (!VALID_ACTIONS.has(action)) {
    return jsonResp(origin, 400, { ok: false, error: 'Acao invalida.' });
  }

  // Checa cota diaria real no Postgres
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const { count: usedToday, error: countErr } = await adminClient
    .from('ai_usage_logs')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', startOfDay.toISOString());

  if (countErr) {
    return jsonResp(origin, 500, { ok: false, error: 'Erro ao verificar cota diaria.' });
  }

  const used = usedToday ?? 0;
  if (used >= AI_DAILY_LIMIT) {
    return jsonResp(origin, 429, {
      ok: false,
      code: 'QUOTA_EXCEEDED',
      error: `Limite diario atingido (${used}/${AI_DAILY_LIMIT}). Aproveite o banco da turma ou tente amanha.`,
      usage: { used, limit: AI_DAILY_LIMIT, remaining: 0 }
    });
  }

  const systemPrompt = buildSystemPrompt(String(body.context ?? ''));
  const userPrompt = buildActionPrompt(action, body);
  if (!userPrompt.trim()) {
    return jsonResp(origin, 400, { ok: false, error: 'Mensagem vazia.' });
  }

  const history = action === 'chat' && Array.isArray(body.history)
    ? body.history as Array<{ role: string; text: string }>
    : [];

  try {
    const rawReply = await callUpstreamAI(systemPrompt, userPrompt, history);
    if (!rawReply) throw new Error('Resposta vazia da IA.');

    let items: unknown[] | null = null;
    if (action === 'generate_questions') {
      const arr = extractJsonArray(rawReply);
      items = arr.filter((x): x is Record<string, unknown> => {
        if (!x || typeof x !== 'object') return false;
        const o = x as Record<string, unknown>;
        const opts = Array.isArray(o.options) ? o.options : [];
        const ans = Number(o.answerIndex);
        return typeof o.statement === 'string' && o.statement.trim().length >= 8 && opts.length >= 2 && ans >= 0 && ans < opts.length;
      });
      if (items.length === 0) throw new Error('Nenhuma questao valida foi gerada.');
    } else if (action === 'generate_flashcards') {
      const arr = extractJsonArray(rawReply);
      items = arr.filter((x): x is Record<string, unknown> => {
        if (!x || typeof x !== 'object') return false;
        const o = x as Record<string, unknown>;
        return typeof o.front === 'string' && o.front.trim().length >= 3 && typeof o.back === 'string' && o.back.trim().length >= 1;
      });
      if (items.length === 0) throw new Error('Nenhum flashcard valido foi gerado.');
    }

    const tokensEst = Math.round((systemPrompt.length + userPrompt.length + rawReply.length) / 4);
    await adminClient.from('ai_usage_logs').insert({
      user_id: userId,
      action,
      provider: AI_PROVIDER,
      model: AI_MODEL,
      tokens_est: tokensEst
    });

    const newUsed = used + 1;
    return jsonResp(origin, 200, {
      ok: true,
      action,
      reply: items ? `Gerados ${items.length} itens prontos para importar ou publicar na turma.` : rawReply,
      items,
      usage: {
        used: newUsed,
        limit: AI_DAILY_LIMIT,
        remaining: Math.max(0, AI_DAILY_LIMIT - newUsed)
      }
    });
  } catch (err) {
    return jsonResp(origin, 502, {
      ok: false,
      error: err instanceof Error ? err.message : 'Erro ao consultar provedor de IA.'
    });
  }
});
