/**
 * Cliente Supabase carregado sob demanda (lazy ESM import com fallback seguro).
 * Se nao configurado ou offline, retorna null e o app segue no modo local.
 */
import { APP_CONFIG, isSupabaseConfigured } from './config.js';

let client = null;
let initPromise = null;

export async function initSupabase() {
  if (!isSupabaseConfigured()) return null;
  if (client) return client;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const mod = await import(APP_CONFIG.SUPABASE_ESM_URL);
      if (!mod?.createClient) return null;
      client = mod.createClient(APP_CONFIG.SUPABASE_URL, APP_CONFIG.SUPABASE_ANON_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      });
      return client;
    } catch (err) {
      console.warn('Supabase SDK indisponível (offline ou bloqueado):', err?.message || err);
      initPromise = null;
      return null;
    }
  })();

  return initPromise;
}

export function getSupabaseClient() {
  return client;
}

export async function getSession() {
  const sb = await initSupabase();
  if (!sb) return null;
  try {
    const { data } = await sb.auth.getSession();
    return data?.session || null;
  } catch {
    return null;
  }
}

export async function getCurrentUser() {
  const session = await getSession();
  return session?.user || null;
}

export async function getAccessToken() {
  const session = await getSession();
  return session?.access_token || null;
}

export async function signUpWithEmail({ email, password, displayName }) {
  const sb = await initSupabase();
  if (!sb) throw new Error('Backend Supabase não configurado.');
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: displayName || email.split('@')[0] },
      emailRedirectTo: `${window.location.origin}${window.location.pathname}`
    }
  });
  if (error) throw error;
  return data;
}

export async function signInWithEmail({ email, password }) {
  const sb = await initSupabase();
  if (!sb) throw new Error('Backend Supabase não configurado.');
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signInWithGoogle() {
  const sb = await initSupabase();
  if (!sb) throw new Error('Backend Supabase não configurado.');
  const { data, error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}${window.location.pathname}`
    }
  });
  if (error) throw error;
  return data;
}

export async function resetPassword(email) {
  const sb = await initSupabase();
  if (!sb) throw new Error('Backend Supabase não configurado.');
  const { error } = await sb.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}${window.location.pathname}`
  });
  if (error) throw error;
}

export async function signOut() {
  const sb = await initSupabase();
  if (!sb) return;
  await sb.auth.signOut();
}

export async function invokeEdgeFunction(name, body) {
  const token = await getAccessToken();
  if (!token) {
    const err = new Error('Sessão expirada. Entre novamente na sua conta.');
    err.status = 401;
    throw err;
  }

  const url = `${APP_CONFIG.SUPABASE_URL.replace(/\/$/, '')}/functions/v1/${encodeURIComponent(name)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      apikey: APP_CONFIG.SUPABASE_ANON_KEY
    },
    body: JSON.stringify(body || {})
  });

  let payload = {};
  try {
    payload = await res.json();
  } catch {}

  if (!res.ok) {
    const err = new Error(payload.error || `Erro no servidor (${res.status}).`);
    err.status = res.status;
    err.code = payload.code || null;
    err.usage = payload.usage || null;
    throw err;
  }
  return payload;
}
