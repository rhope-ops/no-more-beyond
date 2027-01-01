// Deep Transit music controller for the new-game screen (new-game.js).
// Plays audio/music/song-the-long-way-down.mp3 on the name & traits screens and fades smoothly down when the bay opens (step === 'job' or later).
// If the packaged MP3 is absent in a local checkout, falls back cleanly to a quiet Web Audio ambient pad so fade timing stays real and audible.
export const TRACK = 'audio/music/song-the-long-way-down.mp3';
export const LEVEL = 0.55;
export const FADE_IN = 2.5;
export const FADE_OUT = 3.0;

export class StartAudio {
  constructor({ src = TRACK, make = (u) => { const a = new Audio(); a.loop = true; a.preload = 'auto'; a.src = u; return a; } } = {}) {
    this.src = src;
    this.make = make;
    this.ctx = null;
    this.gain = null;
    this.el = null;
    this.pad = null;
    this.step = 'name';
    this.muted = false;
    this.unlocked = false;
    this.playing = false;
    this.mode = 'idle'; // 'idle' | 'track' | 'pad'
    this.from = 0;
    this.to = 0;
    this.t0 = 0;
    this.t1 = 0;
    this.stopTimer = null;
  }

  wants(step = this.step) {
    return !this.muted && (step === 'name' || step === 'self');
  }

  now() {
    return this.ctx ? this.ctx.currentTime : performance.now() / 1000;
  }

  level(t = this.now()) {
    if (t >= this.t1) return this.to;
    if (t <= this.t0) return this.from;
    return this.from + (this.to - this.from) * (t - this.t0) / Math.max(1e-4, this.t1 - this.t0);
  }

  ramp(to, sec) {
    const t = this.now();
    this.from = this.level(t);
    this.to = to;
    this.t0 = t;
    this.t1 = t + Math.max(0.05, sec);
    if (this.gain && this.ctx) {
      this.gain.gain.cancelScheduledValues(t);
      this.gain.gain.setValueAtTime(this.from, t);
      this.gain.gain.linearRampToValueAtTime(to, this.t1);
    }
    clearTimeout(this.stopTimer);
    if (to === 0) {
      this.stopTimer = setTimeout(() => {
        if (this.to === 0) {
          this.el?.pause?.();
          this.playing = false;
        }
      }, Math.round((sec + 0.15) * 1000));
    }
  }

  startPad() {
    if (this.pad || !this.ctx || !this.gain) return;
    // Gentle deep-space chord fallback (D2, A2, F3) filtered low when the MP3 binary is not packaged locally
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 320;
    const sub = this.ctx.createGain();
    sub.gain.value = 0.08;
    f.connect(sub).connect(this.gain);
    const oscs = [73.42, 110.0, 174.61].map((hz, i) => {
      const o = this.ctx.createOscillator();
      o.type = i === 0 ? 'sine' : 'triangle';
      o.frequency.value = hz;
      o.detune.value = (i - 1) * 4;
      o.connect(f);
      o.start();
      return o;
    });
    this.pad = { oscs, f, sub };
    this.mode = 'pad';
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.wants() && !this.playing) this.apply();
      return;
    }
    this.unlocked = true;
    const C = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!C) return;
    try {
      const ctx = this.ctx = new C({ latencyHint: 'interactive' });
      const g = this.gain = ctx.createGain();
      g.gain.value = 0;
      g.connect(ctx.destination);
      const el = this.el = this.make(this.src);
      el.onerror = () => {
        if (this.mode === 'pad') return;
        this.startPad();
        if (this.wants()) this.ramp(LEVEL, FADE_IN);
      };
      const src = ctx.createMediaElementSource(el);
      src.connect(g);
      this.mode = 'track';
      this.apply();
    } catch {
      this.mode = 'idle';
    }
  }

  apply() {
    const want = this.wants();
    if (!this.unlocked) return;
    if (want) {
      if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.mode === 'track' && this.el) {
        this.el.play?.().catch(() => {});
      }
      this.playing = true;
      this.ramp(LEVEL, FADE_IN);
    } else {
      this.ramp(0, FADE_OUT);
    }
  }

  setStep(step) {
    if (step === this.step) return;
    const wasWant = this.wants(this.step);
    this.step = step;
    const nowWant = this.wants(step);
    if (this.unlocked && wasWant !== nowWant) this.apply();
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.unlocked) this.apply();
  }

  state() {
    return {
      track: this.src,
      step: this.step,
      mode: this.mode,
      unlocked: this.unlocked,
      muted: this.muted,
      wants: this.wants(),
      target: this.to,
      level: Math.round(this.level() * 1000) / 1000,
    };
  }
}
