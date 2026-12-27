// Pure bridge connecting the Union sandbox (start-union / union-mission / pass / duel) to the one world (game-core / game-systems).
// No drawing, no three.js, no Math.random, no Date. Modifies neither side's files: all world writes go strictly through game.x() tools.

import { HULLS } from './intel-data.js';
import { save as saveDesign } from './ship-rules.js';
import { HEAVY } from './eco-supply.js';
import { Duel, dice, sheet } from './duel.js';
import { Pass } from './pass.js';
import { fly } from './flight.js';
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
  wearScale: 1.0, // 1:1 share of unworn hull HP loss mapped to world wear (total wear capped at 0.99)
  defaultNpcPulse: 2,
  machineFactions: ['cng', 'asi', 'xft'],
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

function validateCargo(cargo) {
  if (!isObj(cargo)) return null;
  for (const k of Object.keys(cargo).sort()) {
    const v = Number(cargo[k]);
    if (!Number.isFinite(v) || v < 0) {
      return `Cargo quantity for ${k} must be a finite non-negative number (got ${cargo[k]}).`;
    }
  }
  return null;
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

function yardHullForDesign(design, tonnes) {
  const t = tonnes || design?.tonnes || 1200;
  if (t >= 35000) return { hull: 'yard:large', cls: 2 };
  if (t >= 8000) return { hull: 'yard:medium', cls: 1 };
  return { hull: 'yard:small', cls: 0 };
}

// Normalize a Mission instance, Mission.state, person() result, or bridge snapshot into canonical plain JSON.
// Preserves ship: null and ship.state so lost or wrecked ships are never resurrected silently.
export function fromSandbox(input) {
  if (!isObj(input)) throw new Error('sandbox-world: expected sandbox mission or state object.');
  const state = isObj(input.state) ? input.state : input;
  const hasWho = isObj(state.who) || isObj(state.captain) || (typeof input.name === 'string' && input.name.length > 0);
  const who = isObj(state.who) ? state.who : isObj(state.captain) ? state.captain : (hasWho ? input : {});
  const explicitNoShip = state.ship === null || who.ship === null;
  const hasShipObj = isObj(who.ship) || isObj(state.ship);
  const shipIn = explicitNoShip ? null : (isObj(who.ship) ? who.ship : isObj(state.ship) ? state.ship : undefined);
  const faction = typeof state.faction === 'string' && state.faction
    ? state.faction
    : typeof who.faction === 'string' && who.faction
      ? who.faction
      : undefined;

  const captain = hasWho
    ? {
      ...(typeof who.name === 'string' && who.name ? { name: who.name } : (shipIn && typeof shipIn.name === 'string' && shipIn.name ? { name: `Captain of ${shipIn.name}` } : { name: 'Captain' })),
      life: who.life ?? null,
      job: who.job ?? null,
      person: Array.isArray(who.person) ? [...who.person] : [],
      skills: isObj(who.skills) ? clone(who.skills) : {},
      good: Array.isArray(who.good) ? [...who.good] : [],
      bad: who.bad ?? null,
      mods: isObj(who.mods) ? clone(who.mods) : {},
    }
    : undefined;

  let ship;
  if (explicitNoShip) {
    ship = null;
  } else if (hasShipObj && shipIn) {
    let designLine = null;
    if (shipIn.design) {
      designLine = shipIn.line || saveDesign(shipIn.design);
    } else if (typeof shipIn.line === 'string' && shipIn.line) {
      designLine = shipIn.line;
    }

    const rawTonnes = Number.isFinite(shipIn.tonnes) && shipIn.tonnes > 0 ? Math.round(shipIn.tonnes) : null;
    const yard = shipIn.design ? yardHullForDesign(shipIn.design, rawTonnes) : null;
    const mappedHull = shipIn.hull || (yard ? yard.hull : (shipIn.id ? BRIDGE.hullMap[shipIn.id] : undefined));
    const hasMods = Array.isArray(shipIn.mods) || !!(mappedHull?.startsWith('yard:') && designLine);
    const tonnes = rawTonnes ?? (mappedHull ? (HULLS[mappedHull]?.tonnes ?? null) : null);
    const mods = Array.isArray(shipIn.mods)
      ? [...shipIn.mods]
      : mappedHull?.startsWith('yard:') && designLine
        ? [designLine]
        : undefined;

    const hasPeople = shipIn.people !== undefined;
    const hasWear = shipIn.wear !== undefined;
    const hasTags = Array.isArray(shipIn.tags);
    const hasState = typeof shipIn.state === 'string' && shipIn.state.length > 0;
    const rawPeople = hasPeople ? Number(shipIn.people) : undefined;
    const rawWear = hasWear ? Number(shipIn.wear) : undefined;

    ship = {
      ...(shipIn.id !== undefined ? { id: shipIn.id } : {}),
      ...(typeof shipIn.name === 'string' && shipIn.name ? { name: shipIn.name } : {}),
      ...(mappedHull ? { hull: mappedHull } : {}),
      ...(shipIn.design ? { design: clone(shipIn.design) } : {}),
      ...(designLine ? { line: designLine } : {}),
      ...(shipIn.model ? { model: [...shipIn.model] } : {}),
      ...(shipIn.look ? { look: [...shipIn.look] } : {}),
      ...(hasPeople ? { people: Number.isFinite(rawPeople) ? Math.max(0, Math.round(rawPeople)) : rawPeople } : {}),
      ...(tonnes !== null ? { tonnes } : {}),
      ...(hasWear ? { wear: Number.isFinite(rawWear) ? clamp(rawWear, 0, 1) : rawWear } : {}),
      ...(hasMods ? { mods } : {}),
      ...(hasTags ? { tags: [...shipIn.tags] } : {}),
      ...(hasState ? { state: shipIn.state } : {}),
    };
  }

  let crew;
  if (Array.isArray(state.crew)) {
    crew = state.crew.map((m, i) => {
      if (!isObj(m)) throw new Error(`sandbox-world: crew entry ${i} must be an object.`);
      return {
        name: typeof m.name === 'string' && m.name ? m.name : `Crew ${i + 1}`,
        job: m.job ?? 'hand',
        ...(m.skills ? { skills: clone(m.skills) } : {}),
        ...(m.likes ? { likes: m.likes } : {}),
        ...(m.glad != null ? { glad: !!m.glad } : {}),
        ...(m.text ? { text: m.text } : {}),
      };
    });
  } else if (typeof input.crew === 'function') {
    crew = input.crew().map((m, i) => {
      if (!isObj(m)) throw new Error(`sandbox-world: crew entry ${i} must be an object.`);
      return {
        name: m.name,
        job: m.job || 'hand',
        ...(m.glad != null ? { glad: !!m.glad } : {}),
        ...(m.text ? { text: m.text } : {}),
      };
    });
  }

  const creditsRaw = state.money !== undefined
    ? state.money
    : (state.credits !== undefined ? state.credits : (who.money !== undefined ? who.money : undefined));
  const credits = creditsRaw === undefined
    ? undefined
    : (typeof creditsRaw === 'number' ? creditsRaw : Number(creditsRaw));
  const debtRaw = state.debt !== undefined ? state.debt : (who.debt !== undefined ? who.debt : undefined);
  const debt = debtRaw === undefined
    ? undefined
    : (Number.isFinite(debtRaw) ? Math.max(0, Math.round(debtRaw)) : debtRaw);
  const rawCargo = isObj(state.cargo)
    ? state.cargo
    : (isObj(state.hold) ? state.hold : (isObj(shipIn?.hold) ? shipIn.hold : undefined));
  const cargo = rawCargo === undefined ? undefined : cleanCargo(rawCargo);
  const standing = cleanStanding(state.standing, faction || BRIDGE.defaultFaction);

  return { captain, ship, crew, faction, credits, debt, cargo, standing };
}

function snapshotGame(game) {
  return {
    w: JSON.stringify(game.w),
    queue: game.queue.slice(),
    why: game.why,
    logLen: game.log.length,
  };
}

function rollbackGame(game, snap) {
  const prevW = JSON.parse(snap.w);
  for (const k of Object.keys(game.w)) delete game.w[k];
  Object.assign(game.w, prevW);
  game.queue.length = 0;
  for (const e of snap.queue) game.queue.push(e);
  game.why = snap.why;
  game.log.length = snap.logLen;
  delete game.locks;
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

// Check if saved sandbox ship metadata still matches the current world ship record.
function matchingShipMeta(capSnap, shipId, S) {
  const meta = capSnap?.shipMeta;
  if (!meta || !S) return null;
  if (meta.worldShipId !== shipId || meta.worldHull !== S.hull) return null;
  if (JSON.stringify(meta.worldMods || []) !== JSON.stringify(S.mods || [])) return null;
  return capSnap.ship || null;
}

// Push sandbox player data into a Game instance strictly through game.x() tools so game.balance() stays 0.
// Omitted standing keys are left unchanged in the world (partial patch semantics).
// Never resurrects ship: null or state: 'wreck' unless opts.clearShip / opts.replaceWreck is explicitly set.
// Unchanged captain/crew/ship records are kept in place so toWorld(g, fromWorld(g)) is a byte-for-byte no-op.
// Note: opts.clearShip clears w.me.ship without scrapping the old ship record so cargo is not destroyed silently.
// Atomic: any failure rolls back game.w, queue, why, and log to the exact pre-call snapshot.
export function toWorld(game, sandboxInput, opts = {}) {
  const w = game.w;
  if (w.fight) return { ok: false, reason: 'Cannot sync sandbox state while a fight is open.' };

  if (isObj(sandboxInput)) {
    const rawState = isObj(sandboxInput.state) ? sandboxInput.state : sandboxInput;
    const rawWho = isObj(rawState.who) ? rawState.who : isObj(rawState.captain) ? rawState.captain : sandboxInput;
    const rawShip = (rawState.ship === null || rawWho.ship === null) ? null : (isObj(rawWho.ship) ? rawWho.ship : isObj(rawState.ship) ? rawState.ship : null);
    const cargoErr = validateCargo(
      isObj(rawState.cargo) ? rawState.cargo : (isObj(rawState.hold) ? rawState.hold : (isObj(rawShip?.hold) ? rawShip.hold : null))
    );
    if (cargoErr) return { ok: false, reason: cargoErr };
  }

  let data;
  try {
    data = fromSandbox(sandboxInput);
  } catch (err) {
    return { ok: false, reason: err?.message || String(err) };
  }
  if (data.faction === 'xft') {
    return { ok: false, reason: 'Faction xft cannot be assigned to the player.' };
  }
  if (data.credits !== undefined && (!Number.isFinite(data.credits) || data.credits < 0 || Math.abs(data.credits - Math.round(data.credits)) > EPS)) {
    return { ok: false, reason: `Credits must be a finite non-negative integer (got ${data.credits}).` };
  }
  if (data.debt !== undefined && !Number.isFinite(data.debt)) {
    return { ok: false, reason: `Debt must be a finite number (got ${data.debt}).` };
  }
  if (data.ship) {
    if (data.ship.people !== undefined && (!Number.isFinite(data.ship.people) || data.ship.people < 0)) {
      return { ok: false, reason: `Ship people must be a finite non-negative number (got ${data.ship.people}).` };
    }
    if (data.ship.wear !== undefined && !Number.isFinite(data.ship.wear)) {
      return { ok: false, reason: `Ship wear must be a finite number (got ${data.ship.wear}).` };
    }
  }
  if (data.ship === null && data.cargo && Object.keys(data.cargo).length > 0) {
    return { ok: false, reason: 'Cannot sync non-empty cargo when ship is null.' };
  }

  const oldShipId = w.me.ship;
  const oldShip = oldShipId ? w.ships[oldShipId] : null;
  const faction = data.faction ?? w.me.faction ?? BRIDGE.defaultFaction;
  const existingCapEntry = Object.entries(w.people).find(([, p]) => p.own === 'me' && p.sandboxRole === 'captain') || null;
  const existingCapPid = existingCapEntry ? existingCapEntry[0] : null;
  const existingCap = existingCapEntry ? existingCapEntry[1] : null;

  if (data.ship === undefined && !oldShip && data.cargo && Object.keys(data.cargo).length > 0) {
    return { ok: false, reason: 'Cannot sync non-empty cargo when world has no player ship.' };
  }
  if (data.ship === null) {
    if (opts.createShip) return { ok: false, reason: 'Cannot create a ship from null ship data.' };
    if (oldShip && oldShip.state !== 'wreck' && !opts.clearShip) {
      return { ok: false, reason: 'World has a live player ship; pass opts.clearShip to clear it with ship: null.' };
    }
  }

  const resolvedShip = data.ship && isObj(data.ship)
    ? {
      ...data.ship,
      hull: data.ship.hull ?? oldShip?.hull ?? 'exu-P-role1',
      name: data.ship.name ?? (oldShip ? (oldShip.name || oldShip.hull) : 'Ship'),
      mods: data.ship.mods !== undefined ? data.ship.mods : (oldShip ? [...(oldShip.mods || [])] : []),
    }
    : data.ship;

  const wantWreck = !!(resolvedShip && resolvedShip.state === 'wreck');
  const implicitOrWreck = !!(resolvedShip && (resolvedShip.state === undefined || resolvedShip.state === 'wreck'));
  if (oldShip && oldShip.state === 'wreck' && resolvedShip && !opts.replaceWreck) {
    const sameWreck = implicitOrWreck && oldShip.hull === resolvedShip.hull && (oldShip.name || oldShip.hull) === resolvedShip.name;
    if (!sameWreck) {
      return { ok: false, reason: 'World ship is a wreck; pass opts.replaceWreck to replace it with a fit ship.' };
    }
  }

  let reusedWreckId = null;
  if (implicitOrWreck && !oldShip && !opts.replaceWreck) {
    const metaId = existingCap?.sandbox?.shipMeta?.worldShipId;
    const metaShip = metaId ? w.ships[metaId] : null;
    if (metaShip && metaShip.state === 'wreck' && metaShip.hull === resolvedShip.hull && (metaShip.name || metaShip.hull) === resolvedShip.name) {
      reusedWreckId = metaId;
    } else if (wantWreck && !opts.createWreck) {
      return { ok: false, reason: 'Cannot create a new ship from wreck input without opts.createWreck.' };
    }
  }

  const keepWreck = !!(resolvedShip && !opts.replaceWreck && (
    (oldShip && oldShip.state === 'wreck' && implicitOrWreck)
    || !!reusedWreckId
  ));
  const needsNewShip = !!(resolvedShip && !keepWreck && (
    !oldShip
    || (oldShip.state === 'wreck' && opts.replaceWreck)
    || oldShip.hull !== resolvedShip.hull
    || (oldShip.name || oldShip.hull) !== resolvedShip.name
    || JSON.stringify(oldShip.mods || []) !== JSON.stringify(resolvedShip.mods || [])
  ));

  const at = opts.at ?? oldShip?.at ?? w.me.at ?? pickStartPlace(w, faction);
  if (needsNewShip && oldShip && oldShip.at == null && !opts.at) {
    return { ok: false, reason: 'Cannot replace an in-transit ship without explicit opts.at.' };
  }
  if (needsNewShip && (!at || !w.places[at])) {
    return { ok: false, reason: 'No valid place in world for player ship.' };
  }
  if (data.ship && !needsNewShip && !keepWreck && oldShip) {
    if (opts.at && oldShip.at !== opts.at) {
      return { ok: false, reason: 'Cannot relocate an existing reused ship via opts.at.' };
    }
    if (data.ship.state !== undefined && data.ship.state !== oldShip.state && data.ship.state !== 'wreck') {
      return { ok: false, reason: `Cannot change reused ship state from ${oldShip.state} to ${data.ship.state}.` };
    }
    if (data.ship.tonnes != null && oldShip.t != null && data.ship.tonnes !== oldShip.t) {
      return { ok: false, reason: `Cannot change reused ship tonnage from ${oldShip.t} to ${data.ship.tonnes}.` };
    }
  }

  const snap = snapshotGame(game);
  const fail = (reason) => {
    rollbackGame(game, snap);
    return { ok: false, reason };
  };

  try {
    const x = game.x('core');
    const sx = game.x(game.keeper || 'core');

    let shipId = reusedWreckId ?? oldShipId;
    let becameWreck = false;
    let inheritedCargo = null;
    if (resolvedShip === null) {
      if (oldShip && opts.clearShip) {
        if (!x.set('me', { ship: null })) return fail('Could not clear player ship.');
        shipId = null;
      }
    } else if (needsNewShip) {
      const yard = resolvedShip.hull.startsWith('yard:') ? yardHullForDesign(resolvedShip.design, resolvedShip.tonnes) : null;
      const inheritFrom = oldShip && oldShip.state !== 'wreck' ? oldShip : null;
      if (inheritFrom && data.cargo === undefined && isObj(inheritFrom.hold)) {
        inheritedCargo = cleanCargo(inheritFrom.hold);
      }
      const newId = x.ship({
        hull: resolvedShip.hull,
        own: 'me',
        at,
        crew: resolvedShip.people !== undefined ? resolvedShip.people : (inheritFrom?.crew ?? 12),
        mods: resolvedShip.mods,
        hold: {},
        wear: resolvedShip.wear !== undefined ? resolvedShip.wear : (inheritFrom?.wear ?? 0),
        state: wantWreck ? 'fit' : (resolvedShip.state ?? inheritFrom?.state ?? 'fit'),
        tags: resolvedShip.tags !== undefined ? [...resolvedShip.tags] : [...(inheritFrom?.tags || [])],
        name: resolvedShip.name,
        ...(yard ? { cls: yard.cls, t: resolvedShip.tonnes || 1200 } : {}),
      });
      if (!newId) return fail(`Could not create ship ${resolvedShip.name} (${resolvedShip.hull}).`);
      if (inheritedCargo) {
        for (const [g, qty] of Object.entries(inheritedCargo)) {
          if (qty > EPS && !x.make(newId, g, qty, 'sandbox-transfer')) {
            return fail(`Failed to transfer cargo ${g} to replaced ship.`);
          }
        }
      }
      if (!x.set('me', { ship: newId })) return fail(`Could not assign player ship ${newId}.`);
      if (oldShipId && w.ships[oldShipId] && !x.scrap(oldShipId)) {
        return fail(`Could not scrap replaced ship ${oldShipId}.`);
      }
      shipId = newId;
      becameWreck = wantWreck;
    } else if (resolvedShip && !keepWreck && oldShip) {
      const patch = {};
      if (resolvedShip.people !== undefined && oldShip.crew !== resolvedShip.people) patch.crew = resolvedShip.people;
      if (resolvedShip.tags !== undefined && JSON.stringify(oldShip.tags || []) !== JSON.stringify(resolvedShip.tags)) {
        patch.tags = [...resolvedShip.tags];
      }
      if (Object.keys(patch).length && !x.set(shipId, patch)) {
        return fail(`Could not update ship ${shipId}.`);
      }
      if (resolvedShip.wear !== undefined) {
        const wearDiff = resolvedShip.wear - (oldShip.wear || 0);
        if (wearDiff > EPS && !x.harm(shipId, wearDiff)) return fail('Failed to apply ship wear.');
        if (wearDiff < -EPS && !x.mend(shipId, -wearDiff)) return fail('Failed to mend ship wear.');
      }
      if (wantWreck && oldShip.state !== 'wreck') becameWreck = true;
    }

    if (data.faction !== undefined && w.me.faction !== faction && !x.set('me', { faction })) {
      return fail(`Could not assign faction ${faction}.`);
    }

    if (shipId && w.ships[shipId] && resolvedShip !== null && !keepWreck && data.cargo !== undefined) {
      const curHold = w.ships[shipId].hold;
      const goods = new Set([...Object.keys(curHold), ...Object.keys(data.cargo)]);
      for (const g of [...goods].sort()) {
        const want = data.cargo[g] || 0;
        const have = curHold[g] || 0;
        const diff = want - have;
        if (diff > EPS && !x.make(shipId, g, diff, 'sandbox')) return fail(`Failed to add cargo ${g}.`);
        if (diff < -EPS && !x.use(shipId, g, -diff, 'sandbox')) return fail(`Failed to remove cargo ${g}.`);
      }
    }

    if (becameWreck && shipId && w.ships[shipId]?.state !== 'wreck') {
      if (!x.lose(shipId, 'sandbox-sync')) return fail(`Failed to mark ship ${shipId} as wreck.`);
    }

    if (data.credits !== undefined) {
      const curCredits = w.money.me || 0;
      const crDiff = Math.round(data.credits) - curCredits;
      if (crDiff > 0 && !x.pay(null, 'me', crDiff, 'sandbox')) return fail('Failed to credit player.');
      if (crDiff < 0 && !x.pay('me', null, -crDiff, 'sandbox')) return fail('Failed to debit player.');
    }

    for (const [f, want] of Object.entries(data.standing)) {
      if (!f || f === 'me') continue;
      const k = pair('me', f);
      const cur = w.standing[k] || 0;
      const delta = want - cur;
      if (Math.abs(delta) > EPS && !sx.stand('me', f, delta, 'sandbox')) {
        return fail(`Failed to set standing for ${f}.`);
      }
    }

    const worldShip = shipId ? w.ships[shipId] : null;
    const preserveDefeatedMeta = resolvedShip === null
      && !opts.clearShip
      && existingCap?.sandbox?.shipMeta?.worldShipId
      && w.ships[existingCap.sandbox.shipMeta.worldShipId]?.state === 'wreck';
    const newCapAt = preserveDefeatedMeta ? existingCap.at : (shipId || null);

    // Store only sandbox-owned static fields (world-owned wear/crew/tags/state/standing keys live on w.ships / w.standing).
    const staticShipFields = (s) => {
      if (!s) return null;
      return {
        id: s.id ?? null,
        name: s.name,
        hull: s.hull,
        ...(s.design ? { design: clone(s.design) } : {}),
        ...(s.line ? { line: s.line } : {}),
        ...(s.model ? { model: [...s.model] } : {}),
        ...(s.look ? { look: [...s.look] } : {}),
        tonnes: s.tonnes ?? null,
        mods: [...(s.mods || [])],
      };
    };
    const isSyntheticPlaceholder = !existingCap
      && data.captain
      && data.captain.name === 'Captain'
      && data.captain.life == null
      && data.captain.job == null
      && data.captain.person.length === 0
      && Object.keys(data.captain.skills).length === 0
      && data.captain.good.length === 0
      && data.captain.bad == null
      && Object.keys(data.captain.mods).length === 0
      && !(data.debt > 0)
      && !(data.crew && data.crew.length > 0);

    const canon = (v) => {
      if (!v || typeof v !== 'object') return JSON.stringify(v);
      if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`;
      return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`;
    };

    let captainId = existingCapPid;
    const touchCap = data.captain !== undefined
      || data.ship !== undefined
      || data.debt !== undefined
      || Object.keys(data.standing).length > 0;
    if (touchCap && !isSyntheticPlaceholder && (data.captain !== undefined || existingCap)) {
      const capObj = data.captain !== undefined ? clone(data.captain) : clone(existingCap.sandbox.captain);
      const prevShipMeta = !needsNewShip ? matchingShipMeta(existingCap?.sandbox, oldShipId, oldShip) : null;
      const capShip = preserveDefeatedMeta
        ? clone(existingCap.sandbox.ship)
        : (resolvedShip === undefined
          ? (existingCap ? clone(existingCap.sandbox.ship) : staticShipFields(worldShip ? { name: worldShip.name || worldShip.hull, hull: worldShip.hull, tonnes: worldShip.t ?? null, mods: worldShip.mods || [] } : null))
          : staticShipFields(prevShipMeta ? { ...prevShipMeta, ...resolvedShip } : resolvedShip));
      const newStandingKeys = new Set(existingCap?.sandbox?.standingKeys || []);
      for (const k of Object.keys(data.standing)) {
        if (k && k !== 'me' && !(pair('me', k) in w.standing)) newStandingKeys.add(k);
      }
      const newCapSandbox = {
        captain: capObj,
        ship: capShip,
        shipMeta: preserveDefeatedMeta
          ? clone(existingCap.sandbox.shipMeta)
          : (worldShip ? { worldShipId: shipId, worldHull: worldShip.hull, worldMods: [...(worldShip.mods || [])] } : null),
        debt: data.debt !== undefined ? data.debt : (existingCap?.sandbox?.debt ?? 0),
        standingKeys: [...newStandingKeys].sort(),
      };
      const capSame = existingCap
        && existingCap.name === capObj.name
        && existingCap.job === 'captain'
        && existingCap.at === newCapAt
        && canon(existingCap.sandbox) === canon(newCapSandbox);
      if (!capSame) {
        if (existingCapPid) x.gone(existingCapPid, 'sandbox-sync');
        captainId = x.person({
          name: capObj.name,
          kind: 'person',
          job: 'captain',
          at: newCapAt,
          own: 'me',
          sandboxRole: 'captain',
          sandbox: newCapSandbox,
        });
        if (!captainId) return fail('Failed to record sandbox captain.');
      }
    }

    // Diff-match existing sandbox crew records so unchanged crew keep their exact world person ids with no events.
    const crewIds = [];
    if (data.crew === undefined) {
      for (const [pid, person] of Object.entries(w.people)) {
        if (person.own === 'me' && person.sandboxRole === 'crew') {
          if (shipId !== oldShipId && person.at === oldShipId && !x.set(pid, { at: newCapAt })) {
            return fail(`Failed to re-home crew member ${pid} to replaced ship.`);
          }
          crewIds.push(pid);
        }
      }
    } else {
      const crewKey = (name, job, atVal, sbx) => canon({ name, job, at: atVal, sbx });
      const existingCrewBuckets = new Map();
      for (const [pid, person] of Object.entries(w.people)) {
        if (person.own === 'me' && person.sandboxRole === 'crew') {
          const k = crewKey(person.name, person.job || 'hand', person.at, person.sandbox);
          if (!existingCrewBuckets.has(k)) existingCrewBuckets.set(k, []);
          existingCrewBuckets.get(k).push(pid);
        }
      }
      const keepCrewIds = new Set();
      const toAdd = [];
      for (const m of data.crew) {
        const job = m.job || 'hand';
        const sbx = clone(m);
        const k = crewKey(m.name, job, newCapAt, sbx);
        const bucket = existingCrewBuckets.get(k);
        if (bucket && bucket.length) {
          const pid = bucket.shift();
          keepCrewIds.add(pid);
          crewIds.push(pid);
        } else {
          toAdd.push({ name: m.name, job, sbx });
        }
      }
      for (const [pid, person] of Object.entries({ ...w.people })) {
        if (person.own === 'me' && person.sandboxRole === 'crew' && !keepCrewIds.has(pid)) {
          x.gone(pid, 'sandbox-sync');
        }
      }
      for (const addItem of toAdd) {
        const cid = x.person({
          name: addItem.name,
          kind: 'person',
          job: addItem.job,
          at: newCapAt,
          own: 'me',
          sandboxRole: 'crew',
          sandbox: addItem.sbx,
        });
        if (!cid) return fail(`Failed to record crew member ${addItem.name}.`);
        crewIds.push(cid);
      }
    }

    if (game.queue.length) game.drain();
    return { ok: true, shipId, captainId, crewIds, faction, balance: game.balance() };
  } catch (err) {
    rollbackGame(game, snap);
    return { ok: false, reason: `toWorld threw and rolled back: ${err?.message || String(err)}` };
  }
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

  const shipMeta = matchingShipMeta(capSnap, shipId, S);
  const shipTonnes = S ? (S.t ?? shipMeta?.tonnes ?? HULLS[S.hull]?.tonnes ?? null) : null;
  const ship = S
    ? {
      id: shipMeta?.id ?? shipId,
      worldId: shipId,
      name: S.name || shipMeta?.name || S.hull,
      hull: S.hull,
      ...(shipMeta?.design ? { design: clone(shipMeta.design) } : {}),
      ...(shipMeta?.line ? { line: shipMeta.line } : {}),
      ...(shipMeta?.model ? { model: [...shipMeta.model] } : {}),
      ...(shipMeta?.look ? { look: [...shipMeta.look] } : {}),
      people: S.crew ?? 0,
      ...(shipTonnes != null ? { tonnes: shipTonnes } : {}),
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
  const slugBudget = Math.max(0, Math.floor((worldShipRecord.hold?.slugs || 0) / BRIDGE.slugKgPerShot));
  const foldBudget = Math.max(0, Math.floor((worldShipRecord.hold?.nevenite || 0) / BRIDGE.nevenitePerFoldKg));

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
  } else {
    const guns = [];
    const main = dock?.main || 'fixed';
    if (rail.length) guns.push(['slug', main, 0, Math.min(1.5, 0.75 + 0.25 * sumShare(rail))]);
    if (rail.length > 1) {
      guns.push(['slug', 'side', -90, Math.min(2.8, 1.4 + 0.3 * sumShare(rail))]);
      guns.push(['slug', 'side', 90, Math.min(2.8, 1.4 + 0.3 * sumShare(rail))]);
    }
    if (beam.length) guns.push(['beam', 'narrow', 0, Math.min(1.2, 0.65 + 0.15 * sumShare(beam))]);
    else if (!rail.length) guns.push(['beam', 'wide', 0, 0.6]);
    if (light.length) guns.push(['light', 'wide', 0, rail.length > 1 ? 1 : 0.6]);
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

  if (foldBudget <= 0) {
    spec.folder = 0;
  }

  const unwornHull = spec.hull;
  const wear = clamp(worldShipRecord.wear || 0, 0, 0.95);
  if (wear > 0) {
    spec.hull = Math.max(1, spec.hull * (1 - wear));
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

  return { spec, unwornHull, slugBudget, foldBudget };
}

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

function fightIdentity(fight) {
  if (!fight) return null;
  return `${fight.seed}:${fight.place}:${fight.sides.map((l) => l.join(',')).join('|')}`;
}

// Wrap battle.roll so every RNG draw increments battle._rolls for exact JSON save/load replay.
function wrapBattleRoll(battle, rawRoll, startRolls = 0) {
  battle._rolls = Number.isFinite(startRolls) && startRolls >= 0 ? Math.floor(startRolls) : 0;
  battle.roll = function countedRoll() {
    if (this && this !== battle) {
      throw new Error('sandbox-world: cannot draw RNG on a copied battle.');
    }
    battle._rolls = (battle._rolls || 0) + 1;
    return rawRoll();
  };
  battle._rollWrapped = true;
}

// Match two consecutive draws against dice(seed) so constructor draws (e.g. Pass.look()) are counted with zero draws lost.
function wrapInitialBattleRoll(battle, seed) {
  if (typeof battle.roll !== 'function' || !Number.isFinite(seed)) return;
  const d0 = battle.roll();
  const d1 = battle.roll();
  const probe = dice(seed);
  let prev = probe();
  let offset = 0;
  while (offset < 100000) {
    const cur = probe();
    if (prev === d0 && cur === d1) break;
    prev = cur;
    offset++;
  }
  if (offset >= 100000) {
    throw new Error('sandbox-world: could not determine initial battle RNG offset.');
  }
  const exact = dice(seed);
  for (let i = 0; i < offset; i++) exact();
  wrapBattleRoll(battle, exact, offset);
}

const battleLogCounts = new WeakMap();

// Enforce exact per-shot slug and per-fold nevenite stock limits inside each turn for both Pass and Duel modes.
// Keeps every module in s.mods (never deletes exhausted guns/folders) so hit selection and HP damage reporting stay accurate.
// Uses unbound functions referencing `this` and prototype methods so battle.copy() never mutates the original battle.
function attachStockEnforcement(battle, baseline, mode) {
  if (!battle._rollWrapped) {
    wrapInitialBattleRoll(battle, battle.seed);
  }
  const countsFor = (b, slot) => {
    const log = b.log || [];
    let rec = battleLogCounts.get(b);
    if (!rec || log.length < rec.idx) {
      rec = { idx: 0, slugs: [], folds: [] };
      battleLogCounts.set(b, rec);
    }
    for (let i = rec.idx; i < log.length; i++) {
      const e = log[i];
      if (!e || e.k == null) continue;
      if (e.kind === 'launch' && e.what === 'slug') rec.slugs[e.k] = (rec.slugs[e.k] || 0) + 1;
      else if (e.kind === 'fold') rec.folds[e.k] = (rec.folds[e.k] || 0) + 1;
    }
    rec.idx = log.length;
    return { slugUsed: rec.slugs[slot] || 0, foldUsed: rec.folds[slot] || 0 };
  };
  const clearDrySpools = (b) => {
    for (let slot = 0; slot < baseline.length; slot++) {
      const s = b.s[slot];
      const base = baseline[slot];
      if (!s || !base) continue;
      const { foldUsed } = countsFor(b, slot);
      if (base.foldBudget - foldUsed <= 0) {
        s.spool = 0;
        if ('jump' in s) s.jump = null;
        if ('jumps' in s) s.jumps = false;
      }
    }
  };
  if (mode === 'pass') {
    const origEngage = Pass.prototype.engage;
    const origShoot = Pass.prototype.shoot;
    const origVolley = Pass.prototype.volley;
    const origRun = Pass.prototype.run;
    battle.engage = function engageChecked(o, ...rest) {
      const hadOwnPlan = Object.hasOwn(this, 'plan');
      const prevPlan = this.plan;
      this.plan = function planCapture(ord, guess = true) {
        if (!guess) {
          const match = ord?.match ?? this.match;
          const states = this.s.map((_, k) => clone(this.state(k)));
          const orders = this.s.map((_, k) => (k ? (this.will[k] ? clone(this.will[k]) : { range: 'off', by: 100 }) : { face: ord?.face, range: ord?.range }));
          this._flightArgs = { states, orders, opts: { seed: this.seed * 31 + this.flown, pair: match } };
        }
        return prevPlan.call(this, ord, guess);
      };
      try {
        return origEngage.call(this, o, ...rest);
      } finally {
        if (hadOwnPlan) this.plan = prevPlan;
        else delete this.plan;
      }
    };
    battle.shoot = function shootChecked(k, x, harm, a, i) {
      const mod = x?.id ? this.s[k]?.mods?.find((m) => m.id === x.id) : null;
      const isSlug = mod ? mod.kind === 'slug' : (x?.kind === 'lance' || x?.kind === 'battery' || x?.kind === 'slug');
      if (isSlug && baseline[k]) {
        const { slugUsed } = countsFor(this, k);
        if (baseline[k].slugBudget - slugUsed <= 0) return null;
      }
      return origShoot.call(this, k, x, harm, a, i);
    };
    battle.volley = function volleyChecked(...args) {
      const out = origVolley.apply(this, args);
      return Array.isArray(out) ? out.filter(Boolean) : out;
    };
    battle.run = function runChecked(o, ...rest) {
      let ord = o;
      if (ord && ord.fold && baseline[0]) {
        const { foldUsed } = countsFor(this, 0);
        if (baseline[0].foldBudget - foldUsed <= 0) ord = { ...ord, fold: null };
      }
      clearDrySpools(this);
      const res = origRun.call(this, ord, ...rest);
      clearDrySpools(this);
      return res;
    };
  } else {
    const origShoot = Duel.prototype.shoot;
    const origFold = Duel.prototype.fold;
    const origTurn = Duel.prototype.turn;
    const origBegin = Duel.prototype.begin;
    battle.shoot = function shootChecked(s, m, F, d) {
      const k = s?.k;
      if (m?.kind === 'slug' && k != null && baseline[k]) {
        const { slugUsed } = countsFor(this, k);
        if (baseline[k].slugBudget - slugUsed <= 0) return;
      }
      return origShoot.call(this, s, m, F, d);
    };
    battle.fold = function foldChecked(s) {
      const k = s?.k;
      if (k != null && baseline[k]) {
        const { foldUsed } = countsFor(this, k);
        if (baseline[k].foldBudget - foldUsed <= 0) {
          s.jump = null;
          s.spool = 0;
          return;
        }
      }
      return origFold.call(this, s);
    };
    battle.begin = function beginChecked(orders, ...rest) {
      const nextOrders = Array.isArray(orders)
        ? orders.map((o, k) => {
          if (!o || !baseline[k]) return o;
          const { foldUsed } = countsFor(this, k);
          if (baseline[k].foldBudget - foldUsed <= 0 && (o.spool || o.fold)) {
            return { ...o, spool: false, fold: null };
          }
          return o;
        })
        : orders;
      clearDrySpools(this);
      const res = origBegin.call(this, nextOrders, ...rest);
      clearDrySpools(this);
      return res;
    };
    battle.turn = function turnChecked(...args) {
      clearDrySpools(this);
      const res = origTurn.apply(this, args);
      clearDrySpools(this);
      return res;
    };
  }
  clearDrySpools(battle);
  return battle;
}

// Serialize a running Pass or Duel battle and its bridge setup to plain JSON (including RNG draw count and baseline).
export function saveFight(battle, setup) {
  if (!isObj(battle) || !isObj(setup)) {
    throw new Error('sandbox-world: saveFight requires battle and setup objects.');
  }
  if (setup.mode !== 'pass' && setup.mode !== 'duel') {
    throw new Error(`sandbox-world: saveFight requires mode 'pass' or 'duel' (got ${String(setup.mode)}).`);
  }
  if (!battle._rollWrapped) {
    throw new Error('sandbox-world: saveFight requires a battle created by setup.createFight() or loadFight().');
  }
  const mode = setup.mode;
  const cleanSetup = {
    fightId: setup.fightId ?? null,
    mode,
    seed: setup.seed,
    playerWorldSide: setup.playerWorldSide ?? 0,
    ships: clone(setup.ships),
    shipIds: clone(setup.shipIds),
    baseline: clone(setup.baseline),
    cast: clone(setup.cast || []),
    at: clone(setup.at || []),
    rocks: clone(setup.rocks || []),
  };
  const state = {};
  for (const [k, v] of Object.entries(battle)) {
    if (typeof v === 'function') continue;
    if (k === 'flight' || k === '_rollWrapped' || k === '_rolls') continue;
    if (k === '_flightArgs' && !battle.mid) continue;
    if (v !== undefined) state[k] = v;
  }
  return JSON.stringify({
    v: 1,
    mode,
    setup: cleanSetup,
    rolls: Number.isFinite(battle._rolls) && battle._rolls >= 0 ? Math.floor(battle._rolls) : 0,
    state,
  });
}

// Restore a running Pass or Duel battle from JSON produced by saveFight(), replaying dice draws and reattaching stock enforcement.
export function loadFight(saved) {
  let data;
  try {
    data = typeof saved === 'string' ? JSON.parse(saved) : clone(saved);
  } catch (err) {
    return { ok: false, reason: `Invalid saved fight JSON: ${err?.message || String(err)}` };
  }
  if (!isObj(data) || data.v !== 1 || !isObj(data.setup) || !isObj(data.state)) {
    return { ok: false, reason: 'Invalid saved fight structure.' };
  }
  const mode = data.mode === 'duel' ? 'duel' : (data.mode === 'pass' ? 'pass' : null);
  if (!mode) return { ok: false, reason: `Invalid saved fight mode: ${String(data.mode)}.` };
  const s = data.setup;
  if (!Array.isArray(s.ships) || !s.ships.length || !Array.isArray(s.shipIds) || !Array.isArray(s.baseline)) {
    return { ok: false, reason: 'Saved fight setup is missing ships, shipIds, or baseline.' };
  }
  if (s.shipIds.length !== s.ships.length || s.baseline.length !== s.ships.length) {
    return { ok: false, reason: 'Saved fight setup array lengths do not match.' };
  }
  if (!Array.isArray(data.state.s) || data.state.s.length !== s.ships.length) {
    return { ok: false, reason: 'Saved fight state ships array length does not match setup.' };
  }
  if (!Number.isInteger(data.rolls) || data.rolls < 0 || data.rolls > 1_000_000) {
    return { ok: false, reason: `Saved fight rolls must be an integer in [0, 1000000] (got ${String(data.rolls)}).` };
  }
  const rolls = data.rolls;
  const seed = Number.isFinite(data.state.seed) ? data.state.seed : s.seed;
  if (!Number.isFinite(seed)) return { ok: false, reason: 'Saved fight seed must be finite.' };

  if (mode === 'pass' && data.state.mid && !isObj(data.state._flightArgs)) {
    return { ok: false, reason: 'Saved mid-turn Pass fight is missing flight parameters.' };
  }

  const baseline = clone(s.baseline);
  const battle = Object.create(mode === 'duel' ? Duel.prototype : Pass.prototype);
  Object.assign(battle, clone(data.state));
  const rawRoll = dice(seed);
  for (let i = 0; i < rolls; i++) rawRoll();
  wrapBattleRoll(battle, rawRoll, rolls);
  if (mode === 'pass' && battle.mid && isObj(battle._flightArgs)) {
    const fa = battle._flightArgs;
    battle.flight = fly(clone(fa.states), clone(fa.orders), clone(fa.opts));
  }
  attachStockEnforcement(battle, baseline, mode);

  const restoredSetup = {
    ok: true,
    fightId: s.fightId ?? null,
    mode,
    seed: s.seed,
    playerWorldSide: s.playerWorldSide ?? 0,
    ships: clone(s.ships),
    shipIds: clone(s.shipIds),
    baseline: clone(s.baseline),
    cast: clone(s.cast || []),
    at: clone(s.at || []),
    rocks: clone(s.rocks || []),
    createFight: () => attachStockEnforcement(
      mode === 'duel' ? new Duel(clone(s.ships), { seed: s.seed, at: clone(s.at || []), rocks: clone(s.rocks || []) }) : new Pass(clone(s.ships), { seed: s.seed, at: clone(s.at || []) }),
      clone(s.baseline),
      mode
    ),
  };
  return { ok: true, battle, setup: restoredSetup };
}

// Build a Pass or Duel setup from real ships and crews in the world.
// Validates mode/participant count/location BEFORE opening w.fight, and rolls back on any error/throw if this call opened it.
export function toFightSetup(game, opts = {}) {
  const w = game.w;
  const mode = opts.mode === 'duel' ? 'duel' : 'pass';
  const ambush = opts.ambush || 'none';
  const ownId = w.me.ship;
  if (!ownId || !w.ships[ownId] || w.ships[ownId].state === 'wreck') {
    return { ok: false, reason: 'Player has no fit ship for a fight.' };
  }

  let opened = false;
  let openSnap = null;
  const fail = (reason) => {
    if (opened && openSnap) rollbackGame(game, openSnap);
    return { ok: false, reason };
  };

  try {
    if (!w.fight) {
      const shipAt = w.ships[ownId].at ?? w.me.at;
      if (opts.place != null && !opts.allowRemote && shipAt != null && opts.place !== shipAt) {
        return { ok: false, reason: `opts.place (${opts.place}) does not match player ship location (${shipAt}).` };
      }
      const myAt = opts.place ?? shipAt;
      const myHex = myAt ? hexAt(w, myAt) : hexAt(w, ownId);
      const myField = myHex ? fieldOf(myHex) : null;
      let foes = [];
      if (opts.foes != null) {
        if (!Array.isArray(opts.foes) || !opts.foes.length) {
          return { ok: false, reason: 'Explicit opts.foes must be a non-empty array of ship ids.' };
        }
        const seen = new Set();
        for (const id of opts.foes) {
          const q = id ? w.ships[id] : null;
          if (!q || id === ownId || q.own === 'me' || seen.has(id) || q.state === 'wreck') {
            return { ok: false, reason: `Invalid explicit foe ship id: ${String(id)}.` };
          }
          if (!opts.allowRemote) {
            if (q.at == null) return { ok: false, reason: `Explicit foe ship ${id} is in transit.` };
            const h = hexAt(w, id);
            const samePlace = myAt != null && q.at === myAt;
            const sameField = myField != null && h != null && fieldOf(h) === myField;
            if (!samePlace && !sameField) {
              return { ok: false, reason: `Explicit foe ship ${id} is not at the same place or field.` };
            }
          }
          seen.add(id);
          foes.push(id);
        }
      } else {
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
        candidates.sort((a, b) => (a.samePlace !== b.samePlace ? (a.samePlace ? -1 : 1) : (a.dist - b.dist || (a.id < b.id ? -1 : 1))));
        if (candidates.length) foes = [candidates[0].id];
      }
      if (!foes.length) return { ok: false, reason: 'No hostile opponent ship at the same place or field.' };
      if (mode === 'duel' && foes.length !== 1) {
        return { ok: false, reason: 'Duel mode supports exactly one foe ship.' };
      }
      const place = opts.place ?? w.ships[ownId].at ?? w.ships[foes[0]].at ?? w.me.at;
      if (!place) return { ok: false, reason: 'Could not open fight in the world.' };
      openSnap = snapshotGame(game);
      opened = true;
      if (!game.x('core').fight({ sides: [[ownId], foes], place, why: opts.why || 'sandbox' })) {
        return fail('Could not open fight in the world.');
      }
      game.drain();
      if (!game.setup(fighter)) {
        return fail('World has no active fight.');
      }
    }

    if (w.fight) {
      if (opts.place != null && opts.place !== w.fight.place) {
        return fail(`opts.place (${opts.place}) does not match open world fight place (${w.fight.place}).`);
      }
      if (opts.foes != null) {
        const f0 = w.fight.sides[0].includes(ownId);
        const f1 = w.fight.sides[1].includes(ownId);
        if (f0 || f1) {
          const oppIds = [...w.fight.sides[f0 ? 1 : 0]].sort();
          const wantIds = Array.isArray(opts.foes) ? [...opts.foes].sort() : null;
          if (!wantIds || wantIds.length !== oppIds.length || wantIds.some((id, idx) => id !== oppIds[idx])) {
            return fail('opts.foes does not match the open world fight opponents.');
          }
        }
      }
    }

    const worldSetup = game.setup(fighter);
    if (!worldSetup) return fail('World has no active fight.');

    const s0Idx = worldSetup.sides[0].findIndex((q) => q.id === ownId);
    const s1Idx = worldSetup.sides[1].findIndex((q) => q.id === ownId);
    if (s0Idx < 0 && s1Idx < 0) {
      return fail('Player ship is not a participant in the open world fight.');
    }
    const playerWorldSide = s0Idx >= 0 ? 0 : 1;
    const ownSide = worldSetup.sides[playerWorldSide];
    const oppSide = worldSetup.sides[1 - playerWorldSide];

    if (mode === 'pass' && ownSide.length > 1) {
      return fail('Pass mode supports only one ship on the player side.');
    }
    if (mode === 'duel' && (ownSide.length !== 1 || oppSide.length !== 1)) {
      return fail('Duel mode supports exactly one ship per side.');
    }

    const capEntry = Object.values(w.people).find((p) => p.own === 'me' && p.sandboxRole === 'captain');
    const capSkills = capEntry?.sandbox?.captain?.skills || {};
    const sandboxShip = matchingShipMeta(capEntry?.sandbox, ownId, w.ships[ownId]);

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
      const { spec, unwornHull, slugBudget, foldBudget } = toFightSheet(rec, q.ship, {
        isPlayer,
        isEnemy,
        leadSkill,
        capSkills: isPlayer ? capSkills : {},
        dock: opts.dock,
        sandboxShip: isPlayer ? sandboxShip : null,
      });
      const modHp0 = {};
      for (const m of spec.mods) modHp0[m.id] = m.hp;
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
        slugBudget,
        foldBudget,
        wear0: rec.wear || 0,
        modHp0,
        worldParts: (q.ship?.parts || []).map((p, idx) => ({ idx, kind: p.kind, arm: p.arm || null })),
      });
      cast.push({ id: q.id, f: rec.own, hull: rec.hull, name: spec.name });
    }

    const seed = opts.seed ?? worldSetup.seed;
    const fightId = fightIdentity(w.fight);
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
      fightId,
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
      createFight: () => attachStockEnforcement(
        mode === 'duel' ? new Duel(ships, { seed, at, rocks }) : new Pass(ships, { seed, at }),
        baseline,
        mode
      ),
    };
  } catch (err) {
    return fail(`toFightSetup failed and rolled back: ${err?.message || String(err)}`);
  }
}

// Feed finished Pass or Duel results back into the world through game.x().use(), game.x().gone(), and game.end().
// Validates fight identity, battle.over, and participant matching before mutating state; rolls back if game.end() fails.
export function fromFightResult(game, battle, setup) {
  const w = game.w;
  if (!w.fight) return { ok: false, reason: 'World has no open fight to settle.' };
  if (!battle?.over || typeof battle.over !== 'object') {
    return { ok: false, reason: 'Battle is not finished (battle.over is missing).' };
  }
  if (!Number.isFinite(battle.turns) || battle.turns < 0) {
    return { ok: false, reason: `Battle turns must be a finite non-negative number (got ${battle.turns}).` };
  }
  if (!setup || !Array.isArray(setup.shipIds) || !setup.shipIds.length || !Array.isArray(setup.baseline)) {
    return { ok: false, reason: 'Invalid fight setup.' };
  }
  if (setup.fightId && setup.fightId !== fightIdentity(w.fight)) {
    return { ok: false, reason: 'Fight setup fightId does not match the open world fight.' };
  }
  const worldParticipantIds = new Set(w.fight.sides.flat());
  if (worldParticipantIds.size !== setup.shipIds.length || setup.shipIds.some((id) => !worldParticipantIds.has(id))) {
    return { ok: false, reason: 'Fight setup shipIds do not match the open world fight.' };
  }
  for (let slot = 0; slot < setup.shipIds.length; slot++) {
    const id = setup.shipIds[slot];
    if (!battle.s?.[slot] || !w.ships[id] || !setup.baseline[slot]) {
      return { ok: false, reason: `Missing battle or world state for participant ${id}.` };
    }
  }

  const snap = snapshotGame(game);
  try {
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
  const overdrawn = { fuel: 0, missiles: 0, slugs: 0, nevenite: 0 };

  for (let slot = 0; slot < setup.shipIds.length; slot++) {
    const id = setup.shipIds[slot];
    const base = setup.baseline[slot];
    const s = battle.s[slot];
    const rec = w.ships[id];

    // Classify each ship from its own hull/end; apply over.how only to over.k.
    const destroyed = s.hull <= 0
      || DESTRUCTIVE_ENDINGS.has(s.end)
      || (over.k === slot && DESTRUCTIVE_ENDINGS.has(how));
    const didFlee = !destroyed && (s.end === 'away' || (how === 'away' && over.k === slot));
    const isTaken = !destroyed && !didFlee && (s.end === 'capture' || (how === 'capture' && over.k === slot));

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
    } else if (isTaken) {
      taken.push(id);
    }

    if (!destroyed) {
      const hullLost = Math.max(0, base.hull0 - Math.max(0, s.hull));
      const denom = Math.max(1, base.unwornHull ?? base.specHull);
      const maxDelta = Math.max(0, 0.99 - (base.wear0 || 0));
      const wearDelta = r3(clamp((hullLost / denom) * BRIDGE.wearScale, 0, maxDelta));
      if (wearDelta > 0.001) hurt[id] = wearDelta;
    }

    // One unified casualty decision for both dead[id] and named sandboxRole:'crew' removal (matches x.lose setting crew=0).
    const casualties = destroyed || s.hull <= 0 || s.people <= 0
      ? (rec.crew || 0)
      : Math.min(rec.crew || 0, Math.max(0, Math.round(base.people0 - Math.max(0, s.people))));
    if (casualties > 0) dead[id] = casualties;

    if (id === w.me.ship && (destroyed || casualties > 0)) {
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

    // Report only NEW module damage incurred during this battle (against base.modHp0, not max).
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
      const startHp = base.modHp0?.[m.id] ?? m.max;
      const lostHp = startHp - Math.max(0, m.hp);
      if (lostHp <= 0.01) continue;
      const hurtShare = r3(clamp(lostHp / Math.max(1, m.max), 0, 1));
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
    ships[id] = {
      ...(damagedParts.length ? { damage: { parts: damagedParts.sort((a, b) => a[0] - b[0]) } } : {}),
      // fromFightResult already deducted exact missiles/slugs via x.use(); zero supply tells join-supply.js not to double-charge on fight.end.
      supply: { missiles: 0, slugs: 0 },
    };

    const consume = (good, kg, why) => {
      if (kg <= EPS) return true;
      if (!x.use(id, good, kg, why)) {
        rollbackGame(game, snap);
        return false;
      }
      used[good] += kg;
      return true;
    };

    // Pass and Duel expose no per-ship burn or delta-v telemetry, so fuel is charged at flat battle.turns * BRIDGE.fuelPerTurnKg.
    const fuelWant = Math.max(0, battle.turns * BRIDGE.fuelPerTurnKg);
    const fuelUse = Math.min(rec.hold.fuel || 0, fuelWant);
    if (!consume('fuel', fuelUse, 'fight')) return { ok: false, reason: `Failed to consume fuel on ${id}; rolled back.` };
    if (fuelWant > fuelUse + EPS) overdrawn.fuel += fuelWant - fuelUse;

    const usedRounds = Math.max(0, (base.missiles0 + base.pulse0) - ((s.missiles || 0) + (s.pulse || 0)));
    const missileKgWant = usedRounds * BRIDGE.heavyMissileKg;
    const missileUse = Math.min(rec.hold.missiles || 0, missileKgWant);
    if (!consume('missiles', missileUse, 'fight')) return { ok: false, reason: `Failed to consume missiles on ${id}; rolled back.` };
    if (missileKgWant > missileUse + EPS) overdrawn.missiles += missileKgWant - missileUse;

    const slugShots = (battle.log || []).filter((e) => e.k === slot && e.kind === 'launch' && e.what === 'slug').length;
    const slugKgWant = slugShots * BRIDGE.slugKgPerShot;
    const slugUse = Math.min(rec.hold.slugs || 0, slugKgWant);
    if (!consume('slugs', slugUse, 'fight')) return { ok: false, reason: `Failed to consume slugs on ${id}; rolled back.` };
    if (slugKgWant > slugUse + EPS) overdrawn.slugs += slugKgWant - slugUse;

    const foldCount = (battle.log || []).filter((e) => e.k === slot && e.kind === 'fold').length;
    const nevKgWant = foldCount * BRIDGE.nevenitePerFoldKg;
    const nevUse = Math.min(rec.hold.nevenite || 0, nevKgWant);
    if (!consume('nevenite', nevUse, 'fight-fold')) return { ok: false, reason: `Failed to consume nevenite on ${id}; rolled back.` };
    if (nevKgWant > nevUse + EPS) overdrawn.nevenite += nevKgWant - nevUse;
  }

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
  if (!endRes) {
    rollbackGame(game, snap);
    return { ok: false, reason: 'World rejected battle end result; rolled back.' };
  }

  return {
    ok: true,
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
  } catch (err) {
    rollbackGame(game, snap);
    return { ok: false, reason: `fromFightResult threw and rolled back: ${err?.message || String(err)}` };
  }
}
