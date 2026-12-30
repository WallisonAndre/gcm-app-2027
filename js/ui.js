/**
 * Helpers de UI: sanitização XSS, formatação BR, modais, toasts, clipboard e SVG sóbrios.
 */
import { icon } from './icons.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getInitials(name) {
  const clean = String(name || 'GC').trim().replace(/[^a-zA-ZÀ-ÿ0-9\s]/g, '');
  if (!clean) return 'GC';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

export function renderSkeletonRows(count = 3) {
  return `<div class="stack-sm" aria-hidden="true">${
    Array.from({ length: count }).map(() => `<div class="skeleton-row"></div>`).join('')
  }</div>`;
}

/**
 * Parser Markdown restrito e seguro contra XSS.
 * Escapa TODO HTML primeiro e so permite negrito, codigo inline, citacao e listas.
 */
export function renderSafeMarkdown(text) {
  const escaped = escapeHtml(text || '');
  const inline = (line) => line
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code class="md-code">$1</code>');

  const lines = escaped.split(/\r?\n/);
  const out = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) { out.push('</ul>'); inUl = false; }
    if (inOl) { out.push('</ol>'); inOl = false; }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      closeLists();
      continue;
    }
    if (trimmed.startsWith('&gt; ')) {
      closeLists();
      out.push(`<blockquote class="md-quote">${inline(trimmed.slice(5))}</blockquote>`);
    } else if (/^[-*]\s+/.test(trimmed)) {
      if (inOl) { out.push('</ol>'); inOl = false; }
      if (!inUl) { out.push('<ul class="md-list">'); inUl = true; }
      out.push(`<li>${inline(trimmed.replace(/^[-*]\s+/, ''))}</li>`);
    } else if (/^\d+\.\s+/.test(trimmed)) {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (!inOl) { out.push('<ol class="md-list">'); inOl = true; }
      out.push(`<li>${inline(trimmed.replace(/^\d+\.\s+/, ''))}</li>`);
    } else if (/^#{1,3}\s+/.test(trimmed)) {
      closeLists();
      out.push(`<div class="md-heading">${inline(trimmed.replace(/^#{1,3}\s+/, ''))}</div>`);
    } else {
      closeLists();
      out.push(`<p>${inline(trimmed)}</p>`);
    }
  }
  closeLists();
  return `<div class="md-content">${out.join('')}</div>`;
}

export function formatCurrencyBRL(value) {
  const num = Number(value || 0);
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function formatDateBR(isoStr) {
  if (!isoStr) return '-';
  const parts = String(isoStr).slice(0, 10).split('-');
  if (parts.length !== 3) return isoStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatMinutesHuman(mins) {
  const m = Math.max(0, Math.round(Number(mins || 0)));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r}m`;
  if (r === 0) return `${h}h`;
  return `${h}h ${r}m`;
}

export function formatTimerClock(totalSeconds) {
  const s = Math.max(0, Math.floor(Number(totalSeconds || 0)));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  if (hh > 0) {
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) {
    return false;
  }
}

export function showToast(message, type = 'ok') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const norm = type === 'success' ? 'ok' : type === 'error' ? 'err' : type === 'warn' ? 'warn' : 'info';
  const el = document.createElement('div');
  el.className = `toast toast-${norm}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 220);
  }, 2600);
}

let activeModalClose = null;

export function closeModal() {
  const backdrop = document.getElementById('modal-backdrop');
  if (!backdrop) return;
  backdrop.classList.add('hidden');
  backdrop.innerHTML = '';
  if (typeof activeModalClose === 'function') {
    const fn = activeModalClose;
    activeModalClose = null;
    fn();
  }
}

export function openModal({ title, html, maxWidth = '520px', onMount = null, onClose = null }) {
  const backdrop = document.getElementById('modal-backdrop');
  if (!backdrop) return;
  activeModalClose = onClose;
  backdrop.innerHTML = `
    <div class="modal-box" style="max-width:${maxWidth}" role="dialog" aria-modal="true">
      <div class="modal-head">
        <h3 class="modal-title">${escapeHtml(title)}</h3>
        <button type="button" class="btn btn-icon btn-ghost" data-modal-close aria-label="Fechar">${icon('x', 16)}</button>
      </div>
      <div class="modal-body">${html}</div>
    </div>
  `;
  backdrop.classList.remove('hidden');

  backdrop.querySelector('[data-modal-close]')?.addEventListener('click', closeModal);
  backdrop.onclick = (e) => {
    if (e.target === backdrop) closeModal();
  };
  if (typeof onMount === 'function') onMount(backdrop);
}

export function confirmDialog({ title, message, confirmLabel = 'Confirmar', danger = false, onConfirm }) {
  openModal({
    title,
    maxWidth: '400px',
    html: `
      <p class="text-sm text-secondary" style="margin:0 0 20px; line-height:1.5">${escapeHtml(message)}</p>
      <div class="row" style="justify-content:flex-end; gap:8px">
        <button type="button" class="btn" data-cancel-confirm>Cancelar</button>
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-accept-confirm>${escapeHtml(confirmLabel)}</button>
      </div>
    `,
    onMount(root) {
      root.querySelector('[data-cancel-confirm]')?.addEventListener('click', closeModal);
      root.querySelector('[data-accept-confirm]')?.addEventListener('click', () => {
        closeModal();
        if (onConfirm) onConfirm();
      });
    }
  });
}

export function renderEvolutionLineSVG(logs, target, unit) {
  const w = 560;
  const h = 180;
  const padL = 44;
  const padR = 20;
  const padT = 20;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date)).slice(-12);
  if (sorted.length === 0) {
    return `<div class="empty-state">Registre pelo menos um treino deste exercício para visualizar a evolução.</div>`;
  }

  const values = sorted.map((l) => Number(l.value || 0));
  const maxVal = Math.max(target * 1.15, ...values, 1);
  const minVal = Math.max(0, Math.min(target * 0.4, ...values) * 0.85);
  const range = Math.max(1, maxVal - minVal);

  const yPos = (v) => padT + plotH - ((v - minVal) / range) * plotH;
  const xPos = (i) => sorted.length === 1 ? padL + plotW / 2 : padL + (i / (sorted.length - 1)) * plotW;

  const targetY = yPos(target);
  const points = sorted.map((l, i) => `${xPos(i).toFixed(1)},${yPos(l.value).toFixed(1)}`).join(' ');

  return `
    <svg class="taf-chart-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Evolução TAF">
      <line x1="${padL}" y1="${padT}" x2="${w - padR}" y2="${padT}" stroke="var(--border)" stroke-width="1"/>
      <line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}" stroke="var(--border-strong)" stroke-width="1"/>
      <line x1="${padL}" y1="${targetY.toFixed(1)}" x2="${w - padR}" y2="${targetY.toFixed(1)}"
        stroke="var(--status-ok)" stroke-width="1" stroke-dasharray="4 4"/>
      <text x="${padL + 4}" y="${Math.max(12, targetY - 5).toFixed(1)}" fill="var(--status-ok)" font-size="10" font-family="var(--font-mono)">
        Meta ${target}${unit}
      </text>
      ${sorted.length > 1 ? `<polyline points="${points}" fill="none" stroke="var(--accent)" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
      ${sorted.map((l, i) => {
        const cx = xPos(i).toFixed(1);
        const cy = yPos(l.value).toFixed(1);
        const color = Number(l.value) >= target ? 'var(--status-ok)' : 'var(--accent)';
        const dateShort = l.date.slice(5).split('-').reverse().join('/');
        return `
          <circle cx="${cx}" cy="${cy}" r="3.5" fill="${color}" stroke="var(--bg-surface)" stroke-width="1.5"/>
          <text x="${cx}" y="${Math.max(11, yPos(l.value) - 8).toFixed(1)}" text-anchor="middle" fill="var(--text-primary)" font-size="10" font-family="var(--font-mono)">${l.value}</text>
          <text x="${cx}" y="${h - 9}" text-anchor="middle" fill="var(--text-muted)" font-size="9.5" font-family="var(--font-mono)">${dateShort}</text>
        `;
      }).join('')}
      <text x="${padL - 8}" y="${padT + 4}" text-anchor="end" fill="var(--text-muted)" font-size="9.5" font-family="var(--font-mono)">${Math.round(maxVal)}</text>
      <text x="${padL - 8}" y="${padT + plotH + 3}" text-anchor="end" fill="var(--text-muted)" font-size="9.5" font-family="var(--font-mono)">${Math.round(minVal)}</text>
    </svg>
  `;
}
