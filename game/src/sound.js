// Synthesised sound, no audio files: a low boom for the cannons, a wooden
// crack for hits, a coin chime for pickups, and a soft wind-and-waves bed
// that follows the wind speed. Everything is guarded so a silent or
// headless environment never throws.

export function createSound() {
  let ctx = null;
  let master = null;
  let windGain = null;
  let windSource = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (started) return Boolean(ctx);
    started = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      // Looping filtered noise: the wind bed, gain follows wind speed.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      windSource = ctx.createBufferSource();
      windSource.buffer = buf;
      windSource.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      windGain = ctx.createGain();
      windGain.gain.value = 0.0;
      windSource.connect(filter);
      filter.connect(windGain);
      windGain.connect(master);
      windSource.start();
    } catch {
      ctx = null;
    }
    return Boolean(ctx);
  }

  function noiseBurst(dur, freq, gainValue) {
    if (!ctx || muted) return;
    try {
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = gainValue;
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start();
    } catch { /* sound is decoration, never a crash */ }
  }

  function tone(freq, dur, gainValue, type = 'sine', slideTo = null) {
    if (!ctx || muted) return;
    try {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainValue, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(g);
      g.connect(master);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch { /* sound is decoration, never a crash */ }
  }

  return {
    /** Call on the first user gesture; also resumes a suspended context. */
    unlock() {
      if (ensure() && ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    boom() {
      this.unlock();
      tone(58, 0.7, 0.9, 'sine', 32);
      noiseBurst(0.35, 420, 0.5);
    },
    hit() {
      this.unlock();
      noiseBurst(0.12, 1800, 0.4);
      tone(180, 0.12, 0.25, 'triangle', 90);
    },
    coin() {
      this.unlock();
      tone(880, 0.12, 0.22);
      setTimeout(() => tone(1318, 0.18, 0.2), 70);
    },
    splash() {
      this.unlock();
      noiseBurst(0.2, 900, 0.18);
    },
    sink() {
      this.unlock();
      tone(120, 1.1, 0.4, 'sine', 40);
      noiseBurst(0.8, 300, 0.3);
    },
    /** Wind bed volume follows wind speed (0..1). */
    setWind(level) {
      if (!ctx || !windGain) return;
      try {
        windGain.gain.setTargetAtTime(muted ? 0 : 0.015 + level * 0.05, ctx.currentTime, 0.4);
      } catch { /* ignore */ }
    },
    toggleMute() {
      muted = !muted;
      if (master && ctx) {
        try { master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.05); } catch { /* ignore */ }
      }
      return muted;
    },
    isMuted() { return muted; },
  };
}
