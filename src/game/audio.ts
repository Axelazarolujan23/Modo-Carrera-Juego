let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playWhistle(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(2480, now);
  osc.frequency.exponentialRampToValueAtTime(2620, now + 0.06);
  osc.frequency.setValueAtTime(2460, now + 0.14);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.045, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.25);
}

export function playGoalChime(enabled: boolean, isUserGoal: boolean): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = isUserGoal ? [523.25, 659.25, 783.99] : [392.0, 311.13];

  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isUserGoal ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, now + i * 0.065);

    gain.gain.setValueAtTime(0.0001, now + i * 0.065);
    gain.gain.linearRampToValueAtTime(0.04, now + i * 0.065 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.065 + 0.24);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.065);
    osc.stop(now + i * 0.065 + 0.26);
  });
}

export function playClick(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(640, now);
  osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.025, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.055);
}

export function playFullTimeTone(enabled: boolean, outcome: 'V' | 'E' | 'D'): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const chord =
    outcome === 'V' ? [440, 554.37, 659.25] :
    outcome === 'E' ? [392, 493.88] :
    [293.66, 261.63];

  chord.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.055);

    gain.gain.setValueAtTime(0.0001, now + idx * 0.055);
    gain.gain.linearRampToValueAtTime(0.035, now + idx * 0.055 + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 0.45);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.055);
    osc.stop(now + idx * 0.055 + 0.48);
  });
}
