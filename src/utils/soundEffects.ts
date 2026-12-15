// Lightweight Web Audio API sound effect synthesizer for mobile-app feedback
// Requires zero external audio assets and gracefully no-ops when muted or unavailable.

let sharedAudioCtx: AudioContext | null = null;
let globalMuted = false;

export function setSoundEffectsMuted(muted: boolean): void {
  globalMuted = muted;
}

export function isSoundEffectsMuted(): boolean {
  return globalMuted;
}

function getAudioContext(): AudioContext | null {
  if (globalMuted || typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // Ignore autoplay lock errors before user interaction
    });
  }
  return sharedAudioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  options?: {
    type?: OscillatorType;
    gain?: number;
    delaySec?: number;
    endFreq?: number;
  }
) {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const startAt = ctx.currentTime + (options?.delaySec ?? 0);
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.type = options?.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, startAt);
    if (options?.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(
        options.endFreq,
        startAt + durationSec
      );
    }

    const peak = options?.gain ?? 0.08;
    gainNode.gain.setValueAtTime(0.0001, startAt);
    gainNode.gain.exponentialRampToValueAtTime(peak, startAt + 0.015);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start(startAt);
    osc.stop(startAt + durationSec + 0.02);
  } catch {
    // Ignore audio context edge cases
  }
}

export function playTapSound(): void {
  playTone(540, 0.06, { type: 'sine', gain: 0.05, endFreq: 680 });
}

export function playPageTurnSound(): void {
  playTone(440, 0.09, { type: 'triangle', gain: 0.055, endFreq: 660 });
  playTone(660, 0.09, { type: 'sine', gain: 0.04, delaySec: 0.045, endFreq: 880 });
}

export function playCorrectSound(): void {
  playTone(523.25, 0.11, { type: 'triangle', gain: 0.08 });
  playTone(659.25, 0.12, { type: 'triangle', gain: 0.08, delaySec: 0.08 });
  playTone(783.99, 0.18, { type: 'sine', gain: 0.09, delaySec: 0.16 });
}

export function playWrongSound(): void {
  playTone(240, 0.13, { type: 'sawtooth', gain: 0.035, endFreq: 190 });
  playTone(195, 0.16, { type: 'sawtooth', gain: 0.035, delaySec: 0.11, endFreq: 155 });
}

export function playUnlockSound(): void {
  playTone(587.33, 0.1, { type: 'triangle', gain: 0.07 });
  playTone(739.99, 0.1, { type: 'triangle', gain: 0.07, delaySec: 0.07 });
  playTone(880, 0.12, { type: 'sine', gain: 0.07, delaySec: 0.14 });
  playTone(1174.66, 0.22, { type: 'sine', gain: 0.08, delaySec: 0.21 });
}

export function playCelebrationSound(): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, idx === notes.length - 1 ? 0.36 : 0.14, {
      type: 'triangle',
      gain: 0.085,
      delaySec: idx * 0.09,
    });
  });
}
