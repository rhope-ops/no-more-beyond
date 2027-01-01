// Pure fleet battle engine for No More Beyond (no DOM, no three, no file access; deterministic seeded PRNG only).
// Supports both RULES_1 (first count, default) and RULES_2 (second count: destructible turrets, crews, range falloff,
// hull fire rate, target-switch time, shield delay & permanent break, reverse speed, ambush, standard ships, and plans).
import {
  RULES_1, STANDARD_SHIP_SPECS, PLANS,
} from './fleet-rules.js';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const AZ_COUNT = 36;
const AZ_STEP = 10 * DEG;
const TAN_15 = 2 - Math.sqrt(3); // exact midpoint tangent between 0 deg and +/-30 deg elevation bands
const FREE_HEX_LEN = 27;         // 108 bits = 27 lowercase hex chars
const ALL_MASK_BI = (1n << 108n) - 1n;

// Symmetric bow-first probe bearings across all 36 azimuths (0, +10, -10, ..., +170, -170, 180 deg)
const PROBE_BEARINGS = [0];
for (let k = 1; k < 18; k++) PROBE_BEARINGS.push(k * AZ_STEP, -k * AZ_STEP);
PROBE_BEARINGS.push(Math.PI);

export function bitMask(idx) {
  return (1n << BigInt(idx)).toString(16).padStart(FREE_HEX_LEN, '0');
}

export function hasFreeBit(free, bit) {
  if (typeof free === 'string') {
    if (free.length < FREE_HEX_LEN) free = free.padStart(FREE_HEX_LEN, '0');
    const ch = free.charCodeAt(FREE_HEX_LEN - 1 - (bit >> 2));
    const nib = ch >= 97 ? ch - 87 : ch >= 65 ? ch - 55 : ch - 48;
    return ((nib >>> (bit & 3)) & 1) !== 0;
  }
  if (typeof free === 'bigint') return ((free >> BigInt(bit)) & 1n) !== 0n;
  return bit < 32 && (((free >>> bit) & 1) !== 0);
}

function normalizeFree(free) {
  if (typeof free === 'string') return free.padStart(FREE_HEX_LEN, '0');
  if (typeof free === 'bigint') return (free & ALL_MASK_BI).toString(16).padStart(FREE_HEX_LEN, '0');
  return BigInt(free >>> 0).toString(16).padStart(FREE_HEX_LEN, '0');
}

function unpackFree(free) {
  const hex = normalizeFree(free);
  const freeLo = parseInt(hex.slice(19, 27), 16) >>> 0; // bits 0..31 (level az 0..310 deg)
  const freeHi = parseInt(hex.slice(18, 19), 16) >>> 0; // bits 32..35 (level az 320..350 deg)
  let freeAny = (freeLo | freeHi) !== 0;
  if (!freeAny) {
    for (let i = 0; i < 18; i++) {
      if (hex.charCodeAt(i) !== 48) { freeAny = true; break; }
    }
  }
  return { free: hex, freeAny, freeLo, freeHi };
}

function hasLevelBit(w, b) {
  return (b < 32 ? ((w.freeLo >>> b) & 1) : ((w.freeHi >>> (b - 32)) & 1)) !== 0;
}

// Precompute canonical 108-direction masks for standard ships (Part C):
// ahead+astern+both (ALL_FREE), ahead+astern+port (lz <= 0), ahead+astern+stbd (lz >= 0), bow (+x).
export const ALL_FREE = 'f'.repeat(FREE_HEX_LEN);
const { PORT_MASK, STBD_MASK } = (() => {
  let port = 0n, stbd = 0n;
  for (let band = 0; band < 3; band++) {
    for (let a = 0; a < AZ_COUNT; a++) {
      const bit = 1n << BigInt(band * AZ_COUNT + a);
      if (a === 0 || a === 18 || a > 18) port |= bit;
      if (a === 0 || a === 18 || a < 18) stbd |= bit;
    }
  }
  return {
    PORT_MASK: port.toString(16).padStart(FREE_HEX_LEN, '0'),
    STBD_MASK: stbd.toString(16).padStart(FREE_HEX_LEN, '0'),
  };
})();

// Deterministic Mulberry32 PRNG (pure, fast, 32-bit state).
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function wrapAngle(a) {
  let r = (a + Math.PI) % TAU;
  if (r < 0) r += TAU;
  return r - Math.PI;
}

export function classOf(len, rules = RULES_1) {
  const lim = (rules && rules.CLASS_MAX_LEN) || RULES_1.CLASS_MAX_LEN;
  for (let i = 0; i < lim.length; i++) {
    if (len <= lim[i]) return i;
  }
  return lim.length - 1;
}

export function penetration(depth, armor, rules = RULES_1) {
  if (armor <= 0) return 1;
  const x = depth / armor;
  if (x >= 1) return 1;
  if (x < rules.PENETRATION.minRatio) return 0;
  return x ** rules.PENETRATION.power;
}

// Map a nonzero 3D direction in ship-local frame (+x bow, +y up, +z starboard) to bit index 0..107
// (0..35 level 0 deg, 36..71 up +30 deg, 72..107 down -30 deg; 36 azimuths every 10 deg).
export function dirBit(lx, ly, lz) {
  if (lx === 0 && ly === 0 && lz === 0) return 0;
  let a = 0;
  if (lx !== 0 || lz !== 0) {
    a = ((Math.round(Math.atan2(lz, lx) / AZ_STEP) % AZ_COUNT) + AZ_COUNT) % AZ_COUNT;
  }
  if (ly === 0) return a;
  const horiz = Math.hypot(lx, lz);
  if (ly > horiz * TAN_15) return AZ_COUNT + a;
  if (ly < -horiz * TAN_15) return 2 * AZ_COUNT + a;
  return a;
}

const BOW_MASK = bitMask(dirBit(1, 0, 0));

// Part C: Build a standard ship data record (matching gun-list.js schema) from STANDARD_SHIP_SPECS.
export function standardShipData(clsName, { torpsOverride = null, fleet = 'std' } = {}) {
  const spec = STANDARD_SHIP_SPECS[clsName];
  if (!spec) throw new Error(`unknown standard ship: ${clsName}`);
  const guns = [];
  const pushSymmetric = (kind, bore, count) => {
    const sideN = Math.round(count / 3);
    const bothN = Math.max(0, count - 2 * sideN);
    for (let i = 0; i < bothN; i++) guns.push({ kind, bore, barrels: 1, turn: true, free: ALL_FREE, d: [1, 0, 0] });
    for (let i = 0; i < sideN; i++) guns.push({ kind, bore, barrels: 1, turn: true, free: PORT_MASK, d: [1, 0, 0] });
    for (let i = 0; i < sideN; i++) guns.push({ kind, bore, barrels: 1, turn: true, free: STBD_MASK, d: [1, 0, 0] });
  };
  for (const sp of spec.spinals) {
    for (let i = 0; i < sp.count; i++) {
      guns.push({ kind: 'spine', bore: sp.bore, barrels: 1, turn: false, free: BOW_MASK, d: [1, 0, 0] });
    }
  }
  for (const t of spec.turrets) pushSymmetric('rail', t.bore, t.count);
  if (spec.pd > 0) pushSymmetric('guard', 0.2, spec.pd);
  const torps = torpsOverride != null ? torpsOverride : spec.torps;
  return { id: spec.id, name: spec.name, fleet, len: spec.len, cells: torps * 8, guns };
}

export function gunProfile(gun, shipCls, fleet, rules = RULES_1) {
  const barrels = gun.barrels || 1;
  const d = gun.d || [1, 0, 0];
  const restYaw = Math.atan2(d[2], d[0]);
  const { free, freeAny, freeLo, freeHi } = unpackFree(gun.free);
  const PD = rules.POINT_DEFENSE;

  if (gun.kind === 'guard') {
    return {
      role: 'pd', size: PD.fighterHitSize, dmg: PD.fighterDmg, reload: PD.reload,
      depth: PD.fighterDepth, reach: PD.reach, turnRate: rules.TURRET_GUNS[0].turn * DEG,
      barrels: 1, free, freeAny, freeLo, freeHi, d, restYaw,
    };
  }

  const rateMult = fleet === rules.FACTION_RULES.nmbFleet ? rules.FACTION_RULES.nmbRateMult : 1;

  if (gun.kind === 'spine' || gun.kind === 'beam') {
    const classTier = rules.CLASS_STATS[shipCls].spinalTier;
    let boreCap = 3;
    for (let i = 0; i < rules.SPINAL_GUNS.length; i++) {
      if (gun.bore < rules.SPINAL_GUNS[i].maxBore) { boreCap = i; break; }
    }
    const size = Math.min(classTier, boreCap);
    const spec = rules.SPINAL_GUNS[size];
    return {
      role: 'spinal', size, dmg: spec.dmg, reload: spec.reload / rateMult,
      depth: spec.depth, reach: spec.reach, turnRate: 0, barrels, free, freeAny, freeLo, freeHi, d, restYaw,
    };
  }

  let size = rules.TURRET_GUNS.length - 1;
  for (let i = 0; i < rules.TURRET_GUNS.length; i++) {
    const lim = rules.TURRET_GUNS[i].maxBore;
    if (i === 0 ? gun.bore < lim : gun.bore <= lim) { size = i; break; }
  }
  size = Math.min(size, rules.CLASS_STATS[shipCls].maxTurret);
  if (fleet === rules.FACTION_RULES.unionFleet && barrels >= rules.FACTION_RULES.unionStepDownBarrels) {
    size = Math.max(0, size - 1);
  }
  const spec = rules.TURRET_GUNS[size];
  return {
    role: 'turret', size, dmg: spec.dmg, reload: spec.reload / rateMult,
    depth: spec.depth, reach: spec.reach, turnRate: spec.turn * DEG, barrels, free, freeAny, freeLo, freeHi, d, restYaw,
  };
}

export function shipBlueprint(shipData, { clsOverride = null, noTorps = false, rules = RULES_1, fightersOverride = null } = {}) {
  const cls = clsOverride != null ? clsOverride : classOf(shipData.len, rules);
  const st = rules.CLASS_STATS[cls];
  const fleet = shipData.fleet;
  const SIM = rules.SIM;
  const cosSpinal = Math.cos(SIM.spinalConeDeg * DEG);
  const weapons = [];
  const pds = [];
  for (const g of shipData.guns || []) {
    const prof = gunProfile(g, cls, fleet, rules);
    if (prof.role === 'pd') pds.push(prof);
    else weapons.push(prof);
  }
  const torps = noTorps ? 0 : Math.floor((shipData.cells || 0) / rules.TORPEDO.cellsPerTorp);
  const fighters = fightersOverride != null ? fightersOverride : (rules.CARRIERS.counts[shipData.id] || 0);

  const bestAtRange = (dist) => {
    let topDps = 0, topBearing = 0;
    for (const ang of PROBE_BEARINGS) {
      const lx = Math.cos(ang), lz = Math.sin(ang);
      const bit = dirBit(lx, 0, lz);
      let dps = 0;
      for (const w of weapons) {
        if (dist > w.reach || !hasLevelBit(w, bit)) continue;
        if (w.role === 'spinal' && (lx * w.d[0] + lz * w.d[2]) < cosSpinal) continue;
        dps += (w.dmg * w.barrels) / w.reload;
      }
      if (dps > topDps + 1e-9) { topDps = dps; topBearing = ang; }
    }
    return { dps: topDps, bearing: topBearing };
  };
  const rangeEval = SIM.probeRanges.map((r) => ({ r, ...bestAtRange(r) }));
  let bestDps = 0;
  for (const e of rangeEval) if (e.dps > bestDps) bestDps = e.dps;
  let optRange = SIM.probeRanges[1];
  let bestBearing = 0;
  if (bestDps > 0) {
    for (let i = rangeEval.length - 1; i >= 0; i--) {
      if (rangeEval[i].dps >= bestDps * SIM.optRangeDpsShare) {
        optRange = rangeEval[i].r;
        bestBearing = rangeEval[i].bearing;
        break;
      }
    }
  } else if (cls === 0) {
    optRange = SIM.probeRanges[0];
  }

  const workingSpinal = weapons.find((w) => w.role === 'spinal' && hasLevelBit(w, dirBit(w.d[0], 0, w.d[2]))) || null;
  const hasWorkingSpinal = workingSpinal !== null;
  const spinalBearing = workingSpinal ? workingSpinal.restYaw : 0;
  let maxWeaponReach = 0;
  for (const w of weapons) if (w.freeAny && w.reach > maxWeaponReach) maxWeaponReach = w.reach;

  return {
    id: shipData.id, name: shipData.name, fleet, len: shipData.len, cls,
    clsName: rules.CLASSES[cls], rulesName: rules.name, rawData: shipData, clsOverride, fightersOverride,
    maxHp: st.hp, maxShield: st.hp * rules.SHIELD.ratio, armor: st.armor,
    speed: st.speed, turn: st.turn * DEG, extraTargets: st.extraTargets, spreadPenalty: st.spreadPenalty,
    weapons, pds, torps, fighters, optRange, bestBearing, hasWorkingSpinal, spinalBearing, maxWeaponReach,
  };
}

function makeShipInstance(bp, side, id, x, z, yaw, rules, {
  noTurn = false, initialCooldownShare = rules.SIM.initialCooldownShare, shieldShare = 1, ambushSlewRad = 0,
} = {}) {
  const thp = rules.TURRET_HP;
  const weapons = bp.weapons.map((w) => {
    const isTurret = w.role === 'turret';
    const ts = isTurret ? thp.bySize[w.size] : null;
    return {
      ...w, cd: w.reload * initialCooldownShare, aimYaw: w.restYaw,
      lastTarget: null, switchCd: 0, ambushSlewLeft: isTurret ? ambushSlewRad : 0,
      hp: ts ? ts.hp : 0, maxHp: ts ? ts.hp : 0, armor: ts ? ts.armor : 0, alive: true,
    };
  });
  const pds = bp.pds.map((p) => ({
    ...p, cd: p.reload * initialCooldownShare, ambushSlewLeft: ambushSlewRad,
    hp: thp.pd.hp, maxHp: thp.pd.hp, armor: thp.pd.armor, alive: true,
  }));
  const initShield = bp.maxShield * shieldShare;
  return {
    id, side, bp, cls: bp.cls, isFighter: bp.cls === 0,
    x, z, yaw, cosYaw: Math.cos(yaw), sinYaw: Math.sin(yaw),
    nx: x, nz: z, nyaw: yaw, hasNext: false,
    hp: bp.maxHp, maxHp: bp.maxHp, shield: initShield, initShield, maxShield: bp.maxShield,
    shieldBroken: false, lastHitAt: -Infinity, armor: bp.armor, alive: true, fighterHitAt: -1,
    weapons, pds, torpsLeft: bp.torps, torpCd: 0,
    fightersLeft: bp.fighters, launchRate: bp.fighters > 0 ? bp.fighters / rules.CARRIERS.launchSeconds : 0,
    launchAcc: 0, noTurn, targets: null, targetTick: -100, hrPhase: 'attack', hrVolleyStart: -1,
  };
}

function pickTargets(ship, pool, k, targetMode, maxReach2, out) {
  const sx = ship.x, sz = ship.z;
  const baseLen = out.length;
  const limit = baseLen + k;
  const isLargest = targetMode === 'largest';
  const isSmallest = targetMode === 'smallest';
  const checkReach = (isLargest || isSmallest) && maxReach2 > 0;
  for (let i = 0; i < pool.length; i++) {
    const f = pool[i];
    const dx = f.x - sx, dz = f.z - sz;
    const d2 = dx * dx + dz * dz;
    const inR = checkReach ? (d2 <= maxReach2) : true;
    let pos = out.length;
    if (pos >= limit) {
      const last = out[pos - 1];
      const better = inR !== last.inR ? inR
        : isLargest && f.cls !== last.f.cls ? f.cls > last.f.cls
        : isSmallest && f.cls !== last.f.cls ? f.cls < last.f.cls
        : d2 !== last.d2 ? d2 < last.d2 : f.id < last.f.id;
      if (!better) continue;
      pos = limit - 1;
    } else {
      out.push(null);
    }
    while (pos > baseLen) {
      const prev = out[pos - 1];
      const better = inR !== prev.inR ? inR
        : isLargest && f.cls !== prev.f.cls ? f.cls > prev.f.cls
        : isSmallest && f.cls !== prev.f.cls ? f.cls < prev.f.cls
        : d2 !== prev.d2 ? d2 < prev.d2 : f.id < prev.f.id;
      if (!better) break;
      out[pos] = prev;
      pos--;
    }
    out[pos] = { f, d2, d: Math.sqrt(d2), inR };
  }
}

function resolvePlan(p) {
  if (!p) return PLANS.hold;
  if (typeof p === 'string') {
    if (!PLANS[p]) throw new Error(`unknown plan: ${p}`);
    return PLANS[p];
  }
  return { ...PLANS.hold, ...p };
}

// === Small module-level tick helpers so V8 TurboFan compiles every hot loop ===

function applyHit(ctx, h) {
  const target = h.target;
  const rawDmg = h.dmg;
  if (rawDmg <= 0) return;
  const rules = ctx.rules;
  target.lastHitAt = ctx.t;

  // Part B.7: gun unable to do half harm to hull behind broken shield shoots visible turrets/PD
  if (ctx.turretDamageOn && !h.isTorp && !h.ignoresArmor && target.shield <= 1e-9
    && penetration(h.depth, target.armor, rules) < ctx.TURRET_HP.hullPenThreshold) {
    const dx = h.sx - target.x, dz = h.sz - target.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    const inv = dist > 1e-6 ? 1 / dist : 1;
    const wx = dx * inv, wz = dz * inv;
    const tBit = dirBit(target.cosYaw * wx + target.sinYaw * wz, 0, -target.sinYaw * wx + target.cosYaw * wz);
    const visMounts = [];
    const tw = target.weapons;
    for (let i = 0; i < tw.length; i++) {
      const w = tw[i];
      if (w.role === 'turret' && w.alive && hasLevelBit(w, tBit) && penetration(h.depth, w.armor, rules) > 0) {
        visMounts.push(w);
      }
    }
    const tp = target.pds;
    for (let i = 0; i < tp.length; i++) {
      const p = tp[i];
      if (p.alive && hasLevelBit(p, tBit) && penetration(h.depth, p.armor, rules) > 0) {
        visMounts.push(p);
      }
    }
    if (visMounts.length > 0) {
      const m = visMounts[Math.floor(ctx.rngs[h.side]() * visMounts.length)];
      const mDmg = rawDmg * penetration(h.depth, m.armor, rules);
      const mHit = Math.min(m.hp, mDmg);
      m.hp -= mHit;
      if (m.hp <= 1e-9) {
        m.hp = 0;
        m.alive = false;
        ctx.stats[target.side].turretsLost++;
      }
      ctx.stats[h.side].damageDealt += mDmg;
      ctx.stats[target.side].overkill += mDmg - mHit;
      return;
    }
  }

  const shieldHit = Math.min(target.shield, rawDmg);
  if (shieldHit > 0) {
    target.shield -= shieldHit;
    if (target.isFighter && target.fighterHitAt < 0) target.fighterHitAt = ctx.t;
    if (ctx.SHIELD.brokenStaysGone && target.shield <= 1e-9) {
      target.shield = 0;
      target.shieldBroken = true;
    }
  }
  const rem = rawDmg - shieldHit;
  let hullDmg = 0;
  if (rem > 0) {
    const pen = h.ignoresArmor ? 1 : penetration(h.depth, target.armor, rules);
    hullDmg = rem * pen;
    if (!(h.isSpinal && h.shooterCls > target.cls)) {
      const cap = target.maxHp * ctx.DAMAGE_RULES.maxHullShare;
      if (hullDmg > cap) hullDmg = cap;
    }
    if (target.isFighter && target.fighterHitAt < 0) target.fighterHitAt = ctx.t;
  }
  const hullHit = Math.min(target.hp, hullDmg);
  target.hp -= hullHit;
  ctx.stats[h.side].damageDealt += shieldHit + hullDmg;
  ctx.stats[target.side].overkill += hullDmg - hullHit;
}

function stepShields(ctx, alive) {
  const { SHIELD, dt, t, noShieldRegen, stats } = ctx;
  const fHold = SHIELD.fighterHoldSeconds - 1e-9;
  const rDelay = SHIELD.regenDelay;
  const invRegen = dt / SHIELD.regenSeconds;
  for (let side = 0; side < 2; side++) {
    const list = alive[side];
    const st = stats[side];
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (s.isFighter) {
        if (s.shield > 0 && s.fighterHitAt >= 0 && t - s.fighterHitAt >= fHold) {
          st.shieldExpired += s.shield;
          s.shield = 0;
        }
      } else if (!noShieldRegen && !s.shieldBroken && s.shield < s.maxShield) {
        if (rDelay <= 0 || t - s.lastHitAt >= rDelay - 1e-9) {
          const before = s.shield;
          const next = before + s.maxShield * invRegen;
          s.shield = next < s.maxShield ? next : s.maxShield;
          st.shieldRegen += s.shield - before;
        }
      }
    }
  }
}

function stepTargetsAndMove(ctx, step, alive, aliveWar, aliveFighters, sleeping) {
  const { SIM, plans, dt, t, noMove, noTurn, speedMult } = ctx;
  const cxs = [0, 0], czs = [0, 0];
  for (let side = 0; side < 2; side++) {
    const grp = aliveWar[side].length ? aliveWar[side] : alive[side];
    let cx = 0, cz = 0;
    for (let i = 0; i < grp.length; i++) { cx += grp[i].x; cz += grp[i].z; }
    cxs[side] = cx / grp.length;
    czs[side] = cz / grp.length;
  }

  const refresh = SIM.targetRefreshTicks;
  const probe0 = SIM.probeRanges[0];
  const probeLast = SIM.probeRanges[SIM.probeRanges.length - 1];

  for (let side = 0; side < 2; side++) {
    const foes = alive[1 - side];
    const foeWars = aliveWar[1 - side];
    const foeFtrs = aliveFighters[1 - side];
    const gcx = cxs[side], gcz = czs[side];
    const pl = plans[side];
    const list = alive[side];
    const isSleep = sleeping[side];
    const warCount = aliveWar[side].length;
    const isEchelon = pl.formation === 'echelon' && warCount > 1 && !ctx.ambush;
    let minDepth = 0, leadX = gcx, leadZ = gcz, leadSpeed = Infinity, ax = side === 0 ? 1 : -1, az = 0;
    if (isEchelon) {
      minDepth = Infinity;
      const wars = aliveWar[side];
      for (let i = 0; i < warCount; i++) {
        const d = SIM.echelonDepth[wars[i].cls] || 0;
        if (d < minDepth) minDepth = d;
      }
      let lx = 0, lz = 0, lcnt = 0;
      for (let i = 0; i < warCount; i++) {
        const w = wars[i];
        if ((SIM.echelonDepth[w.cls] || 0) === minDepth) {
          lx += w.x; lz += w.z; lcnt++;
          if (w.bp.speed < leadSpeed) leadSpeed = w.bp.speed;
        }
      }
      leadX = lx / lcnt; leadZ = lz / lcnt;
      const adx = cxs[1 - side] - leadX, adz = czs[1 - side] - leadZ;
      const ad = Math.sqrt(adx * adx + adz * adz);
      if (ad > 1e-6) { ax = adx / ad; az = adz / ad; }
    }

    const torpReach = ctx.TORPEDO.reach;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      s.hasNext = false;
      const maxT = 1 + s.bp.extraTargets;
      let picked = s.targets;
      let stale = !picked || picked.length === 0 || step - s.targetTick >= refresh;
      if (!stale) {
        for (let j = 0; j < picked.length; j++) {
          const q = picked[j];
          if (!q.f.alive) { stale = true; break; }
          const dx = q.f.x - s.x, dz = q.f.z - s.z;
          q.d2 = dx * dx + dz * dz;
          q.d = Math.sqrt(q.d2);
        }
      }
      if (stale) {
        picked = [];
        const primaryPool = foeWars.length ? foeWars : foes;
        const tMode = s.isFighter ? 'nearest' : pl.targetMode;
        const atkR = s.torpsLeft > 0 && torpReach > s.bp.maxWeaponReach ? torpReach : s.bp.maxWeaponReach;
        const maxR2 = atkR * atkR;
        pickTargets(s, primaryPool, maxT, tMode, maxR2, picked);
        if (picked.length < maxT && !s.isFighter && foeWars.length > 0 && foeFtrs.length > 0) {
          pickTargets(s, foeFtrs, maxT - picked.length, 'nearest', maxR2, picked);
        }
        s.targets = picked;
        s.targetTick = step;
      }

      if (isSleep) continue;
      const main = picked[0];
      if (!main) continue;

      if (!noMove && speedMult > 0) {
        const dx = main.f.x - s.x, dz = main.f.z - s.z;
        const dist = main.d;
        const ux = dist > 1e-6 ? dx / dist : (side === 0 ? 1 : -1);
        const uz = dist > 1e-6 ? dz / dist : 0;
        const angTo = Math.atan2(dz, dx);
        const opt = s.bp.optRange;
        const moveMode = s.isFighter ? 'hold' : pl.move;

        let vx = 0, vz = 0;
        let wantYaw = wrapAngle(angTo - s.bp.bestBearing);

        if (moveMode === 'charge') {
          const goal = opt < probe0 ? opt : probe0;
          if (dist > goal * SIM.rangeCloseMult) { vx = ux; vz = uz; }
          else if (dist < goal * SIM.rangeBackMult) {
            vx = -ux * SIM.backoffBack - uz * SIM.backoffSide;
            vz = -uz * SIM.backoffBack + ux * SIM.backoffSide;
          } else { vx = -uz * SIM.orbitSide; vz = ux * SIM.orbitSide; }
        } else if (moveMode === 'kite') {
          vx = -ux; vz = -uz;
        } else if (moveMode === 'hitAndRun') {
          if (s.hrPhase === 'retreat') {
            vx = -ux; vz = -uz;
            wantYaw = Math.atan2(-dz, -dx);
            if (dist >= SIM.hitAndRunRetreatDist) { s.hrPhase = 'attack'; s.hrVolleyStart = -1; }
          } else {
            if (s.bp.hasWorkingSpinal) wantYaw = wrapAngle(angTo - s.bp.spinalBearing);
            const attackDist = s.bp.hasWorkingSpinal ? probeLast : opt;
            if (dist > attackDist * SIM.rangeCloseMult) { vx = ux; vz = uz; }
            else {
              vx = -uz * SIM.orbitSide; vz = ux * SIM.orbitSide;
              if (!s.bp.hasWorkingSpinal) {
                if (s.hrVolleyStart < 0) s.hrVolleyStart = t;
                else if (t - s.hrVolleyStart >= SIM.hitAndRunVolleySeconds) s.hrPhase = 'retreat';
              }
            }
          }
        } else {
          if (dist > opt * SIM.rangeCloseMult) { vx = ux; vz = uz; }
          else if (dist < opt * SIM.rangeBackMult) {
            vx = -ux * SIM.backoffBack - uz * SIM.backoffSide;
            vz = -uz * SIM.backoffBack + ux * SIM.backoffSide;
          } else { vx = -uz * SIM.orbitSide; vz = ux * SIM.orbitSide; }
        }

        // Maintain echelon depth behind lead class (BC 1 km, Cr 3 km, Fr 4 km) and exempt echelon from centroid cohesion pull
        let speedCap = Infinity;
        const myDepth = isEchelon && !s.isFighter ? ((SIM.echelonDepth[s.cls] || 0) - minDepth) : 0;
        if (myDepth > 0 && moveMode !== 'kite' && !(moveMode === 'hitAndRun' && s.hrPhase === 'retreat')) {
          const ahead = (s.x - leadX) * ax + (s.z - leadZ) * az;
          const err = ahead + myDepth; // > 0 means ahead of assigned echelon depth behind lead
          const fProj = vx * ax + vz * az;
          if (err > 50) {
            if (fProj > 0) { vx -= fProj * ax; vz -= fProj * az; }
            if (err > 200) { vx -= ax * 0.35; vz -= az * 0.35; }
          } else if (err >= -50 && fProj > 0) {
            speedCap = leadSpeed * speedMult;
          }
        } else if (!isEchelon && !s.isFighter && warCount > 1 && !(moveMode === 'hitAndRun' && s.hrPhase === 'retreat')) {
          const cdx = gcx - s.x, cdz = gcz - s.z;
          const cd = Math.sqrt(cdx * cdx + cdz * cdz);
          if (cd > SIM.cohesionDist) {
            const rawPull = (cd - SIM.cohesionDist) / SIM.cohesionDist;
            const pull = rawPull < SIM.maxCohesionPull ? rawPull : SIM.maxCohesionPull;
            vx = vx * (1 - pull) + (cdx / cd) * pull;
            vz = vz * (1 - pull) + (cdz / cd) * pull;
          }
        }

        const vl = Math.sqrt(vx * vx + vz * vz);
        let effSpeed = s.bp.speed * speedMult;
        if (effSpeed > speedCap) effSpeed = speedCap;
        if (vl > 1e-6 && SIM.reverseSpeedMult < 1) {
          const fdot = (vx / vl) * s.cosYaw + (vz / vl) * s.sinYaw;
          if (moveMode === 'kite') effSpeed *= SIM.reverseSpeedMult;
          else if (fdot < 0) effSpeed *= 1 + (1 - SIM.reverseSpeedMult) * fdot;
        }
        const stepDist = effSpeed * dt;
        s.nx = vl > 1e-6 ? s.x + (vx / vl) * stepDist : s.x;
        s.nz = vl > 1e-6 ? s.z + (vz / vl) * stepDist : s.z;
        const diff = wrapAngle(wantYaw - s.yaw);
        const maxTurn = s.bp.turn * dt;
        s.nyaw = noTurn ? wantYaw : wrapAngle(s.yaw + Math.max(-maxTurn, Math.min(maxTurn, diff)));
        s.hasNext = true;
      } else if (!noTurn) {
        const angTo = Math.atan2(main.f.z - s.z, main.f.x - s.x);
        const wantYaw = (!s.isFighter && pl.move === 'hitAndRun' && s.bp.hasWorkingSpinal)
          ? wrapAngle(angTo - s.bp.spinalBearing)
          : wrapAngle(angTo - s.bp.bestBearing);
        const diff = wrapAngle(wantYaw - s.yaw);
        const maxTurn = s.bp.turn * dt;
        s.nx = s.x; s.nz = s.z;
        s.nyaw = wrapAngle(s.yaw + Math.max(-maxTurn, Math.min(maxTurn, diff)));
        s.hasNext = true;
      }
    }
  }
}

function stepPointDefense(ctx, alive, aliveFighters, sleeping, pendingHits) {
  const { POINT_DEFENSE, SIM, CREW, HIT_CHANCE, dt, torpedoes, rngs, stats, crewHitMult, noMiss, noRangeLoss, noHullDegrade } = ctx;
  const pdReach = POINT_DEFENSE.reach;
  const pdReach2 = pdReach * pdReach;
  const crewOn = CREW.enabled;
  const rangeLossOn = crewOn && !noRangeLoss;
  const hullDegOn = crewOn && !noHullDegrade;

  for (let side = 0; side < 2; side++) {
    if (sleeping[side]) continue;
    const rng = rngs[side];
    const st = stats[side];
    const enemyTorps = [];
    for (let i = 0; i < torpedoes.length; i++) {
      const tp = torpedoes[i];
      if (tp.alive && tp.side !== side) enemyTorps.push(tp);
    }
    const enemyFighters = aliveFighters[1 - side];
    const hasTargets = enemyTorps.length > 0 || enemyFighters.length > 0;
    const list = alive[side];

    for (let si = 0; si < list.length; si++) {
      const s = list[si];
      const pds = s.pds;
      if (pds.length === 0) continue;
      const hullRate = hullDegOn ? (CREW.hullFireBase + CREW.hullFireScale * (s.hp / s.maxHp)) : 1;
      if (!hasTargets) {
        for (let pi = 0; pi < pds.length; pi++) {
          const pd = pds[pi];
          if (!pd.alive) continue;
          if (pd.ambushSlewLeft > 1e-9) { pd.ambushSlewLeft = Math.max(0, pd.ambushSlewLeft - pd.turnRate * dt); continue; }
          pd.cd -= dt * hullRate;
          if (pd.cd < 0) pd.cd = 0;
        }
        continue;
      }

      const sc = s.cosYaw, ss = s.sinYaw;
      let nearTorps = null;
      for (let i = 0; i < enemyTorps.length; i++) {
        const tp = enemyTorps[i];
        const dx = tp.x - s.x, dz = tp.z - s.z;
        const d2 = dx * dx + dz * dz;
        if (d2 <= pdReach2) {
          const d = Math.sqrt(d2);
          const inv = d > 1e-6 ? 1 / d : 1;
          const wx = dx * inv, wz = dz * inv;
          if (!nearTorps) nearTorps = [];
          nearTorps.push({ tp, d, bit: dirBit(sc * wx + ss * wz, 0, -ss * wx + sc * wz) });
        }
      }
      let nearFighters = null;
      for (let i = 0; i < enemyFighters.length; i++) {
        const f = enemyFighters[i];
        const dx = f.x - s.x, dz = f.z - s.z;
        const d2 = dx * dx + dz * dz;
        if (d2 <= pdReach2) {
          const d = Math.sqrt(d2);
          const inv = d > 1e-6 ? 1 / d : 1;
          const wx = dx * inv, wz = dz * inv;
          if (!nearFighters) nearFighters = [];
          nearFighters.push({ f, d, bit: dirBit(sc * wx + ss * wz, 0, -ss * wx + sc * wz) });
        }
      }

      for (let pi = 0; pi < pds.length; pi++) {
        const pd = pds[pi];
        if (!pd.alive) continue;
        if (pd.ambushSlewLeft > 1e-9) { pd.ambushSlewLeft = Math.max(0, pd.ambushSlewLeft - pd.turnRate * dt); continue; }
        pd.cd -= dt * hullRate;
        if (pd.cd > 1e-9) continue;

        let bestTorp = null, bestTd = Infinity;
        if (nearTorps && pd.freeAny) {
          for (let i = 0; i < nearTorps.length; i++) {
            const q = nearTorps[i];
            if (!q.tp.alive) continue;
            const score = q.tp.target === s ? q.d * SIM.pdSelfTorpBias : q.d;
            if (score >= bestTd) continue;
            if (!hasLevelBit(pd, q.bit)) continue;
            bestTd = score; bestTorp = q.tp;
          }
        }
        if (bestTorp) {
          pd.cd += pd.reload;
          if (rng() < POINT_DEFENSE.torpStop) {
            bestTorp.alive = false;
            st.torpsStopped++;
          }
          continue;
        }

        let bestF = null, bestFd = Infinity;
        if (nearFighters && pd.freeAny) {
          for (let i = 0; i < nearFighters.length; i++) {
            const q = nearFighters[i];
            if (q.d >= bestFd) continue;
            if (!hasLevelBit(pd, q.bit)) continue;
            bestFd = q.d; bestF = q.f;
          }
        }
        if (bestF) {
          pd.cd += pd.reload;
          st.shots++;
          const rangeMult = rangeLossOn ? Math.max(1 - CREW.rangeLossAtFull, 1 - CREW.rangeLossAtFull * (bestFd / pd.reach)) : 1;
          const hitP = noMiss ? 1 : HIT_CHANCE[POINT_DEFENSE.fighterHitSize][bestF.cls] * crewHitMult[side] * rangeMult;
          if (noMiss || rng() < hitP) {
            st.hits++;
            pendingHits.push({
              side, shooterCls: s.cls, target: bestF,
              dmg: pd.dmg, depth: pd.depth, isSpinal: false, ignoresArmor: false, isTorp: false, sx: s.x, sz: s.z,
            });
          }
        } else {
          pd.cd = 0;
        }
      }
    }
  }
}

function stepWeapons(ctx, alive, aliveWar, sleeping, pendingHits) {
  const {
    TORPEDO, SIM, CREW, HIT_CHANCE, DAMAGE_RULES, dt, cosSpinal, turretAimRad,
    modes, plans, salvoOpen, rngs, stats, torpedoes, crewHitMult, switchSec,
    noMiss, noTurn, noRangeLoss, noHullDegrade,
  } = ctx;
  const crewOn = CREW.enabled;
  const rangeLossOn = crewOn && !noRangeLoss;
  const hullDegOn = crewOn && !noHullDegrade;

  for (let side = 0; side < 2; side++) {
    if (sleeping[side]) continue;
    const rng = rngs[side];
    const mode = modes[side];
    const pl = plans[side];
    const st = stats[side];
    const swSec = switchSec[side];
    const cHit = crewHitMult[side];
    const isSpread = mode === 'spread';

    if (pl.torpMode === 'salvo' && !salvoOpen[side]) {
      let totalT = 0, readyT = 0;
      const wars = aliveWar[side];
      for (let i = 0; i < wars.length; i++) {
        const s = wars[i];
        if (s.torpsLeft <= 0) continue;
        totalT++;
        const tgts = s.targets;
        if (tgts) {
          for (let k = 0; k < tgts.length; k++) {
            if (tgts[k].d <= TORPEDO.reach) { readyT++; break; }
          }
        }
      }
      if (totalT > 0 && readyT / totalT >= SIM.salvoReachShare - 1e-9) salvoOpen[side] = true;
    }

    const list = alive[side];
    for (let si = 0; si < list.length; si++) {
      const s = list[si];
      const targets = s.targets;
      if (!targets || targets.length === 0) continue;
      const nTgt = targets.length;
      const hullRate = hullDegOn ? (CREW.hullFireBase + CREW.hullFireScale * (s.hp / s.maxHp)) : 1;

      if (s.torpsLeft > 0) {
        s.torpCd -= dt;
        if (s.torpCd <= 1e-9) {
          const gateOpen = pl.torpMode !== 'salvo' || salvoOpen[side];
          let tgt = null;
          if (gateOpen) {
            for (let k = 0; k < nTgt; k++) {
              if (targets[k].d <= TORPEDO.reach && !targets[k].f.isFighter) { tgt = targets[k]; break; }
            }
            if (!tgt) {
              for (let k = 0; k < nTgt; k++) {
                if (targets[k].d <= TORPEDO.reach) { tgt = targets[k]; break; }
              }
            }
          }
          if (tgt) {
            s.torpsLeft--;
            s.torpCd = TORPEDO.launchInterval;
            st.torpsFired++;
            torpedoes.push({
              side, shooterCls: s.cls, target: tgt.f, x: s.x, z: s.z,
              dmg: TORPEDO.dmg, depth: TORPEDO.depth, ignoresArmor: TORPEDO.ignoresArmor,
              alive: true, arrived: false,
            });
          } else {
            s.torpCd = 0;
          }
        }
      }

      const weapons = s.weapons;
      const nWeapons = weapons.length;
      if (nWeapons === 0) continue;

      let anyInReach = false;
      const maxR = s.bp.maxWeaponReach;
      for (let k = 0; k < nTgt; k++) {
        if (targets[k].d <= maxR) { anyInReach = true; break; }
      }
      if (!anyInReach) {
        for (let wi = 0; wi < nWeapons; wi++) {
          const g = weapons[wi];
          if (!g.alive) continue;
          if (g.ambushSlewLeft > 1e-9) { g.ambushSlewLeft = Math.max(0, g.ambushSlewLeft - g.turnRate * dt); continue; }
          g.cd -= dt * hullRate;
          if (g.cd < 0) g.cd = 0;
        }
        continue;
      }

      const sc = s.cosYaw, ss = s.sinYaw;
      const tBit = ctx.tBit, tLx = ctx.tLx, tLz = ctx.tLz, tAng = ctx.tAng;
      for (let k = 0; k < nTgt; k++) {
        const cand = targets[k];
        const dx = cand.f.x - s.x, dz = cand.f.z - s.z;
        const inv = cand.d > 1e-6 ? 1 / cand.d : 1;
        const wx = dx * inv, wz = dz * inv;
        const lx = sc * wx + ss * wz;
        const lz = -ss * wx + sc * wz;
        tLx[k] = lx; tLz[k] = lz;
        tBit[k] = dirBit(lx, 0, lz);
        tAng[k] = wrapAngle(Math.atan2(dz, dx) - s.yaw);
      }

      const chosenIdx = ctx.chosenIdx;
      let engagedMask = 0;
      for (let wi = 0; wi < nWeapons; wi++) {
        const g = weapons[wi];
        if (!g.alive || !g.freeAny) { chosenIdx[wi] = -1; continue; }
        let hitK = -1;
        const isSp = g.role === 'spinal';
        const startK = (isSpread && nTgt > 1) ? (wi % nTgt) : 0;
        for (let stepK = 0; stepK < nTgt; stepK++) {
          const k = (startK + stepK) % nTgt;
          if (targets[k].d > g.reach) continue;
          if (!hasLevelBit(g, tBit[k])) continue;
          if (isSp && !s.noTurn && (tLx[k] * g.d[0] + tLz[k] * g.d[2]) < cosSpinal) continue;
          hitK = k;
          break;
        }
        chosenIdx[wi] = hitK;
        if (isSpread && hitK >= 0) engagedMask |= (1 << hitK);
      }

      let spreadFurther = 0;
      if (isSpread) {
        let cnt = 0, m = engagedMask;
        while (m) { m &= (m - 1); cnt++; }
        spreadFurther = cnt > 1 ? cnt - 1 : 0;
      }
      const spreadMult = spreadFurther > 0
        ? Math.max(SIM.minSpreadHitMult, 1 - s.bp.spreadPenalty * spreadFurther)
        : 1;

      for (let wi = 0; wi < nWeapons; wi++) {
        const g = weapons[wi];
        if (!g.alive) continue;
        const ck = chosenIdx[wi];
        if (g.ambushSlewLeft > 1e-9) {
          g.ambushSlewLeft = Math.max(0, g.ambushSlewLeft - g.turnRate * dt);
          if (g.ambushSlewLeft <= 1e-9 && ck >= 0) g.aimYaw = tAng[ck];
          continue;
        }
        g.cd -= dt * hullRate;
        if (ck < 0) { if (g.cd < 0) g.cd = 0; continue; }
        const chosen = targets[ck];

        if (swSec > 0) {
          if (g.lastTarget !== null && g.lastTarget !== chosen.f) g.switchCd = swSec;
          g.lastTarget = chosen.f;
          if (g.switchCd > 1e-9) {
            g.switchCd -= dt;
            if (g.cd < 0) g.cd = 0;
            continue;
          }
        }

        if (g.role === 'turret' && !noTurn) {
          const want = tAng[ck];
          const diff = wrapAngle(want - g.aimYaw);
          const maxStep = g.turnRate * dt;
          if (Math.abs(diff) <= maxStep) {
            g.aimYaw = want;
          } else {
            g.aimYaw = wrapAngle(g.aimYaw + Math.sign(diff) * maxStep);
            if (Math.abs(wrapAngle(want - g.aimYaw)) > turretAimRad) {
              if (g.cd < 0) g.cd = 0;
              continue;
            }
          }
        }

        if (g.cd > 1e-9) continue;
        g.cd += g.reload;

        const isSpinal = g.role === 'spinal';
        if (isSpinal && !s.isFighter && pl.move === 'hitAndRun' && s.hrPhase === 'attack') {
          s.hrPhase = 'retreat';
        }
        const bigSpinal = isSpinal && s.cls > chosen.f.cls;
        const rangeMult = rangeLossOn
          ? Math.max(1 - CREW.rangeLossAtFull, 1 - CREW.rangeLossAtFull * (chosen.d / g.reach))
          : 1;
        let hitP = HIT_CHANCE[g.size][chosen.f.cls] * spreadMult * cHit * rangeMult;
        if (bigSpinal) hitP *= (1 - DAMAGE_RULES.bigSpinalDodge);

        for (let b = 0; b < g.barrels; b++) {
          st.shots++;
          if (noMiss || (hitP > 0 && rng() < hitP)) {
            st.hits++;
            pendingHits.push({
              side, shooterCls: s.cls, target: chosen.f,
              dmg: g.dmg, depth: g.depth, isSpinal, ignoresArmor: false, isTorp: false, sx: s.x, sz: s.z,
            });
          }
        }
      }
    }
  }
}

// Run one complete battle between two arrays of ship blueprints (or raw shipData entries).
export function fight(listA, listB, opts = {}) {
  const rules = opts.rules || RULES_1;
  const { SIM, SHIELD, TORPEDO, POINT_DEFENSE, CARRIERS, HIT_CHANCE, DAMAGE_RULES, CREW, TURRET_HP, AMBUSH } = rules;

  const {
    seed = 1,
    ambush = false,
    startDist = ambush ? AMBUSH.startDist : SIM.startDist,
    speedMult = 1,
    noMove = false,
    noMiss = false,
    noShieldRegen = false,
    noTurn = false,
    noTorps = false,
    noFighters = false,
    noTurretDamage = false,
    noRangeLoss = false,
    noHullDegrade = false,
    fireMode = 'focus',
    plan = 'hold',
    crew = CREW.defaultCrew,
    maxSeconds = SIM.maxSeconds,
    fighterBps = null,
    initialCooldownShare = SIM.initialCooldownShare,
  } = opts;

  const modes = Array.isArray(fireMode) ? fireMode : [fireMode, fireMode];
  const plans = Array.isArray(plan) ? [resolvePlan(plan[0]), resolvePlan(plan[1])] : [resolvePlan(plan), resolvePlan(plan)];
  const crews = Array.isArray(crew) ? crew : [crew, crew];
  const dt = SIM.dt;
  const crewHitMult = [
    CREW.enabled ? CREW.hitBase + CREW.hitPerLevel * crews[0] : 1,
    CREW.enabled ? CREW.hitBase + CREW.hitPerLevel * crews[1] : 1,
  ];
  const crew5Hit = CREW.enabled ? CREW.hitBase + CREW.hitPerLevel * 5 : 1;
  const torpHitP = [
    TORPEDO.hitAtCrew5 < 1 ? Math.min(1, TORPEDO.hitAtCrew5 * (crewHitMult[0] / crew5Hit)) : 1,
    TORPEDO.hitAtCrew5 < 1 ? Math.min(1, TORPEDO.hitAtCrew5 * (crewHitMult[1] / crew5Hit)) : 1,
  ];
  const switchSec = [
    CREW.enabled ? Math.max(0, (CREW.switchBase - crews[0] / CREW.switchCrewDiv) * CREW.switchScale) : 0,
    CREW.enabled ? Math.max(0, (CREW.switchBase - crews[1] / CREW.switchCrewDiv) * CREW.switchScale) : 0,
  ];

  const rngs = [makeRng(seed * 2 + 1), makeRng(seed * 2 + 2)];
  const toBp = (item) => (item.weapons && item.rulesName === rules.name
    ? item
    : shipBlueprint(item.rawData || item, {
      clsOverride: item.clsOverride ?? null,
      fightersOverride: item.fightersOverride ?? null,
      noTorps,
      rules,
    }));
  const bpsA = listA.map(toBp);
  const bpsB = listB.map(toBp);

  const ships = [];
  let nextId = 0;
  let maxWeaponsPerShip = 16;

  const placeSide = (bps, side) => {
    const isAmbushDef = ambush && side === 1;
    const dir = ambush ? 1 : (side === 0 ? 1 : -1);
    const baseX = ambush ? (side === 0 ? -startDist : 0) : (-dir * (startDist / 2));
    const baseYaw = ambush ? 0 : (side === 0 ? 0 : Math.PI);
    const shieldShare = isAmbushDef ? AMBUSH.defenderShieldShare : 1;
    const ambushSlewRad = isAmbushDef ? AMBUSH.turretExtraTurnDeg * DEG : 0;

    if (plans[side].formation === 'echelon' && !ambush) {
      let minDepth = Infinity;
      const byDepth = new Map();
      for (const bp of bps) {
        const d = SIM.echelonDepth[bp.cls] || 0;
        if (d < minDepth) minDepth = d;
        if (!byDepth.has(d)) byDepth.set(d, []);
        byDepth.get(d).push(bp);
      }
      if (!Number.isFinite(minDepth)) minDepth = 0;
      for (const [depth, grp] of byDepth) {
        const relDepth = depth - minDepth;
        for (let i = 0; i < grp.length; i++) {
          const bp = grp[i];
          if (bp.weapons.length > maxWeaponsPerShip) maxWeaponsPerShip = bp.weapons.length;
          const zOff = (i - (grp.length - 1) / 2) * SIM.formationSpacing * dir;
          const yaw = (noTurn || isAmbushDef) ? baseYaw : wrapAngle(baseYaw - bp.bestBearing);
          const s = makeShipInstance(bp, side, nextId++, baseX - relDepth * dir, zOff, yaw, rules, {
            noTurn, initialCooldownShare, shieldShare, ambushSlewRad,
          });
          if (noTorps) s.torpsLeft = 0;
          if (noFighters) { s.fightersLeft = 0; s.launchRate = 0; }
          ships.push(s);
        }
      }
      return;
    }

    const cols = Math.ceil(Math.sqrt(bps.length));
    const rows = Math.ceil(bps.length / cols);
    const spacing = ambush ? SIM.formationSpacing * 0.5 : SIM.formationSpacing;
    for (let i = 0; i < bps.length; i++) {
      const bp = bps[i];
      if (bp.weapons.length > maxWeaponsPerShip) maxWeaponsPerShip = bp.weapons.length;
      const row = Math.floor(i / cols);
      const col = i % cols;
      const zOff = (col - (cols - 1) / 2) * spacing * dir;
      const xOff = ambush ? -(row - (rows - 1) / 2) * spacing * dir : -row * spacing * dir;
      const yaw = (noTurn || isAmbushDef) ? baseYaw : wrapAngle(baseYaw - bp.bestBearing);
      const s = makeShipInstance(bp, side, nextId++, baseX + xOff, zOff, yaw, rules, {
        noTurn, initialCooldownShare, shieldShare, ambushSlewRad,
      });
      if (noTorps) s.torpsLeft = 0;
      if (noFighters) { s.fightersLeft = 0; s.launchRate = 0; }
      ships.push(s);
    }
  };
  placeSide(bpsA, 0);
  placeSide(bpsB, 1);

  const initialWarships = [
    ships.filter((s) => s.side === 0 && !s.isFighter).length,
    ships.filter((s) => s.side === 1 && !s.isFighter).length,
  ];
  const initialTotalShips = [
    ships.filter((s) => s.side === 0).length,
    ships.filter((s) => s.side === 1).length,
  ];
  const hasSov = [ships.some((s) => s.side === 0 && s.cls === 6), ships.some((s) => s.side === 1 && s.cls === 6)];
  const hadEscorts = [
    ships.some((s) => s.side === 0 && s.cls !== 6 && !s.isFighter),
    ships.some((s) => s.side === 1 && s.cls !== 6 && !s.isFighter),
  ];
  const escortsGoneAt = [-1, -1];
  const sovDiedAt = [-1, -1];
  const stats = [
    { damageDealt: 0, overkill: 0, shieldRegen: 0, shieldExpired: 0, shots: 0, hits: 0, torpsFired: 0, torpsStopped: 0, fightersLaunched: 0, turretsLost: 0 },
    { damageDealt: 0, overkill: 0, shieldRegen: 0, shieldExpired: 0, shots: 0, hits: 0, torpsFired: 0, torpsStopped: 0, fightersLaunched: 0, turretsLost: 0 },
  ];
  const torpedoes = [];

  const ctx = {
    rules, SIM, SHIELD, TORPEDO, POINT_DEFENSE, CARRIERS, HIT_CHANCE, DAMAGE_RULES, CREW, TURRET_HP, AMBUSH,
    dt, cosSpinal: Math.cos(SIM.spinalConeDeg * DEG), turretAimRad: SIM.turretAimDeg * DEG,
    turretDamageOn: TURRET_HP.enabled && !noTurretDamage,
    crewHitMult, torpHitP, switchSec, modes, plans, rngs, stats, torpedoes, salvoOpen: [false, false],
    ambush, speedMult, noMove, noMiss, noShieldRegen, noTurn, noTorps, noHullDegrade, noRangeLoss,
    t: 0,
    // Scratch typed arrays reused across every ship and tick (zero GC pressure)
    tBit: new Int32Array(32), tLx: new Float64Array(32), tLz: new Float64Array(32), tAng: new Float64Array(32),
    chosenIdx: new Int32Array(Math.max(64, maxWeaponsPerShip + 8)),
  };

  const getFighterBp = (fleet) => (
    fighterBps ? (fighterBps[fleet] || fighterBps[CARRIERS.fallbackFighter] || fighterBps.std || fighterBps.exu || null) : null
  );

  let winner = -1;
  const maxSteps = Math.ceil(maxSeconds / dt);
  for (let step = 0; step < maxSteps; step++) {
    const alive = [[], []];
    const aliveWar = [[], []];
    const aliveFighters = [[], []];
    for (let i = 0; i < ships.length; i++) {
      const s = ships[i];
      if (!s.alive) continue;
      alive[s.side].push(s);
      if (s.isFighter) aliveFighters[s.side].push(s);
      else aliveWar[s.side].push(s);
    }

    const active0 = initialWarships[0] > 0 ? aliveWar[0].length : alive[0].length;
    const active1 = initialWarships[1] > 0 ? aliveWar[1].length : alive[1].length;
    if (active0 === 0 || active1 === 0) {
      winner = active0 > 0 ? 0 : active1 > 0 ? 1 : -1;
      break;
    }

    // Exact fast-path for permanent kite-vs-kite disengagement once beyond max weapon reach
    if (plans[0].move === 'kite' && plans[1].move === 'kite' && !noMove && speedMult > 0
      && torpedoes.length === 0 && aliveFighters[0].length === 0 && aliveFighters[1].length === 0
      && ctx.t > CARRIERS.launchSeconds + 2 && (step & 15) === 0) {
      let minD2 = Infinity;
      for (let i = 0; i < alive[0].length; i++) {
        const a = alive[0][i];
        for (let j = 0; j < alive[1].length; j++) {
          const b = alive[1][j];
          const d2 = (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
          if (d2 < minD2) minD2 = d2;
        }
      }
      if (minD2 > 18000 * 18000) { ctx.t = maxSeconds; winner = -1; break; }
    }

    const sleeping = [false, ambush && ctx.t < AMBUSH.sleepSeconds - 1e-9];
    for (let side = 0; side < 2; side++) {
      if (hasSov[side] && hadEscorts[side] && escortsGoneAt[side] < 0) {
        if (!aliveWar[side].some((s) => s.cls !== 6) && aliveWar[side].some((s) => s.cls === 6)) {
          escortsGoneAt[side] = ctx.t;
        }
      }
    }

    // 1. Carrier launches
    if (!noFighters) {
      for (let side = 0; side < 2; side++) {
        if (sleeping[side]) continue;
        const launchEnd = (ambush && side === 1 ? AMBUSH.sleepSeconds : 0) + CARRIERS.launchSeconds + 1e-9;
        if (ctx.t > launchEnd) continue;
        for (let ci = 0; ci < aliveWar[side].length; ci++) {
          const c = aliveWar[side][ci];
          if (c.fightersLeft <= 0 || c.launchRate <= 0) continue;
          const fBp = getFighterBp(c.bp.fleet);
          if (!fBp) continue;
          c.launchAcc += c.launchRate * dt;
          while (c.launchAcc >= 1 - 1e-9 && c.fightersLeft > 0) {
            c.launchAcc -= 1;
            c.fightersLeft--;
            const ang = (rngs[side]() - 0.5) * SIM.fighterSpawnSpreadRad;
            const f = makeShipInstance(
              fBp, side, nextId++,
              c.x + Math.cos(c.yaw + ang) * SIM.fighterSpawnOffset,
              c.z + Math.sin(c.yaw + ang) * SIM.fighterSpawnOffset,
              c.yaw, rules, { noTurn, initialCooldownShare },
            );
            if (noTorps) f.torpsLeft = 0;
            ships.push(f);
            alive[side].push(f);
            aliveFighters[side].push(f);
            stats[side].fightersLaunched++;
          }
        }
      }
    }

    // 2-5. Shields, targeting & movement, torpedoes & PD, weapons
    stepShields(ctx, alive);
    stepTargetsAndMove(ctx, step, alive, aliveWar, aliveFighters, sleeping);

    const pendingHits = [];
    for (let i = 0; i < torpedoes.length; i++) {
      const tp = torpedoes[i];
      if (!tp.alive) continue;
      if (!tp.target.alive) { tp.alive = false; continue; }
      const dx = tp.target.x - tp.x, dz = tp.target.z - tp.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      const stepD = TORPEDO.speed * dt;
      if (d <= stepD) {
        if (d > 1e-6) {
          const eps = d < 1 ? d : 1;
          tp.x = tp.target.x - (dx / d) * eps;
          tp.z = tp.target.z - (dz / d) * eps;
        }
        tp.arrived = true;
      } else {
        tp.x += (dx / d) * stepD;
        tp.z += (dz / d) * stepD;
      }
    }

    stepPointDefense(ctx, alive, aliveFighters, sleeping, pendingHits);

    for (let i = torpedoes.length - 1; i >= 0; i--) {
      const tp = torpedoes[i];
      if (!tp.alive) { torpedoes.splice(i, 1); continue; }
      if (tp.arrived) {
        const hitP = torpHitP[tp.side];
        if (noMiss || hitP >= 1 || rngs[tp.side]() < hitP) {
          const dmgMult = (ambush && tp.side === 0 && ctx.t <= AMBUSH.torpBonusSeconds + 1e-9) ? AMBUSH.torpDamageMult : 1;
          pendingHits.push({
            side: tp.side, shooterCls: tp.shooterCls, target: tp.target,
            dmg: tp.dmg * dmgMult, depth: tp.depth, isSpinal: false, ignoresArmor: tp.ignoresArmor, isTorp: true, sx: tp.x, sz: tp.z,
          });
        }
        torpedoes.splice(i, 1);
      }
    }

    stepWeapons(ctx, alive, aliveWar, sleeping, pendingHits);

    // 6. Commit positions and apply all pending hits
    for (let side = 0; side < 2; side++) {
      const list = alive[side];
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (!s.hasNext) continue;
        s.x = s.nx; s.z = s.nz;
        if (s.nyaw !== s.yaw) {
          s.yaw = s.nyaw;
          s.cosYaw = Math.cos(s.nyaw);
          s.sinYaw = Math.sin(s.nyaw);
        }
      }
    }

    for (let i = 0; i < pendingHits.length; i++) applyHit(ctx, pendingHits[i]);

    ctx.t += dt;
    for (let i = 0; i < ships.length; i++) {
      const s = ships[i];
      if (s.alive && s.hp <= 1e-9) {
        s.hp = 0;
        s.alive = false;
        if (s.cls === 6 && sovDiedAt[s.side] < 0) sovDiedAt[s.side] = ctx.t;
      }
    }
  }

  if (winner === -1) {
    const sideAlive = (side) => (initialWarships[side] > 0
      ? ships.some((s) => s.side === side && !s.isFighter && s.alive)
      : ships.some((s) => s.side === side && s.alive));
    const a0 = sideAlive(0), a1 = sideAlive(1);
    if (a0 && !a1) winner = 0;
    else if (a1 && !a0) winner = 1;
  }

  const sideOut = [0, 1].map((side) => {
    const all = ships.filter((s) => s.side === side);
    const wars = all.filter((s) => !s.isFighter);
    const fts = all.filter((s) => s.isFighter);
    const hadCarrier = wars.some((s) => s.bp.fighters > 0);
    const carriersAlive = wars.some((s) => s.alive && s.bp.fighters > 0);
    const fightersLost = fts.reduce((n, f) => n + (!f.alive || (hadCarrier && !carriersAlive) ? 1 : 0), 0);
    const warshipsLost = wars.reduce((n, w) => n + (w.alive ? 0 : 1), 0);
    const hullBase = wars.length ? wars : all;
    const sumHp = hullBase.reduce((n, s) => n + s.hp, 0);
    const sumMaxHp = hullBase.reduce((n, s) => n + s.maxHp, 0);
    const startHp = all.reduce((n, s) => n + s.maxHp, 0);
    const endHp = all.reduce((n, s) => n + s.hp, 0);
    const startShield = all.reduce((n, s) => n + s.initShield, 0);
    const endShield = all.reduce((n, s) => n + s.shield, 0);
    let startTurretHp = 0, endTurretHp = 0;
    for (const s of all) {
      for (const w of s.weapons) { startTurretHp += w.maxHp; endTurretHp += w.hp; }
      for (const p of s.pds) { startTurretHp += p.maxHp; endTurretHp += p.hp; }
    }
    const hullLost = startHp - endHp;
    const shieldLost = startShield + stats[side].shieldRegen - stats[side].shieldExpired - endShield;
    const turretLost = startTurretHp - endTurretHp;

    let sovSoloSeconds = null;
    if (hasSov[side] && hadEscorts[side]) {
      if (escortsGoneAt[side] >= 0) {
        const endT = sovDiedAt[side] >= 0 ? sovDiedAt[side] : ctx.t;
        sovSoloSeconds = Math.max(0, endT - escortsGoneAt[side]);
      } else if (sovDiedAt[side] >= 0) {
        sovSoloSeconds = 0;
      }
    }

    const out = {
      shipsStart: initialWarships[side] || initialTotalShips[side],
      shipsLost: wars.length ? warshipsLost : fightersLost,
      warshipsLost,
      fightersLaunched: stats[side].fightersLaunched,
      fightersLost,
      hullLeft: sumMaxHp > 0 ? sumHp / sumMaxHp : 0,
      hullLeftAll: startHp > 0 ? endHp / startHp : 0,
      startHp, endHp, startShield, endShield, startTurretHp, endTurretHp,
      turretLost, turretsLost: stats[side].turretsLost,
      shieldRegen: stats[side].shieldRegen, shieldExpired: stats[side].shieldExpired,
      damageDealt: stats[side].damageDealt, shieldLost, hullLost, overkill: stats[side].overkill,
      shots: stats[side].shots, hits: stats[side].hits,
      torpsFired: stats[side].torpsFired, torpsStopped: stats[side].torpsStopped,
      sovSoloSeconds,
    };
    if (opts.recordPositions) out.positions = wars.map((w) => ({ id: w.bp.id, cls: w.cls, x: w.x, z: w.z, alive: w.alive, hrPhase: w.hrPhase }));
    return out;
  });

  return {
    winner,
    winScore: winner === 0 ? 1 : winner === 1 ? 0 : 0.5,
    seconds: Math.round(ctx.t * 1000) / 1000,
    sides: sideOut,
  };
}
