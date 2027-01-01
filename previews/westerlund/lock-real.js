// Real counted guns, 108-direction hull arcs, weapon banks (<= 8 player choices), multi-lock focus/spread,
// smooth turret slewing, turret hull (half strength -> destroyed into barrels/plates/ring), and capital-only repair.
// Pure rules, zero DOM, zero Three.js. Single source of truth: gun-list.js.
import { SHIPS as GUN_SHIPS } from './gun-list.js';
import { cross, dot } from './duel-law.js';

const DEG = Math.PI / 180, AZ_COUNT = 36, AZ_STEP = 10 * DEG, TAN_15 = 2 - Math.sqrt(3), FREE_HEX_LEN = 27;
const BY_ID = Object.fromEntries(GUN_SHIPS.map((s) => [s.id, s]));

export const CLASS_NAMES = ['Fighter', 'Corvette', 'Frigate', 'Cruiser', 'Battlecruiser', 'Dreadnought', 'Sovereign'];
export const CLASS_MAX_LEN = [60, 250, 500, 800, 1300, 2700, Infinity];
export const BANK_CAPS = [2, 2, 4, 4, 6, 8, 16];        // Cruiser 4, BC 6, DN 8, Sovereign 16
export const MAX_CHOICES = 8;                           // player never sees > 8 weapon bank choices
export const EXTRA_LOCKS = [0, 0, 0, 2, 3, 5, 8];       // extra auto-locks beside the ring target
export const SPREAD_KEEP = [1, 1, 1, .70, .78, .86, .92]; // focus (1.0) always beats spread; bigger ships lose less
export const REPAIR_MIN_CLASS = 4;                      // only Battlecruiser (4) and larger repair in battle

// Advanced factions field more kinds of swappable combat modules
export const MODULES_BY_FACTION = {
  nmb: ['rail', 'nevenium_lance', 'nevenium_cannon', 'shield_boost', 'sensor_array', 'grav_damp'],
  asi: ['beam', 'nevenium_lance', 'ecm_suite', 'sensor_array', 'overclock'],
  uic: ['rail', 'nevenium_cannon', 'shield_boost', 'capacitor', 'pd_grid'],
  cng: ['beam', 'shield_boost', 'sensor_array', 'capacitor'],
  exu: ['rail', 'beam', 'pd_grid'],
  jsn: ['rail', 'laser', 'pd_grid'],
  gfd: ['rail', 'nevenium_lance', 'shield_boost'],
  mma: ['rail', 'bone_plate', 'bio_beam'],
  spc: ['rail', 'salvage_pod'],
};

// Per-barrel turret tiers (bore <= 1.0 light, <= 2.0 medium, <= 3.6 heavy, > 3.6 great) — calibrated for 1.0x full real-gun damage
export const TURRET_TIERS = [
  { name: 'light',  maxBore: 1.0,      dmg: 0.45, reload: 1.35, depth: 1.2, reach: 4.5,  turn: 60 },
  { name: 'medium', maxBore: 2.0,      dmg: 1.40, reload: 3.2,  depth: 3.2, reach: 6.0,  turn: 30 },
  { name: 'heavy',  maxBore: 3.6,      dmg: 3.60, reload: 5.8,  depth: 7.5, reach: 8.5,  turn: 12 },
  { name: 'great',  maxBore: Infinity, dmg: 28.0, reload: 4.0,  depth: 14,  reach: 12.0, turn: 5 },
];
export const SPINAL_TIERS = [
  { name: 'small',  maxBore: 1.6,      dmg: 12,  reload: 8,  depth: 3.0, reach: 14 },
  { name: 'medium', maxBore: 3.6,      dmg: 32,  reload: 13, depth: 6.5, reach: 15 },
  { name: 'large',  maxBore: 10.0,     dmg: 95,  reload: 17, depth: 15,  reach: 17 },
  { name: 'giant',  maxBore: Infinity, dmg: 240, reload: 26, depth: 26,  reach: 17 },
];
export const TURRET_HP = [
  { hp: 6, armor: .5 },
  { hp: 25, armor: 1.5 },
  { hp: 90, armor: 3.0 },
  { hp: 1600, armor: 9.0 },
];
export const PD_HP = { hp: 10, armor: 1.0 };

export const classOfLen = (len) => {
  for (let i = 0; i < CLASS_MAX_LEN.length; i++) if (len <= CLASS_MAX_LEN[i]) return i;
  return CLASS_MAX_LEN.length - 1;
};
// Strictly Battlecruiser (len > 800m, class >= 4) and larger repair in battle
export const canRepairInBattle = (ship) => !!ship && classOfLen(ship.len || 0) >= REPAIR_MIN_CLASS;
export const modulesOf = (fleet) => MODULES_BY_FACTION[fleet] || MODULES_BY_FACTION.exu;
export const modelToGunId = (model) => (!model ? null : model.includes('-') ? model : model.replace(/^([a-z]{3})([A-Z])(.+)$/, '$1-$2-$3'));
export const gunDataOf = (model) => BY_ID[modelToGunId(model)] || null;

export const wrapDeg = (a) => { let r = (a + 180) % 360; if (r < 0) r += 360; return r - 180; };

// Orthonormal basis for a turret's mount plane (u0 forward in mount plane, v0 lateral in mount plane, ax mount normal)
export function mountBasis(axis, restDir) {
  const ax = axis || [0, 1, 0];
  const d = restDir || [1, 0, 0];
  const dn = dot(d, ax);
  let ux = d[0] - ax[0] * dn, uy = d[1] - ax[1] * dn, uz = d[2] - ax[2] * dn;
  let ul = Math.hypot(ux, uy, uz);
  if (ul < 1e-6) { ux = 1 - ax[0] * ax[0]; uy = -ax[0] * ax[1]; uz = -ax[0] * ax[2]; ul = Math.hypot(ux, uy, uz) || 1; }
  const u0 = [ux / ul, uy / ul, uz / ul];
  const v0 = cross(ax, u0); // right-handed lateral axis in mount plane
  return { ax, u0, v0 };
}

// Map ship-local unit direction (+x bow, +y up, +z starboard) to 108-direction index (0..107)
export function dirBit(lx, ly, lz) {
  if (lx === 0 && ly === 0 && lz === 0) return 0;
  let a = 0;
  if (lx !== 0 || lz !== 0) a = ((Math.round(Math.atan2(lz, lx) / AZ_STEP) % AZ_COUNT) + AZ_COUNT) % AZ_COUNT;
  if (ly === 0) return a;
  const horiz = Math.hypot(lx, lz);
  if (ly > horiz * TAN_15) return AZ_COUNT + a;
  if (ly < -horiz * TAN_15) return 2 * AZ_COUNT + a;
  return a;
}

export function hasFreeBit(free, bit) {
  if (!free || bit < 0 || bit >= 108) return false;
  const ch = free.charCodeAt(FREE_HEX_LEN - 1 - (bit >> 2));
  const nib = ch >= 97 ? ch - 87 : ch >= 65 ? ch - 55 : ch - 48;
  return ((nib >>> (bit & 3)) & 1) !== 0;
}

export function toLocalDir(helm, worldDir) {
  const n = helm.n, up = helm.up, right = cross(n, up);
  return [dot(worldDir, n), dot(worldDir, up), dot(worldDir, right)];
}

function tierOf(bore, table, fleet, barrels, kind) {
  let t = table.length - 1;
  for (let i = 0; i < table.length; i++) if (bore <= table[i].maxBore) { t = i; break; }
  // Union >= 3-barrel turrets step down one size tier (per FACTION_RULES)
  if (fleet === 'exu' && kind !== 'spine' && barrels >= 3 && t > 0) t--;
  return t;
}

function viewOf(g) {
  if (g.kind === 'spine') return 'forward';
  const s = g.share || {};
  if ((s.ahead || 0) >= .85 && (s.astern || 0) < .4) return 'forward';
  if ((s.astern || 0) >= .75 && (s.ahead || 0) < .4) return 'stern';
  const side = Math.max(s.right || 0, s.left || 0), vert = Math.max(s.above || 0, s.below || 0);
  if (vert >= side) return (s.above || 0) >= (s.below || 0) ? 'top' : 'keel';
  return (s.right || 0) >= (s.left || 0) ? 'starboard' : 'port';
}

// Group real guns into banks capped at BANK_CAPS[cls], then pair into <= 8 player choices
export function buildBanks(guns, cls) {
  const cap = BANK_CAPS[cls] ?? 4;
  const map = new Map();
  for (const g of guns) {
    if (g.kind === 'guard') continue;
    const key = `${g.kind}:${g.tier}:${g.view}`;
    let b = map.get(key);
    if (!b) { b = { id: map.size, key, kind: g.kind, tier: g.tier, view: g.view, guns: [], barrels: 0, mode: 'auto' }; map.set(key, b); }
    b.guns.push(g.idx); b.barrels += g.barrels;
  }
  const banks = [...map.values()];
  // Merge smallest compatible banks if over the class bank cap
  while (banks.length > cap) {
    banks.sort((a, b) => a.barrels - b.barrels);
    const small = banks.shift();
    const mate = banks.find((b) => b.kind === small.kind && b.tier === small.tier)
      || banks.find((b) => b.kind === small.kind) || banks[0];
    mate.guns.push(...small.guns);
    mate.barrels += small.barrels;
    if (mate.view !== small.view) mate.view = 'broadside';
  }
  banks.forEach((b, i) => {
    b.id = i;
    b.label = `${TURRET_TIERS[b.tier]?.name || 'heavy'} ${b.kind} (${b.view})`;
    for (const gi of b.guns) guns[gi].bankId = i;
  });
  // Build <= MAX_CHOICES (8) player control choices; on Sovereign (>8 banks), pair symmetric banks
  const choices = [];
  if (banks.length <= MAX_CHOICES) {
    for (const b of banks) choices.push({ id: choices.length, label: b.label, banks: [b.id], kind: b.kind, tier: b.tier, barrels: b.barrels, on: true });
  } else {
    const used = new Set();
    for (const b of banks) {
      if (used.has(b.id)) continue;
      used.add(b.id);
      const pair = banks.find((o) => !used.has(o.id) && o.kind === b.kind && o.tier === b.tier)
        || (banks.length - used.size > MAX_CHOICES - choices.length ? banks.find((o) => !used.has(o.id)) : null);
      const group = pair ? [b, pair] : [b];
      if (pair) used.add(pair.id);
      choices.push({
        id: choices.length,
        label: pair ? `${TURRET_TIERS[b.tier]?.name || 'heavy'} ${b.kind} (${b.view}/${pair.view})` : b.label,
        banks: group.map((x) => x.id), kind: b.kind, tier: b.tier,
        barrels: group.reduce((s, x) => s + x.barrels, 0), on: true,
      });
    }
    while (choices.length > MAX_CHOICES) {
      choices.sort((a, b) => a.barrels - b.barrels);
      const c = choices.shift();
      const target = choices.find((o) => o.kind === c.kind) || choices[0];
      target.banks.push(...c.banks);
      target.barrels += c.barrels;
    }
    choices.forEach((c, i) => { c.id = i; });
  }
  for (const c of choices) for (const bi of c.banks) {
    banks[bi].choiceId = c.id;
    for (const gi of banks[bi].guns) guns[gi].choiceId = c.id;
  }
  return { banks, choices };
}

// Initialize real counted guns from gun-list.js for any ship (no hidden guns, no damage pool by size)
export function initRealGuns(ship) {
  const data = gunDataOf(ship.model);
  const len = ship.len || data?.len || 600;
  const cls = classOfLen(len);
  const fleet = data?.fleet || ship.fleet || 'exu';
  const mods = modulesOf(fleet);
  // Advanced faction modules grant real live effects: overclock/capacitor faster reload, sensor_array better extra locks
  const modLoad = (mods.includes('overclock') || mods.includes('capacitor')) ? 1.08 : 1.0;
  const nmbRate = (fleet === 'nmb' ? 2.4 : 1) * modLoad;
  const rawGuns = data ? data.guns : [];
  const guns = rawGuns.map((g, idx) => {
    const isPD = g.kind === 'guard', isSpine = g.kind === 'spine' || (!g.turn && g.kind === 'beam');
    const table = isSpine ? SPINAL_TIERS : TURRET_TIERS;
    const tier = isPD ? 0 : tierOf(g.bore, table, fleet, g.barrels, g.kind);
    const spec = table[tier];
    const hpSpec = isPD ? PD_HP : TURRET_HP[tier];
    const axis = g.axis ? [...g.axis] : [0, 1, 0];
    const basis = mountBasis(axis, g.d);
    const restPitch = Math.asin(Math.max(-1, Math.min(1, dot(g.d, axis)))) / DEG;
    return {
      idx, kind: g.kind, p: [...g.p], d: [...g.d], bore: g.bore, barrels: g.barrels,
      turn: !!g.turn, amp: g.amp || 0, pitch: g.pitch ? [...g.pitch] : [-.12, 1.25],
      axis, basis, free: g.free, blind: !!g.blind,
      tier, view: viewOf(g),
      dmg: isPD ? 1 : spec.dmg * g.barrels,
      reload: (isPD ? 2.0 : spec.reload) / nmbRate,
      depth: isPD ? 1.2 : spec.depth,
      reach: isPD ? 5.0 : spec.reach,
      turnRate: isPD ? 90 : (spec.turn || 0),
      hp: hpSpec.hp, maxHp: hpSpec.hp, armor: hpSpec.armor,
      hurt: 0, // 0 = intact, 1 = half strength, 2 = destroyed
      // yaw is stored in the mount's own plane (0 = rest direction u0); yawShip is absolute ship-frame heading for telemetry
      yaw: 0, yawShip: Math.atan2(g.d[2], g.d[0]) / DEG, pitchNow: restPitch, wantYaw: 0, wantPitch: restPitch,
      cool: (idx % 5) * .22, target: -1, bearing: false, bankId: -1, choiceId: -1,
    };
  });
  const { banks, choices } = buildBanks(guns, cls);
  const pd = guns.filter((g) => g.kind === 'guard');
  ship.real = {
    id: data?.id || null, cls, clsName: CLASS_NAMES[cls], fleet,
    guns, banks, choices, pd,
    modules: mods,
    extraLocks: EXTRA_LOCKS[cls],
    spreadKeep: SPREAD_KEEP[cls],
    spread: false, // false = Focus (always stronger per target), true = Spread
    locks: [],
    auto: true, // ship fights autonomously at full real-gun damage
    canRepair: canRepairInBattle(ship),
  };
  return ship.real;
}

export function extraLockQuality(ship) {
  const skill = ship.post?.gunner ?? ship.crewLevel ?? ({ green: 3, steady: 6, veteran: 9 }[ship.has?.crew] ?? 6);
  const lvl = Math.max(1, Math.min(10, skill));
  const sensorBonus = ship.real?.modules?.includes('sensor_array') ? .06 : 0;
  return Math.min(1, .40 + .06 * lvl + sensorBonus);
}

// Reconstruct ship-local barrel unit vector from mount-plane (g.yaw, g.pitchNow) — works identically for deck, keel, and side-axis mounts!
export function gunAimDir(g) {
  const { ax, u0, v0 } = g.basis || mountBasis(g.axis, g.d);
  const yR = g.yaw * DEG, pR = g.pitchNow * DEG, cP = Math.cos(pR), sP = Math.sin(pR), cY = Math.cos(yR), sY = Math.sin(yR);
  return [
    cP * (u0[0] * cY + v0[0] * sY) + ax[0] * sP,
    cP * (u0[1] * cY + v0[1] * sY) + ax[1] * sP,
    cP * (u0[2] * cY + v0[2] * sY) + ax[2] * sP,
  ];
}

// Compute live lock list (primary ring target + up to EXTRA_LOCKS[cls] nearest enemies) and per-gun target assignment
export function assignRealLocks(ship, primaryK, candidates, distTo, dirTo, cache = null) {
  const R = ship.real; if (!R) return [];
  const alive = candidates.filter((k) => k != null);
  const sensOut = ship.modOut?.sensors ?? 1;
  const effExtra = sensOut <= 0 ? 0 : Math.ceil(R.extraLocks * sensOut);
  const extras = alive.filter((k) => k !== primaryK).sort((a, b) => distTo(a) - distTo(b)).slice(0, effExtra);
  R.locks = primaryK != null && alive.includes(primaryK) ? [primaryK, ...extras] : extras.slice(0, effExtra + 1);
  if (!R.locks.length) { for (const g of R.guns) g.target = -1; return R.locks; }

  const choiceOn = (g) => g.choiceId < 0 || R.choices[g.choiceId]?.on !== false;
  const localBits = cache || new Map();
  for (const k of R.locks) {
    if (localBits.has(k)) continue;
    const ld = toLocalDir(ship.helm, dirTo(k));
    localBits.set(k, { ld, bit: dirBit(ld[0], ld[1], ld[2]), dist: distTo(k) });
  }
  const canSee = (g, k) => {
    const info = localBits.get(k);
    if (!info || info.dist > g.reach) return false;
    return hasFreeBit(g.free, info.bit);
  };

  if (!R.spread || R.locks.length === 1) {
    // Focus mode: put as many bearing guns as possible on primaryK; overflow guns engage extra locks!
    for (const g of R.guns) {
      if (g.hurt >= 2 || g.kind === 'guard' || !choiceOn(g)) { g.target = -1; continue; }
      if (canSee(g, R.locks[0])) { g.target = R.locks[0]; continue; }
      const alt = R.locks.find((k, i) => i > 0 && canSee(g, k));
      g.target = alt ?? R.locks[0];
    }
  } else {
    // Spread mode: distribute live bearing banks across locked targets so primaryK always gets an active bearing bank
    let slot = 0;
    for (let bi = 0; bi < R.banks.length; bi++) {
      const bank = R.banks[bi];
      const liveGuns = bank.guns.map((gi) => R.guns[gi]).filter((g) => g.hurt < 2 && choiceOn(g));
      const anyCanSee = liveGuns.some((g) => R.locks.some((k) => canSee(g, k)));
      const prefK = anyCanSee ? R.locks[slot++ % R.locks.length] : R.locks[0];
      for (const g of liveGuns) {
        if (canSee(g, prefK)) g.target = prefK;
        else g.target = R.locks.find((k) => canSee(g, k)) ?? prefK;
      }
      for (const gi of bank.guns) { const g = R.guns[gi]; if (g.hurt >= 2 || !choiceOn(g)) g.target = -1; }
    }
  }
  return R.locks;
}

// Step smooth mount-plane turret turning and autonomous 100% full-damage firing for all real guns on a ship
export function stepRealGuns(ship, dt, primaryK, candidates, dirTo, distTo, opts = {}) {
  const R = ship.real; if (!R || ship.gone) return [];
  const modGuns = ship.modOut ? ship.modOut.guns : 1;
  const modLoad = ship.modOut ? ship.modOut.loadMult : 1;
  const fire = opts.fire !== false && R.auto && modGuns > 0 && !ship.dead?.includes('guns') && !(ship.stun > (opts.t || 0));
  const canFireAt = opts.canFireAt || (() => true);
  const crewQ = extraLockQuality(ship);
  const loadMult = (ship.x?.load || 1) * (ship.hurt?.includes('guns') ? .5 : 1) * Math.max(0, modLoad);
  const cache = new Map();
  assignRealLocks(ship, primaryK, candidates, distTo, dirTo, cache);

  const shots = [];
  for (const g of R.guns) {
    if (g.hurt >= 2 || g.kind === 'guard') { g.bearing = false; continue; }
    if (g.cool > 0) g.cool = Math.max(0, g.cool - dt * loadMult);
    if (g.target < 0) { g.bearing = false; continue; }
    const info = cache.get(g.target);
    if (!info) { g.bearing = false; continue; }
    const { ld, bit, dist } = info;
    const clear = hasFreeBit(g.free, bit);
    const { ax, u0, v0 } = g.basis || mountBasis(g.axis, g.d);
    const axDot = Math.max(-1, Math.min(1, dot(ld, ax)));
    const mountPitch = Math.asin(axDot) / DEG;
    const mountYaw = Math.atan2(dot(ld, v0), dot(ld, u0)) / DEG;
    g.wantYaw = mountYaw; g.wantPitch = mountPitch;

    if (g.turn) {
      const rate = g.turnRate * (g.hurt === 1 ? .5 : 1) * dt;
      const dy = wrapDeg(mountYaw - g.yaw);
      g.yaw = wrapDeg(g.yaw + Math.max(-rate, Math.min(rate, dy)));
      const pLo = g.pitch[0] / DEG, pHi = g.pitch[1] / DEG;
      const dp = mountPitch - g.pitchNow;
      g.pitchNow = Math.max(pLo, Math.min(pHi, g.pitchNow + Math.max(-rate, Math.min(rate, dp))));
      const aimD = gunAimDir(g);
      g.yawShip = Math.atan2(aimD[2], aimD[0]) / DEG;
      const pitchOk = Math.abs(mountPitch - g.pitchNow) <= 15 && mountPitch >= pLo - 5 && mountPitch <= pHi + 5;
      g.bearing = clear && Math.abs(wrapDeg(mountYaw - g.yaw)) <= 15 && pitchOk && dist <= g.reach;
    } else {
      const cone = g.kind === 'beam' ? 18 : 12;
      const ang = Math.acos(Math.max(-1, Math.min(1, dot(ld, g.d)))) / DEG;
      g.bearing = clear && ang <= cone && dist <= g.reach;
    }

    if (fire && g.bearing && g.cool <= 0 && (opts.includeSpinal || g.kind !== 'spine') && canFireAt(g.target)) {
      const isPrimary = g.target === primaryK;
      const spreadMult = R.spread && R.locks.length > 1 ? R.spreadKeep : 1;
      const lockMult = isPrimary ? 1 : crewQ;
      const dmgMult = (g.hurt === 1 ? .5 : 1) * spreadMult * lockMult * (opts.dmgScale ?? 1);
      g.cool = g.reload;
      shots.push({
        idx: g.idx, to: g.target, kind: g.kind, tier: g.tier, barrels: g.barrels,
        dmg: g.dmg * dmgMult, depth: g.depth, focus: isPrimary, p: g.p, yaw: g.yaw,
      });
    }
  }
  return shots;
}

// Apply damage to an exposed real turret: strictly 2-stage — first break -> half strength (hurt=1), second break -> destroyed (hurt=2)
export function hitRealTurret(ship, dmg, localDir = [1, 0, 0], targetIdx = null) {
  const R = ship.real; if (!R || dmg <= 0) return null;
  let g = targetIdx != null ? R.guns[targetIdx] : null;
  if (!g || g.hurt >= 2) {
    const bit = dirBit(localDir[0], localDir[1], localDir[2]);
    const exposed = R.guns.filter((x) => x.hurt < 2 && x.turn && hasFreeBit(x.free, bit));
    const pool = exposed.length ? exposed : R.guns.filter((x) => x.hurt < 2 && x.turn);
    if (!pool.length) return null;
    g = pool.sort((a, b) => (b.hurt - a.hurt) || (b.tier - a.tier))[0];
  }
  const pen = g.armor > 0 ? Math.min(1, Math.max(.2, dmg / (g.armor * 6))) : 1;
  const dealt = dmg * pen;
  if (g.hurt === 0) {
    g.hp -= dealt;
    if (g.hp <= g.maxHp * .5) {
      g.hurt = 1;
      g.hp = Math.max(1, Math.min(g.hp, g.maxHp * .5));
      return { event: 'turrethurt', idx: g.idx, gun: g };
    }
    return { event: null, idx: g.idx, gun: g };
  }
  g.hp = Math.max(0, g.hp - dealt);
  if (g.hp <= 0) {
    g.hurt = 2;
    return { event: 'turretoff', idx: g.idx, gun: g, parts: ['barrels', 'plates', 'ring'] };
  }
  return { event: null, idx: g.idx, gun: g };
}

// Repair one damaged (hurt=1) turret on Battlecruiser+ ships in battle; destroyed (hurt=2) turrets cannot be repaired in battle
export function repairRealTurret(ship) {
  if (!canRepairInBattle(ship) || !ship.real) return null;
  const g = ship.real.guns.find((x) => x.hurt === 1);
  if (!g) return null;
  g.hurt = 0; g.hp = g.maxHp;
  return g;
}

// Exact counted real DPS of all currently bearing live guns on a ship (no hidden gun, no damage pool)
export function bearingSummary(ship) {
  const R = ship.real; if (!R) return { guns: 0, barrels: 0, dps: 0, maxDps: 0, live: 0, broken: 0, hurt: 0 };
  let guns = 0, barrels = 0, dps = 0, maxDps = 0, live = 0, broken = 0, hurt = 0;
  for (const g of R.guns) {
    if (g.kind === 'guard') continue;
    maxDps += g.dmg / g.reload;
    if (g.hurt === 2) { broken++; continue; }
    live++;
    if (g.hurt === 1) hurt++;
    if (g.bearing) {
      guns++; barrels += g.barrels;
      dps += (g.dmg * (g.hurt === 1 ? .5 : 1)) / g.reload;
    }
  }
  return { guns, barrels, dps, maxDps, live, broken, hurt };
}

// Fraction of a ship's real non-PD gun DPS currently bearing on its target (0 when all guns are masked by hull or destroyed!)
export function realBearingRatio(ship) {
  const R = ship.real; if (!R || !R.guns.some((g) => g.kind !== 'guard')) return 1;
  const s = bearingSummary(ship);
  return s.maxDps > 0 ? s.dps / s.maxDps : 0;
}

// Fraction of a ship's real non-PD gun DPS still operational (independent of current angle)
export function realLiveRatio(ship) {
  const R = ship.real; if (!R) return 1;
  let total = 0, active = 0;
  for (const g of R.guns) {
    if (g.kind === 'guard') continue;
    const base = g.dmg / g.reload;
    total += base;
    if (g.hurt === 0) active += base;
    else if (g.hurt === 1) active += base * .5;
  }
  return total > 0 ? active / total : 1;
}
