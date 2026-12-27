// Pure rules for gates, navigators, apprentices, relics, faction secret gates, nevenite cost, mass limits, fleets, and folder tether.
// Implements decisions from 2026-12-26 and 2026-12-27 (docs/specs/westerlund-decisions.md).
// Standalone module: NOT wired into game-gates.js or game-systems.js yet.
// No drawing, no three.js, no Math.random, no Date. Same seed and state give the exact same result.

export const DEFAULT_SETTINGS = {
  // Undecided (2026-12-27 9:04 AM): whether captains are their own navigators ('none' | 'some' | 'all').
  captainIsNavigator: 'none',
  captainNavigatorFactions: [], // used when captainIsNavigator === 'some'

  // Undecided (2026-12-27 10:28 AM): size of one hex (huge volumes of space).
  hexSizeKm: 1000000,

  // Decided (2026-12-26 7:37 PM): gate takes a ship close to another gate.
  arrivalMode: 'near-gate',
  arrivalDistanceKm: 250,
  allowLegacyEdgeArrival: false, // open (2026-12-26 7:37 PM)

  // Decided (2026-12-27 8:47 AM): near-max or max-level navigator may attempt a glimpsed gate; failure is a disaster.
  maxNavigatorLevel: 10,
  glimpseMinLevelRatio: 0.85,
  glimpseBaseSuccess: 0.35, // open tuning
  glimpseMaxLevelBonus: 0.25, // open tuning
  glimpseDisasters: ['misjump_lost', 'folder_burnout', 'hull_breach', 'xeno_encounter'], // open (2026-12-27 8:47 AM)

  // Decided (2026-12-26 7:55 AM & 8:27 AM): mass limit per opening, then recharge; Reach capital locked; mothership one-way growth.
  gateMassLimitTonnes: 50000,
  gateRechargeHours: 12,
  mothershipMaxGateMassTonnes: 50000,
  reachCapitalGateLocked: true,

  // Decided (2026-12-27 9:25 AM): folders require nevenite; most prized resource below XFT and Demi tech.
  neveniteBaseCostKg: 10,
  nevenitePerTonneKg: 0.002,
  nevenitePerHexKg: 1.5,
  neveniteValueTier: 'below-xft-demi',

  // Decided (2026-12-27 8:47 AM): apprentices learn a gate by riding along.
  apprenticeTripsToQualify: 1,

  // Decided (2026-12-26 7:37 PM): relics imprint sight of a gate (e.g. Demiurge homeworld).
  relicSingleUse: true, // open tuning

  // Open / direction (2026-12-27 9:04 AM & 9:11 AM & 9:25 AM).
  regularShipsHaveFolders: true,
  firstShipFolderByBackground: {
    officer: true,
    volunteer: true,
    custom: false,
    smuggler: true,
    explorer: true,
    default: false,
  },
  startingKnownGatesMode: 'home-only', // open proposal (2026-12-27 9:25 AM)
  fleetRequiresAllNavigators: false, // open proposal (2026-12-27 9:25 AM)

  // Open (2026-12-27 8:52 AM): how a mixed crew works out hidden gates.
  mixedCrewDiscoveryMode: 'clues',
  mixedCrewCluesNeeded: 3,

  // Decided (2026-12-27 9:04 AM): faction openness tiers, Federation recruit rule, Reach no-recruit rule, ASI odds gate.
  factionPolicy: {
    uic: { tier: 'open', maxOutsiderShare: 1.0, loyaltyNeeded: 20, growthNeeded: 1, hiddenGateShare: 0.5, outsiderPenalty: 0 },
    spc: { tier: 'open', maxOutsiderShare: 1.0, loyaltyNeeded: 20, growthNeeded: 1, hiddenGateShare: 0.5, outsiderPenalty: 0 },
    nmb: { tier: 'judged', maxOutsiderShare: 0.25, loyaltyNeeded: 50, growthNeeded: 2, hiddenGateShare: 0.75, outsiderPenalty: 0.5 },
    exu: { tier: 'judged', maxOutsiderShare: 0.25, loyaltyNeeded: 50, growthNeeded: 2, hiddenGateShare: 0.75, outsiderPenalty: 0.5 },
    jsn: { tier: 'judged', maxOutsiderShare: 0.25, loyaltyNeeded: 50, growthNeeded: 2, hiddenGateShare: 0.75, outsiderPenalty: 0.5 },
    cng: { tier: 'judged', maxOutsiderShare: 0.25, loyaltyNeeded: 55, growthNeeded: 2, hiddenGateShare: 0.75, outsiderPenalty: 0.5, prefersConversion: true },
    gfd: { tier: 'closed', maxOutsiderShare: 0, loyaltyNeeded: 70, growthNeeded: 3, hiddenGateShare: 1.0, outsiderPenalty: 1.0, recruitOwnOnly: true },
    mma: { tier: 'closed', maxOutsiderShare: 0, loyaltyNeeded: 70, growthNeeded: 3, hiddenGateShare: 1.0, outsiderPenalty: 1.0, noRecruit: true, awardsShipsByLeader: true },
    asi: { tier: 'apart', maxOutsiderShare: 0, loyaltyNeeded: 0, growthNeeded: 0, hiddenGateShare: 1.0, outsiderPenalty: 0, minGoodUseOdds: 0.7 },
  },

  // Decided (2026-12-27 9:04 AM): player shard of the ASI perceives gates the ASI itself cannot see.
  asiShardRevealsBlindGates: true,

  // Decided (2026-12-27 9:28 AM): folder tether is discovered by the player; factions do not have it.
  // Mechanics proposals stay configurable settings.
  tether: {
    discoveredByPlayer: false,
    factionsHaveIt: false,
    extraNevenitePerPulledTonneKg: 0.004,
    extraHeatPerPulledShip: 25,
    failureRiskPerPulledShip: 0.08,
    canDragEnemy: true,
    canRescueDryShip: true,
    requiresXenoRecord: true,
  },
};

const EPS = 1e-9;

function hashRoll(seed, salt = 0) {
  let x = (Math.floor(seed) | 0) ^ (Math.imul(salt | 0, 0x9e3779b1) | 0);
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

const clone = (o) => JSON.parse(JSON.stringify(o));
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const uniq = (arr) => [...new Set(arr)];

function mergeSettings(overrides = {}) {
  const base = clone(DEFAULT_SETTINGS);
  if (!overrides || typeof overrides !== 'object') return base;
  const out = { ...base, ...overrides };
  out.firstShipFolderByBackground = { ...base.firstShipFolderByBackground, ...(overrides.firstShipFolderByBackground || {}) };
  out.tether = { ...base.tether, ...(overrides.tether || {}) };
  out.factionPolicy = clone(base.factionPolicy);
  if (overrides.factionPolicy && typeof overrides.factionPolicy === 'object') {
    for (const [f, p] of Object.entries(overrides.factionPolicy)) {
      out.factionPolicy[f] = { ...(out.factionPolicy[f] || {}), ...clone(p) };
    }
  }
  out.glimpseDisasters = Array.isArray(overrides.glimpseDisasters) ? [...overrides.glimpseDisasters] : base.glimpseDisasters;
  out.captainNavigatorFactions = Array.isArray(overrides.captainNavigatorFactions) ? [...overrides.captainNavigatorFactions] : base.captainNavigatorFactions;
  return out;
}

export function createGateState(input = {}) {
  const settings = mergeSettings(input.settings);
  const gates = {};
  for (const [id, g] of Object.entries(input.gates || {})) {
    const cap = Number.isFinite(g.massLimitTonnes) ? g.massLimitTonnes : settings.gateMassLimitTonnes;
    gates[id] = {
      id,
      system: g.system || id,
      hex: Array.isArray(g.hex) ? [g.hex[0] || 0, g.hex[1] || 0, g.hex[2] || 0] : [0, 0, 0],
      owner: g.owner || null,
      secret: !!g.secret,
      lost: !!g.lost,
      asiBlind: !!g.asiBlind, // hidden from ASI itself; visible to ASI shard player
      defenses: Number.isFinite(g.defenses) ? g.defenses : 1,
      massLimitTonnes: cap,
      chargeTonnes: Number.isFinite(g.chargeTonnes) ? clamp(g.chargeTonnes, 0, cap) : cap,
      rechargeHours: Number.isFinite(g.rechargeHours) && g.rechargeHours > 0 ? g.rechargeHours : settings.gateRechargeHours,
    };
  }

  const navigators = {};
  for (const [id, n] of Object.entries(input.navigators || {})) {
    navigators[id] = {
      id,
      name: n.name || id,
      faction: n.faction || null,
      level: clamp(Number.isFinite(n.level) ? n.level : 1, 1, settings.maxNavigatorLevel),
      isApprentice: !!n.isApprentice,
      isCaptain: !!n.isCaptain,
      seenGates: uniq(Array.isArray(n.seenGates) ? n.seenGates : []),
      glimpsedGates: uniq(Array.isArray(n.glimpsedGates) ? n.glimpsedGates : []),
      rideAlongProgress: clone(n.rideAlongProgress || {}),
      alive: n.alive !== false,
    };
  }

  const ships = {};
  for (const [id, s] of Object.entries(input.ships || {})) {
    const hasFolder = s.hasFolder != null
      ? !!s.hasFolder
      : s.isFirstShip && s.background
        ? !!(settings.firstShipFolderByBackground[s.background] ?? settings.firstShipFolderByBackground.default)
        : settings.regularShipsHaveFolders;
    ships[id] = {
      id,
      name: s.name || id,
      owner: s.owner || 'player',
      faction: s.faction || 'exu',
      role: s.role || 'regular', // 'regular' | 'mothership' | 'capital'
      massTonnes: Number.isFinite(s.massTonnes) && s.massTonnes > 0 ? s.massTonnes : 1000,
      hasFolder,
      neveniteKg: Number.isFinite(s.neveniteKg) && s.neveniteKg >= 0 ? s.neveniteKg : 0,
      gateId: s.gateId || null,
      system: s.system || (s.gateId && gates[s.gateId] ? gates[s.gateId].system : null),
      arrivalOffsetKm: Number.isFinite(s.arrivalOffsetKm) ? s.arrivalOffsetKm : 0,
      navigatorIds: uniq(Array.isArray(s.navigatorIds) ? s.navigatorIds : []),
      captainId: s.captainId || null,
      captainLevel: Number.isFinite(s.captainLevel) ? clamp(s.captainLevel, 1, settings.maxNavigatorLevel) : 1,
      hasXenoRecord: !!s.hasXenoRecord,
      glimpsedDemiGate: !!s.glimpsedDemiGate,
      heat: Number.isFinite(s.heat) ? s.heat : 0,
      hullIntegrity: Number.isFinite(s.hullIntegrity) ? clamp(s.hullIntegrity, 0, 1) : 1,
      folderDamaged: !!s.folderDamaged,
      lockedOutgrown: !!s.lockedOutgrown || (s.role === 'mothership' && (s.massTonnes || 0) > settings.mothershipMaxGateMassTonnes),
      isReachCapital: !!s.isReachCapital || (s.faction === 'mma' && s.role === 'capital'),
    };
  }

  const relics = {};
  for (const [id, r] of Object.entries(input.relics || {})) {
    relics[id] = {
      id,
      name: r.name || id,
      gateId: r.gateId,
      used: !!r.used,
      demiurge: !!r.demiurge,
    };
  }

  return {
    settings,
    gates,
    navigators,
    ships,
    relics,
    clues: clone(input.clues || {}),
    revealedByFaction: clone(input.revealedByFaction || {}),
    tetherDiscoveredBy: input.tetherDiscoveredBy || (settings.tether.discoveredByPlayer ? 'player' : null),
    clockHours: Number.isFinite(input.clockHours) ? input.clockHours : 0,
    log: Array.isArray(input.log) ? clone(input.log) : [],
  };
}

export function serializeGateState(state) {
  return JSON.stringify(state);
}

export function restoreGateState(textOrObj) {
  const o = typeof textOrObj === 'string' ? JSON.parse(textOrObj) : textOrObj;
  return createGateState(o);
}

export function hexDistance(a, b, settings = DEFAULT_SETTINGS) {
  const ax = a?.[0] || 0, ay = a?.[1] || 0, az = a?.[2] || 0;
  const bx = b?.[0] || 0, by = b?.[1] || 0, bz = b?.[2] || 0;
  const hexes = Math.max(Math.abs(ax - bx), Math.abs(ay - by), Math.abs(az - bz));
  const hexSizeKm = Number.isFinite(settings.hexSizeKm) && settings.hexSizeKm > 0 ? settings.hexSizeKm : DEFAULT_SETTINGS.hexSizeKm;
  return { hexes, km: hexes * hexSizeKm };
}

export function neveniteCost(ship, fromGate, toGate, settings = DEFAULT_SETTINGS, pulledShips = []) {
  const dist = hexDistance(fromGate.hex, toGate.hex, settings);
  const base = settings.neveniteBaseCostKg
    + ship.massTonnes * settings.nevenitePerTonneKg
    + dist.hexes * settings.nevenitePerHexKg;
  let pulledTonnes = 0;
  for (const ps of pulledShips) pulledTonnes += ps.massTonnes || 0;
  const tetherCost = pulledTonnes * (settings.tether?.extraNevenitePerPulledTonneKg || 0);
  return Math.round((base + tetherCost) * 1000) / 1000;
}

// Honors undecided captainIsNavigator setting ('none' | 'some' | 'all').
export function effectiveNavigators(state, shipId) {
  const ship = state.ships[shipId];
  if (!ship) return [];
  const list = [];
  for (const nid of ship.navigatorIds) {
    const n = state.navigators[nid];
    if (n && n.alive) list.push(n);
  }
  const mode = state.settings.captainIsNavigator;
  const capIsNav = mode === 'all' || (mode === 'some' && state.settings.captainNavigatorFactions.includes(ship.faction));
  if (capIsNav && ship.captainId && state.navigators[ship.captainId]?.alive) {
    if (!list.some((n) => n.id === ship.captainId)) list.push(state.navigators[ship.captainId]);
  }
  return list;
}

function canAttemptGlimpse(nav, settings) {
  return nav.level >= settings.maxNavigatorLevel * settings.glimpseMinLevelRatio - EPS;
}

export function canFold(state, shipId, fromGateId, toGateId, opts = {}) {
  const ship = state.ships[shipId];
  const fromGate = state.gates[fromGateId];
  const toGate = state.gates[toGateId];
  if (!ship) return { ok: false, reason: 'Ship not found.' };
  if (!fromGate) return { ok: false, reason: 'Origin gate not found.' };
  if (!toGate) return { ok: false, reason: 'Destination gate not found.' };
  if (fromGateId === toGateId) return { ok: false, reason: 'Ship is already at the destination gate.' };
  if (ship.gateId && ship.gateId !== fromGateId) return { ok: false, reason: 'Ship is not at the origin gate.' };
  if (ship.isReachCapital && state.settings.reachCapitalGateLocked) {
    return { ok: false, reason: 'The capital of Perdition\'s Reach is confined to its star system and cannot use a gate.' };
  }
  if (ship.lockedOutgrown || (ship.role === 'mothership' && ship.massTonnes > state.settings.mothershipMaxGateMassTonnes)) {
    return { ok: false, reason: 'Ship has grown past the gate mass limit and can never leave its system.' };
  }
  if (!ship.hasFolder) return { ok: false, reason: 'Ship does not have a folder engine.' };
  if (ship.folderDamaged) return { ok: false, reason: 'Folder engine is damaged.' };

  const pulledShips = (opts.pullShipIds || []).map((id) => state.ships[id]).filter(Boolean);
  const totalMass = ship.massTonnes + pulledShips.reduce((a, s) => a + s.massTonnes, 0);
  if (totalMass > fromGate.massLimitTonnes + EPS) {
    return { ok: false, reason: `Total mass (${totalMass} t) exceeds gate limit (${fromGate.massLimitTonnes} t).` };
  }
  if (fromGate.chargeTonnes < totalMass - EPS) {
    return { ok: false, reason: `Gate is recharging (${fromGate.chargeTonnes.toFixed(0)}/${totalMass.toFixed(0)} t ready).` };
  }

  const navs = effectiveNavigators(state, shipId);
  const qualified = navs.filter((n) => !n.isApprentice);
  const pool = qualified.length ? qualified : navs;
  const seenBy = pool.filter((n) => n.seenGates.includes(toGateId));
  const glimpsedBy = pool.filter((n) => !n.seenGates.includes(toGateId) && n.glimpsedGates.includes(toGateId));

  let mode = 'seen';
  let leadNav = null;
  if (seenBy.length) {
    // Pick highest-level navigator who has seen the destination.
    leadNav = [...seenBy].sort((a, b) => b.level - a.level || (a.id < b.id ? -1 : 1))[0];
  } else if (glimpsedBy.length) {
    const elite = glimpsedBy.filter((n) => canAttemptGlimpse(n, state.settings)).sort((a, b) => b.level - a.level || (a.id < b.id ? -1 : 1));
    if (!elite.length) {
      return { ok: false, reason: 'Navigator only glimpsed this gate and is not close enough to max level to attempt it.' };
    }
    mode = 'glimpsed';
    leadNav = elite[0];
  } else {
    return { ok: false, reason: 'No navigator aboard has seen or glimpsed the destination gate.' };
  }

  const costKg = neveniteCost(ship, fromGate, toGate, state.settings, pulledShips);
  if (ship.neveniteKg < costKg - EPS) {
    return { ok: false, reason: `Not enough nevenite (${ship.neveniteKg.toFixed(2)} < ${costKg.toFixed(2)} kg).` };
  }

  return { ok: true, mode, leadNavId: leadNav.id, costKg, totalMass, pulledIds: pulledShips.map((s) => s.id) };
}

export function executeFold(prev, shipId, fromGateId, toGateId, seed = 1, opts = {}) {
  const check = canFold(prev, shipId, fromGateId, toGateId, opts);
  if (!check.ok) return { ok: false, reason: check.reason, state: prev };

  const state = clone(prev);
  const ship = state.ships[shipId];
  const fromGate = state.gates[fromGateId];
  const toGate = state.gates[toGateId];
  const leadNav = state.navigators[check.leadNavId];

  ship.neveniteKg = Math.round((ship.neveniteKg - check.costKg) * 1000) / 1000;
  fromGate.chargeTonnes = Math.max(0, Math.round((fromGate.chargeTonnes - check.totalMass) * 1000) / 1000);

  let disaster = null;
  let arrivalGateId = toGateId;
  let arrivalDistanceKm = state.settings.arrivalMode === 'near-gate' ? state.settings.arrivalDistanceKm : 0;

  if (check.mode === 'glimpsed') {
    const minLv = state.settings.maxNavigatorLevel * state.settings.glimpseMinLevelRatio;
    const span = Math.max(1e-6, state.settings.maxNavigatorLevel - minLv);
    const frac = clamp((leadNav.level - minLv) / span, 0, 1);
    const chance = clamp(state.settings.glimpseBaseSuccess + state.settings.glimpseMaxLevelBonus * frac, 0, 0.99);
    const roll = hashRoll(seed, 11);
    if (roll >= chance) {
      const list = state.settings.glimpseDisasters.length ? state.settings.glimpseDisasters : DEFAULT_SETTINGS.glimpseDisasters;
      disaster = list[Math.floor(hashRoll(seed, 23) * list.length)];
      if (disaster === 'folder_burnout') ship.folderDamaged = true;
      else if (disaster === 'hull_breach') ship.hullIntegrity = Math.max(0.1, Math.round((ship.hullIntegrity - 0.45) * 1000) / 1000);
      else if (disaster === 'misjump_lost') {
        const lostCandidates = Object.keys(state.gates).filter((id) => id !== fromGateId && state.gates[id].lost).sort();
        if (lostCandidates.length) arrivalGateId = lostCandidates[Math.floor(hashRoll(seed, 31) * lostCandidates.length)];
        else arrivalDistanceKm *= 20;
      }
      ship.heat += 60;
    } else if (!leadNav.seenGates.includes(toGateId)) {
      leadNav.seenGates.push(toGateId);
    }
  }

  const destGate = state.gates[arrivalGateId];
  ship.gateId = arrivalGateId;
  ship.system = destGate.system;
  ship.arrivalOffsetKm = arrivalDistanceKm;

  // Tethered pulled ships travel along (adds heat and optional failure check per proposal).
  const pulledResults = [];
  if (check.pulledIds.length) {
    ship.heat += check.pulledIds.length * (state.settings.tether.extraHeatPerPulledShip || 0);
    for (let i = 0; i < check.pulledIds.length; i++) {
      const ps = state.ships[check.pulledIds[i]];
      const risk = state.settings.tether.failureRiskPerPulledShip || 0;
      const mishap = hashRoll(seed, 100 + i) < risk;
      ps.gateId = arrivalGateId;
      ps.system = destGate.system;
      ps.arrivalOffsetKm = arrivalDistanceKm * (mishap ? 4 : 1.2);
      if (mishap) ps.hullIntegrity = Math.max(0.1, Math.round((ps.hullIntegrity - 0.2) * 1000) / 1000);
      pulledResults.push({ id: ps.id, mishap });
    }
  }

  // Apprentices riding along learn the destination gate after apprenticeTripsToQualify trips.
  const learned = [];
  if (!disaster) {
    for (const nid of ship.navigatorIds) {
      const nav = state.navigators[nid];
      if (!nav || !nav.alive || !nav.isApprentice || nav.seenGates.includes(toGateId)) continue;
      const nextTrips = (nav.rideAlongProgress[toGateId] || 0) + 1;
      nav.rideAlongProgress[toGateId] = nextTrips;
      if (nextTrips >= state.settings.apprenticeTripsToQualify) {
        nav.seenGates.push(toGateId);
        nav.isApprentice = false;
        learned.push(nav.id);
      }
    }
  }

  const entry = {
    t: state.clockHours,
    shipId,
    from: fromGateId,
    to: arrivalGateId,
    intendedTo: toGateId,
    mode: check.mode,
    neveniteUsedKg: check.costKg,
    massTonnes: check.totalMass,
    arrivalMode: state.settings.arrivalMode,
    arrivalOffsetKm: arrivalDistanceKm,
    disaster,
    learned,
    pulled: pulledResults,
  };
  state.log.push(entry);

  return { ok: true, state, ...entry };
}

// Fleet ships carry their own folders and follow on their own (no single carrier ship rule).
// If total mass exceeds gate limit, automatically splits into waves across gate recharge cycles.
// Optional tether mode requires player discovery and cannot be used by factions.
export function foldFleet(prev, shipIds, fromGateId, toGateId, seed = 1, opts = {}) {
  const uniqueIds = uniq(Array.isArray(shipIds) ? shipIds : []);
  if (!uniqueIds.length) return { ok: false, reason: 'Fleet ship list is empty.', state: prev };

  const useTether = !!opts.useTether;
  if (useTether) {
    if (opts.actor !== 'player' || prev.tetherDiscoveredBy !== 'player') {
      return { ok: false, reason: 'Folder tether is only usable by the player after discovering it.' };
    }
    const anchor = prev.ships[uniqueIds[0]];
    if (!anchor) return { ok: false, reason: 'Tether anchor ship not found.' };
    const pulled = uniqueIds.slice(1);
    for (const pid of pulled) {
      const ps = prev.ships[pid];
      if (!ps) return { ok: false, reason: `Pulled ship ${pid} not found.` };
      if (ps.owner === 'enemy' && !prev.settings.tether.canDragEnemy) {
        return { ok: false, reason: 'Settings forbid dragging enemy ships with the tether.' };
      }
      if (ps.neveniteKg <= EPS && !prev.settings.tether.canRescueDryShip) {
        return { ok: false, reason: 'Settings forbid rescuing ships with no nevenite.' };
      }
    }
    const res = executeFold(prev, anchor.id, fromGateId, toGateId, seed, { pullShipIds: pulled });
    return res.ok ? { ...res, waves: 1, moved: [anchor.id, ...pulled], waitHours: 0 } : res;
  }

  // Open proposal check: optionally require every navigator in the fleet to have seen the destination.
  if (prev.settings.fleetRequiresAllNavigators) {
    for (const id of uniqueIds) {
      const navs = effectiveNavigators(prev, id);
      if (!navs.some((n) => n.seenGates.includes(toGateId))) {
        return { ok: false, reason: `Fleet blocked: ship ${id} has no navigator who has seen ${toGateId}.` };
      }
    }
  }

  let state = clone(prev);
  const moved = [];
  const skipped = [];
  let waves = 0;
  let waitHours = 0;

  for (let i = 0; i < uniqueIds.length; i++) {
    const id = uniqueIds[i];
    const ship = state.ships[id];
    if (!ship) { skipped.push({ id, reason: 'Ship not found.' }); continue; }
    if (!ship.hasFolder) { skipped.push({ id, reason: 'Ship has no folder engine.' }); continue; }
    let attempt = executeFold(state, id, fromGateId, toGateId, seed + i * 17);
    if (!attempt.ok && attempt.reason.startsWith('Gate is recharging')) {
      const fromGate = state.gates[fromGateId];
      const need = Math.max(0, ship.massTonnes - fromGate.chargeTonnes);
      const rate = fromGate.massLimitTonnes / fromGate.rechargeHours;
      const dt = rate > EPS ? Math.ceil((need / rate) * 100) / 100 : fromGate.rechargeHours;
      state = tickGates(state, dt);
      waitHours += dt;
      waves += 1;
      attempt = executeFold(state, id, fromGateId, toGateId, seed + i * 17);
    } else if (attempt.ok && waves === 0) {
      waves = 1;
    }
    if (attempt.ok) {
      state = attempt.state;
      moved.push(id);
    } else {
      skipped.push({ id, reason: attempt.reason });
    }
  }

  return { ok: moved.length > 0, state, moved, skipped, waves, waitHours };
}

export function useRelic(prev, navigatorId, relicId, opts = {}) {
  const nav = prev.navigators[navigatorId];
  const relic = prev.relics[relicId];
  if (!nav || !nav.alive) return { ok: false, reason: 'Navigator not found.', state: prev };
  if (!relic) return { ok: false, reason: 'Relic not found.', state: prev };
  if (relic.used && prev.settings.relicSingleUse) return { ok: false, reason: 'Relic has already been imprinted.', state: prev };
  if (!prev.gates[relic.gateId]) return { ok: false, reason: 'Relic target gate does not exist.', state: prev };

  const state = clone(prev);
  const sNav = state.navigators[navigatorId];
  const sRelic = state.relics[relicId];
  if (!sNav.seenGates.includes(sRelic.gateId)) sNav.seenGates.push(sRelic.gateId);
  if (state.settings.relicSingleUse || opts.consume) sRelic.used = true;
  state.log.push({ t: state.clockHours, event: 'relic', navigatorId, relicId, gateId: sRelic.gateId });
  return { ok: true, state, gateId: sRelic.gateId };
}

export function recordMixedCrewClue(prev, captainId, gateId, kind = 'rumor') {
  if (!prev.gates[gateId]) return { ok: false, reason: 'Gate not found.', state: prev };
  const state = clone(prev);
  const key = `${captainId}:${gateId}`;
  const entry = state.clues[key] || { count: 0, kinds: [] };
  entry.count += 1;
  if (!entry.kinds.includes(kind)) entry.kinds.push(kind);
  state.clues[key] = entry;
  const discovered = state.settings.mixedCrewDiscoveryMode === 'clues' && entry.count >= state.settings.mixedCrewCluesNeeded;
  return { ok: true, state, count: entry.count, discovered };
}

// Secret gates are revealed by a faction to loyal, growing captains without mixed crews.
// ASI shard twist: a player playing the shard of the ASI perceives gates marked asiBlind.
export function evaluateSecretGates(prev, captain, opts = {}) {
  if (!captain || !captain.id) return { ok: false, reason: 'Captain info required.', state: prev, revealed: [] };
  const policy = prev.settings.factionPolicy[captain.faction];
  if (!policy) return { ok: false, reason: `Unknown faction ${captain.faction}.`, state: prev, revealed: [] };

  const state = clone(prev);
  const outsiderShare = clamp(Number.isFinite(captain.outsiderShare) ? captain.outsiderShare : 0, 0, 1);
  const loyalty = Number.isFinite(captain.loyalty) ? captain.loyalty : 0;
  const growth = Number.isFinite(captain.growth) ? captain.growth : 0;
  const mixedDenied = outsiderShare > policy.maxOutsiderShare + EPS;
  const already = state.revealedByFaction[captain.id] || [];
  const revealed = [];
  const shardRevealed = [];

  // ASI shard twist works independently of faction secrecy.
  if (captain.isAsiShard && state.settings.asiShardRevealsBlindGates) {
    for (const g of Object.values(state.gates)) {
      if (g.asiBlind && !already.includes(g.id)) {
        already.push(g.id);
        shardRevealed.push(g.id);
      }
    }
  }

  let factionDeniedReason = null;
  if (policy.tier === 'apart') {
    const odds = Number.isFinite(captain.goodUseOdds) ? captain.goodUseOdds : 0;
    if (odds < policy.minGoodUseOdds) factionDeniedReason = 'ASI odds below threshold; gate withheld.';
  } else {
    if (mixedDenied) factionDeniedReason = `Mixed crew exceeds ${captain.faction} tolerance; secret gates withheld.`;
    else if (loyalty < policy.loyaltyNeeded) factionDeniedReason = 'Captain loyalty below secret-gate threshold.';
    else if (growth < policy.growthNeeded) factionDeniedReason = 'Captain growth below secret-gate threshold.';
  }

  if (!factionDeniedReason) {
    for (const g of Object.values(state.gates)) {
      if (!g.secret || g.owner !== captain.faction || g.asiBlind || already.includes(g.id)) continue;
      already.push(g.id);
      revealed.push(g.id);
    }
  }

  // Also check if mixed crew worked out any secret gates via accumulated clues.
  const clueRevealed = [];
  if (mixedDenied && state.settings.mixedCrewDiscoveryMode === 'clues') {
    for (const g of Object.values(state.gates)) {
      if (!g.secret || already.includes(g.id)) continue;
      const clue = state.clues[`${captain.id}:${g.id}`];
      if (clue && clue.count >= state.settings.mixedCrewCluesNeeded) {
        already.push(g.id);
        clueRevealed.push(g.id);
      }
    }
  }

  state.revealedByFaction[captain.id] = uniq(already);
  if (opts.navigatorId && state.navigators[opts.navigatorId]) {
    const nav = state.navigators[opts.navigatorId];
    for (const gid of [...revealed, ...shardRevealed, ...clueRevealed]) {
      if (!nav.seenGates.includes(gid)) nav.seenGates.push(gid);
    }
  }

  return {
    ok: true,
    state,
    revealed,
    shardRevealed,
    clueRevealed,
    mixedDenied,
    trustPenalty: mixedDenied ? policy.outsiderPenalty : 0,
    factionDeniedReason,
  };
}

export function canRecruitAt(state, faction, stationFaction) {
  const policy = state.settings.factionPolicy[faction];
  if (!policy) return { ok: true, mode: 'standard' };
  if (policy.noRecruit) {
    return { ok: false, mode: 'award-only', reason: 'Perdition\'s Reach does not recruit; the Mouth of Heaven awards obeying ships.' };
  }
  if (policy.recruitOwnOnly && stationFaction !== faction) {
    return { ok: false, mode: 'own-only', reason: 'Golden Federation recruits only from its own stations and colonies.' };
  }
  return { ok: true, mode: policy.recruitOwnOnly ? 'own-only' : 'standard' };
}

export function discoverTether(prev, actor = 'player') {
  if (actor !== 'player') {
    return { ok: false, reason: 'Factions do not have or discover the folder tether; only the player discovers it.', state: prev };
  }
  const state = clone(prev);
  state.tetherDiscoveredBy = 'player';
  state.settings.tether.discoveredByPlayer = true;
  state.log.push({ t: state.clockHours, event: 'tether-discovered', actor: 'player' });
  return { ok: true, state };
}

export function growMothership(prev, shipId, newMassTonnes) {
  const ship = prev.ships[shipId];
  if (!ship) return { ok: false, reason: 'Ship not found.', state: prev };
  if (ship.role !== 'mothership') return { ok: false, reason: 'Only motherships grow beyond gate mass limits.', state: prev };
  if (!Number.isFinite(newMassTonnes) || newMassTonnes < ship.massTonnes) {
    return { ok: false, reason: 'Mothership mass can only grow.', state: prev };
  }
  const state = clone(prev);
  const s = state.ships[shipId];
  s.massTonnes = newMassTonnes;
  if (newMassTonnes > state.settings.mothershipMaxGateMassTonnes) s.lockedOutgrown = true;
  return { ok: true, state, lockedOutgrown: s.lockedOutgrown };
}

export function tickGates(prev, dtHours) {
  const dt = Number.isFinite(dtHours) && dtHours > 0 ? dtHours : 0;
  const state = clone(prev);
  if (dt <= 0) return state;
  state.clockHours += dt;
  for (const g of Object.values(state.gates)) {
    if (g.chargeTonnes < g.massLimitTonnes) {
      const rate = g.massLimitTonnes / g.rechargeHours;
      g.chargeTonnes = Math.min(g.massLimitTonnes, Math.round((g.chargeTonnes + rate * dt) * 1000) / 1000);
    }
  }
  return state;
}
