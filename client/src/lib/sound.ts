export type SoundEffect =
  | 'move'
  | 'capture'
  | 'check'
  | 'castle'
  | 'promote'
  | 'gameOver';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  durationSec: number,
  type: OscillatorType,
  gainPeak: number,
  delaySec = 0,
): void {
  const start = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationSec + 0.01);
}

export function playSound(effect: SoundEffect, muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  switch (effect) {
    case 'move':
      playTone(ctx, 260, 0.06, 'triangle', 0.14);
      break;
    case 'capture':
      playTone(ctx, 180, 0.08, 'sawtooth', 0.16);
      playTone(ctx, 110, 0.07, 'triangle', 0.12, 0.02);
      break;
    case 'castle':
      playTone(ctx, 260, 0.06, 'triangle', 0.13);
      playTone(ctx, 330, 0.07, 'triangle', 0.13, 0.07);
      break;
    case 'promote':
      playTone(ctx, 440, 0.08, 'sine', 0.14);
      playTone(ctx, 660, 0.12, 'sine', 0.14, 0.07);
      break;
    case 'check':
      playTone(ctx, 520, 0.09, 'square', 0.1);
      playTone(ctx, 660, 0.12, 'square', 0.1, 0.06);
      break;
    case 'gameOver':
      playTone(ctx, 440, 0.12, 'triangle', 0.15);
      playTone(ctx, 349, 0.12, 'triangle', 0.15, 0.11);
      playTone(ctx, 262, 0.22, 'triangle', 0.15, 0.22);
      break;
  }
}
