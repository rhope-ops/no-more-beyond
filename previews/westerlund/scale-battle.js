// Pure, deterministic macro-tier LOD 3D fleet combat engine (SoA typed arrays).
// Pairs with the hero-tier sim.js/collide.js/blast.js fracture engine via selectHeroTier(),
// promoteToDetailSim(), and syncFromDetailSim().
// Imports physics-based Track Lock (mapped to gate.js read 0..3) and deterministic
// Cradle / Emergency Evasive rules from firing-solution.js.
// No drawing, no three.js, no Math.random, no Date, no external dependencies.

import {
  SOLUTION_LABELS,
  DEFAULTS as FS_DEFAULTS,
  projectTarget,
  openFiringSolution,
  evaluateSolution,
  trackArcMetrics,
} from './firing-solution.js';

const EPS = 1e-9;
const MISSILE_MASS = 2.5;
const FLAK_MASS = 0.25;
const HASH_BITS = 12;
const HASH_SIZE = 1 << HASH_BITS; // 4096 buckets
const HASH_MASK = HASH_SIZE - 1;

export const HERO_TIERS = Object.freeze({
  laptop: 12,
  balanced: 16,
  desktop: 36,
  ultra: 48,
});

// True Westerlund proportions: lengthM matches actual 3D ship lengths (18 m Fighter -> 3,400 m Sovereign);
// radius is the effective cross-section collision envelope (~0.28 * lengthM for elongated hulls, 9 m for 18 m fighters).
export const SHIP_CLASSES = Object.freeze({
  fighter: {
    id: 0, lengthM: 18, tonnes: 180, radius: 9, maxAccel: 68, maxTurn: 2.6, maxSpeed: 340, sensorRating: 0.72,
    hull: 55, armor: 8, shieldFace: 18, shieldRegen: 4.5, shieldDelay: 3.5,
    maxHeat: 100, coolRate: 18, crew: 1, hasVtol: false,
    gunRate: 0.55, gunRange: 2100, gunSpeed: 2100, gunDmg: 9,
    beamRate: 0, beamRange: 0, beamDmg: 0,
    pdRate: 0, pdRange: 0,
    missileRate: 7.5, missileRange: 3400, missiles: 4, ammo: 180, chaff: 3,
    defaultRole: 0,
  },
  corvette: {
    id: 1, lengthM: 150, tonnes: 1400, radius: 48, maxAccel: 38, maxTurn: 1.45, maxSpeed: 250, sensorRating: 0.92,
    hull: 210, armor: 18, shieldFace: 65, shieldRegen: 10, shieldDelay: 4.5,
    maxHeat: 160, coolRate: 24, crew: 12, hasVtol: true,
    gunRate: 0.85, gunRange: 3000, gunSpeed: 2400, gunDmg: 22,
    beamRate: 3.2, beamRange: 2400, beamDmg: 26,
    pdRate: 0.65, pdRange: 1200,
    missileRate: 6.5, missileRange: 4400, missiles: 10, ammo: 260, chaff: 4,
    defaultRole: 1,
  },
  destroyer: {
    id: 2, lengthM: 280, tonnes: 5500, radius: 85, maxAccel: 26, maxTurn: 0.9, maxSpeed: 205, sensorRating: 1.15,
    hull: 520, armor: 30, shieldFace: 155, shieldRegen: 18, shieldDelay: 5.0,
    maxHeat: 240, coolRate: 32, crew: 42, hasVtol: true,
    gunRate: 1.15, gunRange: 4000, gunSpeed: 2750, gunDmg: 46,
    beamRate: 2.8, beamRange: 3200, beamDmg: 52,
    pdRate: 0.45, pdRange: 1500,
    missileRate: 5.5, missileRange: 5400, missiles: 18, ammo: 320, chaff: 5,
    defaultRole: 3,
  },
  cruiser: {
    id: 3, lengthM: 580, tonnes: 22000, radius: 165, maxAccel: 17, maxTurn: 0.52, maxSpeed: 165, sensorRating: 1.38,
    hull: 1180, armor: 46, shieldFace: 360, shieldRegen: 30, shieldDelay: 6.0,
    maxHeat: 360, coolRate: 44, crew: 140, hasVtol: false,
    gunRate: 1.45, gunRange: 5200, gunSpeed: 3000, gunDmg: 82,
    beamRate: 2.5, beamRange: 4200, beamDmg: 88,
    pdRate: 0.35, pdRange: 1800,
    missileRate: 5.0, missileRange: 6600, missiles: 28, ammo: 400, chaff: 6,
    defaultRole: 2,
  },
  capital: {
    id: 4, lengthM: 1480, tonnes: 95000, radius: 420, maxAccel: 11, maxTurn: 0.28, maxSpeed: 120, sensorRating: 1.68,
    hull: 2900, armor: 70, shieldFace: 920, shieldRegen: 55, shieldDelay: 7.0,
    maxHeat: 560, coolRate: 62, crew: 480, hasVtol: false,
    gunRate: 1.85, gunRange: 7200, gunSpeed: 3300, gunDmg: 160,
    beamRate: 2.2, beamRange: 5800, beamDmg: 165,
    pdRate: 0.28, pdRange: 2300,
    missileRate: 4.5, missileRange: 8400, missiles: 44, ammo: 520, chaff: 8,
    defaultRole: 2,
  },
  flagship: {
    id: 5, lengthM: 1520, tonnes: 130000, radius: 460, maxAccel: 10.5, maxTurn: 0.26, maxSpeed: 118, sensorRating: 1.85,
    hull: 3800, armor: 78, shieldFace: 1250, shieldRegen: 68, shieldDelay: 6.5,
    maxHeat: 660, coolRate: 74, crew: 640, hasVtol: false,
    gunRate: 1.65, gunRange: 7600, gunSpeed: 3450, gunDmg: 185,
    beamRate: 2.0, beamRange: 6200, beamDmg: 195,
    pdRate: 0.25, pdRange: 2500,
    missileRate: 4.2, missileRange: 8800, missiles: 56, ammo: 600, chaff: 10,
    defaultRole: 5,
  },
  sovereign: {
    id: 6, lengthM: 3400, tonnes: 2800000, radius: 980, maxAccel: 6.5, maxTurn: 0.14, maxSpeed: 88, sensorRating: 2.1,
    hull: 11000, armor: 125, shieldFace: 3200, shieldRegen: 115, shieldDelay: 7.5,
    maxHeat: 1200, coolRate: 130, crew: 1800, hasVtol: false,
    gunRate: 1.5, gunRange: 10500, gunSpeed: 3800, gunDmg: 340,
    beamRate: 1.8, beamRange: 8500, beamDmg: 360,
    pdRate: 0.2, pdRange: 3200,
    missileRate: 3.6, missileRange: 12000, missiles: 96, ammo: 1100, chaff: 16,
    defaultRole: 5,
  },
});

export const CLASS_NAMES = Object.freeze(['fighter', 'corvette', 'destroyer', 'cruiser', 'capital', 'flagship', 'sovereign']);
export const ORDER_NAMES = Object.freeze(['engage', 'screen', 'flank', 'swarm', 'hold', 'regroup', 'fallback']);
export const ROLE_NAMES = Object.freeze(['swarm', 'screen', 'line', 'flank', 'support', 'flagship']);
export const CREW_KINDS = Object.freeze(['human', 'bio', 'digital', 'drone']);

const ORDER_ID = Object.freeze({ engage: 0, screen: 1, flank: 2, swarm: 3, hold: 4, regroup: 5, fallback: 6 });
const ROLE_ID = Object.freeze({ swarm: 0, screen: 1, line: 2, flank: 3, support: 4, flagship: 5 });
const CREW_ID = Object.freeze({ human: 0, bio: 1, digital: 2, drone: 3 });

export const DEFAULTS = Object.freeze({
  maxShips: 512,
  maxProj: 4096,
  maxMissiles: 2048,
  maxChaff: 512,
  maxDebris: 4096,
  hardwareTier: 'balanced',
  heroTierRadius: 3200,
  maxHeroShips: 16,
  gridCellSize: 400,
  debrisCellSize: 220,
  missileBurnSec: 4.2,
  missileCoastSec: 12.0,
  missileAccel: 145,
  missileNavGain: 3.6,
  missileBlastR: 34,
  missileDmg: 65,
  flakSpeed: 2900,
  flakRadius: 42,
  flakLife: 0.85,
  chaffLife: 6.0,
  debrisDrag: 0,
  debrisLife: 45,
  debrisKillMin: 4,
  debrisKillMax: 16,
  maxDebrisPerHit: 2,
  baseOrderLatency: 1.4,
  maxOrderLatency: 9.0,
  commsBreakThreshold: 0.15,
  focusTrackShareMax: 0.28,
  maxShieldEvents: 128,
  maxSpillEvents: 128,
});

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const isFiniteV3 = (v) => Array.isArray(v) && v.length >= 3 && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);

function cellHash(cx, cy, cz) {
  return ((Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663) ^ Math.imul(cz, 83492791)) & HASH_MASK);
}

// Pure deterministic Mulberry32 returning [0, 1).
function nextRand(sim) {
  let s = (sim.rngState + 0x6d2b79f5) >>> 0;
  sim.rngState = s;
  let t = Math.imul(s ^ (s >>> 15), s | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function sweepSegmentSphere(x0, y0, z0, x1, y1, z1, cx, cy, cz, r) {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
  const fx = x0 - cx, fy = y0 - cy, fz = z0 - cz;
  const c = fx * fx + fy * fy + fz * fz - r * r;
  if (c <= 0) return 0; // segment starts inside sphere
  const a = dx * dx + dy * dy + dz * dz;
  if (a < EPS) return -1;
  const b = 2 * (fx * dx + fy * dy + fz * dz);
  let disc = b * b - 4 * a * c;
  if (disc < 0) return -1;
  disc = Math.sqrt(disc);
  const t1 = (-b - disc) / (2 * a);
  if (t1 >= 0 && t1 <= 1) return t1;
  const t2 = (-b + disc) / (2 * a);
  if (t2 >= 0 && t2 <= 1) return t2;
  return -1;
}

function orthonormalizeBasis(sim, i) {
  let hx = sim.hx[i], hy = sim.hy[i], hz = sim.hz[i];
  const hl = Math.hypot(hx, hy, hz);
  if (hl < EPS) { hx = sim.team[i] === 1 ? -1 : 1; hy = 0; hz = 0; }
  else { hx /= hl; hy /= hl; hz /= hl; }
  let ux = sim.ux[i], uy = sim.uy[i], uz = sim.uz[i];
  const dot = ux * hx + uy * hy + uz * hz;
  ux -= dot * hx; uy -= dot * hy; uz -= dot * hz;
  let ul = Math.hypot(ux, uy, uz);
  if (ul < 1e-5) {
    // Deterministic perpendicular fallback when up is nearly parallel to heading.
    const ax = Math.abs(hy) < 0.9 ? 0 : 1;
    const ay = Math.abs(hy) < 0.9 ? 1 : 0;
    const d2 = ax * hx + ay * hy;
    ux = ax - d2 * hx; uy = ay - d2 * hy; uz = -d2 * hz;
    ul = Math.hypot(ux, uy, uz) || 1;
  }
  sim.hx[i] = hx; sim.hy[i] = hy; sim.hz[i] = hz;
  sim.ux[i] = ux / ul; sim.uy[i] = uy / ul; sim.uz[i] = uz / ul;
}

function rotateHeading(sim, i, gx, gy, gz, maxAngle) {
  const hx = sim.hx[i], hy = sim.hy[i], hz = sim.hz[i];
  const ux = sim.ux[i], uy = sim.uy[i], uz = sim.uz[i];
  const dot = clamp(hx * gx + hy * gy + hz * gz, -1, 1);
  if (dot >= 1 - 1e-12) return 0;
  const fullAng = Math.acos(dot);
  const ang = Math.min(fullAng, Math.max(0, maxAngle));
  if (ang <= 1e-12) return 0;
  let kx = hy * gz - hz * gy, ky = hz * gx - hx * gz, kz = hx * gy - hy * gx;
  let kl = Math.hypot(kx, ky, kz);
  if (kl < 1e-6) {
    // Antiparallel fallback: rotate around current up axis.
    kx = ux; ky = uy; kz = uz; kl = Math.hypot(kx, ky, kz) || 1;
  }
  kx /= kl; ky /= kl; kz /= kl;
  const c = Math.cos(ang), s = Math.sin(ang), oc = 1 - c;
  // Rodrigues' rotation for h
  const kh = kx * hx + ky * hy + kz * hz;
  sim.hx[i] = hx * c + (ky * hz - kz * hy) * s + kx * kh * oc;
  sim.hy[i] = hy * c + (kz * hx - kx * hz) * s + ky * kh * oc;
  sim.hz[i] = hz * c + (kx * hy - ky * hx) * s + kz * kh * oc;
  // Rodrigues' rotation for u
  const ku = kx * ux + ky * uy + kz * uz;
  sim.ux[i] = ux * c + (ky * uz - kz * uy) * s + kx * ku * oc;
  sim.uy[i] = uy * c + (kz * ux - kx * uz) * s + ky * ku * oc;
  sim.uz[i] = uz * c + (kx * uy - ky * ux) * s + kz * ku * oc;
  orthonormalizeBasis(sim, i);
  return ang;
}

function nextQueryStamp(sim) {
  sim.queryTick = (sim.queryTick + 1) | 0;
  if (sim.queryTick <= 0 || sim.queryTick >= 0x3fffffff) {
    sim.queryTick = 1;
    sim.shipQueryStamp.fill(0);
    sim.debrisQueryStamp.fill(0);
    sim.missileQueryStamp.fill(0);
  }
  return sim.queryTick;
}

// Chunked ordered traversal along [x0..x1] expanded by pad so no cell-border or long-beam hit is missed.
function forEachExpandedCellAlongSegment(x0, y0, z0, x1, y1, z1, pad, cellSize, visit) {
  const safeCell = Math.max(20, Number.isFinite(cellSize) ? cellSize : 320);
  const inv = 1 / safeCell;
  const segLen = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
  const chunks = Math.min(256, Math.max(1, Math.ceil(segLen / (safeCell * 0.75))));
  const invChunks = 1 / chunks;
  for (let k = 0; k < chunks; k++) {
    const t0 = k * invChunks, t1 = (k + 1) * invChunks;
    const ax = x0 + (x1 - x0) * t0, ay = y0 + (y1 - y0) * t0, az = z0 + (z1 - z0) * t0;
    const bx = x0 + (x1 - x0) * t1, by = y0 + (y1 - y0) * t1, bz = z0 + (z1 - z0) * t1;
    const minCx = Math.floor((Math.min(ax, bx) - pad) * inv);
    const maxCx = Math.floor((Math.max(ax, bx) + pad) * inv);
    const minCy = Math.floor((Math.min(ay, by) - pad) * inv);
    const maxCy = Math.floor((Math.max(ay, by) + pad) * inv);
    const minCz = Math.floor((Math.min(az, bz) - pad) * inv);
    const maxCz = Math.floor((Math.max(az, bz) + pad) * inv);
    for (let cz = minCz; cz <= maxCz; cz++) {
      for (let cy = minCy; cy <= maxCy; cy++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          visit(cellHash(cx, cy, cz));
        }
      }
    }
  }
}

// 0=+fwd, 1=-aft, 2=+stbd, 3=-port, 4=+dorsal, 5=-ventral
function hitArcIndex(sim, i, ix, iy, iz) {
  const hx = sim.hx[i], hy = sim.hy[i], hz = sim.hz[i];
  const ux = sim.ux[i], uy = sim.uy[i], uz = sim.uz[i];
  const rx = hy * uz - hz * uy;
  const ry = hz * ux - hx * uz;
  const rz = hx * uy - hy * ux;
  const df = ix * hx + iy * hy + iz * hz;
  const dr = ix * rx + iy * ry + iz * rz;
  const du = ix * ux + iy * uy + iz * uz;
  const af = Math.abs(df), ar = Math.abs(dr), au = Math.abs(du);
  if (af >= ar && af >= au) return df >= 0 ? 0 : 1;
  if (ar >= au) return dr >= 0 ? 2 : 3;
  return du >= 0 ? 4 : 5;
}

function eventHash(seed, steps, idx, salt) {
  let h = (Math.imul(seed | 0, 374761393) + Math.imul(steps | 0, 668265263) + Math.imul(idx | 0, 2246822519) + Math.imul(salt | 0, 3266489917)) | 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function pushShieldEvent(sim, ev) {
  const cap = sim.cfg.maxShieldEvents;
  if (cap <= 0) return;
  if (sim.shieldEvents.length >= cap) sim.shieldEvents.shift();
  sim.shieldEvents.push(ev);
}

function pushSpillEvent(sim, ev) {
  const cap = sim.cfg.maxSpillEvents;
  if (cap <= 0) return;
  if (sim.spillEvents.length >= cap) sim.spillEvents.shift();
  sim.spillEvents.push(ev);
}

export function drainShieldEvents(sim) {
  const out = sim.shieldEvents;
  sim.shieldEvents = [];
  return out;
}

export function drainSpillEvents(sim) {
  const out = sim.spillEvents;
  sim.spillEvents = [];
  return out;
}

function makeStats() {
  return {
    shotsFired: 0, beamsFired: 0, flakFired: 0, missilesFired: 0, chaffDeployed: 0,
    shieldHits: 0, hullHits: 0, projDebrisHits: 0, missileIntercepts: 0, flakIntercepts: 0, missileSpoofs: 0,
    debrisShipHits: 0, debrisSpawned: 0, kills: 0, evasiveCount: 0, vtolSnaps: 0, crewSpilled: 0,
    ordersIssued: 0, ordersDelivered: 0, ordersDropped: 0,
  };
}

function makeBuffers(maxShips, maxProj, maxMissiles, maxChaff, maxDebris) {
  return {
    alive: new Uint8Array(maxShips),
    team: new Uint8Array(maxShips),
    clsId: new Uint8Array(maxShips),
    isFlagship: new Uint8Array(maxShips),
    division: new Int16Array(maxShips).fill(-1),
    role: new Uint8Array(maxShips),
    crewKind: new Uint8Array(maxShips),
    crewCount: new Int16Array(maxShips),
    tonnes: new Float32Array(maxShips),
    initTonnes: new Float32Array(maxShips),
    radius: new Float32Array(maxShips),
    sensorRating: new Float32Array(maxShips),
    px: new Float32Array(maxShips), py: new Float32Array(maxShips), pz: new Float32Array(maxShips),
    vx: new Float32Array(maxShips), vy: new Float32Array(maxShips), vz: new Float32Array(maxShips),
    ax: new Float32Array(maxShips), ay: new Float32Array(maxShips), az: new Float32Array(maxShips),
    hx: new Float32Array(maxShips), hy: new Float32Array(maxShips), hz: new Float32Array(maxShips),
    ux: new Float32Array(maxShips), uy: new Float32Array(maxShips), uz: new Float32Array(maxShips),
    maxAccel: new Float32Array(maxShips), maxTurn: new Float32Array(maxShips), maxSpeed: new Float32Array(maxShips),
    hull: new Float32Array(maxShips), maxHull: new Float32Array(maxShips), armor: new Float32Array(maxShips),
    heat: new Float32Array(maxShips), maxHeat: new Float32Array(maxShips), coolRate: new Float32Array(maxShips),
    bridgeHealth: new Float32Array(maxShips), commsHealth: new Float32Array(maxShips),
    shield: new Float32Array(maxShips * 6), shieldMax: new Float32Array(maxShips * 6),
    shieldDelay: new Float32Array(maxShips * 6), shieldRegen: new Float32Array(maxShips), shieldDelaySec: new Float32Array(maxShips),
    gunCooldown: new Float32Array(maxShips), gunRate: new Float32Array(maxShips), gunRange: new Float32Array(maxShips),
    gunSpeed: new Float32Array(maxShips), gunDmg: new Float32Array(maxShips),
    beamCooldown: new Float32Array(maxShips), beamRate: new Float32Array(maxShips), beamRange: new Float32Array(maxShips), beamDmg: new Float32Array(maxShips),
    pdCooldown: new Float32Array(maxShips), pdRate: new Float32Array(maxShips), pdRange: new Float32Array(maxShips),
    missileCooldown: new Float32Array(maxShips), missileRate: new Float32Array(maxShips), missileRange: new Float32Array(maxShips),
    chaffCooldown: new Float32Array(maxShips), ammo: new Int32Array(maxShips), missiles: new Int32Array(maxShips), chaff: new Int32Array(maxShips),
    targetIdx: new Int32Array(maxShips).fill(-1), screenTargetIdx: new Int32Array(maxShips).fill(-1),
    captainSkill: new Float32Array(maxShips), predictability: new Float32Array(maxShips),
    graceTimer: new Float32Array(maxShips), evadeGrace: new Float32Array(maxShips), evadeCooldown: new Float32Array(maxShips),
    cradleLintedTimer: new Float32Array(maxShips), driveHeat: new Float32Array(maxShips),
    structuralStrain: new Float32Array(maxShips), crewGLoad: new Float32Array(maxShips),
    stationEfficiency: new Float32Array(maxShips), evadeUses: new Uint16Array(maxShips),
    needsRepair: new Uint8Array(maxShips), needsMedical: new Uint8Array(maxShips),
    crewIncapacitated: new Uint8Array(maxShips), driveOk: new Uint8Array(maxShips),
    hasVtol: new Uint8Array(maxShips), vtolCooldown: new Float32Array(maxShips),
    vtolTimer: new Float32Array(maxShips), vtolGimbal: new Float32Array(maxShips),
    vtolDirX: new Float32Array(maxShips), vtolDirY: new Float32Array(maxShips), vtolDirZ: new Float32Array(maxShips),
    trackLock: new Float32Array(maxShips * maxShips),
    orderKind: new Uint8Array(maxShips), orderTargetIdx: new Int32Array(maxShips).fill(-1),
    orderHasPoint: new Uint8Array(maxShips), orderPoint: new Float32Array(maxShips * 3),
    pendingOrderKind: new Uint8Array(maxShips), pendingOrderTimer: new Float32Array(maxShips),
    pendingOrderTargetIdx: new Int32Array(maxShips).fill(-1), pendingOrderHasPoint: new Uint8Array(maxShips),
    pendingOrderPoint: new Float32Array(maxShips * 3), focusBonus: new Float32Array(maxShips),
    maxThreatTrack: new Float32Array(maxShips), maxThreatBy: new Int32Array(maxShips).fill(-1),
    staleThreatTrack: new Float32Array(maxShips), staleThreatBy: new Int32Array(maxShips).fill(-1),
    screenCount: new Float32Array(maxShips), maxScreenFaced: new Float32Array(maxShips),
    engagedCount: new Uint16Array(maxShips), heroFlag: new Uint8Array(maxShips), heroPendingEvade: new Uint8Array(maxShips),
    heroPendingVtol: new Uint8Array(maxShips), heroPendingVtolDir: new Float32Array(maxShips * 3),

    pAlive: new Uint8Array(maxProj), pTeam: new Uint8Array(maxProj), pKind: new Uint8Array(maxProj), pOwner: new Int32Array(maxProj).fill(-1),
    pX: new Float32Array(maxProj), pY: new Float32Array(maxProj), pZ: new Float32Array(maxProj),
    pPrevX: new Float32Array(maxProj), pPrevY: new Float32Array(maxProj), pPrevZ: new Float32Array(maxProj),
    pVX: new Float32Array(maxProj), pVY: new Float32Array(maxProj), pVZ: new Float32Array(maxProj),
    pDmg: new Float32Array(maxProj), pSubPen: new Float32Array(maxProj), pRadius: new Float32Array(maxProj), pLife: new Float32Array(maxProj),

    mAlive: new Uint8Array(maxMissiles), mTeam: new Uint8Array(maxMissiles), mPhase: new Uint8Array(maxMissiles),
    mOwner: new Int32Array(maxMissiles).fill(-1), mTarget: new Int32Array(maxMissiles).fill(-1),
    mDecoy: new Int32Array(maxMissiles).fill(-1), mDecoyGen: new Uint32Array(maxMissiles),
    mX: new Float32Array(maxMissiles), mY: new Float32Array(maxMissiles), mZ: new Float32Array(maxMissiles),
    mVX: new Float32Array(maxMissiles), mVY: new Float32Array(maxMissiles), mVZ: new Float32Array(maxMissiles),
    mAccel: new Float32Array(maxMissiles), mFuel: new Float32Array(maxMissiles), mLife: new Float32Array(maxMissiles),
    mDmg: new Float32Array(maxMissiles), mBlastR: new Float32Array(maxMissiles), mNavGain: new Float32Array(maxMissiles),

    cAlive: new Uint8Array(maxChaff), cTeam: new Uint8Array(maxChaff), cGen: new Uint32Array(maxChaff),
    cX: new Float32Array(maxChaff), cY: new Float32Array(maxChaff), cZ: new Float32Array(maxChaff),
    cVX: new Float32Array(maxChaff), cVY: new Float32Array(maxChaff), cVZ: new Float32Array(maxChaff),
    cLife: new Float32Array(maxChaff), cStrength: new Float32Array(maxChaff),

    dAlive: new Uint8Array(maxDebris), dMat: new Uint8Array(maxDebris), dOrigin: new Int32Array(maxDebris).fill(-1),
    dX: new Float32Array(maxDebris), dY: new Float32Array(maxDebris), dZ: new Float32Array(maxDebris),
    dVX: new Float32Array(maxDebris), dVY: new Float32Array(maxDebris), dVZ: new Float32Array(maxDebris),
    dWX: new Float32Array(maxDebris), dWY: new Float32Array(maxDebris), dWZ: new Float32Array(maxDebris),
    dAngle: new Float32Array(maxDebris), dMass: new Float32Array(maxDebris), dRadius: new Float32Array(maxDebris),
    dLife: new Float32Array(maxDebris), dHeat: new Float32Array(maxDebris),

    shipGridHead: new Int32Array(HASH_SIZE), shipGridNext: new Int32Array(maxShips),
    bigShipIdx: new Int32Array(maxShips),
    debrisGridHead: new Int32Array(HASH_SIZE), debrisGridNext: new Int32Array(maxDebris),
    missileGridHead: new Int32Array(HASH_SIZE), missileGridNext: new Int32Array(maxMissiles),
    chaffGridHead: new Int32Array(HASH_SIZE), chaffGridNext: new Int32Array(maxChaff),
    activeMissileIdx: new Int32Array(maxMissiles),
    shipQueryStamp: new Int32Array(maxShips),
    debrisQueryStamp: new Int32Array(maxDebris),
    missileQueryStamp: new Int32Array(maxMissiles),
  };
}

export function createScaleBattle(opts = {}) {
  const rawSet = opts.settings || {};
  const cfg = { ...DEFAULTS, ...rawSet };
  const rawTier = opts.hardwareTier ?? rawSet.hardwareTier ?? DEFAULTS.hardwareTier;
  cfg.hardwareTier = typeof rawTier === 'string' && Object.hasOwn(HERO_TIERS, rawTier) ? rawTier : DEFAULTS.hardwareTier;
  const explicitHero = opts.maxHeroShips ?? rawSet.maxHeroShips;
  cfg.maxHeroShips = Number.isFinite(explicitHero)
    ? clamp(Math.floor(explicitHero), 0, 64)
    : HERO_TIERS[cfg.hardwareTier];
  cfg.gridCellSize = Math.max(20, Number.isFinite(cfg.gridCellSize) ? cfg.gridCellSize : DEFAULTS.gridCellSize);
  cfg.debrisCellSize = Math.max(20, Number.isFinite(cfg.debrisCellSize) ? cfg.debrisCellSize : DEFAULTS.debrisCellSize);
  cfg.maxShieldEvents = Math.max(0, Math.min(4096, Math.floor(Number.isFinite(cfg.maxShieldEvents) ? cfg.maxShieldEvents : DEFAULTS.maxShieldEvents)));
  cfg.maxSpillEvents = Math.max(0, Math.min(4096, Math.floor(Number.isFinite(cfg.maxSpillEvents) ? cfg.maxSpillEvents : DEFAULTS.maxSpillEvents)));
  const fsCfg = { ...FS_DEFAULTS, ...(opts.fsSettings || {}) };
  const maxShips = Math.max(16, Math.min(2048, Math.floor(opts.maxShips ?? cfg.maxShips)));
  const maxProj = Math.max(64, Math.min(32768, Math.floor(opts.maxProj ?? cfg.maxProj)));
  const maxMissiles = Math.max(64, Math.min(16384, Math.floor(opts.maxMissiles ?? cfg.maxMissiles)));
  const maxChaff = Math.max(32, Math.min(4096, Math.floor(opts.maxChaff ?? cfg.maxChaff)));
  const maxDebris = Math.max(64, Math.min(32768, Math.floor(opts.maxDebris ?? cfg.maxDebris)));
  const seed = Number.isFinite(opts.seed) ? (Math.floor(opts.seed) >>> 0) || 1 : 1;

  const bufs = makeBuffers(maxShips, maxProj, maxMissiles, maxChaff, maxDebris);
  return {
    v: 1,
    seed,
    rngState: seed,
    t: 0,
    steps: 0,
    cfg,
    fsCfg,
    maxShips, maxProj, maxMissiles, maxChaff, maxDebris,
    shipCount: 0,
    projCursor: 0, missileCursor: 0, chaffCursor: 0, debrisCursor: 0,
    activeShips: 0, activeProj: 0, activeMissiles: 0, activeChaff: 0, activeDebris: 0,
    activeMissileCount: 0,
    bigShipCount: 0,
    maxGridShipRadius: 0,
    maxShipRadius: 0,
    maxDebrisRadius: 24,
    queryTick: 0,
    heroIncomingHits: [],
    shieldEvents: [],
    spillEvents: [],
    teamAlive: [0, 0],
    flagshipIdx: [-1, -1],
    commanderSkill: [2.5, 2.5],
    lockedTarget: [-1, -1],
    manualHeading: [null, null],
    manualThrust: [0, 0],
    activeWindow: [null, null],
    windowSeq: [0, 0],
    lastWindowAngle: [null, null],
    lastSolutionEval: [null, null],
    nextFireBonus: [
      { hitBonus: 0, subsystemPrecisionBonus: 0, perfect: false, expiresAt: -1, targetIdx: -1 },
      { hitBonus: 0, subsystemPrecisionBonus: 0, perfect: false, expiresAt: -1, targetIdx: -1 },
    ],
    divisions: [],
    shipIds: [],
    stats: makeStats(),
    ...bufs,
  };
}

export function addShip(sim, spec = {}) {
  const i = sim.shipCount;
  if (i >= sim.maxShips) throw new Error('scale-battle: ship pool exhausted.');
  const clsName = SHIP_CLASSES[spec.cls] ? spec.cls : 'fighter';
  const base = SHIP_CLASSES[clsName];
  const team = spec.team === 1 ? 1 : 0;
  const p = isFiniteV3(spec.p) ? spec.p : [0, 0, 0];
  const v = isFiniteV3(spec.v) ? spec.v : [0, 0, 0];
  const h = isFiniteV3(spec.h) ? spec.h : (team === 0 ? [1, 0, 0] : [-1, 0, 0]);
  const hl = Math.hypot(h[0], h[1], h[2]) || 1;
  const u = isFiniteV3(spec.u) ? spec.u : [0, 1, 0];
  const ul = Math.hypot(u[0], u[1], u[2]) || 1;

  const crewKindStr = spec.isDrone ? 'drone'
    : (spec.crewKind && CREW_ID[spec.crewKind] != null ? spec.crewKind : 'human');
  const ckId = CREW_ID[crewKindStr];
  const tonnes = Number.isFinite(spec.tonnes) && spec.tonnes > 0 ? spec.tonnes : base.tonnes;
  const radius = clamp(Number.isFinite(spec.radius) && spec.radius > 0 ? spec.radius : base.radius, 1, 5000);

  sim.shipCount = i + 1;
  sim.shipIds[i] = spec.id ? String(spec.id) : `s${team}_${i}`;
  sim.alive[i] = 1;
  sim.team[i] = team;
  sim.clsId[i] = base.id;
  sim.isFlagship[i] = spec.isFlagship || clsName === 'flagship' ? 1 : 0;
  sim.division[i] = Number.isFinite(spec.division) ? Math.floor(spec.division) : -1;
  sim.role[i] = spec.role && ROLE_ID[spec.role] != null ? ROLE_ID[spec.role] : base.defaultRole;
  sim.crewKind[i] = ckId;
  sim.crewCount[i] = Number.isFinite(spec.crewCount)
    ? Math.max(0, Math.floor(spec.crewCount))
    : (ckId === CREW_ID.drone ? 0 : ckId === CREW_ID.digital ? 1 : base.crew);
  sim.tonnes[i] = tonnes;
  sim.initTonnes[i] = tonnes;
  sim.radius[i] = radius;
  if (sim.radius[i] > sim.maxShipRadius) sim.maxShipRadius = sim.radius[i];
  sim.sensorRating[i] = Number.isFinite(spec.sensorRating) && spec.sensorRating > 0 ? spec.sensorRating : base.sensorRating;

  sim.px[i] = p[0]; sim.py[i] = p[1]; sim.pz[i] = p[2];
  sim.vx[i] = v[0]; sim.vy[i] = v[1]; sim.vz[i] = v[2];
  sim.ax[i] = 0; sim.ay[i] = 0; sim.az[i] = 0;
  sim.hx[i] = h[0] / hl; sim.hy[i] = h[1] / hl; sim.hz[i] = h[2] / hl;
  sim.ux[i] = u[0] / ul; sim.uy[i] = u[1] / ul; sim.uz[i] = u[2] / ul;
  orthonormalizeBasis(sim, i);
  sim.maxAccel[i] = Number.isFinite(spec.maxAccel) && spec.maxAccel > 0 ? spec.maxAccel : base.maxAccel;
  sim.maxTurn[i] = Number.isFinite(spec.maxTurn) && spec.maxTurn > 0 ? spec.maxTurn : base.maxTurn;
  sim.maxSpeed[i] = Number.isFinite(spec.maxSpeed) && spec.maxSpeed > 0 ? spec.maxSpeed : base.maxSpeed;

  const hullMul = Number.isFinite(spec.hullMul) && spec.hullMul > 0 ? spec.hullMul : 1;
  sim.maxHull[i] = (Number.isFinite(spec.maxHull) && spec.maxHull > 0 ? spec.maxHull : base.hull) * hullMul;
  sim.hull[i] = clamp(Number.isFinite(spec.hull) ? spec.hull : sim.maxHull[i], 0, sim.maxHull[i]);
  sim.armor[i] = Number.isFinite(spec.armor) && spec.armor >= 0 ? spec.armor : base.armor;
  sim.maxHeat[i] = Number.isFinite(spec.maxHeat) && spec.maxHeat > 0 ? spec.maxHeat : base.maxHeat;
  sim.heat[i] = 0;
  sim.coolRate[i] = Number.isFinite(spec.coolRate) && spec.coolRate > 0 ? spec.coolRate : base.coolRate;
  sim.bridgeHealth[i] = clamp(spec.bridgeHealth ?? 1, 0, 1);
  sim.commsHealth[i] = clamp(spec.commsHealth ?? 1, 0, 1);

  const sf = Number.isFinite(spec.shieldFace) && spec.shieldFace >= 0 ? spec.shieldFace : base.shieldFace;
  const sBase = i * 6;
  for (let f = 0; f < 6; f++) {
    sim.shieldMax[sBase + f] = sf;
    sim.shield[sBase + f] = sf;
    sim.shieldDelay[sBase + f] = 0;
  }
  sim.shieldRegen[i] = spec.shieldRegen ?? base.shieldRegen;
  sim.shieldDelaySec[i] = spec.shieldDelay ?? base.shieldDelay;

  sim.gunRate[i] = spec.gunRate ?? base.gunRate;
  sim.gunRange[i] = spec.gunRange ?? base.gunRange;
  sim.gunSpeed[i] = spec.gunSpeed ?? base.gunSpeed;
  sim.gunDmg[i] = spec.gunDmg ?? base.gunDmg;
  sim.gunCooldown[i] = nextRand(sim) * Math.max(0.1, sim.gunRate[i]);

  sim.beamRate[i] = spec.beamRate ?? base.beamRate;
  sim.beamRange[i] = spec.beamRange ?? base.beamRange;
  sim.beamDmg[i] = spec.beamDmg ?? base.beamDmg;
  sim.beamCooldown[i] = sim.beamRate[i] > 0 ? nextRand(sim) * sim.beamRate[i] : 0;

  sim.pdRate[i] = spec.pdRate ?? base.pdRate;
  sim.pdRange[i] = spec.pdRange ?? base.pdRange;
  sim.pdCooldown[i] = 0;

  sim.missileRate[i] = spec.missileRate ?? base.missileRate;
  sim.missileRange[i] = spec.missileRange ?? base.missileRange;
  sim.missileCooldown[i] = sim.missileRate[i] > 0 ? nextRand(sim) * Math.min(3.0, sim.missileRate[i]) : 0;
  sim.chaffCooldown[i] = 0;
  sim.ammo[i] = spec.ammo ?? base.ammo;
  sim.missiles[i] = spec.missiles ?? base.missiles;
  sim.chaff[i] = spec.chaff ?? base.chaff;

  sim.targetIdx[i] = -1;
  sim.screenTargetIdx[i] = Number.isFinite(spec.screenTargetIdx) ? Math.floor(spec.screenTargetIdx) : -1;
  sim.captainSkill[i] = clamp(Number.isFinite(spec.captainSkill) ? spec.captainSkill : 1.5, 0, 5);
  sim.predictability[i] = 0.72;
  sim.graceTimer[i] = 0;
  sim.evadeGrace[i] = 0;
  sim.evadeCooldown[i] = 0;
  sim.cradleLintedTimer[i] = 0;
  sim.driveHeat[i] = 0;
  sim.structuralStrain[i] = 0;
  sim.crewGLoad[i] = 0;
  sim.stationEfficiency[i] = 1;
  sim.evadeUses[i] = 0;
  sim.needsRepair[i] = 0;
  sim.needsMedical[i] = 0;
  sim.crewIncapacitated[i] = 0;
  sim.driveOk[i] = 1;
  sim.hasVtol[i] = spec.hasVtol != null ? (spec.hasVtol ? 1 : 0) : (base.hasVtol ? 1 : 0);
  sim.vtolCooldown[i] = 0;
  sim.vtolTimer[i] = 0;
  sim.vtolGimbal[i] = 0;
  sim.vtolDirX[i] = 0; sim.vtolDirY[i] = 0; sim.vtolDirZ[i] = 0;
  sim.orderKind[i] = sim.role[i] === ROLE_ID.screen ? ORDER_ID.screen
    : sim.role[i] === ROLE_ID.swarm ? ORDER_ID.swarm
      : sim.role[i] === ROLE_ID.flank ? ORDER_ID.flank
        : ORDER_ID.engage;
  sim.orderTargetIdx[i] = -1;
  sim.pendingOrderTimer[i] = 0;
  sim.pendingOrderTargetIdx[i] = -1;
  sim.focusBonus[i] = 0;
  sim.maxThreatTrack[i] = 0;
  sim.maxThreatBy[i] = -1;
  sim.staleThreatTrack[i] = 0;
  sim.staleThreatBy[i] = -1;
  sim.screenCount[i] = 0;
  sim.maxScreenFaced[i] = 0;
  sim.engagedCount[i] = 0;
  sim.heroFlag[i] = 0;

  if (sim.isFlagship[i] && sim.flagshipIdx[team] < 0) sim.flagshipIdx[team] = i;
  sim.activeShips++;
  sim.teamAlive[team]++;
  return i;
}

export function addDivision(sim, spec = {}) {
  const id = sim.divisions.length;
  const team = spec.team === 1 ? 1 : 0;
  const div = {
    id, team,
    name: spec.name || `Div-${team}-${id}`,
    role: spec.role && ROLE_ID[spec.role] != null ? spec.role : 'line',
    skill: clamp(Number.isFinite(spec.skill) ? spec.skill : 2.0, 0, 5),
    loyalty: clamp(Number.isFinite(spec.loyalty) ? spec.loyalty : 0.85, 0, 1),
    initiative: clamp(Number.isFinite(spec.initiative) ? spec.initiative : 0.65, 0, 1),
    shipIndices: Array.isArray(spec.shipIndices) ? spec.shipIndices.slice() : [],
    order: spec.order && ORDER_ID[spec.order] != null ? spec.order : 'engage',
    targetIdx: Number.isFinite(spec.targetIdx) ? Math.floor(spec.targetIdx) : -1,
    focusTargetIdx: -1,
    point: isFiniteV3(spec.point) ? [spec.point[0], spec.point[1], spec.point[2]] : [0, 0, 0],
    commsLink: 1,
    pendingOrder: null,
    pendingTimer: 0,
  };
  for (const si of div.shipIndices) {
    if (si >= 0 && si < sim.shipCount) {
      sim.division[si] = id;
      sim.orderKind[si] = ORDER_ID[div.order];
    }
  }
  sim.divisions.push(div);
  return id;
}

export function populateFleet(sim, team, counts = {}, opts = {}) {
  const sideSign = team === 0 ? -1 : 1;
  const hasSovereign = Math.floor(counts.sovereign || 0) > 0;
  const baseX = opts.baseX ?? sideSign * (hasSovereign ? 4600 : 3200);
  const baseY = opts.baseY ?? 0;
  const baseZ = opts.baseZ ?? 0;
  const spreadZ = opts.spreadZ ?? (hasSovereign ? 5600 : 3800);
  const spreadY = opts.spreadY ?? (hasSovereign ? 1800 : 1200);
  const skill = Number.isFinite(opts.commanderSkill) ? opts.commanderSkill : 2.5;
  const subSkill = Number.isFinite(opts.subSkill) ? opts.subSkill : skill;
  const subLoyalty = Number.isFinite(opts.loyalty) ? opts.loyalty : 0.85;
  const subInit = Number.isFinite(opts.initiative) ? opts.initiative : 0.65;
  const crewKind = opts.crewKind || 'human';
  sim.commanderSkill[team] = clamp(skill, 0, 5);

  const created = { sovereign: [], flagship: [], capital: [], cruiser: [], destroyer: [], corvette: [], fighter: [] };
  const classOrder = ['sovereign', 'flagship', 'capital', 'cruiser', 'destroyer', 'corvette', 'fighter'];
  for (const clsName of classOrder) {
    const n = Math.max(0, Math.floor(counts[clsName] || 0));
    const offsetX = clsName === 'sovereign' ? sideSign * 1650
      : clsName === 'flagship' ? sideSign * 980
        : clsName === 'capital' ? sideSign * 640
          : clsName === 'cruiser' ? sideSign * 220
            : clsName === 'destroyer' ? sideSign * -120
              : clsName === 'corvette' ? sideSign * -340
                : sideSign * -560;
    const minSpacingZ = SHIP_CLASSES[clsName].radius * 2.4;
    const clsSpreadZ = Math.max(spreadZ, n > 1 ? minSpacingZ * (n - 1) : 0);
    for (let k = 0; k < n; k++) {
      const frac = n > 1 ? (k / (n - 1)) - 0.5 : 0;
      const layer = ((k % 5) - 2) * (spreadY / 4.5);
      const role = clsName === 'fighter' ? 'swarm'
        : clsName === 'corvette' ? 'screen'
          : clsName === 'destroyer' ? 'flank'
            : (clsName === 'flagship' || clsName === 'sovereign') ? 'flagship' : 'line';
      const wantFlag = (clsName === 'flagship' && created.flagship.length === 0 && created.sovereign.length === 0)
        || (clsName === 'sovereign' && created.sovereign.length === 0 && !counts.flagship);
      const idx = addShip(sim, {
        team, cls: clsName, role, crewKind,
        isFlagship: wantFlag,
        captainSkill: clamp(subSkill + (nextRand(sim) - 0.5) * 1.2, 0, 5),
        p: [baseX + offsetX + (nextRand(sim) - 0.5) * 260, baseY + layer + (nextRand(sim) - 0.5) * 140, baseZ + frac * clsSpreadZ + (nextRand(sim) - 0.5) * 180],
        v: [team === 0 ? 45 : -45, 0, 0],
        h: [team === 0 ? 1 : -1, 0, 0],
      });
      created[clsName].push(idx);
    }
  }

  const heavies = [...created.sovereign, ...created.flagship, ...created.capital, ...created.cruiser];
  if (heavies.length > 0) {
    created.corvette.forEach((si, k) => { sim.screenTargetIdx[si] = heavies[k % heavies.length]; });
    const screenFighters = Math.min(created.fighter.length, Math.floor(opts.screenFighterShare ? created.fighter.length * opts.screenFighterShare : 0));
    for (let k = 0; k < screenFighters; k++) {
      const si = created.fighter[k];
      sim.role[si] = ROLE_ID.screen;
      sim.orderKind[si] = ORDER_ID.screen;
      sim.screenTargetIdx[si] = heavies[k % heavies.length];
    }
  }

  const divSpecs = [
    { name: `T${team}-Line`, role: 'line', order: 'engage', list: [...created.sovereign, ...created.flagship, ...created.capital, ...created.cruiser] },
    { name: `T${team}-Screen`, role: 'screen', order: 'screen', list: created.corvette },
    { name: `T${team}-Flank`, role: 'flank', order: 'flank', list: created.destroyer },
    { name: `T${team}-Swarm`, role: 'swarm', order: 'swarm', list: created.fighter },
  ];
  for (const ds of divSpecs) {
    if (ds.list.length === 0) continue;
    addDivision(sim, { team, name: ds.name, role: ds.role, order: ds.order, skill: subSkill, loyalty: subLoyalty, initiative: subInit, shipIndices: ds.list });
  }
  return created;
}

function orderLatencyFor(sim, team, div) {
  const flagIdx = sim.flagshipIdx[team];
  const bridge = flagIdx >= 0 && sim.alive[flagIdx] ? sim.bridgeHealth[flagIdx] : 0;
  const comms = flagIdx >= 0 && sim.alive[flagIdx] ? sim.commsHealth[flagIdx] : 0;
  const link = Math.min(bridge, comms);
  if (flagIdx < 0 || !sim.alive[flagIdx] || link < sim.cfg.commsBreakThreshold) {
    return { dropped: true, delay: Infinity, link };
  }
  const cmdSkill = sim.commanderSkill[team];
  const skillFactor = 1 / (0.65 + 0.18 * cmdSkill + 0.14 * div.skill);
  const damagePenalty = 1 + (1 - link) * 3.8;
  const loyaltyPenalty = 1 + (1 - div.loyalty) * 1.4;
  return {
    dropped: false,
    delay: clamp(sim.cfg.baseOrderLatency * skillFactor * damagePenalty * loyaltyPenalty, 0.25, sim.cfg.maxOrderLatency),
    link,
  };
}

export function issueFlagshipOrder(sim, team, order = {}) {
  if (!order || typeof order !== 'object') return { ok: false, reason: 'Invalid order.' };
  const t = team === 1 ? 1 : 0;
  const kind = order.type || order.order || 'engage';

  if (kind === 'maneuver') {
    if (order.heading === null) {
      sim.manualHeading[t] = null;
      sim.manualThrust[t] = 0;
      sim.stats.ordersIssued++;
      return { ok: true, kind: 'maneuver', released: true };
    }
    if (order.heading !== undefined) {
      if (!isFiniteV3(order.heading)) {
        return { ok: false, reason: 'Invalid maneuver heading.' };
      }
      const l = Math.hypot(order.heading[0], order.heading[1], order.heading[2]);
      if (!Number.isFinite(l) || l <= EPS) {
        return { ok: false, reason: 'Maneuver heading must be non-zero.' };
      }
      sim.manualHeading[t] = [order.heading[0] / l, order.heading[1] / l, order.heading[2] / l];
    } else if (!sim.manualHeading[t]) {
      return { ok: false, reason: 'Maneuver heading required when no manual heading is set.' };
    }
    sim.manualThrust[t] = clamp(Number.isFinite(order.thrust) ? order.thrust : 1, 0, 1);
    sim.stats.ordersIssued++;
    return { ok: true, kind: 'maneuver' };
  }
  if (kind === 'lock') {
    const tgt = Number.isFinite(order.targetIdx) ? Math.floor(order.targetIdx) : -1;
    if (tgt < 0 || tgt >= sim.shipCount || !sim.alive[tgt] || sim.team[tgt] === t) {
      return { ok: false, reason: 'Invalid target lock.' };
    }
    sim.lockedTarget[t] = tgt;
    const fIdx = sim.flagshipIdx[t];
    if (fIdx >= 0 && sim.alive[fIdx]) sim.targetIdx[fIdx] = tgt;
    sim.stats.ordersIssued++;
    return { ok: true, kind: 'lock', targetIdx: tgt };
  }
  if (kind === 'evasive') {
    const fIdx = sim.flagshipIdx[t];
    if (fIdx < 0 || !sim.alive[fIdx]) return { ok: false, reason: 'No active flagship.' };
    const ev = triggerShipEmergencyEvade(sim, fIdx);
    if (ev.ok) sim.stats.ordersIssued++;
    return ev;
  }
  if (kind === 'vtol') {
    const fIdx = sim.flagshipIdx[t];
    if (fIdx < 0 || !sim.alive[fIdx]) return { ok: false, reason: 'No active flagship.' };
    const vs = triggerShipVtolSnap(sim, fIdx, order.dir ?? 'port');
    if (vs.ok) sim.stats.ordersIssued++;
    return vs;
  }

  const oid = ORDER_ID[kind];
  if (oid == null) return { ok: false, reason: `Unknown order: ${kind}` };
  let targetIdx = -1;
  if (order.targetIdx !== undefined && order.targetIdx !== null && order.targetIdx !== -1) {
    if (!Number.isInteger(order.targetIdx) || order.targetIdx < 0 || order.targetIdx >= sim.shipCount || !sim.alive[order.targetIdx]) {
      return { ok: false, reason: 'Invalid order targetIdx.' };
    }
    if (kind === 'screen' && sim.team[order.targetIdx] !== t) {
      return { ok: false, reason: 'Screen target must be on the same team.' };
    }
    if ((kind === 'engage' || kind === 'flank' || kind === 'swarm') && sim.team[order.targetIdx] === t) {
      return { ok: false, reason: 'Attack target must be an enemy ship.' };
    }
    targetIdx = order.targetIdx;
  }
  const hasPoint = order.point !== undefined && order.point !== null;
  if (hasPoint && !isFiniteV3(order.point)) {
    return { ok: false, reason: 'Invalid order point.' };
  }
  const pt = hasPoint ? [order.point[0], order.point[1], order.point[2]] : [0, 0, 0];

  const targetDivs = sim.divisions.filter((d) => {
    if (d.team !== t) return false;
    if (order.divisionId != null) return d.id === order.divisionId;
    if (order.role != null) return d.role === order.role;
    return true;
  });
  let queued = 0, dropped = 0;
  for (const div of targetDivs) {
    const lat = orderLatencyFor(sim, t, div);
    div.commsLink = lat.link;
    if (lat.dropped) { dropped++; sim.stats.ordersDropped++; continue; }
    div.pendingOrder = {
      order: kind, oid,
      targetIdx,
      hasPoint,
      point: pt.slice(),
    };
    div.pendingTimer = lat.delay;
    queued++;
    for (const si of div.shipIndices) {
      if (!sim.alive[si]) continue;
      sim.pendingOrderKind[si] = oid;
      sim.pendingOrderTargetIdx[si] = targetIdx;
      sim.pendingOrderHasPoint[si] = hasPoint ? 1 : 0;
      sim.pendingOrderTimer[si] = lat.delay;
      const pb = si * 3;
      sim.pendingOrderPoint[pb] = pt[0];
      sim.pendingOrderPoint[pb + 1] = pt[1];
      sim.pendingOrderPoint[pb + 2] = pt[2];
    }
  }
  if (queued > 0 || dropped > 0) sim.stats.ordersIssued++;
  return { ok: queued > 0, queued, dropped, order: kind };
}

function shipStateSnapshot(sim, i) {
  return {
    id: sim.shipIds[i],
    side: sim.team[i],
    cls: sim.clsId[i],
    tonnes: sim.tonnes[i],
    radius: sim.radius[i],
    sensorRating: sim.sensorRating[i],
    crewKind: CREW_KINDS[sim.crewKind[i]] || 'human',
    crewCount: sim.crewCount[i],
    isDrone: sim.crewKind[i] === CREW_ID.drone,
    isFighter: sim.clsId[i] === 0,
    p: [sim.px[i], sim.py[i], sim.pz[i]],
    v: [sim.vx[i], sim.vy[i], sim.vz[i]],
    a: [sim.ax[i], sim.ay[i], sim.az[i]],
    n: [sim.hx[i], sim.hy[i], sim.hz[i]],
    up: [sim.ux[i], sim.uy[i], sim.uz[i]],
    captainSkill: sim.captainSkill[i],
    stationEfficiency: sim.stationEfficiency[i],
    cradleLintedTimer: sim.cradleLintedTimer[i],
    driveOk: !!sim.driveOk[i],
    crewIncapacitated: !!sim.crewIncapacitated[i],
    evasiveCooldown: sim.evadeCooldown[i],
    evasiveUses: sim.evadeUses[i],
    hasVtol: !!sim.hasVtol[i],
    vtolCooldown: sim.vtolCooldown[i],
    needsRepair: !!sim.needsRepair[i],
    needsMedical: !!sim.needsMedical[i],
    hull: sim.hull[i] / Math.max(1, sim.maxHull[i]),
    alive: !!sim.alive[i],
  };
}

export function openFlagshipSolution(sim, team = 0, weapons = null) {
  const t = team === 1 ? 1 : 0;
  const fIdx = sim.flagshipIdx[t];
  if (fIdx < 0 || !sim.alive[fIdx]) return { ok: false, reason: 'No active flagship.' };
  const tgtIdx = sim.lockedTarget[t] >= 0 && sim.alive[sim.lockedTarget[t]]
    ? sim.lockedTarget[t] : sim.targetIdx[fIdx];
  if (tgtIdx < 0 || !sim.alive[tgtIdx]) return { ok: false, reason: 'No target locked.' };
  const lock = sim.trackLock[fIdx * sim.maxShips + tgtIdx];
  const threatLock = sim.maxThreatTrack[fIdx];
  const wList = Array.isArray(weapons) && weapons.length
    ? weapons
    : [
      { id: 'main-rail', harm: sim.gunDmg[fIdx] || 180, speed: sim.gunSpeed[fIdx] || 3000 },
      { id: 'heavy-beam', harm: sim.beamDmg[fIdx] || 195, speed: 12000 },
    ];
  const fSnap = shipStateSnapshot(sim, fIdx);
  const tSnap = shipStateSnapshot(sim, tgtIdx);
  const miniState = {
    v: 1, seed: sim.seed, t: sim.t, evadeCount: sim.stats.evasiveCount, cfg: sim.fsCfg,
    ships: { [fSnap.id]: fSnap, [tSnap.id]: tSnap },
    order: [fSnap.id, tSnap.id],
    trackLock: { [fSnap.id]: { [tSnap.id]: lock }, [tSnap.id]: { [fSnap.id]: threatLock } },
    engaged: { [fSnap.id]: [tSnap.id], [tSnap.id]: [fSnap.id] },
  };
  const seq = (Number.isSafeInteger(sim.windowSeq[t]) && sim.windowSeq[t] >= 0 ? sim.windowSeq[t] : 0) + 1;
  const win = openFiringSolution(miniState, fSnap.id, tSnap.id, wList, {
    seed: sim.seed,
    windowSeq: seq,
    prevZone: sim.lastWindowAngle[t],
  });
  if (!win.ok) return win;
  sim.windowSeq[t] = seq;
  sim.lastWindowAngle[t] = win.zone;
  win.openedAt = sim.t;
  win.targetIdx = tgtIdx;
  win.consumed = false;
  sim.activeWindow[t] = win;
  return { ok: true, window: win };
}

export function clickFlagshipSolution(sim, team = 0, clickT = null) {
  const t = team === 1 ? 1 : 0;
  const win = sim.activeWindow[t];
  if (!win || win.consumed) return { ok: false, reason: 'No active Firing Solution window.' };
  const relT = clickT == null ? Math.max(0, sim.t - (win.openedAt ?? sim.t)) : clickT;
  const evalRes = evaluateSolution(win, relT);
  win.consumed = true;
  sim.activeWindow[t] = null;
  sim.lastSolutionEval[t] = evalRes;
  if (evalRes.ok && !evalRes.outOfBounds) {
    sim.nextFireBonus[t] = {
      hitBonus: evalRes.hitBonus,
      subsystemPrecisionBonus: evalRes.subsystemPrecisionBonus,
      perfect: evalRes.perfect,
      expiresAt: sim.t + 4.5,
      targetIdx: Number.isInteger(win.targetIdx) ? win.targetIdx : -1,
    };
    const fIdx = sim.flagshipIdx[t];
    if (fIdx >= 0 && sim.alive[fIdx]) {
      sim.gunCooldown[fIdx] = Math.min(sim.gunCooldown[fIdx], 0.05);
      sim.beamCooldown[fIdx] = Math.min(sim.beamCooldown[fIdx], 0.05);
    }
  }
  return evalRes;
}

// Deterministic Cradle / Emergency Evasive maneuver (zero RNG fatality, zero seat cushions).
export function triggerShipEmergencyEvade(sim, i) {
  if (i < 0 || i >= sim.shipCount || !sim.alive[i]) return { ok: false, reason: 'Ship destroyed.' };
  const ck = sim.crewKind[i];
  const isUncrewedHighG = ck === CREW_ID.drone || ck === CREW_ID.digital;
  if (sim.crewIncapacitated[i]) return { ok: false, reason: 'Crew incapacitated.' };
  if (!isUncrewedHighG && sim.crewCount[i] <= 0) return { ok: false, reason: 'No crew aboard.' };
  if (!sim.driveOk[i]) return { ok: false, reason: 'Drive offline.' };
  if (sim.evadeCooldown[i] > 0) return { ok: false, reason: 'Drive cooling.' };
  const threatLock = sim.maxThreatTrack[i];
  if (threatLock < sim.fsCfg.evasiveThreshold) return { ok: false, reason: 'Incoming read below threshold.' };
  if (sim.heroFlag[i] === 1) {
    sim.heroPendingEvade[i] = 1;
    return { ok: true, queued: true, hero: true };
  }

  const cfg = sim.fsCfg;
  const threatIdx = sim.maxThreatBy[i];
  const spd = Math.hypot(sim.vx[i], sim.vy[i], sim.vz[i]);
  const vdx = spd > 1.0 ? sim.vx[i] / spd : sim.hx[i];
  const vdy = spd > 1.0 ? sim.vy[i] / spd : sim.hy[i];
  const vdz = spd > 1.0 ? sim.vz[i] / spd : sim.hz[i];
  let lx = sim.hx[i], ly = sim.hy[i], lz = sim.hz[i];
  if (threatIdx >= 0 && sim.alive[threatIdx]) {
    const dx = sim.px[i] - sim.px[threatIdx], dy = sim.py[i] - sim.py[threatIdx], dz = sim.pz[i] - sim.pz[threatIdx];
    const dl = Math.hypot(dx, dy, dz) || 1;
    lx = dx / dl; ly = dy / dl; lz = dz / dl;
  }
  let e1x = vdy * lz - vdz * ly, e1y = vdz * lx - vdx * lz, e1z = vdx * ly - vdy * lx;
  let e1l = Math.hypot(e1x, e1y, e1z);
  if (e1l < 0.05) {
    e1x = vdy * sim.uz[i] - vdz * sim.uy[i];
    e1y = vdz * sim.ux[i] - vdx * sim.uz[i];
    e1z = vdx * sim.uy[i] - vdy * sim.ux[i];
    e1l = Math.hypot(e1x, e1y, e1z);
  }
  if (e1l < 0.05) { e1x = vdy; e1y = -vdx; e1z = 0; e1l = Math.hypot(e1x, e1y, e1z) || 1; }
  e1x /= e1l; e1y /= e1l; e1z /= e1l;
  const e2x = vdy * e1z - vdz * e1y, e2y = vdz * e1x - vdx * e1z, e2z = vdx * e1y - vdy * e1x;
  const ang = nextRand(sim) * Math.PI * 2;
  const ex = e1x * Math.cos(ang) + e2x * Math.sin(ang);
  const ey = e1y * Math.cos(ang) + e2y * Math.sin(ang);
  const ez = e1z * Math.cos(ang) + e2z * Math.sin(ang);

  const isFighter = sim.clsId[i] === 0;
  const burnAccel = Math.max(sim.maxAccel[i] * (isUncrewedHighG ? 2.1 : 1.45), cfg.evasiveBaseAccel * (isUncrewedHighG ? 1.45 : 1.0));
  const deltaV = burnAccel * cfg.evasiveDurationSec * 0.5;
  // Single clean kinematic impulse (no lingering acceleration, no position teleport).
  sim.vx[i] += ex * deltaV; sim.vy[i] += ey * deltaV; sim.vz[i] += ez * deltaV;
  sim.ax[i] = 0; sim.ay[i] = 0; sim.az[i] = 0;

  sim.evadeGrace[i] = cfg.evasiveGraceSec * (isFighter ? 1.15 : 1.0);
  sim.evadeCooldown[i] = cfg.evasiveCooldownSec * (isFighter ? 0.85 : 1.0);
  sim.predictability[i] = 0.08;
  if (!isUncrewedHighG) sim.cradleLintedTimer[i] = cfg.evasiveDurationSec;

  const myTeam = sim.team[i];
  const stride = sim.maxShips;
  const slash = 1 - cfg.evasiveLockSlash;
  for (let o = 0; o < sim.shipCount; o++) {
    if (sim.team[o] === myTeam || !sim.alive[o]) continue;
    sim.trackLock[o * stride + i] *= slash;
  }
  sim.maxThreatTrack[i] *= slash;
  sim.staleThreatTrack[i] *= slash;

  sim.evadeUses[i]++;
  sim.stats.evasiveCount++;
  const overUses = Math.max(0, sim.evadeUses[i] - cfg.evasiveSafeUses);
  sim.driveHeat[i] = clamp(sim.driveHeat[i] + cfg.evasiveHeatPerUse * (1 + overUses * 0.35), 0, 2);
  sim.heat[i] = Math.min(sim.maxHeat[i] * 1.4, sim.heat[i] + sim.maxHeat[i] * cfg.evasiveHeatPerUse * 0.5);
  sim.structuralStrain[i] = clamp(sim.structuralStrain[i] + cfg.evasiveStrainPerUse * (1 + overUses * cfg.evasiveRepeatStrainMul), 0, 3);
  sim.needsRepair[i] = 1;

  let driveFailed = false, incapacitated = false;
  if (overUses > 0) {
    sim.hull[i] = Math.max(0, sim.hull[i] - sim.maxHull[i] * cfg.evasiveRepeatHullDmg * overUses);
    if (sim.hull[i] <= 0) killShip(sim, i, -1);
  }
  if (sim.structuralStrain[i] >= cfg.driveFailStrain) {
    sim.driveOk[i] = 0;
    driveFailed = true;
  }
  if (!isUncrewedHighG) {
    const tolMul = ck === CREW_ID.bio ? cfg.evasiveBioGLimitMul : (isFighter ? cfg.evasiveFighterGLimitMul : 1.0);
    sim.crewGLoad[i] = clamp(sim.crewGLoad[i] + (cfg.evasiveGLoadPerUse * (1 + overUses * cfg.evasiveRepeatGLoadMul)) / tolMul, 0, 3);
    sim.needsMedical[i] = 1;
    if (sim.crewGLoad[i] > cfg.gEfficiencyLossStart) {
      sim.stationEfficiency[i] = clamp(1 - (sim.crewGLoad[i] - cfg.gEfficiencyLossStart) * cfg.gEfficiencyLossSlope, 0.25, 1);
    }
    if (sim.crewGLoad[i] >= cfg.gIncapThreshold) {
      sim.crewIncapacitated[i] = 1;
      incapacitated = true;
    }
  }
  return {
    ok: true, impulseAccel: burnAccel, deltaV, evadeUses: sim.evadeUses[i],
    cradleLinted: !isUncrewedHighG, crewGLoad: sim.crewGLoad[i],
    structuralStrain: sim.structuralStrain[i], driveFailed, incapacitated,
  };
}

// Pure-code VTOL variable-thruster lateral vector snap (small/medium retrofits).
// Keeps bow heading hx/hy/hz locked on target while snapping laterally and bleeding enemy Track Lock 1.6x faster.
export function triggerShipVtolSnap(sim, i, dir = 'port') {
  if (!Number.isInteger(i) || i < 0 || i >= sim.shipCount || !sim.alive[i]) {
    return { ok: false, reason: 'Ship destroyed.' };
  }
  if (!sim.hasVtol[i]) return { ok: false, reason: 'Ship is not fitted with VTOL variable thrusters.' };
  const ck = sim.crewKind[i];
  const isUncrewedHighG = ck === CREW_ID.drone || ck === CREW_ID.digital;
  if (sim.crewIncapacitated[i]) return { ok: false, reason: 'Crew incapacitated.' };
  if (!isUncrewedHighG && sim.crewCount[i] <= 0) return { ok: false, reason: 'No crew aboard.' };
  if (!sim.driveOk[i]) return { ok: false, reason: 'Drive offline.' };
  if (sim.driveHeat[i] >= 1.8) return { ok: false, reason: 'Drive overheated.' };
  if (sim.cradleLintedTimer[i] > 0) return { ok: false, reason: 'Crew strapped in cradles during emergency burn.' };
  if (sim.vtolCooldown[i] > 0) return { ok: false, reason: 'VTOL vector pods are resetting.' };

  const cfg = sim.fsCfg;
  const hx = sim.hx[i], hy = sim.hy[i], hz = sim.hz[i];
  const ux = sim.ux[i], uy = sim.uy[i], uz = sim.uz[i];
  // Port = up x bow
  let px = uy * hz - uz * hy, py = uz * hx - ux * hz, pz = ux * hy - uy * hx;
  let pl = Math.hypot(px, py, pz);
  if (pl < 1e-4) { px = 0; py = 0; pz = 1; pl = 1; }
  px /= pl; py /= pl; pz /= pl;

  let sx, sy, sz;
  let pendingCode = 1;
  if (dir === 'port') {
    sx = px; sy = py; sz = pz;
    pendingCode = 1;
  } else if (dir === 'starboard' || dir === 'stbd') {
    sx = -px + 0; sy = -py + 0; sz = -pz + 0;
    pendingCode = 2;
  } else if (dir === 'brake' || dir === 'reverse') {
    sx = -hx + 0; sy = -hy + 0; sz = -hz + 0;
    pendingCode = 3;
  } else if (isFiniteV3(dir)) {
    const along = dir[0] * hx + dir[1] * hy + dir[2] * hz;
    const lx = dir[0] - hx * along, ly = dir[1] - hy * along, lz = dir[2] - hz * along;
    const ll = Math.hypot(lx, ly, lz);
    if (ll > 1e-4) { sx = lx / ll; sy = ly / ll; sz = lz / ll; }
    else { sx = px; sy = py; sz = pz; }
    pendingCode = 4;
  } else {
    return { ok: false, reason: 'Invalid VTOL snap direction.' };
  }

  sx += 0; sy += 0; sz += 0;
  if (sim.heroFlag[i] === 1) {
    sim.heroPendingVtol[i] = pendingCode;
    const vb = i * 3;
    sim.heroPendingVtolDir[vb] = sx;
    sim.heroPendingVtolDir[vb + 1] = sy;
    sim.heroPendingVtolDir[vb + 2] = sz;
    return { ok: true, queued: true, hero: true, bowLocked: true, snapDir: [sx, sy, sz] };
  }

  const lateralAccel = sim.maxAccel[i] * cfg.vtolLateralRatio;
  const deltaV = lateralAccel * cfg.vtolSnapDurationSec;
  // Lateral velocity impulse ONLY — bow heading hx/hy/hz stays locked on target!
  sim.vx[i] += sx * deltaV;
  sim.vy[i] += sy * deltaV;
  sim.vz[i] += sz * deltaV;
  sim.vtolCooldown[i] = cfg.vtolSnapCooldownSec;
  sim.vtolTimer[i] = cfg.vtolSnapDurationSec;
  sim.vtolGimbal[i] = 1.0;
  sim.vtolDirX[i] = sx; sim.vtolDirY[i] = sy; sim.vtolDirZ[i] = sz;
  sim.graceTimer[i] = Math.max(sim.graceTimer[i], cfg.vtolSnapHoldSec);
  sim.predictability[i] = Math.min(sim.predictability[i], 0.22);

  // Bleed hostile Track Lock 1.6x faster than standard jink.
  const bleedFrac = clamp(cfg.maneuverBleedFrac * cfg.vtolSnapBleedMul, 0, 0.9);
  const keepFrac = 1 - bleedFrac;
  const myTeam = sim.team[i];
  const stride = sim.maxShips;
  for (let o = 0; o < sim.shipCount; o++) {
    if (sim.team[o] === myTeam || !sim.alive[o]) continue;
    sim.trackLock[o * stride + i] *= keepFrac;
  }
  sim.maxThreatTrack[i] *= keepFrac;
  sim.staleThreatTrack[i] *= keepFrac;

  // Real engineering trade-offs: +0.14 drive heat pulse (14% maxHeat), exposed gimbal strain, and lateral Cradle G-load.
  sim.driveHeat[i] = clamp(sim.driveHeat[i] + cfg.vtolSnapHeatAdd, 0, 2);
  sim.heat[i] = Math.min(sim.maxHeat[i] * 1.4, sim.heat[i] + sim.maxHeat[i] * 0.14);
  sim.structuralStrain[i] = clamp(sim.structuralStrain[i] + cfg.vtolSnapGimbalStrain, 0, 3);
  sim.stats.vtolSnaps++;

  let driveFailed = false;
  let incapacitated = false;
  if (sim.structuralStrain[i] >= cfg.driveFailStrain) {
    sim.driveOk[i] = 0;
    sim.needsRepair[i] = 1;
    driveFailed = true;
  } else if (sim.structuralStrain[i] + cfg.evasiveStrainPerUse >= cfg.driveFailStrain) {
    sim.needsRepair[i] = 1;
  }

  if (!isUncrewedHighG) {
    const isFighter = sim.clsId[i] === 0;
    const tolMul = ck === CREW_ID.bio ? cfg.evasiveBioGLimitMul : (isFighter ? cfg.evasiveFighterGLimitMul : 1.0);
    sim.crewGLoad[i] = clamp(sim.crewGLoad[i] + cfg.vtolSnapGLoadAdd / tolMul, 0, 3);
    if (sim.crewGLoad[i] > cfg.gEfficiencyLossStart) {
      sim.stationEfficiency[i] = Math.min(
        sim.stationEfficiency[i],
        clamp(1 - (sim.crewGLoad[i] - cfg.gEfficiencyLossStart) * cfg.gEfficiencyLossSlope, 0.25, 1),
      );
    }
    if (sim.crewGLoad[i] >= cfg.gIncapThreshold) {
      sim.crewIncapacitated[i] = 1;
      sim.needsMedical[i] = 1;
      incapacitated = true;
    }
  }

  return {
    ok: true,
    bowLocked: true,
    snapDir: [sx, sy, sz],
    bowHeading: [hx, hy, hz],
    lateralAccel,
    deltaV,
    bleedFrac,
    driveHeat: sim.driveHeat[i],
    structuralStrain: sim.structuralStrain[i],
    crewGLoad: sim.crewGLoad[i],
    driveFailed,
    incapacitated,
  };
}

function spawnProjectile(sim, owner, team, kind, x, y, z, vx, vy, vz, dmg, subPen, radius, life) {
  const idx = sim.projCursor;
  sim.projCursor = (idx + 1) % sim.maxProj;
  if (!sim.pAlive[idx]) sim.activeProj++;
  sim.pAlive[idx] = 1; sim.pTeam[idx] = team; sim.pKind[idx] = kind; sim.pOwner[idx] = owner;
  sim.pX[idx] = x; sim.pY[idx] = y; sim.pZ[idx] = z;
  sim.pPrevX[idx] = x; sim.pPrevY[idx] = y; sim.pPrevZ[idx] = z;
  sim.pVX[idx] = vx; sim.pVY[idx] = vy; sim.pVZ[idx] = vz;
  sim.pDmg[idx] = dmg; sim.pSubPen[idx] = subPen; sim.pRadius[idx] = radius; sim.pLife[idx] = life;
  if (kind === 0) sim.stats.shotsFired++;
  else if (kind === 1) sim.stats.beamsFired++;
  else sim.stats.flakFired++;
}

function spawnMissile(sim, owner, team, targetIdx, x, y, z, vx, vy, vz, dmg) {
  const idx = sim.missileCursor;
  sim.missileCursor = (idx + 1) % sim.maxMissiles;
  if (!sim.mAlive[idx]) sim.activeMissiles++;
  sim.mAlive[idx] = 1; sim.mTeam[idx] = team; sim.mPhase[idx] = 0;
  sim.mOwner[idx] = owner; sim.mTarget[idx] = targetIdx; sim.mDecoy[idx] = -1;
  sim.mX[idx] = x; sim.mY[idx] = y; sim.mZ[idx] = z;
  sim.mVX[idx] = vx; sim.mVY[idx] = vy; sim.mVZ[idx] = vz;
  sim.mAccel[idx] = sim.cfg.missileAccel; sim.mFuel[idx] = sim.cfg.missileBurnSec;
  sim.mLife[idx] = sim.cfg.missileBurnSec + sim.cfg.missileCoastSec;
  sim.mDmg[idx] = dmg; sim.mBlastR[idx] = sim.cfg.missileBlastR; sim.mNavGain[idx] = sim.cfg.missileNavGain;
  sim.stats.missilesFired++;
}

function spawnChaff(sim, team, x, y, z, vx, vy, vz) {
  const idx = sim.chaffCursor;
  sim.chaffCursor = (idx + 1) % sim.maxChaff;
  if (!sim.cAlive[idx]) sim.activeChaff++;
  sim.cAlive[idx] = 1; sim.cTeam[idx] = team;
  sim.cGen[idx] = ((sim.cGen[idx] + 1) >>> 0) || 1;
  sim.cX[idx] = x; sim.cY[idx] = y; sim.cZ[idx] = z;
  sim.cVX[idx] = vx; sim.cVY[idx] = vy; sim.cVZ[idx] = vz;
  sim.cLife[idx] = sim.cfg.chaffLife; sim.cStrength[idx] = 1.0;
  sim.stats.chaffDeployed++;
}

function spawnDebris(sim, origin, mat, x, y, z, vx, vy, vz, mass, radius, heat = 0.6) {
  const idx = sim.debrisCursor;
  sim.debrisCursor = (idx + 1) % sim.maxDebris;
  if (!sim.dAlive[idx]) sim.activeDebris++;
  const rad = clamp(Math.max(2, radius), 2, 2000);
  sim.dAlive[idx] = 1; sim.dMat[idx] = mat; sim.dOrigin[idx] = origin;
  sim.dX[idx] = x; sim.dY[idx] = y; sim.dZ[idx] = z;
  sim.dVX[idx] = vx; sim.dVY[idx] = vy; sim.dVZ[idx] = vz;
  sim.dWX[idx] = (nextRand(sim) - 0.5) * 4.0;
  sim.dWY[idx] = (nextRand(sim) - 0.5) * 4.0;
  sim.dWZ[idx] = (nextRand(sim) - 0.5) * 4.0;
  sim.dAngle[idx] = nextRand(sim) * Math.PI * 2;
  sim.dMass[idx] = Math.max(0.5, mass);
  sim.dRadius[idx] = rad;
  if (sim.dRadius[idx] > sim.maxDebrisRadius) sim.maxDebrisRadius = sim.dRadius[idx];
  sim.dLife[idx] = sim.cfg.debrisLife * (0.7 + nextRand(sim) * 0.6);
  sim.dHeat[idx] = heat;
  sim.stats.debrisSpawned++;
}

function emitCrewSpill(sim, shipIdx, dx, dy, dz, frac, fatal) {
  if (sim.heroFlag[shipIdx] === 1) return;
  const ck = sim.crewKind[shipIdx];
  if (ck === CREW_ID.drone || ck === CREW_ID.digital) return;
  const avail = sim.crewCount[shipIdx];
  if (avail <= 0) return;
  let count;
  if (fatal) {
    count = Math.max(1, Math.min(avail, Math.round(avail * 0.65)));
  } else {
    if (avail <= 1) return;
    count = Math.min(avail - 1, Math.max(1, Math.floor(avail * clamp(frac, 0.04, 0.25))));
  }
  const hSuit = eventHash(sim.seed, sim.steps, shipIdx, 101);
  const hAlive = eventHash(sim.seed, sim.steps, shipIdx, 202);
  const hSpeed = eventHash(sim.seed, sim.steps, shipIdx, 303);
  const suitBase = ck === CREW_ID.bio ? 0.55 : (fatal ? 0.35 : 0.45);
  const suitShare = clamp(suitBase + (hSuit - 0.5) * 0.2, 0.1, 0.9);
  const suited = Math.min(count, Math.max(0, Math.round(count * suitShare)));
  const aliveBase = ck === CREW_ID.bio ? 0.65 : 0.5;
  const alive = suited > 0
    ? Math.min(count, Math.max(0, Math.round(suited * clamp(aliveBase + (hAlive - 0.5) * 0.3, 0.2, 0.95))))
    : 0;
  sim.crewCount[shipIdx] = avail - count;
  sim.stats.crewSpilled += count;
  const dl = Math.hypot(dx, dy, dz) || 1;
  const nx = dx / dl, ny = dy / dl, nz = dz / dl;
  const r = sim.radius[shipIdx];
  const ejV = 6 + hSpeed * 12;
  pushSpillEvent(sim, {
    t: sim.t,
    shipIdx,
    team: sim.team[shipIdx],
    crewKind: ck,
    count,
    suited,
    alive,
    p: [sim.px[shipIdx] + nx * r, sim.py[shipIdx] + ny * r, sim.pz[shipIdx] + nz * r],
    v: [sim.vx[shipIdx] + nx * ejV, sim.vy[shipIdx] + ny * ejV, sim.vz[shipIdx] + nz * ejV],
    dir: [nx, ny, nz],
    radius: r,
    fatal: !!fatal,
  });
}

function killShip(sim, i, killerIdx, spawnMacroDebris = undefined, spillDir = null) {
  if (!sim.alive[i]) return;
  const wasHero = sim.heroFlag[i] === 1;
  const doMacro = spawnMacroDebris === undefined ? !wasHero : !!spawnMacroDebris;
  if (doMacro && !wasHero) {
    const sdx = spillDir ? spillDir[0] : sim.hx[i];
    const sdy = spillDir ? spillDir[1] : sim.hy[i];
    const sdz = spillDir ? spillDir[2] : sim.hz[i];
    emitCrewSpill(sim, i, sdx, sdy, sdz, 1.0, true);
  }
  sim.heroFlag[i] = 0;
  sim.heroPendingEvade[i] = 0;
  sim.heroPendingVtol[i] = 0;
  if (sim.heroIncomingHits.length > 0) {
    sim.heroIncomingHits = sim.heroIncomingHits.filter((h) => h.targetIdx !== i);
  }
  sim.alive[i] = 0;
  sim.hull[i] = 0;
  sim.staleThreatTrack[i] = 0;
  sim.staleThreatBy[i] = -1;
  const team = sim.team[i];
  sim.activeShips--;
  sim.teamAlive[team] = Math.max(0, sim.teamAlive[team] - 1);
  sim.stats.kills++;
  if (sim.flagshipIdx[team] === i) { sim.bridgeHealth[i] = 0; sim.commsHealth[i] = 0; }
  if (!doMacro) return;

  const count = clamp(
    Math.floor(sim.cfg.debrisKillMin + (sim.clsId[i] / 6) * (sim.cfg.debrisKillMax - sim.cfg.debrisKillMin)),
    sim.cfg.debrisKillMin,
    sim.cfg.debrisKillMax,
  );
  const chunkMass = sim.tonnes[i] / count;
  const svx = sim.vx[i], svy = sim.vy[i], svz = sim.vz[i];
  const sr = sim.radius[i];
  const offs = [];
  let sumOx = 0, sumOy = 0, sumOz = 0;
  for (let k = 0; k < count; k++) {
    const ox = (nextRand(sim) - 0.5) * 2, oy = (nextRand(sim) - 0.5) * 2, oz = (nextRand(sim) - 0.5) * 2;
    offs.push([ox, oy, oz]);
    sumOx += ox; sumOy += oy; sumOz += oz;
  }
  const mx = sumOx / count, my = sumOy / count, mz = sumOz / count;
  const ejectSpeed = 35 + sim.clsId[i] * 14 + (killerIdx >= 0 ? 15 : 0);
  for (let k = 0; k < count; k++) {
    const ex = offs[k][0] - mx, ey = offs[k][1] - my, ez = offs[k][2] - mz;
    const el = Math.hypot(ex, ey, ez) || 1;
    spawnDebris(
      sim, i, k === 0 ? 2 : (k & 1),
      sim.px[i] + (ex / el) * sr * 0.65,
      sim.py[i] + (ey / el) * sr * 0.65,
      sim.pz[i] + (ez / el) * sr * 0.65,
      svx + ex * ejectSpeed, svy + ey * ejectSpeed, svz + ez * ejectSpeed,
      chunkMass, clamp(sr * (0.14 + nextRand(sim) * 0.12), 4, 180), k === 0 ? 1.0 : 0.72,
    );
  }
}

export function drainHeroHits(sim) {
  const out = sim.heroIncomingHits;
  sim.heroIncomingHits = [];
  return out;
}

function queueHeroHit(sim, targetIdx, dmg, subBonus, srcX, srcY, srcZ, attackerIdx, impulse = null) {
  const queue = sim.heroIncomingHits;
  if (queue.length >= 512) {
    // Merge into an existing entry for this hero target so macro damage/impulse is never silently dropped.
    for (let k = 0; k < queue.length; k++) {
      const h = queue[k];
      if (h.targetIdx === targetIdx) {
        h.dmg += dmg;
        if (subBonus > h.subBonus) h.subBonus = subBonus;
        h.src = [srcX, srcY, srcZ];
        h.attackerIdx = attackerIdx;
        h.t = sim.t;
        if (impulse) {
          if (h.impulse) {
            h.impulse[0] += impulse[0];
            h.impulse[1] += impulse[1];
            h.impulse[2] += impulse[2];
          } else {
            h.impulse = [impulse[0], impulse[1], impulse[2]];
          }
        }
        return;
      }
    }
  }
  const entry = {
    targetIdx, dmg, subBonus, src: [srcX, srcY, srcZ], attackerIdx, t: sim.t,
  };
  if (impulse) entry.impulse = [impulse[0], impulse[1], impulse[2]];
  queue.push(entry);
}

function applyDamage(sim, targetIdx, dmg, subBonus, srcX, srcY, srcZ, attackerIdx, impulse = null) {
  if (!sim.alive[targetIdx] || (dmg <= 0 && !impulse)) return;
  if (sim.heroFlag[targetIdx] === 1) {
    queueHeroHit(sim, targetIdx, Math.max(0, dmg), subBonus, srcX, srcY, srcZ, attackerIdx, impulse);
    return;
  }
  if (dmg <= 0) return;
  let dx = srcX - sim.px[targetIdx], dy = srcY - sim.py[targetIdx], dz = srcZ - sim.pz[targetIdx];
  const dl = Math.hypot(dx, dy, dz) || 1;
  dx /= dl; dy /= dl; dz /= dl;

  const arc = hitArcIndex(sim, targetIdx, dx, dy, dz);
  const sIdx = targetIdx * 6 + arc;
  sim.shieldDelay[sIdx] = sim.shieldDelaySec[targetIdx];

  let rem = dmg;
  if (sim.shield[sIdx] > 0) {
    const abs = Math.min(sim.shield[sIdx], rem);
    sim.shield[sIdx] -= abs;
    rem -= abs;
    sim.stats.shieldHits++;
    const sMax = Math.max(1, sim.shieldMax[targetIdx]);
    pushShieldEvent(sim, {
      t: sim.t,
      targetIdx,
      attackerIdx,
      arc,
      normal: [dx, dy, dz],
      energy: abs,
      load: clamp(1 - sim.shield[sIdx] / sMax, 0, 1),
      broke: sim.shield[sIdx] <= 0.01,
    });
  }
  if (rem > 0.01) {
    const hullDmg = Math.max(rem * 0.22, rem - sim.armor[targetIdx] * 0.35);
    sim.hull[targetIdx] -= hullDmg;
    sim.heat[targetIdx] = Math.min(sim.maxHeat[targetIdx] * 1.4, sim.heat[targetIdx] + hullDmg * 0.18);
    sim.stats.hullHits++;

    // Subsystem precision bonus affects exposed bridge/comms/radiators/drives instead of magic plate penetration.
    if (sim.isFlagship[targetIdx] || sim.clsId[targetIdx] >= 4) {
      const subMul = 1 + clamp(subBonus, 0, 0.85) * 1.4;
      const frac = (hullDmg / Math.max(1, sim.maxHull[targetIdx])) * subMul;
      if (arc === 0 || arc === 4) {
        sim.bridgeHealth[targetIdx] = Math.max(0, sim.bridgeHealth[targetIdx] - frac * 1.35);
        sim.commsHealth[targetIdx] = Math.max(0, sim.commsHealth[targetIdx] - frac * 1.15);
      } else {
        sim.commsHealth[targetIdx] = Math.max(0, sim.commsHealth[targetIdx] - frac * 0.55);
      }
    }

    if (hullDmg >= 14 && sim.activeDebris < sim.maxDebris - 8) {
      const minKeep = Math.max(10, sim.initTonnes[targetIdx] * 0.25);
      const spallN = hullDmg >= 70 ? sim.cfg.maxDebrisPerHit : 1;
      for (let k = 0; k < spallN; k++) {
        const oldM = sim.tonnes[targetIdx];
        if (oldM <= minKeep + 1) break;
        const mChunk = Math.min(oldM - minKeep, Math.max(1, oldM * 0.008));
        const newM = oldM - mChunk;
        const rvx = dx * (28 + nextRand(sim) * 45) + (nextRand(sim) - 0.5) * 30;
        const rvy = dy * (28 + nextRand(sim) * 45) + (nextRand(sim) - 0.5) * 30;
        const rvz = dz * (28 + nextRand(sim) * 45) + (nextRand(sim) - 0.5) * 30;
        const svx = sim.vx[targetIdx], svy = sim.vy[targetIdx], svz = sim.vz[targetIdx];
        spawnDebris(
          sim, targetIdx, 0,
          sim.px[targetIdx] + dx * sim.radius[targetIdx],
          sim.py[targetIdx] + dy * sim.radius[targetIdx],
          sim.pz[targetIdx] + dz * sim.radius[targetIdx],
          svx + rvx, svy + rvy, svz + rvz,
          mChunk, clamp(sim.radius[targetIdx] * 0.09, 2.5, 65), 0.65,
        );
        // Exact linear momentum recoil on parent ship.
        sim.tonnes[targetIdx] = newM;
        const recoil = mChunk / newM;
        sim.vx[targetIdx] = svx - rvx * recoil;
        sim.vy[targetIdx] = svy - rvy * recoil;
        sim.vz[targetIdx] = svz - rvz * recoil;
      }
    }
    const maxH = Math.max(1, sim.maxHull[targetIdx]);
    if (hullDmg >= 14 && sim.hull[targetIdx] > 0 && sim.hull[targetIdx] / maxH < 0.75) {
      emitCrewSpill(sim, targetIdx, dx, dy, dz, hullDmg / maxH, false);
    }
    if (sim.hull[targetIdx] <= 0) killShip(sim, targetIdx, attackerIdx, undefined, [dx, dy, dz]);
  }
}

function rebuildShipGrid(sim) {
  const gs = sim.cfg.gridCellSize;
  const invGs = 1 / gs;
  sim.shipGridHead.fill(-1);
  let bigCount = 0;
  let maxGridR = 0;
  for (let i = 0; i < sim.shipCount; i++) {
    if (!sim.alive[i]) continue;
    const r = sim.radius[i];
    if (r > gs) {
      sim.bigShipIdx[bigCount++] = i;
    } else {
      if (r > maxGridR) maxGridR = r;
      const h = cellHash(Math.floor(sim.px[i] * invGs), Math.floor(sim.py[i] * invGs), Math.floor(sim.pz[i] * invGs));
      sim.shipGridNext[i] = sim.shipGridHead[h];
      sim.shipGridHead[h] = i;
    }
  }
  sim.bigShipCount = bigCount;
  sim.maxGridShipRadius = maxGridR;
}

function rebuildDebrisGrid(sim) {
  const invDs = 1 / sim.cfg.debrisCellSize;
  sim.debrisGridHead.fill(-1);
  for (let i = 0; i < sim.maxDebris; i++) {
    if (!sim.dAlive[i]) continue;
    const h = cellHash(Math.floor(sim.dX[i] * invDs), Math.floor(sim.dY[i] * invDs), Math.floor(sim.dZ[i] * invDs));
    sim.debrisGridNext[i] = sim.debrisGridHead[h];
    sim.debrisGridHead[h] = i;
  }
}

function rebuildMissileGrid(sim) {
  const invGs = 1 / sim.cfg.gridCellSize;
  sim.missileGridHead.fill(-1);
  let mCount = 0;
  for (let i = 0; i < sim.maxMissiles; i++) {
    if (!sim.mAlive[i]) continue;
    sim.activeMissileIdx[mCount++] = i;
    const h = cellHash(Math.floor(sim.mX[i] * invGs), Math.floor(sim.mY[i] * invGs), Math.floor(sim.mZ[i] * invGs));
    sim.missileGridNext[i] = sim.missileGridHead[h];
    sim.missileGridHead[h] = i;
  }
  sim.activeMissileCount = mCount;
}

function rebuildChaffGrid(sim) {
  const invGs = 1 / sim.cfg.gridCellSize;
  sim.chaffGridHead.fill(-1);
  for (let i = 0; i < sim.maxChaff; i++) {
    if (!sim.cAlive[i]) continue;
    const h = cellHash(Math.floor(sim.cX[i] * invGs), Math.floor(sim.cY[i] * invGs), Math.floor(sim.cZ[i] * invGs));
    sim.chaffGridNext[i] = sim.chaffGridHead[h];
    sim.chaffGridHead[h] = i;
  }
}

function updateDivisions(sim, dt) {
  for (let d = 0; d < sim.divisions.length; d++) {
    const div = sim.divisions[d];
    const flagIdx = sim.flagshipIdx[div.team];
    const link = (flagIdx >= 0 && sim.alive[flagIdx])
      ? Math.min(sim.bridgeHealth[flagIdx], sim.commsHealth[flagIdx]) : 0;
    div.commsLink = link;

    if (div.pendingOrder) {
      div.pendingTimer -= dt;
      if (div.pendingTimer <= 0) {
        const po = div.pendingOrder;
        div.order = po.order;
        div.targetIdx = po.targetIdx;
        div.hasPoint = !!po.hasPoint;
        div.point[0] = po.point[0]; div.point[1] = po.point[1]; div.point[2] = po.point[2];
        div.pendingOrder = null;
        div.pendingTimer = 0;
        sim.stats.ordersDelivered++;
        for (const si of div.shipIndices) {
          if (!sim.alive[si]) continue;
          sim.orderKind[si] = po.oid;
          sim.orderTargetIdx[si] = po.targetIdx;
          sim.orderHasPoint[si] = po.hasPoint ? 1 : 0;
          const b = si * 3;
          sim.orderPoint[b] = po.point[0]; sim.orderPoint[b + 1] = po.point[1]; sim.orderPoint[b + 2] = po.point[2];
          sim.pendingOrderTimer[si] = 0;
          sim.pendingOrderHasPoint[si] = 0;
          if (po.oid === ORDER_ID.screen && po.targetIdx >= 0 && sim.alive[po.targetIdx]
            && sim.team[po.targetIdx] === div.team && si !== po.targetIdx) {
            sim.screenTargetIdx[si] = po.targetIdx;
          }
        }
      }
    }

    const focusQuality = clamp(
      (0.15 + sim.commanderSkill[div.team] * 0.08 + div.skill * 0.1) * (0.3 + 0.7 * link) * (0.6 + 0.4 * div.loyalty),
      0, 1,
    );
    const bonus = sim.cfg.focusTrackShareMax * focusQuality;
    let bestFocus = (div.targetIdx >= 0 && sim.alive[div.targetIdx] && sim.team[div.targetIdx] !== div.team) ? div.targetIdx : -1;
    for (const si of div.shipIndices) {
      if (!sim.alive[si]) continue;
      sim.focusBonus[si] = bonus;
      if (bestFocus < 0 && sim.targetIdx[si] >= 0 && sim.alive[sim.targetIdx[si]]) bestFocus = sim.targetIdx[si];
      if (link < sim.cfg.commsBreakThreshold && sim.pendingOrderTimer[si] <= 0) {
        if (div.initiative + div.skill * 0.12 >= 0.75) {
          if (sim.hull[si] < sim.maxHull[si] * 0.25) sim.orderKind[si] = ORDER_ID.fallback;
        } else if (sim.orderKind[si] !== ORDER_ID.hold && (sim.steps + si) % 90 === 0) {
          sim.orderKind[si] = ORDER_ID.hold;
        }
      }
    }
    div.focusTargetIdx = bestFocus;
  }
}

function selectTargetsAndTracking(sim, dt) {
  const n = sim.shipCount;
  const stride = sim.maxShips;
  const fsCfg = sim.fsCfg;

  for (let i = 0; i < n; i++) {
    sim.screenCount[i] = 0;
    sim.maxScreenFaced[i] = 0;
    sim.engagedCount[i] = 0;
    sim.maxThreatTrack[i] = 0;
    sim.maxThreatBy[i] = -1;
    if (sim.staleThreatTrack[i] > 0) {
      const sb = sim.staleThreatBy[i];
      if (!sim.alive[i] || sb < 0 || sb >= n || !sim.alive[sb] || sim.crewIncapacitated[sb]) {
        sim.staleThreatTrack[i] = 0;
        sim.staleThreatBy[i] = -1;
      } else {
        const nv = Math.max(0, sim.staleThreatTrack[i] - 0.03 * dt);
        sim.staleThreatTrack[i] = nv;
        if (nv <= 0.001) {
          sim.staleThreatTrack[i] = 0;
          sim.staleThreatBy[i] = -1;
        } else {
          sim.maxThreatTrack[i] = nv;
          sim.maxThreatBy[i] = sb;
        }
      }
    }
  }
  for (let i = 0; i < n; i++) {
    if (!sim.alive[i] || sim.crewIncapacitated[i]) continue;
    const st = sim.screenTargetIdx[i];
    if (st >= 0 && st !== i && sim.alive[st] && sim.team[st] === sim.team[i]) {
      sim.screenCount[st] += sim.clsId[i] === 0 ? 1.0 : 0.65;
    }
  }

  const promoteStaleLock = (attacker, prevTgt) => {
    if (prevTgt < 0 || prevTgt >= n || !sim.alive[prevTgt] || sim.team[prevTgt] === sim.team[attacker]) return;
    if (sim.crewIncapacitated[attacker]) return;
    const lv = sim.trackLock[attacker * stride + prevTgt];
    if (lv > sim.staleThreatTrack[prevTgt]) {
      sim.staleThreatTrack[prevTgt] = lv;
      sim.staleThreatBy[prevTgt] = attacker;
      if (lv > sim.maxThreatTrack[prevTgt]) {
        sim.maxThreatTrack[prevTgt] = lv;
        sim.maxThreatBy[prevTgt] = attacker;
      }
    }
  };

  const refresh = (sim.steps % 6) === 0;
  for (let i = 0; i < n; i++) {
    if (!sim.alive[i]) continue;
    const myTeam = sim.team[i];
    const prevTgt = sim.targetIdx[i];
    let nextTgt = prevTgt;
    if (sim.isFlagship[i] && sim.lockedTarget[myTeam] >= 0 && sim.alive[sim.lockedTarget[myTeam]]) {
      nextTgt = sim.lockedTarget[myTeam];
    } else {
      const ordTgt = sim.orderTargetIdx[i];
      if (ordTgt >= 0 && sim.alive[ordTgt] && sim.team[ordTgt] !== myTeam) {
        nextTgt = ordTgt;
      } else if (refresh || prevTgt < 0 || !sim.alive[prevTgt] || sim.team[prevTgt] === myTeam) {
        const dId = sim.division[i];
        const div = dId >= 0 ? sim.divisions[dId] : null;
        let pickedDiv = false;
        if (div && div.focusTargetIdx >= 0 && sim.alive[div.focusTargetIdx] && sim.team[div.focusTargetIdx] !== myTeam) {
          const obeyProb = clamp(0.45 + div.skill * 0.08 + div.loyalty * 0.25, 0.25, 0.98);
          if (div.skill >= 2.2 || (((i * 37 + Math.floor(sim.t * 0.25)) % 100) / 100 < obeyProb)) {
            nextTgt = div.focusTargetIdx;
            pickedDiv = true;
          }
        }
        if (!pickedDiv) {
          let best = -1, bestScore = Infinity;
          const px = sim.px[i], py = sim.py[i], pz = sim.pz[i];
          const preferBig = sim.role[i] === ROLE_ID.swarm || sim.clsId[i] <= 1;
          for (let j = 0; j < n; j++) {
            if (!sim.alive[j] || sim.team[j] === myTeam) continue;
            const dx = sim.px[j] - px, dy = sim.py[j] - py, dz = sim.pz[j] - pz;
            const d2 = dx * dx + dy * dy + dz * dz;
            const weight = preferBig ? (1 / (1 + sim.clsId[j] * 0.28)) : (1 + (sim.clsId[j] === 0 ? 0.35 : 0));
            const score = d2 * weight * weight;
            if (score < bestScore) { bestScore = score; best = j; }
          }
          nextTgt = best;
        }
      }
    }
    if (nextTgt !== prevTgt) {
      promoteStaleLock(i, prevTgt);
      sim.targetIdx[i] = nextTgt;
    }
  }

  for (let i = 0; i < n; i++) {
    if (!sim.alive[i] || sim.crewIncapacitated[i]) continue;
    const tgt = sim.targetIdx[i];
    if (tgt >= 0 && sim.alive[tgt]) {
      sim.engagedCount[tgt]++;
      if (sim.screenCount[tgt] > sim.maxScreenFaced[i]) sim.maxScreenFaced[i] = sim.screenCount[tgt];
    }
  }

  const decayStep = (sim.steps % 4) === 0;
  const decayDt = decayStep ? dt * 16 : 0; // each row decays once per 16 steps
  for (let i = 0; i < n; i++) {
    if (!sim.alive[i]) continue;
    if (sim.graceTimer[i] > 0) sim.graceTimer[i] = Math.max(0, sim.graceTimer[i] - dt);
    if (sim.evadeGrace[i] > 0) sim.evadeGrace[i] = Math.max(0, sim.evadeGrace[i] - dt);
    if (sim.evadeCooldown[i] > 0) sim.evadeCooldown[i] = Math.max(0, sim.evadeCooldown[i] - dt);
    if (sim.cradleLintedTimer[i] > 0) sim.cradleLintedTimer[i] = Math.max(0, sim.cradleLintedTimer[i] - dt);
    if (sim.vtolCooldown[i] > 0) sim.vtolCooldown[i] = Math.max(0, sim.vtolCooldown[i] - dt);
    if (sim.vtolTimer[i] > 0) {
      sim.vtolTimer[i] = Math.max(0, sim.vtolTimer[i] - dt);
      sim.vtolGimbal[i] = clamp(sim.vtolTimer[i] / Math.max(0.1, fsCfg.vtolSnapDurationSec), 0, 1);
    } else if (sim.vtolGimbal[i] > 0) {
      sim.vtolGimbal[i] = Math.max(0, sim.vtolGimbal[i] - dt * 2.5);
    }

    const row = i * stride;
    const myTeam = sim.team[i];
    const tgt = sim.targetIdx[i];
    const canBuild = tgt >= 0 && sim.alive[tgt] && !sim.crewIncapacitated[i];

    // Decay stale locks BEFORE skipping ships with no live target or incapacitated crews.
    if (decayStep && (i & 3) === ((sim.steps >> 2) & 3)) {
      const keep = canBuild ? tgt : -1;
      for (let j = 0; j < n; j++) {
        if (j === keep || sim.team[j] === myTeam) continue;
        const lv = sim.trackLock[row + j];
        if (lv > 0.001) {
          const nv = Math.max(0, lv - 0.03 * decayDt);
          sim.trackLock[row + j] = nv;
          if (!sim.crewIncapacitated[i] && nv > 0.001) {
            if (nv > sim.staleThreatTrack[j]) { sim.staleThreatTrack[j] = nv; sim.staleThreatBy[j] = i; }
            if (nv > sim.maxThreatTrack[j]) { sim.maxThreatTrack[j] = nv; sim.maxThreatBy[j] = i; }
          }
        }
      }
    }

    if (!canBuild) continue;

    // Inline physics-based tracking difficulty matching firing-solution.js (no allocations).
    const rx = sim.px[tgt] - sim.px[i], ry = sim.py[tgt] - sim.py[i], rz = sim.pz[tgt] - sim.pz[i];
    const r2 = rx * rx + ry * ry + rz * rz;
    const dist = Math.sqrt(r2);
    const rvx = sim.vx[tgt] - sim.vx[i], rvy = sim.vy[tgt] - sim.vy[i], rvz = sim.vz[tgt] - sim.vz[i];
    let omega = 0, latA = Math.hypot(sim.ax[tgt], sim.ay[tgt], sim.az[tgt]);
    if (dist > 1.0) {
      const cx = ry * rvz - rz * rvy, cy = rz * rvx - rx * rvz, cz = rx * rvy - ry * rvx;
      omega = Math.hypot(cx, cy, cz) / r2;
      const rnx = rx / dist, rny = ry / dist, rnz = rz / dist;
      const ar = sim.ax[tgt] * rnx + sim.ay[tgt] * rny + sim.az[tgt] * rnz;
      latA = Math.hypot(sim.ax[tgt] - rnx * ar, sim.ay[tgt] - rny * ar, sim.az[tgt] - rnz * ar);
    }
    const tFlight = clamp(dist / Math.max(200, sim.gunSpeed[i] || 2800), 0, fsCfg.leadMaxTimeSec);
    const diff = clamp(
      (sim.sensorRating[i] / fsCfg.sensorRef)
      * clamp((sim.radius[tgt] / fsCfg.radiusRef) ** 0.45, 0.45, 1.85)
      * (1 / (1 + omega / fsCfg.omegaRef))
      * (1 / (1 + latA / fsCfg.latAccelRef))
      * (1 / (1 + (tFlight / fsCfg.flightTimeRef) * 0.45)),
      fsCfg.difficultyMin,
      fsCfg.difficultyMax,
    );

    const readMul = (1 + sim.captainSkill[i] * fsCfg.captainReadBonus) * sim.stationEfficiency[i];
    const resistMul = 1 / (1 + sim.captainSkill[tgt] * fsCfg.captainResistBonus);
    const satMul = 1 / (Math.max(1, sim.engagedCount[i]) ** fsCfg.saturationExp);
    const effScreen = Math.max(sim.maxScreenFaced[tgt], sim.targetIdx[tgt] === i ? sim.screenCount[i] : 0);
    const screenBoost = 1 + Math.min(fsCfg.screenBoostMax, effScreen * fsCfg.screenBoostPerFighter);
    const tgtScreenCut = 1 - Math.min(fsCfg.screenThreatCutMax, sim.screenCount[tgt] * fsCfg.screenThreatCut);
    const coordBoost = 1 + sim.focusBonus[i];
    const prev = sim.trackLock[row + tgt];
    let nextL = prev;
    if (sim.evadeGrace[tgt] > 0 || sim.graceTimer[tgt] > 0) {
      const bleed = sim.evadeGrace[tgt] > 0 ? fsCfg.trackMaxDecayRate * 0.65 : fsCfg.trackMaxDecayRate * 0.30;
      nextL = clamp(prev - bleed * dt, 0, 1);
    } else {
      const rawRate = fsCfg.trackBaseRate * sim.predictability[tgt] * diff * readMul * resistMul * satMul * screenBoost * tgtScreenCut * coordBoost;
      const gain = Math.max(fsCfg.trackMinGrowth * diff * resistMul * satMul, rawRate) * (1 - prev * 0.5);
      nextL = clamp(prev + gain * dt, 0, 1);
    }
    sim.trackLock[row + tgt] = nextL;
    if (nextL > sim.maxThreatTrack[tgt]) {
      sim.maxThreatTrack[tgt] = nextL;
      sim.maxThreatBy[tgt] = i;
    }

    if (!sim.isFlagship[tgt] && !sim.heroFlag[tgt] && sim.hasVtol[tgt] && nextL >= 0.52
      && sim.vtolCooldown[tgt] <= 0 && sim.driveHeat[tgt] < 0.7 && sim.structuralStrain[tgt] < 0.5
      && !sim.needsRepair[tgt] && sim.driveOk[tgt] && !sim.crewIncapacitated[tgt]) {
      triggerShipVtolSnap(sim, tgt, ((sim.steps + tgt) & 1) ? 'port' : 'starboard');
    } else if (!sim.isFlagship[tgt] && !sim.heroFlag[tgt] && nextL >= fsCfg.evasiveThreshold + 0.16
      && sim.evadeCooldown[tgt] <= 0 && !sim.needsRepair[tgt] && sim.driveOk[tgt] && !sim.crewIncapacitated[tgt]) {
      triggerShipEmergencyEvade(sim, tgt);
    }
  }
}

function updateShipsAndWeapons(sim, dt) {
  const n = sim.shipCount;
  const stride = sim.maxShips;

  for (let i = 0; i < n; i++) {
    if (!sim.alive[i]) continue;
    const team = sim.team[i];
    const tgt = sim.targetIdx[i];
    const isHero = sim.heroFlag[i] === 1;

    const sBase = i * 6;
    if (!isHero) {
      const regen = sim.shieldRegen[i] * dt;
      for (let f = 0; f < 6; f++) {
        if (sim.shieldDelay[sBase + f] > 0) sim.shieldDelay[sBase + f] = Math.max(0, sim.shieldDelay[sBase + f] - dt);
        else if (sim.shield[sBase + f] < sim.shieldMax[sBase + f]) {
          sim.shield[sBase + f] = Math.min(sim.shieldMax[sBase + f], sim.shield[sBase + f] + regen);
        }
      }
      if (sim.heat[i] > 0) sim.heat[i] = Math.max(0, sim.heat[i] - sim.coolRate[i] * dt);
      if (sim.driveHeat[i] > 0) sim.driveHeat[i] = Math.max(0, sim.driveHeat[i] - 0.05 * dt);

      const canSteer = !!sim.driveOk[i] && !sim.crewIncapacitated[i];
      let gx = sim.hx[i], gy = sim.hy[i], gz = sim.hz[i];
      let throttle = 0;
      let wantBrake = false;
      const spdNow = Math.hypot(sim.vx[i], sim.vy[i], sim.vz[i]);
      const hasPt = sim.orderHasPoint[i] === 1;
      const pb = i * 3;
      const opx = sim.orderPoint[pb], opy = sim.orderPoint[pb + 1], opz = sim.orderPoint[pb + 2];

      if (!canSteer) {
        throttle = 0;
      } else if (i === sim.flagshipIdx[team] && sim.manualHeading[team]) {
        gx = sim.manualHeading[team][0]; gy = sim.manualHeading[team][1]; gz = sim.manualHeading[team][2];
        throttle = sim.manualThrust[team];
      } else {
        throttle = 0.7;
        const ord = sim.orderKind[i];
        if (ord === ORDER_ID.hold) {
          if (hasPt && Math.hypot(opx - sim.px[i], opy - sim.py[i], opz - sim.pz[i]) > 250) {
            gx = opx - sim.px[i]; gy = opy - sim.py[i]; gz = opz - sim.pz[i];
            throttle = 0.65;
          } else if (spdNow > 5) {
            gx = -sim.vx[i]; gy = -sim.vy[i]; gz = -sim.vz[i];
            wantBrake = true;
            throttle = 0.75;
          } else {
            throttle = 0;
          }
        } else if (ord === ORDER_ID.screen && sim.screenTargetIdx[i] >= 0 && sim.alive[sim.screenTargetIdx[i]]) {
          const pIdx = sim.screenTargetIdx[i];
          const ang = sim.t * (0.45 - sim.clsId[i] * 0.05) + i * 1.618;
          const orbitR = sim.radius[pIdx] + sim.radius[i] + 240 + (i % 4) * 55;
          gx = sim.px[pIdx] + Math.cos(ang) * orbitR - sim.px[i];
          gy = sim.py[pIdx] + Math.sin(ang * 0.7) * orbitR * 0.35 - sim.py[i];
          gz = sim.pz[pIdx] + Math.sin(ang) * orbitR - sim.pz[i];
          throttle = 0.92;
        } else if (ord === ORDER_ID.regroup) {
          if (hasPt) {
            gx = opx - sim.px[i]; gy = opy - sim.py[i]; gz = opz - sim.pz[i];
            throttle = Math.hypot(gx, gy, gz) > 500 ? 0.85 : 0.2;
          } else if (sim.flagshipIdx[team] >= 0 && sim.alive[sim.flagshipIdx[team]]) {
            const fIdx = sim.flagshipIdx[team];
            gx = sim.px[fIdx] - sim.px[i]; gy = sim.py[fIdx] - sim.py[i]; gz = sim.pz[fIdx] - sim.pz[i];
            throttle = Math.hypot(gx, gy, gz) > 500 ? 0.85 : 0.2;
          }
        } else if (ord === ORDER_ID.fallback) {
          if (hasPt) {
            gx = opx - sim.px[i]; gy = opy - sim.py[i]; gz = opz - sim.pz[i];
          } else {
            gx = team === 0 ? -1 : 1; gy = 0; gz = (i & 1) ? 0.25 : -0.25;
          }
          throttle = 1.0;
        } else if (hasPt && Math.hypot(opx - sim.px[i], opy - sim.py[i], opz - sim.pz[i]) > 600
          && (tgt < 0 || !sim.alive[tgt] || ord === ORDER_ID.flank)) {
          gx = opx - sim.px[i]; gy = opy - sim.py[i]; gz = opz - sim.pz[i];
          throttle = 0.85;
        } else if (tgt >= 0 && sim.alive[tgt]) {
          const dx = sim.px[tgt] - sim.px[i], dy = sim.py[tgt] - sim.py[i], dz = sim.pz[tgt] - sim.pz[i];
          const dist = Math.hypot(dx, dy, dz) || 1;
          const basePref = sim.clsId[i] === 0 ? 750 : sim.clsId[i] <= 2 ? 1500 : sim.clsId[i] === 6 ? 3800 : 2500;
          const pref = sim.radius[i] + sim.radius[tgt] + basePref;
          if (ord === ORDER_ID.flank || ord === ORDER_ID.swarm) {
            const sgn = (i & 1) ? 1 : -1;
            const radScale = dist > pref * 1.1 ? 0.8 : (dist < pref * 0.55 ? -0.7 : 0.1);
            gx = (dx / dist) * radScale + (-dz / dist) * sgn * 0.9;
            gy = (dy / dist) * radScale + Math.sin(sim.t * 0.8 + i) * 0.35;
            gz = (dz / dist) * radScale + (dx / dist) * sgn * 0.9;
            throttle = ord === ORDER_ID.swarm ? 1.0 : 0.88;
          } else {
            const radScale = dist > pref ? 0.95 : (dist < pref * 0.6 ? -0.55 : 0.08);
            gx = (dx / dist) * radScale + (-dz / dist) * 0.35;
            gy = (dy / dist) * radScale;
            gz = (dz / dist) * radScale + (dx / dist) * 0.35;
            throttle = 0.72;
          }
        }
      }

      const gl = Math.hypot(gx, gy, gz);
      if (canSteer && gl > EPS) {
        gx /= gl; gy /= gl; gz /= gl;
        const dh = rotateHeading(sim, i, gx, gy, gz, sim.maxTurn[i] * dt);
        const predTarget = clamp(1 - (dh / Math.max(dt, 0.01)) * 0.45, 0.15, 1);
        sim.predictability[i] += (predTarget - sim.predictability[i]) * clamp(1.2 * dt, 0, 1);
        if (wantBrake) {
          const align = sim.hx[i] * gx + sim.hy[i] * gy + sim.hz[i] * gz;
          if (align <= 0.7) {
            throttle = 0; // turn around before braking so hold never thrusts forward
          } else {
            const maxBrakeThrottle = spdNow / Math.max(EPS, sim.maxAccel[i] * dt);
            throttle = Math.min(throttle, maxBrakeThrottle);
          }
        }
      }

      const acc = canSteer ? sim.maxAccel[i] * throttle : 0;
      sim.ax[i] = sim.hx[i] * acc; sim.ay[i] = sim.hy[i] * acc; sim.az[i] = sim.hz[i] * acc;
      sim.vx[i] += sim.ax[i] * dt; sim.vy[i] += sim.ay[i] * dt; sim.vz[i] += sim.az[i] * dt;
      const spd = Math.hypot(sim.vx[i], sim.vy[i], sim.vz[i]);
      const spdCap = sim.evadeGrace[i] > 0 ? sim.maxSpeed[i] * 1.8 : sim.maxSpeed[i];
      if (spd > spdCap) {
        const s = spdCap / spd;
        sim.vx[i] *= s; sim.vy[i] *= s; sim.vz[i] *= s;
      }
      sim.px[i] += sim.vx[i] * dt; sim.py[i] += sim.vy[i] * dt; sim.pz[i] += sim.vz[i] * dt;
    }

    if (sim.gunCooldown[i] > 0) sim.gunCooldown[i] -= dt;
    if (sim.beamCooldown[i] > 0) sim.beamCooldown[i] -= dt;
    if (sim.pdCooldown[i] > 0) sim.pdCooldown[i] -= dt;
    if (sim.missileCooldown[i] > 0) sim.missileCooldown[i] -= dt;
    if (sim.chaffCooldown[i] > 0) sim.chaffCooldown[i] -= dt;

    if (sim.crewIncapacitated[i]) continue;

    // Linted cradle slows fire to weak preset shots (no bonus).
    const linted = sim.cradleLintedTimer[i] > 0;
    const heatOk = sim.heat[i] < sim.maxHeat[i];
    if (tgt >= 0 && sim.alive[tgt] && heatOk) {
      const dx = sim.px[tgt] - sim.px[i], dy = sim.py[tgt] - sim.py[i], dz = sim.pz[tgt] - sim.pz[i];
      const dist = Math.hypot(dx, dy, dz) || 1;
      const lock = linted ? 0 : sim.trackLock[i * stride + tgt];
      const bonus = sim.nextFireBonus[team];
      const bonusSlot = (!linted && i === sim.flagshipIdx[team] && bonus && bonus.expiresAt >= sim.t
        && (bonus.targetIdx < 0 || bonus.targetIdx === tgt)) ? bonus : null;
      const subPen = clamp(lock * sim.fsCfg.windowSubsystemBonusMax + (bonusSlot ? bonusSlot.subsystemPrecisionBonus : 0), 0, 0.85);
      const dmgMul = (linted ? 0.45 : (1 + lock * 0.25 + (bonusSlot ? bonusSlot.hitBonus * 0.6 : 0))) * sim.stationEfficiency[i];
      let usedBonus = false;

      if (sim.gunCooldown[i] <= 0 && sim.ammo[i] > 0 && dist <= sim.gunRange[i]) {
        const speed = sim.gunSpeed[i];
        const tLead = clamp(dist / speed, 0, 4.0);
        const accelBlend = 0.15 + 0.85 * lock;
        const ldx = sim.px[tgt] + (sim.vx[tgt] - sim.vx[i]) * tLead + 0.5 * sim.ax[tgt] * accelBlend * tLead * tLead - sim.px[i];
        const ldy = sim.py[tgt] + (sim.vy[tgt] - sim.vy[i]) * tLead + 0.5 * sim.ay[tgt] * accelBlend * tLead * tLead - sim.py[i];
        const ldz = sim.pz[tgt] + (sim.vz[tgt] - sim.vz[i]) * tLead + 0.5 * sim.az[tgt] * accelBlend * tLead * tLead - sim.pz[i];
        const ll = Math.hypot(ldx, ldy, ldz) || 1;
        const spread = (1 - lock * 0.78) * 0.045;
        const sx = ldx / ll + (nextRand(sim) - 0.5) * spread;
        const sy = ldy / ll + (nextRand(sim) - 0.5) * spread;
        const sz = ldz / ll + (nextRand(sim) - 0.5) * spread;
        const sl = Math.hypot(sx, sy, sz) || 1;
        spawnProjectile(
          sim, i, team, 0,
          sim.px[i] + (sx / sl) * (sim.radius[i] + 4),
          sim.py[i] + (sy / sl) * (sim.radius[i] + 4),
          sim.pz[i] + (sz / sl) * (sim.radius[i] + 4),
          sim.vx[i] + (sx / sl) * speed, sim.vy[i] + (sy / sl) * speed, sim.vz[i] + (sz / sl) * speed,
          sim.gunDmg[i] * dmgMul, subPen, 6, clamp(sim.gunRange[i] / speed + 0.4, 0.5, 4.0),
        );
        sim.ammo[i]--; if (!isHero) sim.heat[i] += 5; sim.gunCooldown[i] = sim.gunRate[i];
        if (bonusSlot) usedBonus = true;
      }

      if (sim.beamRate[i] > 0 && sim.beamCooldown[i] <= 0 && dist <= sim.beamRange[i]) {
        const beamSpeed = 11000;
        const nx = dx / dist, ny = dy / dist, nz = dz / dist;
        spawnProjectile(
          sim, i, team, 1,
          sim.px[i] + nx * (sim.radius[i] + 4), sim.py[i] + ny * (sim.radius[i] + 4), sim.pz[i] + nz * (sim.radius[i] + 4),
          nx * beamSpeed, ny * beamSpeed, nz * beamSpeed,
          sim.beamDmg[i] * dmgMul, clamp(subPen + 0.12, 0, 0.85), 9, clamp(sim.beamRange[i] / beamSpeed + 0.12, 0.25, 0.9),
        );
        if (!isHero) sim.heat[i] += 14; sim.beamCooldown[i] = sim.beamRate[i];
        if (bonusSlot) usedBonus = true;
      }
      if (usedBonus && bonusSlot) {
        bonusSlot.expiresAt = -1; // single-shot consumption
      }

      if (sim.missileRate[i] > 0 && sim.missileCooldown[i] <= 0 && sim.missiles[i] > 0 && dist <= sim.missileRange[i] && dist >= 450) {
        const nx = dx / dist, ny = dy / dist, nz = dz / dist;
        spawnMissile(
          sim, i, team, tgt,
          sim.px[i] + nx * (sim.radius[i] + 6), sim.py[i] + ny * (sim.radius[i] + 6), sim.pz[i] + nz * (sim.radius[i] + 6),
          sim.vx[i] + nx * 160 + (nextRand(sim) - 0.5) * 35,
          sim.vy[i] + ny * 160 + (nextRand(sim) - 0.5) * 35,
          sim.vz[i] + nz * 160 + (nextRand(sim) - 0.5) * 35,
          sim.cfg.missileDmg * (0.9 + sim.clsId[i] * 0.12),
        );
        sim.missiles[i]--; if (!isHero) sim.heat[i] += 8; sim.missileCooldown[i] = sim.missileRate[i];
      }
    }

    if ((sim.pdRate[i] > 0 || sim.chaff[i] > 0) && sim.activeMissileCount > 0) {
      let threatM = -1, threatD2 = (sim.pdRange[i] || 950) ** 2;
      const px = sim.px[i], py = sim.py[i], pz = sim.pz[i];
      for (let k = 0; k < sim.activeMissileCount; k++) {
        const m = sim.activeMissileIdx[k];
        if (!sim.mAlive[m] || sim.mTeam[m] === team) continue;
        const mx = sim.mX[m] - px, my = sim.mY[m] - py, mz = sim.mZ[m] - pz;
        const d2 = mx * mx + my * my + mz * mz;
        if (d2 < threatD2 || (d2 === threatD2 && (threatM < 0 || m < threatM))) {
          threatD2 = d2; threatM = m;
        }
      }
      if (threatM >= 0) {
        if (sim.pdRate[i] > 0 && sim.pdCooldown[i] <= 0) {
          const mdx = sim.mX[threatM] - px, mdy = sim.mY[threatM] - py, mdz = sim.mZ[threatM] - pz;
          const ml = Math.hypot(mdx, mdy, mdz) || 1;
          spawnProjectile(
            sim, i, team, 2,
            px + (mdx / ml) * (sim.radius[i] + 4),
            py + (mdy / ml) * (sim.radius[i] + 4),
            pz + (mdz / ml) * (sim.radius[i] + 4),
            (mdx / ml) * sim.cfg.flakSpeed, (mdy / ml) * sim.cfg.flakSpeed, (mdz / ml) * sim.cfg.flakSpeed,
            24, 0, sim.cfg.flakRadius, sim.cfg.flakLife,
          );
          sim.pdCooldown[i] = sim.pdRate[i];
        }
        if (sim.chaff[i] > 0 && sim.chaffCooldown[i] <= 0 && threatD2 < 900 * 900) {
          spawnChaff(
            sim, team,
            px + (nextRand(sim) - 0.5) * 80,
            py + (nextRand(sim) - 0.5) * 80,
            pz + (nextRand(sim) - 0.5) * 80,
            sim.vx[i] * 0.4 + (nextRand(sim) - 0.5) * 45,
            sim.vy[i] * 0.4 + (nextRand(sim) - 0.5) * 45,
            sim.vz[i] * 0.4 + (nextRand(sim) - 0.5) * 45,
          );
          sim.chaff[i]--; sim.chaffCooldown[i] = 4.5;
        }
      }
    }
  }
}

// Reusable scratch state and static visitors for zero-allocation spatial grid queries.
const _q = {
  sim: null, stamp: 0,
  x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0,
  team: 0, r: 0, origin: -1, lifeThreshold: 0,
  bestT: 2, bestKind: 0, bestIdx: -1,
};

function visitProjMissile(h) {
  const q = _q, sim = q.sim;
  let m = sim.missileGridHead[h];
  while (m >= 0) {
    if (sim.missileQueryStamp[m] !== q.stamp) {
      sim.missileQueryStamp[m] = q.stamp;
      if (sim.mAlive[m] && sim.mTeam[m] !== q.team) {
        const t = sweepSegmentSphere(q.x0, q.y0, q.z0, q.x1, q.y1, q.z1, sim.mX[m], sim.mY[m], sim.mZ[m], q.r + 12);
        if (t >= 0 && (t < q.bestT || (t === q.bestT && m < q.bestIdx))) {
          q.bestT = t; q.bestKind = 1; q.bestIdx = m;
        }
      }
    }
    m = sim.missileGridNext[m];
  }
}

function visitProjShip(h) {
  const q = _q, sim = q.sim;
  let s = sim.shipGridHead[h];
  while (s >= 0) {
    if (sim.shipQueryStamp[s] !== q.stamp) {
      sim.shipQueryStamp[s] = q.stamp;
      if (sim.alive[s] && sim.team[s] !== q.team) {
        const t = sweepSegmentSphere(q.x0, q.y0, q.z0, q.x1, q.y1, q.z1, sim.px[s], sim.py[s], sim.pz[s], sim.radius[s] + q.r);
        if (t >= 0 && (t < q.bestT || (t === q.bestT && (q.bestKind !== 2 || s < q.bestIdx)))) {
          q.bestT = t; q.bestKind = 2; q.bestIdx = s;
        }
      }
    }
    s = sim.shipGridNext[s];
  }
}

function visitProjDebris(h) {
  const q = _q, sim = q.sim;
  let d = sim.debrisGridHead[h];
  while (d >= 0) {
    if (sim.debrisQueryStamp[d] !== q.stamp) {
      sim.debrisQueryStamp[d] = q.stamp;
      if (sim.dAlive[d]) {
        const t = sweepSegmentSphere(q.x0, q.y0, q.z0, q.x1, q.y1, q.z1, sim.dX[d], sim.dY[d], sim.dZ[d], sim.dRadius[d] + q.r);
        if (t >= 0 && (t < q.bestT || (t === q.bestT && q.bestKind === 3 && d < q.bestIdx))) {
          q.bestT = t; q.bestKind = 3; q.bestIdx = d;
        }
      }
    }
    d = sim.debrisGridNext[d];
  }
}

function visitMissileShip(h) {
  const q = _q, sim = q.sim;
  let s = sim.shipGridHead[h];
  while (s >= 0) {
    if (sim.shipQueryStamp[s] !== q.stamp) {
      sim.shipQueryStamp[s] = q.stamp;
      if (sim.alive[s] && sim.team[s] !== q.team) {
        const t = sweepSegmentSphere(q.x0, q.y0, q.z0, q.x1, q.y1, q.z1, sim.px[s], sim.py[s], sim.pz[s], sim.radius[s] + q.r);
        if (t >= 0 && (t < q.bestT || (t === q.bestT && (q.bestKind !== 2 || s < q.bestIdx)))) {
          q.bestT = t; q.bestKind = 2; q.bestIdx = s;
        }
      }
    }
    s = sim.shipGridNext[s];
  }
}

function visitMissileDebris(h) {
  const q = _q, sim = q.sim;
  let d = sim.debrisGridHead[h];
  while (d >= 0) {
    if (sim.debrisQueryStamp[d] !== q.stamp) {
      sim.debrisQueryStamp[d] = q.stamp;
      if (sim.dAlive[d]) {
        const t = sweepSegmentSphere(q.x0, q.y0, q.z0, q.x1, q.y1, q.z1, sim.dX[d], sim.dY[d], sim.dZ[d], sim.dRadius[d] + 10);
        if (t >= 0 && (t < q.bestT || (t === q.bestT && q.bestKind === 3 && d < q.bestIdx))) {
          q.bestT = t; q.bestKind = 3; q.bestIdx = d;
        }
      }
    }
    d = sim.debrisGridNext[d];
  }
}

function visitDebrisShip(h) {
  const q = _q, sim = q.sim;
  let s = sim.shipGridHead[h];
  while (s >= 0) {
    if (sim.shipQueryStamp[s] !== q.stamp) {
      sim.shipQueryStamp[s] = q.stamp;
      if (sim.alive[s] && (s !== q.origin || q.lifeThreshold > 0)) {
        const t = sweepSegmentSphere(q.x0, q.y0, q.z0, q.x1, q.y1, q.z1, sim.px[s], sim.py[s], sim.pz[s], sim.radius[s] + q.r);
        if (t >= 0 && (t < q.bestT || (t === q.bestT && s < q.bestIdx))) {
          q.bestT = t; q.bestIdx = s;
        }
      }
    }
    s = sim.shipGridNext[s];
  }
}

function updateProjectiles(sim, dt) {
  const gs = sim.cfg.gridCellSize;
  const ds = sim.cfg.debrisCellSize;
  const q = _q;
  q.sim = sim;
  for (let p = 0; p < sim.maxProj; p++) {
    if (!sim.pAlive[p]) continue;
    sim.pLife[p] -= dt;
    if (sim.pLife[p] <= 0) { sim.pAlive[p] = 0; sim.activeProj--; continue; }
    const x0 = sim.pX[p], y0 = sim.pY[p], z0 = sim.pZ[p];
    const x1 = x0 + sim.pVX[p] * dt, y1 = y0 + sim.pVY[p] * dt, z1 = z0 + sim.pVZ[p] * dt;
    sim.pPrevX[p] = x0; sim.pPrevY[p] = y0; sim.pPrevZ[p] = z0;
    sim.pX[p] = x1; sim.pY[p] = y1; sim.pZ[p] = z1;

    const pKind = sim.pKind[p], pR = sim.pRadius[p];
    q.stamp = nextQueryStamp(sim);
    q.x0 = x0; q.y0 = y0; q.z0 = z0; q.x1 = x1; q.y1 = y1; q.z1 = z1;
    q.team = sim.pTeam[p]; q.r = pR;
    q.bestT = 2.0; q.bestKind = 0; q.bestIdx = -1; // 1=missile, 2=ship, 3=debris

    if (pKind === 2 && sim.activeMissileCount > 0) {
      forEachExpandedCellAlongSegment(x0, y0, z0, x1, y1, z1, pR + 12, gs, visitProjMissile);
    }
    if (sim.maxGridShipRadius > 0) {
      forEachExpandedCellAlongSegment(x0, y0, z0, x1, y1, z1, sim.maxGridShipRadius + pR, gs, visitProjShip);
    }
    for (let bi = 0; bi < sim.bigShipCount; bi++) {
      const s = sim.bigShipIdx[bi];
      if (!sim.alive[s] || sim.team[s] === q.team) continue;
      const t = sweepSegmentSphere(x0, y0, z0, x1, y1, z1, sim.px[s], sim.py[s], sim.pz[s], sim.radius[s] + pR);
      if (t >= 0 && (t < q.bestT || (t === q.bestT && (q.bestKind !== 2 || s < q.bestIdx)))) {
        q.bestT = t; q.bestKind = 2; q.bestIdx = s;
      }
    }
    if ((pKind === 0 || pKind === 1) && sim.activeDebris > 0) {
      forEachExpandedCellAlongSegment(x0, y0, z0, x1, y1, z1, sim.maxDebrisRadius + pR, ds, visitProjDebris);
    }

    if (q.bestKind === 1) {
      // Exact linear momentum conservation for missile + flak intercept fragment.
      const mIdx = q.bestIdx;
      const totM = MISSILE_MASS + FLAK_MASS;
      const cvx = (MISSILE_MASS * sim.mVX[mIdx] + FLAK_MASS * sim.pVX[p]) / totM;
      const cvy = (MISSILE_MASS * sim.mVY[mIdx] + FLAK_MASS * sim.pVY[p]) / totM;
      const cvz = (MISSILE_MASS * sim.mVZ[mIdx] + FLAK_MASS * sim.pVZ[p]) / totM;
      sim.mAlive[mIdx] = 0; sim.activeMissiles--; sim.stats.missileIntercepts++; sim.stats.flakIntercepts++;
      spawnDebris(sim, sim.mOwner[mIdx], 0, sim.mX[mIdx], sim.mY[mIdx], sim.mZ[mIdx], cvx, cvy, cvz, totM, 4, 0.85);
      sim.pAlive[p] = 0; sim.activeProj--;
    } else if (q.bestKind === 2) {
      applyDamage(sim, q.bestIdx, sim.pDmg[p], sim.pSubPen[p], x0, y0, z0, sim.pOwner[p]);
      sim.pAlive[p] = 0; sim.activeProj--;
    } else if (q.bestKind === 3) {
      // Perfectly inelastic merge: add projectile mass to debris so linear momentum is conserved.
      const dIdx = q.bestIdx;
      const impMass = Math.max(0.05, sim.pDmg[p] * 0.01);
      const k = impMass / (sim.dMass[dIdx] + impMass);
      sim.dVX[dIdx] += (sim.pVX[p] - sim.dVX[dIdx]) * k;
      sim.dVY[dIdx] += (sim.pVY[p] - sim.dVY[dIdx]) * k;
      sim.dVZ[dIdx] += (sim.pVZ[p] - sim.dVZ[dIdx]) * k;
      sim.dMass[dIdx] += impMass;
      sim.stats.projDebrisHits++; sim.pAlive[p] = 0; sim.activeProj--;
    }
  }
}

function updateChaff(sim, dt) {
  for (let c = 0; c < sim.maxChaff; c++) {
    if (!sim.cAlive[c]) continue;
    sim.cLife[c] -= dt;
    if (sim.cLife[c] <= 0) { sim.cAlive[c] = 0; sim.activeChaff--; continue; }
    sim.cX[c] += sim.cVX[c] * dt; sim.cY[c] += sim.cVY[c] * dt; sim.cZ[c] += sim.cVZ[c] * dt;
    sim.cStrength[c] = clamp(sim.cLife[c] / sim.cfg.chaffLife, 0, 1);
  }
}

function updateMissiles(sim, dt) {
  const gs = sim.cfg.gridCellSize;
  const ds = sim.cfg.debrisCellSize;
  const safeGs = Math.max(20, gs);
  const invGs = 1 / safeGs;
  const chaffCells = Math.max(1, Math.min(8, Math.ceil(650 / safeGs)));
  const q = _q;
  q.sim = sim;
  for (let m = 0; m < sim.maxMissiles; m++) {
    if (!sim.mAlive[m]) continue;
    sim.mLife[m] -= dt;
    if (sim.mLife[m] <= 0) { sim.mAlive[m] = 0; sim.activeMissiles--; continue; }
    const mTeam = sim.mTeam[m];
    const x = sim.mX[m], y = sim.mY[m], z = sim.mZ[m];

    // Clear expired or reused-slot chaff decoy references.
    let dec = sim.mDecoy[m];
    if (dec >= 0 && (!sim.cAlive[dec] || sim.mDecoyGen[m] !== sim.cGen[dec])) {
      sim.mDecoy[m] = -1;
      sim.mDecoyGen[m] = 0;
      dec = -1;
    }

    if (dec < 0 && sim.activeChaff > 0) {
      const cx0 = Math.floor(x * invGs), cy0 = Math.floor(y * invGs), cz0 = Math.floor(z * invGs);
      for (let dz = -chaffCells; dz <= chaffCells && dec < 0; dz++) {
        for (let dy = -chaffCells; dy <= chaffCells && dec < 0; dy++) {
          for (let dx = -chaffCells; dx <= chaffCells && dec < 0; dx++) {
            let c = sim.chaffGridHead[cellHash(cx0 + dx, cy0 + dy, cz0 + dz)];
            while (c >= 0) {
              if (sim.cAlive[c] && sim.cTeam[c] !== mTeam) {
                const ddx = sim.cX[c] - x, ddy = sim.cY[c] - y, ddz = sim.cZ[c] - z;
                if (ddx * ddx + ddy * ddy + ddz * ddz < 650 * 650) {
                  sim.mDecoy[m] = c; sim.mDecoyGen[m] = sim.cGen[c]; dec = c;
                  sim.stats.missileSpoofs++; break;
                }
              }
              c = sim.chaffGridNext[c];
            }
          }
        }
      }
    }

    let tx = x + sim.mVX[m], ty = y + sim.mVY[m], tz = z + sim.mVZ[m], tvx = 0, tvy = 0, tvz = 0, hasTarget = false;
    if (dec >= 0 && sim.cAlive[dec] && sim.mDecoyGen[m] === sim.cGen[dec]) {
      tx = sim.cX[dec]; ty = sim.cY[dec]; tz = sim.cZ[dec]; tvx = sim.cVX[dec]; tvy = sim.cVY[dec]; tvz = sim.cVZ[dec]; hasTarget = true;
    } else if (sim.mTarget[m] >= 0 && sim.alive[sim.mTarget[m]]) {
      const tgt = sim.mTarget[m];
      tx = sim.px[tgt]; ty = sim.py[tgt]; tz = sim.pz[tgt]; tvx = sim.vx[tgt]; tvy = sim.vy[tgt]; tvz = sim.vz[tgt]; hasTarget = true;
    }

    if (sim.mFuel[m] > 0) {
      sim.mFuel[m] -= dt; sim.mPhase[m] = 0;
      if (hasTarget) {
        const rx = tx - x, ry = ty - y, rz = tz - z;
        const r2 = rx * rx + ry * ry + rz * rz + EPS, rDist = Math.sqrt(r2);
        const rvx = tvx - sim.mVX[m], rvy = tvy - sim.mVY[m], rvz = tvz - sim.mVZ[m];
        const ox = (ry * rvz - rz * rvy) / r2, oy = (rz * rvx - rx * rvz) / r2, oz = (rx * rvy - ry * rvx) / r2;
        const vc = Math.max(80, -(rx * rvx + ry * rvy + rz * rvz) / rDist);
        let ax = sim.mNavGain[m] * vc * (oy * (rz / rDist) - oz * (ry / rDist)) + (rx / rDist) * sim.mAccel[m] * 0.72;
        let ay = sim.mNavGain[m] * vc * (oz * (rx / rDist) - ox * (rz / rDist)) + (ry / rDist) * sim.mAccel[m] * 0.72;
        let az = sim.mNavGain[m] * vc * (ox * (ry / rDist) - oy * (rx / rDist)) + (rz / rDist) * sim.mAccel[m] * 0.72;
        const al = Math.hypot(ax, ay, az) || 1;
        if (al > sim.mAccel[m]) { const s = sim.mAccel[m] / al; ax *= s; ay *= s; az *= s; }
        sim.mVX[m] += ax * dt; sim.mVY[m] += ay * dt; sim.mVZ[m] += az * dt;
      }
    } else sim.mPhase[m] = 1;

    const nx = x + sim.mVX[m] * dt, ny = y + sim.mVY[m] * dt, nz = z + sim.mVZ[m] * dt;
    sim.mX[m] = nx; sim.mY[m] = ny; sim.mZ[m] = nz;

    // Earliest swept hit among decoy chaff, any enemy ship along segment, and debris.
    q.stamp = nextQueryStamp(sim);
    q.x0 = x; q.y0 = y; q.z0 = z; q.x1 = nx; q.y1 = ny; q.z1 = nz;
    q.team = mTeam; q.r = sim.mBlastR[m];
    q.bestT = 2.0; q.bestKind = 0; q.bestIdx = -1; // 1=chaff, 2=ship, 3=debris
    if (dec >= 0 && sim.cAlive[dec] && sim.mDecoyGen[m] === sim.cGen[dec]) {
      const t = sweepSegmentSphere(x, y, z, nx, ny, nz, sim.cX[dec], sim.cY[dec], sim.cZ[dec], sim.mBlastR[m] + 24);
      if (t >= 0 && t < q.bestT) { q.bestT = t; q.bestKind = 1; q.bestIdx = dec; }
    }
    if (sim.maxGridShipRadius > 0) {
      forEachExpandedCellAlongSegment(x, y, z, nx, ny, nz, sim.maxGridShipRadius + sim.mBlastR[m], gs, visitMissileShip);
    }
    for (let bi = 0; bi < sim.bigShipCount; bi++) {
      const s = sim.bigShipIdx[bi];
      if (!sim.alive[s] || sim.team[s] === mTeam) continue;
      const t = sweepSegmentSphere(x, y, z, nx, ny, nz, sim.px[s], sim.py[s], sim.pz[s], sim.radius[s] + sim.mBlastR[m]);
      if (t >= 0 && (t < q.bestT || (t === q.bestT && (q.bestKind !== 2 || s < q.bestIdx)))) {
        q.bestT = t; q.bestKind = 2; q.bestIdx = s;
      }
    }
    if (sim.activeDebris > 0) {
      forEachExpandedCellAlongSegment(x, y, z, nx, ny, nz, sim.maxDebrisRadius + 10, ds, visitMissileDebris);
    }

    if (q.bestKind === 1) {
      sim.mAlive[m] = 0; sim.activeMissiles--;
    } else if (q.bestKind === 2) {
      applyDamage(sim, q.bestIdx, sim.mDmg[m], 0.25, x, y, z, sim.mOwner[m]);
      sim.mAlive[m] = 0; sim.activeMissiles--;
    } else if (q.bestKind === 3) {
      // Perfectly inelastic merge: add missile mass to debris so linear momentum is conserved.
      const dIdx = q.bestIdx;
      const impMass = MISSILE_MASS;
      const k = impMass / (sim.dMass[dIdx] + impMass);
      sim.dVX[dIdx] += (sim.mVX[m] - sim.dVX[dIdx]) * k;
      sim.dVY[dIdx] += (sim.mVY[m] - sim.dVY[dIdx]) * k;
      sim.dVZ[dIdx] += (sim.mVZ[m] - sim.dVZ[dIdx]) * k;
      sim.dMass[dIdx] += impMass;
      sim.mAlive[m] = 0; sim.activeMissiles--; sim.stats.missileIntercepts++;
    }
  }
}

function updateDebris(sim, dt) {
  const drag = Math.max(0, 1 - sim.cfg.debrisDrag * dt);
  const gs = sim.cfg.gridCellSize;
  const selfLifeLimit = sim.cfg.debrisLife * 0.92;
  const q = _q;
  q.sim = sim;
  for (let d = 0; d < sim.maxDebris; d++) {
    if (!sim.dAlive[d]) continue;
    sim.dLife[d] -= dt;
    if (sim.dLife[d] <= 0) { sim.dAlive[d] = 0; sim.activeDebris--; continue; }
    if (drag !== 1) { sim.dVX[d] *= drag; sim.dVY[d] *= drag; sim.dVZ[d] *= drag; }
    const x0 = sim.dX[d], y0 = sim.dY[d], z0 = sim.dZ[d];
    const x1 = x0 + sim.dVX[d] * dt, y1 = y0 + sim.dVY[d] * dt, z1 = z0 + sim.dVZ[d] * dt;
    sim.dX[d] = x1; sim.dY[d] = y1; sim.dZ[d] = z1;
    sim.dAngle[d] += Math.hypot(sim.dWX[d], sim.dWY[d], sim.dWZ[d]) * dt;
    if (sim.dHeat[d] > 0) sim.dHeat[d] = Math.max(0, sim.dHeat[d] - 0.04 * dt);

    const dR = sim.dRadius[d];
    q.stamp = nextQueryStamp(sim);
    q.x0 = x0; q.y0 = y0; q.z0 = z0; q.x1 = x1; q.y1 = y1; q.z1 = z1;
    q.r = dR; q.origin = sim.dOrigin[d]; q.lifeThreshold = sim.dLife[d] < selfLifeLimit ? 1 : 0;
    q.bestT = 2.0; q.bestIdx = -1;
    if (sim.maxGridShipRadius > 0) {
      forEachExpandedCellAlongSegment(x0, y0, z0, x1, y1, z1, sim.maxGridShipRadius + dR, gs, visitDebrisShip);
    }
    for (let bi = 0; bi < sim.bigShipCount; bi++) {
      const s = sim.bigShipIdx[bi];
      if (!sim.alive[s] || (s === q.origin && q.lifeThreshold <= 0)) continue;
      const t = sweepSegmentSphere(x0, y0, z0, x1, y1, z1, sim.px[s], sim.py[s], sim.pz[s], sim.radius[s] + dR);
      if (t >= 0 && (t < q.bestT || (t === q.bestT && s < q.bestIdx))) {
        q.bestT = t; q.bestIdx = s;
      }
    }

    if (q.bestIdx >= 0) {
      const s = q.bestIdx;
      const hx = x0 + (x1 - x0) * q.bestT, hy = y0 + (y1 - y0) * q.bestT, hz = z0 + (z1 - z0) * q.bestT;
      const dx = hx - sim.px[s], dy = hy - sim.py[s], dz = hz - sim.pz[s];
      const dist = Math.hypot(dx, dy, dz);
      if (dist > EPS) {
        const nx = dx / dist, ny = dy / dist, nz = dz / dist;
        const vn = (sim.dVX[d] - sim.vx[s]) * nx + (sim.dVY[d] - sim.vy[s]) * ny + (sim.dVZ[d] - sim.vz[s]) * nz;
        if (vn < 0) {
          const invMD = 1 / sim.dMass[d], invMS = 1 / sim.tonnes[s];
          const j = -1.42 * vn / (invMD + invMS);
          sim.dVX[d] += j * nx * invMD; sim.dVY[d] += j * ny * invMD; sim.dVZ[d] += j * nz * invMD;
          const minR = sim.radius[s] + dR;
          const push = Math.max(0, minR - dist);
          sim.dX[d] = hx + nx * push; sim.dY[d] = hy + ny * push; sim.dZ[d] = hz + nz * push;
          const kinDmg = Math.min(85, Math.abs(j) * 0.0025);
          if (sim.heroFlag[s] === 1) {
            // Queue impulse + kinetic damage for hero detail sim without mutating hero velocity here.
            applyDamage(sim, s, kinDmg >= 1.5 ? kinDmg : 0, 0.1, hx, hy, hz, sim.dOrigin[d],
              [-j * nx * invMS, -j * ny * invMS, -j * nz * invMS]);
          } else {
            sim.vx[s] -= j * nx * invMS; sim.vy[s] -= j * ny * invMS; sim.vz[s] -= j * nz * invMS;
            if (kinDmg >= 1.5) applyDamage(sim, s, kinDmg, 0.1, hx, hy, hz, sim.dOrigin[d]);
          }
          sim.stats.debrisShipHits++;
        }
      }
    }
  }
}

export function stepScaleBattle(sim, dt = 0.1) {
  const stepDt = clamp(Number.isFinite(dt) && dt > 0 ? dt : 0.1, 0.005, 0.25);
  sim.t += stepDt; sim.steps++;
  rebuildMissileGrid(sim);
  rebuildDebrisGrid(sim);
  updateDivisions(sim, stepDt);
  selectTargetsAndTracking(sim, stepDt);
  updateShipsAndWeapons(sim, stepDt);
  updateChaff(sim, stepDt);
  rebuildShipGrid(sim);
  rebuildChaffGrid(sim);
  updateMissiles(sim, stepDt);
  rebuildMissileGrid(sim);
  updateProjectiles(sim, stepDt);
  updateDebris(sim, stepDt);
  return sim;
}

// Explicit Two-Tier LOD selection: picks up to maxHeroShips priority ships near focusPos
// for promotion to sim.js/collide.js/blast.js full Voronoi fracture & blast occlusion.
export function selectHeroTier(sim, focusPos = null, opts = {}) {
  const tierCap = typeof opts.hardwareTier === 'string' && Object.hasOwn(HERO_TIERS, opts.hardwareTier)
    ? HERO_TIERS[opts.hardwareTier]
    : undefined;
  const rawCap = opts.maxHeroShips ?? opts.maxHero ?? tierCap ?? sim.cfg.maxHeroShips;
  const cap = clamp(Math.floor(Number.isFinite(rawCap) ? rawCap : sim.cfg.maxHeroShips), 0, 64);
  const picked = [];
  if (cap > 0) {
    const rawRad = opts.heroTierRadius ?? opts.radius ?? sim.cfg.heroTierRadius;
    const rad = Number.isFinite(rawRad) && rawRad > 0 ? rawRad : sim.cfg.heroTierRadius;
    const r2 = rad * rad;
    const fIdx0 = sim.flagshipIdx[0];
    const fp = isFiniteV3(focusPos)
      ? focusPos
      : (fIdx0 >= 0 ? [sim.px[fIdx0], sim.py[fIdx0], sim.pz[fIdx0]] : [0, 0, 0]);

    const cands = [];
    for (let i = 0; i < sim.shipCount; i++) {
      if (!sim.alive[i]) continue;
      const dx = sim.px[i] - fp[0], dy = sim.py[i] - fp[1], dz = sim.pz[i] - fp[2];
      const d2 = dx * dx + dy * dy + dz * dz;
      const isPriority = i === sim.flagshipIdx[0] || i === sim.flagshipIdx[1]
        || i === sim.lockedTarget[0] || i === sim.lockedTarget[1];
      if (!isPriority && d2 > r2) continue;
      const dmgUrgency = (1 - sim.hull[i] / Math.max(1, sim.maxHull[i])) * 600;
      const pri = (isPriority ? -1e9 : 0) + (sim.clsId[i] >= 4 ? -1200 : 0) - dmgUrgency + Math.sqrt(d2);
      cands.push({ i, pri });
    }
    cands.sort((a, b) => a.pri - b.pri || a.i - b.i);
    for (let k = 0; k < cands.length && k < cap; k++) picked.push(cands[k].i);
  }
  const nextSet = new Set(picked);
  const applyPendingHits = opts.applyPendingHits !== false;
  for (let i = 0; i < sim.shipCount; i++) {
    if (sim.heroFlag[i] === 1 && !nextSet.has(i)) {
      releaseFromDetailSim(sim, i, { applyPendingHits });
    }
  }
  for (const i of picked) sim.heroFlag[i] = 1;
  return picked;
}

export function promoteToDetailSim(sim, shipIdx, debrisRadius = 450) {
  if (!Number.isInteger(shipIdx) || shipIdx < 0 || shipIdx >= sim.shipCount) {
    return { ok: false, reason: 'Invalid ship index.' };
  }
  const i = shipIdx;
  if (!sim.alive[i]) return { ok: false, reason: 'Ship destroyed.' };
  const sBase = i * 6;
  const px = sim.px[i], py = sim.py[i], pz = sim.pz[i], m = sim.tonnes[i], r2 = debrisRadius * debrisRadius;
  const found = [];
  for (let d = 0; d < sim.maxDebris; d++) {
    if (!sim.dAlive[d]) continue;
    const dx = sim.dX[d] - px, dy = sim.dY[d] - py, dz = sim.dZ[d] - pz;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 <= r2) found.push({ d, d2 });
  }
  found.sort((a, b) => a.d2 - b.d2 || a.d - b.d);
  const nearbyDebris = [];
  const lim = Math.min(64, found.length);
  for (let k = 0; k < lim; k++) {
    const d = found[k].d;
    nearbyDebris.push({
      id: d, mat: sim.dMat[d], p: [sim.dX[d], sim.dY[d], sim.dZ[d]],
      v: [sim.dVX[d], sim.dVY[d], sim.dVZ[d]], w: [sim.dWX[d], sim.dWY[d], sim.dWZ[d]],
      mass: sim.dMass[d], radius: sim.dRadius[d], heat: sim.dHeat[d],
    });
  }
  return {
    ok: true, id: sim.shipIds[i], team: sim.team[i], cls: CLASS_NAMES[sim.clsId[i]],
    crewKind: CREW_KINDS[sim.crewKind[i]], alive: !!sim.alive[i], tonnes: m, radius: sim.radius[i],
    p: [px, py, pz], v: [sim.vx[i], sim.vy[i], sim.vz[i]], a: [sim.ax[i], sim.ay[i], sim.az[i]],
    h: [sim.hx[i], sim.hy[i], sim.hz[i]], u: [sim.ux[i], sim.uy[i], sim.uz[i]],
    momentum: [m * sim.vx[i], m * sim.vy[i], m * sim.vz[i]],
    hull: sim.hull[i], maxHull: sim.maxHull[i], damageFrac: 1 - sim.hull[i] / Math.max(1, sim.maxHull[i]),
    armor: sim.armor[i], heat: sim.heat[i],
    shields: [sim.shield[sBase], sim.shield[sBase + 1], sim.shield[sBase + 2], sim.shield[sBase + 3], sim.shield[sBase + 4], sim.shield[sBase + 5]],
    crewCount: sim.crewCount[i], ammo: sim.ammo[i], missiles: sim.missiles[i], chaff: sim.chaff[i],
    hasVtol: !!sim.hasVtol[i], vtolCooldown: sim.vtolCooldown[i],
    structuralStrain: sim.structuralStrain[i], crewGLoad: sim.crewGLoad[i],
    stationEfficiency: sim.stationEfficiency[i],
    pendingEvade: sim.heroPendingEvade[i] === 1,
    pendingVtol: sim.heroPendingVtol[i] > 0 ? {
      dir: sim.heroPendingVtol[i] === 1 ? 'port'
        : sim.heroPendingVtol[i] === 2 ? 'starboard'
        : sim.heroPendingVtol[i] === 3 ? 'brake'
        : [sim.heroPendingVtolDir[i * 3], sim.heroPendingVtolDir[i * 3 + 1], sim.heroPendingVtolDir[i * 3 + 2]],
      snapDir: [sim.heroPendingVtolDir[i * 3], sim.heroPendingVtolDir[i * 3 + 1], sim.heroPendingVtolDir[i * 3 + 2]],
    } : null,
    manualHeading: sim.flagshipIdx[sim.team[i]] === i && sim.manualHeading[sim.team[i]]
      ? sim.manualHeading[sim.team[i]].slice() : null,
    manualThrust: sim.flagshipIdx[sim.team[i]] === i ? sim.manualThrust[sim.team[i]] : 0,
    nextFireBonus: sim.flagshipIdx[sim.team[i]] === i ? { ...sim.nextFireBonus[sim.team[i]] } : null,
    nearbyDebris,
  };
}

// Hand a ship back from hero-tier ownership to macro simulation, optionally resolving queued hits and impulses.
export function releaseFromDetailSim(sim, shipIdx, opts = {}) {
  if (!Number.isInteger(shipIdx) || shipIdx < 0 || shipIdx >= sim.shipCount) {
    return { ok: false, reason: 'Invalid ship index.' };
  }
  const i = shipIdx;
  const hadPendingEvade = sim.heroPendingEvade[i] === 1;
  const pendingVtolCode = sim.heroPendingVtol[i];
  const pendingVtolDir = pendingVtolCode === 1 ? 'port'
    : pendingVtolCode === 2 ? 'starboard'
    : pendingVtolCode === 3 ? 'brake'
    : pendingVtolCode === 4
      ? [sim.heroPendingVtolDir[i * 3], sim.heroPendingVtolDir[i * 3 + 1], sim.heroPendingVtolDir[i * 3 + 2]]
      : null;
  sim.heroFlag[i] = 0;
  sim.heroPendingEvade[i] = 0;
  sim.heroPendingVtol[i] = 0;
  let appliedHits = 0;
  const apply = opts.applyPendingHits !== false;
  if (sim.heroIncomingHits.length > 0) {
    const keep = [];
    for (const hit of sim.heroIncomingHits) {
      if (hit.targetIdx === i) {
        if (apply && sim.alive[i]) {
          if (isFiniteV3(hit.impulse)) {
            sim.vx[i] += hit.impulse[0]; sim.vy[i] += hit.impulse[1]; sim.vz[i] += hit.impulse[2];
          }
          if (hit.dmg > 0) {
            applyDamage(sim, i, hit.dmg, hit.subBonus, hit.src[0], hit.src[1], hit.src[2], hit.attackerIdx);
          }
          appliedHits++;
        }
      } else {
        keep.push(hit);
      }
    }
    sim.heroIncomingHits = keep;
  }
  let evadeTriggered = false;
  if (hadPendingEvade && apply && sim.alive[i]) {
    evadeTriggered = triggerShipEmergencyEvade(sim, i).ok;
  }
  let vtolTriggered = false;
  if (pendingVtolDir && apply && sim.alive[i]) {
    vtolTriggered = triggerShipVtolSnap(sim, i, pendingVtolDir).ok;
  }
  return {
    ok: true, shipIdx: i, alive: !!sim.alive[i], hero: false, appliedHits,
    evadeTriggered, evadeDropped: hadPendingEvade && !evadeTriggered,
    vtolTriggered, vtolDropped: !!pendingVtolDir && !vtolTriggered,
  };
}

// Sync hero-tier fracture simulation state back into macro SoA pools.
export function syncFromDetailSim(sim, shipIdx, patch = {}) {
  if (!Number.isInteger(shipIdx) || shipIdx < 0 || shipIdx >= sim.shipCount || !patch || typeof patch !== 'object') {
    return { ok: false, reason: 'Invalid ship index or patch.' };
  }
  const i = shipIdx;
  if (!sim.alive[i]) {
    return { ok: false, reason: 'Ship is already destroyed.' };
  }
  if (isFiniteV3(patch.p)) { sim.px[i] = patch.p[0]; sim.py[i] = patch.p[1]; sim.pz[i] = patch.p[2]; }
  if (isFiniteV3(patch.v)) { sim.vx[i] = patch.v[0]; sim.vy[i] = patch.v[1]; sim.vz[i] = patch.v[2]; }
  if (isFiniteV3(patch.a)) { sim.ax[i] = patch.a[0]; sim.ay[i] = patch.a[1]; sim.az[i] = patch.a[2]; }
  let basisChanged = false;
  if (isFiniteV3(patch.h)) {
    const l = Math.hypot(patch.h[0], patch.h[1], patch.h[2]);
    if (l > EPS) { sim.hx[i] = patch.h[0] / l; sim.hy[i] = patch.h[1] / l; sim.hz[i] = patch.h[2] / l; basisChanged = true; }
  }
  if (isFiniteV3(patch.u)) {
    const l = Math.hypot(patch.u[0], patch.u[1], patch.u[2]);
    if (l > EPS) { sim.ux[i] = patch.u[0] / l; sim.uy[i] = patch.u[1] / l; sim.uz[i] = patch.u[2] / l; basisChanged = true; }
  }
  if (basisChanged) orthonormalizeBasis(sim, i);
  if (Array.isArray(patch.shields) && patch.shields.length === 6) {
    const sBase = i * 6;
    for (let f = 0; f < 6; f++) {
      if (Number.isFinite(patch.shields[f])) sim.shield[sBase + f] = clamp(patch.shields[f], 0, sim.shieldMax[sBase + f]);
    }
  }
  if (Number.isFinite(patch.heat)) sim.heat[i] = clamp(patch.heat, 0, sim.maxHeat[i] * 1.4);
  if (Number.isFinite(patch.ammo) && patch.ammo >= 0) sim.ammo[i] = Math.floor(patch.ammo);
  if (Number.isFinite(patch.missiles) && patch.missiles >= 0) sim.missiles[i] = Math.floor(patch.missiles);
  if (Number.isFinite(patch.chaff) && patch.chaff >= 0) sim.chaff[i] = Math.floor(patch.chaff);
  if (Number.isFinite(patch.tonnes) && patch.tonnes > 0) sim.tonnes[i] = Math.min(sim.initTonnes[i], patch.tonnes);
  if (patch.evadeConsumed === true) sim.heroPendingEvade[i] = 0;
  if (patch.vtolConsumed === true) sim.heroPendingVtol[i] = 0;
  if (Number.isFinite(patch.vtolCooldown) && patch.vtolCooldown >= 0) sim.vtolCooldown[i] = patch.vtolCooldown;
  if (Number.isFinite(patch.structuralStrain)) {
    sim.structuralStrain[i] = clamp(patch.structuralStrain, 0, 3);
    if (sim.structuralStrain[i] >= sim.fsCfg.driveFailStrain) sim.driveOk[i] = 0;
  }
  if (patch.driveOk !== undefined) {
    if (!patch.driveOk) sim.driveOk[i] = 0;
    else if (sim.structuralStrain[i] < sim.fsCfg.driveFailStrain) sim.driveOk[i] = 1;
  }
  if (Number.isFinite(patch.hull)) sim.hull[i] = clamp(patch.hull, 0, sim.maxHull[i]);
  if (patch.alive === false || (Number.isFinite(patch.hull) && patch.hull <= 0)) {
    killShip(sim, i, Number.isFinite(patch.killerIdx) ? patch.killerIdx : -1, !!patch.spawnMacroDebris);
  } else if (patch.release === true) {
    releaseFromDetailSim(sim, i, { applyPendingHits: patch.applyPendingHits });
  }
  return { ok: true, shipIdx: i, alive: !!sim.alive[i], hull: sim.hull[i], hero: sim.heroFlag[i] === 1 };
}

// Returns live typed-array references (not copies) for zero-copy rendering reads.
export function exportRenderSnapshot(sim) {
  return {
    t: sim.t, steps: sim.steps,
    activeShips: sim.activeShips, activeProj: sim.activeProj, activeMissiles: sim.activeMissiles,
    activeChaff: sim.activeChaff, activeDebris: sim.activeDebris,
    shieldEventCount: sim.shieldEvents.length,
    spillEventCount: sim.spillEvents.length,
    teamAlive: [sim.teamAlive[0], sim.teamAlive[1]],
    ships: {
      count: sim.shipCount, alive: sim.alive, team: sim.team, clsId: sim.clsId, heroFlag: sim.heroFlag,
      radius: sim.radius, hasVtol: sim.hasVtol, vtolGimbal: sim.vtolGimbal,
      vtolDirX: sim.vtolDirX, vtolDirY: sim.vtolDirY, vtolDirZ: sim.vtolDirZ,
      px: sim.px, py: sim.py, pz: sim.pz, hx: sim.hx, hy: sim.hy, hz: sim.hz,
      ux: sim.ux, uy: sim.uy, uz: sim.uz,
      hull: sim.hull, maxHull: sim.maxHull, shield: sim.shield, shieldMax: sim.shieldMax, heat: sim.heat,
    },
    projectiles: { max: sim.maxProj, alive: sim.pAlive, team: sim.pTeam, kind: sim.pKind, x: sim.pX, y: sim.pY, z: sim.pZ, prevX: sim.pPrevX, prevY: sim.pPrevY, prevZ: sim.pPrevZ },
    missiles: { max: sim.maxMissiles, alive: sim.mAlive, team: sim.mTeam, phase: sim.mPhase, x: sim.mX, y: sim.mY, z: sim.mZ, vx: sim.mVX, vy: sim.mVY, vz: sim.mVZ },
    chaff: { max: sim.maxChaff, alive: sim.cAlive, team: sim.cTeam, x: sim.cX, y: sim.cY, z: sim.cZ, strength: sim.cStrength },
    debris: { max: sim.maxDebris, alive: sim.dAlive, mat: sim.dMat, x: sim.dX, y: sim.dY, z: sim.dZ, angle: sim.dAngle, radius: sim.dRadius, heat: sim.dHeat },
  };
}

export function exportFlagshipHud(sim, team = 0) {
  const t = team === 1 ? 1 : 0;
  const fIdx = sim.flagshipIdx[t];
  if (fIdx < 0) return { ok: false, reason: 'No flagship.' };
  const sBase = fIdx * 6;
  const tgtIdx = sim.lockedTarget[t] >= 0 && sim.alive[sim.lockedTarget[t]] ? sim.lockedTarget[t] : sim.targetIdx[fIdx];
  const lock = tgtIdx >= 0 ? sim.trackLock[fIdx * sim.maxShips + tgtIdx] : 0;
  const threatLock = sim.maxThreatTrack[fIdx];
  const ck = sim.crewKind[fIdx];
  const isUncrewedHighG = ck === CREW_ID.drone || ck === CREW_ID.digital;
  const evasiveReady = !!sim.alive[fIdx] && !sim.crewIncapacitated[fIdx] && !!sim.driveOk[fIdx]
    && (isUncrewedHighG || sim.crewCount[fIdx] > 0) && sim.evadeCooldown[fIdx] <= 0 && threatLock >= sim.fsCfg.evasiveThreshold;
  const readArcs = trackArcMetrics(lock, threatLock, evasiveReady, sim.fsCfg);
  const lead = (tgtIdx >= 0 && sim.alive[tgtIdx])
    ? projectTarget(shipStateSnapshot(sim, fIdx), shipStateSnapshot(sim, tgtIdx), sim.gunSpeed[fIdx] || 3000, lock, sim.fsCfg)
    : null;
  return {
    ok: true, team: t, flagshipId: sim.shipIds[fIdx], alive: !!sim.alive[fIdx],
    label: SOLUTION_LABELS.meterName,
    solutionFound: readArcs.solutionFound,
    statusText: readArcs.statusText,
    hasVtol: !!sim.hasVtol[fIdx],
    vtolCooldown: sim.vtolCooldown[fIdx],
    hull: sim.hull[fIdx], maxHull: sim.maxHull[fIdx],
    shields: [sim.shield[sBase], sim.shield[sBase + 1], sim.shield[sBase + 2], sim.shield[sBase + 3], sim.shield[sBase + 4], sim.shield[sBase + 5]],
    bridgeHealth: sim.bridgeHealth[fIdx], commsHealth: sim.commsHealth[fIdx],
    cradleLinted: sim.cradleLintedTimer[fIdx] > 0, stationEfficiency: sim.stationEfficiency[fIdx],
    lockedTargetIdx: tgtIdx, readArcs, gateRead: readArcs.gateRead,
    projectedLead: lead ? lead.projectedLead : null,
    activeWindow: sim.activeWindow[t],
    divisions: sim.divisions.filter((d) => d.team === t).map((d) => ({
      id: d.id, name: d.name, role: d.role, order: d.order, skill: d.skill, loyalty: d.loyalty,
      commsLink: d.commsLink, pendingTimer: d.pendingTimer, focusTargetIdx: d.focusTargetIdx,
      aliveCount: d.shipIndices.reduce((acc, si) => acc + (sim.alive[si] ? 1 : 0), 0),
    })),
  };
}

const B64_ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function bytesToBase64(u8) {
  let out = '';
  for (let i = 0; i < u8.length; i += 3) {
    const a = u8[i], b = i + 1 < u8.length ? u8[i + 1] : 0, c = i + 2 < u8.length ? u8[i + 2] : 0;
    out += B64_ALPHA[a >> 2] + B64_ALPHA[((a & 3) << 4) | (b >> 4)]
      + (i + 1 < u8.length ? B64_ALPHA[((b & 15) << 2) | (c >> 6)] : '=')
      + (i + 2 < u8.length ? B64_ALPHA[c & 63] : '=');
  }
  return out;
}
const B64_REV = new Int8Array(128).fill(-1);
for (let i = 0; i < B64_ALPHA.length; i++) B64_REV[B64_ALPHA.charCodeAt(i)] = i;
function base64ToBytes(str) {
  if (typeof str !== 'string' || str.length % 4 !== 0) throw new Error('scale-battle: invalid base64 length.');
  const eqIdx = str.indexOf('=');
  if (eqIdx >= 0 && eqIdx < str.length - 2) throw new Error('scale-battle: interior base64 padding.');
  const pad = str.endsWith('==') ? 2 : (str.endsWith('=') ? 1 : 0);
  if (pad === 1 && str[str.length - 2] === '=') throw new Error('scale-battle: invalid base64 padding.');
  const out = new Uint8Array((str.length * 3) / 4 - pad);
  let p = 0;
  for (let i = 0; i < str.length; i += 4) {
    const c0 = str.charCodeAt(i), c1 = str.charCodeAt(i + 1), c2 = str.charCodeAt(i + 2), c3 = str.charCodeAt(i + 3);
    if (c0 >= 128 || c1 >= 128 || c2 >= 128 || c3 >= 128) throw new Error('scale-battle: non-ASCII base64 character.');
    const a = B64_REV[c0], b = B64_REV[c1];
    const isLast = i + 4 === str.length;
    const c = (c2 === 61 && isLast) ? -2 : B64_REV[c2];
    const d = (c3 === 61 && isLast) ? -2 : B64_REV[c3];
    if (a < 0 || b < 0 || c === -1 || d === -1 || (c === -2 && d !== -2)) {
      throw new Error('scale-battle: invalid base64 character.');
    }
    out[p++] = (a << 2) | (b >> 4);
    if (c >= 0) out[p++] = ((b & 15) << 4) | (c >> 2);
    if (d >= 0) out[p++] = ((c & 3) << 6) | d;
  }
  return out;
}

const SERIALIZED_ARRAYS = [
  'alive', 'team', 'clsId', 'isFlagship', 'division', 'role', 'crewKind', 'crewCount',
  'tonnes', 'initTonnes', 'radius', 'sensorRating', 'px', 'py', 'pz', 'vx', 'vy', 'vz', 'ax', 'ay', 'az',
  'hx', 'hy', 'hz', 'ux', 'uy', 'uz', 'maxAccel', 'maxTurn', 'maxSpeed',
  'hull', 'maxHull', 'armor', 'heat', 'maxHeat', 'coolRate', 'bridgeHealth', 'commsHealth',
  'shield', 'shieldMax', 'shieldDelay', 'shieldRegen', 'shieldDelaySec',
  'gunCooldown', 'gunRate', 'gunRange', 'gunSpeed', 'gunDmg',
  'beamCooldown', 'beamRate', 'beamRange', 'beamDmg', 'pdCooldown', 'pdRate', 'pdRange',
  'missileCooldown', 'missileRate', 'missileRange', 'chaffCooldown', 'ammo', 'missiles', 'chaff',
  'targetIdx', 'screenTargetIdx', 'captainSkill', 'predictability',
  'graceTimer', 'evadeGrace', 'evadeCooldown', 'cradleLintedTimer', 'driveHeat',
  'structuralStrain', 'crewGLoad', 'stationEfficiency', 'evadeUses',
  'needsRepair', 'needsMedical', 'crewIncapacitated', 'driveOk',
  'hasVtol', 'vtolCooldown', 'vtolTimer', 'vtolGimbal', 'vtolDirX', 'vtolDirY', 'vtolDirZ',
  'trackLock', 'orderKind', 'orderTargetIdx', 'orderHasPoint', 'orderPoint',
  'pendingOrderKind', 'pendingOrderTimer', 'pendingOrderTargetIdx', 'pendingOrderHasPoint', 'pendingOrderPoint',
  'focusBonus', 'maxThreatTrack', 'maxThreatBy', 'staleThreatTrack', 'staleThreatBy', 'screenCount', 'maxScreenFaced', 'engagedCount', 'heroFlag', 'heroPendingEvade', 'heroPendingVtol', 'heroPendingVtolDir',
  'pAlive', 'pTeam', 'pKind', 'pOwner', 'pX', 'pY', 'pZ', 'pPrevX', 'pPrevY', 'pPrevZ', 'pVX', 'pVY', 'pVZ', 'pDmg', 'pSubPen', 'pRadius', 'pLife',
  'mAlive', 'mTeam', 'mPhase', 'mOwner', 'mTarget', 'mDecoy', 'mDecoyGen', 'mX', 'mY', 'mZ', 'mVX', 'mVY', 'mVZ', 'mAccel', 'mFuel', 'mLife', 'mDmg', 'mBlastR', 'mNavGain',
  'cAlive', 'cTeam', 'cGen', 'cX', 'cY', 'cZ', 'cVX', 'cVY', 'cVZ', 'cLife', 'cStrength',
  'dAlive', 'dMat', 'dOrigin', 'dX', 'dY', 'dZ', 'dVX', 'dVY', 'dVZ', 'dWX', 'dWY', 'dWZ', 'dAngle', 'dMass', 'dRadius', 'dLife', 'dHeat',
];

export function saveScaleBattle(sim) {
  const arrays = {};
  for (const key of SERIALIZED_ARRAYS) {
    const arr = sim[key];
    arrays[key] = bytesToBase64(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength));
  }
  return JSON.stringify({
    v: 1, seed: sim.seed, rngState: sim.rngState, t: sim.t, steps: sim.steps,
    cfg: sim.cfg, fsCfg: sim.fsCfg,
    maxShips: sim.maxShips, maxProj: sim.maxProj, maxMissiles: sim.maxMissiles, maxChaff: sim.maxChaff, maxDebris: sim.maxDebris,
    shipCount: sim.shipCount, projCursor: sim.projCursor, missileCursor: sim.missileCursor, chaffCursor: sim.chaffCursor, debrisCursor: sim.debrisCursor,
    activeShips: sim.activeShips, activeProj: sim.activeProj, activeMissiles: sim.activeMissiles, activeChaff: sim.activeChaff, activeDebris: sim.activeDebris,
    maxShipRadius: sim.maxShipRadius, maxDebrisRadius: sim.maxDebrisRadius,
    heroIncomingHits: sim.heroIncomingHits,
    shieldEvents: sim.shieldEvents,
    spillEvents: sim.spillEvents,
    teamAlive: sim.teamAlive, flagshipIdx: sim.flagshipIdx, commanderSkill: sim.commanderSkill,
    lockedTarget: sim.lockedTarget, manualHeading: sim.manualHeading, manualThrust: sim.manualThrust,
    activeWindow: sim.activeWindow, windowSeq: sim.windowSeq, lastWindowAngle: sim.lastWindowAngle,
    lastSolutionEval: sim.lastSolutionEval, nextFireBonus: sim.nextFireBonus,
    divisions: sim.divisions, shipIds: sim.shipIds, stats: sim.stats, arrays,
  });
}

const isIntIn = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const isFinIn = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
const POS_CFG = ['gridCellSize', 'debrisCellSize', 'debrisLife', 'chaffLife', 'missileBurnSec', 'missileCoastSec', 'missileAccel', 'missileNavGain', 'missileBlastR', 'missileDmg', 'flakSpeed', 'flakRadius', 'flakLife'];
const NONNEG_CFG = ['debrisDrag', 'baseOrderLatency', 'maxOrderLatency', 'commsBreakThreshold', 'focusTrackShareMax'];
const POS_FSCFG = ['driveFailStrain', 'gIncapThreshold', 'evasiveDurationSec', 'sensorRef', 'omegaRef', 'latAccelRef', 'radiusRef', 'flightTimeRef', 'leadMaxTimeSec'];
function validateActiveWindow(win, shipCount) {
  if (win === null || win === undefined) return true;
  if (typeof win !== 'object' || win.ok !== true) return false;
  if (!isFinIn(win.trackLock, 0, 1) || !Number.isFinite(win.wide) || win.wide < 0
    || !Number.isFinite(win.idealT) || win.idealT < 0 || !Number.isFinite(win.end) || win.end < 0
    || !isIntIn(win.n, 1, 64) || !Array.isArray(win.weapons) || win.weapons.length !== win.n
    || !Array.isArray(win.speed) || win.speed.length !== win.n
    || !win.speed.every((v) => Number.isFinite(v) && v >= 0)
    || !win.weapons.every((w) => w && typeof w === 'object' && Number.isFinite(w.harm) && w.harm >= 0 && Number.isFinite(w.speed) && w.speed > 0)) {
    return false;
  }
  const hasZone = win.zone !== undefined;
  const hasAngle = win.windowAngle !== undefined;
  if (hasZone || hasAngle) {
    if (!hasZone || !hasAngle
      || !Number.isFinite(win.zone) || win.zone < 0 || win.zone >= Math.PI * 2
      || !Number.isFinite(win.windowAngle) || win.windowAngle < 0 || win.windowAngle >= Math.PI * 2
      || win.zone !== win.windowAngle) {
      return false;
    }
  }
  if (win.windowSeq !== undefined && (!Number.isSafeInteger(win.windowSeq) || win.windowSeq < 0 || win.windowSeq > 1e9)) {
    return false;
  }
  const c = win.cfg;
  if (!c || typeof c !== 'object'
    || !Number.isFinite(c.windowLeadSec) || c.windowLeadSec < 0
    || !Number.isFinite(c.windowPassSec) || c.windowPassSec <= 0
    || !isIntIn(c.windowPasses, 1, 32)
    || !Number.isFinite(c.windowNarrowPerPass) || c.windowNarrowPerPass < 0
    || !Number.isFinite(c.windowHitBonusMax) || c.windowHitBonusMax < 0
    || !Number.isFinite(c.windowSubsystemBonusMax) || c.windowSubsystemBonusMax < 0) {
    return false;
  }
  if (win.openedAt !== undefined && (!Number.isFinite(win.openedAt) || win.openedAt < 0)) return false;
  if (win.targetIdx !== undefined && !isIntIn(win.targetIdx, -1, shipCount - 1)) return false;
  if (win.consumed !== undefined && typeof win.consumed !== 'boolean') return false;
  return true;
}
export function loadScaleBattle(json) {
  let data;
  try {
    data = typeof json === 'string' ? JSON.parse(json) : json;
  } catch (err) {
    throw new Error(`scale-battle: invalid JSON (${err?.message || String(err)}).`);
  }
  if (!data || typeof data !== 'object' || data.v !== 1 || !data.arrays || typeof data.arrays !== 'object') {
    throw new Error('scale-battle: invalid save payload.');
  }
  if (!isIntIn(data.seed, 0, 0xffffffff) || !isIntIn(data.rngState, 0, 0xffffffff)
    || !Number.isFinite(data.t) || data.t < 0 || !isIntIn(data.steps, 0, 1e9)
    || !isIntIn(data.maxShips, 16, 2048) || !isIntIn(data.maxProj, 64, 32768)
    || !isIntIn(data.maxMissiles, 64, 16384) || !isIntIn(data.maxChaff, 32, 4096)
    || !isIntIn(data.maxDebris, 64, 32768) || !isIntIn(data.shipCount, 0, data.maxShips)) {
    throw new Error('scale-battle: invalid save bounds.');
  }
  if (!isIntIn(data.projCursor, 0, data.maxProj - 1) || !isIntIn(data.missileCursor, 0, data.maxMissiles - 1)
    || !isIntIn(data.chaffCursor, 0, data.maxChaff - 1) || !isIntIn(data.debrisCursor, 0, data.maxDebris - 1)
    || !isIntIn(data.activeShips, 0, data.shipCount) || !isIntIn(data.activeProj, 0, data.maxProj)
    || !isIntIn(data.activeMissiles, 0, data.maxMissiles) || !isIntIn(data.activeChaff, 0, data.maxChaff)
    || !isIntIn(data.activeDebris, 0, data.maxDebris)) {
    throw new Error('scale-battle: invalid save cursors or active counts.');
  }
  if (!data.cfg || typeof data.cfg !== 'object'
    || !(isFinIn(data.cfg.gridCellSize, 20, 1e5)) || !(isFinIn(data.cfg.debrisCellSize, 20, 1e5))
    || !POS_CFG.every((k) => Number.isFinite(data.cfg[k]) && data.cfg[k] > 0)
    || !NONNEG_CFG.every((k) => Number.isFinite(data.cfg[k]) && data.cfg[k] >= 0)
    || !Object.entries(DEFAULTS).every(([k, v]) => (typeof v === 'number' ? Number.isFinite(data.cfg[k]) : true))
    || (data.cfg.hardwareTier !== undefined && (typeof data.cfg.hardwareTier !== 'string' || !Object.hasOwn(HERO_TIERS, data.cfg.hardwareTier)))
    || !isFinIn(data.cfg.flakRadius, 0, 500)
    || !isFinIn(data.cfg.missileBlastR, 0, 1000)
    || !isIntIn(data.cfg.maxHeroShips, 0, 64)
    || !isFinIn(data.cfg.heroTierRadius, 1, 1e6)
    || !isIntIn(data.cfg.debrisKillMin, 0, 128) || !isIntIn(data.cfg.debrisKillMax, data.cfg.debrisKillMin, 256)
    || !isIntIn(data.cfg.maxDebrisPerHit, 0, 64)
    || !isIntIn(data.cfg.maxShieldEvents, 0, 4096)
    || !isIntIn(data.cfg.maxSpillEvents, 0, 4096)) {
    throw new Error('scale-battle: invalid save cfg.');
  }
  if (!data.fsCfg || typeof data.fsCfg !== 'object'
    || !POS_FSCFG.every((k) => Number.isFinite(data.fsCfg[k]) && data.fsCfg[k] > 0)
    || !Object.entries(FS_DEFAULTS).every(([k, v]) => (typeof v === 'number' ? Number.isFinite(data.fsCfg[k]) : typeof data.fsCfg[k] === typeof v))
    || !isFinIn(data.fsCfg.evasiveThreshold, 0, 1) || !isFinIn(data.fsCfg.evasiveLockSlash, 0, 1)) {
    throw new Error('scale-battle: invalid save fsCfg.');
  }
  if (!Array.isArray(data.teamAlive) || data.teamAlive.length !== 2
    || !Array.isArray(data.flagshipIdx) || data.flagshipIdx.length !== 2
    || !Array.isArray(data.commanderSkill) || data.commanderSkill.length !== 2
    || !Array.isArray(data.lockedTarget) || data.lockedTarget.length !== 2
    || !Array.isArray(data.manualHeading) || data.manualHeading.length !== 2
    || !Array.isArray(data.manualThrust) || data.manualThrust.length !== 2
    || !Array.isArray(data.activeWindow) || data.activeWindow.length !== 2
    || !Array.isArray(data.lastSolutionEval) || data.lastSolutionEval.length !== 2
    || !Array.isArray(data.nextFireBonus) || data.nextFireBonus.length !== 2
    || !Array.isArray(data.divisions) || !Array.isArray(data.shipIds)
    || data.shipIds.length !== data.shipCount
    || !data.shipIds.every((id) => typeof id === 'string')
    || !data.stats || typeof data.stats !== 'object') {
    throw new Error('scale-battle: invalid save metadata.');
  }
  for (let t = 0; t < 2; t++) {
    if (!isIntIn(data.teamAlive[t], 0, data.shipCount)
      || !isIntIn(data.flagshipIdx[t], -1, data.shipCount - 1)
      || !isIntIn(data.lockedTarget[t], -1, data.shipCount - 1)
      || !isFinIn(data.commanderSkill[t], 0, 5)
      || !isFinIn(data.manualThrust[t], 0, 1)
      || (data.manualHeading[t] !== null && !isFiniteV3(data.manualHeading[t]))) {
      throw new Error('scale-battle: invalid team metadata.');
    }
    const b = data.nextFireBonus[t];
    if (!b || typeof b !== 'object'
      || !Number.isFinite(b.hitBonus) || !Number.isFinite(b.subsystemPrecisionBonus)
      || !Number.isFinite(b.expiresAt) || typeof b.perfect !== 'boolean'
      || (b.targetIdx !== undefined && !isIntIn(b.targetIdx, -1, data.shipCount - 1))) {
      throw new Error('scale-battle: invalid nextFireBonus metadata.');
    }
  }
  for (const k of Object.keys(makeStats())) {
    if ((k === 'flakIntercepts' || k === 'vtolSnaps') && data.stats[k] === undefined) continue;
    if (!Number.isInteger(data.stats[k]) || data.stats[k] < 0) {
      throw new Error(`scale-battle: invalid stats.${k}.`);
    }
  }
  for (const div of data.divisions) {
    if (!div || typeof div !== 'object' || !isIntIn(div.id, 0, 10000) || (div.team !== 0 && div.team !== 1)
      || typeof div.name !== 'string' || ROLE_ID[div.role] == null || ORDER_ID[div.order] == null
      || !isFinIn(div.skill, 0, 5) || !isFinIn(div.loyalty, 0, 1) || !isFinIn(div.initiative, 0, 1)
      || !isFinIn(div.commsLink, 0, 1) || !Number.isFinite(div.pendingTimer) || div.pendingTimer < 0
      || (div.targetIdx !== undefined && !isIntIn(div.targetIdx, -1, data.shipCount - 1))
      || (div.focusTargetIdx !== undefined && !isIntIn(div.focusTargetIdx, -1, data.shipCount - 1))
      || !Array.isArray(div.shipIndices) || !isFiniteV3(div.point)
      || !div.shipIndices.every((si) => isIntIn(si, 0, data.shipCount - 1))) {
      throw new Error('scale-battle: invalid division metadata.');
    }
    if (div.pendingOrder !== null && div.pendingOrder !== undefined) {
      const po = div.pendingOrder;
      const expectedOid = po && typeof po === 'object' ? ORDER_ID[po.order] : undefined;
      if (typeof po !== 'object' || expectedOid == null
        || (po.oid !== undefined && po.oid !== expectedOid)
        || !isIntIn(po.targetIdx, -1, data.shipCount - 1) || !isFiniteV3(po.point)) {
        throw new Error('scale-battle: invalid division pendingOrder.');
      }
    }
  }
  for (let t = 0; t < 2; t++) {
    if (!validateActiveWindow(data.activeWindow[t], data.shipCount)) {
      throw new Error(`scale-battle: invalid activeWindow[${t}].`);
    }
    const ev = data.lastSolutionEval[t];
    if (ev !== null && ev !== undefined && (typeof ev !== 'object' || typeof ev.ok !== 'boolean')) {
      throw new Error(`scale-battle: invalid lastSolutionEval[${t}].`);
    }
  }
  if (data.windowSeq !== undefined) {
    if (!Array.isArray(data.windowSeq) || data.windowSeq.length !== 2
      || !data.windowSeq.every((v) => Number.isSafeInteger(v) && v >= 0 && v <= 1e9)) {
      throw new Error('scale-battle: invalid windowSeq.');
    }
  }
  if (data.lastWindowAngle !== undefined) {
    if (!Array.isArray(data.lastWindowAngle) || data.lastWindowAngle.length !== 2
      || !data.lastWindowAngle.every((v) => v === null || (Number.isFinite(v) && v >= 0 && v < Math.PI * 2))) {
      throw new Error('scale-battle: invalid lastWindowAngle.');
    }
  }
  for (let t = 0; t < 2; t++) {
    const win = data.activeWindow[t];
    if (!win) continue;
    if (win.zone !== undefined && data.lastWindowAngle !== undefined && data.lastWindowAngle[t] !== win.zone) {
      throw new Error(`scale-battle: activeWindow[${t}].zone disagrees with lastWindowAngle[${t}].`);
    }
    if (win.windowSeq !== undefined && data.windowSeq !== undefined && data.windowSeq[t] !== win.windowSeq) {
      throw new Error(`scale-battle: activeWindow[${t}].windowSeq disagrees with windowSeq[${t}].`);
    }
  }
  if (data.heroIncomingHits !== undefined) {
    if (!Array.isArray(data.heroIncomingHits)) throw new Error('scale-battle: invalid heroIncomingHits.');
    for (const h of data.heroIncomingHits) {
      if (!h || typeof h !== 'object' || !isIntIn(h.targetIdx, 0, data.shipCount - 1)
        || !Number.isFinite(h.dmg) || h.dmg < 0 || !Number.isFinite(h.subBonus) || !isFiniteV3(h.src)
        || (h.attackerIdx !== undefined && !isIntIn(h.attackerIdx, -1, data.shipCount - 1))
        || (h.t !== undefined && (!Number.isFinite(h.t) || h.t < 0))
        || (h.impulse !== undefined && !isFiniteV3(h.impulse))) {
        throw new Error('scale-battle: invalid heroIncomingHits entry.');
      }
    }
  }
  if (data.shieldEvents !== undefined) {
    if (!Array.isArray(data.shieldEvents) || data.shieldEvents.length > data.cfg.maxShieldEvents) {
      throw new Error('scale-battle: invalid shieldEvents.');
    }
    for (const ev of data.shieldEvents) {
      if (!ev || typeof ev !== 'object' || !Number.isFinite(ev.t) || ev.t < 0
        || !isIntIn(ev.targetIdx, 0, data.shipCount - 1)
        || !isIntIn(ev.attackerIdx, -1, data.shipCount - 1)
        || !isIntIn(ev.arc, 0, 5)
        || !isFiniteV3(ev.normal)
        || !Number.isFinite(ev.energy) || ev.energy < 0
        || !isFinIn(ev.load, 0, 1)
        || typeof ev.broke !== 'boolean') {
        throw new Error('scale-battle: invalid shieldEvents entry.');
      }
    }
  }
  if (data.spillEvents !== undefined) {
    if (!Array.isArray(data.spillEvents) || data.spillEvents.length > data.cfg.maxSpillEvents) {
      throw new Error('scale-battle: invalid spillEvents.');
    }
    for (const ev of data.spillEvents) {
      if (!ev || typeof ev !== 'object' || !Number.isFinite(ev.t) || ev.t < 0
        || !isIntIn(ev.shipIdx, 0, data.shipCount - 1)
        || (ev.team !== 0 && ev.team !== 1)
        || !isIntIn(ev.crewKind, 0, 3)
        || !isIntIn(ev.count, 1, 1e6)
        || !isIntIn(ev.suited, 0, ev.count)
        || !isIntIn(ev.alive, 0, ev.count)
        || !isFiniteV3(ev.p) || !isFiniteV3(ev.v) || !isFiniteV3(ev.dir)
        || !Number.isFinite(ev.radius) || ev.radius < 0
        || typeof ev.fatal !== 'boolean') {
        throw new Error('scale-battle: invalid spillEvents entry.');
      }
    }
  }
  const sim = createScaleBattle({
    seed: data.seed, maxShips: data.maxShips, maxProj: data.maxProj,
    maxMissiles: data.maxMissiles, maxChaff: data.maxChaff, maxDebris: data.maxDebris,
    settings: data.cfg, fsSettings: data.fsCfg,
  });
  for (const key of SERIALIZED_ARRAYS) {
    const raw = base64ToBytes(data.arrays[key]);
    const dst = sim[key];
    if (raw.byteLength !== dst.byteLength) {
      throw new Error(`scale-battle: buffer length mismatch for ${key}.`);
    }
    new Uint8Array(dst.buffer, dst.byteOffset, dst.byteLength).set(raw);
    if (dst instanceof Float32Array || dst instanceof Float64Array) {
      for (let k = 0; k < dst.length; k++) {
        if (!Number.isFinite(dst[k])) {
          throw new Error(`scale-battle: non-finite float in ${key}[${k}].`);
        }
      }
    }
  }

  // Reconcile active counts, index arrays, enum bounds, and physical scalar ranges.
  const MAX_POS = 1e8, MAX_VEL = 1e6;
  const maxDiv = data.divisions.length - 1;
  let sumShips = 0, sumT0 = 0, sumT1 = 0, maxSR = 0;
  for (let i = 0; i < data.shipCount; i++) {
    if (sim.alive[i] > 1 || sim.team[i] > 1 || sim.clsId[i] > 6 || sim.crewKind[i] > 3
      || sim.orderKind[i] > 6 || sim.pendingOrderKind[i] > 6 || sim.role[i] > 5 || sim.heroFlag[i] > 1 || sim.heroPendingEvade[i] > 1 || sim.heroPendingVtol[i] > 4
      || sim.isFlagship[i] > 1 || sim.needsRepair[i] > 1 || sim.needsMedical[i] > 1
      || sim.crewIncapacitated[i] > 1 || sim.driveOk[i] > 1 || sim.hasVtol[i] > 1
      || sim.orderHasPoint[i] > 1 || sim.pendingOrderHasPoint[i] > 1) {
      throw new Error(`scale-battle: invalid ship enum at ${i}.`);
    }
    if (!isIntIn(sim.division[i], -1, maxDiv)
      || !isIntIn(sim.targetIdx[i], -1, data.shipCount - 1)
      || !isIntIn(sim.screenTargetIdx[i], -1, data.shipCount - 1)
      || !isIntIn(sim.orderTargetIdx[i], -1, data.shipCount - 1)
      || !isIntIn(sim.pendingOrderTargetIdx[i], -1, data.shipCount - 1)
      || !isIntIn(sim.maxThreatBy[i], -1, data.shipCount - 1)
      || !isIntIn(sim.staleThreatBy[i], -1, data.shipCount - 1)) {
      throw new Error(`scale-battle: invalid ship index array at ${i}.`);
    }
    if (!isFinIn(sim.px[i], -MAX_POS, MAX_POS) || !isFinIn(sim.py[i], -MAX_POS, MAX_POS) || !isFinIn(sim.pz[i], -MAX_POS, MAX_POS)
      || !isFinIn(sim.vx[i], -MAX_VEL, MAX_VEL) || !isFinIn(sim.vy[i], -MAX_VEL, MAX_VEL) || !isFinIn(sim.vz[i], -MAX_VEL, MAX_VEL)
      || !isFinIn(sim.ax[i], -MAX_VEL, MAX_VEL) || !isFinIn(sim.ay[i], -MAX_VEL, MAX_VEL) || !isFinIn(sim.az[i], -MAX_VEL, MAX_VEL)
      || sim.tonnes[i] <= 0 || sim.initTonnes[i] <= 0
      || sim.radius[i] <= 0 || sim.radius[i] > 5000
      || sim.sensorRating[i] <= 0
      || sim.maxAccel[i] <= 0 || sim.maxTurn[i] < 0 || sim.maxSpeed[i] <= 0
      || sim.hull[i] < 0 || sim.maxHull[i] <= 0 || sim.armor[i] < 0
      || sim.heat[i] < 0 || sim.maxHeat[i] <= 0 || sim.coolRate[i] < 0
      || !isFinIn(sim.bridgeHealth[i], 0, 1) || !isFinIn(sim.commsHealth[i], 0, 1)
      || sim.shieldRegen[i] < 0 || sim.shieldDelaySec[i] < 0
      || sim.gunRate[i] < 0 || sim.gunRange[i] < 0 || sim.gunSpeed[i] < 0 || sim.gunDmg[i] < 0
      || sim.beamRate[i] < 0 || sim.beamRange[i] < 0 || sim.beamDmg[i] < 0
      || sim.pdRate[i] < 0 || sim.pdRange[i] < 0
      || sim.missileRate[i] < 0 || sim.missileRange[i] < 0
      || sim.vtolCooldown[i] < 0 || sim.vtolTimer[i] < 0 || !isFinIn(sim.vtolGimbal[i], 0, 1)
      || !isFinIn(sim.captainSkill[i], 0, 5) || !isFinIn(sim.predictability[i], 0, 1)
      || !isFinIn(sim.stationEfficiency[i], 0.25, 1)
      || !isFinIn(sim.structuralStrain[i], 0, 3) || !isFinIn(sim.crewGLoad[i], 0, 3)
      || !isFinIn(sim.maxThreatTrack[i], 0, 1) || !isFinIn(sim.staleThreatTrack[i], 0, 1)) {
      throw new Error(`scale-battle: invalid ship scalar at ${i}.`);
    }
    for (let f = 0; f < 6; f++) {
      if (sim.shield[i * 6 + f] < 0 || sim.shieldMax[i * 6 + f] < 0 || sim.shieldDelay[i * 6 + f] < 0) {
        throw new Error(`scale-battle: invalid shield at ${i}:${f}.`);
      }
    }
    const row = i * data.maxShips;
    for (let j = 0; j < data.shipCount; j++) {
      if (!isFinIn(sim.trackLock[row + j], 0, 1)) {
        throw new Error(`scale-battle: invalid trackLock at ${i},${j}.`);
      }
    }
    if (sim.radius[i] > maxSR) maxSR = sim.radius[i];
    if (sim.alive[i]) { sumShips++; if (sim.team[i] === 0) sumT0++; else sumT1++; }
  }
  let sumP = 0;
  for (let i = 0; i < data.maxProj; i++) {
    if (sim.pAlive[i] > 1) throw new Error(`scale-battle: invalid pAlive at ${i}.`);
    if (sim.pAlive[i]) {
      if (sim.pTeam[i] > 1 || sim.pKind[i] > 2
        || !isIntIn(sim.pOwner[i], -1, data.shipCount - 1)
        || !isFinIn(sim.pX[i], -MAX_POS, MAX_POS) || !isFinIn(sim.pY[i], -MAX_POS, MAX_POS) || !isFinIn(sim.pZ[i], -MAX_POS, MAX_POS)
        || !isFinIn(sim.pVX[i], -MAX_VEL, MAX_VEL) || !isFinIn(sim.pVY[i], -MAX_VEL, MAX_VEL) || !isFinIn(sim.pVZ[i], -MAX_VEL, MAX_VEL)
        || sim.pDmg[i] < 0 || !isFinIn(sim.pSubPen[i], 0, 1) || !isFinIn(sim.pRadius[i], 0, 500)) {
        throw new Error(`scale-battle: invalid active projectile at ${i}.`);
      }
      sumP++;
    }
  }
  let sumM = 0;
  for (let i = 0; i < data.maxMissiles; i++) {
    if (sim.mAlive[i] > 1) throw new Error(`scale-battle: invalid mAlive at ${i}.`);
    if (sim.mAlive[i]) {
      if (sim.mTeam[i] > 1 || sim.mPhase[i] > 1
        || !isIntIn(sim.mOwner[i], -1, data.shipCount - 1)
        || !isIntIn(sim.mTarget[i], -1, data.shipCount - 1)
        || !isIntIn(sim.mDecoy[i], -1, data.maxChaff - 1)
        || !isFinIn(sim.mX[i], -MAX_POS, MAX_POS) || !isFinIn(sim.mY[i], -MAX_POS, MAX_POS) || !isFinIn(sim.mZ[i], -MAX_POS, MAX_POS)
        || !isFinIn(sim.mVX[i], -MAX_VEL, MAX_VEL) || !isFinIn(sim.mVY[i], -MAX_VEL, MAX_VEL) || !isFinIn(sim.mVZ[i], -MAX_VEL, MAX_VEL)
        || sim.mAccel[i] < 0 || !isFinIn(sim.mBlastR[i], 0, 1000) || sim.mNavGain[i] < 0 || sim.mDmg[i] < 0) {
        throw new Error(`scale-battle: invalid active missile at ${i}.`);
      }
      sumM++;
    }
  }
  let sumC = 0;
  for (let i = 0; i < data.maxChaff; i++) {
    if (sim.cAlive[i] > 1) throw new Error(`scale-battle: invalid cAlive at ${i}.`);
    if (sim.cAlive[i]) {
      if (sim.cTeam[i] > 1
        || !isFinIn(sim.cX[i], -MAX_POS, MAX_POS) || !isFinIn(sim.cY[i], -MAX_POS, MAX_POS) || !isFinIn(sim.cZ[i], -MAX_POS, MAX_POS)
        || !isFinIn(sim.cVX[i], -MAX_VEL, MAX_VEL) || !isFinIn(sim.cVY[i], -MAX_VEL, MAX_VEL) || !isFinIn(sim.cVZ[i], -MAX_VEL, MAX_VEL)
        || !isFinIn(sim.cStrength[i], 0, 1)) {
        throw new Error(`scale-battle: invalid active chaff at ${i}.`);
      }
      sumC++;
    }
  }
  let sumD = 0, maxDR = 24;
  for (let i = 0; i < data.maxDebris; i++) {
    if (sim.dAlive[i] > 1) throw new Error(`scale-battle: invalid dAlive at ${i}.`);
    if (sim.dAlive[i]) {
      if (!isIntIn(sim.dOrigin[i], -1, data.shipCount - 1)
        || !isFinIn(sim.dX[i], -MAX_POS, MAX_POS) || !isFinIn(sim.dY[i], -MAX_POS, MAX_POS) || !isFinIn(sim.dZ[i], -MAX_POS, MAX_POS)
        || !isFinIn(sim.dVX[i], -MAX_VEL, MAX_VEL) || !isFinIn(sim.dVY[i], -MAX_VEL, MAX_VEL) || !isFinIn(sim.dVZ[i], -MAX_VEL, MAX_VEL)
        || sim.dMass[i] <= 0 || sim.dRadius[i] <= 0 || sim.dRadius[i] > 2000 || sim.dHeat[i] < 0) {
        throw new Error(`scale-battle: invalid active debris at ${i}.`);
      }
      if (sim.dRadius[i] > maxDR) maxDR = sim.dRadius[i];
      sumD++;
    }
  }
  if (sumShips !== data.activeShips || sumT0 !== data.teamAlive[0] || sumT1 !== data.teamAlive[1]
    || sumP !== data.activeProj || sumM !== data.activeMissiles || sumC !== data.activeChaff || sumD !== data.activeDebris) {
    throw new Error('scale-battle: active count mismatch with alive arrays.');
  }

  if (data.maxShipRadius !== undefined && !isFinIn(data.maxShipRadius, maxSR, 5000)) {
    throw new Error('scale-battle: invalid maxShipRadius.');
  }
  if (data.maxDebrisRadius !== undefined && !isFinIn(data.maxDebrisRadius, maxDR, 2000)) {
    throw new Error('scale-battle: invalid maxDebrisRadius.');
  }
  sim.maxShipRadius = data.maxShipRadius !== undefined ? data.maxShipRadius : maxSR;
  sim.maxDebrisRadius = data.maxDebrisRadius !== undefined ? data.maxDebrisRadius : maxDR;
  sim.rngState = data.rngState >>> 0;
  sim.t = data.t; sim.steps = data.steps; sim.shipCount = data.shipCount;
  sim.projCursor = data.projCursor; sim.missileCursor = data.missileCursor;
  sim.chaffCursor = data.chaffCursor; sim.debrisCursor = data.debrisCursor;
  sim.activeShips = data.activeShips; sim.activeProj = data.activeProj;
  sim.activeMissiles = data.activeMissiles; sim.activeChaff = data.activeChaff; sim.activeDebris = data.activeDebris;
  sim.heroIncomingHits = Array.isArray(data.heroIncomingHits) ? JSON.parse(JSON.stringify(data.heroIncomingHits)) : [];
  sim.shieldEvents = Array.isArray(data.shieldEvents) ? JSON.parse(JSON.stringify(data.shieldEvents)) : [];
  sim.spillEvents = Array.isArray(data.spillEvents) ? JSON.parse(JSON.stringify(data.spillEvents)) : [];
  sim.teamAlive = data.teamAlive.slice(); sim.flagshipIdx = data.flagshipIdx.slice();
  sim.commanderSkill = data.commanderSkill.slice(); sim.lockedTarget = data.lockedTarget.slice();
  sim.manualHeading = data.manualHeading.map((h) => (isFiniteV3(h) ? h.slice() : null));
  sim.manualThrust = data.manualThrust.slice();
  sim.activeWindow = data.activeWindow.map((w) => (w ? JSON.parse(JSON.stringify(w)) : null));
  sim.windowSeq = Array.isArray(data.windowSeq) ? data.windowSeq.slice() : [0, 0];
  sim.lastWindowAngle = Array.isArray(data.lastWindowAngle) ? data.lastWindowAngle.slice() : [null, null];
  for (let t = 0; t < 2; t++) {
    const w = sim.activeWindow[t];
    if (!w) continue;
    if (w.zone === undefined && w.windowAngle === undefined) {
      w.zone = 0;
      w.windowAngle = 0;
    }
    if (sim.lastWindowAngle[t] === null) sim.lastWindowAngle[t] = w.zone;
    if (w.windowSeq !== undefined && sim.windowSeq[t] < w.windowSeq) sim.windowSeq[t] = w.windowSeq;
  }
  sim.lastSolutionEval = data.lastSolutionEval.map((e) => (e ? JSON.parse(JSON.stringify(e)) : null));
  sim.nextFireBonus = data.nextFireBonus.map((b) => ({
    hitBonus: b.hitBonus, subsystemPrecisionBonus: b.subsystemPrecisionBonus,
    perfect: b.perfect, expiresAt: b.expiresAt, targetIdx: b.targetIdx ?? -1,
  }));
  sim.divisions = data.divisions.map((d) => ({
    ...d,
    shipIndices: d.shipIndices.slice(),
    point: d.point.slice(),
    pendingOrder: d.pendingOrder
      ? {
        order: d.pendingOrder.order,
        oid: ORDER_ID[d.pendingOrder.order],
        targetIdx: d.pendingOrder.targetIdx,
        hasPoint: !!d.pendingOrder.hasPoint,
        point: d.pendingOrder.point.slice(),
      }
      : null,
  }));
  sim.shipIds = data.shipIds.slice();
  sim.stats = { ...makeStats(), ...data.stats };
  rebuildShipGrid(sim);
  return sim;
}
