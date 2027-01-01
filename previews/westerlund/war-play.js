// Pure bridge between real world fights (war-join.js standing battles & sandbox game-core.js setups)
// and the one settled combat engine of ag/combat (lock.js / lock-fleets.js / lock-ships.js / lock-real.js).
// Zero DOM, zero Three.js: tested directly in Node (war-play.test.mjs).
import { HULLS } from './intel-data.js';
import { FLEETS, fleetInfo, modelOf } from './lock-fleets.js';
import { KIND } from './lock-ships.js';
import { STRONG, FEW, loadOf } from './lock-few.js';
import { gunDataOf } from './lock-real.js';
import { SERIES } from './ladder-run.js';

export const MAX_FOES = 6;
export const MAX_MATES = 3;
export const DEFAULT_KIT = STRONG.map((m) => m.id);

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r3 = (x) => Math.round(x * 1000) / 1000;
const MODEL_RE = /^([a-z]{3})-([A-Z])-([a-z0-9]+)$/;

const CLASS_SORT = ['Escort', 'Cruiser', 'Battlecruiser', 'Sovereign'];
const KIND_BY_CLS = ['escort', 'cruiser', 'flag', 'flag'];
const OWN_BY_CLS = ['small', 'own', 'capital', 'capital'];
const MATE_AZ = [-36, 36, -64, 64];

const hashSeed = (str) => {
  let h = 2166136261;
  const s = String(str ?? '1');
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) % 99991 + 1;
};

// Resolve any world hull id (faction hull, xft hull, yard:* hull, any-*) into a valid lock.js / LockStage spec.
export function hullToSpec(hull, { own = 'exu', cls = null, name = null, forPlayer = false } = {}) {
  const hInfo = hull && HULLS[hull] ? HULLS[hull] : null;
  const m = typeof hull === 'string' ? MODEL_RE.exec(hull) : null;
  const realCls = cls != null ? cls : (hInfo?.cls ?? 0);

  if (m) {
    const [, f, l, k] = m;
    const model = `${f}${l}${k}`;
    const gd = gunDataOf(model);
    const len = gd?.len || (realCls >= 3 ? 2100 : realCls === 2 ? 1350 : realCls === 1 ? 600 : 240);
    const kind = forPlayer
      ? (len > 900 || realCls >= 2 ? 'capital' : len > 360 || realCls >= 1 ? 'own' : 'small')
      : (len > 900 || realCls >= 2 ? 'flag' : len > 360 || realCls >= 1 ? 'cruiser' : 'escort');
    const base = KIND[kind] || KIND.escort;
    const scale = realCls >= 3 ? 1.55 : realCls === 2 ? 1.1 : 1;
    let greatGun = null;
    if (realCls >= 2 || len >= 1100) {
      if (f === 'uic') greatGun = 'nevenium_cannon';
      else if (f === 'gfd' || f === 'cng') greatGun = 'nevenium_lance';
    }
    return {
      fleet: f,
      model,
      kind,
      len,
      hull: Math.round(base.hull * scale),
      shield: Math.round(base.shield * scale),
      harm: Math.round((base.harm || 24) * scale),
      speed: base.speed ?? 0.2,
      sort: CLASS_SORT[clamp(realCls, 0, 3)],
      name: name || hInfo?.name || model,
      cls: realCls,
      ...(greatGun && { greatGun }),
    };
  }

  // Yard-built or generic ship (e.g. 'yard:small', 'any-0')
  const fl = FLEETS[own] ? own : 'exu';
  const ownSize = OWN_BY_CLS[clamp(realCls, 0, 3)];
  const kind = forPlayer ? ownSize : KIND_BY_CLS[clamp(realCls, 0, 3)];
  const fallbackModel = modelOf(fl, kind) || modelOf(fl, 'small') || modelOf('exu', kind) || 'exuPship1';
  const gd = gunDataOf(fallbackModel);
  const base = KIND[kind] || KIND.small;
  return {
    fleet: fl,
    model: fallbackModel,
    kind,
    len: gd?.len || base.len,
    hull: base.hull,
    shield: base.shield,
    harm: base.harm || 24,
    speed: base.speed ?? 0.2,
    sort: CLASS_SORT[clamp(realCls, 0, 3)],
    name: name || hInfo?.name || 'Ship',
    cls: realCls,
  };
}

// Parse real fitted parts (sandbox ship.parts) or yard design strings (ship.mods / ship.modules)
// so a player's fitted guns, shields, drives, sensors, and damaged parts genuinely affect the Fight.
export function deriveFittingMods(ship) {
  let parts = [];
  if (Array.isArray(ship?.parts) && ship.parts.length) {
    parts = ship.parts.map((p) => ({
      kind: p.kind || '',
      part: String(p.part || p.key || ''),
      share: p.share == null ? 1 : Number(p.share),
    }));
  } else {
    const raw = (Array.isArray(ship?.mods) && ship.mods[0]) || (Array.isArray(ship?.modules) && ship.modules[0]) || '';
    if (typeof raw === 'string' && raw.startsWith('W1;')) {
      const seg = raw.split(';')[3] || '';
      parts = seg.split(',').filter(Boolean).map((tok) => {
        const name = tok.split('.')[0] || '';
        const kind = /^drive/.test(name) ? 'drive'
          : /^shield/.test(name) ? 'shield'
          : /^sensor/.test(name) ? 'sensor'
          : /^rad|^cold|^sink/.test(name) ? 'radiator'
          : /^laser|^rail|^beam|^gun|^lance/.test(name) ? 'gun'
          : /^missile|^cell|^tube/.test(name) ? 'missiles'
          : /^reactor/.test(name) ? 'reactor'
          : /^armor|^plate/.test(name) ? 'armor'
          : name;
        return { kind, part: name, share: 1 };
      });
    }
  }
  if (!parts.length) return null;

  let shieldCount = 0;
  let shieldTier = 0;
  let shieldHurt = false;
  let gunCount = 0;
  let gunHurt = false;
  let driveTier = 0;
  let driveHurt = false;
  let sensorTier = 0;
  let sensorHurt = false;
  let armorCount = 0;
  let radHurt = false;

  const tierOf = (name) => {
    const m = /(\d+)$/.exec(name);
    return m ? Number(m[1]) : 1;
  };

  for (const p of parts) {
    const k = p.kind;
    const t = tierOf(p.part);
    const broken = p.share < 0.99;
    const eff = clamp(p.share, 0, 1);
    if (k === 'shield' || /^shield/.test(p.part)) {
      shieldCount++;
      shieldTier += (0.5 + 0.5 * Math.max(0, t)) * eff;
      if (broken) shieldHurt = true;
    } else if (k === 'gun' || k === 'missiles' || /^laser|^rail|^beam|^lance/.test(p.part)) {
      gunCount += eff;
      if (broken) gunHurt = true;
    } else if (k === 'drive' || /^drive/.test(p.part)) {
      driveTier = Math.max(driveTier, t * eff);
      if (broken) driveHurt = true;
    } else if (k === 'sensor' || k === 'relay' || /^sensor/.test(p.part)) {
      sensorTier = Math.max(sensorTier, t * eff);
      if (broken) sensorHurt = true;
    } else if (k === 'armor' || /^armor|^plate/.test(p.part)) {
      armorCount += eff;
    } else if (k === 'radiator' || k === 'cold' || k === 'sink' || k === 'reactor') {
      if (broken) radHurt = true;
    }
  }

  const hullMul = clamp(0.85 + Math.min(0.45, armorCount * 0.15) + Math.min(0.2, parts.length * 0.015), 0.75, 1.5);
  const shieldMul = shieldCount === 0
    ? 0.25
    : clamp(0.65 + shieldTier * 0.35, 0.35, 1.8);
  const harmMul = clamp(0.75 + Math.min(0.6, gunCount * 0.15), 0.5, 1.6);
  const sensors = sensorTier >= 2 ? 'good' : sensorTier >= 1 ? 'fair' : 'poor';
  const jets = driveTier >= 2 ? 'many' : driveTier >= 1 ? 'some' : 'none';
  const torn = driveHurt ? 'engines' : gunHurt ? 'guns' : sensorHurt ? 'sensors' : radHurt ? 'radiators' : null;
  void shieldHurt;
  return { hullMul, shieldMul, harmMul, sensors, jets, torn, partCount: parts.length };
}

function crewTier(level = 5, crewCount = null) {
  if (crewCount != null && crewCount <= 3) return 'green';
  if (level >= 7) return 'veteran';
  if (level <= 3) return 'green';
  return 'steady';
}

function pickRole(spec, idx) {
  if (spec.kind === 'flag') return 'attack';
  if (spec.kind === 'cruiser') return idx % 3 === 2 ? 'runs' : 'attack';
  return idx % 2 === 0 ? 'flanks' : 'attack';
}

function sortByPriority(ships) {
  return [...ships].sort((a, b) => (b.cls ?? 0) - (a.cls ?? 0) || (a.wear || 0) - (b.wear || 0));
}

function normalizeKit(load) {
  const valid = loadOf(load);
  return valid.length === FEW.most ? valid : [...DEFAULT_KIT];
}

// Build a lock.js Fight config + tracking metadata from a war-join.js exportFight() snapshot.
export function buildWarFight(snap, { side = 0, player = null, load = null, seed = null } = {}) {
  if (!snap || !Array.isArray(snap.sides) || snap.sides.length !== 2) {
    throw new Error('Invalid standing battle snapshot.');
  }
  const mySide = side === 1 ? 1 : 0;
  const foeSide = 1 - mySide;
  const myShips = snap.sides[mySide] || [];
  const foeShips = snap.sides[foeSide] || [];
  if (!foeShips.length) throw new Error('No enemy ships left in this battle.');

  const kit = normalizeKit(load);
  const myFac = snap.factions?.[mySide] || myShips[0]?.own || 'exu';
  const foeFac = snap.factions?.[foeSide] || foeShips[0]?.own || 'gfd';

  // Determine the player's ship: use their own ship if provided, otherwise command the lead ship of mySide.
  const playerInBattle = !!(player && myShips.some((s) => s.id === player.id));
  let ownSource = player;
  let ownWorldId = player?.id || null;
  let ownIsBattleShip = playerInBattle;

  if (!ownSource && myShips.length) {
    const sorted = sortByPriority(myShips);
    ownSource = sorted[0];
    ownWorldId = sorted[0].id;
    ownIsBattleShip = true;
  }

  const ownFac = FLEETS[ownSource?.faction] ? ownSource.faction
    : FLEETS[ownSource?.own] ? ownSource.own
    : FLEETS[myFac] ? myFac : 'exu';
  const ownSpec = hullToSpec(ownSource?.hull, {
    own: ownFac,
    cls: ownSource?.cls ?? (ownSource?.hull === 'yard:small' ? 0 : 1),
    name: ownSource?.name || 'Your Ship',
    forPlayer: true,
  });
  const ownFit = deriveFittingMods(ownSource);
  if (ownFit) {
    ownSpec.hull = Math.round(ownSpec.hull * ownFit.hullMul);
    ownSpec.shield = Math.round(ownSpec.shield * ownFit.shieldMul);
    ownSpec.harm = Math.round(ownSpec.harm * ownFit.harmMul);
  }
  const ownWear0 = clamp(ownSource?.wear || 0, 0, 0.95);
  const ownHullShare = clamp(1 - ownWear0, 0.05, 1);

  // Allied ships in this battle (excluding player's ship if player is commanding one of them directly)
  const allyPool = sortByPriority(myShips.filter((s) => !ownIsBattleShip || s.id !== ownWorldId));
  const activeAllies = allyPool.slice(0, MAX_MATES);
  const reserveAllies = allyPool.slice(MAX_MATES);

  const wing = activeAllies.map((s, i) => {
    const sp = hullToSpec(s.hull, { own: s.own || myFac, cls: s.cls, name: s.name });
    const wear0 = clamp(s.wear || 0, 0, 0.95);
    const hullShare = clamp(s.hullShare ?? (1 - wear0), 0.05, 1);
    return [
      sp.kind === 'escort' ? 'watch' : sp.kind,
      sp.name,
      MATE_AZ[i % MATE_AZ.length],
      {
        model: sp.model,
        fleet: sp.fleet,
        len: sp.len,
        hull: sp.hull,
        shield: sp.shield,
        sort: sp.sort,
        cls: sp.cls,
        worldId: s.id,
        wear0,
        hullShare,
        crew0: s.crew || 0,
      },
    ];
  });

  // Enemy ships in this battle
  const foePool = sortByPriority(foeShips);
  const activeFoes = foePool.slice(0, MAX_FOES);
  const reserveFoes = foePool.slice(MAX_FOES);

  const list = activeFoes.map((s, i) => {
    const sp = hullToSpec(s.hull, { own: s.own || foeFac, cls: s.cls, name: s.name });
    const wear0 = clamp(s.wear || 0, 0, 0.95);
    const hullShare = clamp(s.hullShare ?? (1 - wear0), 0.05, 1);
    const level = clamp(4 + (sp.cls || 0), 3, 8);
    return [
      sp.kind,
      sp.name,
      {
        model: sp.model,
        fleet: sp.fleet,
        len: sp.len,
        hull: sp.hull,
        shield: sp.shield,
        harm: sp.harm,
        speed: sp.speed,
        sort: sp.sort,
        cls: sp.cls,
        does: pickRole(sp, i),
        level,
        ...(sp.greatGun && { greatGun: sp.greatGun }),
        worldId: s.id,
        wear0,
        hullShare,
        crew0: s.crew || 0,
      },
    ];
  });

  const fightSeed = seed ?? hashSeed(`${snap.id}/${snap.day}/${snap.hour}/${mySide}`);
  const great = ownSpec.greatGun || 'railgun';
  const fightFleet = FLEETS[ownSpec.fleet] ? ownSpec.fleet : 'exu';
  const lockFoe = FLEETS[foeFac] ? foeFac : (FLEETS[activeFoes[0]?.own] ? activeFoes[0].own : 'gfd');

  const config = {
    fight: 2,
    seed: fightSeed,
    fleet: fightFleet,
    ship: ownSpec.kind,
    foe: lockFoe,
    crew: crewTier(5, ownSource?.crew),
    sensors: ownFit?.sensors || 'fair',
    counter: 'some',
    jets: ownFit?.jets || 'some',
    theirs: 'steady',
    list,
    great,
    how: {
      each: true,
      cross: true,
      falls: true,
      holds: 'normal',
      flies: true,
      soft: true,
      crews: true,
      realGuns: true,
      ...SERIES,
      tough: activeFoes.length > 3 ? 'crowd' : SERIES.tough,
      load: kit,
      model: ownSpec.model,
      len: ownSpec.len,
      ownHull: ownSpec.hull,
      ownShield: ownSpec.shield,
      ownName: ownSpec.name,
      ...(ownWorldId && { ownWorldId }),
      ownWear0,
      ...(ownFit?.torn && { torn: ownFit.torn }),
      ...(ownHullShare < 1 && { hull: ownHullShare }),
      wing,
    },
  };

  const meta = {
    kind: 'war',
    battleId: snap.id,
    hex: snap.hex,
    place: snap.place,
    placeName: snap.field?.placeName || null,
    mySide,
    foeSide,
    factions: [...(snap.factions || [myFac, foeFac])],
    playerWorldId: ownWorldId,
    playerInBattle: ownIsBattleShip,
    ownSpec,
    activeAllies: activeAllies.map((s) => s.id),
    reserveAllies: reserveAllies.map((s) => s.id),
    activeFoes: activeFoes.map((s) => s.id),
    reserveFoes: reserveFoes.map((s) => s.id),
    allBattleIds: [...myShips.map((s) => s.id), ...foeShips.map((s) => s.id)],
    snap,
  };

  return { config, meta };
}

function shipDamageSummary(s) {
  const fracLeft = clamp((s.hull || 0) / Math.max(1, s.full || 1), 0, 1);
  const wear0 = clamp(s.wear0 || 0, 0, 0.99);
  const wearNow = clamp(1 - fracLeft, wear0, 0.99);
  const deltaWear = Math.max(0, wearNow - wear0);
  return {
    wear0,
    wearNow: r3(wearNow),
    deltaWear: r3(deltaWear),
    dead: s.crew0 && deltaWear > 0.08 ? Math.min(Math.max(0, s.crew0 - 1), Math.floor(s.crew0 * deltaWear * 0.4)) : 0,
  };
}

// Convert a lock.js Fight (completed or mid-fight exit) into a plain-data war-join.js applyResult payload.
export function extractWarResult(fight, meta, { partial = false } = {}) {
  const lost = [];
  const taken = [];
  const fled = [];
  const hurt = {};
  const dead = {};
  const wear = {};
  const damaged = {};
  const battleSet = new Set(meta.allBattleIds || []);

  const recordShip = (s, isFoe) => {
    const id = s?.worldId;
    if (!id || !battleSet.has(id)) return;
    if (s.gone) {
      if (s.adrift && isFoe) {
        taken.push(id);
        const d = shipDamageSummary(s);
        wear[id] = d.wearNow;
        if (d.deltaWear > 0.001) hurt[id] = d.deltaWear;
      } else {
        lost.push(id);
      }
      return;
    }
    const d = shipDamageSummary(s);
    wear[id] = d.wearNow;
    if (d.deltaWear > 0.001) hurt[id] = d.deltaWear;
    if (d.dead > 0) dead[id] = d.dead;
    const mapped = mapDamagedParts(s, meta.partsById?.[id]);
    if (mapped.length) damaged[id] = mapped;
  };

  // Player ship (only counts in war battle arrays if it is one of b.sides)
  const meFrac = clamp((fight.me.hull || 0) / Math.max(1, fight.me.full || 1), 0, 1);
  const playerWear = r3(clamp(1 - meFrac, fight.me.wear0 || 0, 0.99));
  const playerLost = fight.me.hull <= 0 || fight.over?.won === false;

  if (meta.playerInBattle && meta.playerWorldId && battleSet.has(meta.playerWorldId)) {
    if (playerLost) {
      lost.push(meta.playerWorldId);
    } else {
      const d = shipDamageSummary(fight.me);
      wear[meta.playerWorldId] = d.wearNow;
      if (d.deltaWear > 0.001) hurt[meta.playerWorldId] = d.deltaWear;
      const mappedMe = mapDamagedParts(fight.me, meta.partsById?.[meta.playerWorldId]);
      if (mappedMe.length) damaged[meta.playerWorldId] = mappedMe;
    }
  }

  for (const s of fight.s) {
    if (!s.k) continue;
    recordShip(s, !s.mate);
  }

  const lostSet = new Set(lost);
  const takenSet = new Set(taken);

  let won = null;
  if (!partial) {
    if (fight.over?.won === true) {
      won = meta.mySide;
      // Surviving reserve enemies (or any remaining foes) retreat when the active enemy force breaks
      for (const id of meta.reserveFoes || []) if (!lostSet.has(id) && !takenSet.has(id)) fled.push(id);
      for (const s of fight.s) {
        if (s.k && !s.mate && !s.gone && s.worldId && battleSet.has(s.worldId) && !lostSet.has(s.worldId) && !takenSet.has(s.worldId)) {
          fled.push(s.worldId);
        }
      }
    } else if (fight.over?.won === false) {
      won = meta.foeSide;
      for (const id of meta.reserveAllies || []) if (!lostSet.has(id) && !takenSet.has(id)) fled.push(id);
      for (const s of fight.s) {
        if (s.mate && !s.gone && s.worldId && battleSet.has(s.worldId) && !lostSet.has(s.worldId) && !takenSet.has(s.worldId)) {
          fled.push(s.worldId);
        }
      }
    }
  }

  return {
    won,
    lost,
    taken,
    fled,
    hurt,
    dead,
    damaged,
    state: { wear },
    partial: !!partial,
    playerWear,
    playerLost,
  };
}

// Map lock.js subsystem names ('engines','sensors','guns','radiators') to part indices on a world ship's parts list.
function mapDamagedParts(lockShip, worldParts) {
  if (!Array.isArray(worldParts) || !worldParts.length) return [];
  const matchKind = {
    engines: (p) => p.kind === 'drive' || p.kind === 'folder',
    sensors: (p) => p.kind === 'sensor' || p.kind === 'relay',
    guns: (p) => p.kind === 'gun' || p.kind === 'missiles',
    radiators: (p) => p.kind === 'cold' || p.kind === 'sink' || p.kind === 'reactor',
  };
  const out = new Map();
  for (const name of lockShip.hurt || []) {
    const fn = matchKind[name];
    if (!fn) continue;
    const isDead = (lockShip.dead || []).includes(name);
    const idx = worldParts.findIndex((p) => p.kind !== 'none' && fn(p));
    if (idx >= 0) out.set(idx, Math.max(out.get(idx) || 0, isDead ? 1 : 0.5));
  }
  return [...out.entries()].sort((a, b) => a[0] - b[0]);
}

// Build a lock.js Fight config + tracking metadata from a sandbox game-core.js setup (g.setup(fighter)).
export function buildSandboxFight(setup, { load = null } = {}) {
  if (!setup || !Array.isArray(setup.sides) || setup.sides.length !== 2) {
    throw new Error('Invalid sandbox fight setup.');
  }
  const kit = normalizeKit(load);
  const meEntry = setup.sides[0][0];
  const meShip = meEntry.ship;
  const ownFac = FLEETS[meShip.fleet] ? meShip.fleet : (FLEETS[meShip.owner] ? meShip.owner : 'exu');
  const ownSpec = hullToSpec(meShip.hull, {
    own: ownFac,
    cls: meShip.cls ?? 0,
    name: meShip.name || 'Your Ship',
    forPlayer: true,
  });
  const ownFit = deriveFittingMods(meShip);
  if (ownFit) {
    if (meShip.len > 0) ownSpec.len = meShip.len;
    ownSpec.hull = Math.round(ownSpec.hull * ownFit.hullMul);
    ownSpec.shield = Math.round(ownSpec.shield * ownFit.shieldMul);
    ownSpec.harm = Math.round(ownSpec.harm * ownFit.harmMul);
  }
  const ownWear0 = clamp(meShip.wear || 0, 0, 0.95);
  const ownHullShare = clamp(1 - ownWear0, 0.05, 1);

  // Reinforcements in setup.late are not present at t=0: leave them out of the active fight and report them in absent.
  const lateEntries = (setup.late || []).filter((q) => q?.ship && q.id);
  const allyEntries = [...setup.sides[0].slice(1)];
  const foeEntries = [...setup.sides[1]];

  const activeAllies = allyEntries.slice(0, MAX_MATES);
  const absentAllies = allyEntries.slice(MAX_MATES);
  const activeFoes = foeEntries.slice(0, MAX_FOES);
  const absentFoes = foeEntries.slice(MAX_FOES);

  const wing = activeAllies.map((q, i) => {
    const sh = q.ship;
    const sp = hullToSpec(sh.hull, { own: sh.fleet || sh.owner || ownFac, cls: sh.cls ?? 0, name: sh.name });
    const wear0 = clamp(sh.wear || 0, 0, 0.95);
    return [
      sp.kind === 'escort' ? 'watch' : sp.kind,
      sp.name,
      MATE_AZ[i % MATE_AZ.length],
      {
        model: sp.model,
        fleet: sp.fleet,
        len: sp.len,
        hull: sp.hull,
        shield: sp.shield,
        sort: sp.sort,
        cls: sp.cls,
        worldId: q.id,
        wear0,
        hullShare: clamp(1 - wear0, 0.05, 1),
        crew0: Array.isArray(sh.crew) ? sh.crew.length : (sh.crew || 0),
        worldHull: sh.hull,
      },
    ];
  });

  const foeProf = setup.danger?.foes || {};
  const list = activeFoes.map((q, i) => {
    const sh = q.ship;
    const prof = foeProf[q.id];
    const sp = hullToSpec(sh.hull, { own: sh.fleet || sh.owner || 'gfd', cls: sh.cls ?? 0, name: sh.name });
    const wear0 = clamp(Math.max(sh.wear || 0, prof?.wear || 0), 0, 0.95);
    const level = clamp(prof?.level ?? sh.level ?? (4 + (sp.cls || 0)), 1, 10);
    return [
      sp.kind,
      sp.name,
      {
        model: sp.model,
        fleet: sp.fleet,
        len: sp.len,
        hull: sp.hull,
        shield: sp.shield,
        harm: sp.harm,
        speed: sp.speed,
        sort: sp.sort,
        cls: sp.cls,
        does: pickRole(sp, i),
        level,
        ...(sp.greatGun && { greatGun: sp.greatGun }),
        worldId: q.id,
        wear0,
        hullShare: clamp(1 - wear0, 0.05, 1),
        crew0: Array.isArray(sh.crew) ? sh.crew.length : (sh.crew || 0),
        worldHull: sh.hull,
      },
    ];
  });

  const firstFoeFleet = list[0]?.[2]?.fleet || 'gfd';
  const config = {
    fight: activeFoes.length > 1 ? 2 : 0,
    seed: setup.seed || 1,
    fleet: FLEETS[ownSpec.fleet] ? ownSpec.fleet : 'exu',
    ship: ownSpec.kind,
    foe: FLEETS[firstFoeFleet] ? firstFoeFleet : 'gfd',
    crew: crewTier(meShip.level ?? 5, Array.isArray(meShip.crew) ? meShip.crew.length : null),
    sensors: ownFit?.sensors || 'fair',
    counter: 'some',
    jets: ownFit?.jets || 'some',
    theirs: 'steady',
    list,
    great: ownSpec.greatGun || 'railgun',
    how: {
      each: true,
      cross: true,
      falls: true,
      holds: 'normal',
      flies: true,
      soft: true,
      crews: true,
      realGuns: true,
      ...SERIES,
      tough: activeFoes.length > 3 ? 'crowd' : SERIES.tough,
      load: kit,
      model: ownSpec.model,
      len: ownSpec.len,
      ownHull: ownSpec.hull,
      ownShield: ownSpec.shield,
      ownName: ownSpec.name,
      ownWorldId: meEntry.id,
      ownWear0,
      ...(ownFit?.torn && { torn: ownFit.torn }),
      ...(ownHullShare < 1 && { hull: ownHullShare }),
      wing,
    },
  };

  const meta = {
    kind: 'sandbox',
    setup,
    meId: meEntry.id,
    ownHull: meShip.hull,
    ownParts: meShip.parts || [],
    ownCrew0: Array.isArray(meShip.crew) ? meShip.crew.length : 0,
    ownSpec,
    initialMissiles: kit.length,
    absent: [...absentAllies.map((q) => q.id), ...absentFoes.map((q) => q.id), ...lateEntries.map((q) => q.id)],
    placeName: setup.field?.content?.name || setup.place || 'Sector',
  };

  return { config, meta };
}

// Convert a completed (or fled) sandbox lock.js Fight into the exact plain-data payload for game-core.js g.end(res).
export function extractSandboxResult(fight, meta, { fled = false } = {}) {
  const lost = [];
  const taken = [];
  const fledList = [];
  const hurt = {};
  const dead = {};
  const ships = {};
  const left = [];

  const meId = meta.meId;
  const canFlee = !!fled && !fight.over && (fight.me.hull || 0) > 0;
  const meDead = !canFlee && ((fight.me.hull || 0) <= 0 || fight.over?.won === false);
  if (meDead) {
    lost.push(meId);
    left.push({ kind: 'wreck', id: meId, hull: meta.ownHull, pos: [0, 0, 0], yaw: 0, len: fight.me.len || 200 });
  } else {
    if (canFlee) fledList.push(meId);
    const d = shipDamageSummary({ ...fight.me, crew0: meta.ownCrew0 });
    if (d.deltaWear > 0.001) hurt[meId] = d.deltaWear;
    if (d.dead > 0) dead[meId] = d.dead;
    const parts = mapDamagedParts(fight.me, meta.ownParts);
    const usedMissiles = fight.few
      ? Math.max(0, (meta.initialMissiles || 4) - (fight.few.left ?? 0))
      : 0;
    ships[meId] = {
      damage: { parts },
      ...(usedMissiles > 0 && { supply: { missiles: usedMissiles } }),
    };
  }

  for (const s of fight.s) {
    if (!s.k || !s.worldId) continue;
    const id = s.worldId;
    if (s.gone) {
      if (s.adrift && !s.mate) {
        taken.push(id);
        const d = shipDamageSummary(s);
        if (d.deltaWear > 0.001) hurt[id] = d.deltaWear;
      } else {
        lost.push(id);
        const p = fight.at ? fight.at(s.k) : [1500, 0, 0];
        left.push({
          kind: 'wreck',
          id,
          hull: s.worldHull || s.model,
          pos: [Math.round(p[0] || 0), Math.round(p[1] || 0), Math.round(p[2] || 0)],
          yaw: 0,
          len: Math.round(s.len || 240),
        });
      }
    } else {
      const d = shipDamageSummary(s);
      if (d.deltaWear > 0.001) hurt[id] = d.deltaWear;
      if (d.dead > 0) dead[id] = d.dead;
      if (canFlee && s.mate) fledList.push(id);
    }
  }

  const won = canFlee ? 1 : fight.over?.won === true ? 0 : fight.over?.won === false ? 1 : null;
  const how = canFlee
    ? 'breaks off'
    : won === 0
      ? (taken.length && !lost.some((id) => id !== meId) ? 'capture' : 'hull')
      : won === 1 ? 'hull' : 'time';

  const trick = canFlee
    ? 'flee'
    : (fight.few && (fight.few.left ?? (meta.initialMissiles || 4)) < (meta.initialMissiles || 4)) ? 'missiles'
    : fight.spine?.shots > 0 ? 'railguns'
    : 'guns';

  return {
    won,
    how,
    lost,
    taken,
    fled: fledList,
    hurt,
    dead,
    ships,
    left,
    trick,
    ...(meta.absent?.length && { absent: [...meta.absent] }),
    ...(canFlee && { nevenite: 15 }),
  };
}
