/**
 * Configuração pública do cliente (safe para GitHub Pages).
 * NUNCA coloque service_role / secret key ou chaves de IA neste arquivo.
 * Preencha SUPABASE_URL e SUPABASE_ANON_KEY seguindo SETUP_SUPABASE.md.
 */

export const APP_CONFIG = {
  SUPABASE_URL: 'https://rlgtwbsqfkskyralpdme.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_KkA7iNQ7jZ5OQ_sihckG3A_BYEcSdWS',
  ENABLE_GOOGLE_AUTH: false,
  SUPABASE_ESM_URL: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm',
  AI_DAILY_LIMIT_DEFAULT: 20,
  APP_VERSION: '3.0.0'
};

export function isSupabaseConfigured() {
  const url = String(APP_CONFIG.SUPABASE_URL || '').trim();
  const key = String(APP_CONFIG.SUPABASE_ANON_KEY || '').trim();
  return Boolean(
    url.startsWith('https://') &&
    key.length >= 20 &&
    !url.includes('SEU-PROJETO') &&
    !key.includes('SUA_ANON_KEY') &&
    !key.includes('COLE_AQUI')
  );
}