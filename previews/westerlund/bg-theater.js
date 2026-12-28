// Pure, deterministic Tier-3 procgen background battle theater wrapping around scale-battle.js (20–200+ km shell).
// Simulates distant battle fronts, capital duels, flanking clashes, missile exchanges, pursuits, and drifting wreck fields,
// with zero-copy TypedArray snapshots, faction combat signatures, macro-battle tide coupling, and reinforcement/retreat hooks.
// No drawing, no three.js, no Math.random, no Date.

import { planPath } from './nav-path.js';
import { createTimeState, stepTime } from './nav-time.js';
import { createScaleBattle, addShip, CLASS_NAMES as SB_CLASS_NAMES, SHIP_CLASSES as SB_SHIP_CLASSES } from './scale-battle.js';

const TAU = Math.PI * 2;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const EPS = 1e-6;

export const STREAK_KIND = Object.freeze({
  rail: 0,
  lance: 1,
  missile: 2,
  beam: 3,
  flak: 4,
  fold: 5,
});

export const FLASH_KIND = Object.freeze({
  shield: 0,
  hit: 1,
  flak: 2,
  kill: 3,
  reactorBloom: 4,
});

export const SECTOR_KINDS = Object.freeze([
  'capital-duel',
  'flank-clash',
  'missile-exchange',
  'pursuit',
  'wreck-field',
]);

export const CLASS_NAMES = Object.freeze(['fighter', 'corvette', 'destroyer', 'cruiser', 'capital', 'flagship', 'sovereign']);
const CLASS_ID = Object.freeze({ fighter: 0, corvette: 1, destroyer: 2, cruiser: 3, capital: 4, flagship: 5, sovereign: 6 });

export const THEATER_SCALES = Object.freeze({
  skirmish: 12,
  fleet: 24,
  siege: 36,
  armada: 48,
});

export const FACTION_STYLES = Object.freeze({
  exu: Object.freeze({
    doctrine: 'line', primaryKind: STREAK_KIND.rail, secondaryKind: STREAK_KIND.missile,
    agility: 0.9, salvoRate: 1.0, lanceShare: 0.05, foldShare: 0, colorHint: '#9fd6ff',
  }),
  gfd: Object.freeze({
    doctrine: 'siege', primaryKind: STREAK_KIND.lance, secondaryKind: STREAK_KIND.rail,
    agility: 0.72, salvoRate: 0.85, lanceShare: 0.62, foldShare: 0, colorHint: '#ffcf70',
  }),
  nmb: Object.freeze({
    doctrine: 'raider', primaryKind: STREAK_KIND.missile, secondaryKind: STREAK_KIND.rail,
    agility: 1.15, salvoRate: 1.12, lanceShare: 0.08, foldShare: 0, colorHint: '#b9a2ff',
  }),
  cng: Object.freeze({
    doctrine: 'knife', primaryKind: STREAK_KIND.beam, secondaryKind: STREAK_KIND.rail,
    agility: 1.75, salvoRate: 1.25, lanceShare: 0.05, foldShare: 0, colorHint: '#8cecc8',
  }),
  mma: Object.freeze({
    doctrine: 'swarm', primaryKind: STREAK_KIND.beam, secondaryKind: STREAK_KIND.missile,
    agility: 1.28, salvoRate: 1.08, lanceShare: 0.04, foldShare: 0, colorHint: '#9ee670',
  }),
  asi: Object.freeze({
    doctrine: 'precision', primaryKind: STREAK_KIND.beam, secondaryKind: STREAK_KIND.lance,
    agility: 1.05, salvoRate: 1.18, lanceShare: 0.25, foldShare: 0, colorHint: '#5eead4',
  }),
  uic: Object.freeze({
    doctrine: 'standoff', primaryKind: STREAK_KIND.beam, secondaryKind: STREAK_KIND.missile,
    agility: 0.88, salvoRate: 0.96, lanceShare: 0.14, foldShare: 0, colorHint: '#a8d1ff',
  }),
  spc: Object.freeze({
    doctrine: 'convoy', primaryKind: STREAK_KIND.missile, secondaryKind: STREAK_KIND.flak,
    agility: 0.95, salvoRate: 0.9, lanceShare: 0.02, foldShare: 0, colorHint: '#e5b887',
  }),
  jsn: Object.freeze({
    doctrine: 'phalanx', primaryKind: STREAK_KIND.rail, secondaryKind: STREAK_KIND.beam,
    agility: 0.82, salvoRate: 1.02, lanceShare: 0.16, foldShare: 0, colorHint: '#d8dee9',
  }),
  xft: Object.freeze({
    doctrine: 'fold', primaryKind: STREAK_KIND.fold, secondaryKind: STREAK_KIND.beam,
    agility: 1.35, salvoRate: 0.92, lanceShare: 0, foldShare: 0.65, colorHint: '#c084fc',
  }),
});

export const DEFAULTS = Object.freeze({
  innerRadius: 18000,
  outerRadius: 180000,
  maxCraft: 1024,
  maxStreaks: 512,
  maxFlashes: 256,
  maxHulks: 256,
  maxReinforcements: 32,
  reinforceCooldownSec: 25,
  tideInfluence: 0.35,
  flagshipShock: 0.22,
  hulkCoolRate: 0.015,
  minStepDt: 0.001,
  maxStepDt: 1.0,
});

const SERIALIZED_ARRAYS = [
  'cAlive', 'cTeam', 'cCls', 'cSector', 'cX', 'cY', 'cZ', 'cVX', 'cVY', 'cVZ', 'cThrottle',
  'sAlive', 'sTeam', 'sKind', 'sX0', 'sY0', 'sZ0', 'sX1', 'sY1', 'sZ1', 'sAge', 'sLife', 'sIntensity',
  'fAlive', 'fTeam', 'fKind', 'fX', 'fY', 'fZ', 'fRadius', 'fAge', 'fLife', 'fTemp',
  'hAlive', 'hTeam', 'hCls', 'hX', 'hY', 'hZ', 'hVX', 'hVY', 'hVZ', 'hRadius', 'hHeat',
];

const SECTOR_STATES = new Set(['closing', 'engaged', 'breaking0', 'breaking1', 'cleared0', 'cleared1', 'wreck-field']);

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const isFinV3 = (v) => Array.isArray(v) && v.length >= 3 && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);
const isIntIn = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const isFinIn = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;

function nextRand(th) {
  let s = (th.rngState + 0x6d2b79f5) >>> 0;
  th.rngState = s;
  let t = Math.imul(s ^ (s >>> 15), s | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function factionStyle(id) {
  return FACTION_STYLES[id] || FACTION_STYLES.exu;
}

function makeStats() {
  return {
    streaksSpawned: 0,
    lancesFired: 0,
    foldsFired: 0,
    flashesSpawned: 0,
    kills: 0,
    hulksSpawned: 0,
    reactorBlooms: 0,
    sectorsCleared: 0,
    reinforcementsQueued: 0,
    retreatsAbsorbed: 0,
    flagshipShocks: 0,
  };
}

function makeBuffers(maxCraft, maxStreaks, maxFlashes, maxHulks) {
  return {
    cAlive: new Uint8Array(maxCraft),
    cTeam: new Uint8Array(maxCraft),
    cCls: new Uint8Array(maxCraft),
    cSector: new Int16Array(maxCraft).fill(-1),
    cX: new Float32Array(maxCraft),
    cY: new Float32Array(maxCraft),
    cZ: new Float32Array(maxCraft),
    cVX: new Float32Array(maxCraft),
    cVY: new Float32Array(maxCraft),
    cVZ: new Float32Array(maxCraft),
    cThrottle: new Float32Array(maxCraft),

    sAlive: new Uint8Array(maxStreaks),
    sTeam: new Uint8Array(maxStreaks),
    sKind: new Uint8Array(maxStreaks),
    sX0: new Float32Array(maxStreaks),
    sY0: new Float32Array(maxStreaks),
    sZ0: new Float32Array(maxStreaks),
    sX1: new Float32Array(maxStreaks),
    sY1: new Float32Array(maxStreaks),
    sZ1: new Float32Array(maxStreaks),
    sAge: new Float32Array(maxStreaks),
    sLife: new Float32Array(maxStreaks),
    sIntensity: new Float32Array(maxStreaks),

    fAlive: new Uint8Array(maxFlashes),
    fTeam: new Uint8Array(maxFlashes),
    fKind: new Uint8Array(maxFlashes),
    fX: new Float32Array(maxFlashes),
    fY: new Float32Array(maxFlashes),
    fZ: new Float32Array(maxFlashes),
    fRadius: new Float32Array(maxFlashes),
    fAge: new Float32Array(maxFlashes),
    fLife: new Float32Array(maxFlashes),
    fTemp: new Float32Array(maxFlashes),

    hAlive: new Uint8Array(maxHulks),
    hTeam: new Uint8Array(maxHulks),
    hCls: new Uint8Array(maxHulks),
    hX: new Float32Array(maxHulks),
    hY: new Float32Array(maxHulks),
    hZ: new Float32Array(maxHulks),
    hVX: new Float32Array(maxHulks),
    hVY: new Float32Array(maxHulks),
    hVZ: new Float32Array(maxHulks),
    hRadius: new Float32Array(maxHulks),
    hHeat: new Float32Array(maxHulks),
  };
}

function allocCraft(th, team, cls, sectorId, x, y, z, vx, vy, vz, throttle) {
  const n = th.maxCraft;
  let slot = -1;
  for (let k = 0; k < n; k++) {
    const idx = (th.craftCursor + k) % n;
    if (!th.cAlive[idx]) { slot = idx; th.craftCursor = (idx + 1) % n; break; }
  }
  if (slot < 0) return -1;
  th.cAlive[slot] = 1;
  th.cTeam[slot] = team;
  th.cCls[slot] = cls;
  th.cSector[slot] = sectorId;
  th.cX[slot] = x; th.cY[slot] = y; th.cZ[slot] = z;
  th.cVX[slot] = vx; th.cVY[slot] = vy; th.cVZ[slot] = vz;
  th.cThrottle[slot] = throttle;
  th.activeCraft++;
  return slot;
}

function removeOneCraft(th, sectorId, team) {
  const n = th.maxCraft;
  for (let i = 0; i < n; i++) {
    if (th.cAlive[i] && th.cSector[i] === sectorId && th.cTeam[i] === team) {
      const cls = th.cCls[i];
      const x = th.cX[i], y = th.cY[i], z = th.cZ[i];
      const vx = th.cVX[i], vy = th.cVY[i], vz = th.cVZ[i];
      th.cAlive[i] = 0;
      th.cSector[i] = -1;
      th.activeCraft = Math.max(0, th.activeCraft - 1);
      return { cls, x, y, z, vx, vy, vz };
    }
  }
  return null;
}

function spawnStreak(th, team, kind, x0, y0, z0, x1, y1, z1, life, intensity) {
  const idx = th.streakCursor;
  th.streakCursor = (idx + 1) % th.maxStreaks;
  if (!th.sAlive[idx]) th.activeStreaks++;
  th.sAlive[idx] = 1;
  th.sTeam[idx] = team;
  th.sKind[idx] = kind;
  th.sX0[idx] = x0; th.sY0[idx] = y0; th.sZ0[idx] = z0;
  th.sX1[idx] = x1; th.sY1[idx] = y1; th.sZ1[idx] = z1;
  th.sAge[idx] = 0;
  th.sLife[idx] = life;
  th.sIntensity[idx] = intensity;
  th.stats.streaksSpawned++;
  if (kind === STREAK_KIND.lance) th.stats.lancesFired++;
  else if (kind === STREAK_KIND.fold) th.stats.foldsFired++;
}

function spawnFlash(th, team, kind, x, y, z, radius, life, temp) {
  const idx = th.flashCursor;
  th.flashCursor = (idx + 1) % th.maxFlashes;
  if (!th.fAlive[idx]) th.activeFlashes++;
  th.fAlive[idx] = 1;
  th.fTeam[idx] = team;
  th.fKind[idx] = kind;
  th.fX[idx] = x; th.fY[idx] = y; th.fZ[idx] = z;
  th.fRadius[idx] = radius;
  th.fAge[idx] = 0;
  th.fLife[idx] = life;
  th.fTemp[idx] = temp;
  th.stats.flashesSpawned++;
  if (kind === FLASH_KIND.reactorBloom) th.stats.reactorBlooms++;
}

function spawnHulk(th, team, cls, x, y, z, vx, vy, vz, radius, heat) {
  const idx = th.hulkCursor;
  th.hulkCursor = (idx + 1) % th.maxHulks;
  if (!th.hAlive[idx]) th.activeHulks++;
  th.hAlive[idx] = 1;
  th.hTeam[idx] = team;
  th.hCls[idx] = cls;
  th.hX[idx] = x; th.hY[idx] = y; th.hZ[idx] = z;
  th.hVX[idx] = vx; th.hVY[idx] = vy; th.hVZ[idx] = vz;
  th.hRadius[idx] = radius;
  th.hHeat[idx] = heat;
  th.stats.hulksSpawned++;
}

function pickStreakKind(th, factionId, sectorKind) {
  const st = factionStyle(factionId);
  const r = nextRand(th);
  if (st.foldShare > 0 && r < st.foldShare) return STREAK_KIND.fold;
  if (st.lanceShare > 0 && r < st.foldShare + st.lanceShare) return STREAK_KIND.lance;
  if (sectorKind === 'missile-exchange' && r < 0.72) return STREAK_KIND.missile;
  if (r < 0.14) return STREAK_KIND.flak;
  return r < 0.62 ? st.primaryKind : st.secondaryKind;
}

function pickSectorKind(th, idx) {
  const r = nextRand(th);
  if (idx % 6 === 0 || r < 0.20) return 'capital-duel';
  if (r < 0.48) return 'flank-clash';
  if (r < 0.72) return 'missile-exchange';
  if (r < 0.88) return 'pursuit';
  return 'wreck-field';
}

function populateSectorCraft(th, sec) {
  const isWreck = sec.kind === 'wreck-field';
  const count0 = isWreck ? 0 : Math.max(2, Math.round(sec.strength[0] * 0.75));
  const count1 = isWreck ? 0 : Math.max(2, Math.round(sec.strength[1] * 0.75));
  const sr = sec.radius;
  const place = (team, n, caps) => {
    const sign = team === 0 ? -1 : 1;
    for (let k = 0; k < n; k++) {
      const cls = k < caps ? 4 : (k % 3 === 0 ? 3 : k % 2 === 0 ? 1 : 0);
      const a = nextRand(th) * TAU;
      const e = (nextRand(th) - 0.5) * 0.7;
      const dist = sr * (0.18 + nextRand(th) * 0.65);
      const ox = sign * sr * 0.22 + Math.cos(a) * Math.cos(e) * dist;
      const oy = Math.sin(e) * dist * 0.55;
      const oz = Math.sin(a) * Math.cos(e) * dist;
      const sp = cls >= 4 ? 18 : cls >= 2 ? 42 : 78;
      allocCraft(
        th, team, cls, sec.id,
        sec.p[0] + ox, sec.p[1] + oy, sec.p[2] + oz,
        -sign * sp * 0.4 + (nextRand(th) - 0.5) * sp * 0.5,
        (nextRand(th) - 0.5) * sp * 0.4,
        (nextRand(th) - 0.5) * sp * 0.5,
        0.4 + nextRand(th) * 0.6,
      );
    }
  };
  place(0, count0, sec.capitals[0]);
  place(1, count1, sec.capitals[1]);
  if (isWreck) {
    const hCount = 4 + Math.floor(nextRand(th) * 5);
    for (let k = 0; k < hCount; k++) {
      const a = nextRand(th) * TAU;
      const d = sr * (0.1 + nextRand(th) * 0.7);
      const cls = k === 0 ? 4 : (k % 3);
      spawnHulk(
        th, k & 1, cls,
        sec.p[0] + Math.cos(a) * d, sec.p[1] + (nextRand(th) - 0.5) * sr * 0.3, sec.p[2] + Math.sin(a) * d,
        (nextRand(th) - 0.5) * 14, (nextRand(th) - 0.5) * 6, (nextRand(th) - 0.5) * 14,
        cls >= 4 ? 95 : 28 + nextRand(th) * 26,
        0.25 + nextRand(th) * 0.45,
      );
    }
  }
}

export function createBackgroundTheater(opts = {}) {
  const rawCfg = opts.settings || {};
  const cfg = { ...DEFAULTS, ...rawCfg };
  cfg.innerRadius = Math.max(1000, Number.isFinite(cfg.innerRadius) ? cfg.innerRadius : DEFAULTS.innerRadius);
  cfg.outerRadius = Math.max(cfg.innerRadius + 2000, Number.isFinite(cfg.outerRadius) ? cfg.outerRadius : DEFAULTS.outerRadius);
  if (Number.isFinite(opts.innerRadius)) cfg.innerRadius = Math.max(1000, opts.innerRadius);
  if (Number.isFinite(opts.outerRadius)) cfg.outerRadius = Math.max(cfg.innerRadius + 2000, opts.outerRadius);
  cfg.maxCraft = clamp(Math.floor(Number.isFinite(cfg.maxCraft) ? cfg.maxCraft : DEFAULTS.maxCraft), 32, 4096);
  cfg.maxStreaks = clamp(Math.floor(Number.isFinite(cfg.maxStreaks) ? cfg.maxStreaks : DEFAULTS.maxStreaks), 32, 4096);
  cfg.maxFlashes = clamp(Math.floor(Number.isFinite(cfg.maxFlashes) ? cfg.maxFlashes : DEFAULTS.maxFlashes), 16, 2048);
  cfg.maxHulks = clamp(Math.floor(Number.isFinite(cfg.maxHulks) ? cfg.maxHulks : DEFAULTS.maxHulks), 16, 2048);
  cfg.maxReinforcements = clamp(Math.floor(Number.isFinite(cfg.maxReinforcements) ? cfg.maxReinforcements : DEFAULTS.maxReinforcements), 0, 256);
  cfg.reinforceCooldownSec = Math.max(0, Number.isFinite(cfg.reinforceCooldownSec) ? cfg.reinforceCooldownSec : DEFAULTS.reinforceCooldownSec);
  cfg.tideInfluence = clamp(Number.isFinite(cfg.tideInfluence) ? cfg.tideInfluence : DEFAULTS.tideInfluence, 0, 1);
  cfg.flagshipShock = clamp(Number.isFinite(cfg.flagshipShock) ? cfg.flagshipShock : DEFAULTS.flagshipShock, 0, 1);
  cfg.hulkCoolRate = Math.max(0, Number.isFinite(cfg.hulkCoolRate) ? cfg.hulkCoolRate : DEFAULTS.hulkCoolRate);
  cfg.minStepDt = clamp(Number.isFinite(cfg.minStepDt) ? cfg.minStepDt : DEFAULTS.minStepDt, 1e-6, 0.1);
  cfg.maxStepDt = clamp(Number.isFinite(cfg.maxStepDt) ? cfg.maxStepDt : DEFAULTS.maxStepDt, 0.05, 5.0);

  const seed = Number.isFinite(opts.seed) ? (Math.floor(opts.seed) >>> 0) || 1 : 1;
  const scaleName = typeof opts.scale === 'string' && THEATER_SCALES[opts.scale] ? opts.scale : 'fleet';
  const sectorCount = Number.isInteger(opts.sectorCount) && opts.sectorCount >= 1 && opts.sectorCount <= 96
    ? opts.sectorCount
    : THEATER_SCALES[scaleName];
  const f0 = typeof opts.team0Faction === 'string' && FACTION_STYLES[opts.team0Faction] ? opts.team0Faction : 'exu';
  const f1 = typeof opts.team1Faction === 'string' && FACTION_STYLES[opts.team1Faction] ? opts.team1Faction : 'nmb';
  const anchorPos = isFinV3(opts.anchorPos) ? [opts.anchorPos[0], opts.anchorPos[1], opts.anchorPos[2]] : [0, 0, 0];

  const th = {
    v: 1,
    seed,
    rngState: seed,
    t: 0,
    steps: 0,
    scale: scaleName,
    factions: [f0, f1],
    anchorPos,
    cfg,
    maxCraft: cfg.maxCraft,
    maxStreaks: cfg.maxStreaks,
    maxFlashes: cfg.maxFlashes,
    maxHulks: cfg.maxHulks,
    craftCursor: 0,
    streakCursor: 0,
    flashCursor: 0,
    hulkCursor: 0,
    activeCraft: 0,
    activeStreaks: 0,
    activeFlashes: 0,
    activeHulks: 0,
    tide: 0,
    prevFlagshipAlive: [true, true],
    sectors: [],
    reinforcements: [],
    stats: makeStats(),
    ...makeBuffers(cfg.maxCraft, cfg.maxStreaks, cfg.maxFlashes, cfg.maxHulks),
  };

  const rLo = cfg.innerRadius + 1500;
  const rHi = Math.max(rLo + 500, cfg.outerRadius - 2000);
  const spanR = rHi - rLo;

  for (let i = 0; i < sectorCount; i++) {
    const kind = pickSectorKind(th, i);
    // Golden-angle spherical shell with subtle vertical flattening so horizon reads as coherent battle fronts.
    const u = (i + 0.5) / sectorCount;
    const basePhi = Math.acos(clamp(1 - 2 * u, -1, 1));
    const phi = Math.PI * 0.5 + (basePhi - Math.PI * 0.5) * 0.62 + (nextRand(th) - 0.5) * 0.22;
    // Leave small organic dark gaps by slightly perturbing azimuth.
    const theta = (i * GOLDEN_ANGLE + (nextRand(th) - 0.5) * 0.38) % TAU;
    const layer = (i % 4) / 3;
    const dist = rLo + spanR * (0.12 + 0.82 * (0.55 * layer + 0.45 * nextRand(th)));
    const sx = anchorPos[0] + Math.sin(phi) * Math.cos(theta) * dist;
    const sy = anchorPos[1] + Math.cos(phi) * dist;
    const sz = anchorPos[2] + Math.sin(phi) * Math.sin(theta) * dist;

    // Tangential drift along the shell so battles shift and wheel across the backdrop.
    const tx = -Math.sin(theta), tz = Math.cos(theta);
    const orbitSpd = kind === 'wreck-field' ? 2 + nextRand(th) * 6 : 16 + nextRand(th) * 44;
    const dirSign = (i & 1) ? 1 : -1;

    const isCap = kind === 'capital-duel';
    const isWreck = kind === 'wreck-field';
    const str0 = isWreck ? 0 : isCap ? 10 + Math.floor(nextRand(th) * 8) : 6 + Math.floor(nextRand(th) * 10);
    const str1 = isWreck ? 0 : isCap ? 10 + Math.floor(nextRand(th) * 8) : 6 + Math.floor(nextRand(th) * 10);
    const cap0 = isCap ? 1 + (nextRand(th) < 0.45 ? 1 : 0) : (nextRand(th) < 0.2 ? 1 : 0);
    const cap1 = isCap ? 1 + (nextRand(th) < 0.45 ? 1 : 0) : (nextRand(th) < 0.2 ? 1 : 0);
    const state = isWreck ? 'wreck-field' : (nextRand(th) < 0.35 ? 'closing' : 'engaged');

    const sec = {
      id: i,
      kind,
      state,
      p: [sx, sy, sz],
      v: [tx * orbitSpd * dirSign, (nextRand(th) - 0.5) * 8, tz * orbitSpd * dirSign],
      radius: isCap ? 4200 + nextRand(th) * 2600 : 2400 + nextRand(th) * 2400,
      strength: [str0, str1],
      initStrength: [Math.max(1, str0), Math.max(1, str1)],
      capitals: [isWreck ? 0 : cap0, isWreck ? 0 : cap1],
      morale: [0.88 + nextRand(th) * 0.12, 0.88 + nextRand(th) * 0.12],
      phaseTimer: state === 'closing' ? 4 + nextRand(th) * 14 : 0,
      salvoTimer: nextRand(th) * 0.8,
      lossAccum: [0, 0],
      lastReinforceAt: -cfg.reinforceCooldownSec,
      reinforceSent: false,
    };
    th.sectors.push(sec);
    populateSectorCraft(th, sec);
  }

  return th;
}

export function extractMacroSignal(macroSim) {
  if (!macroSim || typeof macroSim !== 'object') return null;
  const ta = Array.isArray(macroSim.teamAlive) && macroSim.teamAlive.length >= 2
    ? [Math.max(0, Number(macroSim.teamAlive[0]) || 0), Math.max(0, Number(macroSim.teamAlive[1]) || 0)]
    : [0, 0];
  let fAlive = [true, true];
  let focusPos = [0, 0, 0];
  if (Array.isArray(macroSim.flagshipIdx) && macroSim.flagshipIdx.length >= 2 && macroSim.alive) {
    const f0 = macroSim.flagshipIdx[0];
    const f1 = macroSim.flagshipIdx[1];
    fAlive = [
      Number.isInteger(f0) && f0 >= 0 && !!macroSim.alive[f0],
      Number.isInteger(f1) && f1 >= 0 && !!macroSim.alive[f1],
    ];
    if (Number.isInteger(f0) && f0 >= 0 && macroSim.px && macroSim.py && macroSim.pz) {
      focusPos = [macroSim.px[f0], macroSim.py[f0], macroSim.pz[f0]];
    }
  } else if (Array.isArray(macroSim.flagshipAlive) && macroSim.flagshipAlive.length >= 2) {
    fAlive = [!!macroSim.flagshipAlive[0], !!macroSim.flagshipAlive[1]];
  }
  if (isFinV3(macroSim.focusPos)) {
    focusPos = [macroSim.focusPos[0], macroSim.focusPos[1], macroSim.focusPos[2]];
  }
  return { teamAlive: ta, flagshipAlive: fAlive, focusPos };
}

function queueReinforcement(th, sec, winnerTeam) {
  if (sec.reinforceSent || th.reinforcements.length >= th.cfg.maxReinforcements) return;
  if (th.t - sec.lastReinforceAt < th.cfg.reinforceCooldownSec) return;
  sec.reinforceSent = true;
  sec.lastReinforceAt = th.t;

  const ax = th.anchorPos[0], ay = th.anchorPos[1], az = th.anchorPos[2];
  let dx = sec.p[0] - ax, dy = sec.p[1] - ay, dz = sec.p[2] - az;
  const dl = Math.hypot(dx, dy, dz) || 1;
  dx /= dl; dy /= dl; dz /= dl;

  const spawnR = th.cfg.innerRadius;
  const spawnPos = [ax + dx * spawnR, ay + dy * spawnR, az + dz * spawnR];
  const heading = [-dx, -dy, -dz];
  const shipCount = Math.max(1, Math.min(6, Math.round(sec.strength[winnerTeam] * 0.45)));
  const ships = [];
  for (let k = 0; k < shipCount; k++) {
    const cls = (k === 0 && sec.capitals[winnerTeam] > 0) ? 'cruiser' : (k < 2 ? 'destroyer' : 'corvette');
    const hullFrac = clamp(0.65 + nextRand(th) * 0.35, 0.3, 1.0);
    ships.push({ cls, hullFrac });
  }
  th.reinforcements.push({
    team: winnerTeam,
    faction: th.factions[winnerTeam],
    sourceSectorId: sec.id,
    spawnPos,
    heading,
    etaSec: clamp((dl - spawnR) / 1400, 8, 90),
    ships,
  });
  th.stats.reinforcementsQueued++;
}

function handleSectorLoss(th, sec, team) {
  if (sec.strength[team] <= 0) return;
  sec.strength[team]--;
  th.stats.kills++;
  const dead = removeOneCraft(th, sec.id, team);
  const px = dead ? dead.x : sec.p[0] + (nextRand(th) - 0.5) * sec.radius;
  const py = dead ? dead.y : sec.p[1] + (nextRand(th) - 0.5) * sec.radius * 0.5;
  const pz = dead ? dead.z : sec.p[2] + (nextRand(th) - 0.5) * sec.radius;
  const vx = dead ? dead.vx : sec.v[0];
  const vy = dead ? dead.vy : sec.v[1];
  const vz = dead ? dead.vz : sec.v[2];
  let cls = dead ? dead.cls : 1;

  // Capital loss check produces a dramatic distant white-blue reactor bloom.
  const capChance = sec.capitals[team] > 0 ? sec.capitals[team] / Math.max(1, sec.strength[team] + 1) : 0;
  const isCapKill = sec.capitals[team] > 0 && (cls >= 4 || nextRand(th) < capChance);
  if (isCapKill) {
    sec.capitals[team]--;
    cls = Math.max(cls, 4);
    const bloomR = 1800 + nextRand(th) * 2400;
    const bloomLife = 3.5 + nextRand(th) * 3.0;
    spawnFlash(th, team, FLASH_KIND.reactorBloom, px, py, pz, bloomR, bloomLife, 3.6);
    sec.morale[team] = Math.max(0, sec.morale[team] - 0.16);
  } else {
    spawnFlash(th, team, FLASH_KIND.kill, px, py, pz, 260 + nextRand(th) * 380, 1.2 + nextRand(th) * 1.1, 2.7);
    sec.morale[team] = Math.max(0, sec.morale[team] - 0.03);
  }

  spawnHulk(
    th, team, cls, px, py, pz,
    vx + (nextRand(th) - 0.5) * 18,
    vy + (nextRand(th) - 0.5) * 10,
    vz + (nextRand(th) - 0.5) * 18,
    isCapKill ? 110 + nextRand(th) * 70 : 26 + nextRand(th) * 28,
    isCapKill ? 1.0 : 0.72,
  );
}

export function stepBackgroundTheater(th, dt = 0.1, macroSignal = null) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  const h = Math.min(th.cfg.maxStepDt, Math.max(th.cfg.minStepDt, dt));
  th.t += h;
  th.steps++;

  // Update macro battle tide and detect one-time flagship death morale shocks.
  let shock0 = 0, shock1 = 0;
  if (macroSignal && typeof macroSignal === 'object') {
    if (isFinV3(macroSignal.focusPos)) {
      th.anchorPos[0] = macroSignal.focusPos[0];
      th.anchorPos[1] = macroSignal.focusPos[1];
      th.anchorPos[2] = macroSignal.focusPos[2];
    }
    if (Array.isArray(macroSignal.teamAlive) && macroSignal.teamAlive.length >= 2) {
      const a0 = Math.max(0, Number(macroSignal.teamAlive[0]) || 0);
      const a1 = Math.max(0, Number(macroSignal.teamAlive[1]) || 0);
      const sum = a0 + a1;
      if (sum > 0) {
        const targetTide = clamp((a0 - a1) / sum, -1, 1);
        const blend = 1 - Math.exp(-h * 0.45);
        th.tide += (targetTide - th.tide) * blend;
      }
    }
    if (Array.isArray(macroSignal.flagshipAlive) && macroSignal.flagshipAlive.length >= 2) {
      const f0 = !!macroSignal.flagshipAlive[0];
      const f1 = !!macroSignal.flagshipAlive[1];
      if (th.prevFlagshipAlive[0] && !f0) { shock0 = th.cfg.flagshipShock; th.stats.flagshipShocks++; }
      if (th.prevFlagshipAlive[1] && !f1) { shock1 = th.cfg.flagshipShock; th.stats.flagshipShocks++; }
      th.prevFlagshipAlive[0] = f0;
      th.prevFlagshipAlive[1] = f1;
    }
  }

  const ax = th.anchorPos[0], ay = th.anchorPos[1], az = th.anchorPos[2];
  const minR = th.cfg.innerRadius + 1000;
  const maxR = th.cfg.outerRadius;
  const tideMul0 = 1 + th.tide * th.cfg.tideInfluence; // >1 favors team 0
  const tideMul1 = 1 - th.tide * th.cfg.tideInfluence; // >1 favors team 1

  const st0 = factionStyle(th.factions[0]);
  const st1 = factionStyle(th.factions[1]);
  const sectors = th.sectors;

  for (let i = 0; i < sectors.length; i++) {
    const sec = sectors[i];
    if (shock0 > 0) sec.morale[0] = Math.max(0, sec.morale[0] - shock0);
    if (shock1 > 0) sec.morale[1] = Math.max(0, sec.morale[1] - shock1);

    // Move sector gently across the 3D shell, clamping strictly outside minR.
    sec.p[0] += sec.v[0] * h;
    sec.p[1] += sec.v[1] * h;
    sec.p[2] += sec.v[2] * h;
    let dx = sec.p[0] - ax, dy = sec.p[1] - ay, dz = sec.p[2] - az;
    const dist = Math.hypot(dx, dy, dz) || 1;
    if (dist < minR) {
      const k = minR / dist;
      sec.p[0] = ax + dx * k; sec.p[1] = ay + dy * k; sec.p[2] = az + dz * k;
      dx *= k; dy *= k; dz *= k;
    } else if (dist > maxR) {
      const k = maxR / dist;
      sec.p[0] = ax + dx * k; sec.p[1] = ay + dy * k; sec.p[2] = az + dz * k;
      dx *= k; dy *= k; dz *= k;
    }

    if (sec.state === 'wreck-field') continue;

    if (sec.state === 'closing') {
      sec.phaseTimer -= h;
      if (sec.phaseTimer <= 0) sec.state = 'engaged';
      continue;
    }

    if (sec.state === 'engaged') {
      const s0 = sec.strength[0], s1 = sec.strength[1];
      if (s0 <= 0) { sec.state = 'cleared1'; th.stats.sectorsCleared++; queueReinforcement(th, sec, 1); continue; }
      if (s1 <= 0) { sec.state = 'cleared0'; th.stats.sectorsCleared++; queueReinforcement(th, sec, 0); continue; }

      // Lanchester-like attrition modulated by capitals, morale, faction salvo rate, and macro tide.
      const pow0 = (s0 + sec.capitals[0] * 3.5) * st0.salvoRate * (0.65 + 0.35 * sec.morale[0]) * tideMul0;
      const pow1 = (s1 + sec.capitals[1] * 3.5) * st1.salvoRate * (0.65 + 0.35 * sec.morale[1]) * tideMul1;
      sec.lossAccum[0] += pow1 * 0.0085 * h;
      sec.lossAccum[1] += pow0 * 0.0085 * h;

      while (sec.lossAccum[0] >= 1 && sec.strength[0] > 0) {
        sec.lossAccum[0] -= 1;
        handleSectorLoss(th, sec, 0);
      }
      while (sec.lossAccum[1] >= 1 && sec.strength[1] > 0) {
        sec.lossAccum[1] -= 1;
        handleSectorLoss(th, sec, 1);
      }

      // Visual exchange streaks & impact flashes.
      sec.salvoTimer -= h;
      if (sec.salvoTimer <= 0) {
        const rate = (st0.salvoRate + st1.salvoRate) * 0.5;
        sec.salvoTimer = clamp((0.35 + nextRand(th) * 0.9) / rate, 0.2, 2.2);
        const shooter = nextRand(th) < (pow0 / Math.max(EPS, pow0 + pow1)) ? 0 : 1;
        const target = 1 - shooter;
        const fId = th.factions[shooter];
        const sk = pickStreakKind(th, fId, sec.kind);
        const sr = sec.radius;
        const sSign = shooter === 0 ? -1 : 1;
        const x0 = sec.p[0] + sSign * sr * (0.15 + nextRand(th) * 0.45) + (nextRand(th) - 0.5) * sr * 0.4;
        const y0 = sec.p[1] + (nextRand(th) - 0.5) * sr * 0.45;
        const z0 = sec.p[2] + (nextRand(th) - 0.5) * sr * 0.7;
        const x1 = sec.p[0] - sSign * sr * (0.12 + nextRand(th) * 0.45) + (nextRand(th) - 0.5) * sr * 0.35;
        const y1 = sec.p[1] + (nextRand(th) - 0.5) * sr * 0.45;
        const z1 = sec.p[2] + (nextRand(th) - 0.5) * sr * 0.7;
        const life = sk === STREAK_KIND.lance ? 0.55 + nextRand(th) * 0.45
          : sk === STREAK_KIND.fold ? 0.4 + nextRand(th) * 0.35
          : sk === STREAK_KIND.missile ? 1.1 + nextRand(th) * 0.9
          : 0.28 + nextRand(th) * 0.35;
        const intensity = sk === STREAK_KIND.lance ? 1.6 : sk === STREAK_KIND.fold ? 1.4 : 0.7 + nextRand(th) * 0.5;
        spawnStreak(th, shooter, sk, x0, y0, z0, x1, y1, z1, life, intensity);

        if (sk === STREAK_KIND.flak) {
          spawnFlash(th, shooter, FLASH_KIND.flak, x1, y1, z1, 90 + nextRand(th) * 140, 0.25 + nextRand(th) * 0.2, 2.2);
        } else if (nextRand(th) < 0.55) {
          const isShield = nextRand(th) < 0.62;
          spawnFlash(th, target, isShield ? FLASH_KIND.shield : FLASH_KIND.hit, x1, y1, z1, isShield ? 130 + nextRand(th) * 140 : 100 + nextRand(th) * 120, 0.35 + nextRand(th) * 0.35, isShield ? 2.8 : 2.1);
        }
      }

      if (sec.strength[0] <= 0 || sec.morale[0] < 0.22) {
        sec.state = sec.strength[0] <= 0 ? 'cleared1' : 'breaking0';
        sec.phaseTimer = 6 + nextRand(th) * 8;
        if (sec.state === 'cleared1') { th.stats.sectorsCleared++; queueReinforcement(th, sec, 1); }
      } else if (sec.strength[1] <= 0 || sec.morale[1] < 0.22) {
        sec.state = sec.strength[1] <= 0 ? 'cleared0' : 'breaking1';
        sec.phaseTimer = 6 + nextRand(th) * 8;
        if (sec.state === 'cleared0') { th.stats.sectorsCleared++; queueReinforcement(th, sec, 0); }
      }
      continue;
    }

    if (sec.state === 'breaking0' || sec.state === 'breaking1') {
      sec.phaseTimer -= h;
      const loser = sec.state === 'breaking0' ? 0 : 1;
      const winner = 1 - loser;
      // Gently push sector outward as loser flees.
      const invD = 1 / dist;
      sec.v[0] += dx * invD * 2.5 * h;
      sec.v[1] += dy * invD * 1.0 * h;
      sec.v[2] += dz * invD * 2.5 * h;
      if (sec.phaseTimer <= 0) {
        sec.state = winner === 0 ? 'cleared0' : 'cleared1';
        th.stats.sectorsCleared++;
        queueReinforcement(th, sec, winner);
      }
      continue;
    }

    if (sec.state === 'cleared0' || sec.state === 'cleared1') {
      sec.phaseTimer -= h;
      if (sec.phaseTimer <= -8) sec.state = 'wreck-field';
    }
  }

  // Advance craft dots with gentle orbiting/weaving around their sector center.
  const cMax = th.maxCraft;
  for (let i = 0; i < cMax; i++) {
    if (!th.cAlive[i]) continue;
    const sid = th.cSector[i];
    const sec = sid >= 0 && sid < sectors.length ? sectors[sid] : null;
    if (sec) {
      const ag = (th.cTeam[i] === 0 ? st0.agility : st1.agility);
      const rx = sec.p[0] - th.cX[i];
      const ry = sec.p[1] - th.cY[i];
      const rz = sec.p[2] - th.cZ[i];
      const d = Math.hypot(rx, ry, rz) || 1;
      const pull = (d > sec.radius * 0.85 ? 16 : 5.5) * ag * h / d;
      th.cVX[i] += rx * pull;
      th.cVY[i] += ry * pull * 0.7;
      th.cVZ[i] += rz * pull;
      // Gentle tangential swirl so craft don't collapse straight through sector center.
      const maxSpd = th.cCls[i] >= 4 ? 32 : (65 * ag);
      const spd = Math.hypot(th.cVX[i], th.cVY[i], th.cVZ[i]);
      if (spd > maxSpd) {
        const s = maxSpd / spd;
        th.cVX[i] *= s; th.cVY[i] *= s; th.cVZ[i] *= s;
      }
    }
    th.cX[i] += th.cVX[i] * h;
    th.cY[i] += th.cVY[i] * h;
    th.cZ[i] += th.cVZ[i] * h;
  }

  // Advance streaks.
  const sMax = th.maxStreaks;
  for (let i = 0; i < sMax; i++) {
    if (!th.sAlive[i]) continue;
    th.sAge[i] += h;
    if (th.sAge[i] >= th.sLife[i]) {
      th.sAlive[i] = 0;
      th.activeStreaks = Math.max(0, th.activeStreaks - 1);
    }
  }

  // Advance flashes.
  const fMax = th.maxFlashes;
  for (let i = 0; i < fMax; i++) {
    if (!th.fAlive[i]) continue;
    th.fAge[i] += h;
    if (th.fAge[i] >= th.fLife[i]) {
      th.fAlive[i] = 0;
      th.activeFlashes = Math.max(0, th.activeFlashes - 1);
    }
  }

  // Advance drifting hulks with thermal cooling.
  const hMax = th.maxHulks;
  const cool = th.cfg.hulkCoolRate * h;
  for (let i = 0; i < hMax; i++) {
    if (!th.hAlive[i]) continue;
    th.hX[i] += th.hVX[i] * h;
    th.hY[i] += th.hVY[i] * h;
    th.hZ[i] += th.hVZ[i] * h;
    const nh = th.hHeat[i] - cool;
    th.hHeat[i] = nh > 0 ? nh : 0;
  }
}

export function drainReinforcements(th) {
  const out = th.reinforcements;
  th.reinforcements = [];
  return out;
}

export function absorbRetreat(th, shipSpec) {
  if (!shipSpec || typeof shipSpec !== 'object') return { ok: false, reason: 'Invalid shipSpec.' };
  const team = shipSpec.team === 1 ? 1 : shipSpec.team === 0 ? 0 : -1;
  if (team < 0) return { ok: false, reason: 'Invalid team.' };
  if (!isFinV3(shipSpec.p) || !isFinV3(shipSpec.v)) return { ok: false, reason: 'Invalid p or v vector.' };
  const cls = typeof shipSpec.cls === 'string' && CLASS_ID[shipSpec.cls] != null
    ? CLASS_ID[shipSpec.cls]
    : (isIntIn(shipSpec.cls, 0, 6) ? shipSpec.cls : -1);
  if (cls < 0) return { ok: false, reason: 'Invalid ship class.' };
  const hullFrac = Number.isFinite(shipSpec.hullFrac) ? clamp(shipSpec.hullFrac, 0, 1) : 0.5;
  if (hullFrac <= 0) return { ok: false, reason: 'Destroyed ship cannot retreat.' };

  let bestSec = null;
  let bestD2 = Infinity;
  for (const sec of th.sectors) {
    if (sec.state === 'wreck-field') continue;
    const dx = sec.p[0] - shipSpec.p[0];
    const dy = sec.p[1] - shipSpec.p[1];
    const dz = sec.p[2] - shipSpec.p[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < bestD2) { bestD2 = d2; bestSec = sec; }
  }
  if (!bestSec) {
    const id = th.sectors.length;
    if (id >= 96) return { ok: false, reason: 'Sector limit reached.' };
    bestSec = {
      id,
      kind: 'pursuit',
      state: team === 0 ? 'breaking0' : 'breaking1',
      p: [shipSpec.p[0], shipSpec.p[1], shipSpec.p[2]],
      v: [shipSpec.v[0] * 0.25, shipSpec.v[1] * 0.25, shipSpec.v[2] * 0.25],
      radius: 3200,
      strength: [0, 0],
      initStrength: [1, 1],
      capitals: [0, 0],
      morale: [0.5, 0.5],
      phaseTimer: 12,
      salvoTimer: 0.5,
      lossAccum: [0, 0],
      lastReinforceAt: th.t,
      reinforceSent: false,
    };
    th.sectors.push(bestSec);
  }
  bestSec.strength[team]++;
  if (cls >= 4) bestSec.capitals[team]++;
  allocCraft(
    th, team, cls, bestSec.id,
    shipSpec.p[0], shipSpec.p[1], shipSpec.p[2],
    shipSpec.v[0], shipSpec.v[1], shipSpec.v[2],
    clamp(0.4 + hullFrac * 0.6, 0.2, 1.0),
  );
  th.stats.retreatsAbsorbed++;
  return { ok: true, sectorId: bestSec.id };
}

export function listAdvanceTargets(th, opts = {}) {
  const includeCleared = !!opts.includeCleared;
  const ax = th.anchorPos[0], ay = th.anchorPos[1], az = th.anchorPos[2];
  const out = [];
  for (let i = 0; i < th.sectors.length; i++) {
    const sec = th.sectors[i];
    if (sec.state === 'wreck-field') continue;
    if (!includeCleared && sec.strength[1] <= 0 && sec.state !== 'closing' && sec.state !== 'engaged' && sec.state !== 'breaking0') continue;
    const dx = sec.p[0] - ax, dy = sec.p[1] - ay, dz = sec.p[2] - az;
    const rawDist = Math.hypot(dx, dy, dz);
    const dist = rawDist;
    const bearing = rawDist > EPS ? [dx / rawDist, dy / rawDist, dz / rawDist] : [0, 0, 0];
    let urgency = 0.25;
    if (sec.state === 'breaking0') urgency = 1.0 + (1 - sec.morale[0]) * 0.5;
    else if (sec.kind === 'capital-duel') urgency = 0.72 + (1 - sec.morale[0]) * 0.35;
    else if (sec.state === 'engaged') urgency = 0.5 + (1 - sec.morale[0]) * 0.25;
    else if (sec.state === 'breaking1') urgency = 0.35;
    urgency += Math.max(0, 1 - dist / Math.max(1, th.cfg.outerRadius)) * 0.15;
    out.push({
      sectorId: sec.id,
      kind: sec.kind,
      state: sec.state,
      distance: dist,
      bearing,
      strength: [sec.strength[0], sec.strength[1]],
      capitals: [sec.capitals[0], sec.capitals[1]],
      morale: [sec.morale[0], sec.morale[1]],
      urgency,
    });
  }
  out.sort((a, b) => b.urgency - a.urgency || a.distance - b.distance || a.sectorId - b.sectorId);
  return out;
}

export function recenterTheater(th, shift) {
  if (!isFinV3(shift)) return { ok: false, reason: 'Invalid shift vector.' };
  const sx = shift[0], sy = shift[1], sz = shift[2];
  th.anchorPos[0] -= sx; th.anchorPos[1] -= sy; th.anchorPos[2] -= sz;
  for (let i = 0; i < th.sectors.length; i++) {
    const p = th.sectors[i].p;
    p[0] -= sx; p[1] -= sy; p[2] -= sz;
  }
  for (let i = 0; i < th.maxCraft; i++) {
    if (!th.cAlive[i]) continue;
    th.cX[i] -= sx; th.cY[i] -= sy; th.cZ[i] -= sz;
  }
  for (let i = 0; i < th.maxStreaks; i++) {
    if (!th.sAlive[i]) continue;
    th.sX0[i] -= sx; th.sY0[i] -= sy; th.sZ0[i] -= sz;
    th.sX1[i] -= sx; th.sY1[i] -= sy; th.sZ1[i] -= sz;
  }
  for (let i = 0; i < th.maxFlashes; i++) {
    if (!th.fAlive[i]) continue;
    th.fX[i] -= sx; th.fY[i] -= sy; th.fZ[i] -= sz;
  }
  for (let i = 0; i < th.maxHulks; i++) {
    if (!th.hAlive[i]) continue;
    th.hX[i] -= sx; th.hY[i] -= sy; th.hZ[i] -= sz;
  }
  for (let i = 0; i < th.reinforcements.length; i++) {
    const sp = th.reinforcements[i].spawnPos;
    sp[0] -= sx; sp[1] -= sy; sp[2] -= sz;
  }
  return { ok: true, shift: [sx, sy, sz] };
}

export function demotePocketToTheater(th, macroSim, opts = {}) {
  if (!macroSim || typeof macroSim !== 'object' || !macroSim.alive) {
    return { ok: false, reason: 'Invalid macroSim.' };
  }
  const playerTeam = opts.playerTeam === 1 ? 1 : 0;
  const maxHulksToCarry = isIntIn(opts.maxHulksToCarry, 0, 64) ? opts.maxHulksToCarry : 16;
  const at = isFinV3(opts.at) ? [opts.at[0], opts.at[1], opts.at[2]] : [th.anchorPos[0], th.anchorPos[1], th.anchorPos[2]];

  const survivingPlayerShips = [];
  let foeAlive = 0, foeCaps = 0;
  for (let i = 0; i < macroSim.shipCount; i++) {
    if (!macroSim.alive[i]) continue;
    const team = macroSim.team[i];
    const clsIdx = macroSim.clsId[i];
    const clsName = SB_CLASS_NAMES[clsIdx] || 'corvette';
    if (team === playerTeam) {
      const sBase = i * 6;
      survivingPlayerShips.push({
        id: macroSim.shipIds[i],
        cls: clsName,
        crewKind: ['human', 'bio', 'digital', 'drone'][macroSim.crewKind[i]] || 'human',
        isFlagship: !!macroSim.isFlagship[i],
        hasVtol: macroSim.hasVtol ? !!macroSim.hasVtol[i] : undefined,
        hull: macroSim.hull[i],
        maxHull: macroSim.maxHull[i],
        hullFrac: clamp(macroSim.hull[i] / Math.max(1, macroSim.maxHull[i]), 0.01, 1),
        shields: [
          macroSim.shield[sBase], macroSim.shield[sBase + 1], macroSim.shield[sBase + 2],
          macroSim.shield[sBase + 3], macroSim.shield[sBase + 4], macroSim.shield[sBase + 5],
        ],
        ammo: macroSim.ammo[i],
        missiles: macroSim.missiles[i],
        chaff: macroSim.chaff[i],
        structuralStrain: macroSim.structuralStrain[i],
        crewGLoad: macroSim.crewGLoad[i],
        tonnes: macroSim.tonnes[i],
      });
    } else {
      foeAlive++;
      if (clsIdx >= 4) foeCaps++;
    }
  }

  let sec = null;
  if (th.sectors.length < 96) {
    sec = {
      id: th.sectors.length,
      kind: foeAlive > 0 ? 'flank-clash' : 'wreck-field',
      state: foeAlive > 0 ? 'engaged' : 'wreck-field',
      p: at,
      v: [0, 0, 0],
      radius: 3600,
      strength: [0, foeAlive],
      initStrength: [1, Math.max(1, foeAlive)],
      capitals: [0, foeCaps],
      morale: [0.6, 0.5],
      phaseTimer: 0,
      salvoTimer: 0.6,
      lossAccum: [0, 0],
      lastReinforceAt: th.t,
      reinforceSent: true,
    };
    th.sectors.push(sec);
  } else {
    sec = th.sectors.find((s) => s.state === 'wreck-field') || null;
    if (!sec) return { ok: false, reason: 'Sector limit reached with no wreck-field to reuse.' };
    sec.kind = foeAlive > 0 ? 'flank-clash' : 'wreck-field';
    sec.state = foeAlive > 0 ? 'engaged' : 'wreck-field';
    sec.p = at;
    sec.v = [0, 0, 0];
    sec.strength = [0, foeAlive];
    sec.initStrength = [1, Math.max(1, foeAlive)];
    sec.capitals = [0, foeCaps];
    sec.reinforceSent = true;
  }

  let hulksCreated = 0;
  if (maxHulksToCarry > 0 && macroSim.maxDebris > 0) {
    const cands = [];
    for (let d = 0; d < macroSim.maxDebris; d++) {
      if (!macroSim.dAlive[d]) continue;
      cands.push({ d, m: macroSim.dMass[d] });
    }
    cands.sort((a, b) => b.m - a.m || a.d - b.d);
    const lim = Math.min(maxHulksToCarry, cands.length);
    for (let k = 0; k < lim; k++) {
      const d = cands[k].d;
      spawnHulk(
        th, 1 - playerTeam, 2,
        at[0] + macroSim.dX[d], at[1] + macroSim.dY[d], at[2] + macroSim.dZ[d],
        macroSim.dVX[d], macroSim.dVY[d], macroSim.dVZ[d],
        Math.max(12, macroSim.dRadius[d] * 1.6),
        clamp(macroSim.dHeat[d], 0.1, 1.0),
      );
      hulksCreated++;
    }
  }

  return { ok: true, sectorId: sec.id, kind: sec.kind, hulksCreated, survivingPlayerShips };
}

export function promoteSectorToMacro(th, sectorId, carryingFleet = [], opts = {}) {
  if (!isIntIn(sectorId, 0, th.sectors.length - 1)) {
    return { ok: false, reason: 'Invalid sectorId.' };
  }
  const sec = th.sectors[sectorId];
  const origStrength = [sec.strength[0], sec.strength[1]];
  const origCapitals = [sec.capitals[0], sec.capitals[1]];
  const origMorale = [sec.morale[0], sec.morale[1]];
  const origRadius = sec.radius;

  const relX = sec.p[0] - th.anchorPos[0];
  const relY = sec.p[1] - th.anchorPos[1];
  const relZ = sec.p[2] - th.anchorPos[2];
  const rLen0 = Math.hypot(relX, relY, relZ);
  const approachDir = rLen0 > EPS ? [relX / rLen0, relY / rLen0, relZ / rLen0] : [1, 0, 0];
  const shift = [sec.p[0], sec.p[1], sec.p[2]];

  // Remove sector craft dots and mark sector drained so it is never double-simulated in Tier 2 + Tier 3.
  for (let i = 0; i < th.maxCraft; i++) {
    if (th.cAlive[i] && th.cSector[i] === sectorId) {
      th.cAlive[i] = 0;
      th.cSector[i] = -1;
      th.activeCraft = Math.max(0, th.activeCraft - 1);
    }
  }
  sec.state = 'wreck-field';
  sec.kind = 'wreck-field';
  sec.strength = [0, 0];
  sec.capitals = [0, 0];

  recenterTheater(th, shift);
  // recenterTheater shifted the promoted sector to [0, 0, 0] (the new macroSim origin); anchorPos always tracks the active macro pocket center.
  th.anchorPos[0] = 0; th.anchorPos[1] = 0; th.anchorPos[2] = 0;

  const battleSeed = ((th.seed ^ Math.imul(sectorId + 1, 2654435761) ^ th.steps) >>> 0) || 1;
  const macroSim = createScaleBattle({ seed: battleSeed, ...(opts.battleOpts || {}) });
  const maxS = macroSim.maxShips;
  const right = Math.abs(approachDir[1]) < 0.9
    ? [approachDir[2], 0, -approachDir[0]]
    : [1, 0, 0];
  const rLen = Math.hypot(right[0], right[1], right[2]) || 1;
  const rx = right[0] / rLen, ry = right[1] / rLen, rz = right[2] / rLen;

  let carrying = 0;
  if (Array.isArray(carryingFleet)) {
    const validCarry = carryingFleet.filter((sh) => sh && typeof sh === 'object');
    let maxCarryR = 165;
    for (const sh of validCarry) {
      const cName = CLASS_ID[sh.cls] != null ? sh.cls : 'cruiser';
      const r = SB_SHIP_CLASSES[cName]?.radius || 165;
      if (r > maxCarryR) maxCarryR = r;
    }
    const carryStep = Math.max(240, maxCarryR * 2.4);
    const carryBack = Math.max(1800, maxCarryR * 2.2 + 1200);
    for (let k = 0; k < validCarry.length && macroSim.shipCount < maxS; k++) {
      const sh = validCarry[k];
      const clsName = CLASS_ID[sh.cls] != null ? sh.cls : 'cruiser';
      const spread = (k - (validCarry.length - 1) * 0.5) * carryStep;
      const px = -approachDir[0] * carryBack + rx * spread;
      const py = -approachDir[1] * carryBack + ry * spread + ((k & 1) ? 85 : -85);
      const pz = -approachDir[2] * carryBack + rz * spread;
      const idx = addShip(macroSim, {
        id: typeof sh.id === 'string' ? sh.id : `carry-${k}`,
        team: 0,
        cls: clsName,
        crewKind: ['human', 'bio', 'digital', 'drone'].includes(sh.crewKind) ? sh.crewKind : 'human',
        isFlagship: !!sh.isFlagship,
        hasVtol: sh.hasVtol,
        p: [px, py, pz],
        v: [approachDir[0] * 80, approachDir[1] * 80, approachDir[2] * 80],
        h: approachDir,
      });
      if (Number.isFinite(sh.hull) && sh.hull > 0) macroSim.hull[idx] = clamp(sh.hull, 1, macroSim.maxHull[idx]);
      else if (Number.isFinite(sh.hullFrac)) macroSim.hull[idx] = clamp(macroSim.maxHull[idx] * sh.hullFrac, 1, macroSim.maxHull[idx]);
      if (Array.isArray(sh.shields) && sh.shields.length === 6) {
        const sBase = idx * 6;
        for (let f = 0; f < 6; f++) {
          if (Number.isFinite(sh.shields[f])) macroSim.shield[sBase + f] = clamp(sh.shields[f], 0, macroSim.shieldMax[sBase + f]);
        }
      }
      if (Number.isFinite(sh.ammo) && sh.ammo >= 0) macroSim.ammo[idx] = Math.floor(sh.ammo);
      if (Number.isFinite(sh.missiles) && sh.missiles >= 0) macroSim.missiles[idx] = Math.floor(sh.missiles);
      if (Number.isFinite(sh.chaff) && sh.chaff >= 0) macroSim.chaff[idx] = Math.floor(sh.chaff);
      if (Number.isFinite(sh.structuralStrain)) {
        macroSim.structuralStrain[idx] = clamp(sh.structuralStrain, 0, 3);
        if (macroSim.structuralStrain[idx] >= macroSim.fsCfg.driveFailStrain) macroSim.driveOk[idx] = 0;
      }
      if (Number.isFinite(sh.crewGLoad)) macroSim.crewGLoad[idx] = Math.max(0, sh.crewGLoad);
      if (Number.isFinite(sh.tonnes) && sh.tonnes > 0) macroSim.tonnes[idx] = Math.min(macroSim.initTonnes[idx], sh.tonnes);
      carrying++;
    }
  }

  const spawnWing = (team, count, caps, morale, offsetSign) => {
    let added = 0;
    const dmgFrac = clamp(0.45 + morale * 0.55, 0.35, 1.0);
    for (let k = 0; k < count && macroSim.shipCount < maxS; k++) {
      const cls = k < caps ? 'capital' : (k % 3 === 0 ? 'cruiser' : k % 2 === 0 ? 'destroyer' : 'corvette');
      const ang = (k / Math.max(1, count)) * TAU;
      const dist = 650 + (k % 4) * 520;
      const idx = addShip(macroSim, {
        team,
        cls,
        isFlagship: team === 1 && k === 0 && macroSim.flagshipIdx[1] < 0,
        p: [
          approachDir[0] * offsetSign * 1600 + rx * Math.cos(ang) * dist,
          ((k % 5) - 2) * 160,
          approachDir[2] * offsetSign * 1600 + rz * Math.sin(ang) * dist,
        ],
        h: [-approachDir[0] * offsetSign, 0, -approachDir[2] * offsetSign],
      });
      macroSim.hull[idx] = Math.max(1, macroSim.maxHull[idx] * dmgFrac);
      added++;
    }
    return added;
  };

  const allies = spawnWing(0, origStrength[0], origCapitals[0], origMorale[0], -1);
  const foes = spawnWing(1, origStrength[1], origCapitals[1], origMorale[1], 1);

  // Transfer nearby background hulks into macroSim debris pool and retire them from Tier 3.
  const hRad = Math.max(2500, origRadius);
  const hRad2 = hRad * hRad;
  let hulksTransferred = 0;
  for (let i = 0; i < th.maxHulks && hulksTransferred < 32 && macroSim.activeDebris < macroSim.maxDebris; i++) {
    if (!th.hAlive[i]) continue;
    const dx = th.hX[i], dy = th.hY[i], dz = th.hZ[i];
    if (dx * dx + dy * dy + dz * dz > hRad2) continue;
    let dSlot = -1;
    for (let probe = 0; probe < macroSim.maxDebris; probe++) {
      const cand = (macroSim.debrisCursor + probe) % macroSim.maxDebris;
      if (!macroSim.dAlive[cand]) { dSlot = cand; break; }
    }
    if (dSlot < 0) break;
    macroSim.debrisCursor = (dSlot + 1) % macroSim.maxDebris;
    macroSim.activeDebris++;
    macroSim.dAlive[dSlot] = 1;
    macroSim.dMat[dSlot] = 1;
    macroSim.dOrigin[dSlot] = -1;
    macroSim.dX[dSlot] = dx; macroSim.dY[dSlot] = dy; macroSim.dZ[dSlot] = dz;
    macroSim.dVX[dSlot] = th.hVX[i]; macroSim.dVY[dSlot] = th.hVY[i]; macroSim.dVZ[dSlot] = th.hVZ[i];
    macroSim.dWX[dSlot] = 0.08; macroSim.dWY[dSlot] = 0.05; macroSim.dWZ[dSlot] = -0.04;
    macroSim.dAngle[dSlot] = 0;
    const dr = clamp(th.hRadius[i] * 0.5, 4, 120);
    macroSim.dMass[dSlot] = Math.max(20, dr * dr * 0.4);
    macroSim.dRadius[dSlot] = dr;
    macroSim.dLife[dSlot] = macroSim.cfg.debrisLife;
    macroSim.dHeat[dSlot] = th.hHeat[i];
    if (dr > macroSim.maxDebrisRadius) macroSim.maxDebrisRadius = macroSim.dRadius[dSlot];
    th.hAlive[i] = 0;
    th.activeHulks = Math.max(0, th.activeHulks - 1);
    hulksTransferred++;
  }

  return { ok: true, macroSim, shift, approachDir, spawned: { carrying, allies, foes, hulksTransferred } };
}

// Physical wreck fields are navigation hazards to route around; distant active combat sectors are abstract regions.
function transitObstacles(th, targetSectorId, pFrom, pTo) {
  const bodies = [];
  for (let i = 0; i < th.sectors.length; i++) {
    const s = th.sectors[i];
    if (i === targetSectorId || s.state !== 'wreck-field') continue;
    const br = Math.min(1200, s.radius * 0.35);
    if (Math.hypot(s.p[0] - pFrom[0], s.p[1] - pFrom[1], s.p[2] - pFrom[2]) < br + 400) continue;
    if (Math.hypot(s.p[0] - pTo[0], s.p[1] - pTo[1], s.p[2] - pTo[2]) < br + 400) continue;
    bodies.push({ p: [s.p[0], s.p[1], s.p[2]], r: br });
  }
  return bodies;
}

export function beginSectorTransit(th, macroSim, targetSectorId, opts = {}) {
  if (!isIntIn(targetSectorId, 0, th.sectors.length - 1)) {
    return { ok: false, reason: 'Invalid targetSectorId.' };
  }
  const sec = th.sectors[targetSectorId];
  let p = [th.anchorPos[0], th.anchorPos[1], th.anchorPos[2]];
  let v = [0, 0, 0];
  let n = [1, 0, 0];
  let up = [0, 1, 0];
  if (macroSim && typeof macroSim === 'object' && Array.isArray(macroSim.flagshipIdx)) {
    const f0 = macroSim.flagshipIdx[0];
    if (Number.isInteger(f0) && f0 >= 0 && macroSim.alive?.[f0]) {
      p = [
        th.anchorPos[0] + macroSim.px[f0],
        th.anchorPos[1] + macroSim.py[f0],
        th.anchorPos[2] + macroSim.pz[f0],
      ];
      v = [macroSim.vx[f0], macroSim.vy[f0], macroSim.vz[f0]];
      n = [macroSim.hx[f0], macroSim.hy[f0], macroSim.hz[f0]];
      up = [macroSim.ux[f0], macroSim.uy[f0], macroSim.uz[f0]];
    }
  }
  const arrivalRange = Number.isFinite(opts.arrivalRange) && opts.arrivalRange >= 0 ? opts.arrivalRange : 3500;
  let dx = sec.p[0] - p[0], dy = sec.p[1] - p[1], dz = sec.p[2] - p[2];
  const dist = Math.hypot(dx, dy, dz) || 1;
  dx /= dist; dy /= dist; dz /= dist;
  const standoff = Math.min(arrivalRange, Math.max(0, dist - 500));
  const arrivalPoint = [sec.p[0] - dx * standoff, sec.p[1] - dy * standoff, sec.p[2] - dz * standoff];

  const bodies = transitObstacles(th, targetSectorId, p, arrivalPoint);

  const path = planPath({
    p, v, n, up,
    maxAccel: Number.isFinite(opts.maxAccel) && opts.maxAccel > 0 ? opts.maxAccel : 28,
    maxTurn: Number.isFinite(opts.maxTurn) && opts.maxTurn > 0 ? opts.maxTurn : 0.45,
    maxSpeed: Number.isFinite(opts.maxSpeed) && opts.maxSpeed > 0 ? opts.maxSpeed : 2400,
    radius: 150,
    margin: 300,
    to: arrivalPoint,
    endSpeed: Number.isFinite(opts.endSpeed) && opts.endSpeed >= 0 ? opts.endSpeed : 80,
    bodies,
    t0: 0,
    seed: th.seed + targetSectorId + th.steps,
  });
  if (!path.ok) return { ok: false, reason: path.reason };

  const timeState = createTimeState({
    cruiseScale: Number.isFinite(opts.cruiseScale) && opts.cruiseScale >= 1 ? opts.cruiseScale : 30,
    minScale: 1,
    maxScale: 120,
    maxHoldRealSec: 60,
  });
  const endT = path.t0 + path.duration;

  return {
    ok: true,
    targetSectorId,
    path,
    // Total elapsed transit time from t = 0 to arrival (updated with endT on replans so t / duration stays in [0, 1]).
    duration: path.duration,
    endT,
    arrivalRange,
    targetAnchor: [sec.p[0], sec.p[1], sec.p[2]],
    replanCount: 0,
    maxReplans: 6,
    t: 0,
    timeState,
    arrived: false,
  };
}

export function stepSectorTransit(th, transit, realDt = 0.016) {
  if (!transit || !transit.ok || !transit.path) return { ok: false, reason: 'Invalid transit.' };
  const sec = th.sectors[transit.targetSectorId];
  if (!sec) return { ok: false, reason: 'Target sector missing.' };
  const endT = Number.isFinite(transit.endT) ? transit.endT : (transit.path.t0 + transit.path.duration);
  if (transit.arrived) {
    const pose = transit.path.at(endT);
    const dRem = Math.hypot(sec.p[0] - pose.p[0], sec.p[1] - pose.p[1], sec.p[2] - pose.p[2]);
    return { ok: true, arrived: true, pose, simDt: 0, scale: transit.timeState.scale, distRemaining: dRem, targetState: sec.state, replanCount: transit.replanCount || 0 };
  }

  const dtR = Number.isFinite(realDt) && realDt > 0 ? realDt : 0;
  const curPose = transit.path.at(transit.t);
  const dLive = Math.hypot(sec.p[0] - curPose.p[0], sec.p[1] - curPose.p[1], sec.p[2] - curPose.p[2]);
  const approachContacts = [];
  if (dLive < 14000) {
    approachContacts.push({
      id: `sector-${transit.targetSectorId}`,
      kind: 'sector-approach',
      rank: dLive < 5500 ? 6 : (dLive < 9500 ? 4 : 2),
      inRange: true,
      severity: clamp(1 + (dLive / 14000) * 14, 1, 15),
    });
  }
  const timeRes = stepTime(transit.timeState, dtR, approachContacts);
  transit.timeState = timeRes.state;

  const rem = Math.max(0, endT - transit.t);
  const simDt = Math.min(rem, timeRes.simDt);
  transit.t += simDt;

  // Step background theater in bounded substeps so distant sectors remain dynamic during the burn.
  let left = simDt;
  const maxSub = th.cfg.maxStepDt;
  while (left > EPS) {
    const h = Math.min(left, maxSub);
    stepBackgroundTheater(th, h);
    left -= h;
  }

  const pose = transit.path.at(transit.t);
  let curEndT = endT;
  const anchor = Array.isArray(transit.targetAnchor) ? transit.targetAnchor : [sec.p[0], sec.p[1], sec.p[2]];
  const drift = Math.hypot(sec.p[0] - anchor[0], sec.p[1] - anchor[1], sec.p[2] - anchor[2]);
  const maxReplans = Number.isFinite(transit.maxReplans) ? transit.maxReplans : 6;
  const replanCount = Number.isFinite(transit.replanCount) ? transit.replanCount : 0;

  if (replanCount < maxReplans && (drift > 1200 || (transit.t >= curEndT - 1e-4 && drift > 250))) {
    let rx = sec.p[0] - pose.p[0], ry = sec.p[1] - pose.p[1], rz = sec.p[2] - pose.p[2];
    const dLiveAfter = Math.hypot(rx, ry, rz) || 1;
    const arrR = Number.isFinite(transit.arrivalRange) ? transit.arrivalRange : 3500;
    if (dLiveAfter > arrR + 500) {
      rx /= dLiveAfter; ry /= dLiveAfter; rz /= dLiveAfter;
      const standoff = Math.min(arrR, Math.max(0, dLiveAfter - 500));
      const arrivalPoint = [sec.p[0] - rx * standoff, sec.p[1] - ry * standoff, sec.p[2] - rz * standoff];
      const replanned = transit.path.replan(
        transit.t,
        transitObstacles(th, transit.targetSectorId, pose.p, arrivalPoint),
        { to: arrivalPoint, seed: th.seed + transit.targetSectorId + th.steps },
      );
      if (replanned.ok) {
        transit.path = replanned;
        curEndT = replanned.t0 + replanned.duration;
        transit.endT = curEndT;
        transit.duration = curEndT;
        transit.targetAnchor = [sec.p[0], sec.p[1], sec.p[2]];
        transit.replanCount = replanCount + 1;
      }
    }
  }

  const distRemaining = Math.hypot(sec.p[0] - pose.p[0], sec.p[1] - pose.p[1], sec.p[2] - pose.p[2]);
  transit.arrived = transit.t >= curEndT - 1e-4;

  return {
    ok: true,
    arrived: transit.arrived,
    pose,
    simDt,
    scale: transit.timeState.scale,
    distRemaining,
    targetState: sec.state,
    replanCount: transit.replanCount || 0,
  };
}

export function exportTheaterSnapshot(th) {
  let s0 = 0, s1 = 0, c0 = 0, c1 = 0, activeSectors = 0;
  for (let i = 0; i < th.sectors.length; i++) {
    const sec = th.sectors[i];
    if (sec.state !== 'wreck-field') activeSectors++;
    s0 += sec.strength[0]; s1 += sec.strength[1];
    c0 += sec.capitals[0]; c1 += sec.capitals[1];
  }
  return {
    craft: {
      max: th.maxCraft, alive: th.cAlive, team: th.cTeam, cls: th.cCls, sector: th.cSector,
      x: th.cX, y: th.cY, z: th.cZ, vx: th.cVX, vy: th.cVY, vz: th.cVZ, throttle: th.cThrottle,
    },
    streaks: {
      max: th.maxStreaks, alive: th.sAlive, team: th.sTeam, kind: th.sKind,
      x0: th.sX0, y0: th.sY0, z0: th.sZ0, x1: th.sX1, y1: th.sY1, z1: th.sZ1,
      age: th.sAge, life: th.sLife, intensity: th.sIntensity,
    },
    flashes: {
      max: th.maxFlashes, alive: th.fAlive, team: th.fTeam, kind: th.fKind,
      x: th.fX, y: th.fY, z: th.fZ, radius: th.fRadius, age: th.fAge, life: th.fLife, temp: th.fTemp,
    },
    hulks: {
      max: th.maxHulks, alive: th.hAlive, team: th.hTeam, cls: th.hCls,
      x: th.hX, y: th.hY, z: th.hZ, vx: th.hVX, vy: th.hVY, vz: th.hVZ, radius: th.hRadius, heat: th.hHeat,
    },
    summary: {
      t: th.t,
      steps: th.steps,
      tide: th.tide,
      teamStrength: [s0, s1],
      teamCapitals: [c0, c1],
      activeSectors,
      activeCraft: th.activeCraft,
      activeStreaks: th.activeStreaks,
      activeFlashes: th.activeFlashes,
      activeHulks: th.activeHulks,
      reinforcementCount: th.reinforcements.length,
      stats: { ...th.stats },
    },
  };
}

function bytesToBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

function base64ToBytes(str) {
  if (typeof str !== 'string') throw new Error('bg-theater: expected base64 string.');
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function saveBackgroundTheater(th) {
  const arrays = {};
  for (const key of SERIALIZED_ARRAYS) {
    const arr = th[key];
    arrays[key] = bytesToBase64(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength));
  }
  return JSON.stringify({
    v: 1,
    seed: th.seed,
    rngState: th.rngState,
    t: th.t,
    steps: th.steps,
    scale: th.scale,
    factions: th.factions,
    anchorPos: th.anchorPos,
    cfg: th.cfg,
    maxCraft: th.maxCraft,
    maxStreaks: th.maxStreaks,
    maxFlashes: th.maxFlashes,
    maxHulks: th.maxHulks,
    craftCursor: th.craftCursor,
    streakCursor: th.streakCursor,
    flashCursor: th.flashCursor,
    hulkCursor: th.hulkCursor,
    activeCraft: th.activeCraft,
    activeStreaks: th.activeStreaks,
    activeFlashes: th.activeFlashes,
    activeHulks: th.activeHulks,
    tide: th.tide,
    prevFlagshipAlive: th.prevFlagshipAlive,
    sectors: th.sectors,
    reinforcements: th.reinforcements,
    stats: th.stats,
    arrays,
  });
}

export function loadBackgroundTheater(json) {
  let data;
  try {
    data = typeof json === 'string' ? JSON.parse(json) : json;
  } catch (err) {
    throw new Error(`bg-theater: invalid JSON (${err?.message || String(err)}).`);
  }
  if (!data || typeof data !== 'object' || data.v !== 1 || !data.arrays || typeof data.arrays !== 'object') {
    throw new Error('bg-theater: invalid save payload.');
  }
  if (!isIntIn(data.seed, 0, 0xffffffff) || !isIntIn(data.rngState, 0, 0xffffffff)
    || !Number.isFinite(data.t) || data.t < 0 || !isIntIn(data.steps, 0, 1e9)
    || !THEATER_SCALES[data.scale]
    || !Array.isArray(data.factions) || data.factions.length !== 2
    || !FACTION_STYLES[data.factions[0]] || !FACTION_STYLES[data.factions[1]]
    || !isFinV3(data.anchorPos)
    || !isIntIn(data.maxCraft, 32, 4096) || !isIntIn(data.maxStreaks, 32, 4096)
    || !isIntIn(data.maxFlashes, 16, 2048) || !isIntIn(data.maxHulks, 16, 2048)) {
    throw new Error('bg-theater: invalid save header.');
  }
  if (!data.cfg || typeof data.cfg !== 'object'
    || !isFinIn(data.cfg.innerRadius, 1000, 1e7)
    || !isFinIn(data.cfg.outerRadius, data.cfg.innerRadius + 2000, 1e8)
    || !Object.entries(DEFAULTS).every(([k, v]) => typeof v === 'number' && Number.isFinite(data.cfg[k]))
    || data.cfg.maxCraft !== data.maxCraft
    || data.cfg.maxStreaks !== data.maxStreaks
    || data.cfg.maxFlashes !== data.maxFlashes
    || data.cfg.maxHulks !== data.maxHulks) {
    throw new Error('bg-theater: invalid save cfg.');
  }
  if (!isIntIn(data.craftCursor, 0, data.maxCraft - 1)
    || !isIntIn(data.streakCursor, 0, data.maxStreaks - 1)
    || !isIntIn(data.flashCursor, 0, data.maxFlashes - 1)
    || !isIntIn(data.hulkCursor, 0, data.maxHulks - 1)
    || !isIntIn(data.activeCraft, 0, data.maxCraft)
    || !isIntIn(data.activeStreaks, 0, data.maxStreaks)
    || !isIntIn(data.activeFlashes, 0, data.maxFlashes)
    || !isIntIn(data.activeHulks, 0, data.maxHulks)
    || !isFinIn(data.tide, -1, 1)
    || !Array.isArray(data.prevFlagshipAlive) || data.prevFlagshipAlive.length !== 2) {
    throw new Error('bg-theater: invalid save cursors or tide.');
  }
  if (!Array.isArray(data.sectors) || data.sectors.length > 96) {
    throw new Error('bg-theater: invalid sectors array.');
  }
  for (const sec of data.sectors) {
    if (!sec || typeof sec !== 'object'
      || !isIntIn(sec.id, 0, data.sectors.length - 1)
      || !SECTOR_KINDS.includes(sec.kind)
      || !SECTOR_STATES.has(sec.state)
      || !isFinV3(sec.p) || !isFinV3(sec.v)
      || !Number.isFinite(sec.radius) || sec.radius <= 0
      || !Array.isArray(sec.strength) || sec.strength.length !== 2
      || !Array.isArray(sec.initStrength) || sec.initStrength.length !== 2
      || !Array.isArray(sec.capitals) || sec.capitals.length !== 2
      || !Array.isArray(sec.morale) || sec.morale.length !== 2
      || !Array.isArray(sec.lossAccum) || sec.lossAccum.length !== 2
      || !sec.strength.every((x) => isIntIn(x, 0, 1e5))
      || !sec.initStrength.every((x) => isIntIn(x, 1, 1e5))
      || !sec.capitals.every((x) => isIntIn(x, 0, 1e4))
      || !sec.morale.every((x) => isFinIn(x, 0, 1))
      || !sec.lossAccum.every((x) => Number.isFinite(x) && x >= 0)
      || !Number.isFinite(sec.phaseTimer) || !Number.isFinite(sec.salvoTimer)
      || !Number.isFinite(sec.lastReinforceAt) || typeof sec.reinforceSent !== 'boolean') {
      throw new Error('bg-theater: invalid sector entry.');
    }
  }
  if (!Array.isArray(data.reinforcements) || data.reinforcements.length > data.cfg.maxReinforcements) {
    throw new Error('bg-theater: invalid reinforcements array.');
  }
  for (const r of data.reinforcements) {
    if (!r || typeof r !== 'object'
      || (r.team !== 0 && r.team !== 1)
      || !FACTION_STYLES[r.faction]
      || data.sectors.length === 0
      || !isIntIn(r.sourceSectorId, 0, data.sectors.length - 1)
      || !isFinV3(r.spawnPos) || !isFinV3(r.heading)
      || !Number.isFinite(r.etaSec) || r.etaSec < 0
      || !Array.isArray(r.ships)
      || !r.ships.every((s) => s && typeof s === 'object' && CLASS_ID[s.cls] != null && isFinIn(s.hullFrac, 0, 1))) {
      throw new Error('bg-theater: invalid reinforcement entry.');
    }
  }
  const cleanStats = makeStats();
  if (data.stats !== undefined) {
    if (!data.stats || typeof data.stats !== 'object' || Array.isArray(data.stats)) {
      throw new Error('bg-theater: invalid stats.');
    }
    for (const k of Object.keys(cleanStats)) {
      if (data.stats[k] !== undefined) {
        if (!Number.isInteger(data.stats[k]) || data.stats[k] < 0) {
          throw new Error(`bg-theater: invalid stats.${k}.`);
        }
        cleanStats[k] = data.stats[k];
      }
    }
  }

  const th = {
    v: 1,
    seed: data.seed,
    rngState: data.rngState >>> 0,
    t: data.t,
    steps: data.steps,
    scale: data.scale,
    factions: [data.factions[0], data.factions[1]],
    anchorPos: [data.anchorPos[0], data.anchorPos[1], data.anchorPos[2]],
    cfg: { ...DEFAULTS, ...data.cfg },
    maxCraft: data.maxCraft,
    maxStreaks: data.maxStreaks,
    maxFlashes: data.maxFlashes,
    maxHulks: data.maxHulks,
    craftCursor: data.craftCursor,
    streakCursor: data.streakCursor,
    flashCursor: data.flashCursor,
    hulkCursor: data.hulkCursor,
    activeCraft: data.activeCraft,
    activeStreaks: data.activeStreaks,
    activeFlashes: data.activeFlashes,
    activeHulks: data.activeHulks,
    tide: data.tide,
    prevFlagshipAlive: [!!data.prevFlagshipAlive[0], !!data.prevFlagshipAlive[1]],
    sectors: JSON.parse(JSON.stringify(data.sectors)),
    reinforcements: JSON.parse(JSON.stringify(data.reinforcements)),
    stats: cleanStats,
    ...makeBuffers(data.maxCraft, data.maxStreaks, data.maxFlashes, data.maxHulks),
  };

  for (const key of SERIALIZED_ARRAYS) {
    const raw = base64ToBytes(data.arrays[key]);
    const dst = th[key];
    if (raw.byteLength !== dst.byteLength) {
      throw new Error(`bg-theater: buffer length mismatch for ${key}.`);
    }
    new Uint8Array(dst.buffer, dst.byteOffset, dst.byteLength).set(raw);
    if (dst instanceof Float32Array) {
      for (let k = 0; k < dst.length; k++) {
        if (!Number.isFinite(dst[k])) throw new Error(`bg-theater: non-finite float in ${key}[${k}].`);
      }
    }
  }
  return th;
}
