export type WorkoutCueType = 'work' | 'rest' | 'tick' | 'complete';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  gainPeak: number
): void {
  const start = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

export function playWorkoutCue(cue: WorkoutCueType, enabled: boolean): void {
  if (!enabled) return;

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      if (cue === 'work') navigator.vibrate([45, 30, 45]);
      else if (cue === 'rest') navigator.vibrate(60);
      else if (cue === 'complete') navigator.vibrate([60, 40, 60, 40, 120]);
    }
  } catch {
    // Ignore unsupported vibration
  }

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (cue === 'tick') {
      scheduleTone(ctx, 660, 0, 0.07, 0.08);
    } else if (cue === 'work') {
      scheduleTone(ctx, 523.25, 0, 0.12, 0.14);
      scheduleTone(ctx, 783.99, 0.11, 0.18, 0.16);
    } else if (cue === 'rest') {
      scheduleTone(ctx, 587.33, 0, 0.14, 0.13);
      scheduleTone(ctx, 440.0, 0.12, 0.2, 0.12);
    } else if (cue === 'complete') {
      scheduleTone(ctx, 523.25, 0, 0.12, 0.14);
      scheduleTone(ctx, 659.25, 0.11, 0.12, 0.15);
      scheduleTone(ctx, 783.99, 0.22, 0.26, 0.18);
    }
  } catch {
    // Ignore audio context autoplay restrictions cleanly
  }
}
