/**
 * Fluxo de Autenticação Profissional (Supabase Auth + Modo Local + Migração Assistida)
 */
import { APP_CONFIG, isSupabaseConfigured } from '../config.js';
import { icon } from '../icons.js';
import { resetPassword, signInWithEmail, signInWithGoogle, signUpWithEmail } from '../supabase-client.js';
import { closeModal, escapeHtml, openModal, showToast } from '../ui.js';

let authTab = 'login'; // 'login' | 'signup' | 'reset'
let busy = false;
let errorMsg = '';
let infoMsg = '';

function mapAuthError(err) {
  const m = String(err?.message || '').toLowerCase();
  if (m.includes('invalid login')) return 'E-mail ou senha incorretos.';
  if (m.includes('already registered')) return 'Este e-mail já está cadastrado.';
  if (m.includes('password should be at least')) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (m.includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar (verifique sua caixa de entrada).';
  if (m.includes('rate limit')) return 'Muitas tentativas. Aguarde alguns minutos.';
  return err?.message || 'Não foi possível concluir a operação.';
}

export function renderAuthView(container, { onAuthenticated, onUseLocal, canCancel = false, onCancel = null }) {
  const configured = isSupabaseConfigured();

  const draw = () => {
    container.innerHTML = `
      <div class="onboarding-wrap">
        <div class="onboarding-card stack-md">
          <div>
            <div class="row-between" style="margin-bottom:14px">
              <div class="row" style="gap:10px">
                <div class="brand-mark">${icon('shield', 16)}</div>
                <span class="font-semibold text-sm">Q.G. GCM 2027</span>
              </div>
              ${canCancel && onCancel ? `<button type="button" class="btn btn-sm btn-ghost" id="auth-cancel">Voltar</button>` : ''}
            </div>
            <h1 style="margin:0; font-size:1.25rem; font-weight:600; letter-spacing:-0.02em">
              ${authTab === 'signup' ? 'Criar conta' : authTab === 'reset' ? 'Recuperar senha' : 'Entrar na plataforma'}
            </h1>
            <p class="text-sm text-secondary" style="margin:6px 0 0">
              ${configured
                ? 'Sincronize seu progresso entre celular e PC, acesse o Mentor IA e participe da turma.'
                : 'Backend Supabase ainda não configurado neste ambiente. Você pode usar normalmente no modo local.'}
            </p>
          </div>

          ${!configured ? `
            <div class="notice-bar is-warn" style="margin:0">
              <span>Preencha <code>js/config.js</code> seguindo <code>SETUP_SUPABASE.md</code> para ativar login e nuvem.</span>
            </div>
            <button type="button" class="btn btn-primary btn-lg w-full" id="auth-use-local">
              Continuar no modo local
              ${icon('arrow-right', 15)}
            </button>
          ` : `
            ${authTab !== 'reset' ? `
              <div class="tabs w-full" style="display:grid; grid-template-columns:1fr 1fr">
                <button type="button" class="tab-btn ${authTab === 'login' ? 'is-active' : ''}" data-auth-tab="login">Entrar</button>
                <button type="button" class="tab-btn ${authTab === 'signup' ? 'is-active' : ''}" data-auth-tab="signup">Criar conta</button>
              </div>
            ` : ''}

            ${errorMsg ? `<div class="notice-bar is-warn" style="margin:0; border-color:var(--status-err-border); background:var(--status-err-soft)">${escapeHtml(errorMsg)}</div>` : ''}
            ${infoMsg ? `<div class="summary-box">${escapeHtml(infoMsg)}</div>` : ''}

            <form id="auth-form" class="stack-sm">
              ${authTab === 'signup' ? `
                <div class="field">
                  <label for="auth-name">Nome ou apelido</label>
                  <input id="auth-name" class="input" type="text" maxlength="40" required placeholder="Ex.: Carlos">
                </div>
              ` : ''}

              <div class="field">
                <label for="auth-email">E-mail</label>
                <input id="auth-email" class="input" type="email" autocomplete="email" required placeholder="voce@exemplo.com">
              </div>

              ${authTab !== 'reset' ? `
                <div class="field">
                  <div class="row-between">
                    <label for="auth-password">Senha</label>
                    ${authTab === 'login' ? `<button type="button" class="inline-link" data-auth-tab="reset">Esqueci minha senha</button>` : ''}
                  </div>
                  <input id="auth-password" class="input" type="password" minlength="6" autocomplete="${authTab === 'signup' ? 'new-password' : 'current-password'}" required placeholder="Mínimo 6 caracteres">
                </div>
              ` : ''}

              <button type="submit" class="btn btn-primary btn-lg w-full" style="margin-top:6px" ${busy ? 'disabled' : ''}>
                ${busy ? 'Aguarde...' : authTab === 'signup' ? 'Criar conta' : authTab === 'reset' ? 'Enviar link de recuperação' : 'Entrar'}
              </button>
            </form>

            ${APP_CONFIG.ENABLE_GOOGLE_AUTH && authTab !== 'reset' ? `
              <div class="row" style="gap:10px; color:var(--text-muted); font-size:0.74rem">
                <span style="flex:1; height:1px; background:var(--border)"></span>
                <span>ou</span>
                <span style="flex:1; height:1px; background:var(--border)"></span>
              </div>
              <button type="button" class="btn w-full" id="auth-google-btn" ${busy ? 'disabled' : ''}>
                ${icon('log-in', 15)} Entrar com Google
              </button>
            ` : ''}

            ${authTab === 'reset' ? `
              <button type="button" class="btn btn-ghost btn-sm w-full" data-auth-tab="login">Voltar para login</button>
            ` : ''}

            <div class="divider" style="margin:6px 0"></div>
            <button type="button" class="btn btn-ghost btn-sm w-full" id="auth-use-local">
              Usar apenas neste aparelho (modo local)
            </button>
          `}
        </div>
      </div>
    `;

    container.querySelector('#auth-cancel')?.addEventListener('click', () => onCancel?.());
    container.querySelector('#auth-use-local')?.addEventListener('click', () => onUseLocal?.());

    container.querySelectorAll('[data-auth-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        authTab = btn.dataset.authTab;
        errorMsg = '';
        infoMsg = '';
        draw();
      });
    });

    container.querySelector('#auth-google-btn')?.addEventListener('click', async () => {
      busy = true;
      errorMsg = '';
      draw();
      try {
        await signInWithGoogle();
      } catch (err) {
        errorMsg = mapAuthError(err);
        busy = false;
        draw();
      }
    });

    container.querySelector('#auth-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = container.querySelector('#auth-email')?.value.trim();
      const password = container.querySelector('#auth-password')?.value || '';
      const displayName = container.querySelector('#auth-name')?.value.trim() || '';
      errorMsg = '';
      infoMsg = '';
      busy = true;
      draw();

      try {
        if (authTab === 'reset') {
          await resetPassword(email);
          infoMsg = 'Se este e-mail existir, enviamos um link para redefinir sua senha.';
        } else if (authTab === 'signup') {
          const data = await signUpWithEmail({ email, password, displayName });
          if (data?.session?.user) {
            showToast('Conta criada.');
            onAuthenticated?.(data.session.user);
            return;
          }
          infoMsg = 'Conta criada. Verifique seu e-mail para confirmar o acesso e depois entre.';
          authTab = 'login';
        } else {
          const data = await signInWithEmail({ email, password });
          if (data?.user) {
            showToast('Sessão iniciada.');
            onAuthenticated?.(data.user);
            return;
          }
        }
      } catch (err) {
        errorMsg = mapAuthError(err);
      } finally {
        busy = false;
        draw();
      }
    });
  };

  draw();
}

export function openCloudMigrationModal({ hasRemote, onMerge, onUseRemote, onSkipUpload }) {
  openModal({
    title: 'Enviar progresso local para a nuvem?',
    maxWidth: '460px',
    html: `
      <p class="text-sm text-secondary" style="margin:0 0 16px; line-height:1.55">
        Detectamos progresso salvo neste aparelho.${hasRemote ? ' Sua conta também já possui dados na nuvem.' : ''}
        Escolha como deseja continuar:
      </p>
      <div class="stack-sm">
        <button type="button" class="btn btn-primary w-full" data-mig-merge>
          ${hasRemote ? 'Mesclar local + nuvem (recomendado)' : 'Enviar meu progresso local para a nuvem'}
        </button>
        ${hasRemote ? `<button type="button" class="btn w-full" data-mig-remote>Usar apenas os dados da nuvem</button>` : ''}
        <button type="button" class="btn btn-ghost w-full" data-mig-skip>Manter somente neste aparelho por enquanto</button>
      </div>
    `,
    onMount(root) {
      root.querySelector('[data-mig-merge]')?.addEventListener('click', () => { closeModal(); onMerge?.(); });
      root.querySelector('[data-mig-remote]')?.addEventListener('click', () => { closeModal(); onUseRemote?.(); });
      root.querySelector('[data-mig-skip]')?.addEventListener('click', () => { closeModal(); onSkipUpload?.(); });
    }
  });
}
