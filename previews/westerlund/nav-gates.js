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
  allowLegacyEdgeArrival: false, // metadata only (not enforced by standalone module; open 2026-12-26 7:37 PM)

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
  neveniteValueTier: 'below-xft-demi', // metadata only (economic pricing lives outside this module)

  // Decided (2026-12-27 8:47 AM): apprentices learn a gate by riding along.
  apprenticeTripsToQualify: 1,
  apprenticeGatesToGraduate: null, // null = explicit graduation via graduateApprentice(); integer = auto-graduate after N gates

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
  startingKnownGatesMode: 'home-only', // metadata only (open proposal 2026-12-27 9:25 AM)
  fleetRequiresAllNavigators: false, // open proposal (2026-12-27 9:25 AM)
  maxLogEntries: 200, // cap log length so state cloning stays bounded

  // Open (2026-12-27 8:52 AM): how a mixed crew works out hidden gates.
  mixedCrewDiscoveryMode: 'clues',
  mixedCrewCluesNeeded: 3,

  // Decided (2026-12-27 9:04 AM): faction openness tiers, Federation recruit rule, Reach no-recruit rule, ASI odds gate.
  // hiddenGateShare / prefersConversion / awardsShipsByLeader are metadata settings for world generation / UI wiring.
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
const posNum = (v, fallback) => (Number.isFinite(v) && v > 0 ? v : fallback);

function pushLog(state, entry) {
  state.log.push(entry);
  const cap = Math.max(10, state.settings.maxLogEntries || DEFAULT_SETTINGS.maxLogEntries);
  if (state.log.length > cap) state.log.splice(0, state.log.length - cap);
}

function mergeSettings(overrides = {}) {
  const base = clone(DEFAULT_SETTINGS);
  if (!overrides || typeof overrides !== 'object') return base;
  const out = { ...base, ...overrides };
  out.gateRechargeHours = posNum(overrides.gateRechargeHours, base.gateRechargeHours);
  out.gateMassLimitTonnes = posNum(overrides.gateMassLimitTonnes, base.gateMassLimitTonnes);
  out.mothershipMaxGateMassTonnes = posNum(overrides.mothershipMaxGateMassTonnes, base.mothershipMaxGateMassTonnes);
  out.hexSizeKm = posNum(overrides.hexSizeKm, base.hexSizeKm);
  out.maxNavigatorLevel = Math.max(1, Math.floor(posNum(overrides.maxNavigatorLevel, base.maxNavigatorLevel)));
  out.maxLogEntries = Math.max(10, Math.floor(posNum(overrides.maxLogEntries, base.maxLogEntries)));
  out.apprenticeTripsToQualify = Math.max(1, Math.floor(posNum(overrides.apprenticeTripsToQualify, base.apprenticeTripsToQualify)));
  out.apprenticeGatesToGraduate = Number.isFinite(overrides.apprenticeGatesToGraduate) && overrides.apprenticeGatesToGraduate >= 1
    ? Math.floor(overrides.apprenticeGatesToGraduate)
    : null;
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

function shallowCloneState(prev, sections = {}) {
  return {
    settings: sections.settings ? clone(prev.settings) : prev.settings,
    gates: sections.gates ? clone(prev.gates) : prev.gates,
    navigators: sections.navigators ? clone(prev.navigators) : prev.navigators,
    ships: sections.ships ? clone(prev.ships) : prev.ships,
    relics: sections.relics ? clone(prev.relics) : prev.relics,
    clues: sections.clues ? clone(prev.clues) : prev.clues,
    revealedByFaction: sections.revealedByFaction ? clone(prev.revealedByFaction) : prev.revealedByFaction,
    tetherDiscoveredBy: prev.tetherDiscoveredBy,
    clockHours: prev.clockHours,
    pendingEvents: sections.pendingEvents ? clone(prev.pendingEvents) : prev.pendingEvents,
    log: sections.log ? [...prev.log] : prev.log,
  };
}

export function createGateState(input = {}) {
  const settings = mergeSettings(input.settings);
  const gates = {};
  for (const [id, g] of Object.entries(input.gates || {})) {
    const cap = posNum(g.massLimitTonnes, settings.gateMassLimitTonnes);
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
      rechargeHours: posNum(g.rechargeHours, settings.gateRechargeHours),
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
    const gateCrossings = Number.isFinite(s.gateCrossings) && s.gateCrossings >= 0 ? Math.floor(s.gateCrossings) : 0;
    ships[id] = {
      id,
      name: s.name || id,
      owner: s.owner || 'player',
      faction: s.faction || 'exu',
      role: s.role || 'regular', // 'regular' | 'mothership' | 'capital'
      massTonnes: posNum(s.massTonnes, 1000),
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
      gateCrossings,
      lockedOutgrown: !!s.lockedOutgrown || (s.role === 'mothership' && ((s.massTonnes || 0) > settings.mothershipMaxGateMassTonnes || gateCrossings >= 1)),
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
    pendingEvents: Array.isArray(input.pendingEvents) ? clone(input.pendingEvents) : [],
    log: Array.isArray(input.log) ? clone(input.log.slice(-settings.maxLogEntries)) : [],
  };
}

export function serializeGateState(state) {
  return JSON.stringify(state);
}

export function restoreGateState(textOrObj) {
  const o = typeof textOrObj === 'string' ? JSON.parse(textOrObj) : textOrObj;
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('nav-gates: invalid saved state.');
  return createGateState(o);
}

export function hexDistance(a, b, settings = DEFAULT_SETTINGS) {
  const ax = a?.[0] || 0, ay = a?.[1] || 0, az = a?.[2] || 0;
  const bx = b?.[0] || 0, by = b?.[1] || 0, bz = b?.[2] || 0;
  const hexes = Math.max(Math.abs(ax - bx), Math.abs(ay - by), Math.abs(az - bz));
  const hexSizeKm = posNum(settings.hexSizeKm, DEFAULT_SETTINGS.hexSizeKm);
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

function checkHardGateLock(ship, settings, label = 'Ship') {
  if (ship.isReachCapital && settings.reachCapitalGateLocked) {
    return { ok: false, code: 'capital_locked', reason: `${label}: the capital of Perdition's Reach is confined to its star system and cannot use a gate.` };
  }
  if (ship.lockedOutgrown || (ship.role === 'mothership' && ship.massTonnes > settings.mothershipMaxGateMassTonnes)) {
    return { ok: false, code: 'outgrown', reason: `${label} has grown past the gate mass limit and can never leave its system.` };
  }
  if (ship.role === 'mothership' && (ship.gateCrossings || 0) >= 1) {
    return { ok: false, code: 'mothership_crossed', reason: `${label} is a mothership and has already made its one gate crossing.` };
  }
  return { ok: true };
}

export function canFold(state, shipId, fromGateId, toGateId, opts = {}) {
  const ship = state.ships[shipId];
  const fromGate = state.gates[fromGateId];
  const toGate = state.gates[toGateId];
  if (!ship) return { ok: false, code: 'no_ship', reason: 'Ship not found.' };
  if (!fromGate) return { ok: false, code: 'no_origin', reason: 'Origin gate not found.' };
  if (!toGate) return { ok: false, code: 'no_dest', reason: 'Destination gate not found.' };
  if (fromGateId === toGateId) return { ok: false, code: 'same_gate', reason: 'Ship is already at the destination gate.' };
  if (ship.gateId !== fromGateId) return { ok: false, code: 'not_at_gate', reason: 'Ship is not at the origin gate.' };

  const lock = checkHardGateLock(ship, state.settings, 'Ship');
  if (!lock.ok) return lock;
  if (!ship.hasFolder) return { ok: false, code: 'no_folder', reason: 'Ship does not have a folder engine.' };
  if (ship.folderDamaged) return { ok: false, code: 'folder_damaged', reason: 'Folder engine is damaged.' };

  // Validate tether pulls strictly inside canFold so exported functions cannot bypass player/lock/location rules.
  const pullIdsRaw = Array.isArray(opts.pullShipIds) ? opts.pullShipIds : [];
  const pulledShips = [];
  if (pullIdsRaw.length) {
    const actor = opts.actor ?? 'unknown';
    const factionAllowed = state.settings.tether.factionsHaveIt;
    if (!factionAllowed && (actor !== 'player' || state.tetherDiscoveredBy !== 'player' || ship.owner !== 'player')) {
      return { ok: false, code: 'tether_forbidden', reason: 'Folder tether is only usable by the player after discovering it.' };
    }
    const seenPull = new Set();
    for (const pid of pullIdsRaw) {
      if (pid === shipId) return { ok: false, code: 'tether_invalid', reason: 'Tether anchor cannot pull itself.' };
      if (seenPull.has(pid)) return { ok: false, code: 'tether_invalid', reason: `Duplicate pulled ship id: ${pid}.` };
      seenPull.add(pid);
      const ps = state.ships[pid];
      if (!ps) return { ok: false, code: 'tether_invalid', reason: `Pulled ship ${pid} not found.` };
      if (ps.gateId !== fromGateId) return { ok: false, code: 'not_at_gate', reason: `Pulled ship ${pid} is not at the origin gate.` };
      const pLock = checkHardGateLock(ps, state.settings, `Pulled ship ${pid}`);
      if (!pLock.ok) return pLock;
      if (ps.owner === 'enemy' && !state.settings.tether.canDragEnemy) {
        return { ok: false, code: 'tether_forbidden', reason: 'Settings forbid dragging enemy ships with the tether.' };
      }
      if (ps.neveniteKg <= EPS && !state.settings.tether.canRescueDryShip) {
        return { ok: false, code: 'tether_forbidden', reason: 'Settings forbid rescuing ships with no nevenite.' };
      }
      pulledShips.push(ps);
    }
  }

  // Check permanent mass limit, navigator sight, and nevenite BEFORE transient gate recharge.
  const totalMass = ship.massTonnes + pulledShips.reduce((a, s) => a + s.massTonnes, 0);
  if (totalMass > fromGate.massLimitTonnes + EPS) {
    return { ok: false, code: 'mass_limit', reason: `Total mass (${totalMass} t) exceeds gate limit (${fromGate.massLimitTonnes} t).` };
  }

  const navs = effectiveNavigators(state, shipId);
  const qualified = navs.filter((n) => !n.isApprentice);
  const pool = qualified.length ? qualified : navs;
  const seenBy = pool.filter((n) => n.seenGates.includes(toGateId));
  const glimpsedBy = pool.filter((n) => !n.seenGates.includes(toGateId) && n.glimpsedGates.includes(toGateId));

  let mode = 'seen';
  let leadNav = null;
  if (seenBy.length) {
    leadNav = [...seenBy].sort((a, b) => b.level - a.level || (a.id < b.id ? -1 : 1))[0];
  } else if (glimpsedBy.length) {
    const elite = glimpsedBy.filter((n) => canAttemptGlimpse(n, state.settings)).sort((a, b) => b.level - a.level || (a.id < b.id ? -1 : 1));
    if (!elite.length) {
      return { ok: false, code: 'nav_level', reason: 'Navigator only glimpsed this gate and is not close enough to max level to attempt it.' };
    }
    mode = 'glimpsed';
    leadNav = elite[0];
  } else {
    return { ok: false, code: 'no_sight', reason: 'No navigator aboard has seen or glimpsed the destination gate.' };
  }

  const costKg = neveniteCost(ship, fromGate, toGate, state.settings, pulledShips);
  if (ship.neveniteKg < costKg - EPS) {
    return { ok: false, code: 'no_nevenite', reason: `Not enough nevenite (${ship.neveniteKg.toFixed(2)} < ${costKg.toFixed(2)} kg).` };
  }

  if (fromGate.chargeTonnes < totalMass - EPS) {
    return { ok: false, code: 'recharging', reason: `Gate is recharging (${fromGate.chargeTonnes.toFixed(0)}/${totalMass.toFixed(0)} t ready).` };
  }

  return { ok: true, mode, leadNavId: leadNav.id, costKg, totalMass, pulledIds: pulledShips.map((s) => s.id) };
}

export function executeFold(prev, shipId, fromGateId, toGateId, seed = 1, opts = {}) {
  const check = canFold(prev, shipId, fromGateId, toGateId, opts);
  if (!check.ok) return { ok: false, code: check.code, reason: check.reason, state: prev };

  const state = shallowCloneState(prev, { gates: true, navigators: true, ships: true, pendingEvents: true, log: true });
  const ship = state.ships[shipId];
  const fromGate = state.gates[fromGateId];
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
      else if (disaster === 'hull_breach') {
        ship.hullIntegrity = Math.min(ship.hullIntegrity, Math.max(0.1, Math.round((ship.hullIntegrity - 0.45) * 1000) / 1000));
      } else if (disaster === 'misjump_lost') {
        const lostCandidates = Object.keys(state.gates).filter((id) => id !== fromGateId && id !== toGateId && state.gates[id].lost).sort();
        if (lostCandidates.length) arrivalGateId = lostCandidates[Math.floor(hashRoll(seed, 31) * lostCandidates.length)];
        else arrivalDistanceKm *= 20;
      } else if (disaster === 'xeno_encounter') {
        state.pendingEvents.push({ kind: 'xeno_encounter', shipId, gateId: arrivalGateId, t: state.clockHours });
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
  ship.gateCrossings = (ship.gateCrossings || 0) + 1;
  if (ship.role === 'mothership' && ship.gateCrossings >= 1) ship.lockedOutgrown = true;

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
      ps.gateCrossings = (ps.gateCrossings || 0) + 1;
      if (ps.role === 'mothership' && ps.gateCrossings >= 1) ps.lockedOutgrown = true;
      if (mishap) {
        ps.hullIntegrity = Math.min(ps.hullIntegrity, Math.max(0.1, Math.round((ps.hullIntegrity - 0.2) * 1000) / 1000));
      }
      pulledResults.push({ id: ps.id, mishap });
    }
  }

  // Apprentices riding along learn destination gates without ending apprenticeship after the first gate.
  const learned = [];
  if (!disaster) {
    for (const nid of ship.navigatorIds) {
      const nav = state.navigators[nid];
      if (!nav || !nav.alive || !nav.isApprentice || nav.seenGates.includes(toGateId)) continue;
      const nextTrips = (nav.rideAlongProgress[toGateId] || 0) + 1;
      nav.rideAlongProgress[toGateId] = nextTrips;
      if (nextTrips >= state.settings.apprenticeTripsToQualify) {
        nav.seenGates.push(toGateId);
        learned.push(nav.id);
        if (state.settings.apprenticeGatesToGraduate != null && nav.seenGates.length >= state.settings.apprenticeGatesToGraduate) {
          nav.isApprentice = false;
        }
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
  pushLog(state, entry);

  return { ok: true, state, ...entry };
}

export function graduateApprentice(prev, navigatorId) {
  const nav = prev.navigators[navigatorId];
  if (!nav || !nav.alive) return { ok: false, reason: 'Navigator not found.', state: prev };
  const state = shallowCloneState(prev, { navigators: true });
  state.navigators[navigatorId].isApprentice = false;
  return { ok: true, state };
}

// Fleet ships carry their own folders and follow on their own (no single carrier ship rule).
// If total mass exceeds gate limit, automatically splits into waves across gate recharge cycles.
export function foldFleet(prev, shipIds, fromGateId, toGateId, seed = 1, opts = {}) {
  const uniqueIds = uniq(Array.isArray(shipIds) ? shipIds : []);
  if (!uniqueIds.length) return { ok: false, reason: 'Fleet ship list is empty.', state: prev };

  if (opts.useTether) {
    const anchorId = uniqueIds[0];
    const pulled = uniqueIds.slice(1);
    const res = executeFold(prev, anchorId, fromGateId, toGateId, seed, { pullShipIds: pulled, actor: opts.actor });
    return res.ok ? { ...res, waves: 1, moved: [anchorId, ...pulled], waitHours: 0 } : res;
  }

  if (prev.settings.fleetRequiresAllNavigators) {
    for (const id of uniqueIds) {
      const navs = effectiveNavigators(prev, id);
      if (!navs.some((n) => n.seenGates.includes(toGateId))) {
        return { ok: false, reason: `Fleet blocked: ship ${id} has no navigator who has seen ${toGateId}.`, state: prev };
      }
    }
  }

  let state = shallowCloneState(prev, { gates: true, navigators: true, ships: true, pendingEvents: true, log: true });
  const moved = [];
  const skipped = [];
  let waves = 0;
  let waitHours = 0;

  for (let i = 0; i < uniqueIds.length; i++) {
    const id = uniqueIds[i];
    const ship = state.ships[id];
    if (!ship) { skipped.push({ id, reason: 'Ship not found.' }); continue; }
    let attempt = executeFold(state, id, fromGateId, toGateId, seed + i * 17);
    if (!attempt.ok && attempt.code === 'recharging') {
      const fromGate = state.gates[fromGateId];
      const need = Math.max(0, ship.massTonnes - fromGate.chargeTonnes);
      const rate = fromGate.massLimitTonnes / fromGate.rechargeHours;
      const dt = Math.ceil((need / rate) * 100) / 100;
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

  if (!moved.length) return { ok: false, state: prev, moved, skipped, waves: 0, waitHours: 0 };
  return { ok: true, state, moved, skipped, waves, waitHours };
}

export function useRelic(prev, navigatorId, relicId, opts = {}) {
  const nav = prev.navigators[navigatorId];
  const relic = prev.relics[relicId];
  if (!nav || !nav.alive) return { ok: false, reason: 'Navigator not found.', state: prev };
  if (!relic) return { ok: false, reason: 'Relic not found.', state: prev };
  if (relic.used && prev.settings.relicSingleUse) return { ok: false, reason: 'Relic has already been imprinted.', state: prev };
  if (!prev.gates[relic.gateId]) return { ok: false, reason: 'Relic target gate does not exist.', state: prev };

  const state = shallowCloneState(prev, { navigators: true, relics: true, log: true });
  const sNav = state.navigators[navigatorId];
  const sRelic = state.relics[relicId];
  if (!sNav.seenGates.includes(sRelic.gateId)) sNav.seenGates.push(sRelic.gateId);
  if (state.settings.relicSingleUse || opts.consume) sRelic.used = true;
  pushLog(state, { t: state.clockHours, event: 'relic', navigatorId, relicId, gateId: sRelic.gateId });
  return { ok: true, state, gateId: sRelic.gateId };
}

export function recordMixedCrewClue(prev, captainId, gateId, kind = 'rumor', opts = {}) {
  if (!prev.gates[gateId]) return { ok: false, reason: 'Gate not found.', state: prev };
  const state = shallowCloneState(prev, { clues: true });
  const key = `${captainId}:${gateId}`;
  const entry = state.clues[key] || { count: 0, kinds: [] };
  entry.count += 1;
  if (!entry.kinds.includes(kind)) entry.kinds.push(kind);
  state.clues[key] = entry;
  const thresholdMet = state.settings.mixedCrewDiscoveryMode === 'clues' && entry.count >= state.settings.mixedCrewCluesNeeded;
  let eligible = false;
  if (opts.captain) {
    const policy = state.settings.factionPolicy[opts.captain.faction];
    const outsiderShare = clamp(Number.isFinite(opts.captain.outsiderShare) ? opts.captain.outsiderShare : 0, 0, 1);
    const mixedDenied = policy ? outsiderShare > policy.maxOutsiderShare + EPS : false;
    const asiBlocked = opts.captain.faction === 'asi' && !opts.captain.isAsiShard && state.gates[gateId].asiBlind;
    eligible = mixedDenied && !asiBlocked;
  }
  const discovered = opts.captain ? (thresholdMet && eligible) : thresholdMet;
  return { ok: true, state, count: entry.count, thresholdMet, discovered };
}

// Secret gates are revealed by a faction to loyal, growing captains without mixed crews.
// ASI shard twist: a player playing the ASI shard (faction === 'asi') perceives gates marked asiBlind.
export function evaluateSecretGates(prev, captain, opts = {}) {
  if (!captain || !captain.id) return { ok: false, reason: 'Captain info required.', state: prev, revealed: [] };
  const policy = prev.settings.factionPolicy[captain.faction];
  if (!policy) return { ok: false, reason: `Unknown faction ${captain.faction}.`, state: prev, revealed: [] };

  const state = shallowCloneState(prev, { revealedByFaction: true, navigators: true });
  const outsiderShare = clamp(Number.isFinite(captain.outsiderShare) ? captain.outsiderShare : 0, 0, 1);
  const loyalty = Number.isFinite(captain.loyalty) ? captain.loyalty : 0;
  const growth = Number.isFinite(captain.growth) ? captain.growth : 0;
  const mixedDenied = outsiderShare > policy.maxOutsiderShare + EPS;
  const already = state.revealedByFaction[captain.id] || [];
  const revealed = [];
  const shardRevealed = [];

  const isValidShard = captain.faction === 'asi' && !!captain.isAsiShard && state.settings.asiShardRevealsBlindGates;
  if (isValidShard) {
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

  const clueRevealed = [];
  if (mixedDenied && state.settings.mixedCrewDiscoveryMode === 'clues') {
    for (const g of Object.values(state.gates)) {
      if (!g.secret || already.includes(g.id)) continue;
      if (captain.faction === 'asi' && !isValidShard && g.asiBlind) continue;
      const clue = state.clues[`${captain.id}:${g.id}`];
      if (clue && clue.count >= state.settings.mixedCrewCluesNeeded) {
        already.push(g.id);
        clueRevealed.push(g.id);
      }
    }
  }

  const fullRevealed = uniq(already);
  state.revealedByFaction[captain.id] = fullRevealed;
  // Sync ALL gates revealed to this captain (not just newly added ones) onto the supplied navigator.
  if (opts.navigatorId && state.navigators[opts.navigatorId]) {
    const nav = state.navigators[opts.navigatorId];
    for (const gid of fullRevealed) {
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

export function discoverTether(prev, actor = 'player', opts = {}) {
  if (actor !== 'player' && !prev.settings.tether.factionsHaveIt) {
    return { ok: false, reason: 'Factions do not have or discover the folder tether; only the player discovers it.', state: prev };
  }
  if (prev.settings.tether.requiresXenoRecord && !opts.hasXenoRecord) {
    const anyShipHasRecord = Object.values(prev.ships).some((s) => s.owner === actor && s.hasXenoRecord);
    if (!anyShipHasRecord) {
      return { ok: false, reason: 'Folder tether discovery requires a Xeno record.', state: prev };
    }
  }
  const state = shallowCloneState(prev, { settings: true, log: true });
  state.tetherDiscoveredBy = actor;
  if (actor === 'player') state.settings.tether.discoveredByPlayer = true;
  pushLog(state, { t: state.clockHours, event: 'tether-discovered', actor });
  return { ok: true, state };
}

export function growMothership(prev, shipId, newMassTonnes) {
  const ship = prev.ships[shipId];
  if (!ship) return { ok: false, reason: 'Ship not found.', state: prev };
  if (ship.role !== 'mothership') return { ok: false, reason: 'Only motherships grow beyond gate mass limits.', state: prev };
  if (!Number.isFinite(newMassTonnes) || newMassTonnes < ship.massTonnes) {
    return { ok: false, reason: 'Mothership mass can only grow.', state: prev };
  }
  const state = shallowCloneState(prev, { ships: true });
  const s = state.ships[shipId];
  s.massTonnes = newMassTonnes;
  if (newMassTonnes > state.settings.mothershipMaxGateMassTonnes) s.lockedOutgrown = true;
  return { ok: true, state, lockedOutgrown: s.lockedOutgrown };
}

export function tickGates(prev, dtHours) {
  const dt = Number.isFinite(dtHours) && dtHours > 0 ? dtHours : 0;
  if (dt <= 0) return prev;
  const state = shallowCloneState(prev, { gates: true });
  state.clockHours += dt;
  for (const g of Object.values(state.gates)) {
    if (g.chargeTonnes < g.massLimitTonnes) {
      const rate = g.massLimitTonnes / g.rechargeHours;
      g.chargeTonnes = Math.min(g.massLimitTonnes, Math.round((g.chargeTonnes + rate * dt) * 1000) / 1000);
    }
  }
  return state;
}
