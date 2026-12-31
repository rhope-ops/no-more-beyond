// Pure fleet battle engine for No More Beyond (no DOM, no three, no file access; deterministic seeded PRNG only).
// Uses balance tables from fleet-rules.js and ship weapon records from the gun catalog (passed in by callers).
import {
  CLASSES, CLASS_MAX_LEN, CLASS_STATS, SHIELD, TURRET_GUNS, SPINAL_GUNS,
  PENETRATION, HIT_CHANCE, DAMAGE_RULES, FACTION_RULES, POINT_DEFENSE,
  TORPEDO, CARRIERS, SIM,
} from './fleet-rules.js';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const TAN_22_5 = Math.SQRT2 - 1; // ~0.41421356, exact Voronoi threshold for 26 cube directions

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

// Class index 0..6 from length in metres (Part B.1).
export function classOf(len) {
  for (let i = 0; i < CLASS_MAX_LEN.length; i++) {
    if (len <= CLASS_MAX_LEN[i]) return i;
  }
  return CLASS_MAX_LEN.length - 1;
}

// Armor penetration multiplier (Part B.5): x = depth / armor; >=1 -> 1, <0.25 -> 0, else x^3.
export function penetration(depth, armor) {
  if (armor <= 0) return 1;
  const x = depth / armor;
  if (x >= 1) return 1;
  if (x < PENETRATION.minRatio) return 0;
  return x ** PENETRATION.power;
}

// Map a nonzero 3D direction in ship-local frame (+x bow, +y up, +z starboard) to bit index 0..25
// matching DIRS order in the gun catalog: nested loops x=-1..1, y=-1..1, z=-1..1 skipping (0,0,0).
export function dirBit(lx, ly, lz) {
  const ax = Math.abs(lx), ay = Math.abs(ly), az = Math.abs(lz);
  const m = ax > ay ? (ax > az ? ax : az) : (ay > az ? ay : az);
  if (m === 0) return 21; // fallback +x
  const thr = m * TAN_22_5;
  const sx = lx > thr ? 1 : lx < -thr ? -1 : 0;
  const sy = ly > thr ? 1 : ly < -thr ? -1 : 0;
  const sz = lz > thr ? 1 : lz < -thr ? -1 : 0;
  const idx = (sx + 1) * 9 + (sy + 1) * 3 + (sz + 1);
  return idx < 13 ? idx : idx - 1;
}

// Classify one gun entry from the gun catalog according to Part B.3, B.4, B.8, B.9, B.14.
export function gunProfile(gun, shipCls, fleet) {
  const barrels = gun.barrels || 1;
  const d = gun.d || [1, 0, 0];
  const restYaw = Math.atan2(d[2], d[0]);
  const free = gun.free >>> 0;

  if (gun.kind === 'guard') {
    return {
      role: 'pd',
      size: POINT_DEFENSE.fighterHitSize,
      dmg: POINT_DEFENSE.fighterDmg,
      reload: POINT_DEFENSE.reload,
      depth: POINT_DEFENSE.fighterDepth,
      reach: POINT_DEFENSE.reach,
      turnRate: TURRET_GUNS[0].turn * DEG,
      barrels: 1, // one shot in 2 s per mount (Part B.9)
      free,
      d,
      restYaw,
    };
  }

  const rateMult = fleet === FACTION_RULES.nmbFleet ? FACTION_RULES.nmbRateMult : 1;

  if (gun.kind === 'spine' || gun.kind === 'beam') {
    const classTier = CLASS_STATS[shipCls].spinalTier;
    let boreCap = 3;
    for (let i = 0; i < SPINAL_GUNS.length; i++) {
      if (gun.bore < SPINAL_GUNS[i].maxBore) { boreCap = i; break; }
    }
    const size = Math.min(classTier, boreCap);
    const spec = SPINAL_GUNS[size];
    return {
      role: 'spinal',
      size,
      dmg: spec.dmg,
      reload: spec.reload / rateMult,
      depth: spec.depth,
      reach: spec.reach,
      turnRate: 0,
      barrels,
      free,
      d,
      restYaw,
    };
  }

  // Turret / hull gun (rail or laser)
  let size = TURRET_GUNS.length - 1;
  for (let i = 0; i < TURRET_GUNS.length; i++) {
    const lim = TURRET_GUNS[i].maxBore;
    // Part B.3: light under 1 m (< 1), medium to 2 m (<= 2), heavy to 3.6 m (<= 3.6), great above
    if (i === 0 ? gun.bore < lim : gun.bore <= lim) { size = i; break; }
  }
  size = Math.min(size, CLASS_STATS[shipCls].maxTurret);
  if (fleet === FACTION_RULES.unionFleet && barrels >= FACTION_RULES.unionStepDownBarrels) {
    size = Math.max(0, size - 1);
  }
  const spec = TURRET_GUNS[size];
  return {
    role: 'turret',
    size,
    dmg: spec.dmg,
    reload: spec.reload / rateMult,
    depth: spec.depth,
    reach: spec.reach,
    turnRate: spec.turn * DEG,
    barrels,
    free,
    d,
    restYaw,
  };
}

const COS_SPINAL = Math.cos(SIM.spinalConeDeg * DEG);
const TURRET_AIM_RAD = SIM.turretAimDeg * DEG;
const PROBE_BEARINGS = [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2, 3 * Math.PI / 4, -3 * Math.PI / 4, Math.PI];

// Precompute combat blueprint for a ship entry from gun-list.js.
// opts.clsOverride lets a fleet slot force a class if needed; opts.noTorps disables torpedoes.
export function shipBlueprint(shipData, { clsOverride = null, noTorps = false } = {}) {
  const cls = clsOverride != null ? clsOverride : classOf(shipData.len);
  const st = CLASS_STATS[cls];
  const fleet = shipData.fleet;
  const weapons = [];
  const pds = [];
  for (const g of shipData.guns || []) {
    const prof = gunProfile(g, cls, fleet);
    if (prof.role === 'pd') pds.push(prof);
    else weapons.push(prof);
  }
  const torps = noTorps ? 0 : Math.floor((shipData.cells || 0) / TORPEDO.cellsPerTorp);
  const fighters = CARRIERS.counts[shipData.id] || 0;

  // Optimal range: distance at which own guns deal the most raw DPS (Part B.11).
  // Prefer the farthest distance that reaches >= SIM.optRangeDpsShare of peak gun DPS so spinal/heavy ships hold range.
  const dpsAt = (dist) => {
    let total = 0;
    for (const w of weapons) {
      if (w.free === 0 || dist > w.reach) continue;
      total += (w.dmg * w.barrels) / w.reload;
    }
    return total;
  };
  let bestDps = 0;
  for (const r of SIM.probeRanges) {
    const d = dpsAt(r);
    if (d > bestDps) bestDps = d;
  }
  let optRange = SIM.probeRanges[1];
  if (bestDps > 0) {
    for (let i = SIM.probeRanges.length - 1; i >= 0; i--) {
      if (dpsAt(SIM.probeRanges[i]) >= bestDps * SIM.optRangeDpsShare) {
        optRange = SIM.probeRanges[i];
        break;
      }
    }
  } else if (cls === 0) {
    optRange = SIM.probeRanges[0];
  }

  // Best side to turn toward target at optRange (Part B.11).
  let bestBearing = 0, bestSideDps = -1;
  for (const ang of PROBE_BEARINGS) {
    const lx = Math.cos(ang), lz = Math.sin(ang);
    const bit = dirBit(lx, 0, lz);
    let dps = 0;
    for (const w of weapons) {
      if (optRange > w.reach) continue;
      if (((w.free >>> bit) & 1) === 0) continue;
      if (w.role === 'spinal') {
        const dot = lx * w.d[0] + lz * w.d[2];
        if (dot < COS_SPINAL) continue;
      }
      dps += (w.dmg * w.barrels) / w.reload;
    }
    if (dps > bestSideDps + 1e-9) { bestSideDps = dps; bestBearing = ang; }
  }

  return {
    id: shipData.id,
    name: shipData.name,
    fleet,
    len: shipData.len,
    cls,
    clsName: CLASSES[cls],
    maxHp: st.hp,
    maxShield: st.hp * SHIELD.ratio,
    armor: st.armor,
    speed: st.speed,
    turn: st.turn * DEG,
    extraTargets: st.extraTargets,
    spreadPenalty: st.spreadPenalty,
    weapons,
    pds,
    torps,
    fighters,
    optRange,
    bestBearing,
  };
}

function makeShipInstance(bp, side, id, x, z, yaw, { noTurn = false, initialCooldownShare = SIM.initialCooldownShare } = {}) {
  const weapons = bp.weapons.map((w) => ({
    ...w,
    cd: w.reload * initialCooldownShare,
    aimYaw: w.restYaw,
  }));
  const pds = bp.pds.map((p) => ({
    ...p,
    cd: p.reload * initialCooldownShare,
  }));
  return {
    id,
    side,
    bp,
    cls: bp.cls,
    isFighter: bp.cls === 0,
    x,
    z,
    yaw,
    cosYaw: Math.cos(yaw),
    sinYaw: Math.sin(yaw),
    hp: bp.maxHp,
    maxHp: bp.maxHp,
    shield: bp.maxShield,
    maxShield: bp.maxShield,
    armor: bp.armor,
    alive: true,
    fighterHitAt: -1,
    weapons,
    pds,
    torpsLeft: bp.torps,
    torpCd: 0,
    fightersLeft: bp.fighters,
    launchRate: bp.fighters > 0 ? bp.fighters / CARRIERS.launchSeconds : 0,
    launchAcc: 0,
    noTurn,
    targets: null,
    targetTick: -100,
  };
}

function gunCanSee(ship, gun, target, dist) {
  if (dist > gun.reach || gun.free === 0) return false;
  const dx = target.x - ship.x, dz = target.z - ship.z;
  const inv = dist > 1e-6 ? 1 / dist : 1;
  const wx = dx * inv, wz = dz * inv;
  const c = ship.cosYaw, s = ship.sinYaw;
  const lx = c * wx + s * wz;
  const lz = -s * wx + c * wz;
  const bit = dirBit(lx, 0, lz);
  if (((gun.free >>> bit) & 1) === 0) return false;
  if (gun.role === 'spinal') {
    if (ship.noTurn) return true;
    const dot = lx * gun.d[0] + lz * gun.d[2];
    return dot >= COS_SPINAL;
  }
  return true;
}

// Fast partial selection of up to k nearest enemies without allocating/sorting full arrays.
function pickNearest(ship, pool, k, out) {
  const sx = ship.x, sz = ship.z;
  const baseLen = out.length;
  const limit = baseLen + k;
  for (let i = 0; i < pool.length; i++) {
    const f = pool[i];
    const d2 = (f.x - sx) ** 2 + (f.z - sz) ** 2;
    let pos = out.length;
    if (pos >= limit) {
      const last = out[pos - 1];
      if (d2 > last.d2 || (d2 === last.d2 && f.id >= last.f.id)) continue;
      pos = limit - 1;
    } else {
      out.push(null);
    }
    while (pos > baseLen) {
      const prev = out[pos - 1];
      if (d2 < prev.d2 || (d2 === prev.d2 && f.id < prev.f.id)) {
        out[pos] = prev;
        pos--;
      } else {
        break;
      }
    }
    out[pos] = { f, d2, d: Math.sqrt(d2) };
  }
}

function localAngleTo(ship, target) {
  const dx = target.x - ship.x, dz = target.z - ship.z;
  const worldAng = Math.atan2(dz, dx);
  return wrapAngle(worldAng - ship.yaw);
}

// Run one complete battle between two arrays of ship blueprints (or raw shipData entries).
// Options:
//   seed, startDist, speedMult, noMove, noMiss, noShieldRegen, noTurn, noTorps, noFighters,
//   fireMode ('focus' | 'spread' | [mode0, mode1]), maxSeconds, fighterBps (Map/object fleet -> fighter blueprint),
//   initialCooldownShare
export function fight(listA, listB, opts = {}) {
  const {
    seed = 1,
    startDist = SIM.startDist,
    speedMult = 1,
    noMove = false,
    noMiss = false,
    noShieldRegen = false,
    noTurn = false,
    noTorps = false,
    noFighters = false,
    fireMode = 'focus',
    maxSeconds = SIM.maxSeconds,
    fighterBps = null,
    initialCooldownShare = SIM.initialCooldownShare,
  } = opts;

  const modes = Array.isArray(fireMode) ? fireMode : [fireMode, fireMode];
  const dt = SIM.dt;
  const rngs = [makeRng(seed * 2 + 1), makeRng(seed * 2 + 2)];
  const toBp = (item) => (item.weapons ? item : shipBlueprint(item, { noTorps }));
  const bpsA = listA.map(toBp);
  const bpsB = listB.map(toBp);

  const ships = [];
  let nextId = 0;

  // Symmetric mirrored placement: side 0 at -startDist/2 facing +x (yaw 0), side 1 at +startDist/2 facing -x (yaw PI).
  const placeSide = (bps, side) => {
    const dir = side === 0 ? 1 : -1;
    const baseX = -dir * (startDist / 2);
    const baseYaw = side === 0 ? 0 : Math.PI;
    const n = bps.length;
    const cols = Math.ceil(Math.sqrt(n));
    for (let i = 0; i < n; i++) {
      const bp = bps[i];
      const row = Math.floor(i / cols);
      const col = i % cols;
      const zOff = (col - (cols - 1) / 2) * SIM.formationSpacing * dir;
      const xOff = -row * SIM.formationSpacing * dir;
      const s = makeShipInstance(bp, side, nextId++, baseX + xOff, zOff, noTurn ? baseYaw : wrapAngle(baseYaw - bp.bestBearing), {
        noTurn,
        initialCooldownShare,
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

  // Track Sovereign solo survival after its escorts die (Part C.5)
  const hasSov = [
    ships.some((s) => s.side === 0 && s.cls === 6),
    ships.some((s) => s.side === 1 && s.cls === 6),
  ];
  const hadEscorts = [
    ships.some((s) => s.side === 0 && s.cls !== 6 && !s.isFighter),
    ships.some((s) => s.side === 1 && s.cls !== 6 && !s.isFighter),
  ];
  const escortsGoneAt = [-1, -1];
  const sovDiedAt = [-1, -1];

  const stats = [
    { damageDealt: 0, overkill: 0, shieldRegen: 0, shieldExpired: 0, shots: 0, hits: 0, torpsFired: 0, torpsStopped: 0, fightersLaunched: 0 },
    { damageDealt: 0, overkill: 0, shieldRegen: 0, shieldExpired: 0, shots: 0, hits: 0, torpsFired: 0, torpsStopped: 0, fightersLaunched: 0 },
  ];

  const torpedoes = []; // { side, shooterCls, target, x, z, dmg, alive, arrived }
  let t = 0;
  let winner = -1;

  const getFighterBp = (fleet) => {
    if (!fighterBps) return null;
    return fighterBps[fleet] || fighterBps[CARRIERS.fallbackFighter] || fighterBps.exu || null;
  };

  // Apply one hit to target's real shield and hull state (Part B.2, B.5, B.7).
  // Returns effective damage dealt and overkill beyond target's remaining hull; caller books stats.
  const applyDamage = (shooterCls, target, rawDmg, depth, isSpinal, ignoresArmor) => {
    if (rawDmg <= 0) return { dealt: 0, overkill: 0 };
    const shieldHit = Math.min(target.shield, rawDmg);
    if (shieldHit > 0) {
      target.shield -= shieldHit;
      if (target.isFighter && target.fighterHitAt < 0) target.fighterHitAt = t;
    }
    const rem = rawDmg - shieldHit;
    let hullDmg = 0;
    if (rem > 0) {
      const pen = ignoresArmor ? 1 : penetration(depth, target.armor);
      hullDmg = rem * pen;
      if (!(isSpinal && shooterCls > target.cls)) {
        const cap = target.maxHp * DAMAGE_RULES.maxHullShare;
        if (hullDmg > cap) hullDmg = cap;
      }
      if (target.isFighter && target.fighterHitAt < 0) target.fighterHitAt = t;
    }
    const hullHit = Math.min(target.hp, hullDmg);
    target.hp -= hullHit;
    return { dealt: shieldHit + hullDmg, overkill: hullDmg - hullHit };
  };

  const maxSteps = Math.ceil(maxSeconds / dt);
  for (let step = 0; step < maxSteps; step++) {
    // Alive lists at start of tick (for simultaneous symmetric resolution)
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

    // Part B.13: fighters with nobody to pick them up are lost. A side that started with warships loses as soon as
    // its last warship is gone; standalone fighter sides fight until all their fighters are destroyed.
    const active0 = initialWarships[0] > 0 ? aliveWar[0].length : alive[0].length;
    const active1 = initialWarships[1] > 0 ? aliveWar[1].length : alive[1].length;
    if (active0 === 0 || active1 === 0) {
      winner = active0 > 0 ? 0 : active1 > 0 ? 1 : -1;
      break;
    }

    // Track Sovereign escort loss timestamps
    for (let side = 0; side < 2; side++) {
      if (hasSov[side] && hadEscorts[side] && escortsGoneAt[side] < 0) {
        const escortsLeft = aliveWar[side].some((s) => s.cls !== 6);
        const sovLeft = aliveWar[side].some((s) => s.cls === 6);
        if (!escortsLeft && sovLeft) escortsGoneAt[side] = t;
      }
    }

    // 1. Carrier launches during the first 20 s (Part B.13)
    if (!noFighters && t <= CARRIERS.launchSeconds + 1e-9) {
      for (let side = 0; side < 2; side++) {
        for (const c of aliveWar[side]) {
          if (c.fightersLeft <= 0 || c.launchRate <= 0) continue;
          const fBp = getFighterBp(c.bp.fleet);
          if (!fBp) continue;
          c.launchAcc += c.launchRate * dt;
          while (c.launchAcc >= 1 - 1e-9 && c.fightersLeft > 0) {
            c.launchAcc -= 1;
            c.fightersLeft--;
            const rng = rngs[side];
            const ang = (rng() - 0.5) * SIM.fighterSpawnSpreadRad;
            const f = makeShipInstance(
              fBp, side, nextId++,
              c.x + Math.cos(c.yaw + ang) * SIM.fighterSpawnOffset,
              c.z + Math.sin(c.yaw + ang) * SIM.fighterSpawnOffset,
              c.yaw,
              { noTurn, initialCooldownShare },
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

    // 2. Shield regen & fighter shield expiry (Part B.2), tracking exact state deltas for conservation checks
    for (let side = 0; side < 2; side++) {
      for (const s of alive[side]) {
        if (s.isFighter) {
          if (s.shield > 0 && s.fighterHitAt >= 0 && t - s.fighterHitAt >= SHIELD.fighterHoldSeconds - 1e-9) {
            stats[side].shieldExpired += s.shield;
            s.shield = 0;
          }
        } else if (!noShieldRegen && s.shield < s.maxShield) {
          const before = s.shield;
          s.shield = Math.min(s.maxShield, s.shield + (s.maxShield / SHIELD.regenSeconds) * dt);
          stats[side].shieldRegen += s.shield - before;
        }
      }
    }

    // Compute group centroids for cohesion (non-fighters, fallback to all alive)
    const centroids = [null, null];
    for (let side = 0; side < 2; side++) {
      const grp = aliveWar[side].length ? aliveWar[side] : alive[side];
      let cx = 0, cz = 0;
      for (const s of grp) { cx += s.x; cz += s.z; }
      centroids[side] = [cx / grp.length, cz / grp.length];
    }

    // 3. Target selection & movement (reads start-of-tick positions, writes next positions)
    const nextPos = new Map();
    const shipTargets = new Map(); // ship -> ordered target list (length <= 1 + extraTargets)

    for (let side = 0; side < 2; side++) {
      const foes = alive[1 - side];
      const foeWars = aliveWar[1 - side];
      const [gcx, gcz] = centroids[side];

      for (const s of alive[side]) {
        // Choose target priority list (refreshed every SIM.targetRefreshTicks, or immediately if a target died)
        const maxT = 1 + s.bp.extraTargets;
        let picked = s.targets;
        let stale = !picked || picked.length === 0 || step - s.targetTick >= SIM.targetRefreshTicks;
        if (!stale) {
          for (let i = 0; i < picked.length; i++) {
            const q = picked[i];
            if (!q.f.alive) { stale = true; break; }
            q.d = Math.hypot(q.f.x - s.x, q.f.z - s.z);
          }
        }
        if (stale) {
          picked = [];
          const primaryPool = foeWars.length ? foeWars : foes;
          pickNearest(s, primaryPool, maxT, picked);
          if (picked.length < maxT && !s.isFighter && foeWars.length > 0 && aliveFighters[1 - side].length > 0) {
            pickNearest(s, aliveFighters[1 - side], maxT - picked.length, picked);
          }
          s.targets = picked;
          s.targetTick = step;
        }
        shipTargets.set(s, picked);

        // Movement & yaw rotation (Part B.11)
        const main = picked[0];
        if (!noMove && speedMult > 0 && main) {
          const dx = main.f.x - s.x, dz = main.f.z - s.z;
          const dist = main.d;
          const ux = dist > 1e-6 ? dx / dist : (side === 0 ? 1 : -1);
          const uz = dist > 1e-6 ? dz / dist : 0;
          const opt = s.bp.optRange;

          // Desired velocity vector: close or back off toward optRange, orbit gently near optRange
          let vx = 0, vz = 0;
          if (dist > opt * SIM.rangeCloseMult) {
            vx = ux; vz = uz;
          } else if (dist < opt * SIM.rangeBackMult) {
            vx = -ux * SIM.backoffBack - uz * SIM.backoffSide;
            vz = -uz * SIM.backoffBack + ux * SIM.backoffSide;
          } else {
            vx = -uz * SIM.orbitSide;
            vz = ux * SIM.orbitSide;
          }

          // Group cohesion for warships with multiple groupmates
          if (!s.isFighter && aliveWar[side].length > 1) {
            const cdx = gcx - s.x, cdz = gcz - s.z;
            const cd = Math.hypot(cdx, cdz);
            if (cd > SIM.cohesionDist) {
              const pull = Math.min(SIM.maxCohesionPull, (cd - SIM.cohesionDist) / SIM.cohesionDist);
              vx = vx * (1 - pull) + (cdx / cd) * pull;
              vz = vz * (1 - pull) + (cdz / cd) * pull;
            }
          }

          const vl = Math.hypot(vx, vz);
          const stepDist = s.bp.speed * speedMult * dt;
          const nx = vl > 1e-6 ? s.x + (vx / vl) * stepDist : s.x;
          const nz = vl > 1e-6 ? s.z + (vz / vl) * stepDist : s.z;

          // Turn best side to main target at ship's turn rate
          const angTo = Math.atan2(dz, dx);
          const wantYaw = wrapAngle(angTo - s.bp.bestBearing);
          const diff = wrapAngle(wantYaw - s.yaw);
          const maxTurn = s.bp.turn * dt;
          const nyaw = noTurn ? wantYaw : wrapAngle(s.yaw + Math.max(-maxTurn, Math.min(maxTurn, diff)));
          nextPos.set(s, { x: nx, z: nz, yaw: nyaw });
        } else if (!noTurn && main) {
          // Stationary ships still turn their best side to target (unless noTurn is set)
          const angTo = Math.atan2(main.f.z - s.z, main.f.x - s.x);
          const wantYaw = wrapAngle(angTo - s.bp.bestBearing);
          const diff = wrapAngle(wantYaw - s.yaw);
          const maxTurn = s.bp.turn * dt;
          const nyaw = wrapAngle(s.yaw + Math.max(-maxTurn, Math.min(maxTurn, diff)));
          nextPos.set(s, { x: s.x, z: s.z, yaw: nyaw });
        }
      }
    }

    // 4. Advance torpedoes, run Point Defense, and queue torpedo hits
    const pendingHits = []; // { side, shooterCls, target, dmg, depth, isSpinal, ignoresArmor }

    // Update existing torpedoes (keep incoming bearing vector when arriving so PD arc check sees true direction)
    for (const tp of torpedoes) {
      if (!tp.alive) continue;
      if (!tp.target.alive) { tp.alive = false; continue; }
      const dx = tp.target.x - tp.x, dz = tp.target.z - tp.z;
      const d = Math.hypot(dx, dz);
      const stepD = TORPEDO.speed * dt;
      if (d <= stepD) {
        if (d > 1e-6) {
          const eps = Math.min(d, 1);
          tp.x = tp.target.x - (dx / d) * eps;
          tp.z = tp.target.z - (dz / d) * eps;
        }
        tp.arrived = true;
      } else {
        tp.x += (dx / d) * stepD;
        tp.z += (dz / d) * stepD;
      }
    }

    // Point defense fires at incoming enemy torpedoes first, else nearest enemy fighter in reach & free arc (Part B.9, B.12)
    for (let side = 0; side < 2; side++) {
      const rng = rngs[side];
      const enemyTorps = torpedoes.filter((tp) => tp.alive && tp.side !== side);
      const enemyFighters = aliveFighters[1 - side];
      for (const s of alive[side]) {
        for (const pd of s.pds) {
          pd.cd -= dt;
          if (pd.cd > 1e-9) continue;
          // Look for an incoming torpedo within PD reach and free directions (preferring one aimed at self or closest)
          let bestTorp = null, bestTd = Infinity;
          for (const tp of enemyTorps) {
            if (!tp.alive) continue;
            const d = Math.hypot(tp.x - s.x, tp.z - s.z);
            if (d > pd.reach) continue;
            const score = tp.target === s ? d * SIM.pdSelfTorpBias : d;
            if (score >= bestTd) continue;
            if (!gunCanSee(s, pd, tp, d)) continue;
            bestTd = score; bestTorp = tp;
          }
          if (bestTorp) {
            pd.cd += pd.reload;
            if (rng() < POINT_DEFENSE.torpStop) {
              bestTorp.alive = false;
              stats[side].torpsStopped++;
            }
            continue;
          }
          // Otherwise shoot nearest enemy fighter in reach that PD arc can see
          let bestF = null, bestFd = Infinity;
          for (const f of enemyFighters) {
            const d = Math.hypot(f.x - s.x, f.z - s.z);
            if (d > pd.reach || d >= bestFd) continue;
            if (!gunCanSee(s, pd, f, d)) continue;
            bestFd = d; bestF = f;
          }
          if (bestF) {
            pd.cd += pd.reload;
            stats[side].shots++;
            const hitP = noMiss ? 1 : HIT_CHANCE[POINT_DEFENSE.fighterHitSize][bestF.cls];
            if (noMiss || rng() < hitP) {
              stats[side].hits++;
              pendingHits.push({
                side, shooterCls: s.cls, target: bestF,
                dmg: pd.dmg, depth: pd.depth, isSpinal: false, ignoresArmor: false,
              });
            }
          } else {
            pd.cd = 0; // ready to fire as soon as target enters range
          }
        }
      }
    }

    // Resolve surviving arrived torpedoes
    for (let i = torpedoes.length - 1; i >= 0; i--) {
      const tp = torpedoes[i];
      if (!tp.alive) { torpedoes.splice(i, 1); continue; }
      if (tp.arrived) {
        pendingHits.push({
          side: tp.side, shooterCls: tp.shooterCls, target: tp.target,
          dmg: tp.dmg, depth: Infinity, isSpinal: false, ignoresArmor: true,
        });
        torpedoes.splice(i, 1);
      }
    }

    // 5. Weapons fire & torpedo launch (simultaneous start-of-tick snapshot -> zero side-order bias)
    for (let side = 0; side < 2; side++) {
      const rng = rngs[side];
      const mode = modes[side];
      for (const s of alive[side]) {
        const targets = shipTargets.get(s);
        if (!targets || targets.length === 0) continue;

        // Launch torpedo if in reach (Part B.10)
        if (s.torpsLeft > 0) {
          s.torpCd -= dt;
          if (s.torpCd <= 1e-9) {
            const tgt = targets.find((q) => q.d <= TORPEDO.reach && !q.f.isFighter) || targets.find((q) => q.d <= TORPEDO.reach);
            if (tgt) {
              s.torpsLeft--;
              s.torpCd = TORPEDO.launchInterval;
              stats[side].torpsFired++;
              torpedoes.push({
                side,
                shooterCls: s.cls,
                target: tgt.f,
                x: s.x,
                z: s.z,
                dmg: TORPEDO.dmg,
                alive: true,
                arrived: false,
              });
            } else {
              s.torpCd = 0;
            }
          }
        }

        // Pass 1: assign each gun a visible target and count distinct engaged targets (Part B.12)
        const nWeapons = s.weapons.length;
        const chosenList = new Array(nWeapons);
        const engaged = mode === 'spread' ? new Set() : null;
        for (let wi = 0; wi < nWeapons; wi++) {
          const g = s.weapons[wi];
          let chosen = null;
          if (mode === 'spread' && targets.length > 1) {
            // Share guns round-robin across targets, falling back to any visible target
            const startIdx = wi % targets.length;
            for (let k = 0; k < targets.length; k++) {
              const cand = targets[(startIdx + k) % targets.length];
              if (gunCanSee(s, g, cand.f, cand.d)) { chosen = cand; break; }
            }
          } else {
            // Focus: every gun that sees the main target fires at it, rest take further targets
            for (let k = 0; k < targets.length; k++) {
              const cand = targets[k];
              if (gunCanSee(s, g, cand.f, cand.d)) { chosen = cand; break; }
            }
          }
          chosenList[wi] = chosen;
          if (engaged && chosen) engaged.add(chosen.f);
        }

        // Spread penalty applies only for further targets actually engaged by this ship's guns (Part B.12)
        const spreadFurther = engaged ? Math.max(0, engaged.size - 1) : 0;
        const spreadMult = spreadFurther > 0
          ? Math.max(SIM.minSpreadHitMult, 1 - s.bp.spreadPenalty * spreadFurther)
          : 1;

        // Pass 2: track turrets, reload, and queue hits (Part B.3, B.4, B.6, B.7)
        for (let wi = 0; wi < nWeapons; wi++) {
          const g = s.weapons[wi];
          g.cd -= dt;
          const chosen = chosenList[wi];

          if (!chosen) {
            if (g.cd < 0) g.cd = 0;
            continue;
          }

          if (g.role === 'turret' && !noTurn) {
            const want = localAngleTo(s, chosen.f);
            const diff = wrapAngle(want - g.aimYaw);
            const maxStep = g.turnRate * dt;
            if (Math.abs(diff) <= maxStep) {
              g.aimYaw = want;
            } else {
              g.aimYaw = wrapAngle(g.aimYaw + Math.sign(diff) * maxStep);
              if (Math.abs(wrapAngle(want - g.aimYaw)) > TURRET_AIM_RAD) {
                if (g.cd < 0) g.cd = 0;
                continue;
              }
            }
          }

          if (g.cd > 1e-9) continue;
          g.cd += g.reload;

          const isSpinal = g.role === 'spinal';
          const bigSpinal = isSpinal && s.cls > chosen.f.cls;
          let hitP = HIT_CHANCE[g.size][chosen.f.cls] * spreadMult;
          if (bigSpinal) hitP *= (1 - DAMAGE_RULES.bigSpinalDodge);

          for (let b = 0; b < g.barrels; b++) {
            stats[side].shots++;
            if (noMiss || (hitP > 0 && rng() < hitP)) {
              stats[side].hits++;
              pendingHits.push({
                side,
                shooterCls: s.cls,
                target: chosen.f,
                dmg: g.dmg,
                depth: g.depth,
                isSpinal,
                ignoresArmor: false,
              });
            }
          }
        }
      }
    }

    // 6. Commit positions and apply all pending hits from this tick
    for (const [s, pos] of nextPos) {
      s.x = pos.x;
      s.z = pos.z;
      if (pos.yaw !== s.yaw) {
        s.yaw = pos.yaw;
        s.cosYaw = Math.cos(pos.yaw);
        s.sinYaw = Math.sin(pos.yaw);
      }
    }

    for (let i = 0; i < pendingHits.length; i++) {
      const h = pendingHits[i];
      const { dealt, overkill } = applyDamage(h.shooterCls, h.target, h.dmg, h.depth, h.isSpinal, h.ignoresArmor);
      stats[h.side].damageDealt += dealt;
      stats[h.target.side].overkill += overkill;
    }

    t += dt;

    // Mark ships destroyed at end of tick
    for (let i = 0; i < ships.length; i++) {
      const s = ships[i];
      if (s.alive && s.hp <= 1e-9) {
        s.hp = 0;
        s.alive = false;
        if (s.cls === 6 && sovDiedAt[s.side] < 0) sovDiedAt[s.side] = t;
      }
    }
  }

  // Final check if battle ended on the last step
  if (winner === -1) {
    const sideAlive = (side) => (initialWarships[side] > 0
      ? ships.some((s) => s.side === side && !s.isFighter && s.alive)
      : ships.some((s) => s.side === side && s.alive));
    const a0 = sideAlive(0);
    const a1 = sideAlive(1);
    if (a0 && !a1) winner = 0;
    else if (a1 && !a0) winner = 1;
  }

  // Summarize both sides from actual final ship states
  const sideOut = [0, 1].map((side) => {
    const all = ships.filter((s) => s.side === side);
    const wars = all.filter((s) => !s.isFighter);
    const fts = all.filter((s) => s.isFighter);
    const hadCarrier = wars.some((s) => s.bp.fighters > 0);
    const carriersAlive = wars.some((s) => s.alive && s.bp.fighters > 0);
    // Part B.13: fighters are lost with nobody to pick them up (only when launched from a carrier)
    const fightersLost = fts.reduce((n, f) => n + (!f.alive || (hadCarrier && !carriersAlive) ? 1 : 0), 0);
    const warshipsLost = wars.reduce((n, w) => n + (w.alive ? 0 : 1), 0);
    const hullBase = wars.length ? wars : all;
    const sumHp = hullBase.reduce((n, s) => n + s.hp, 0);
    const sumMaxHp = hullBase.reduce((n, s) => n + s.maxHp, 0);
    const startHp = all.reduce((n, s) => n + s.maxHp, 0);
    const endHp = all.reduce((n, s) => n + s.hp, 0);
    const startShield = all.reduce((n, s) => n + s.maxShield, 0);
    const endShield = all.reduce((n, s) => n + s.shield, 0);
    const hullLost = startHp - endHp;
    const shieldLost = startShield + stats[side].shieldRegen - stats[side].shieldExpired - endShield;

    let sovSoloSeconds = null;
    if (hasSov[side] && hadEscorts[side]) {
      if (escortsGoneAt[side] >= 0) {
        const endT = sovDiedAt[side] >= 0 ? sovDiedAt[side] : t;
        sovSoloSeconds = Math.max(0, endT - escortsGoneAt[side]);
      } else if (sovDiedAt[side] >= 0) {
        sovSoloSeconds = 0;
      }
    }

    return {
      shipsStart: initialWarships[side] || initialTotalShips[side],
      shipsLost: wars.length ? warshipsLost : fightersLost,
      warshipsLost,
      fightersLaunched: stats[side].fightersLaunched,
      fightersLost,
      hullLeft: sumMaxHp > 0 ? sumHp / sumMaxHp : 0,
      hullLeftAll: startHp > 0 ? endHp / startHp : 0,
      startHp,
      endHp,
      startShield,
      endShield,
      shieldRegen: stats[side].shieldRegen,
      shieldExpired: stats[side].shieldExpired,
      damageDealt: stats[side].damageDealt,
      shieldLost,
      hullLost,
      overkill: stats[side].overkill,
      shots: stats[side].shots,
      hits: stats[side].hits,
      torpsFired: stats[side].torpsFired,
      torpsStopped: stats[side].torpsStopped,
      sovSoloSeconds,
    };
  });

  return {
    winner,
    winScore: winner === 0 ? 1 : winner === 1 ? 0 : 0.5,
    seconds: Math.round(t * 1000) / 1000,
    sides: sideOut,
  };
}
