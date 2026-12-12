// 100% Pure-Code Procedural Web Audio Engine for No More Beyond.
// Signal chain: DynamicsCompressorNode soft-limiter + deterministic 2.2 s stereo
// ConvolverNode reverb + cached procedural noise pool (white, 7-pole pink loop,
// sheared crackle) + 5-phase adaptive generative score + continuous Solar Storm bed
// + 4-band log-scaled zoom-reactive 1->100k+ Swarm Chorus + 28 sample-accurate,
// rate-limited, voice-capped (<= 14) procedural SFX & 19-event sim router.
// Standalone ES module (zero external imports, zero external assets, zero timer callbacks).

const AUDIO_PREFS_KEY = 'nmb-audio-prefs-v1';
const AUDIO_EPS = 0.0001;
const AUDIO_MAX_SFX_VOICES = 14;
const GAME_ACOUSTIC_RAMP_SEC = 0.03; // R73: 30 ms gain ramps for M2.5 acoustic cues and tab-blur fade
const AUDIO_NORMAL_VOICE_CAP = 11;
const AUDIO_LOW_VOICE_CAP = 8;
const AUDIO_MAX_MUSIC_VOICES = 20;

const AUDIO_DEFAULT_MASTER = 1.0;
const AUDIO_DEFAULT_MUSIC = 0.75;
const AUDIO_DEFAULT_SFX = 0.85;

const AUDIO_OUT_NORMAL = 0;
const AUDIO_OUT_INSIGHT = 1;
const AUDIO_OUT_REVELATION = 2;
const AUDIO_OUT_ANOMALY = 3;
const AUDIO_OUT_ABERRATION = 4;

const AUDIO_BUS_TRIM = Object.freeze({
  master: 0.42,
  music: 0.65,
  swarm: 0.58,
  sfx: 0.80,
  sfxWet: 0.65,
  musicSend: 0.44,
  swarmSend: 0.36
});

const AUDIO_BATTLE_ACCENTS = Object.freeze([1.0, 0.0, 0.72, 0.92, 0.0, 0.75, 0.45, 0.80]);
const AUDIO_UI_CLICK_FREQS = Object.freeze([480, 560, 680, 820, 960, 1100, 1240]);
const AUDIO_PING_DIAL_FREQS = Object.freeze([330.0, 440.0, 587.33]);
const AUDIO_PING_LOCK_FREQS = Object.freeze([293.66, 392.0, 523.25]);
const AUDIO_REP_TIER_FREQS = Object.freeze([440.0, 493.88, 554.37, 659.25, 739.99]);
const AUDIO_HARVEST_FREQS = Object.freeze([520.0, 440.0, 370.0, 311.13, 261.63]);

const AUDIO_SWARM_SCALES = Object.freeze({
  band1: Object.freeze([440.0, 554.37, 659.25, 880.0]),
  band2: Object.freeze([440.0, 493.88, 554.37, 659.25, 739.99, 880.0]),
  band3: Object.freeze([659.25, 739.99, 880.0, 987.77, 1108.73, 1318.51]),
  band4: Object.freeze([880.0, 987.77, 1108.73, 1318.51]),
  battle: Object.freeze([293.66, 311.13, 349.23, 440.0, 466.16, 587.33])
});

const AUDIO_PHASES = Object.freeze({
  arrival: Object.freeze({
    cadence: 7.0,
    overlap: 1.24,
    padVol: 0.165,
    padWave: 'triangle',
    detuneCents: 8,
    filterLo: 600,
    filterHi: 1380,
    filterQ: 0.7,
    atkFrac: 0.38,
    panSpread: 0.55,
    reverbWet: 0.58,
    droneF1: 55.0,
    droneF2: 82.41,
    droneCutBase: 220,
    droneCutZoom: 280,
    droneGain: 0.18,
    chords: Object.freeze([
      Object.freeze([110.0, 164.81, 220.0, 329.63]),
      Object.freeze([98.0, 146.83, 220.0, 293.66])
    ]),
    shimmerNotes: Object.freeze([659.25, 880.0, 987.77, 1318.51])
  }),
  contemplation: Object.freeze({
    cadence: 5.5,
    overlap: 1.18,
    padVol: 0.155,
    padWave: 'sine',
    detuneCents: 5,
    filterLo: 850,
    filterHi: 1520,
    filterQ: 0.85,
    atkFrac: 0.16,
    panSpread: 0.42,
    reverbWet: 0.48,
    droneF1: 65.41,
    droneF2: 98.0,
    droneCutBase: 165,
    droneCutZoom: 110,
    droneGain: 0.16,
    chords: Object.freeze([
      Object.freeze([146.83, 196.0, 261.63, 329.63]),
      Object.freeze([130.81, 196.0, 246.94, 329.63])
    ]),
    subPulseNotes: Object.freeze([65.41, 73.42]),
    bellNotes: Object.freeze([523.25, 587.33, 659.25, 783.99])
  }),
  accumulation: Object.freeze({
    cadence: 5.0,
    overlap: 1.18,
    padVol: 0.155,
    padWave: 'triangle',
    detuneCents: 6.5,
    filterLo: 700,
    filterHi: 1480,
    filterQ: 0.8,
    atkFrac: 0.30,
    panSpread: 0.48,
    reverbWet: 0.45,
    droneF1: 55.0,
    droneF2: 82.41,
    droneCutBase: 185,
    droneCutZoom: 310,
    droneGain: 0.18,
    chords: Object.freeze([
      Object.freeze([110.0, 220.0, 277.18, 329.63, 415.30]),
      Object.freeze([98.0, 196.0, 246.94, 329.63, 392.0]),
      Object.freeze([87.31, 174.61, 220.0, 246.94, 329.63]),
      Object.freeze([82.41, 164.81, 246.94, 329.63, 493.88])
    ]),
    arpScale: Object.freeze([440.0, 493.88, 554.37, 659.25, 739.99, 880.0, 987.77])
  }),
  battle: Object.freeze({
    cadence: 3.5,
    overlap: 1.12,
    padVol: 0.165,
    padWave: 'sawtooth',
    detuneCents: 9,
    filterLo: 820,
    filterHi: 2050,
    filterQ: 1.6,
    atkFrac: 0.18,
    panSpread: 0.40,
    reverbWet: 0.34,
    droneF1: 73.42,
    droneF2: 110.0,
    droneCutBase: 260,
    droneCutZoom: 200,
    droneGain: 0.19,
    chords: Object.freeze([
      Object.freeze([146.83, 174.61, 220.0, 293.66]),
      Object.freeze([155.56, 196.0, 233.08, 311.13]),
      Object.freeze([130.81, 155.56, 196.0, 261.63]),
      Object.freeze([110.0, 146.83, 174.61, 220.0])
    ]),
    ostinatoBass: Object.freeze([73.42, 73.42, 77.78, 73.42, 65.41, 73.42, 110.0, 77.78])
  }),
  recession: Object.freeze({
    cadence: 3.8,
    overlap: 1.16,
    padVol: 0.155,
    padWave: 'triangle',
    detuneCents: 6,
    filterLo: 440,
    filterHi: 1120,
    filterQ: 0.9,
    atkFrac: 0.26,
    panSpread: 0.46,
    reverbWet: 0.50,
    droneF1: 61.74,
    droneF2: 82.41,
    droneCutBase: 175,
    droneCutZoom: 80,
    droneGain: 0.15,
    chords: Object.freeze([
      Object.freeze([164.81, 196.0, 246.94, 369.99]),
      Object.freeze([146.83, 196.0, 246.94, 293.66]),
      Object.freeze([130.81, 164.81, 196.0, 246.94])
    ]),
    twilightMotif: Object.freeze([493.88, 392.0, 329.63, 293.66])
  }),
  introspection: Object.freeze({
    cadence: 6.8,
    overlap: 1.26,
    padVol: 0.170,
    padWave: 'sine',
    detuneCents: 5,
    filterLo: 420,
    filterHi: 920,
    filterQ: 0.65,
    atkFrac: 0.40,
    panSpread: 0.58,
    reverbWet: 0.62,
    droneF1: 61.74,
    droneF2: 82.41,
    droneCutBase: 140,
    droneCutZoom: 0,
    droneGain: 0.14,
    chords: Object.freeze([
      Object.freeze([196.0, 246.94, 293.66, 369.99]),
      Object.freeze([164.81, 220.0, 246.94, 329.63])
    ]),
    sanctuaryNotes: Object.freeze([739.99, 659.25, 587.33, 493.88])
  })
});

function _audFinite(v, fallback) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : fallback;
  if (typeof v === 'string') {
    const s = v.trim();
    if (!s) return fallback;
    const n = Number(s);
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}

function _audClamp(v, lo, hi, fallback = lo) {
  const n = _audFinite(v, fallback);
  return n < lo ? lo : (n > hi ? hi : n);
}

function _audBool(v, fallback = false) {
  if (typeof v === 'boolean') return v;
  if (v === 1 || v === '1') return true;
  if (v === 0 || v === '0') return false;
  if (typeof v === 'string') {
    const s = v.trim().toLowerCase();
    if (s === 'true') return true;
    if (s === 'false') return false;
  }
  return fallback;
}

function _audSmoothstep(e0, e1, x) {
  const denom = Math.max(1e-6, e1 - e0);
  const t = _audClamp((x - e0) / denom, 0, 1, 0);
  return t * t * (3 - 2 * t);
}

function _audSafePromise(p) {
  if (p && typeof p.catch === 'function') {
    p.catch(() => {});
  }
}

function _audSafeMethodCall(obj, methodName) {
  try {
    if (obj && typeof obj[methodName] === 'function') {
      _audSafePromise(obj[methodName]());
    }
  } catch (_) {
    // Ignore synchronous host errors from resume/suspend/close
  }
}

function _audParseOutcome(raw, fallback = AUDIO_OUT_NORMAL) {
  if (typeof raw === 'string') {
    const s = raw.trim().toLowerCase();
    if (s === 'normal') return AUDIO_OUT_NORMAL;
    if (s === 'insight') return AUDIO_OUT_INSIGHT;
    if (s === 'revelation') return AUDIO_OUT_REVELATION;
    if (s === 'anomaly') return AUDIO_OUT_ANOMALY;
    if (s === 'aberration') return AUDIO_OUT_ABERRATION;
  }
  const n = _audFinite(raw, NaN);
  if (Number.isFinite(n)) {
    return _audClamp(Math.round(n), AUDIO_OUT_NORMAL, AUDIO_OUT_ABERRATION, fallback);
  }
  return fallback;
}

function _audSetVal(param, val, t) {
  if (!param) return;
  const v = _audFinite(val, 0);
  const at = Math.max(0, _audFinite(t, 0));
  if (typeof param.setValueAtTime === 'function') param.setValueAtTime(v, at);
  else param.value = v;
}

function _audLinearRamp(param, val, t) {
  if (!param) return;
  const v = _audFinite(val, 0);
  const at = Math.max(0, _audFinite(t, 0));
  if (typeof param.linearRampToValueAtTime === 'function') param.linearRampToValueAtTime(v, at);
  else param.value = v;
}

function _audExpRamp(param, val, t) {
  if (!param) return;
  const v = Math.max(AUDIO_EPS, _audFinite(val, AUDIO_EPS));
  const at = Math.max(0, _audFinite(t, 0));
  if (typeof param.exponentialRampToValueAtTime === 'function') param.exponentialRampToValueAtTime(v, at);
  else param.value = v;
}

function _audSetTarget(param, val, t, tau) {
  if (!param) return;
  const v = _audFinite(val, 0);
  const at = Math.max(0, _audFinite(t, 0));
  const tc = Math.max(0.005, _audFinite(tau, 0.05));
  if (typeof param.setTargetAtTime === 'function') param.setTargetAtTime(v, at, tc);
  else param.value = v;
}

function _audResolveMusicPhase(phase, inCombat, inRecession) {
  if (phase === 'intro' || phase === 'arrival') return 'arrival';
  if (phase === 'contemplation') return 'contemplation';
  if (phase === 'battle') return 'battle';
  if (phase === 'recession') return 'recession';
  if (phase === 'introspection' || phase === 'victory' || phase === 'core_reset') return 'introspection';
  if (phase === 'accumulation' && inRecession) return 'recession';
  if (phase === 'accumulation' && inCombat) return 'battle';
  return 'accumulation';
}

function _audResolveAudioContext() {
  try {
    if (typeof window !== 'undefined' && window) {
      try {
        const wAC = window.AudioContext;
        if (typeof wAC === 'function') return wAC;
      } catch (_) {
        // Blocked window.AudioContext getter
      }
      try {
        const wWebkitAC = window.webkitAudioContext;
        if (typeof wWebkitAC === 'function') return wWebkitAC;
      } catch (_) {
        // Blocked window.webkitAudioContext getter
      }
    }
  } catch (_) {
    // Sandboxed or inaccessible window
  }
  try {
    if (typeof globalThis !== 'undefined' && globalThis) {
      try {
        const gAC = globalThis.AudioContext;
        if (typeof gAC === 'function') return gAC;
      } catch (_) {
        // Blocked globalThis.AudioContext getter
      }
      try {
        const gWebkitAC = globalThis.webkitAudioContext;
        if (typeof gWebkitAC === 'function') return gWebkitAC;
      } catch (_) {
        // Blocked globalThis.webkitAudioContext getter
      }
    }
  } catch (_) {
    // Sandboxed or inaccessible globalThis
  }
  return null;
}

export class NMBAudio {
  constructor() {
    this.ctx = null;
    this.unlocked = false;

    this._muted = false;
    this._suspended = false;
    this._masterVolume = AUDIO_DEFAULT_MASTER;
    this._musicVolume = AUDIO_DEFAULT_MUSIC;
    this._sfxVolume = AUDIO_DEFAULT_SFX;

    // Private deterministic LCG PRNG so audio never perturbs global RNG state
    this._rng = 0x6A09E667;

    // Inspectable node & buffer handles
    this._resetNodeHandles();

    // Soundscape state & telemetry
    this.currentMusicPhase = 'arrival';
    this.currentScaleBand = 1;
    this.currentScaleNorm = 0;
    this.lastZoom = 0.2;
    this.reverbMode = 'none';

    this._lastLogicalProbes = 1;
    this._lastStormLevel = 0;
    this._recessionElapsed = 0;
    this._lastClockTime = 0;

    // Music phrase timers
    this._musicTimer = 0.08;
    this._subPulseTimer = 0.25;
    this._arpTimer = 0.45;
    this._ostinatoTimer = 0.15;
    this._grainTimer = 0.35;
    this._twilightPulseTimer = 0.30;
    this._chordIdx = 0;
    this._stepIdx = 0;
    this._beatCount = 0;

    // Deterministic ctx.currentTime rate-limiting & voice pools
    this._cooldowns = new Map();
    this._activeVoices = [];
    this._activeMusicVoices = [];
    this._eventGainScale = 1.0;
    // R73 Spatial Acoustic Ecology (M2.5): reverb wet multiplier and on/off flag (1.0 / false = legacy sound)
    this._acousticWetMult = 1.0;
    this._acousticsActive = false;

    this._loadPrefs();
  }

  _resetNodeHandles() {
    this.master = null;
    this.masterGain = null;
    this.compressor = null;
    this.reverb = null;
    this.reverbSend = null;
    this.reverbDamp = null;
    this.reverbWet = null;
    this.musicBus = null;
    this.musicGain = null;
    this.musicReverbSend = null;
    this.swarmBus = null;
    this.swarmGain = null;
    this.swarmReverbSend = null;
    this.sfxBus = null;
    this.sfxGain = null;
    this.sfxWetBus = null;

    this.droneOsc1 = null;
    this.droneOsc2 = null;
    this.droneFilter = null;
    this.droneGain = null;

    this.swarmOsc1 = null;
    this.swarmOsc2 = null;
    this.swarmOsc3 = null;
    this.swarmFilter = null;
    this.swarmAirFilter = null;
    this.swarmAirGain = null;
    this.swarmBloomGain = null;
    this.swarmBreathGain = null;
    this.swarmLfo = null;
    this.swarmNoiseSrc = null;

    this.stormNoiseSrc = null;
    this.stormOsc = null;
    this.stormFilter = null;
    this.stormGain = null;
    this.stormLfo = null;

    this.noiseBuffers = { white: null, pink: null, crackle: null };
    this.reverbBuffer = null;
    this._persistentSources = [];
  }

  get muted() {
    return this._muted;
  }

  set muted(v) {
    this.setMuted(v);
  }

  get masterVolume() {
    return this._masterVolume;
  }

  set masterVolume(v) {
    this.setVolume(v, undefined, undefined);
  }

  get musicVolume() {
    return this._musicVolume;
  }

  set musicVolume(v) {
    this.setMusicVolume(v);
  }

  get sfxVolume() {
    return this._sfxVolume;
  }

  set sfxVolume(v) {
    this.setSfxVolume(v);
  }

  get suspended() {
    return this._suspended;
  }

  set suspended(v) {
    this.setSuspended(v);
  }

  get activeSfxVoices() {
    if (this.ctx && Number.isFinite(this.ctx.currentTime)) {
      this._pruneVoices(this.ctx.currentTime);
    }
    return this._activeVoices.length;
  }

  get activeVoiceCount() {
    return this.activeSfxVoices;
  }

  _nextRand() {
    this._rng = (Math.imul(this._rng, 1664525) + 1013904223) >>> 0;
    return this._rng / 4294967296;
  }

  _jitter(amount) {
    return 1 + (this._nextRand() * 2 - 1) * amount;
  }

  _loadPrefs() {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return;
      const raw = localStorage.getItem(AUDIO_PREFS_KEY);
      if (!raw || typeof raw !== 'string') return;
      const d = JSON.parse(raw);
      if (!d || typeof d !== 'object' || Array.isArray(d)) return;
      this._muted = _audBool(d.muted, false);
      const rawMaster = d.masterVolume !== undefined ? d.masterVolume : d.master;
      const rawMusic = d.musicVolume !== undefined ? d.musicVolume : d.music;
      const rawSfx = d.sfxVolume !== undefined ? d.sfxVolume : d.sfx;
      this._masterVolume = _audClamp(rawMaster, 0, 1, AUDIO_DEFAULT_MASTER);
      this._musicVolume = _audClamp(rawMusic, 0, 1, AUDIO_DEFAULT_MUSIC);
      this._sfxVolume = _audClamp(rawSfx, 0, 1, AUDIO_DEFAULT_SFX);
    } catch (_) {
      // Ignore corrupt storage or restricted privacy contexts (e.g. sandboxed SecurityError)
    }
  }

  _savePrefs() {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return;
      const master = Number(this._masterVolume.toFixed(4));
      const music = Number(this._musicVolume.toFixed(4));
      const sfx = Number(this._sfxVolume.toFixed(4));
      const payload = {
        v: 1,
        muted: this._muted,
        masterVolume: master,
        musicVolume: music,
        sfxVolume: sfx,
        master,
        music,
        sfx
      };
      localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(payload));
    } catch (_) {
      // Ignore QuotaExceededError / SecurityError / read-only storage
    }
  }

  _applyVolumes(tau = 0.035) {
    if (!this.unlocked || !this.ctx || this.ctx.state === 'closed') return;
    const now = Math.max(0, _audFinite(this.ctx.currentTime, 0));
    const masterTarget = (this._muted || this._suspended)
      ? 0
      : this._masterVolume * AUDIO_BUS_TRIM.master;
    const musicTarget = this._musicVolume * AUDIO_BUS_TRIM.music;
    const swarmTarget = this._musicVolume * AUDIO_BUS_TRIM.swarm;
    const sfxTarget = this._sfxVolume * AUDIO_BUS_TRIM.sfx;
    const sfxWetTarget = this._sfxVolume * AUDIO_BUS_TRIM.sfxWet;

    if (this.masterGain) _audSetTarget(this.masterGain.gain, masterTarget, now, tau);
    if (this.musicBus) _audSetTarget(this.musicBus.gain, musicTarget, now, tau);
    if (this.swarmBus) _audSetTarget(this.swarmBus.gain, swarmTarget, now, tau);
    if (this.sfxBus) _audSetTarget(this.sfxBus.gain, sfxTarget, now, tau);
    if (this.sfxWetBus) _audSetTarget(this.sfxWetBus.gain, sfxWetTarget, now, tau);
  }

  _buildReverbIR() {
    try {
      if (!this.ctx || typeof this.ctx.createBuffer !== 'function') return null;
      const sr = Math.max(8000, _audFinite(this.ctx.sampleRate, 44100));
      const dur = 2.2;
      const len = Math.max(1024, Math.floor(sr * dur));
      const buf = this.ctx.createBuffer(2, len, sr);
      if (!buf || typeof buf.getChannelData !== 'function') return null;
      const ch0 = buf.getChannelData(0);
      const ch1 = buf.getChannelData(1);
      if (!ch0 || !ch1) return null;
      const preSamples = Math.floor(sr * 0.018);

      const earlyTaps = [
        [0.018, 0.027, 0.038, 0.049, 0.061, 0.074],
        [0.022, 0.031, 0.043, 0.055, 0.068, 0.081]
      ];

      const chData = [ch0, ch1];
      for (let ch = 0; ch < 2; ch++) {
        const out = chData[ch];
        let lp = 0;
        let hpState = 0;

        for (let i = preSamples; i < len; i++) {
          const t = (i - preSamples) / sr;
          const white = this._nextRand() * 2 - 1;
          const alpha = 0.06 + 0.54 * Math.exp(-t * 3.8);
          lp += alpha * (white - lp);
          const clean = lp - hpState;
          hpState += 0.004 * clean;

          const atk = Math.min(1, t / 0.047);
          const smoothAtk = atk * atk * (3 - 2 * atk);
          const decay = 0.68 * Math.exp(-t * 2.45) + 0.32 * Math.exp(-t * 5.6);
          const rem = (len - 1 - i) / sr;
          const tailFade = rem < 0.25 ? 0.5 - 0.5 * Math.cos(Math.PI * (rem / 0.25)) : 1.0;

          out[i] = clean * smoothAtk * decay * tailFade;
        }

        const taps = earlyTaps[ch];
        const halfWin = Math.max(4, Math.floor(sr * 0.001));
        for (let k = 0; k < taps.length; k++) {
          const center = Math.floor(taps[k] * sr);
          const amp = (0.36 * Math.pow(0.76, k)) * ((k & 1) ? -1 : 1);
          for (let j = -halfWin; j <= halfWin; j++) {
            const idx = center + j;
            if (idx >= 0 && idx < len) {
              const w = 0.5 * (1 + Math.cos((Math.PI * j) / halfWin));
              out[idx] += amp * w * 0.45;
            }
          }
        }
      }

      const L = chData[0];
      const R = chData[1];
      let sumSq = 0;
      let peak = 0;
      for (let i = 0; i < len; i++) {
        const l0 = L[i];
        const r0 = R[i];
        const nl = l0 * 0.94 + r0 * 0.06;
        const nr = r0 * 0.94 + l0 * 0.06;
        L[i] = nl;
        R[i] = nr;
        sumSq += nl * nl + nr * nr;
        const a = Math.max(Math.abs(nl), Math.abs(nr));
        if (a > peak) peak = a;
      }
      const rms = Math.sqrt(sumSq / (2 * len)) || 1;
      const scale = Math.min(0.11 / rms, peak > 0 ? 0.72 / peak : 1);
      for (let i = 0; i < len; i++) {
        L[i] *= scale;
        R[i] *= scale;
      }
      return buf;
    } catch (_) {
      return null;
    }
  }

  _buildNoiseBuffers() {
    const result = { white: null, pink: null, crackle: null };
    try {
      if (!this.ctx || typeof this.ctx.createBuffer !== 'function') {
        return result;
      }
    } catch (_) {
      return result;
    }
    let sr = 44100;
    try {
      sr = Math.max(8000, _audFinite(this.ctx.sampleRate, 44100));
    } catch (_) {
      sr = 44100;
    }

    // 1. White noise (2.0 s mono, DC-centered & peak-normalized)
    try {
      const wLen = Math.max(512, Math.floor(sr * 2.0));
      const whiteBuf = this.ctx.createBuffer(1, wLen, sr);
      if (whiteBuf && typeof whiteBuf.getChannelData === 'function') {
        const wData = whiteBuf.getChannelData(0);
        if (wData) {
          let wMean = 0;
          for (let i = 0; i < wLen; i++) {
            const s = this._nextRand() * 2 - 1;
            wData[i] = s;
            wMean += s;
          }
          wMean /= wLen;
          let wPeak = 0;
          for (let i = 0; i < wLen; i++) {
            wData[i] -= wMean;
            const a = Math.abs(wData[i]);
            if (a > wPeak) wPeak = a;
          }
          if (wPeak > 0) {
            const norm = 0.90 / wPeak;
            for (let i = 0; i < wLen; i++) wData[i] *= norm;
          }
          result.white = whiteBuf;
        }
      }
    } catch (_) {
      result.white = null;
    }

    // 2. Pink noise (3.0 s mono, Paul Kellet 7-pole seamless equal-power loop)
    try {
      const pLen = Math.max(1024, Math.floor(sr * 3.0));
      const xfade = Math.min(Math.floor(pLen * 0.2), Math.floor(sr * 0.15));
      const pinkBuf = this.ctx.createBuffer(1, pLen, sr);
      if (pinkBuf && typeof pinkBuf.getChannelData === 'function') {
        const pData = pinkBuf.getChannelData(0);
        if (pData) {
          const tail = new Float32Array(xfade);
          let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

          // Warm up 7-pole state to remove onset transient
          for (let i = 0; i < 256; i++) {
            const w = this._nextRand() * 2 - 1;
            b0 = 0.99886 * b0 + w * 0.0555179;
            b1 = 0.99332 * b1 + w * 0.0750759;
            b2 = 0.96900 * b2 + w * 0.1538520;
            b3 = 0.86650 * b3 + w * 0.3104856;
            b4 = 0.55000 * b4 + w * 0.5329522;
            b5 = -0.7616 * b5 - w * 0.0168980;
            b6 = w * 0.115926;
          }
          for (let i = 0; i < pLen + xfade; i++) {
            const w = this._nextRand() * 2 - 1;
            b0 = 0.99886 * b0 + w * 0.0555179;
            b1 = 0.99332 * b1 + w * 0.0750759;
            b2 = 0.96900 * b2 + w * 0.1538520;
            b3 = 0.86650 * b3 + w * 0.3104856;
            b4 = 0.55000 * b4 + w * 0.5329522;
            b5 = -0.7616 * b5 - w * 0.0168980;
            const y = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
            b6 = w * 0.115926;
            if (i < pLen) pData[i] = y;
            else tail[i - pLen] = y;
          }
          for (let i = 0; i < xfade; i++) {
            const theta = (i / Math.max(1, xfade)) * (Math.PI * 0.5);
            pData[i] = pData[i] * Math.sin(theta) + tail[i] * Math.cos(theta);
          }
          let pMean = 0;
          for (let i = 0; i < pLen; i++) pMean += pData[i];
          pMean /= pLen;
          let pPeak = 0;
          for (let i = 0; i < pLen; i++) {
            pData[i] -= pMean;
            const a = Math.abs(pData[i]);
            if (a > pPeak) pPeak = a;
          }
          if (pPeak > 0) {
            const norm = 0.90 / pPeak;
            for (let i = 0; i < pLen; i++) pData[i] *= norm;
          }
          result.pink = pinkBuf;
        }
      }
    } catch (_) {
      result.pink = null;
    }

    // 3. Crackle / sheared fracture static (1.5 s mono, band-shaped)
    try {
      const cLen = Math.max(512, Math.floor(sr * 1.5));
      const crackleBuf = this.ctx.createBuffer(1, cLen, sr);
      if (crackleBuf && typeof crackleBuf.getChannelData === 'function') {
        const cData = crackleBuf.getChannelData(0);
        if (cData) {
          let holdVal = 0;
          let holdLeft = 0;
          let lpState = 0;
          let cPeak = 0;
          for (let i = 0; i < cLen; i++) {
            if (holdLeft <= 0) {
              holdVal = this._nextRand() * 2 - 1;
              holdLeft = 3 + Math.floor(this._nextRand() * 5);
            }
            holdLeft--;
            const spike = this._nextRand() < 0.085
              ? Math.pow(this._nextRand() * 2 - 1, 3) * 2.2
              : 0;
            const mixed = holdVal * 0.55 + spike * 0.45;
            lpState += 0.08 * (mixed - lpState);
            const hp = mixed - lpState;
            cData[i] = hp;
            const a = Math.abs(hp);
            if (a > cPeak) cPeak = a;
          }
          if (cPeak > 0) {
            const norm = 0.90 / cPeak;
            for (let i = 0; i < cLen; i++) cData[i] *= norm;
          }
          result.crackle = crackleBuf;
        }
      }
    } catch (_) {
      result.crackle = null;
    }

    return result;
  }

  _createPanner(pan) {
    if (!this.ctx || pan === null || pan === undefined) return null;
    const p = _audFinite(pan, 0);
    if (Math.abs(p) < 0.01) return null;
    if (typeof this.ctx.createStereoPanner !== 'function') return null;
    try {
      const node = this.ctx.createStereoPanner();
      const clamped = _audClamp(p, -1, 1, 0);
      _audSetVal(node.pan, clamped, this.ctx.currentTime || 0);
      return node;
    } catch (_) {
      return null;
    }
  }

  unlock() {
    if (this.unlocked) {
      if (!this.ctx || this.ctx.state === 'closed') {
        this.dispose();
      } else {
        if (this.ctx.state === 'suspended' && !this._suspended) {
          _audSafeMethodCall(this.ctx, 'resume');
        }
        return true;
      }
    }

    const AC = _audResolveAudioContext();
    if (!AC) return false;

    let createdCtx = null;
    try {
      createdCtx = new AC();
      this.ctx = createdCtx;
      const now = Math.max(0, _audFinite(this.ctx.currentTime, 0));
      this._lastClockTime = now;

      // 1. Master output gain + soft-limiter compressor
      this.masterGain = this.ctx.createGain();
      this.master = this.masterGain;
      const initMaster = (this._muted || this._suspended)
        ? 0
        : this._masterVolume * AUDIO_BUS_TRIM.master;
      _audSetVal(this.masterGain.gain, initMaster, now);
      this.masterGain.connect(this.ctx.destination);

      let compNode = null;
      if (typeof this.ctx.createDynamicsCompressor === 'function') {
        try {
          compNode = this.ctx.createDynamicsCompressor();
          _audSetVal(compNode.threshold, -14, now);
          _audSetVal(compNode.knee, 16, now);
          _audSetVal(compNode.ratio, 8, now);
          _audSetVal(compNode.attack, 0.003, now);
          _audSetVal(compNode.release, 0.15, now);
        } catch (_) {
          compNode = null;
        }
      }
      if (!compNode) {
        compNode = this.ctx.createGain();
        _audSetVal(compNode.gain, 0.85, now);
      }
      this.compressor = compNode;
      this.compressor.connect(this.masterGain);

      // 2. Allocate strictly 4 procedural AudioBuffers ONCE at unlock
      this.reverbBuffer = this._buildReverbIR();
      this.noiseBuffers = this._buildNoiseBuffers();

      // 3. Stereo spatial reverb return bus
      this.reverbSend = this.ctx.createGain();
      _audSetVal(this.reverbSend.gain, 1.0, now);

      this.reverbDamp = this.ctx.createBiquadFilter();
      this.reverbDamp.type = 'lowpass';
      _audSetVal(this.reverbDamp.frequency, 4200, now);
      _audSetVal(this.reverbDamp.Q, 0.5, now);

      this.reverbWet = this.ctx.createGain();
      _audSetVal(this.reverbWet.gain, 0.50, now);

      let reverbWired = false;
      if (typeof this.ctx.createConvolver === 'function' && this.reverbBuffer) {
        try {
          this.reverb = this.ctx.createConvolver();
          // Set normalize BEFORE buffer per Web Audio specification
          this.reverb.normalize = true;
          this.reverb.buffer = this.reverbBuffer;
          this.reverbSend.connect(this.reverb);
          this.reverb.connect(this.reverbDamp);
          this.reverbMode = 'convolver';
          reverbWired = true;
        } catch (_) {
          reverbWired = false;
        }
      }
      if (!reverbWired && typeof this.ctx.createDelay === 'function') {
        try {
          const tankIn = this.ctx.createGain();
          const dL = this.ctx.createDelay(0.2);
          const dR = this.ctx.createDelay(0.2);
          const fbL = this.ctx.createGain();
          const fbR = this.ctx.createGain();
          _audSetVal(dL.delayTime, 0.037, now);
          _audSetVal(dR.delayTime, 0.053, now);
          _audSetVal(fbL.gain, 0.36, now);
          _audSetVal(fbR.gain, 0.36, now);
          this.reverbSend.connect(tankIn);
          tankIn.connect(dL);
          tankIn.connect(dR);
          dL.connect(fbL);
          fbL.connect(dR);
          dR.connect(fbR);
          fbR.connect(dL);
          dL.connect(this.reverbDamp);
          dR.connect(this.reverbDamp);
          this.reverb = tankIn;
          this.reverbMode = 'delay-fallback';
          reverbWired = true;
        } catch (_) {
          reverbWired = false;
        }
      }
      if (!reverbWired) {
        this.reverbSend.connect(this.reverbDamp);
        this.reverb = this.reverbDamp;
        this.reverbMode = 'bypass';
        _audSetVal(this.reverbWet.gain, 0.08, now);
      }
      this.reverbDamp.connect(this.reverbWet);
      this.reverbWet.connect(this.compressor);

      // 4. Clean volume-isolated buses (zero wet-reverb leak when volume === 0)
      this.musicBus = this.ctx.createGain();
      this.musicGain = this.musicBus;
      _audSetVal(this.musicBus.gain, this._musicVolume * AUDIO_BUS_TRIM.music, now);
      this.musicBus.connect(this.compressor);

      this.musicReverbSend = this.ctx.createGain();
      _audSetVal(this.musicReverbSend.gain, AUDIO_BUS_TRIM.musicSend, now);
      this.musicBus.connect(this.musicReverbSend);
      this.musicReverbSend.connect(this.reverbSend);

      this.swarmBus = this.ctx.createGain();
      _audSetVal(this.swarmBus.gain, this._musicVolume * AUDIO_BUS_TRIM.swarm, now);
      this.swarmBus.connect(this.compressor);

      this.swarmReverbSend = this.ctx.createGain();
      _audSetVal(this.swarmReverbSend.gain, AUDIO_BUS_TRIM.swarmSend, now);
      this.swarmBus.connect(this.swarmReverbSend);
      this.swarmReverbSend.connect(this.reverbSend);

      this.sfxBus = this.ctx.createGain();
      this.sfxGain = this.sfxBus;
      _audSetVal(this.sfxBus.gain, this._sfxVolume * AUDIO_BUS_TRIM.sfx, now);
      this.sfxBus.connect(this.compressor);

      this.sfxWetBus = this.ctx.createGain();
      _audSetVal(this.sfxWetBus.gain, this._sfxVolume * AUDIO_BUS_TRIM.sfxWet, now);
      this.sfxWetBus.connect(this.reverbSend);

      // 5. Continuous deep-space sub-drone (altitude & phase modulated)
      this.droneFilter = this.ctx.createBiquadFilter();
      this.droneFilter.type = 'lowpass';
      _audSetVal(this.droneFilter.frequency, 220, now);
      _audSetVal(this.droneFilter.Q, 0.85, now);

      this.droneGain = this.ctx.createGain();
      _audSetVal(this.droneGain.gain, 0.18, now);

      this.droneOsc1 = this.ctx.createOscillator();
      this.droneOsc2 = this.ctx.createOscillator();
      this.droneOsc1.type = 'sine';
      this.droneOsc2.type = 'triangle';
      _audSetVal(this.droneOsc1.frequency, 55.0, now);
      _audSetVal(this.droneOsc2.frequency, 82.41, now);
      this.droneOsc1.connect(this.droneFilter);
      this.droneOsc2.connect(this.droneFilter);
      this.droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.musicBus);
      this.droneOsc1.start(now);
      this.droneOsc2.start(now);
      this._persistentSources.push(this.droneOsc1, this.droneOsc2);

      // 6. Persistent 4-band scale-aware stereo Swarm Chorus (1 -> 100k+ probes)
      this.swarmFilter = this.ctx.createBiquadFilter();
      this.swarmFilter.type = 'bandpass';
      _audSetVal(this.swarmFilter.frequency, 260, now);
      _audSetVal(this.swarmFilter.Q, 2.2, now);

      this.swarmBreathGain = this.ctx.createGain();
      _audSetVal(this.swarmBreathGain.gain, 1.0, now);

      this.swarmGain = this.ctx.createGain();
      _audSetVal(this.swarmGain.gain, 0.0, now);

      this.swarmOsc1 = this.ctx.createOscillator();
      this.swarmOsc2 = this.ctx.createOscillator();
      this.swarmOsc3 = this.ctx.createOscillator();
      this.swarmOsc1.type = 'sawtooth';
      this.swarmOsc2.type = 'triangle';
      this.swarmOsc3.type = 'sine';
      _audSetVal(this.swarmOsc1.frequency, 110.0, now);
      _audSetVal(this.swarmOsc2.frequency, 165.25, now);
      _audSetVal(this.swarmOsc3.frequency, 219.65, now);

      this.swarmBloomGain = this.ctx.createGain();
      _audSetVal(this.swarmBloomGain.gain, 0.0, now);

      const swarmPanL = this._createPanner(-0.42);
      const swarmPanR = this._createPanner(0.42);
      if (swarmPanL) {
        this.swarmOsc1.connect(swarmPanL);
        swarmPanL.connect(this.swarmFilter);
      } else {
        this.swarmOsc1.connect(this.swarmFilter);
      }
      if (swarmPanR) {
        this.swarmOsc2.connect(swarmPanR);
        swarmPanR.connect(this.swarmFilter);
      } else {
        this.swarmOsc2.connect(this.swarmFilter);
      }
      this.swarmOsc3.connect(this.swarmBloomGain);
      this.swarmBloomGain.connect(this.swarmFilter);

      this.swarmFilter.connect(this.swarmBreathGain);
      this.swarmBreathGain.connect(this.swarmGain);
      this.swarmGain.connect(this.swarmBus);

      this.swarmOsc1.start(now);
      this.swarmOsc2.start(now);
      this.swarmOsc3.start(now);
      this._persistentSources.push(this.swarmOsc1, this.swarmOsc2, this.swarmOsc3);

      // Organic LFO formant & amplitude breath for swarm choir
      this.swarmLfo = this.ctx.createOscillator();
      this.swarmLfo.type = 'sine';
      _audSetVal(this.swarmLfo.frequency, 0.21, now);
      const swarmLfoFilterGain = this.ctx.createGain();
      const swarmLfoAmpGain = this.ctx.createGain();
      _audSetVal(swarmLfoFilterGain.gain, 75, now);
      _audSetVal(swarmLfoAmpGain.gain, 0.13, now);
      this.swarmLfo.connect(swarmLfoFilterGain);
      this.swarmLfo.connect(swarmLfoAmpGain);
      try {
        swarmLfoFilterGain.connect(this.swarmFilter.frequency);
        swarmLfoAmpGain.connect(this.swarmBreathGain.gain);
      } catch (_) {
        // Minimal mocks may not support connecting to AudioParams
      }
      this.swarmLfo.start(now);
      this._persistentSources.push(this.swarmLfo);

      // Airy pink-noise shimmer bed for Bands 3-4
      this.swarmAirFilter = this.ctx.createBiquadFilter();
      this.swarmAirFilter.type = 'bandpass';
      _audSetVal(this.swarmAirFilter.frequency, 1500, now);
      _audSetVal(this.swarmAirFilter.Q, 3.0, now);
      this.swarmAirGain = this.ctx.createGain();
      _audSetVal(this.swarmAirGain.gain, 0.0, now);
      this.swarmAirFilter.connect(this.swarmAirGain);
      this.swarmAirGain.connect(this.swarmBus);

      if (this.noiseBuffers.pink && typeof this.ctx.createBufferSource === 'function') {
        try {
          this.swarmNoiseSrc = this.ctx.createBufferSource();
          this.swarmNoiseSrc.buffer = this.noiseBuffers.pink;
          this.swarmNoiseSrc.loop = true;
          this.swarmNoiseSrc.connect(this.swarmAirFilter);
          this.swarmNoiseSrc.start(now);
          this._persistentSources.push(this.swarmNoiseSrc);
        } catch (_) {
          this.swarmNoiseSrc = null;
        }
      }

      // 7. Continuous LFO-swept Solar Storm Swell bed (routed strictly via musicBus -> zero leak!)
      this.stormFilter = this.ctx.createBiquadFilter();
      this.stormFilter.type = 'bandpass';
      _audSetVal(this.stormFilter.frequency, 420, now);
      _audSetVal(this.stormFilter.Q, 2.6, now);

      this.stormGain = this.ctx.createGain();
      _audSetVal(this.stormGain.gain, 0.0, now);
      this.stormFilter.connect(this.stormGain);
      this.stormGain.connect(this.musicBus);

      this.stormOsc = this.ctx.createOscillator();
      this.stormOsc.type = 'triangle';
      _audSetVal(this.stormOsc.frequency, 146.83, now);
      const stormOscGain = this.ctx.createGain();
      _audSetVal(stormOscGain.gain, 0.20, now);
      this.stormOsc.connect(stormOscGain);
      stormOscGain.connect(this.stormFilter);
      this.stormOsc.start(now);
      this._persistentSources.push(this.stormOsc);

      if (this.noiseBuffers.pink && typeof this.ctx.createBufferSource === 'function') {
        try {
          this.stormNoiseSrc = this.ctx.createBufferSource();
          this.stormNoiseSrc.buffer = this.noiseBuffers.pink;
          this.stormNoiseSrc.loop = true;
          this.stormNoiseSrc.connect(this.stormFilter);
          this.stormNoiseSrc.start(now);
          this._persistentSources.push(this.stormNoiseSrc);
        } catch (_) {
          this.stormNoiseSrc = null;
        }
      }

      this.stormLfo = this.ctx.createOscillator();
      this.stormLfo.type = 'sine';
      _audSetVal(this.stormLfo.frequency, 0.18, now);
      const stormLfoGain = this.ctx.createGain();
      _audSetVal(stormLfoGain.gain, 185, now);
      this.stormLfo.connect(stormLfoGain);
      try {
        stormLfoGain.connect(this.stormFilter.frequency);
      } catch (_) {
        // Minimal mocks may not support AudioParam connection
      }
      this.stormLfo.start(now);
      this._persistentSources.push(this.stormLfo);

      this.unlocked = true;
      this._applyVolumes(0.015);

      if (this._suspended) {
        _audSafeMethodCall(this.ctx, 'suspend');
      } else if (this.ctx.state === 'suspended') {
        _audSafeMethodCall(this.ctx, 'resume');
      }

      return true;
    } catch (_) {
      _audSafeMethodCall(createdCtx, 'close');
      this.ctx = null;
      this.unlocked = false;
      this._lastClockTime = 0;
      this.reverbMode = 'none';
      this._resetNodeHandles();
      return false;
    }
  }

  toggleMute() {
    this._muted = !this._muted;
    this._applyVolumes(0.045);
    this._savePrefs();
    return this._muted;
  }

  setMuted(flag) {
    this._muted = _audBool(flag, this._muted);
    if (this._muted) this._stopAcousticTension();
    this._applyVolumes(0.045);
    this._savePrefs();
    return this._muted;
  }

  setMusicVolume(v) {
    this._musicVolume = _audClamp(v, 0, 1, this._musicVolume);
    this._applyVolumes(0.035);
    this._savePrefs();
    return this._musicVolume;
  }

  setSfxVolume(v) {
    this._sfxVolume = _audClamp(v, 0, 1, this._sfxVolume);
    this._applyVolumes(0.035);
    this._savePrefs();
    return this._sfxVolume;
  }

  setVolume(master, music, sfx) {
    if (master !== undefined && master !== null) {
      this._masterVolume = _audClamp(master, 0, 1, this._masterVolume);
    }
    if (music !== undefined && music !== null) {
      this._musicVolume = _audClamp(music, 0, 1, this._musicVolume);
    }
    if (sfx !== undefined && sfx !== null) {
      this._sfxVolume = _audClamp(sfx, 0, 1, this._sfxVolume);
    }
    this._applyVolumes(0.035);
    this._savePrefs();
    return {
      master: this._masterVolume,
      music: this._musicVolume,
      sfx: this._sfxVolume
    };
  }

  setSuspended(hidden) {
    this._suspended = _audBool(hidden, this._suspended);
    if (this.unlocked && this.ctx && this.ctx.state !== 'closed') {
      if (this._suspended) {
        this._stopAcousticTension();
        this._applyVolumes(this._acousticsActive ? GAME_ACOUSTIC_RAMP_SEC : 0.025);
        _audSafeMethodCall(this.ctx, 'suspend');
      } else {
        _audSafeMethodCall(this.ctx, 'resume');
        this._applyVolumes(0.045);
      }
    }
    return this._suspended;
  }

  // R73 (M2.5): apply one frame of spatial acoustic parameters from src/ux/acoustics.js.
  // Every cue goes through _tryAllocVoices (low priority, <= 2 per category), so the 14-voice cap holds.
  updateSpatialAcoustics(params) {
    if (!params || typeof params !== 'object') {
      this._acousticsActive = false;
      this._acousticWetMult = 1.0;
      return 0;
    }
    this._acousticsActive = true;
    this._acousticWetMult = _audClamp(params.wetMult, 0.1, 1, 1);
    if (params.stopTension) this._stopAcousticTension();
    if (!this._canPlaySfx() || !Array.isArray(params.cues)) return 0;
    let played = 0;
    for (let i = 0; i < params.cues.length; i++) {
      const c = params.cues[i];
      if (!c || typeof c.kind !== 'string') continue;
      const cat = `m25_${c.kind}`;
      const chord = Array.isArray(c.chord) ? c.chord.slice(0, 2) : [c.freq];
      const granted = this._tryAllocVoices(cat, 0.08, c.kind === 'release' ? 1 : 0, chord.length, 2);
      for (let k = 0; k < granted; k++) {
        const ok = this._spawnSfxTone({
          cat,
          priority: c.kind === 'release' ? 1 : 0,
          type: c.kind === 'tension' ? 'triangle' : 'sine',
          freq: _audClamp(chord[k], 20, 18000, 440),
          endFreq: c.endFreq !== undefined ? _audClamp(c.endFreq, 20, 18000, 180) : undefined,
          freqDur: c.endFreq !== undefined ? _audClamp(c.dur, 0.05, 2, 0.5) * 0.9 : undefined,
          gain: _audClamp(c.gain, 0.0002, 0.2, 0.02),
          attack: GAME_ACOUSTIC_RAMP_SEC,
          dur: _audClamp(c.dur, 0.05, 2, 0.2),
          pan: _audClamp(c.pan, -1, 1, 0),
          wet: c.kind === 'quarry' ? 0.35 : 0.2
        });
        if (ok) played++;
      }
    }
    return played;
  }

  _stopAcousticTension() {
    const now = this.ctx ? Math.max(0, _audFinite(this.ctx.currentTime, 0)) : 0;
    for (let i = this._activeVoices.length - 1; i >= 0; i--) {
      const v = this._activeVoices[i];
      if (!v || v.cat !== 'm25_tension') continue;
      if (v.stop) {
        try { v.stop(now + GAME_ACOUSTIC_RAMP_SEC); } catch (_) {}
      }
      this._activeVoices.splice(i, 1);
    }
  }

  dispose() {
    const now = this.ctx ? Math.max(0, _audFinite(this.ctx.currentTime, 0)) : 0;
    for (let i = 0; i < this._activeVoices.length; i++) {
      const v = this._activeVoices[i];
      if (v && v.stop) {
        try { v.stop(now); } catch (_) {}
      }
    }
    for (let i = 0; i < this._activeMusicVoices.length; i++) {
      const v = this._activeMusicVoices[i];
      if (v && v.stop) {
        try { v.stop(now); } catch (_) {}
      }
    }
    for (let i = 0; i < this._persistentSources.length; i++) {
      try {
        if (this._persistentSources[i] && typeof this._persistentSources[i].stop === 'function') {
          this._persistentSources[i].stop(now);
        }
      } catch (_) {}
    }
    this._activeVoices.length = 0;
    this._activeMusicVoices.length = 0;
    this._cooldowns.clear();
    this._lastClockTime = 0;

    _audSafeMethodCall(this.ctx, 'close');
    this.ctx = null;
    this.unlocked = false;
    this.reverbMode = 'none';
    this._resetNodeHandles();
  }

  resetSoundscape() {
    const now = this.ctx && Number.isFinite(this.ctx.currentTime) ? Math.max(0, this.ctx.currentTime) : 0;
    for (let i = 0; i < this._activeVoices.length; i++) {
      const v = this._activeVoices[i];
      if (v && v.stop) {
        try { v.stop(now); } catch (_) {}
      }
    }
    this._activeVoices.length = 0;
    this._releaseMusicVoices(0.25);
    this._cooldowns.clear();
    this.currentMusicPhase = 'arrival';
    this._lastStormLevel = 0;
    this._recessionElapsed = 0;
    this._chordIdx = 0;
    this._stepIdx = 0;
    this._beatCount = 0;
    this._musicTimer = 0.08;
    this._subPulseTimer = 0.25;
    this._arpTimer = 0.45;
    this._ostinatoTimer = 0.15;
    this._grainTimer = 0.35;
    this._twilightPulseTimer = 0.30;
    if (this.unlocked && this.ctx && this.ctx.state !== 'closed') {
      if (this.swarmGain) _audSetTarget(this.swarmGain.gain, 0, now, 0.12);
      if (this.swarmAirGain) _audSetTarget(this.swarmAirGain.gain, 0, now, 0.12);
      if (this.stormGain) _audSetTarget(this.stormGain.gain, 0, now, 0.12);
    }
  }

  // --- Deterministic Voice Management & Scheduling Primitives ---

  _canPlaySfx() {
    return Boolean(
      this.unlocked &&
      this.ctx &&
      !this._muted &&
      !this._suspended &&
      this.ctx.state !== 'closed'
    );
  }

  _canPlayMusic() {
    return Boolean(
      this.unlocked &&
      this.ctx &&
      !this._muted &&
      !this._suspended &&
      this.ctx.state !== 'closed' &&
      this._musicVolume > 0.0001
    );
  }

  _syncClock(now) {
    if (!Number.isFinite(now)) return;
    const t = Math.max(0, now);
    if (t < this._lastClockTime - 0.05) {
      for (let i = 0; i < this._activeVoices.length; i++) {
        const v = this._activeVoices[i];
        if (v && v.stop) {
          try { v.stop(t); } catch (_) {}
        }
      }
      for (let i = 0; i < this._activeMusicVoices.length; i++) {
        const v = this._activeMusicVoices[i];
        if (v && v.stop) {
          try { v.stop(t); } catch (_) {}
        }
      }
      this._activeVoices.length = 0;
      this._activeMusicVoices.length = 0;
      this._cooldowns.clear();
      this._lastClockTime = t;
    } else if (t > this._lastClockTime) {
      this._lastClockTime = t;
    }
  }

  _pruneVoiceList(list, now) {
    let w = 0;
    for (let i = 0; i < list.length; i++) {
      if (list[i].endTime > now) {
        if (w !== i) list[w] = list[i];
        w++;
      }
    }
    list.length = w;
  }

  _pruneVoices(now) {
    this._syncClock(now);
    this._pruneVoiceList(this._activeVoices, Math.max(0, now));
  }

  _pruneMusicVoices(now) {
    this._syncClock(now);
    this._pruneVoiceList(this._activeMusicVoices, Math.max(0, now));
  }

  _tryAllocVoices(category, cooldownSec, priority = 1, voiceCost = 1, maxCatVoices = 0) {
    if (!this._canPlaySfx()) return 0;
    const rawNow = this.ctx.currentTime;
    if (!Number.isFinite(rawNow)) return 0;
    const now = Math.max(0, rawNow);

    this._pruneVoices(now);

    const last = this._cooldowns.get(category);
    if (last !== undefined && now >= last && (now - last) < cooldownSec) {
      return 0;
    }

    if (maxCatVoices > 0) {
      let catCount = 0;
      for (let i = 0; i < this._activeVoices.length; i++) {
        if (this._activeVoices[i].cat === category) catCount++;
      }
      if (catCount + voiceCost > maxCatVoices) return 0;
    }

    const ceiling = priority >= 2
      ? AUDIO_MAX_SFX_VOICES
      : (priority === 0 ? AUDIO_LOW_VOICE_CAP : AUDIO_NORMAL_VOICE_CAP);

    let available = ceiling - this._activeVoices.length;

    if (available < voiceCost && priority >= 2) {
      const needed = voiceCost - available;
      let stolen = 0;
      while (stolen < needed) {
        let victimIdx = -1;
        for (let i = 0; i < this._activeVoices.length; i++) {
          const v = this._activeVoices[i];
          if (v.priority >= priority || v.startTime > now) continue;
          if (
            victimIdx < 0 ||
            v.priority < this._activeVoices[victimIdx].priority ||
            (v.priority === this._activeVoices[victimIdx].priority && v.endTime < this._activeVoices[victimIdx].endTime)
          ) {
            victimIdx = i;
          }
        }
        if (victimIdx < 0) break;
        const victim = this._activeVoices.splice(victimIdx, 1)[0];
        if (victim && victim.stop) {
          try { victim.stop(now); } catch (_) {}
        }
        stolen++;
      }
      available = ceiling - this._activeVoices.length;
    }

    const granted = available >= voiceCost
      ? voiceCost
      : (priority >= 2 && available >= 1 ? available : 0);

    if (granted <= 0) return 0;

    this._cooldowns.set(category, now);
    return granted;
  }

  _tryAllocMusicSlot(stealOldest = false) {
    if (!this._canPlayMusic()) return false;
    const rawNow = this.ctx.currentTime;
    if (!Number.isFinite(rawNow)) return false;
    const now = Math.max(0, rawNow);
    this._pruneMusicVoices(now);
    if (this._activeMusicVoices.length < AUDIO_MAX_MUSIC_VOICES) return true;
    // Prefer reclaiming voices already fading out from a phase transition
    let victimIdx = -1;
    for (let i = 0; i < this._activeMusicVoices.length; i++) {
      const v = this._activeMusicVoices[i];
      if (v.fading) {
        if (victimIdx < 0 || v.endTime < this._activeMusicVoices[victimIdx].endTime) {
          victimIdx = i;
        }
      }
    }
    if (victimIdx < 0) {
      if (!stealOldest) return false;
      for (let i = 0; i < this._activeMusicVoices.length; i++) {
        const v = this._activeMusicVoices[i];
        if (v.startTime > now) continue;
        if (victimIdx < 0 || v.endTime < this._activeMusicVoices[victimIdx].endTime) {
          victimIdx = i;
        }
      }
    }
    if (victimIdx < 0) return false;
    const victim = this._activeMusicVoices.splice(victimIdx, 1)[0];
    if (victim && victim.stop) {
      try { victim.stop(now); } catch (_) {}
    }
    return this._activeMusicVoices.length < AUDIO_MAX_MUSIC_VOICES;
  }

  _makeVoiceStopper(src, env, startTime) {
    return (t) => {
      const at = Math.max(0, _audFinite(t, 0));
      // Immediate stop preserves strict <= 14 SFX / <= 20 music physical unexpired ceilings on frozen clocks;
      // normal voice tails use click-free ramp-to-0 in _scheduleGainEnvelope.
      try {
        if (env && env.gain) {
          if (typeof env.gain.cancelScheduledValues === 'function') env.gain.cancelScheduledValues(at);
          _audSetVal(env.gain, 0, at);
        }
      } catch (_) {}
      try {
        if (src && typeof src.stop === 'function') {
          src.stop(Math.max(at, startTime));
        }
      } catch (_) {}
      if (at < startTime) {
        try {
          if (src && typeof src.disconnect === 'function') src.disconnect();
        } catch (_) {}
      }
    };
  }

  _makeVoiceFader(src, env, startTime) {
    return (t, fadeSec = 0.6) => {
      const at = Math.max(0, _audFinite(t, 0));
      const fade = Math.max(0.05, _audFinite(fadeSec, 0.6));
      if (at < startTime) {
        this._makeVoiceStopper(src, env, startTime)(at);
        return;
      }
      try {
        if (env && env.gain) {
          if (typeof env.gain.cancelAndHoldAtTime === 'function') {
            env.gain.cancelAndHoldAtTime(at);
          } else {
            const curVal = Number.isFinite(env.gain.value) ? env.gain.value : 0;
            if (typeof env.gain.cancelScheduledValues === 'function') env.gain.cancelScheduledValues(at);
            _audSetVal(env.gain, curVal, at);
          }
          _audSetTarget(env.gain, 0, at, Math.max(0.04, fade * 0.25));
        }
      } catch (_) {}
      try {
        if (src && typeof src.stop === 'function') {
          src.stop(at + fade + 0.04);
        }
      } catch (_) {}
    };
  }

  _releaseMusicVoices(fadeSec = 0.6) {
    if (!this._activeMusicVoices.length) return;
    const now = this.ctx && Number.isFinite(this.ctx.currentTime) ? Math.max(0, this.ctx.currentTime) : 0;
    const fade = Math.max(0.05, _audFinite(fadeSec, 0.6));
    for (let i = 0; i < this._activeMusicVoices.length; i++) {
      const v = this._activeMusicVoices[i];
      if (!v) continue;
      v.fading = true;
      if (typeof v.fadeOut === 'function') {
        try { v.fadeOut(now, fade); } catch (_) {}
        v.endTime = Math.min(v.endTime, now + fade + 0.05);
      } else if (typeof v.stop === 'function') {
        try { v.stop(now); } catch (_) {}
        v.endTime = now;
      }
    }
    if (this.ctx && Number.isFinite(this.ctx.currentTime)) {
      this._pruneMusicVoices(now);
    }
  }

  _attachCleanup(src, nodes) {
    src.onended = () => {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (n && typeof n.disconnect === 'function') {
          try { n.disconnect(); } catch (_) {}
        }
      }
    };
  }

  _configureFilter(flt, opts, t0, dur) {
    flt.type = opts.filterType || 'lowpass';
    const fStart = _audClamp(opts.filterFreq, 20, 18000, 2600);
    _audSetVal(flt.frequency, fStart, t0);
    _audSetVal(flt.Q, _audClamp(opts.filterQ, 0.1, 18, 0.7), t0);

    if (opts.filterMidFreq !== undefined) {
      const fMid = _audClamp(opts.filterMidFreq, 20, 18000, fStart);
      const tMid = t0 + _audClamp(opts.filterMidTime, 0.005, dur * 0.9, dur * 0.45);
      _audExpRamp(flt.frequency, fMid, tMid);
      if (opts.filterEndFreq !== undefined) {
        const fEnd = _audClamp(opts.filterEndFreq, 20, 18000, fStart);
        const tEnd = Math.max(tMid + 0.01, t0 + _audClamp(opts.filterSweepDur, 0.02, dur, dur));
        _audExpRamp(flt.frequency, fEnd, tEnd);
      }
    } else if (opts.filterEndFreq !== undefined) {
      const fEnd = _audClamp(opts.filterEndFreq, 20, 18000, fStart);
      const tEnd = t0 + _audClamp(opts.filterSweepDur, 0.01, dur, dur);
      _audExpRamp(flt.frequency, fEnd, tEnd);
    }
  }

  _scheduleGainEnvelope(env, now, t0, atk, dur, peak, envSteps) {
    _audSetVal(env.gain, AUDIO_EPS, now);
    if (t0 > now) _audSetVal(env.gain, AUDIO_EPS, t0);

    if (Array.isArray(envSteps) && envSteps.length > 0) {
      let lastT = t0;
      for (let i = 0; i < envSteps.length; i++) {
        const st = t0 + Math.max(0.002, _audFinite(envSteps[i][0], 0.01));
        const sv = _audClamp(envSteps[i][1], AUDIO_EPS, 0.45, AUDIO_EPS);
        if (st > lastT) {
          _audLinearRamp(env.gain, sv, st);
          lastT = st;
        }
      }
      const endT = Math.max(lastT + 0.01, t0 + dur);
      _audExpRamp(env.gain, AUDIO_EPS, endT);
      _audLinearRamp(env.gain, 0, endT + 0.018);
      return endT + 0.024;
    }

    _audLinearRamp(env.gain, peak, t0 + atk);
    _audExpRamp(env.gain, AUDIO_EPS, t0 + dur);
    _audLinearRamp(env.gain, 0, t0 + dur + 0.018);
    return t0 + dur + 0.024;
  }

  _spawnSfxTone(opts) {
    if (!this._canPlaySfx() || !this.sfxBus) return false;
    if (this._activeVoices.length >= AUDIO_MAX_SFX_VOICES) return false;

    const now = Math.max(0, _audFinite(this.ctx.currentTime, 0));
    const offset = Math.max(0, _audFinite(opts.offset, 0));
    const t0 = now + offset;
    const atk = Math.max(0.002, _audFinite(opts.attack, 0.005));
    const dur = Math.max(atk + 0.008, _audFinite(opts.dur, 0.14));
    const gScale = _audClamp(this._eventGainScale, 0, 1, 1);
    const peak = _audClamp((opts.gain ?? 0.06) * gScale, 0.0002, 0.45, 0.06 * gScale);
    const scaledEnvSteps = (gScale < 0.999 && Array.isArray(opts.envSteps))
      ? opts.envSteps.map(s => [s[0], s[1] * gScale])
      : opts.envSteps;

    try {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const nodes = [osc, env];

      osc.type = opts.type || 'sine';
      const f0 = _audClamp(opts.freq, 20, 18000, 440);
      _audSetVal(osc.frequency, f0, t0);
      if (opts.detune !== undefined && osc.detune) {
        _audSetVal(osc.detune, _audClamp(opts.detune, -1200, 1200, 0), t0);
      }

      if (Array.isArray(opts.freqSteps) && opts.freqSteps.length > 0) {
        for (let i = 0; i < opts.freqSteps.length; i++) {
          const st = t0 + Math.max(0, _audFinite(opts.freqSteps[i][0], 0));
          const sf = _audClamp(opts.freqSteps[i][1], 20, 18000, f0);
          _audSetVal(osc.frequency, sf, st);
        }
      } else if (opts.endFreq !== undefined) {
        const f1 = _audClamp(opts.endFreq, 20, 18000, f0);
        const fDur = _audClamp(opts.freqDur, 0.005, dur, dur * 0.85);
        _audExpRamp(osc.frequency, f1, t0 + fDur);
      }

      let chain = osc;
      if (opts.filterType || opts.filterFreq !== undefined) {
        const flt = this.ctx.createBiquadFilter();
        this._configureFilter(flt, opts, t0, dur);
        chain.connect(flt);
        chain = flt;
        nodes.push(flt);
      }

      chain.connect(env);
      let outNode = env;

      const panner = this._createPanner(opts.pan);
      if (panner) {
        env.connect(panner);
        outNode = panner;
        nodes.push(panner);
      }

      outNode.connect(this.sfxBus);

      const wet = _audClamp(opts.wet, 0, 1, 0);
      if (wet > 0.005 && this.sfxWetBus) {
        const wetSend = this.ctx.createGain();
        _audSetVal(wetSend.gain, wet, now);
        outNode.connect(wetSend);
        wetSend.connect(this.sfxWetBus);
        nodes.push(wetSend);
      }

      const stopTime = this._scheduleGainEnvelope(env, now, t0, atk, dur, peak, scaledEnvSteps);
      this._attachCleanup(osc, nodes);

      osc.start(t0);
      osc.stop(stopTime);

      this._activeVoices.push({
        cat: opts.cat || 'sfx',
        startTime: t0,
        endTime: stopTime,
        priority: _audFinite(opts.priority, 1),
        stop: this._makeVoiceStopper(osc, env, t0)
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  _spawnSfxNoise(opts) {
    if (!this._canPlaySfx() || !this.sfxBus) return false;
    if (this._activeVoices.length >= AUDIO_MAX_SFX_VOICES) return false;

    const bufName = opts.buffer || 'white';
    const buf = this.noiseBuffers ? (this.noiseBuffers[bufName] || this.noiseBuffers.white || this.noiseBuffers.pink) : null;
    const spawnFallbackTone = () => this._spawnSfxTone({
      cat: opts.cat,
      priority: opts.priority,
      type: 'triangle',
      freq: _audClamp(opts.filterFreq, 120, 4200, 900),
      endFreq: _audClamp(opts.filterEndFreq, 80, 3200, 420),
      filterType: opts.filterType || 'bandpass',
      filterFreq: opts.filterFreq || 1200,
      filterQ: opts.filterQ || 2.0,
      gain: (opts.gain || 0.06) * 0.7,
      offset: opts.offset,
      attack: opts.attack,
      dur: opts.dur,
      wet: opts.wet,
      pan: opts.pan
    });

    if (!buf || typeof this.ctx.createBufferSource !== 'function') {
      // Safe fallback for minimal mocks without AudioBufferSourceNode
      return spawnFallbackTone();
    }

    const now = Math.max(0, _audFinite(this.ctx.currentTime, 0));
    const offset = Math.max(0, _audFinite(opts.offset, 0));
    const t0 = now + offset;
    const atk = Math.max(0.002, _audFinite(opts.attack, 0.005));
    const dur = Math.max(atk + 0.008, _audFinite(opts.dur, 0.14));
    const gScale = _audClamp(this._eventGainScale, 0, 1, 1);
    const peak = _audClamp((opts.gain ?? 0.06) * gScale, 0.0002, 0.45, 0.06 * gScale);
    const scaledEnvSteps = (gScale < 0.999 && Array.isArray(opts.envSteps))
      ? opts.envSteps.map(s => [s[0], s[1] * gScale])
      : opts.envSteps;

    try {
      const src = this.ctx.createBufferSource();
      const env = this.ctx.createGain();
      const nodes = [src, env];
      src.buffer = buf;

      const bufDur = _audFinite(
        buf.duration,
        (buf.length && buf.sampleRate) ? buf.length / buf.sampleRate : 1.5
      );
      let startOff = 0;
      if (dur + 0.08 >= bufDur) {
        src.loop = true;
      } else {
        startOff = this._nextRand() * Math.max(0.01, bufDur - dur - 0.06);
      }

      let chain = src;
      if (opts.filterType || opts.filterFreq !== undefined) {
        const flt = this.ctx.createBiquadFilter();
        this._configureFilter(flt, opts, t0, dur);
        chain.connect(flt);
        chain = flt;
        nodes.push(flt);
      }

      chain.connect(env);
      let outNode = env;

      const panner = this._createPanner(opts.pan);
      if (panner) {
        env.connect(panner);
        outNode = panner;
        nodes.push(panner);
      }

      outNode.connect(this.sfxBus);

      const wet = _audClamp(opts.wet, 0, 1, 0);
      if (wet > 0.005 && this.sfxWetBus) {
        const wetSend = this.ctx.createGain();
        _audSetVal(wetSend.gain, wet, now);
        outNode.connect(wetSend);
        wetSend.connect(this.sfxWetBus);
        nodes.push(wetSend);
      }

      const stopTime = this._scheduleGainEnvelope(env, now, t0, atk, dur, peak, scaledEnvSteps);
      this._attachCleanup(src, nodes);

      if (src.loop) src.start(t0);
      else src.start(t0, startOff);
      src.stop(stopTime);

      this._activeVoices.push({
        cat: opts.cat || 'sfx',
        startTime: t0,
        endTime: stopTime,
        priority: _audFinite(opts.priority, 1),
        stop: this._makeVoiceStopper(src, env, t0)
      });
      return true;
    } catch (_) {
      return spawnFallbackTone();
    }
  }

  _spawnMusicTone(opts) {
    if (!this._tryAllocMusicSlot(Boolean(opts.stealOldest))) return false;
    const targetBus = opts.bus || this.musicBus;
    if (!targetBus) return false;

    const now = Math.max(0, _audFinite(this.ctx.currentTime, 0));
    const offset = Math.max(0, _audFinite(opts.offset, 0));
    const t0 = now + 0.005 + offset;
    const atk = Math.max(0.004, _audFinite(opts.attack, 0.04));
    const dur = Math.max(atk + 0.015, _audFinite(opts.dur, 0.5));
    const peak = _audClamp(opts.gain, 0.0002, 0.40, 0.04);

    try {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const nodes = [osc, env];

      osc.type = opts.type || 'sine';
      const f0 = _audClamp(opts.freq, 20, 18000, 220);
      _audSetVal(osc.frequency, f0, t0);
      if (opts.detune !== undefined && osc.detune) {
        _audSetVal(osc.detune, _audClamp(opts.detune, -1200, 1200, 0), t0);
      }
      if (opts.endFreq !== undefined) {
        const f1 = _audClamp(opts.endFreq, 20, 18000, f0);
        const fDur = _audClamp(opts.freqDur, 0.01, dur, dur);
        _audExpRamp(osc.frequency, f1, t0 + fDur);
      }

      let chain = osc;
      if (opts.filterType || opts.filterFreq !== undefined) {
        const flt = this.ctx.createBiquadFilter();
        this._configureFilter(flt, opts, t0, dur);
        chain.connect(flt);
        chain = flt;
        nodes.push(flt);
      }

      chain.connect(env);
      let outNode = env;
      const panner = this._createPanner(opts.pan);
      if (panner) {
        env.connect(panner);
        outNode = panner;
        nodes.push(panner);
      }
      outNode.connect(targetBus);

      const stopTime = this._scheduleGainEnvelope(env, now, t0, atk, dur, peak, null);
      this._attachCleanup(osc, nodes);

      osc.start(t0);
      osc.stop(stopTime);

      this._activeMusicVoices.push({
        startTime: t0,
        endTime: stopTime,
        fading: false,
        stop: this._makeVoiceStopper(osc, env, t0),
        fadeOut: this._makeVoiceFader(osc, env, t0)
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  _spawnMusicNoise(opts) {
    if (!this._tryAllocMusicSlot(false)) return false;
    const targetBus = opts.bus || this.musicBus;
    const buf = this.noiseBuffers ? (this.noiseBuffers[opts.buffer || 'white'] || this.noiseBuffers.white) : null;
    if (!targetBus || !buf || typeof this.ctx.createBufferSource !== 'function') return false;

    const now = Math.max(0, _audFinite(this.ctx.currentTime, 0));
    const offset = Math.max(0, _audFinite(opts.offset, 0));
    const t0 = now + 0.005 + offset;
    const atk = Math.max(0.002, _audFinite(opts.attack, 0.004));
    const dur = Math.max(atk + 0.010, _audFinite(opts.dur, 0.05));
    const peak = _audClamp(opts.gain, 0.0002, 0.30, 0.025);

    try {
      const src = this.ctx.createBufferSource();
      const env = this.ctx.createGain();
      const nodes = [src, env];
      src.buffer = buf;

      const bufDur = _audFinite(
        buf.duration,
        (buf.length && buf.sampleRate) ? buf.length / buf.sampleRate : 1.5
      );
      const startOff = this._nextRand() * Math.max(0.01, bufDur - dur - 0.06);

      const flt = this.ctx.createBiquadFilter();
      this._configureFilter(flt, opts, t0, dur);
      src.connect(flt);
      flt.connect(env);
      nodes.push(flt);

      let outNode = env;
      const panner = this._createPanner(opts.pan);
      if (panner) {
        env.connect(panner);
        outNode = panner;
        nodes.push(panner);
      }
      outNode.connect(targetBus);

      const stopTime = this._scheduleGainEnvelope(env, now, t0, atk, dur, peak, null);
      this._attachCleanup(src, nodes);

      src.start(t0, startOff);
      src.stop(stopTime);

      this._activeMusicVoices.push({
        startTime: t0,
        endTime: stopTime,
        fading: false,
        stop: this._makeVoiceStopper(src, env, t0),
        fadeOut: this._makeVoiceFader(src, env, t0)
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  // --- 5-Phase Adaptive Music Engine, Solar Storm Bed & 4-Band Swarm Chorus ---

  _playPadChord(freqs, dur, cfg, extraCut = 0, coolMul = 1.0) {
    if (!this._canPlayMusic() || !Array.isArray(freqs) || freqs.length === 0) return;
    const n = freqs.length;
    const baseGain = cfg.padVol / Math.sqrt(n);
    const atk = Math.max(0.12, dur * cfg.atkFrac);
    const isContemplation = this.currentMusicPhase === 'contemplation';

    for (let i = 0; i < n; i++) {
      const isRoot = i === 0;
      const pan = isRoot
        ? 0
        : ((i % 2 === 1 ? -1 : 1) * cfg.panSpread * (0.55 + 0.45 * (i / n)));
      const fLo = Math.max(160, cfg.filterLo * coolMul);
      const fHi = Math.max(fLo + 60, (cfg.filterHi + extraCut) * coolMul);
      const fEnd = Math.max(140, fLo * 0.85);

      this._spawnMusicTone({
        bus: this.musicBus,
        type: isRoot ? 'sine' : cfg.padWave,
        freq: freqs[i],
        detune: isRoot ? 0 : (((i & 1) ? 1 : -1) * cfg.detuneCents),
        filterType: 'lowpass',
        filterFreq: isRoot ? Math.min(480, fLo) : fLo,
        filterMidFreq: isRoot ? Math.min(540, fHi * 0.55) : fHi,
        filterMidTime: atk,
        filterEndFreq: isRoot ? Math.min(400, fEnd) : fEnd,
        filterSweepDur: dur,
        filterQ: cfg.filterQ,
        gain: isRoot ? baseGain * 0.95 : baseGain,
        offset: i * 0.032,
        attack: atk,
        dur,
        pan,
        stealOldest: true
      });
    }

    // Glassy Rhodes/bell overtone on top voice in Contemplation
    if (isContemplation && n > 1) {
      this._spawnMusicTone({
        bus: this.musicBus,
        type: 'sine',
        freq: freqs[n - 1] * 2.0,
        filterType: 'lowpass',
        filterFreq: 2800,
        gain: baseGain * 0.18,
        offset: n * 0.032,
        attack: 0.025,
        dur: dur * 0.42,
        pan: (this._chordIdx & 1) ? -0.35 : 0.35,
        stealOldest: false
      });
    }
  }

  _scheduleContemplationPulse(cfg) {
    const notes = cfg.subPulseNotes;
    const base = notes[this._chordIdx % notes.length];

    // Warm double-beat heartbeat (lub ... dub)
    this._spawnMusicTone({
      bus: this.musicBus,
      type: 'sine',
      freq: base,
      filterType: 'lowpass',
      filterFreq: 145,
      filterQ: 1.4,
      gain: 0.15,
      offset: 0,
      attack: 0.024,
      dur: 0.34,
      pan: 0
    });
    this._spawnMusicTone({
      bus: this.musicBus,
      type: 'triangle',
      freq: base * 2.0,
      filterType: 'lowpass',
      filterFreq: 165,
      filterQ: 1.2,
      gain: 0.033,
      offset: 0,
      attack: 0.020,
      dur: 0.24,
      pan: 0
    });
    this._spawnMusicTone({
      bus: this.musicBus,
      type: 'sine',
      freq: base * 1.005,
      filterType: 'lowpass',
      filterFreq: 145,
      filterQ: 1.4,
      gain: 0.10,
      offset: 0.34,
      attack: 0.020,
      dur: 0.28,
      pan: 0
    });

    if ((this._beatCount & 1) === 0 && cfg.bellNotes) {
      const bell = cfg.bellNotes[Math.floor(this._nextRand() * cfg.bellNotes.length)];
      this._spawnMusicTone({
        bus: this.musicBus,
        type: 'sine',
        freq: bell,
        filterType: 'lowpass',
        filterFreq: 2600,
        gain: 0.030,
        offset: 0.14,
        attack: 0.012,
        dur: 0.95,
        pan: (this._nextRand() * 2 - 1) * 0.45
      });
    }
    this._beatCount++;
  }

  _scheduleBattleStep(cfg) {
    const step = this._stepIdx & 7;
    this._stepIdx = (step + 1) & 7;
    const accent = AUDIO_BATTLE_ACCENTS[step];

    if (accent > 0) {
      const bassFreq = cfg.ostinatoBass[step];
      this._spawnMusicTone({
        bus: this.musicBus,
        type: 'triangle',
        freq: bassFreq,
        filterType: 'lowpass',
        filterFreq: 480,
        filterEndFreq: 210,
        filterSweepDur: 0.22,
        filterQ: 2.1,
        gain: 0.105 * accent,
        offset: 0,
        attack: 0.010,
        dur: 0.24,
        pan: 0
      });
    }

    // Restrained damped hull thump on beats 0 & 3
    if (step === 0 || step === 3) {
      this._spawnMusicTone({
        bus: this.musicBus,
        type: 'sine',
        freq: 94,
        endFreq: 46,
        freqDur: 0.085,
        filterType: 'lowpass',
        filterFreq: 220,
        gain: 0.075,
        offset: 0,
        attack: 0.004,
        dur: 0.095,
        pan: 0
      });
    }

    // Soft filtered metallic brush on beats 2 & 6
    if (step === 2 || step === 6) {
      this._spawnMusicNoise({
        bus: this.musicBus,
        buffer: 'white',
        filterType: 'bandpass',
        filterFreq: 1850,
        filterQ: 2.6,
        gain: 0.024,
        offset: 0,
        attack: 0.003,
        dur: 0.042,
        pan: step === 2 ? -0.28 : 0.28
      });
    }
  }

  _scheduleSwarmGrain(band, scaleNorm, altAtten, inCombat) {
    const wave = inCombat ? 'triangle' : 'sine';
    const scale = inCombat
      ? AUDIO_SWARM_SCALES.battle
      : (band === 1
        ? AUDIO_SWARM_SCALES.band1
        : band === 2
          ? AUDIO_SWARM_SCALES.band2
          : band === 3
            ? AUDIO_SWARM_SCALES.band3
            : AUDIO_SWARM_SCALES.band4);
    const note = scale[Math.floor(this._nextRand() * scale.length)];

    if (band === 1) {
      this._spawnMusicTone({
        bus: this.swarmBus,
        type: wave,
        freq: note,
        filterType: 'lowpass',
        filterFreq: 2400,
        gain: 0.030 * altAtten,
        offset: 0,
        attack: 0.012,
        dur: 0.18,
        pan: (this._nextRand() * 2 - 1) * 0.52
      });
      return;
    }

    if (band === 2) {
      const p1 = (this._nextRand() * 2 - 1) * 0.62;
      const ratio = this._nextRand() < 0.5 ? 1.5 : 1.3333;
      this._spawnMusicTone({
        bus: this.swarmBus,
        type: wave,
        freq: note,
        filterType: 'lowpass',
        filterFreq: 2600,
        gain: 0.026 * altAtten,
        offset: 0,
        attack: 0.010,
        dur: 0.14,
        pan: p1
      });
      this._spawnMusicTone({
        bus: this.swarmBus,
        type: inCombat ? 'triangle' : 'sine',
        freq: Math.min(2200, note * ratio),
        filterType: 'lowpass',
        filterFreq: 2900,
        gain: 0.021 * altAtten,
        offset: 0.085 + this._nextRand() * 0.05,
        attack: 0.010,
        dur: 0.12,
        pan: -p1
      });
      return;
    }

    if (band === 3) {
      this._spawnMusicTone({
        bus: this.swarmBus,
        type: wave,
        freq: note,
        filterType: 'lowpass',
        filterFreq: 3200,
        gain: 0.020 * altAtten,
        offset: 0,
        attack: 0.008,
        dur: 0.10,
        pan: (this._nextRand() * 2 - 1) * 0.68
      });
      return;
    }

    // Band 4 (10k - 100k+): celestial overtone sparkle
    this._spawnMusicTone({
      bus: this.swarmBus,
      type: inCombat ? 'triangle' : 'sine',
      freq: note,
      filterType: 'lowpass',
      filterFreq: 3800,
      gain: 0.018 * altAtten,
      offset: 0,
      attack: 0.018,
      dur: 0.24,
      pan: (this._nextRand() * 2 - 1) * 0.72
    });
  }

  updateSoundscape(
    dt,
    zoomOrState = 0.2,
    phase = 'accumulation',
    logicalProbes = 1,
    inCombat = false,
    solarStorm = false,
    inRecession = false
  ) {
    const safeDt = _audClamp(dt, 0, 0.25, 0);
    let zoomRaw, phRaw, probesRaw, combatRaw, recessionRaw, stormRaw, speedRaw;

    if (zoomOrState && typeof zoomOrState === 'object') {
      zoomRaw = zoomOrState.zoom;
      phRaw = zoomOrState.phase;
      probesRaw = zoomOrState.logicalProbes !== undefined ? zoomOrState.logicalProbes : zoomOrState.probeCount;
      combatRaw = zoomOrState.inCombat;
      recessionRaw = zoomOrState.inRecession;
      stormRaw = zoomOrState.solarStorm;
      speedRaw = zoomOrState.speedMult;
    } else {
      zoomRaw = zoomOrState;
      phRaw = phase;
      probesRaw = logicalProbes;
      combatRaw = inCombat;
      recessionRaw = inRecession;
      stormRaw = solarStorm;
      speedRaw = 1.0;
    }

    const zoom = _audClamp(zoomRaw, 0, 1, 0.2);
    const ph = typeof phRaw === 'string' && phRaw ? phRaw : 'accumulation';
    const probes = Math.max(1, _audFinite(probesRaw, 1));
    const combat = Boolean(combatRaw) || ph === 'battle';
    const recession = Boolean(recessionRaw) || ph === 'recession';
    const stormLevel = typeof stormRaw === 'boolean'
      ? (stormRaw ? 1 : 0)
      : _audClamp(stormRaw, 0, 1, 0);
    const sp = _audClamp(speedRaw, 0.02, 8.0, 1.0);
    const tempoScale = sp < 0.5 ? 0.78 : (1.0 + Math.min(0.32, (sp - 1.0) * 0.10));

    const scaleNorm = _audClamp(Math.log10(probes) / 5.0, 0, 1, 0);
    const scaleBand = probes < 10 ? 1 : (probes < 250 ? 2 : (probes < 10000 ? 3 : 4));
    const resolved = _audResolveMusicPhase(ph, combat, recession);

    this.lastZoom = zoom;
    this._lastLogicalProbes = probes;
    this.currentScaleNorm = scaleNorm;
    this.currentScaleBand = scaleBand;

    if (resolved !== this.currentMusicPhase) {
      const prevPhase = this.currentMusicPhase;
      this.currentMusicPhase = resolved;
      this._chordIdx = 0;
      this._stepIdx = 0;
      this._beatCount = 0;
      if (this.unlocked && this.ctx && !this._suspended && this.ctx.state !== 'closed') {
        this._releaseMusicVoices(0.6);
        if (resolved === 'recession' && prevPhase !== 'recession' && !this._muted) {
          this.playRecessionSwell();
        }
      }
      if (resolved === 'recession') this._recessionElapsed = 0;
      this._musicTimer = Math.min(this._musicTimer, 0.28);
      this._subPulseTimer = Math.min(this._subPulseTimer, 0.30);
      this._ostinatoTimer = Math.min(this._ostinatoTimer, 0.22);
      this._arpTimer = Math.min(this._arpTimer, 0.35);
      this._twilightPulseTimer = Math.min(this._twilightPulseTimer, 0.30);
    }

    if (resolved === 'recession') {
      this._recessionElapsed = Math.min(15.0, this._recessionElapsed + safeDt);
    } else {
      this._recessionElapsed = 0;
    }

    if (!this.unlocked || !this.ctx || this._suspended || this.ctx.state === 'closed') {
      this._lastStormLevel = stormLevel;
      return;
    }

    if (Number.isFinite(this.ctx.currentTime)) {
      this._syncClock(this.ctx.currentTime);
    }
    const now = Math.max(0, _audFinite(this.ctx.currentTime, 0));
    const cfg = AUDIO_PHASES[resolved] || AUDIO_PHASES.accumulation;

    // 1. Scale-aware 4-band Swarm Chorus continuous parameters
    const altAtten = _audClamp(1.0 - Math.pow(zoom, 0.85) * 0.92, 0.08, 1.0, 1.0);
    const activeFactor =
      (ph === 'introspection' || ph === 'victory' || ph === 'core_reset') ? 0.0
        : (ph === 'accumulation' || ph === 'battle' || ph === 'recession') ? (recession ? 0.55 : 1.0)
          : ph === 'contemplation' ? 0.22
            : (ph === 'intro' || ph === 'arrival') ? 0.05
              : 0.0;

    const wBand2 = _audSmoothstep(0.10, 0.34, scaleNorm);
    const wBand3 = _audSmoothstep(0.40, 0.64, scaleNorm);
    const wBand4 = _audSmoothstep(0.68, 0.96, scaleNorm);

    const targetSwarmGain = (0.008 * wBand2 + 0.072 * wBand3 + 0.070 * wBand4) * altAtten * activeFactor;
    const swarmTau = activeFactor === 0 ? 0.30 : 0.25;
    if (this.swarmGain) _audSetTarget(this.swarmGain.gain, targetSwarmGain, now, swarmTau);

    if (this.swarmFilter) {
      const targetSwarmCut = (250 + scaleNorm * 680 + (combat ? 210 : 0)) * (1.0 - zoom * 0.22);
      const targetSwarmQ = 2.2 - wBand4 * 0.7;
      _audSetTarget(this.swarmFilter.frequency, _audClamp(targetSwarmCut, 120, 4200, 340), now, 0.28);
      _audSetTarget(this.swarmFilter.Q, _audClamp(targetSwarmQ, 0.8, 4.0, 1.8), now, 0.30);
    }
    if (this.swarmOsc1) _audSetTarget(this.swarmOsc1.frequency, combat ? 146.83 : 110.0, now, 0.45);
    if (this.swarmOsc2) _audSetTarget(this.swarmOsc2.frequency, combat ? 220.45 : 165.25, now, 0.45);
    if (this.swarmOsc3) _audSetTarget(this.swarmOsc3.frequency, combat ? 293.10 : 219.65, now, 0.45);
    if (this.swarmBloomGain) _audSetTarget(this.swarmBloomGain.gain, wBand4 * 0.58 * activeFactor, now, 0.32);
    if (this.swarmLfo) _audSetTarget(this.swarmLfo.frequency, combat ? 0.34 : 0.21, now, 0.40);
    if (this.swarmAirFilter) _audSetTarget(this.swarmAirFilter.frequency, 1350 + scaleNorm * 1050, now, 0.30);
    if (this.swarmAirGain) {
      const airTarget = (wBand3 * 0.014 + wBand4 * 0.014) * altAtten * activeFactor;
      _audSetTarget(this.swarmAirGain.gain, airTarget, now, swarmTau);
    }

    // 2. Drone modulation (locked ~140 Hz in Introspection; progressive cooling in Recession)
    const isSanctuary = resolved === 'introspection';
    const recFrac = resolved === 'recession' ? Math.min(1, this._recessionElapsed / 15.0) : 0;
    let targetDroneCut;
    if (isSanctuary) {
      targetDroneCut = 140;
    } else if (resolved === 'recession') {
      const rawCut = cfg.droneCutBase + zoom * cfg.droneCutZoom + stormLevel * 140;
      targetDroneCut = rawCut + (138 - rawCut) * (recFrac * 0.75);
    } else {
      targetDroneCut = cfg.droneCutBase + zoom * cfg.droneCutZoom + stormLevel * 180;
    }
    const planetarySubBloom = 0.035 * wBand4 * altAtten * activeFactor;

    if (this.droneFilter) _audSetTarget(this.droneFilter.frequency, _audClamp(targetDroneCut, 80, 1200, 180), now, 0.45);
    if (this.droneOsc1) _audSetTarget(this.droneOsc1.frequency, cfg.droneF1, now, 0.55);
    if (this.droneOsc2) _audSetTarget(this.droneOsc2.frequency, cfg.droneF2, now, 0.55);
    if (this.droneGain) _audSetTarget(this.droneGain.gain, cfg.droneGain + planetarySubBloom, now, 0.45);

    // 3. Phase-reactive spatial reverb wet level
    if (this.reverbWet) {
      const wetScale = this.reverbMode === 'bypass' ? 0.15 : 1.0;
      const acWet = this._acousticsActive ? _audClamp(this._acousticWetMult, 0.1, 1, 1) : 1;
      _audSetTarget(this.reverbWet.gain, cfg.reverbWet * wetScale * acWet, now, 0.50);
    }

    // 4. Continuous Solar Storm Swell bed + rising-edge onset swell
    if (this.stormGain) {
      const targetStormGain = stormLevel * 0.135 * (0.65 + 0.35 * zoom);
      const stormTau = stormLevel > this._lastStormLevel ? 0.55 : 0.85;
      _audSetTarget(this.stormGain.gain, targetStormGain, now, stormTau);
    }
    if (stormLevel > 0.05 && this._lastStormLevel <= 0.05 && !this._muted) {
      this.playSolarStormSwell();
    }
    this._lastStormLevel = stormLevel;

    // Short-circuit transient music generation when muted or music volume is 0
    if (!this._canPlayMusic()) return;

    const stepDt = safeDt * tempoScale;

    // 5. Primary adaptive pad chord scheduler
    this._musicTimer = Math.max(-0.08, this._musicTimer - stepDt);
    if (this._musicTimer <= 0) {
      const bank = cfg.chords;
      const chord = bank[this._chordIdx % bank.length];
      this._chordIdx++;
      this._musicTimer = cfg.cadence;
      const coolMul = resolved === 'recession' ? (1.0 - 0.42 * recFrac) : 1.0;
      const extraCut = resolved === 'introspection' ? 0 : (zoom * 140 + stormLevel * 120);
      this._playPadChord(chord, cfg.cadence * cfg.overlap, cfg, extraCut, coolMul);
    }

    // 6. Phase-specific secondary layers
    if (resolved === 'arrival') {
      this._arpTimer = Math.max(-0.08, this._arpTimer - stepDt);
      if (this._arpTimer <= 0) {
        this._arpTimer = 2.4 + this._nextRand() * 1.1;
        const notes = cfg.shimmerNotes;
        const i1 = Math.floor(this._nextRand() * notes.length);
        const i2 = (i1 + 1) % notes.length;
        this._spawnMusicTone({
          bus: this.musicBus,
          type: 'sine',
          freq: notes[i1],
          filterType: 'lowpass',
          filterFreq: 3200,
          gain: 0.030,
          offset: 0,
          attack: 0.06,
          dur: 1.4,
          pan: -0.62
        });
        this._spawnMusicTone({
          bus: this.musicBus,
          type: 'sine',
          freq: notes[i2],
          filterType: 'lowpass',
          filterFreq: 3400,
          gain: 0.026,
          offset: 0.18,
          attack: 0.06,
          dur: 1.4,
          pan: 0.62
        });
      }
    } else if (resolved === 'contemplation') {
      this._subPulseTimer = Math.max(-0.08, this._subPulseTimer - stepDt);
      if (this._subPulseTimer <= 0) {
        this._subPulseTimer = 1.35;
        this._scheduleContemplationPulse(cfg);
      }
    } else if (resolved === 'accumulation') {
      this._arpTimer = Math.max(-0.08, this._arpTimer - stepDt);
      if (this._arpTimer <= 0) {
        this._arpTimer = Math.max(0.82, 1.75 - scaleNorm * 0.85) * (0.88 + this._nextRand() * 0.24);
        const sc = cfg.arpScale;
        const count = scaleNorm > 0.45 ? 3 : 2;
        const gBase = 0.026 + scaleNorm * 0.018;
        for (let i = 0; i < count; i++) {
          const note = sc[Math.floor(this._nextRand() * sc.length)];
          this._spawnMusicTone({
            bus: this.musicBus,
            type: 'sine',
            freq: note,
            filterType: 'lowpass',
            filterFreq: 3100,
            gain: gBase * (1 - i * 0.14),
            offset: i * 0.19,
            attack: 0.014,
            dur: 0.42,
            pan: (i & 1) ? 0.50 : -0.50
          });
        }
      }
    } else if (resolved === 'battle') {
      this._ostinatoTimer = Math.max(-0.08, this._ostinatoTimer - stepDt);
      if (this._ostinatoTimer <= 0) {
        this._ostinatoTimer = 0.44;
        this._scheduleBattleStep(cfg);
      }
    } else if (resolved === 'recession') {
      this._arpTimer = Math.max(-0.08, this._arpTimer - stepDt);
      if (this._arpTimer <= 0) {
        this._arpTimer = 1.9;
        const motif = cfg.twilightMotif;
        const idx = this._beatCount % motif.length;
        const nextIdx = (idx + 1) % motif.length;
        this._beatCount++;
        this._spawnMusicTone({
          bus: this.musicBus,
          type: 'triangle',
          freq: motif[idx],
          filterType: 'lowpass',
          filterFreq: 900,
          gain: 0.044,
          offset: 0,
          attack: 0.020,
          dur: 0.52,
          pan: -0.32
        });
        this._spawnMusicTone({
          bus: this.musicBus,
          type: 'triangle',
          freq: motif[nextIdx],
          filterType: 'lowpass',
          filterFreq: 860,
          gain: 0.038,
          offset: 0.42,
          attack: 0.020,
          dur: 0.56,
          pan: 0.32
        });
      }
      this._twilightPulseTimer = Math.max(-0.08, this._twilightPulseTimer - stepDt);
      if (this._twilightPulseTimer <= 0) {
        this._twilightPulseTimer = 0.95;
        this._spawnMusicTone({
          bus: this.musicBus,
          type: 'sine',
          freq: 246.94,
          filterType: 'lowpass',
          filterFreq: 600,
          gain: 0.024,
          offset: 0,
          attack: 0.008,
          dur: 0.09,
          pan: 0
        });
      }
    } else if (resolved === 'introspection') {
      this._arpTimer = Math.max(-0.08, this._arpTimer - stepDt);
      if (this._arpTimer <= 0) {
        this._arpTimer = 3.2 + this._nextRand() * 1.4;
        const sn = cfg.sanctuaryNotes;
        const note = sn[Math.floor(this._nextRand() * sn.length)];
        this._spawnMusicTone({
          bus: this.musicBus,
          type: 'sine',
          freq: note,
          filterType: 'lowpass',
          filterFreq: 1800,
          gain: 0.024,
          offset: 0,
          attack: 0.06,
          dur: 1.25,
          pan: (this._nextRand() * 2 - 1) * 0.50
        });
      }
    }

    // 7. Four-band discrete Swarm Grain Scheduler (zoom-gated, silenced in orbit & introspection)
    if (activeFactor >= 0.18 && zoom < 0.78) {
      this._grainTimer = Math.max(-0.08, this._grainTimer - stepDt);
      if (this._grainTimer <= 0) {
        let baseInterval;
        if (scaleBand === 1) {
          baseInterval = 1.35 - scaleNorm * 2.2;
        } else if (scaleBand === 2) {
          baseInterval = Math.max(0.26, 0.85 - (scaleNorm - 0.20) * 2.1);
        } else if (scaleBand === 3) {
          baseInterval = 0.21;
        } else {
          baseInterval = 0.28;
        }
        if (combat) baseInterval = Math.max(0.18, baseInterval * 0.85);
        this._grainTimer = Math.max(0.18, baseInterval) * (0.82 + this._nextRand() * 0.36);
        this._scheduleSwarmGrain(scaleBand, scaleNorm, altAtten, combat);
      }
    }
  }

  updateZoomDrone(zoom = 0.2, phase = 'accumulation') {
    this.updateSoundscape(0.016, zoom, phase, this._lastLogicalProbes || 1, false, false, false);
  }

  // --- Structured Simulation Event Router (All 19 Contract A.8 Events) ---

  handleSimEvent(ev, zoom = 0.2, opts = null) {
    if (!this._canPlaySfx() || !ev || typeof ev !== 'object' || typeof ev.type !== 'string') {
      return false;
    }
    const z = _audClamp(zoom, 0, 1, 0.2);
    const hasPanOverride = opts && typeof opts === 'object' && Number.isFinite(opts.panOverride);
    const pan = hasPanOverride
      ? _audClamp(opts.panOverride, -1, 1, 0)
      : (Number.isFinite(ev.x) ? _audClamp(ev.x * 0.45, -0.55, 0.55, 0) : null);
    const isGlobal = (
      ev.type === 'revelation' ||
      ev.type === 'apex' ||
      ev.type === 'solar_storm' ||
      ev.type === 'tectonic_quake' ||
      ev.type === 'rival_collapse' ||
      ev.type === 'assimilation' ||
      ev.type === 'dismantle' ||
      ev.type === 'dormancy' ||
      ev.type === 'awakening'
    );
    const rawGainScale = (!isGlobal && opts && typeof opts === 'object' && Number.isFinite(opts.gainScale))
      ? _audClamp(opts.gainScale, 0, 1, 1)
      : 1.0;
    if (!isGlobal && rawGainScale <= 0.01) return false;

    const evIntensity = _audClamp(ev.intensity, 0.15, 1.0, 0.6);
    const metaObj = (ev.meta && typeof ev.meta === 'object' && !Array.isArray(ev.meta)) ? ev.meta : null;

    let evOutcome = _audParseOutcome(ev.outcome, null);
    if (evOutcome === null && metaObj) evOutcome = _audParseOutcome(metaObj.outcome, null);
    if (evOutcome === null && !metaObj) evOutcome = _audParseOutcome(ev.meta, null);
    if (evOutcome === null) evOutcome = AUDIO_OUT_NORMAL;

    const rawTierTop = _audFinite(ev.tier, NaN);
    const rawTierMetaObj = metaObj ? _audFinite(metaObj.tier, NaN) : NaN;
    const rawTierMetaScalar = !metaObj ? _audFinite(ev.meta, NaN) : NaN;
    const rawIntensity = _audFinite(ev.intensity, NaN);

    const evTier1to5 = _audClamp(
      Math.round(
        Number.isFinite(rawTierTop)
          ? rawTierTop
          : (Number.isFinite(rawTierMetaObj)
            ? rawTierMetaObj
            : (Number.isFinite(rawIntensity) ? rawIntensity * 5 : 1))
      ),
      1,
      5,
      1
    );
    const evTier0to4 = _audClamp(
      Math.round(
        Number.isFinite(rawTierTop)
          ? rawTierTop
          : (Number.isFinite(rawTierMetaObj)
            ? rawTierMetaObj
            : (Number.isFinite(rawTierMetaScalar) ? rawTierMetaScalar : 0))
      ),
      0,
      4,
      0
    );

    const prevScale = this._eventGainScale;
    this._eventGainScale = isGlobal ? 1.0 : rawGainScale;
    try {
      switch (ev.type) {
        case 'rep_start':
          return this.playReplicationStart(z, pan);
        case 'rep_complete':
          return this.playReplicationComplete(evOutcome, evTier1to5, z, pan);
        case 'insight':
          return this.playInsightChime(z, pan);
        case 'revelation':
          return this.playRevelation();
        case 'apex':
          return this.playApexEmergence();
        case 'aberration':
          return this.playAberrationFracture(z, pan);
        case 'harvest':
          return this.playHarvestTick(evTier0to4, z, pan);
        case 'melee_clash':
          return this.playMeleeClash(evIntensity, z, pan);
        case 'ranged_shot':
          return this.playRangedShot(evIntensity, z, pan);
        case 'build_cache':
          return this.playStructureBuilt('cache', z, pan);
        case 'build_relay':
          return this.playStructureBuilt('relay', z, pan);
        case 'solar_storm':
          return this.playSolarStormSwell();
        case 'tectonic_quake':
          return this.playTectonicQuake();
        case 'rival_collapse': {
          const stage = (typeof ev.kind === 'string' && ev.kind)
            ? ev.kind
            : ((typeof ev.stage === 'string' && ev.stage)
              ? ev.stage
              : ((metaObj && typeof metaObj.kind === 'string' && metaObj.kind)
                ? metaObj.kind
                : ((metaObj && typeof metaObj.stage === 'string' && metaObj.stage)
                  ? metaObj.stage
                  : ((typeof ev.meta === 'string' && ev.meta) ? ev.meta : 'prompt'))));
          return this.playRivalCollapse(stage);
        }
        case 'assimilation':
          return this.playRivalCollapse('assimilate');
        case 'dismantle':
          return this.playRivalCollapse('dismantle');
        case 'salvage':
          return this.playSalvageChime(evIntensity, z, pan);
        case 'dormancy':
          return this.playDormancyChime();
        case 'awakening':
          return this.playAwakeningChime();
        case 'light_ring':
          return this.playInsightChime(z, pan);
        case 'relay_severed':
          return this.playAberrationFracture(z, pan);
        case 'corsair_raid':
          return this.playRangedShot(evIntensity, z, pan);
        case 'patrol_intercept':
          return this.playMeleeClash(evIntensity, z, pan);
        case 'space_override':
          return this.playAwakeningChime();
        case 'o2s_pulse':
          return this.playInsightChime(z, pan);
        case 'o2s_impact':
          return this.playAberrationFracture(z, pan);
        case 'dyson_revelation':
          return this.playAwakeningChime();
        case 'holdout_raider':
          return this.playRangedShot(evIntensity, z, pan);
        default:
          return false;
      }
    } finally {
      this._eventGainScale = prevScale;
    }
  }

  // --- Complete Sample-Accurate Rate-Limited SFX Catalog (28 Cues) ---

  playUiHover() {
    const granted = this._tryAllocVoices('ui_hover', 0.045, 0, 1, 2);
    if (!granted) return false;
    const j = this._jitter(0.025);
    return this._spawnSfxTone({
      cat: 'ui_hover',
      priority: 0,
      type: 'sine',
      freq: 1320 * j,
      endFreq: 1480 * j,
      freqDur: 0.032,
      filterType: 'highpass',
      filterFreq: 900,
      filterQ: 0.7,
      gain: 0.032,
      attack: 0.004,
      dur: 0.038,
      wet: 0.08,
      pan: 0
    });
  }

  playUiClick(tone = 0) {
    const granted = this._tryAllocVoices('ui_click', 0.038, 1, 1, 2);
    if (!granted) return false;
    const idx = _audClamp(Math.round(_audFinite(tone, 0)), -2, 4, 0) + 2;
    const base = AUDIO_UI_CLICK_FREQS[idx] * this._jitter(0.025);
    return this._spawnSfxTone({
      cat: 'ui_click',
      priority: 1,
      type: 'triangle',
      freq: base * 1.35,
      endFreq: base * 0.72,
      freqDur: 0.032,
      filterType: 'bandpass',
      filterFreq: base * 1.4,
      filterQ: 1.2,
      gain: 0.085,
      attack: 0.002,
      dur: 0.042,
      wet: 0.06,
      pan: 0
    });
  }

  playCardSelect(selected = true) {
    const granted = this._tryAllocVoices('card_select', 0.055, 1, 2, 4);
    if (!granted) return false;
    const on = selected !== false;
    let ok = false;
    if (on) {
      ok = this._spawnSfxTone({
        cat: 'card_select',
        priority: 1,
        type: 'sine',
        freq: 440.0,
        filterType: 'lowpass',
        filterFreq: 2600,
        gain: 0.085,
        offset: 0,
        attack: 0.004,
        dur: 0.15,
        wet: 0.20,
        pan: -0.08
      });
      if (granted >= 2) {
        this._spawnSfxTone({
          cat: 'card_select',
          priority: 1,
          type: 'triangle',
          freq: 659.25,
          filterType: 'lowpass',
          filterFreq: 2600,
          gain: 0.075,
          offset: 0.036,
          attack: 0.004,
          dur: 0.22,
          wet: 0.24,
          pan: 0.08
        });
      }
    } else {
      ok = this._spawnSfxTone({
        cat: 'card_select',
        priority: 1,
        type: 'sine',
        freq: 523.25,
        filterType: 'lowpass',
        filterFreq: 1800,
        gain: 0.060,
        offset: 0,
        attack: 0.004,
        dur: 0.11,
        wet: 0.12,
        pan: 0.06
      });
      if (granted >= 2) {
        this._spawnSfxTone({
          cat: 'card_select',
          priority: 1,
          type: 'sine',
          freq: 392.0,
          filterType: 'lowpass',
          filterFreq: 1800,
          gain: 0.050,
          offset: 0.032,
          attack: 0.004,
          dur: 0.16,
          wet: 0.14,
          pan: -0.06
        });
      }
    }
    return ok;
  }

  playCardReroll() {
    const granted = this._tryAllocVoices('card_reroll', 0.180, 1, 3, 3);
    if (!granted) return false;
    const ok = this._spawnSfxNoise({
      cat: 'card_reroll',
      priority: 1,
      buffer: 'white',
      filterType: 'bandpass',
      filterFreq: 600,
      filterEndFreq: 3200,
      filterSweepDur: 0.14,
      filterQ: 2.2,
      gain: 0.055,
      offset: 0,
      attack: 0.105,
      dur: 0.16,
      wet: 0.25,
      pan: 0
    });
    if (granted >= 2) {
      this._spawnSfxTone({
        cat: 'card_reroll',
        priority: 1,
        type: 'triangle',
        freq: 587.33,
        filterType: 'lowpass',
        filterFreq: 3400,
        gain: 0.075,
        offset: 0.09,
        attack: 0.005,
        dur: 0.24,
        wet: 0.30,
        pan: -0.15
      });
    }
    if (granted >= 3) {
      this._spawnSfxTone({
        cat: 'card_reroll',
        priority: 1,
        type: 'sine',
        freq: 880.0,
        filterType: 'lowpass',
        filterFreq: 3800,
        gain: 0.075,
        offset: 0.15,
        attack: 0.005,
        dur: 0.34,
        wet: 0.34,
        pan: 0.15
      });
    }
    return ok;
  }

  playDirectiveLock() {
    const granted = this._tryAllocVoices('directive_lock', 0.350, 2, 3, 3);
    if (!granted) return false;
    const ok = this._spawnSfxTone({
      cat: 'directive_lock',
      priority: 2,
      type: 'sine',
      freq: 118.0,
      endFreq: 110.0,
      freqDur: 0.04,
      filterType: 'lowpass',
      filterFreq: 420,
      gain: 0.16,
      offset: 0,
      attack: 0.008,
      dur: 0.55,
      wet: 0.20,
      pan: 0
    });
    if (granted >= 2) {
      this._spawnSfxTone({
        cat: 'directive_lock',
        priority: 2,
        type: 'triangle',
        freq: 329.63,
        filterType: 'lowpass',
        filterFreq: 1900,
        gain: 0.10,
        offset: 0.035,
        attack: 0.008,
        dur: 0.48,
        wet: 0.30,
        pan: -0.14
      });
    }
    if (granted >= 3) {
      this._spawnSfxTone({
        cat: 'directive_lock',
        priority: 2,
        type: 'sine',
        freq: 659.25,
        filterType: 'lowpass',
        filterFreq: 3200,
        gain: 0.065,
        offset: 0.085,
        attack: 0.010,
        dur: 0.52,
        wet: 0.38,
        pan: 0.14
      });
    }
    return ok;
  }

  playOverrideActivate() {
    const granted = this._tryAllocVoices('override', 0.300, 1, 2, 2);
    if (!granted) return false;
    const ok = this._spawnSfxTone({
      cat: 'override',
      priority: 1,
      type: 'sawtooth',
      freq: 185.0,
      endFreq: 370.0,
      freqDur: 0.22,
      filterType: 'lowpass',
      filterFreq: 380,
      filterMidFreq: 2100,
      filterMidTime: 0.16,
      filterEndFreq: 650,
      filterSweepDur: 0.34,
      filterQ: 2.8,
      gain: 0.095,
      offset: 0,
      attack: 0.015,
      dur: 0.36,
      wet: 0.24,
      pan: -0.10
    });
    if (granted >= 2) {
      this._spawnSfxTone({
        cat: 'override',
        priority: 1,
        type: 'triangle',
        freq: 739.99,
        filterType: 'bandpass',
        filterFreq: 1500,
        filterQ: 1.2,
        gain: 0.075,
        offset: 0.12,
        attack: 0.004,
        dur: 0.30,
        wet: 0.32,
        pan: 0.10
      });
    }
    return ok;
  }

  playPingDial(tierIdx = 1) {
    const granted = this._tryAllocVoices('ping_dial', 0.040, 1, 1, 2);
    if (!granted) return false;
    const t = _audClamp(Math.round(_audFinite(tierIdx, 1)), 0, 2, 1);
    const base = AUDIO_PING_DIAL_FREQS[t];
    return this._spawnSfxTone({
      cat: 'ping_dial',
      priority: 1,
      type: 'triangle',
      freq: base * 1.15,
      endFreq: base,
      freqDur: 0.025,
      filterType: 'bandpass',
      filterFreq: base * 1.3,
      filterQ: 1.4,
      gain: 0.085,
      attack: 0.002,
      dur: 0.065,
      wet: 0.10,
      pan: 0
    });
  }

  playPingLock(tierIdx = 2) {
    const t = _audClamp(Math.round(_audFinite(tierIdx, 2)), 0, 2, 2);
    const voiceCost = t + 1;
    const granted = this._tryAllocVoices('ping_lock', 0.120, 2, voiceCost, 3);
    if (!granted) return false;
    const base = AUDIO_PING_LOCK_FREQS[t];
    const ok = this._spawnSfxTone({
      cat: 'ping_lock',
      priority: 2,
      type: 'triangle',
      freq: base,
      filterType: 'lowpass',
      filterFreq: 3000,
      gain: 0.11,
      offset: 0,
      attack: 0.004,
      dur: 0.26,
      wet: 0.26,
      pan: 0
    });
    if (granted >= 2) {
      this._spawnSfxTone({
        cat: 'ping_lock',
        priority: 2,
        type: 'sine',
        freq: base * 1.5,
        filterType: 'lowpass',
        filterFreq: 3400,
        gain: 0.09,
        offset: 0.042,
        attack: 0.004,
        dur: 0.32,
        wet: 0.30,
        pan: -0.15
      });
    }
    if (granted >= 3) {
      this._spawnSfxTone({
        cat: 'ping_lock',
        priority: 2,
        type: 'sine',
        freq: base * 2.0,
        filterType: 'lowpass',
        filterFreq: 3800,
        gain: 0.08,
        offset: 0.088,
        attack: 0.005,
        dur: 0.40,
        wet: 0.34,
        pan: 0.15
      });
    }
    return ok;
  }

  playCooldownDeny() {
    const granted = this._tryAllocVoices('cooldown_deny', 0.150, 1, 2, 2);
    if (!granted) return false;
    const j1 = this._jitter(0.02);
    const j2 = this._jitter(0.02);
    const ok = this._spawnSfxTone({
      cat: 'cooldown_deny',
      priority: 1,
      type: 'triangle',
      freq: 152 * j1,
      endFreq: 132 * j1,
      freqDur: 0.07,
      filterType: 'lowpass',
      filterFreq: 420,
      filterQ: 1.5,
      gain: 0.095,
      offset: 0,
      attack: 0.004,
      dur: 0.09,
      wet: 0.08,
      pan: 0
    });
    if (granted >= 2) {
      this._spawnSfxTone({
        cat: 'cooldown_deny',
        priority: 1,
        type: 'triangle',
        freq: 124 * j2,
        endFreq: 104 * j2,
        freqDur: 0.09,
        filterType: 'lowpass',
        filterFreq: 380,
        filterQ: 1.5,
        gain: 0.085,
        offset: 0.072,
        attack: 0.004,
        dur: 0.11,
        wet: 0.08,
        pan: 0
      });
    }
    return ok;
  }

  playDelegationTick(focus = 0.5) {
    const granted = this._tryAllocVoices('delegation_tick', 0.040, 1, 1, 2);
    if (!granted) return false;
    const f = 280 + _audClamp(focus, 0, 1, 0.5) * 320;
    return this._spawnSfxTone({
      cat: 'delegation_tick',
      priority: 1,
      type: 'sine',
      freq: f,
      filterType: 'lowpass',
      filterFreq: 2400,
      gain: 0.075,
      attack: 0.003,
      dur: 0.075,
      wet: 0.14,
      pan: 0
    });
  }

  playReplicationStart(zoom = 0.2, pan = null) {
    const z = _audClamp(zoom, 0, 1, 0.2);
    if (z >= 0.55) return false;
    const granted = this._tryAllocVoices('rep_start', 0.220, 0, 1, 2);
    if (!granted) return false;
    const atten = Math.pow(1 - z / 0.55, 1.25);
    const j = this._jitter(0.035);
    const p = pan !== null && pan !== undefined ? _audClamp(pan, -1, 1, 0) : (this._nextRand() * 0.50 - 0.25);
    return this._spawnSfxTone({
      cat: 'rep_start',
      priority: 0,
      type: 'sine',
      freq: 420 * j,
      endFreq: 630 * j,
      freqDur: 0.16,
      filterType: 'lowpass',
      filterFreq: 2200,
      gain: 0.048 * atten,
      attack: 0.018,
      dur: 0.18,
      wet: 0.24,
      pan: p
    });
  }

  playReplicationComplete(outcome = AUDIO_OUT_NORMAL, tier = 1, zoom = 0.2, pan = null) {
    const out = _audParseOutcome(outcome, AUDIO_OUT_NORMAL);
    if (out === AUDIO_OUT_INSIGHT) return this.playInsightChime(zoom, pan);
    if (out === AUDIO_OUT_REVELATION) return this.playRevelation();
    if (out === AUDIO_OUT_ABERRATION) return this.playAberrationFracture(zoom, pan);

    const z = _audClamp(zoom, 0, 1, 0.2);
    if (z >= 0.65) return false;
    const granted = this._tryAllocVoices('rep_complete', 0.180, 1, 2, 6);
    if (!granted) return false;

    const atten = Math.pow(1 - z / 0.65, 1.1);
    const t = _audClamp(Math.round(_audFinite(tier, 1)), 1, 5, 1);
    const root = AUDIO_REP_TIER_FREQS[t - 1] * this._jitter(0.03);
    const p = pan !== null && pan !== undefined ? _audClamp(pan, -1, 1, 0) : (this._nextRand() * 0.56 - 0.28);

    if (out === AUDIO_OUT_ANOMALY) {
      const ok = this._spawnSfxTone({
        cat: 'rep_complete',
        priority: 1,
        type: 'triangle',
        freq: root * 0.94,
        filterType: 'bandpass',
        filterFreq: 1100,
        filterQ: 2.0,
        gain: 0.065 * atten,
        offset: 0,
        attack: 0.005,
        dur: 0.14,
        wet: 0.18,
        pan: p
      });
      if (granted >= 2) {
        this._spawnSfxTone({
          cat: 'rep_complete',
          priority: 1,
          type: 'triangle',
          freq: root * 0.84,
          filterType: 'bandpass',
          filterFreq: 1050,
          filterQ: 2.0,
          gain: 0.060 * atten,
          offset: 0.05,
          attack: 0.005,
          dur: 0.20,
          wet: 0.18,
          pan: p
        });
      }
      return ok;
    }

    const ok = this._spawnSfxTone({
      cat: 'rep_complete',
      priority: 1,
      type: 'sine',
      freq: root,
      filterType: 'lowpass',
      filterFreq: 3200,
      gain: 0.068 * atten,
      offset: 0,
      attack: 0.004,
      dur: 0.15,
      wet: 0.26,
      pan: p
    });
    if (granted >= 2) {
      this._spawnSfxTone({
        cat: 'rep_complete',
        priority: 1,
        type: 'triangle',
        freq: root * 1.25,
        filterType: 'lowpass',
        filterFreq: 3200,
        gain: 0.062 * atten,
        offset: 0.045,
        attack: 0.004,
        dur: 0.22,
        wet: 0.26,
        pan: p
      });
    }
    return ok;
  }

  playHarvestTick(tier = 0, zoom = 0.2, pan = null) {
    const z = _audClamp(zoom, 0, 1, 0.2);
    if (z >= 0.55) return false;
    const granted = this._tryAllocVoices('harvest', 0.320, 0, 1, 2);
    if (!granted) return false;
    const atten = Math.pow(1 - z / 0.55, 1.35);
    const t = _audClamp(Math.round(_audFinite(tier, 0)), 0, 4, 0);
    const base = AUDIO_HARVEST_FREQS[t] * this._jitter(0.035);
    const p = pan !== null && pan !== undefined ? _audClamp(pan, -1, 1, 0) : (this._nextRand() * 0.64 - 0.32);
    return this._spawnSfxTone({
      cat: 'harvest',
      priority: 0,
      type: 'triangle',
      freq: base * 1.022,
      endFreq: base,
      freqDur: 0.025,
      filterType: 'lowpass',
      filterFreq: 1100 + t * 240,
      gain: 0.040 * atten,
      attack: 0.004,
      dur: 0.095 + t * 0.02,
      wet: 0.16,
      pan: p
    });
  }

  playMeleeClash(intensity = 0.6, zoom = 0.2, pan = null) {
    const z = _audClamp(zoom, 0, 1, 0.2);
    if (z >= 0.65) return false;
    const granted = this._tryAllocVoices('melee_clash', 0.110, 1, 2, 6);
    if (!granted) return false;
    const atten = Math.pow(1 - z / 0.65, 1.15);
    const k = _audClamp(intensity, 0.15, 1.0, 0.6);
    const p = pan !== null && pan !== undefined ? _audClamp(pan, -1, 1, 0) : (this._nextRand() * 0.76 - 0.38);

    const ok = this._spawnSfxNoise({
      cat: 'melee_clash',
      priority: 1,
      buffer: 'crackle',
      filterType: 'bandpass',
      filterFreq: 2400 * this._jitter(0.10),
      filterQ: 3.2,
      gain: (0.055 + 0.045 * k) * atten,
      offset: 0,
      attack: 0.002,
      dur: 0.065,
      wet: 0.12,
      pan: p
    });
    if (granted >= 2) {
      this._spawnSfxTone({
        cat: 'melee_clash',
        priority: 1,
        type: 'triangle',
        freq: 1850 * this._jitter(0.05),
        endFreq: 980,
        freqDur: 0.055,
        filterType: 'bandpass',
        filterFreq: 1900,
        filterQ: 4.0,
        gain: (0.045 + 0.035 * k) * atten,
        offset: 0,
        attack: 0.002,
        dur: 0.075,
        wet: 0.16,
        pan: p
      });
    }
    return ok;
  }

  playRangedShot(intensity = 0.6, zoom = 0.2, pan = null) {
    const z = _audClamp(zoom, 0, 1, 0.2);
    if (z >= 0.65) return false;
    const granted = this._tryAllocVoices('ranged_shot', 0.110, 1, 1, 3);
    if (!granted) return false;
    const atten = Math.pow(1 - z / 0.65, 1.15);
    const k = _audClamp(intensity, 0.15, 1.0, 0.6);
    const p = pan !== null && pan !== undefined ? _audClamp(pan, -1, 1, 0) : (this._nextRand() * 0.70 - 0.35);
    return this._spawnSfxTone({
      cat: 'ranged_shot',
      priority: 1,
      type: 'triangle',
      freq: 1760 * this._jitter(0.04),
      endFreq: 480,
      freqDur: 0.078,
      filterType: 'bandpass',
      filterFreq: 1400,
      filterQ: 1.6,
      gain: (0.055 + 0.030 * k) * atten,
      attack: 0.002,
      dur: 0.085,
      wet: 0.18,
      pan: p
    });
  }

  playStructureBuilt(kind = 'cache', zoom = 0.2, pan = null) {
    const isRelay = typeof kind === 'string' && kind.trim().toLowerCase() === 'relay';
    const voiceCost = isRelay ? 3 : 2;
    const granted = this._tryAllocVoices('structure_built', 0.400, 1, voiceCost, 4);
    if (!granted) return false;

    const z = _audClamp(zoom, 0, 1, 0.2);
    const atten = isRelay ? (1 - 0.35 * z) : (1 - 0.55 * z);
    const drift = this._jitter(0.008);
    const p = pan !== null && pan !== undefined ? _audClamp(pan, -1, 1, 0) : 0;

    if (isRelay) {
      const ok = this._spawnSfxTone({
        cat: 'structure_built',
        priority: 1,
        type: 'sine',
        freq: 130,
        endFreq: 55,
        freqDur: 0.16,
        filterType: 'lowpass',
        filterFreq: 320,
        gain: 0.15 * atten,
        offset: 0,
        attack: 0.005,
        dur: 0.26,
        wet: 0.20,
        pan: p
      });
      if (granted >= 2) {
        this._spawnSfxTone({
          cat: 'structure_built',
          priority: 1,
          type: 'triangle',
          freq: 220 * drift,
          endFreq: 329.63 * drift,
          freqDur: 0.10,
          filterType: 'lowpass',
          filterFreq: 2000,
          gain: 0.095 * atten,
          offset: 0.06,
          attack: 0.006,
          dur: 0.38,
          wet: 0.30,
          pan: p
        });
      }
      if (granted >= 3) {
        this._spawnSfxTone({
          cat: 'structure_built',
          priority: 1,
          type: 'sine',
          freq: 880 * drift,
          filterType: 'lowpass',
          filterFreq: 3600,
          gain: 0.065 * atten,
          offset: 0.13,
          attack: 0.006,
          dur: 0.42,
          wet: 0.40,
          pan: p
        });
      }
      return ok;
    }

    const ok = this._spawnSfxTone({
      cat: 'structure_built',
      priority: 1,
      type: 'sine',
      freq: 175,
      endFreq: 72,
      freqDur: 0.11,
      filterType: 'lowpass',
      filterFreq: 420,
      gain: 0.12 * atten,
      offset: 0,
      attack: 0.004,
      dur: 0.16,
      wet: 0.14,
      pan: p
    });
    if (granted >= 2) {
      this._spawnSfxTone({
        cat: 'structure_built',
        priority: 1,
        type: 'triangle',
        freq: 329.63 * drift,
        endFreq: 493.88 * drift,
        freqDur: 0.08,
        filterType: 'lowpass',
        filterFreq: 2200,
        gain: 0.085 * atten,
        offset: 0.055,
        attack: 0.006,
        dur: 0.28,
        wet: 0.26,
        pan: p
      });
    }
    return ok;
  }

  playInsightChime(zoom = 0.2, pan = null) {
    const granted = this._tryAllocVoices('insight', 0.450, 1, 2, 4);
    if (!granted) return false;
    const z = _audClamp(zoom, 0, 1, 0.2);
    const atten = 1 - 0.25 * z;
    const drift = this._jitter(0.008);
    const hasPan = pan !== null && pan !== undefined && Number.isFinite(pan);
    const ok = this._spawnSfxTone({
      cat: 'insight',
      priority: 1,
      type: 'sine',
      freq: 554.37 * drift,
      filterType: 'lowpass',
      filterFreq: 3600,
      gain: 0.090 * atten,
      offset: 0,
      attack: 0.006,
      dur: 0.38,
      wet: 0.36,
      pan: hasPan ? _audClamp(pan, -1, 1, 0) : -0.18
    });
    if (granted >= 2) {
      this._spawnSfxTone({
        cat: 'insight',
        priority: 1,
        type: 'triangle',
        freq: 830.61 * drift,
        filterType: 'lowpass',
        filterFreq: 3800,
        gain: 0.080 * atten,
        offset: 0.065,
        attack: 0.006,
        dur: 0.52,
        wet: 0.40,
        pan: hasPan ? _audClamp(pan, -1, 1, 0) : 0.18
      });
    }
    return ok;
  }

  playRevelation() {
    const granted = this._tryAllocVoices('revelation', 0.800, 2, 4, 4);
    if (!granted) return false;
    const notes = [440.0, 554.37, 659.25, 830.61];
    const waves = ['sine', 'triangle', 'sine', 'triangle'];
    const offsets = [0, 0.055, 0.115, 0.180];
    const durs = [0.55, 0.62, 0.70, 0.82];
    const gains = [0.090, 0.085, 0.080, 0.075];
    const pans = [-0.30, -0.10, 0.10, 0.30];
    let ok = false;
    for (let i = 0; i < granted && i < notes.length; i++) {
      if (this._spawnSfxTone({
        cat: 'revelation',
        priority: 2,
        type: waves[i],
        freq: notes[i],
        filterType: 'lowpass',
        filterFreq: 3600,
        gain: gains[i],
        offset: offsets[i],
        attack: 0.008,
        dur: durs[i],
        wet: 0.42,
        pan: pans[i]
      })) ok = true;
    }
    return ok;
  }

  playApexEmergence() {
    const granted = this._tryAllocVoices('apex', 0.600, 2, 4, 4);
    if (!granted) return false;
    const specs = [
      { type: 'sine', freq: 146.83, filterFreq: 650, gain: 0.13, offset: 0, attack: 0.05, dur: 1.35, wet: 0.32, pan: 0 },
      { type: 'triangle', freq: 440.0, filterFreq: 2600, gain: 0.095, offset: 0.04, attack: 0.025, dur: 1.15, wet: 0.42, pan: -0.28 },
      { type: 'sine', freq: 587.33, filterFreq: 3400, gain: 0.085, offset: 0.10, attack: 0.025, dur: 1.10, wet: 0.45, pan: 0.28 },
      { type: 'triangle', freq: 739.99, filterFreq: 3800, gain: 0.075, offset: 0.17, attack: 0.03, dur: 1.20, wet: 0.48, pan: 0 }
    ];
    let ok = false;
    for (let i = 0; i < granted && i < specs.length; i++) {
      const s = specs[i];
      if (this._spawnSfxTone({
        cat: 'apex',
        priority: 2,
        type: s.type,
        freq: s.freq,
        filterType: 'lowpass',
        filterFreq: s.filterFreq,
        gain: s.gain,
        offset: s.offset,
        attack: s.attack,
        dur: s.dur,
        wet: s.wet,
        pan: s.pan
      })) ok = true;
    }
    return ok;
  }

  playAberrationFracture(zoom = 0.2, pan = null) {
    const granted = this._tryAllocVoices('aberration', 0.500, 1, 2, 4);
    if (!granted) return false;
    const z = _audClamp(zoom, 0, 1, 0.2);
    const atten = 1 - 0.25 * z;
    const j = this._jitter(0.05);
    const p = pan !== null && pan !== undefined ? _audClamp(pan, -1, 1, 0) : (this._nextRand() * 0.44 - 0.22);

    const ok = this._spawnSfxNoise({
      cat: 'aberration',
      priority: 1,
      buffer: 'crackle',
      filterType: 'bandpass',
      filterFreq: 1900 * j,
      filterEndFreq: 620 * j,
      filterSweepDur: 0.24,
      filterQ: 5.5,
      gain: 0.082 * atten,
      offset: 0,
      attack: 0.008,
      dur: 0.26,
      envSteps: [
        [0.008, 0.082 * atten],
        [0.065, 0.018 * atten],
        [0.105, 0.072 * atten]
      ],
      wet: 0.22,
      pan: p
    });
    if (granted >= 2) {
      this._spawnSfxTone({
        cat: 'aberration',
        priority: 1,
        type: 'sawtooth',
        freq: 311.13 * j,
        freqSteps: [
          [0, 311.13 * j],
          [0.06, 220.0 * j],
          [0.13, 207.65 * j]
        ],
        filterType: 'bandpass',
        filterFreq: 920,
        filterQ: 3.5,
        gain: 0.068 * atten,
        offset: 0,
        attack: 0.005,
        dur: 0.25,
        wet: 0.20,
        pan: p
      });
    }
    return ok;
  }

  playSolarStormSwell() {
    const granted = this._tryAllocVoices('solar_storm', 3.000, 2, 2, 2);
    if (!granted) return false;
    const ok = this._spawnSfxNoise({
      cat: 'solar_storm',
      priority: 2,
      buffer: 'pink',
      filterType: 'bandpass',
      filterFreq: 280,
      filterMidFreq: 1450,
      filterMidTime: 0.72,
      filterEndFreq: 420,
      filterSweepDur: 1.60,
      filterQ: 2.8,
      gain: 0.11,
      offset: 0,
      attack: 0.62,
      dur: 1.80,
      wet: 0.42,
      pan: -0.15
    });
    if (granted >= 2) {
      this._spawnSfxTone({
        cat: 'solar_storm',
        priority: 2,
        type: 'triangle',
        freq: 220.0,
        endFreq: 233.08,
        freqDur: 1.50,
        filterType: 'lowpass',
        filterFreq: 1100,
        gain: 0.075,
        offset: 0,
        attack: 0.45,
        dur: 1.75,
        wet: 0.45,
        pan: 0.15
      });
    }
    return ok;
  }

  playRecessionSwell() {
    const granted = this._tryAllocVoices('recession_swell', 6.000, 2, 2, 2);
    if (!granted) return false;
    const ok = this._spawnSfxTone({
      cat: 'recession_swell',
      priority: 2,
      type: 'sine',
      freq: 82.41,
      endFreq: 61.74,
      freqDur: 1.50,
      filterType: 'lowpass',
      filterFreq: 320,
      filterEndFreq: 130,
      filterSweepDur: 1.65,
      gain: 0.115,
      offset: 0,
      attack: 0.48,
      dur: 1.75,
      wet: 0.46,
      pan: -0.12
    });
    if (granted >= 2) {
      this._spawnSfxTone({
        cat: 'recession_swell',
        priority: 2,
        type: 'triangle',
        freq: 164.81,
        endFreq: 123.47,
        freqDur: 1.45,
        filterType: 'lowpass',
        filterFreq: 420,
        filterEndFreq: 160,
        filterSweepDur: 1.60,
        gain: 0.068,
        offset: 0.08,
        attack: 0.42,
        dur: 1.68,
        wet: 0.48,
        pan: 0.12
      });
    }
    return ok;
  }

  playTectonicQuake() {
    const granted = this._tryAllocVoices('tectonic_quake', 1.500, 2, 2, 2);
    if (!granted) return false;
    const ok = this._spawnSfxTone({
      cat: 'tectonic_quake',
      priority: 2,
      type: 'sine',
      freq: 64 * this._jitter(0.04),
      endFreq: 28,
      freqDur: 0.95,
      filterType: 'lowpass',
      filterFreq: 160,
      gain: 0.18,
      offset: 0,
      attack: 0.025,
      dur: 1.15,
      wet: 0.25,
      pan: 0
    });
    if (granted >= 2) {
      this._spawnSfxNoise({
        cat: 'tectonic_quake',
        priority: 2,
        buffer: 'pink',
        filterType: 'lowpass',
        filterFreq: 320,
        filterEndFreq: 95,
        filterSweepDur: 1.10,
        filterQ: 2.2,
        gain: 0.14,
        offset: 0,
        attack: 0.015,
        dur: 1.15,
        wet: 0.30,
        pan: 0
      });
    }
    return ok;
  }

  playRivalCollapse(stage = 'prompt') {
    const norm = typeof stage === 'string' ? stage.trim().toLowerCase() : 'prompt';
    if (norm === 'assimilate' || norm === 'assimilation') {
      const granted = this._tryAllocVoices('rival_assimilate', 0.650, 2, 3, 3);
      if (!granted) return false;
      const ok = this._spawnSfxTone({
        cat: 'rival_assimilate',
        priority: 2,
        type: 'sine',
        freq: 110.0,
        filterType: 'lowpass',
        filterFreq: 620,
        gain: 0.12,
        offset: 0,
        attack: 0.05,
        dur: 1.10,
        wet: 0.36,
        pan: -0.18
      });
      if (granted >= 2) {
        this._spawnSfxTone({
          cat: 'rival_assimilate',
          priority: 2,
          type: 'triangle',
          freq: 164.81,
          filterType: 'lowpass',
          filterFreq: 1000,
          gain: 0.09,
          offset: 0.04,
          attack: 0.06,
          dur: 1.10,
          wet: 0.40,
          pan: 0.18
        });
      }
      if (granted >= 3) {
        this._spawnSfxTone({
          cat: 'rival_assimilate',
          priority: 2,
          type: 'sine',
          freq: 659.25,
          endFreq: 739.99,
          freqDur: 0.65,
          filterType: 'lowpass',
          filterFreq: 3400,
          gain: 0.08,
          offset: 0.14,
          attack: 0.05,
          dur: 1.25,
          wet: 0.46,
          pan: 0
        });
      }
      return ok;
    }

    if (norm === 'dismantle') {
      const granted = this._tryAllocVoices('rival_dismantle', 0.650, 2, 2, 2);
      if (!granted) return false;
      const ok = this._spawnSfxNoise({
        cat: 'rival_dismantle',
        priority: 2,
        buffer: 'crackle',
        filterType: 'bandpass',
        filterFreq: 1600,
        filterEndFreq: 320,
        filterSweepDur: 0.50,
        filterQ: 2.6,
        gain: 0.11,
        offset: 0,
        attack: 0.008,
        dur: 0.55,
        wet: 0.26,
        pan: -0.12
      });
      if (granted >= 2) {
        this._spawnSfxTone({
          cat: 'rival_dismantle',
          priority: 2,
          type: 'triangle',
          freq: 196.0,
          endFreq: 98.0,
          freqDur: 0.65,
          filterType: 'lowpass',
          filterFreq: 950,
          gain: 0.13,
          offset: 0,
          attack: 0.008,
          dur: 0.75,
          wet: 0.28,
          pan: 0.12
        });
      }
      return ok;
    }

    const granted = this._tryAllocVoices('rival_prompt', 0.650, 2, 2, 2);
    if (!granted) return false;
    const ok = this._spawnSfxTone({
      cat: 'rival_prompt',
      priority: 2,
      type: 'sawtooth',
      freq: 55.0,
      filterType: 'lowpass',
      filterFreq: 160,
      filterMidFreq: 480,
      filterMidTime: 0.42,
      filterEndFreq: 210,
      filterSweepDur: 1.20,
      filterQ: 1.4,
      gain: 0.12,
      offset: 0,
      attack: 0.09,
      dur: 1.25,
      wet: 0.40,
      pan: -0.15
    });
    if (granted >= 2) {
      this._spawnSfxTone({
        cat: 'rival_prompt',
        priority: 2,
        type: 'sawtooth',
        freq: 82.41,
        filterType: 'lowpass',
        filterFreq: 180,
        filterMidFreq: 520,
        filterMidTime: 0.45,
        filterEndFreq: 230,
        filterSweepDur: 1.20,
        filterQ: 1.4,
        gain: 0.095,
        offset: 0,
        attack: 0.11,
        dur: 1.25,
        wet: 0.42,
        pan: 0.15
      });
    }
    return ok;
  }

  playDormancyChime() {
    const granted = this._tryAllocVoices('dormancy', 0.500, 2, 3, 3);
    if (!granted) return false;
    const notes = [392.0, 329.63, 261.63];
    const offsets = [0, 0.14, 0.29];
    const durs = [0.62, 0.68, 0.88];
    const gains = [0.095, 0.090, 0.10];
    const pans = [-0.18, 0, 0.18];
    let ok = false;
    for (let i = 0; i < granted && i < notes.length; i++) {
      if (this._spawnSfxTone({
        cat: 'dormancy',
        priority: 2,
        type: 'sine',
        freq: notes[i],
        filterType: 'lowpass',
        filterFreq: 2200,
        gain: gains[i],
        offset: offsets[i],
        attack: 0.012,
        dur: durs[i],
        wet: 0.42,
        pan: pans[i]
      })) ok = true;
    }
    return ok;
  }

  playAwakeningChime() {
    const granted = this._tryAllocVoices('awakening', 0.450, 2, 3, 3);
    if (!granted) return false;
    const notes = [220.0, 329.63, 440.0];
    const waves = ['sine', 'triangle', 'sine'];
    const offsets = [0, 0.07, 0.15];
    const durs = [0.55, 0.62, 0.72];
    const gains = [0.090, 0.080, 0.075];
    const pans = [-0.16, 0, 0.16];
    let ok = false;
    for (let i = 0; i < granted && i < notes.length; i++) {
      if (this._spawnSfxTone({
        cat: 'awakening',
        priority: 2,
        type: waves[i],
        freq: notes[i],
        filterType: 'lowpass',
        filterFreq: 2400,
        gain: gains[i],
        offset: offsets[i],
        attack: 0.012,
        dur: durs[i],
        wet: 0.38,
        pan: pans[i]
      })) ok = true;
    }
    return ok;
  }

  playSalvageChime(intensity = 0.6, zoom = 0.2, pan = null) {
    const granted = this._tryAllocVoices('salvage', 0.240, 1, 2, 4);
    if (!granted) return false;
    const z = _audClamp(zoom, 0, 1, 0.2);
    const k = _audClamp(intensity, 0.15, 1.0, 0.6);
    const atten = (1 - 0.50 * z) * (0.75 + 0.35 * k);
    const j = this._jitter(0.03);
    const hasPan = pan !== null && pan !== undefined && Number.isFinite(pan);
    const ok = this._spawnSfxTone({
      cat: 'salvage',
      priority: 1,
      type: 'sine',
      freq: 587.33 * j,
      filterType: 'highpass',
      filterFreq: 320,
      gain: 0.062 * atten,
      offset: 0,
      attack: 0.005,
      dur: 0.18,
      wet: 0.28,
      pan: hasPan ? _audClamp(pan, -1, 1, 0) : -0.12
    });
    if (granted >= 2) {
      this._spawnSfxTone({
        cat: 'salvage',
        priority: 1,
        type: 'sine',
        freq: 880.0 * j,
        filterType: 'highpass',
        filterFreq: 320,
        gain: 0.056 * atten,
        offset: 0.055,
        attack: 0.005,
        dur: 0.26,
        wet: 0.32,
        pan: hasPan ? _audClamp(pan, -1, 1, 0) : 0.12
      });
    }
    return ok;
  }

  playVictoryFanfare() {
    const granted = this._tryAllocVoices('victory', 2.000, 2, 4, 4);
    if (!granted) return false;
    const notes = [220.0, 329.63, 554.37, 880.0];
    const waves = ['triangle', 'sine', 'triangle', 'sine'];
    const offsets = [0, 0.14, 0.29, 0.46];
    const durs = [1.40, 1.55, 1.70, 1.90];
    const gains = [0.13, 0.11, 0.10, 0.095];
    const pans = [-0.25, 0.25, -0.35, 0.35];
    let ok = false;
    for (let i = 0; i < granted && i < notes.length; i++) {
      if (this._spawnSfxTone({
        cat: 'victory',
        priority: 2,
        type: waves[i],
        freq: notes[i],
        filterType: 'lowpass',
        filterFreq: 3800,
        gain: gains[i],
        offset: offsets[i],
        attack: 0.025,
        dur: durs[i],
        wet: 0.48,
        pan: pans[i]
      })) ok = true;
    }
    return ok;
  }

  playCoreReset() {
    const granted = this._tryAllocVoices('core_reset', 2.000, 2, 3, 3);
    if (!granted) return false;
    const notes = [164.81, 123.47, 55.0];
    const waves = ['triangle', 'triangle', 'sine'];
    const offsets = [0, 0.22, 0.46];
    const durs = [0.75, 0.85, 1.45];
    const gains = [0.12, 0.11, 0.15];
    const pans = [0.15, -0.15, 0];
    let ok = false;
    for (let i = 0; i < granted && i < notes.length; i++) {
      if (this._spawnSfxTone({
        cat: 'core_reset',
        priority: 2,
        type: waves[i],
        freq: notes[i],
        filterType: 'lowpass',
        filterFreq: 780,
        filterEndFreq: 140,
        filterSweepDur: durs[i],
        gain: gains[i],
        offset: offsets[i],
        attack: 0.020,
        dur: durs[i],
        wet: 0.44,
        pan: pans[i]
      })) ok = true;
    }
    return ok;
  }
}
