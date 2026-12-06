// Tiny WebAudio bleeps, generated in code — no sound files. The audio context is created
// lazily on the first user gesture (or the first sound request), so a quiet page stays quiet
// until the player starts, and M mutes everything.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, seconds, type, gainValue, when = 0) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainValue, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    unlock() {
      ensure();
    },
    survey() {
      tone(660, 0.16, 'sine', 0.12);
      tone(990, 0.22, 'sine', 0.1, 0.1);
    },
    hit() {
      tone(110, 0.25, 'triangle', 0.16);
    },
    refuel() {
      tone(440, 0.12, 'sine', 0.08);
      tone(587, 0.14, 'sine', 0.08, 0.09);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'sine', 0.11, i * 0.13));
    },
    lost() {
      tone(220, 0.5, 'sawtooth', 0.08);
      tone(147, 0.7, 'sawtooth', 0.07, 0.2);
    },
  };
}
