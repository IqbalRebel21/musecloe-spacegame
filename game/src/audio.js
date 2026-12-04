// WebAudio synth: every sound is generated, no files. Created after first gesture.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let noiseBuf = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp); comp.connect(ctx.destination);
      const len = ctx.sampleRate * 0.5;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) d[i] = Math.random() * 2 - 1;
    } catch { ctx = null; }
    return !!ctx;
  }
  function tone(f0, f1, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, freq, vol, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.playbackRate.value = 0.7 + Math.random() * 0.6;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random() * 0.3, dur + 0.05);
  }
  const j = () => 1 + (Math.random() - 0.5) * 0.1; // ±5% pitch variation
  return {
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    click() { tone(660 * j(), 660 * j(), 0.07, 'triangle', 0.12); },
    thrust() { noise(0.09, 900, 0.05); },
    scanTick() { tone(1180 * j(), 1180 * j(), 0.05, 'sine', 0.06); },
    charted() { [523, 659, 784, 1047].forEach((f, i) => tone(f * j(), f * j(), 0.14, 'triangle', 0.14, i * 0.09)); },
    cell() { tone(880 * j(), 1320 * j(), 0.1, 'sine', 0.14); tone(1320 * j(), 1760 * j(), 0.12, 'sine', 0.1, 0.08); },
    hit() { noise(0.16, 500, 0.3); tone(150, 60, 0.18, 'sawtooth', 0.2); },
    win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.15, i * 0.12)); },
    lose() { tone(400, 70, 0.6, 'sawtooth', 0.16); noise(0.5, 300, 0.12); },
  };
}
