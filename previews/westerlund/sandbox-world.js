// Pure bridge connecting the Union sandbox (start-union / union-mission / pass / duel) to the one world (game-core / game-systems).
// No drawing, no three.js, no Math.random, no Date. Modifies neither side's files: all world writes go strictly through game.x() tools.

import { HULLS } from './intel-data.js';
import { save as saveDesign } from './ship-rules.js';
import { HEAVY } from './eco-supply.js';
import { Duel, sheet } from './duel.js';
import { Pass } from './pass.js';
import { hullOf } from './own-ship.js';
import { sheetOf } from './duel-ships.js';
import { fighter } from './play-world.js';
import { hexAt, apart, content, fieldOf, parse } from './game-hex.js';
import { whereabouts } from './game-map.js';
import { rel, pair } from './game-core.js';

export const BRIDGE = {
  heavyMissileKg: HEAVY, // 230 kg per missile or pulse round from eco-supply.js
  fuelPerTurnKg: 120, // flat per-turn fuel abstraction (independent of thrust or ship size)
  slugKgPerShot: 40, // railgun slug mass per fired shot
  nevenitePerFoldKg: 15, // nevenite consumed per logged fold jump
  defaultFaction: 'exu',
  defaultSystemCapFallback: 'y1',
  wearScale: 0.85, // share of unworn hull HP loss mapped to world wear (capped at 0.90)
  defaultNpcPulse: 2,
  machineFactions: ['cng', 'asi', 'xft'],
  knownFactions: ['gfd', 'exu', 'jsn', 'nmb', 'spc', 'mma', 'cng', 'uic', 'asi', 'pir', 'free'],
  hullMap: {
    watch: 'exu-P-role3',
    ilmenite: 'exu-P-role1',
    jackal: 'exu-P-role1',
    tranquility: 'exu-P-role3',
  },
};

const EPS = 1e-6;
const DESTRUCTIVE_ENDINGS = new Set(['hull', 'bridge', 'fold']);
const r3 = (x) => Math.round(x * 1000) / 1000;
const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

// Cross-engine deterministic integer hash in [0, 1).
function detRoll(seed, idx) {
  let x = (Math.floor(seed) | 0) ^ (Math.imul(idx | 0, 0x9e3779b1) | 0);
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function cleanCargo(cargo) {
  const out = {};
  if (!isObj(cargo)) return out;
  for (const k of Object.keys(cargo).sort()) {
    const v = Number(cargo[k]);
    if (Number.isFinite(v) && v > EPS) out[k] = v;
  }
  return out;
}

function cleanStanding(standing, defaultFaction) {
  const out = {};
  if (typeof standing === 'number' && Number.isFinite(standing)) {
    out[defaultFaction] = clamp(standing, -100, 100);
    return out;
  }
  if (isObj(standing)) {
    for (const k of Object.keys(standing).sort()) {
      const v = Number(standing[k]);
      if (Number.isFinite(v)) out[k] = clamp(v, -100, 100);
    }
  }
  return out;
}

// Normalize a Mission instance, Mission.state, person() result, or bridge snapshot into canonical plain JSON.
export function fromSandbox(input) {
  if (!isObj(input)) throw new Error('sandbox-world: expected sandbox mission or state object.');
  const state = isObj(input.state) ? input.state : input;
  const who = isObj(state.who) ? state.who : isObj(state.captain) ? state.captain : input;
  const shipIn = isObj(who.ship) ? who.ship : isObj(state.ship) ? state.ship : {};
  const faction = typeof state.faction === 'string' && state.faction
    ? state.faction
    : typeof who.faction === 'string' && who.faction
      ? who.faction
      : BRIDGE.defaultFaction;

  const captain = {
    name: typeof who.name === 'string' && who.name ? who.name : typeof shipIn.name === 'string' ? `Captain of ${shipIn.name}` : 'Captain',
    life: who.life ?? null,
    job: who.job ?? null,
    person: Array.isArray(who.person) ? [...who.person] : [],
    skills: isObj(who.skills) ? clone(who.skills) : {},
    good: Array.isArray(who.good) ? [...who.good] : [],
    bad: who.bad ?? null,
    mods: isObj(who.mods) ? clone(who.mods) : {},
  };

  let designLine = null;
  if (shipIn.design) {
    designLine = shipIn.line || saveDesign(shipIn.design);
  } else if (typeof shipIn.line === 'string' && shipIn.line) {
    designLine = shipIn.line;
  }

  const hull = shipIn.hull
    || (shipIn.design ? 'yard:small' : BRIDGE.hullMap[shipIn.id] || 'exu-P-role1');
  const mods = Array.isArray(shipIn.mods)
    ? [...shipIn.mods]
    : hull.startsWith('yard:') && designLine
      ? [designLine]
      : [];

  const ship = {
    id: shipIn.id ?? null,
    name: typeof shipIn.name === 'string' && shipIn.name ? shipIn.name : 'Ship',
    hull,
    ...(shipIn.design ? { design: clone(shipIn.design) } : {}),
    ...(designLine ? { line: designLine } : {}),
    ...(shipIn.model ? { model: [...shipIn.model] } : {}),
    ...(shipIn.look ? { look: [...shipIn.look] } : {}),
    people: Number.isFinite(shipIn.people) ? Math.max(0, Math.round(shipIn.people)) : 12,
    tonnes: Number.isFinite(shipIn.tonnes) && shipIn.tonnes > 0 ? Math.round(shipIn.tonnes) : null,
    wear: Number.isFinite(shipIn.wear) ? clamp(shipIn.wear, 0, 1) : 0,
    mods,
    tags: Array.isArray(shipIn.tags) ? [...shipIn.tags] : [],
  };

  let crew = [];
  if (Array.isArray(state.crew)) {
    crew = state.crew.map((m, i) => ({
      name: typeof m.name === 'string' && m.name ? m.name : `Crew ${i + 1}`,
      job: m.job ?? 'hand',
      ...(m.skills ? { skills: clone(m.skills) } : {}),
      ...(m.likes ? { likes: m.likes } : {}),
      ...(m.glad != null ? { glad: !!m.glad } : {}),
      ...(m.text ? { text: m.text } : {}),
    }));
  } else if (typeof input.crew === 'function') {
    crew = input.crew().map((m) => ({
      name: m.name,
      job: m.job || 'hand',
      ...(m.text ? { text: m.text } : {}),
      ...(m.glad != null ? { glad: !!m.glad } : {}),
    }));
  }

  const creditsRaw = state.money ?? state.credits ?? who.money ?? 0;
  const credits = Number.isFinite(creditsRaw) ? creditsRaw : 0;
  const debtRaw = state.debt ?? who.debt ?? 0;
  const debt = Number.isFinite(debtRaw) ? Math.max(0, Math.round(debtRaw)) : 0;
  const cargo = cleanCargo(state.cargo ?? state.hold ?? shipIn.hold ?? {});
  const standing = cleanStanding(state.standing, faction);

  return { captain, ship, crew, faction, credits, debt, cargo, standing };
}

function pickStartPlace(w, faction) {
  const places = Object.entries(w.places).sort(([a], [b]) => (a < b ? -1 : 1));
  const ownCap = places.find(([, p]) => p.own === faction && p.kind === 'capital');
  if (ownCap) return ownCap[0];
  const ownAny = places.find(([, p]) => p.own === faction);
  if (ownAny) return ownAny[0];
  const freePort = places.find(([, p]) => p.own === 'free');
  return freePort ? freePort[0] : (places[0]?.[0] ?? null);
}

// Push sandbox player data into a Game instance strictly through game.x() tools so game.balance() stays 0.
// Omitted standing keys are left unchanged in the world (partial patch semantics).
// Note: game-core.js x.stand() rounds world standing to 0.01.
export function toWorld(game, sandboxInput, opts = {}) {
  const w = game.w;
  if (w.fight) return { ok: false, reason: 'Cannot sync sandbox state while a fight is open.' };

  const data = fromSandbox(sandboxInput);
  if (data.faction === 'xft') {
    return { ok: false, reason: 'Faction xft cannot be assigned to the player.' };
  }
  if (!Number.isFinite(data.credits) || data.credits < 0 || Math.abs(data.credits - Math.round(data.credits)) > EPS) {
    return { ok: false, reason: `Credits must be a finite non-negative integer (got ${data.credits}).` };
  }

  const faction = data.faction || BRIDGE.defaultFaction;
  const oldShipId = w.me.ship;
  const oldShip = oldShipId ? w.ships[oldShipId] : null;
  const at = opts.at ?? oldShip?.at ?? w.me.at ?? pickStartPlace(w, faction);
  if (!at || !w.places[at]) return { ok: false, reason: 'No valid place in world for player ship.' };

  const x = game.x('core');
  // Standing owner ('leaders') intercepts x.stand() from other ids and turns them into deeds.
  const sx = game.x(game.keeper || 'core');

  const needsNewShip = !oldShip
    || oldShip.state === 'wreck'
    || oldShip.hull !== data.ship.hull
    || oldShip.name !== data.ship.name
    || JSON.stringify(oldShip.mods || []) !== JSON.stringify(data.ship.mods || []);

  // Create and validate the new ship before modifying faction, credits, standing, or crew.
  let shipId = oldShipId;
  if (needsNewShip) {
    const newId = x.ship({
      hull: data.ship.hull,
      own: 'me',
      at,
      crew: data.ship.people,
      mods: data.ship.mods,
      hold: {},
      wear: data.ship.wear,
      state: 'fit',
      tags: data.ship.tags,
      name: data.ship.name,
      ...(data.ship.hull.startsWith('yard:') ? { cls: 0, t: data.ship.tonnes || 1200 } : {}),
    });
    if (!newId) return { ok: false, reason: `Could not create ship ${data.ship.name} (${data.ship.hull}).` };
    if (!x.set('me', { ship: newId })) {
      x.scrap(newId);
      return { ok: false, reason: `Could not assign player ship ${newId}.` };
    }
    if (oldShipId && w.ships[oldShipId]) {
      x.scrap(oldShipId);
    }
    shipId = newId;
  } else {
    x.set(shipId, { crew: data.ship.people, tags: [...data.ship.tags] });
    const wearDiff = data.ship.wear - (oldShip.wear || 0);
    if (wearDiff > EPS) x.harm(shipId, wearDiff);
    else if (wearDiff < -EPS) x.mend(shipId, -wearDiff);
  }

  x.set('me', { faction });

  // Reconcile cargo strictly via x.make / x.use (zero balance drift).
  const curHold = w.ships[shipId].hold;
  const goods = new Set([...Object.keys(curHold), ...Object.keys(data.cargo)]);
  for (const g of [...goods].sort()) {
    const want = data.cargo[g] || 0;
    const have = curHold[g] || 0;
    const diff = want - have;
    if (diff > EPS) x.make(shipId, g, diff, 'sandbox');
    else if (diff < -EPS) x.use(shipId, g, -diff, 'sandbox');
  }

  // Reconcile credits strictly via x.pay.
  const curCredits = w.money.me || 0;
  const crDiff = Math.round(data.credits) - curCredits;
  if (crDiff > 0) x.pay(null, 'me', crDiff, 'sandbox');
  else if (crDiff < 0) x.pay('me', null, -crDiff, 'sandbox');

  // Reconcile standing through standing keeper with exact deltas.
  for (const [f, want] of Object.entries(data.standing)) {
    if (!f || f === 'me') continue;
    const k = pair('me', f);
    const cur = w.standing[k] || 0;
    const delta = want - cur;
    if (Math.abs(delta) > EPS) sx.stand('me', f, delta, 'sandbox');
  }

  // Clear previous sandbox captain/crew entries before writing fresh snapshot.
  for (const [pid, person] of Object.entries({ ...w.people })) {
    if (person.own === 'me' && (person.sandboxRole === 'captain' || person.sandboxRole === 'crew')) {
      x.gone(pid, 'sandbox-sync');
    }
  }

  const captainId = x.person({
    name: data.captain.name,
    kind: 'person',
    job: 'captain',
    at: shipId,
    own: 'me',
    sandboxRole: 'captain',
    sandbox: {
      captain: clone(data.captain),
      ship: clone(data.ship),
      debt: data.debt,
      standingKeys: Object.keys(data.standing).sort(),
    },
  });

  const crewIds = [];
  for (const m of data.crew) {
    const cid = x.person({
      name: m.name,
      kind: 'person',
      job: m.job || 'hand',
      at: shipId,
      own: 'me',
      sandboxRole: 'crew',
      sandbox: clone(m),
    });
    if (cid) crewIds.push(cid);
  }

  game.drain();
  return { ok: true, shipId, captainId, crewIds, faction, balance: game.balance() };
}

// Read-only extraction of player state, nearby ships, and current place/hex from the world.
export function fromWorld(game, opts = {}) {
  const w = game.w;
  const shipId = w.me.ship;
  const S = shipId ? w.ships[shipId] : null;

  const capEntry = Object.values(w.people).find((p) => p.own === 'me' && p.sandboxRole === 'captain');
  const capSnap = capEntry?.sandbox || null;
  const crewEntries = Object.values(w.people).filter((p) => p.own === 'me' && p.sandboxRole === 'crew');

  const captain = capSnap?.captain
    ? clone(capSnap.captain)
    : { name: 'Captain', life: null, job: null, person: [], skills: {}, good: [], bad: null, mods: {} };

  const shipMeta = capSnap?.ship || {};
  const ship = S
    ? {
      id: shipMeta.id ?? shipId,
      worldId: shipId,
      name: S.name || shipMeta.name || S.hull,
      hull: S.hull,
      ...(shipMeta.design ? { design: clone(shipMeta.design) } : {}),
      ...(shipMeta.line ? { line: shipMeta.line } : {}),
      ...(shipMeta.model ? { model: [...shipMeta.model] } : {}),
      ...(shipMeta.look ? { look: [...shipMeta.look] } : {}),
      people: S.crew ?? 0,
      tonnes: S.t ?? shipMeta.tonnes ?? HULLS[S.hull]?.tonnes ?? null,
      wear: S.wear ?? 0,
      mods: [...(S.mods || [])],
      tags: [...(S.tags || [])],
      state: S.state,
    }
    : null;

  const crew = crewEntries.map((p) => clone(p.sandbox || { name: p.name, job: p.job }));
  const cargo = S ? cleanCargo(S.hold) : {};
  const credits = w.money.me || 0;
  const debt = capSnap?.debt ?? 0;

  const standing = {};
  const sKeys = new Set(capSnap?.standingKeys || []);
  for (const k of Object.keys(w.standing)) {
    const [a, b] = k.split('|');
    if (a === 'me') sKeys.add(b);
    else if (b === 'me') sKeys.add(a);
  }
  for (const f of [...sKeys].sort()) {
    standing[f] = w.standing[pair('me', f)] || 0;
  }

  // Nearby ships in the same hex/field/system. If player location is unknown, return [].
  const myAt = S?.at ?? w.me.at ?? null;
  const myHex = shipId ? (hexAt(w, shipId) ?? (myAt ? hexAt(w, myAt) : null)) : (myAt ? hexAt(w, myAt) : null);
  const mySys = myHex ? parse(myHex).y : null;
  const myField = myHex ? fieldOf(myHex) : null;
  const maxDist = opts.maxHexes ?? Infinity;

  const nearbyShips = [];
  if (myHex) {
    for (const [id, q] of Object.entries(w.ships)) {
      if (id === shipId) continue;
      const h = q.at != null ? hexAt(w, id) : whereabouts(w, id);
      if (!h) continue;
      if (mySys && parse(h).y !== mySys) continue;
      const sameField = myField && fieldOf(h) === myField;
      const dist = sameField ? apart(myHex, h) : Infinity;
      if (Number.isFinite(maxDist) && (!sameField || !Number.isFinite(dist) || dist > maxDist)) continue;
      nearbyShips.push({
        id,
        name: q.name || HULLS[q.hull]?.name || q.hull,
        hull: q.hull,
        own: q.own,
        at: q.at,
        hex: h,
        samePlace: myAt != null && q.at === myAt,
        sameField: !!sameField,
        state: q.state,
        wreck: q.state === 'wreck',
        wear: q.wear || 0,
        crew: q.crew || 0,
        relation: rel(w, 'me', q.own),
        distanceHexes: Number.isFinite(dist) ? dist : null,
        inTransit: q.at == null,
        due: q.due ?? null,
      });
    }
    nearbyShips.sort((a, b) => {
      if (a.samePlace !== b.samePlace) return a.samePlace ? -1 : 1;
      if (a.sameField !== b.sameField) return a.sameField ? -1 : 1;
      const da = a.distanceHexes ?? 1e9;
      const db = b.distanceHexes ?? 1e9;
      return da - db || (a.id < b.id ? -1 : 1);
    });
  }

  // Current place / hex contents.
  const placeObj = myAt && w.places[myAt] ? w.places[myAt] : null;
  const place = myHex
    ? {
      id: placeObj ? myAt : null,
      name: placeObj ? placeObj.name : myHex,
      kind: placeObj ? placeObj.kind : 'space',
      own: placeObj ? placeObj.own : null,
      hex: myHex,
      system: mySys,
      body: parse(myHex).b,
      pos: placeObj ? [...placeObj.pos] : null,
      store: placeObj ? clone(placeObj.store) : {},
      rock: placeObj ? clone(placeObj.rock || {}) : {},
      tags: placeObj ? [...(placeObj.tags || [])] : [],
      link: placeObj?.link ?? null,
      content: content(w, myHex),
      relation: placeObj?.own ? rel(w, 'me', placeObj.own) : 'none',
    }
    : null;

  return {
    day: w.day,
    seed: w.seed,
    captain,
    ship,
    crew,
    faction: w.me.faction,
    credits,
    debt,
    cargo,
    standing,
    nearbyShips,
    place,
  };
}

// Allocate integer missiles and pulse rounds strictly from one real hold.missiles stock (missing = 0).
function budgetMunitions(hold, wantMissiles, wantPulse) {
  const totalRounds = Math.max(0, Math.floor((hold?.missiles || 0) / BRIDGE.heavyMissileKg));
  const missiles = Math.min(Math.max(0, Math.floor(wantMissiles || 0)), totalRounds);
  const pulse = Math.min(Math.max(0, Math.floor(wantPulse || 0)), Math.max(0, totalRounds - missiles));
  return { missiles, pulse };
}

// Convert a world fighter() ship + world record into a duel.js/pass.js sheet() spec.
// Never conjures ammo: missing hold.missiles / hold.slugs / hold.nevenite counts as 0.
function toFightSheet(worldShipRecord, fightShip, { isPlayer, isEnemy, leadSkill = 0, capSkills = {}, dock, sandboxShip = null }) {
  const faction = worldShipRecord.own;
  const machine = BRIDGE.machineFactions.includes(faction) || BRIDGE.machineFactions.includes(HULLS[worldShipRecord.hull]?.fleet);
  const parts = Array.isArray(fightShip?.parts) ? fightShip.parts : [];
  const rail = parts.filter((p) => p.arm === 'rail');
  const beam = parts.filter((p) => p.arm === 'beam');
  const light = parts.filter((p) => p.arm === 'laser' || p.kind === 'cutter' || p.kind === 'flak');
  const cells = parts.filter((p) => p.kind === 'missiles');
  const sumShare = (l) => l.reduce((n, p) => n + (p.share || 1), 0);
  const slugStock = Math.max(0, Math.floor((worldShipRecord.hold?.slugs || 0) / BRIDGE.slugKgPerShot));

  let spec;
  if (isPlayer && sandboxShip && (sandboxShip.design || sandboxShip.hull)) {
    const h = hullOf({
      id: sandboxShip.id,
      name: worldShipRecord.name || sandboxShip.name,
      hull: sandboxShip.hull,
      design: sandboxShip.design,
      people: worldShipRecord.crew ?? sandboxShip.people ?? 12,
    });
    spec = sheetOf(h, {
      skill: clamp((capSkills.gunnery || 0) * 0.12 + leadSkill * 0.25, 0, 1),
      cool: 1 + (capSkills.engineering || 0) * 0.04,
      gunnery: 0.9 + (capSkills.gunnery || 0) * 0.1,
    }, dock);
    const ammo = budgetMunitions(worldShipRecord.hold, spec.missiles, spec.pulse);
    spec.missiles = ammo.missiles;
    spec.pulse = ammo.pulse;
    if (ammo.missiles === 0 && ammo.pulse === 0) {
      spec.mods = spec.mods.filter((m) => m.kind !== 'tubes');
    }
    if (slugStock <= 0) {
      spec.mods = spec.mods.filter((m) => m.kind !== 'slug');
    }
  } else {
    const guns = [];
    const main = dock?.main || 'fixed';
    if (rail.length && slugStock > 0) guns.push(['slug', main, 0, Math.min(1.5, 0.75 + 0.25 * sumShare(rail))]);
    if (rail.length > 1 && slugStock > 0) {
      guns.push(['slug', 'side', -90, Math.min(2.8, 1.4 + 0.3 * sumShare(rail))]);
      guns.push(['slug', 'side', 90, Math.min(2.8, 1.4 + 0.3 * sumShare(rail))]);
    }
    if (beam.length) guns.push(['beam', 'narrow', 0, Math.min(1.2, 0.65 + 0.15 * sumShare(beam))]);
    else if (!rail.length) guns.push(['beam', 'wide', 0, 0.6]);
    if (light.length) {
      guns.push(['light', 'wide', 0, rail.length > 1 ? 1 : 0.6]);
    }
    const lenM = fightShip?.len || HULLS[worldShipRecord.hull]?.len || 180;
    const baseHull = Math.max(28, Math.round(40 + lenM * 0.22));
    const hasShield = parts.some((p) => p.kind === 'shield');
    const hasFolder = parts.some((p) => p.kind === 'folder');
    const ammo = cells.length ? budgetMunitions(worldShipRecord.hold, 30, BRIDGE.defaultNpcPulse) : { missiles: 0, pulse: 0 };
    spec = sheet({
      name: worldShipRecord.name || fightShip?.name || worldShipRecord.hull,
      long: Math.max(0.12, lenM / 1000),
      wide: Math.max(0.12, lenM / 3600),
      hard: machine ? 4.2 : 3.2,
      turn: clamp(6 * Math.sqrt(150 / Math.max(60, lenM)), 1.8, 10),
      hull: baseHull,
      guns,
      shield: machine ? 'bubble' : (dock?.shield || 'arc'),
      holds: hasShield ? (machine ? 0.7 : 1) : 0.3,
      missiles: ammo.missiles,
      pulse: ammo.pulse,
      people: Math.max(1, worldShipRecord.crew || fightShip?.crew?.length || 12),
      tough: machine ? 1 : 0,
      shocked: faction === 'xft' ? 0 : (machine ? 1 : 0),
      folder: hasFolder ? 1.5 : 0,
      cool: machine ? 0.95 : 1 + leadSkill * 0.15,
      sink: machine ? 1.5 : 1,
      skill: clamp(0.2 + leadSkill * 0.4, 0, 1),
    });
  }

  // Require real nevenite stock for fold capability on both player and NPC ships.
  if ((worldShipRecord.hold?.nevenite || 0) < BRIDGE.nevenitePerFoldKg) {
    spec.folder = 0;
    spec.mods = spec.mods.filter((m) => m.kind !== 'folder');
  }

  const unwornHull = spec.hull;
  const wear = clamp(worldShipRecord.wear || 0, 0, 0.95);
  if (wear > 0) {
    spec.hull = Math.max(1, spec.hull * (1 - wear * 0.7));
    spec.mods = spec.mods.map((m) => ({
      ...m,
      hp: Math.max(m.max * 0.1, m.hp * (1 - wear * 0.6)),
    }));
  }

  if (isEnemy) {
    const isStar = faction === 'cng' && (HULLS[worldShipRecord.hull]?.cls ?? 0) >= 1;
    const isXft = faction === 'xft';
    spec = {
      ...spec,
      mind3: isXft ? 'cold' : isStar ? 'star' : (spec.missiles >= 8 ? 'rockets' : 'escort'),
      tips: machine,
      might: isXft ? 1.1 : (0.75 + 0.35 * (HULLS[worldShipRecord.hull]?.cls ?? 0)),
      yields: isXft ? 0 : 0.2,
      sheds: machine ? 17 : 15,
      ...(isStar ? { heat: 20 } : {}),
    };
  }

  return { spec, unwornHull };
}

// Build initial placement matching pass/duel coordinate conventions (units: ~10 m).
function startPositions(seed, foeCount, ambush = 'none', mode = 'pass') {
  const d = ambush === 'none' ? 150 : 95;
  if (mode === 'duel') {
    const up = (detRoll(seed, 1) - 0.5) * 90 || 30;
    const z0 = (detRoll(seed, 2) - 0.5) * 0.2;
    const z1 = (detRoll(seed, 3) - 0.5) * 0.2;
    const a = { p: [-d * 0.8, -up / 2, 0], v: [0.6 + detRoll(seed, 4) * 0.25, 0, z0], n: [1, 0, 0] };
    const b = { p: [d * 0.8, up / 2, 0], v: [-0.6 - detRoll(seed, 5) * 0.25, 0, z1], n: [-1, 0, 0] };
    if (ambush === 'me') { a.n = [-1, 0, 0]; a.v = [-0.2, 0, z0]; }
    if (ambush === 'him') { b.n = [1, 0, 0]; b.v = [0.2, 0, z1]; }
    return [a, b];
  }
  const out = [{ p: [0, 0, 0], v: [1.1, 0, -0.1], n: [1, 0, 0] }];
  const side = detRoll(seed, 2) < 0.5 ? -1 : 1;
  for (let i = 0; i < foeCount; i++) {
    const ang = (i ? side * (i % 2 ? 1 : -1) * (38 + 14 * i) : (detRoll(seed, 3) - 0.5) * 14) * Math.PI / 180;
    const R = d * (i ? 0.92 + 0.1 * detRoll(seed, 4 + i) : 1);
    const cx = Math.cos(ang);
    const sz = Math.sin(ang);
    out.push({
      p: [cx * R, (detRoll(seed, 7 + i) - 0.5) * 34, sz * R],
      v: [-1, 0.05, 0.2],
      n: [-cx, 0, -sz],
    });
  }
  if (ambush === 'me') out[0].n = [-1, 0, 0];
  if (ambush === 'him' && out[1]) out[1].n = [out[1].p[0] >= 0 ? 1 : -1, 0, 0];
  return out;
}

// Build a Pass or Duel setup from real ships and crews in the world.
// Default opponent selection strictly requires same place or field and hostile relation ('war').
// Note: Pass constructor does not accept rocks; rocks are populated only for Duel setups.
export function toFightSetup(game, opts = {}) {
  const w = game.w;
  const mode = opts.mode === 'duel' ? 'duel' : 'pass';
  const ambush = opts.ambush || 'none';
  const ownId = w.me.ship;
  if (!ownId || !w.ships[ownId] || w.ships[ownId].state === 'wreck') {
    return { ok: false, reason: 'Player has no fit ship for a fight.' };
  }

  if (!w.fight) {
    let foes = [];
    if (opts.foes != null) {
      if (!Array.isArray(opts.foes) || !opts.foes.length) {
        return { ok: false, reason: 'Explicit opts.foes must be a non-empty array of ship ids.' };
      }
      const seen = new Set();
      for (const id of opts.foes) {
        if (!id || id === ownId || seen.has(id) || !w.ships[id] || w.ships[id].state === 'wreck') {
          return { ok: false, reason: `Invalid explicit foe ship id: ${String(id)}.` };
        }
        seen.add(id);
        foes.push(id);
      }
    } else {
      const myAt = opts.place ?? w.ships[ownId].at ?? w.me.at;
      const myHex = myAt ? hexAt(w, myAt) : hexAt(w, ownId);
      const myField = myHex ? fieldOf(myHex) : null;
      if (!myAt && !myField) {
        return { ok: false, reason: 'Player location is unknown; cannot pick a nearby hostile opponent.' };
      }
      const candidates = [];
      for (const [id, s] of Object.entries(w.ships)) {
        if (id === ownId || s.own === 'me' || s.state === 'wreck' || s.at == null) continue;
        if (rel(w, 'me', s.own) !== 'war') continue;
        const h = hexAt(w, id);
        const samePlace = myAt != null && s.at === myAt;
        const sameField = myField != null && h != null && fieldOf(h) === myField;
        if (!samePlace && !sameField) continue;
        const dist = samePlace ? 0 : (myHex && h ? apart(myHex, h) : 1e9);
        candidates.push({ id, samePlace, dist });
      }
      candidates.sort((a, b) => {
        if (a.samePlace !== b.samePlace) return a.samePlace ? -1 : 1;
        return a.dist - b.dist || (a.id < b.id ? -1 : 1);
      });
      if (candidates.length) foes = [candidates[0].id];
    }
    if (!foes.length) return { ok: false, reason: 'No hostile opponent ship at the same place or field.' };
    const place = opts.place ?? w.ships[ownId].at ?? w.ships[foes[0]].at ?? w.me.at;
    if (!place || !game.x('core').fight({ sides: [[ownId], foes], place, why: opts.why || 'sandbox' })) {
      return { ok: false, reason: 'Could not open fight in the world.' };
    }
    game.drain();
  }

  const worldSetup = game.setup(fighter);
  if (!worldSetup) return { ok: false, reason: 'World has no active fight.' };

  const s0Idx = worldSetup.sides[0].findIndex((q) => q.id === ownId);
  const s1Idx = worldSetup.sides[1].findIndex((q) => q.id === ownId);
  if (s0Idx < 0 && s1Idx < 0) {
    return { ok: false, reason: 'Player ship is not a participant in the open world fight.' };
  }
  const playerWorldSide = s0Idx >= 0 ? 0 : 1;
  const ownSide = worldSetup.sides[playerWorldSide];
  const oppSide = worldSetup.sides[1 - playerWorldSide];

  if (mode === 'pass' && ownSide.length > 1) {
    return { ok: false, reason: 'Pass mode supports only one ship on the player side.' };
  }
  if (mode === 'duel' && (ownSide.length !== 1 || oppSide.length !== 1)) {
    return { ok: false, reason: 'Duel mode supports exactly one ship per side.' };
  }

  const capEntry = Object.values(w.people).find((p) => p.own === 'me' && p.sandboxRole === 'captain');
  const capSkills = capEntry?.sandbox?.captain?.skills || {};
  const sandboxShip = capEntry?.sandbox?.ship || null;

  const playerEntry = ownSide.find((q) => q.id === ownId);
  const orderedEntries = [
    { q: playerEntry, side: playerWorldSide, isPlayer: true, isEnemy: false },
    ...oppSide.map((q) => ({ q, side: 1 - playerWorldSide, isPlayer: false, isEnemy: true })),
  ];

  const ships = [];
  const shipIds = [];
  const baseline = [];
  const cast = [];

  for (const { q, side, isPlayer, isEnemy } of orderedEntries) {
    const rec = w.ships[q.id];
    const leadSkill = game.ask('crew', 'lead', { ship: q.id }) || 0;
    const { spec, unwornHull } = toFightSheet(rec, q.ship, {
      isPlayer,
      isEnemy,
      leadSkill,
      capSkills: isPlayer ? capSkills : {},
      dock: opts.dock,
      sandboxShip: isPlayer ? sandboxShip : null,
    });
    ships.push(spec);
    shipIds.push(q.id);
    baseline.push({
      id: q.id,
      side,
      specHull: spec.hull,
      unwornHull,
      hull0: spec.hull,
      people0: spec.people,
      crew0: rec.crew || 0,
      missiles0: spec.missiles || 0,
      pulse0: spec.pulse || 0,
      wear0: rec.wear || 0,
      worldParts: (q.ship?.parts || []).map((p, idx) => ({ idx, kind: p.kind, arm: p.arm || null })),
    });
    cast.push({
      id: q.id,
      f: rec.own,
      hull: rec.hull,
      name: spec.name,
    });
  }

  const seed = opts.seed ?? worldSetup.seed;
  const at = startPositions(seed, ships.length - 1, ambush, mode);
  const rocks = mode === 'duel' && Array.isArray(worldSetup.field?.rocks)
    ? worldSetup.field.rocks.slice(0, 3).map((rk) => ({
      p: [rk.x || rk.p?.[0] || 0, rk.y || rk.p?.[1] || 0, rk.z || rk.p?.[2] || 0],
      r: Math.max(4, Math.min(20, rk.r || 10)),
      seed: rk.seed || seed,
    }))
    : [];

  return {
    ok: true,
    mode,
    seed,
    playerWorldSide,
    worldSetup,
    ships,
    shipIds,
    baseline,
    cast,
    at,
    rocks,
    createFight: () => (mode === 'duel'
      ? new Duel(ships, { seed, at, rocks })
      : new Pass(ships, { seed, at })),
  };
}

// Feed finished Pass or Duel results back into the world through game.x().use(), game.x().gone(), and game.end().
// Validates battle.over and participant matching before mutating any world state.
export function fromFightResult(game, battle, setup) {
  const w = game.w;
  if (!w.fight) return { ok: false, reason: 'World has no open fight to settle.' };
  if (!battle?.over || typeof battle.over !== 'object') {
    return { ok: false, reason: 'Battle is not finished (battle.over is missing).' };
  }
  if (!setup || !Array.isArray(setup.shipIds) || !setup.shipIds.length) {
    return { ok: false, reason: 'Invalid fight setup.' };
  }

  const worldParticipantIds = new Set(w.fight.sides.flat());
  if (worldParticipantIds.size !== setup.shipIds.length || setup.shipIds.some((id) => !worldParticipantIds.has(id))) {
    return { ok: false, reason: 'Fight setup shipIds do not match the open world fight.' };
  }

  const x = game.x('core');
  const over = battle.over;
  const how = over.how || 'apart';
  const playerWorldSide = setup.playerWorldSide ?? 0;
  const battleWon = over.won === 0 || over.won === 1 ? over.won : null;
  const won = battleWon == null ? null : (playerWorldSide === 0 ? battleWon : 1 - battleWon);

  const lost = [];
  const fled = [];
  const taken = [];
  const hurt = {};
  const dead = {};
  const ships = {};
  const left = [];
  const used = { fuel: 0, missiles: 0, slugs: 0, nevenite: 0 };
  const overdrawn = { missiles: 0, slugs: 0, nevenite: 0 };

  for (let slot = 0; slot < setup.shipIds.length; slot++) {
    const id = setup.shipIds[slot];
    const base = setup.baseline[slot];
    const s = battle.s[slot];
    const rec = w.ships[id];
    if (!s || !rec) continue;

    // Destruction always takes priority over escape or tactical folds.
    const destroyed = s.hull <= 0
      || DESTRUCTIVE_ENDINGS.has(s.end)
      || (won != null && base.side !== won && DESTRUCTIVE_ENDINGS.has(how));
    const didFlee = !destroyed && how === 'away' && over.k === slot;

    if (destroyed) {
      lost.push(id);
      left.push({
        kind: 'wreck',
        id,
        hull: rec.hull,
        pos: (s.p || [0, 0, 0]).map((v) => Math.round(v)),
        yaw: r3(Math.atan2(s.n?.[2] || 0, s.n?.[0] || 1)),
        len: Math.round((s.spec?.long || 0.2) * 1000),
      });
    } else if (didFlee) {
      fled.push(id);
    } else if (won != null && base.side !== won && how === 'capture') {
      taken.push(id);
    }

    if (!destroyed) {
      const hullLost = Math.max(0, base.hull0 - Math.max(0, s.hull));
      const denom = Math.max(1, base.unwornHull ?? base.specHull);
      const wearDelta = r3(clamp((hullLost / denom) * BRIDGE.wearScale, 0, 0.9));
      if (wearDelta > 0.001) hurt[id] = wearDelta;
    }

    const casualties = Math.min(rec.crew || 0, Math.max(0, Math.round(base.people0 - Math.max(0, s.people))));
    if (casualties > 0) dead[id] = casualties;

    // Apply crew casualties to named sandboxRole:'crew' people deterministically.
    if (id === w.me.ship && (casualties > 0 || destroyed)) {
      const crewEntries = Object.entries(w.people)
        .filter(([, p]) => p.own === 'me' && p.sandboxRole === 'crew' && p.at === id)
        .sort(([a], [b]) => (a < b ? -1 : 1));
      if (crewEntries.length) {
        const dropN = destroyed || casualties >= (rec.crew || 0)
          ? crewEntries.length
          : Math.min(crewEntries.length, Math.round((crewEntries.length * casualties) / Math.max(1, base.crew0)));
        const ranked = crewEntries
          .map(([pid]) => {
            let h = 7;
            for (let i = 0; i < pid.length; i++) h = (Math.imul(h, 31) + pid.charCodeAt(i)) | 0;
            return { pid, r: detRoll(setup.seed + (battle.turns || 0) * 31, h) };
          })
          .sort((a, b) => a.r - b.r || (a.pid < b.pid ? -1 : 1));
        for (let i = 0; i < dropN; i++) x.gone(ranked[i].pid, 'fight');
      }
    }

    // Damaged parts report mapped strictly onto valid fighter(S).parts indices for join-fight.js.
    const modToPartKind = (m) => {
      if (m.kind === 'engines') return (p) => p.kind === 'drive';
      if (m.kind === 'tubes') return (p) => p.kind === 'missiles';
      if (m.kind === 'slug') return (p) => p.arm === 'rail';
      if (m.kind === 'beam') return (p) => p.arm === 'beam' || p.arm === 'laser';
      if (m.kind === 'light') return (p) => p.arm === 'laser' || p.kind === 'cutter' || p.kind === 'flak';
      return (p) => p.kind === m.kind;
    };
    const usedPartIdx = new Set();
    const damagedParts = [];
    for (const m of s.mods || []) {
      if (m.hp >= m.max - 0.01) continue;
      const hurtShare = r3(clamp(1 - Math.max(0, m.hp) / Math.max(1, m.max), 0, 1));
      const pred = modToPartKind(m);
      const match = (base.worldParts || []).find((p) => !usedPartIdx.has(p.idx) && pred(p))
        || (base.worldParts || []).find((p) => pred(p));
      if (match) {
        if (!usedPartIdx.has(match.idx)) {
          usedPartIdx.add(match.idx);
          damagedParts.push([match.idx, hurtShare]);
        } else {
          const prev = damagedParts.find(([idx]) => idx === match.idx);
          if (prev && hurtShare > prev[1]) prev[1] = hurtShare;
        }
      }
    }
    if (damagedParts.length) {
      ships[id] = { damage: { parts: damagedParts.sort((a, b) => a[0] - b[0]) } };
    }

    // Consume real fuel, missiles/pulse, slugs, and logged fold nevenite via x.use() so books stay balanced.
    const fuelWant = Math.max(0, battle.turns * BRIDGE.fuelPerTurnKg);
    const fuelUse = Math.min(rec.hold.fuel || 0, fuelWant);
    if (fuelUse > EPS && x.use(id, 'fuel', fuelUse, 'fight')) used.fuel += fuelUse;

    const usedRounds = Math.max(0, (base.missiles0 + base.pulse0) - ((s.missiles || 0) + (s.pulse || 0)));
    const missileKgWant = usedRounds * BRIDGE.heavyMissileKg;
    const missileUse = Math.min(rec.hold.missiles || 0, missileKgWant);
    if (missileUse > EPS && x.use(id, 'missiles', missileUse, 'fight')) used.missiles += missileUse;
    if (missileKgWant > missileUse + EPS) overdrawn.missiles += missileKgWant - missileUse;

    const slugShots = (battle.log || []).filter((e) => e.k === slot && e.kind === 'launch' && e.what === 'slug').length;
    const slugKgWant = slugShots * BRIDGE.slugKgPerShot;
    const slugUse = Math.min(rec.hold.slugs || 0, slugKgWant);
    if (slugUse > EPS && x.use(id, 'slugs', slugUse, 'fight')) used.slugs += slugUse;
    if (slugKgWant > slugUse + EPS) overdrawn.slugs += slugKgWant - slugUse;

    const foldCount = (battle.log || []).filter((e) => e.k === slot && e.kind === 'fold').length;
    const nevKgWant = foldCount * BRIDGE.nevenitePerFoldKg;
    const nevUse = Math.min(rec.hold.nevenite || 0, nevKgWant);
    if (nevUse > EPS && x.use(id, 'nevenite', nevUse, 'fight-fold')) used.nevenite += nevUse;
    if (nevKgWant > nevUse + EPS) overdrawn.nevenite += nevKgWant - nevUse;
  }

  // Pass nevenite: 0 to game.end() because fold nevenite was already deducted strictly once above.
  const endRes = game.end({
    won,
    how,
    lost,
    fled,
    taken,
    hurt,
    dead,
    ships,
    left,
    nevenite: 0,
  });

  return {
    ok: !!endRes,
    won,
    how,
    lost,
    fled,
    taken,
    hurt,
    dead,
    used,
    overdrawn,
    wrecks: left,
    balance: game.balance(),
  };
}
