// Real 3D module damage, per-side armor, ray-through-hull penetration, reactor kill protection, and Ace AI module targeting.
// Pure rules: zero DOM, zero Three.js. Single source of module coordinates: hull-data.js.
// Ray evaluation order (strict): 1. Shield on that side -> 2. Armor of that side -> 3. Real 3D modules along the ray.
// Reactor kill rule: a reactor hit kills the ship ONLY when both the shield AND the armor of that side are gone.
import { HULLS } from './hull-data.js';
import { dot, cross, len, unit } from './duel-law.js';
import { SIDES } from './lock-walls.js';

export const ARMOR_SIDES = ['bow', 'stern', 'port', 'star', 'dorsal', 'ventral'];
export const SIDE_DIR = {
  bow: [1, 0, 0], stern: [-1, 0, 0], star: [0, 0, 1], port: [0, 0, -1], dorsal: [0, 1, 0], ventral: [0, -1, 0],
};
export const ROLES = ['reactor', 'engines', 'folder', 'sensors', 'shield', 'radiators', 'guns', 'missiles'];
export const ROLE_LABELS = {
  reactor: 'RCT', engines: 'ENG', folder: 'FLD', sensors: 'SNS',
  shield: 'SHD', radiators: 'RAD', guns: 'GUN', missiles: 'MSL', aux: 'AUX',
};
export const ROLE_NAMES = {
  reactor: 'Reactor', engines: 'Engines', folder: 'Folder', sensors: 'Sensors',
  shield: 'Shield gen', radiators: 'Radiators', guns: 'Weapons', missiles: 'Missiles', aux: 'Structure',
};

// Map hull-data.js place kinds to functional combat roles
const PLACE_TO_ROLE = {
  reactor: 'reactor',
  engine: 'engines',
  folder: 'folder',
  sensor: 'sensors',
  shield: 'shield',
  radiator: 'radiators',
  railgun: 'guns',
  beam: 'guns',
  'point defence': 'guns',
  thrower: 'guns',
  cutter: 'guns',
  missiles: 'missiles',
};

export const ARMOR_SIDE_MULT = { bow: 1.2, port: 1.0, star: 1.0, dorsal: 0.95, ventral: 0.95, stern: 0.75 };
const SIZE_WEIGHT = { S: 0.7, M: 1.0, L: 1.35, XL: 1.8, '?': 0.9 };
const ROLE_HP_MULT = {
  reactor: 0.42, folder: 0.38, engines: 0.28, shield: 0.26,
  guns: 0.24, radiators: 0.24, sensors: 0.22, missiles: 0.24, aux: 0.20,
};

// Output multipliers per module state: 0 = intact (100%), 1 = damaged (slower/weaker), 2 = destroyed (silent)
export const MOD_OUTPUT = [1.0, 0.45, 0.0];
export const ACE_MIN_LEVEL = 7; // gunners Lv >= 7, veteran crews, and ace factions actively aim at player modules
export const SELF_CLOSING_FLEETS = new Set(['nmb', 'uic']); // shifting armor plates close breached sides while plates remain

const COS_52 = Math.cos(52 * Math.PI / 180);
const ELEV_Y = 0.72; // |y| > 0.72 (~46 deg above/below plane) hits dorsal or ventral armor

// Cache hull-data.js variants keyed by camelCase model id (e.g. 'exuPship2')
const HULL_INDEX = (() => {
  const map = new Map();
  for (const h of HULLS) {
    for (const sh of h.ships || []) {
      const model = `${h.faction}${sh.set}${sh.key}`;
      if (map.has(model) && sh.again) continue;
      map.set(model, {
        id: h.id, faction: h.faction, size: h.size,
        name: sh.name, len: sh.len || 300, unit: sh.unit || 1,
        places: sh.places || [],
      });
    }
  }
  return map;
})();

export function normalizeModelKey(model) {
  return String(model || '').replace(/-/g, '');
}

export function hullModulesOf(model) {
  const key = normalizeModelKey(model);
  return HULL_INDEX.get(key) || null;
}

export function roleOfPlace(kind) {
  return PLACE_TO_ROLE[kind] || 'aux';
}

// Determine which of the 6 hull armor faces an incoming ray strikes.
// incomingFrom: ship-local unit vector pointing FROM target center TOWARD shooter (+x bow, +y dorsal, +z starboard).
export function armorSideOf(incomingFrom) {
  if (!incomingFrom) return 'bow';
  const l = Math.hypot(incomingFrom[0], incomingFrom[1], incomingFrom[2]) || 1;
  const x = incomingFrom[0] / l, y = incomingFrom[1] / l, z = incomingFrom[2] / l;
  if (y > ELEV_Y) return 'dorsal';
  if (y < -ELEV_Y) return 'ventral';
  if (x > COS_52) return 'bow';
  if (x < -COS_52) return 'stern';
  return z >= 0 ? 'star' : 'port';
}

// Map a 6-face armor side to the corresponding 4-wall horizontal shield sector ('bow' | 'stern' | 'port' | 'star').
export function shieldSideOf(armorSide, incomingFrom = [1, 0, 0]) {
  if (SIDES.includes(armorSide)) return armorSide;
  const x = incomingFrom?.[0] ?? 1, z = incomingFrom?.[2] ?? 0;
  if (Math.abs(x) >= Math.abs(z)) return x >= 0 ? 'bow' : 'stern';
  return z >= 0 ? 'star' : 'port';
}

// Current active shield strength protecting `armorSide` at fight time `t`.
export function shieldStandingOnSide(ship, armorSide, incomingFrom = [1, 0, 0], t = 0, what = 'slug') {
  if (!ship) return 0;
  const wSide = shieldSideOf(armorSide, incomingFrom);
  // Single forward-arc modular emitter covers only bow (except missiles/torpedoes which lock onto forward profile)
  const covers = !(ship.shieldKind === 'modular' && !ship.walls && !ship.round && wSide !== 'bow' && what !== 'missile' && what !== 'torpedo');
  if (!covers) return 0;
  if (ship.walls) {
    const inner = t < (ship.downs?.[wSide] || 0) ? 0 : Math.max(0, ship.walls[wSide] || 0);
    const outer = ship.outerWalls && t >= (ship.outerDowns?.[wSide] || 0) ? Math.max(0, ship.outerWalls[wSide] || 0) : 0;
    return inner + outer;
  }
  const inner = t < (ship.down || 0) ? 0 : Math.max(0, ship.layers === 2 ? (ship.inner || 0) : (ship.sh || 0));
  const outer = ship.layers === 2 && t >= (ship.outerDown || 0) ? Math.max(0, ship.outer || 0) : 0;
  return inner + outer;
}

// Initialize per-ship real 3D module layout and 6-side armor from hull-data.js (never shared between ships).
export function initShipModules(ship) {
  const hull = hullModulesOf(ship.model);
  const baseLen = hull?.len || ship.len || 600;
  const targetLen = ship.len || baseLen;
  const scale = (hull?.unit || 1) * (baseLen > 0 ? targetLen / baseLen : 1);
  const full = Math.max(40, ship.full || ship.hull || 150);
  const fleet = hull?.faction || ship.fleet || String(ship.model || '').slice(0, 3) || 'exu';

  const mods = [];
  let minX = -targetLen * 0.45, maxX = targetLen * 0.45;
  let minY = -targetLen * 0.10, maxY = targetLen * 0.10;
  let minZ = -targetLen * 0.12, maxZ = targetLen * 0.12;

  if (hull?.places?.length) {
    for (const place of hull.places) {
      const [kind, size, look, count, spots] = place;
      const role = roleOfPlace(kind);
      const sw = SIZE_WEIGHT[size] ?? 1.0;
      const mult = ROLE_HP_MULT[role] ?? 0.22;
      const validSpots = Array.isArray(spots) && spots.length ? spots : null;
      if (!validSpots) continue;
      // Split role HP sensibly across redundant spots so multi-engine or multi-turret hulls degrade realistically
      const spotCount = Math.max(1, validSpots.length);
      const perSpotFactor = role === 'reactor' || role === 'folder' ? 1 : (1 / Math.pow(spotCount, 0.42));
      for (let i = 0; i < validSpots.length; i++) {
        const sp = validSpots[i];
        const px = sp[0] * scale, py = sp[1] * scale, pz = sp[2] * scale;
        const r = Math.max(targetLen * 0.018, (sp[3] || 2) * scale);
        const modIdx = sp[4] ?? -1;
        minX = Math.min(minX, px - r); maxX = Math.max(maxX, px + r);
        minY = Math.min(minY, py - r); maxY = Math.max(maxY, py + r);
        minZ = Math.min(minZ, pz - r); maxZ = Math.max(maxZ, pz + r);
        const maxHp = Math.max(6, Math.round(full * mult * sw * perSpotFactor));
        mods.push({
          id: mods.length,
          kind, role, size, look: look || '-',
          p: [px, py, pz],
          r,
          modIdx,
          hp: maxHp,
          maxHp,
          state: 0, // 0 = intact, 1 = damaged, 2 = destroyed (silent)
          deep: role === 'reactor' || role === 'folder',
          hitCount: 0,
          gunIndices: [],
        });
      }
    }
  }

  // Ensure every warship has core functional modules even on the few hulls lacking an explicit reactor/engine spot
  const ensureRole = (role, kind, pos, fracR) => {
    if (mods.some((m) => m.role === role)) return;
    const r = Math.max(4, targetLen * fracR);
    const maxHp = Math.max(10, Math.round(full * (ROLE_HP_MULT[role] || 0.25)));
    mods.push({
      id: mods.length, kind, role, size: 'M', look: '-',
      p: pos, r, modIdx: -1, hp: maxHp, maxHp, state: 0,
      deep: role === 'reactor' || role === 'folder', hitCount: 0, gunIndices: [],
    });
  };
  ensureRole('reactor', 'reactor', [-targetLen * 0.20, 0, 0], 0.045);
  ensureRole('engines', 'engine', [-targetLen * 0.44, 0, 0], 0.045);
  ensureRole('sensors', 'sensor', [targetLen * 0.22, targetLen * 0.05, 0], 0.032);
  if (ship.real?.guns?.some((g) => g.kind !== 'guard')) {
    ensureRole('guns', 'railgun', [targetLen * 0.08, targetLen * 0.05, 0], 0.036);
  }

  // Link weapon modules to nearest real counted guns in ship.real.guns (from gun-list.js)
  if (ship.real?.guns?.length) {
    const gunMods = mods.filter((m) => m.role === 'guns');
    if (gunMods.length) {
      for (const g of ship.real.guns) {
        if (g.kind === 'guard') continue;
        let best = gunMods[0], bestD = Infinity;
        for (const m of gunMods) {
          const dx = m.p[0] - g.p[0], dy = m.p[1] - g.p[1], dz = m.p[2] - g.p[2];
          const d = dx * dx + dy * dy + dz * dz;
          if (d < bestD) { bestD = d; best = m; }
        }
        best.gunIndices.push(g.idx);
      }
    }
  }

  const box = {
    minX, maxX, minY, maxY, minZ, maxZ,
    hx: Math.max(10, (maxX - minX) * 0.5),
    hy: Math.max(4, (maxY - minY) * 0.5),
    hz: Math.max(4, (maxZ - minZ) * 0.5),
    cx: (minX + maxX) * 0.5,
    cy: (minY + maxY) * 0.5,
    cz: (minZ + maxZ) * 0.5,
  };

  // Per-ship 6-side armor integrity (distinct per side, never shared between ships)
  const baseArmor = Math.max(12, Math.round(full * 0.22 * (fleet === 'mma' ? 0.85 : 1)));
  const armor = {};
  for (const side of ARMOR_SIDES) {
    const max = Math.max(8, Math.round(baseArmor * ARMOR_SIDE_MULT[side]));
    armor[side] = { hp: max, max, hits: 0, breached: false };
  }

  const modSys = {
    model: ship.model,
    len: targetLen,
    fleet,
    box,
    mods,
    armor,
    shifting: SELF_CLOSING_FLEETS.has(fleet),
    lastHit: null,
    breaches: 0,
    reactorKilled: false,
  };
  ship.modSys = modSys;
  ship.armor = armor;
  ship.mods = mods;
  return modSys;
}

// Restore all modules and 6-side armor to intact (used by Fight.mend in tutorial/reset).
export function wholeModules(ship) {
  const S = ship?.modSys;
  if (!S) return;
  for (const side of ARMOR_SIDES) {
    S.armor[side].hp = S.armor[side].max;
    S.armor[side].hits = 0;
    S.armor[side].breached = false;
  }
  for (const m of S.mods) {
    m.hp = m.maxHp;
    m.state = 0;
    m.hitCount = 0;
  }
  S.lastHit = null;
  S.breaches = 0;
  S.reactorKilled = false;
}

// Ray vs axis-aligned hull bounding box intersection: returns { tNear, tFar } or null.
export function rayBoxIntersect(origin, dir, box) {
  const mins = [box.minX, box.minY, box.minZ];
  const maxs = [box.maxX, box.maxY, box.maxZ];
  let tMin = -Infinity, tMax = Infinity;
  for (let i = 0; i < 3; i++) {
    const d = dir[i], o = origin[i];
    if (Math.abs(d) < 1e-8) {
      if (o < mins[i] || o > maxs[i]) return null;
    } else {
      let t1 = (mins[i] - o) / d;
      let t2 = (maxs[i] - o) / d;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return null;
    }
  }
  return tMax >= 0 ? { tNear: Math.max(0, tMin), tFar: tMax } : null;
}

// Construct a 3D line of fire through the target hull in ship-local coordinates.
// incomingFrom: unit vector pointing from target center toward shooter.
// opts.targetPoint: exact 3D point inside/on the hull the shot aims through (e.g. ace module aim or aimed shot).
// opts.aimOffset: [u, v] in [-1..1] perpendicular scatter across the hull silhouette when not aiming at a specific point.
export function buildHullRay(ship, incomingFrom, opts = {}) {
  const S = ship.modSys || initShipModules(ship);
  const inc = unit(incomingFrom || [1, 0, 0]);
  const dir = [-inc[0], -inc[1], -inc[2]];
  const side = opts.side && ARMOR_SIDES.includes(opts.side) ? opts.side : armorSideOf(inc);
  const { box } = S;
  const diag = Math.hypot(box.hx, box.hy, box.hz) * 2.5 + 20;

  let passPt;
  if (opts.targetPoint) {
    passPt = [opts.targetPoint[0], opts.targetPoint[1], opts.targetPoint[2]];
  } else {
    const upRef = Math.abs(inc[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const right = unit(cross(inc, upRef));
    const up = unit(cross(right, inc));
    const [ou, ov] = opts.aimOffset || [0, 0];
    const spanU = Math.abs(right[0]) * box.hx + Math.abs(right[1]) * box.hy + Math.abs(right[2]) * box.hz;
    const spanV = Math.abs(up[0]) * box.hx + Math.abs(up[1]) * box.hy + Math.abs(up[2]) * box.hz;
    passPt = [
      box.cx + right[0] * ou * spanU * 0.72 + up[0] * ov * spanV * 0.72,
      box.cy + right[1] * ou * spanU * 0.72 + up[1] * ov * spanV * 0.72,
      box.cz + right[2] * ou * spanU * 0.72 + up[2] * ov * spanV * 0.72,
    ];
  }

  const startFar = [passPt[0] - dir[0] * diag, passPt[1] - dir[1] * diag, passPt[2] - dir[2] * diag];
  const hit = rayBoxIntersect(startFar, dir, box);
  const entry = hit
    ? [startFar[0] + dir[0] * hit.tNear, startFar[1] + dir[1] * hit.tNear, startFar[2] + dir[2] * hit.tNear]
    : [passPt[0] - dir[0] * box.hx * 0.5, passPt[1] - dir[1] * box.hy * 0.5, passPt[2] - dir[2] * box.hz * 0.5];
  const exit = hit
    ? [startFar[0] + dir[0] * hit.tFar, startFar[1] + dir[1] * hit.tFar, startFar[2] + dir[2] * hit.tFar]
    : [passPt[0] + dir[0] * box.hx * 0.5, passPt[1] + dir[1] * box.hy * 0.5, passPt[2] + dir[2] * box.hz * 0.5];

  return { origin: startFar, entry, exit, dir, incomingFrom: inc, side, passPt };
}

// Intersect a 3D ray (entry + dir * t) against all real module spheres of `ship`, sorted front-to-back by entry distance tNear.
export function intersectModules(ship, entry, dir, padScale = 1.18) {
  const S = ship.modSys;
  if (!S) return [];
  const minPad = Math.max(2.5, (S.len || 400) * 0.032);
  const hits = [];
  for (const m of S.mods) {
    const rEff = Math.max(minPad, m.r * padScale);
    const ox = entry[0] - m.p[0], oy = entry[1] - m.p[1], oz = entry[2] - m.p[2];
    const b = ox * dir[0] + oy * dir[1] + oz * dir[2];
    const c = ox * ox + oy * oy + oz * oz - rEff * rEff;
    const disc = b * b - c;
    if (disc < 0) continue;
    const sq = Math.sqrt(disc);
    const tNear = -b - sq;
    const tFar = -b + sq;
    if (tFar < -rEff) continue;
    const tClamped = Math.max(0, tNear);
    const px = ox + dir[0] * (-b), py = oy + dir[1] * (-b), pz = oz + dir[2] * (-b);
    hits.push({ mod: m, tNear: tClamped, tFar, distToAxis: Math.hypot(px, py, pz) });
  }
  hits.sort((a, b) => a.tNear - b.tNear || a.distToAxis - b.distToAxis);
  return hits;
}

// Resolve a 3D ray hit through the target hull in strict physical order:
//   1. Shield on that side (passed in via shieldState: { shieldBefore, shieldHeld })
//   2. Armor of that specific side (bow / stern / port / star / dorsal / ventral; Reach uses bone carapace)
//   3. Real 3D modules along the ray in geometric order (tNear ascending)
// Reactor kill rule: hitting/destroying the reactor kills the ship ONLY when shieldBefore <= 0 AND armorBefore <= 0!
export function applyModuleRayHit(ship, rayInfo, shieldState, damageAfterShield, opts = {}) {
  const S = ship.modSys || initShipModules(ship);
  const side = rayInfo.side;
  const A = S.armor[side];
  const shieldBefore = Math.max(0, shieldState?.shieldBefore ?? 0);
  const shieldHeld = Math.max(0, shieldState?.shieldHeld ?? 0);
  const afterShield = Math.max(0, damageAfterShield ?? 0);
  const events = [];

  // Stage 1: Shield stopped the entire blow -> armor and internal modules untouched
  if (afterShield <= 0) {
    const res = {
      stage: 'shield', side, shieldBefore, shieldHeld,
      armorBefore: A.hp, armorLost: 0, armorAfter: A.hp, armorBreached: false,
      modulesHit: [], events, reactorKill: false, entry: rayInfo.entry, dir: rayInfo.dir,
    };
    S.lastHit = res;
    return res;
  }

  // Stage 2: Armor of that specific side
  // Perdition's Reach living bone carapace acts as that side's armor: state < 2 = intact/cracked, state >= 2 = breached/open.
  const bZone = shieldSideOf(side, rayInfo.incomingFrom);
  let armorBefore = A.hp;
  if (ship.bone) {
    const bState = opts.boneBefore ?? ship.bone[bZone] ?? 0;
    if (bState >= 2) {
      armorBefore = 0;
      A.hp = 0;
      A.breached = true;
    } else if (A.hp <= 0) {
      armorBefore = Math.max(1, A.max * (bState === 1 ? 0.35 : 0.8));
      A.hp = armorBefore;
      A.breached = false;
    }
  }

  let armorLost = 0;
  let armorBreached = false;
  let rem = afterShield;

  if (armorBefore > 0) {
    armorLost = Math.min(A.hp, afterShield);
    A.hp = Math.max(0, A.hp - armorLost);
    A.hits++;
    if (ship.bone && (ship.bone[bZone] ?? 0) >= 2) {
      A.hp = 0;
    }
    if (A.hp <= 0) {
      if (!A.breached) {
        A.breached = true;
        S.breaches++;
        armorBreached = true;
        events.push({ kind: 'armorbreach', side, p: rayInfo.entry, dir: rayInfo.dir });
      }
      // Leftover energy after breaching armor can graze shallow non-reactor modules, never reactor kill
      rem = Math.max(0, (afterShield - armorLost) * 0.45);
    } else {
      events.push({ kind: 'armorhit', side, hp: A.hp, max: A.max, p: rayInfo.entry, dir: rayInfo.dir });
      rem = 0; // intact side armor stopped penetration before internal modules
    }
  } else {
    A.hits++;
  }

  // Stage 3: Real 3D modules along the line through the hull
  // STRICT RULE: Reactor can kill ONLY when BOTH shield AND armor of that side were already gone!
  const canKillReactor = !opts.noReactorKill && shieldBefore <= 0 && armorBefore <= 0;
  const modulesHit = [];
  let reactorKill = false;

  if (rem > 0.5) {
    const rayHits = intersectModules(ship, rayInfo.entry, rayInfo.dir, opts.padScale ?? 1.18);
    // If caller aimed at a specific module role (e.g., player aimed shot) and the ray passed near it, ensure it's first if unblocked
    for (const h of rayHits) {
      if (rem <= 0.5) break;
      const m = h.mod;
      // Dead cavity lets ray pass through with minor structure loss
      if (m.state >= 2) {
        rem *= 0.85;
        continue;
      }
      // Reactor is strictly protected from destruction whenever shield or side armor was up
      if (m.role === 'reactor' && !canKillReactor) {
        if (opts.noReactorKill) {
          const dealt0 = Math.min(rem * 0.85, Math.max(0, m.hp - 1));
          if (dealt0 > 0) {
            m.hp = Math.max(1, m.hp - dealt0);
            m.hitCount++;
            if (m.state === 0 && m.hp <= m.maxHp * 0.5) {
              m.state = 1;
              events.push({ kind: 'modhurt', modId: m.id, role: m.role, modKind: m.kind, side, p: m.p, dir: rayInfo.dir });
            }
          }
        }
        rem *= 0.5;
        continue;
      }
      const prevState = m.state;
      // Reactor & folder sit behind deep internal bulkheads
      const pen = m.deep ? 0.85 : 1.0;
      const dealt = Math.min(rem * pen, m.maxHp * 1.25);
      m.hp = Math.max(0, m.hp - dealt);
      m.hitCount++;

      // Extra safety guard: never allow reactor HP to hit 0 unless both shield and side armor were gone
      if (m.role === 'reactor' && !canKillReactor && m.hp <= 0) m.hp = 1;

      if (m.hp <= 0) {
        m.state = 2;
      } else if (m.hp <= m.maxHp * 0.5) {
        m.state = 1;
      }

      modulesHit.push({
        id: m.id, kind: m.kind, role: m.role, p: m.p, r: m.r,
        tNear: h.tNear, dealt, prevState, state: m.state, hp: m.hp, maxHp: m.maxHp,
      });

      if (m.state !== prevState) {
        if (m.state === 1) {
          events.push({ kind: 'modhurt', modId: m.id, role: m.role, modKind: m.kind, side, p: m.p, dir: rayInfo.dir });
        } else if (m.state === 2) {
          events.push({ kind: 'modoff', modId: m.id, role: m.role, modKind: m.kind, side, p: m.p, dir: rayInfo.dir });
          if (m.role === 'reactor' && canKillReactor) {
            reactorKill = true;
            S.reactorKilled = true;
            events.push({ kind: 'reactorkill', modId: m.id, side, p: m.p, dir: rayInfo.dir });
          }
        }
      }

      // Sync weapon module state to linked real counted turrets on ship.real.guns
      if (m.role === 'guns' && m.gunIndices.length && ship.real?.guns) {
        for (const gi of m.gunIndices) {
          const g = ship.real.guns[gi];
          if (!g || g.hurt >= 2) continue;
          if (m.state === 2) {
            g.hurt = 2;
            g.hp = 0;
          } else if (m.state === 1 && g.hurt === 0) {
            g.hurt = 1;
            g.hp = Math.min(g.hp, Math.max(1, g.maxHp * 0.5));
          }
        }
      }

      rem = Math.max(0, rem - dealt * 0.6);
      if (reactorKill) break;
    }
  }

  const stage = modulesHit.length ? 'module' : armorLost > 0 ? 'armor' : 'hull';
  const res = {
    stage, side, shieldBefore, shieldHeld,
    armorBefore, armorLost, armorAfter: A.hp, armorBreached,
    modulesHit, events, reactorKill, entry: rayInfo.entry, dir: rayInfo.dir,
  };
  S.lastHit = res;
  return res;
}

// Shifting armor plates for No More Beyond and UIC: intact sides feed armor plates into damaged/breached sides while plates remain.
export function stepArmorShift(ship, dt) {
  const S = ship?.modSys;
  if (!S || !S.shifting || ship.gone || dt <= 0) return false;
  let need = null, worstRatio = 0.99;
  let donor = null, bestRatio = 0.40;
  for (const side of ARMOR_SIDES) {
    const a = S.armor[side];
    const r = a.max > 0 ? a.hp / a.max : 1;
    if (r < worstRatio) { worstRatio = r; need = a; }
    if (r > bestRatio) { bestRatio = r; donor = a; }
  }
  if (!need || !donor || need === donor || bestRatio - worstRatio < 0.12) return false;
  const flow = Math.min(dt * (S.fleet === 'nmb' ? 3.2 : 2.4), (donor.hp - donor.max * 0.35), (need.max - need.hp) * 0.5);
  if (flow <= 0.01) return false;
  donor.hp -= flow;
  need.hp = Math.min(need.max, need.hp + flow);
  // Keep HUD BREACH state strictly unified with armorBefore > 0 reactor protection
  if (need.breached && need.hp > 0) need.breached = false;
  return true;
}

// Live operational output (0..1) of a given module role across all real placements on the ship.
// Intact = 1.0, Damaged = 0.45 (noticeably slower/weaker), Destroyed = 0.0 (silent/offline).
export function roleOutput(ship, role) {
  const S = ship?.modSys;
  if (!S) return 1;
  const list = S.mods.filter((m) => m.role === role);
  if (!list.length) return 1;
  let sum = 0;
  for (const m of list) sum += MOD_OUTPUT[m.state] ?? 0;
  return sum / list.length;
}

// Combined operational multipliers derived strictly from live real modules.
export function moduleSummary(ship) {
  const S = ship?.modSys;
  if (!S) {
    return {
      reactor: 1, engines: 1, folder: 1, sensors: 1, shield: 1, radiators: 1, guns: 1, missiles: 1,
      power: 1, speedMult: 1, loadMult: 1, shieldRegenMult: 1, coolMult: 1, sensorMult: 1, missileLoadMult: 1, folderMult: 1,
      roles: {},
    };
  }
  const out = {};
  const roles = {};
  for (const role of ROLES) {
    const list = S.mods.filter((m) => m.role === role);
    if (!list.length) {
      out[role] = 1;
      continue;
    }
    let sum = 0, damaged = 0, destroyed = 0;
    for (const m of list) {
      sum += MOD_OUTPUT[m.state] ?? 0;
      if (m.state === 1) damaged++;
      else if (m.state === 2) destroyed++;
    }
    const val = sum / list.length;
    out[role] = val;
    roles[role] = {
      total: list.length,
      intact: list.length - damaged - destroyed,
      damaged,
      destroyed,
      output: val,
      state: destroyed === list.length ? 2 : (damaged > 0 || destroyed > 0) ? 1 : 0,
    };
  }
  const power = out.reactor <= 0 ? 0 : (0.65 + 0.35 * out.reactor);
  return {
    ...out,
    power,
    speedMult: out.engines * power,
    loadMult: out.guns * power,
    shieldRegenMult: out.shield * power,
    coolMult: out.radiators <= 0 ? 0.15 : (0.25 + 0.75 * out.radiators),
    sensorMult: out.sensors <= 0 ? 0.30 : (0.40 + 0.60 * out.sensors),
    missileLoadMult: out.missiles * power,
    folderMult: out.folder * power,
    roles,
  };
}

// Check if an attacker qualifies as an Ace / high-level module hunter.
export function isAceAttacker(attacker) {
  if (!attacker) return false;
  if (attacker.ace) return true;
  const lv = attacker.post?.gunner ?? attacker.crewLevel ?? attacker.level ?? 0;
  if (lv >= ACE_MIN_LEVEL) return true;
  return attacker.has?.crew === 'veteran';
}

// Ace AI target selection: actively aims at the player's most vulnerable real module on or behind the facing side.
// - If shield AND armor on that side are gone -> aims directly at the exposed Reactor for the kill!
// - Otherwise prioritizes vulnerable live modules (shield gen while shield up, engines from stern/flank, guns, sensors, radiators).
export function chooseAceTarget(attacker, target, incomingFrom, t = 0) {
  if (!isAceAttacker(attacker) || !target?.modSys) return null;
  const S = target.modSys;
  const side = armorSideOf(incomingFrom);
  const shieldUp = shieldStandingOnSide(target, side, incomingFrom, t) > 0.5;
  const armorHp = target.bone
    ? ((target.bone[shieldSideOf(side, incomingFrom)] ?? 0) >= 2 ? 0 : 1)
    : (S.armor[side]?.hp ?? 1);
  const armorBreached = armorHp <= 0;
  const live = S.mods.filter((m) => m.state < 2 && m.role !== 'aux');
  if (!live.length) return null;

  // Priority order driven by live tactical state of the target hull
  let priority;
  let reason = 'cripple';
  if (!shieldUp && armorBreached) {
    // Shield and armor of this side are BOTH gone -> go straight for the reactor kill!
    priority = ['reactor', 'engines', 'guns', 'shield', 'sensors', 'radiators', 'missiles', 'folder'];
    reason = 'reactor_exposed';
  } else if (side === 'stern') {
    // Attacking from behind -> chew through engines first
    priority = ['engines', 'reactor', 'shield', 'guns', 'radiators', 'sensors', 'folder', 'missiles'];
    reason = 'flank_engines';
  } else if (shieldUp) {
    // Shield is standing -> target shield generator or mobility/firepower
    priority = ['shield', 'engines', 'guns', 'sensors', 'radiators', 'missiles', 'reactor', 'folder'];
    reason = 'strip_shield';
  } else {
    // Shield is down, armor wearing down -> pick damaged side's best target or prep reactor line
    const worn = (S.armor[side]?.hp ?? 1) < (S.armor[side]?.max ?? 1) * 0.5;
    priority = worn
      ? ['reactor', 'engines', 'guns', 'shield', 'sensors', 'radiators', 'missiles', 'folder']
      : ['engines', 'guns', 'shield', 'sensors', 'radiators', 'reactor', 'missiles', 'folder'];
    reason = worn ? 'breach_core' : 'disable_module';
  }

  // Pick the best live module along the highest available priority, preferring already-damaged or side-facing spots
  const inc = unit(incomingFrom || [1, 0, 0]);
  for (const role of priority) {
    const cands = live.filter((m) => m.role === role);
    if (!cands.length) continue;
    cands.sort((a, b) => {
      // Prefer already-damaged module to silence it, then closest to the incoming face
      if (b.state !== a.state) return b.state - a.state;
      const dotA = a.p[0] * inc[0] + a.p[1] * inc[1] + a.p[2] * inc[2];
      const dotB = b.p[0] * inc[0] + b.p[1] * inc[1] + b.p[2] * inc[2];
      return dotB - dotA;
    });
    const mod = cands[0];
    return {
      modId: mod.id,
      role: mod.role,
      kind: mod.kind,
      name: ROLE_NAMES[mod.role] || mod.role,
      label: ROLE_LABELS[mod.role] || 'MOD',
      p: [...mod.p],
      side,
      reason,
      exposed: !shieldUp && armorBreached,
    };
  }
  return null;
}

// Repair one damaged (state=1) module of a given role on Battlecruiser+ ships in battle (destroyed modules stay silent).
export function repairShipModule(ship, role) {
  const S = ship?.modSys;
  if (!S) return null;
  const m = S.mods.find((x) => x.role === role && x.state === 1);
  if (!m) return null;
  m.state = 0;
  m.hp = m.maxHp;
  if (role === 'guns' && m.gunIndices.length && ship.real?.guns) {
    for (const gi of m.gunIndices) {
      const g = ship.real.guns[gi];
      if (g && g.hurt === 1) { g.hurt = 0; g.hp = g.maxHp; }
    }
  }
  return m;
}
