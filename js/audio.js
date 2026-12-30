/**
 * Sintetizador de avisos sonoros discretos (Web Audio API — zero arquivos externos)
 */
import { getState } from './state.js';

let audioCtx = null;

function getCtx() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(freq, duration = 0.25, volume = 0.1, delay = 0, type = 'sine') {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playChime(kind = 'phase') {
  const state = getState();
  if (!state.settings?.soundEnabled) return;
  try {
    if (kind === 'tick') {
      tone(520, 0.09, 0.07, 0, 'triangle');
    } else if (kind === 'countdown') {
      tone(440, 0.14, 0.1, 0, 'sine');
    } else if (kind === 'start') {
      tone(660, 0.18, 0.12, 0, 'sine');
      tone(880, 0.28, 0.12, 0.16, 'sine');
    } else if (kind === 'halfway') {
      tone(587.33, 0.18, 0.1, 0, 'triangle');
      tone(587.33, 0.22, 0.1, 0.22, 'triangle');
    } else if (kind === 'complete') {
      tone(523.25, 0.2, 0.12, 0, 'sine');
      tone(659.25, 0.2, 0.12, 0.18, 'sine');
      tone(783.99, 0.45, 0.14, 0.36, 'sine');
    } else {
      tone(660, 0.32, 0.11, 0, 'sine');
    }
  } catch (e) {
    // Audio silently skipped if blocked by browser autoplay policy
  }
}
