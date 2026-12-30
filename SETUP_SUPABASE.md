# Setup Supabase — Q.G. GCM 2027 v3.0

Guia direto para ativar login, sincronização em nuvem, Mentor IA seguro no servidor e recursos de turma usando o plano gratuito do Supabase + GitHub Pages.

> Sem configurar este guia, o app continua funcionando normalmente em modo local/offline.

---

## 1. Criar o projeto e rodar o banco (SQL)

1. Crie uma conta gratuita em [supabase.com](https://supabase.com) e clique em **New project**.
2. No menu lateral, abra **SQL Editor → New query**.
3. Copie todo o conteúdo de `supabase/migrations/001_initial_schema.sql`, cole e clique em **Run**.
4. Confira em **Table Editor** se as 13 tabelas foram criadas com o ícone de cadeado (RLS ativo).

---

## 2. Preencher `js/config.js`

1. No Supabase, vá em **Project Settings → API**.
2. Copie **Project URL** e **anon public key** (NUNCA copie a `service_role` para o frontend).
3. Cole em `js/config.js`:

```js
export const APP_CONFIG = {
  SUPABASE_URL: 'https://SEU-PROJETO.supabase.co',
  SUPABASE_ANON_KEY: 'SUA_ANON_KEY_PUBLICA',
  ENABLE_GOOGLE_AUTH: false,
  SUPABASE_ESM_URL: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm',
  AI_DAILY_LIMIT_DEFAULT: 20
};
```

---

## 3. Ativar Autenticação (E-mail e opcionalmente Google)

1. No Supabase, abra **Authentication → URL Configuration**.
2. Defina **Site URL** como `https://SEU-USUARIO.github.io/gcm-app-2027/`.
3. Em **Redirect URLs**, adicione:
   - `https://SEU-USUARIO.github.io/gcm-app-2027/`
   - `http://localhost:8000/` (para testes locais)
4. Em **Authentication → Providers**, deixe **Email** habilitado.
5. *(Opcional)* Para **Entrar com Google**: configure Client ID/Secret no provider Google e mude `ENABLE_GOOGLE_AUTH: true` em `js/config.js`.

---

## 4. Deploy da Edge Function `ai-mentor` (IA segura sem expor chave)

Com o Supabase CLI instalado (`npm i -g supabase`):

```bash
supabase login
supabase link --project-ref SEU_PROJECT_REF
supabase secrets set \
  AI_PROVIDER=gemini \
  AI_API_KEY=SUA_CHAVE_DO_GOOGLE_AI_STUDIO \
  AI_MODEL=gemini-2.5-flash \
  AI_DAILY_LIMIT=20 \
  ALLOWED_ORIGINS=https://SEU-USUARIO.github.io,http://localhost:8000
supabase functions deploy ai-mentor
```

> Para usar OpenAI, Groq ou OpenRouter, troque `AI_PROVIDER=openai_compatible`, `AI_MODEL` e defina `AI_CUSTOM_ENDPOINT`.

---

## 5. Promover o primeiro usuário para Admin

Depois de criar sua própria conta no app, rode no **SQL Editor** do Supabase:

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'seu-email@exemplo.com');
```

Ao recarregar o app, a aba **Ajustes → Administração** aparecerá automaticamente para moderar conteúdos reportados, publicar avisos de edital e acompanhar o uso diário da IA.

---

## 6. Testar e publicar no GitHub Pages

1. Teste local: `python3 -m http.server 8000` e abra `http://localhost:8000/`.
2. Faça `git add . && git commit -m "v3.0 multi-user supabase" && git push`.
3. Em **GitHub → Settings → Pages**, confirme a branch principal em `/ (root)`.
4. Quando publicar futuras atualizações, lembre de incrementar `CACHE_VERSION` em `sw.js`.
