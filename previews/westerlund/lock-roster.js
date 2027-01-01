// Full combat ship roster and "any ship vs any ship" fight builder for lock.html.
// Pure data & Fight-spec builder (no DOM, no Three.js) using the exact settled combat rules of the difficulty test (ladder-run.js)
// and the counted hulls of gun-list.js so every hull fights with its own guns, shields, bone armor, Nevenium weapons, and faction death.
import { SHIPS as GUN_SHIPS } from './gun-list.js';
import { FLEETS, fleetOf, shieldOf } from './lock-fleets.js';
import { CLASS_NAMES, classOfLen, gunDataOf } from './lock-real.js';

export const FACTION_ORDER = ['exu', 'gfd', 'jsn', 'cng', 'mma', 'nmb', 'uic', 'spc', 'asi'];

// Exact settled combat rules of the difficulty test (ladder-run.js): rules 41 (flies), 4 strong missiles (few),
// capital-only battle repairs (crews), soft hits, two-stage scars, swift/crowd toughness, and 100% real counted guns.
export const SETTLED_HOW = {
  each: true, cross: true, falls: true, holds: 'normal',
  flies: true, soft: true, crews: true,
  tough: 'swift', tricks: false, scars: true, few: true,
  realGuns: true,
};

// Map gun-list hyphenated id ('exu-P-ship5') to LockStage camelCase model ('exuPship5')
export const idToModel = (id) => String(id || '').replace(/-/g, '');

// Ship class -> lock.js kind ('escort' | 'cruiser' | 'flag'), player ship tier ('small' | 'own' | 'capital'), and combat stats
const CLS_KIND = ['escort', 'escort', 'escort', 'cruiser', 'flag', 'flag', 'flag'];
const CLS_SHIP = ['small', 'small', 'small', 'own', 'capital', 'capital', 'capital'];
const CLS_HULL = [70, 82, 105, 175, 310, 460, 720];
const CLS_SHIELD = [24, 30, 42, 74, 130, 190, 290];
const CLS_SPEED = [.34, .31, .28, .22, .18, .15, .13];

// Build full roster of armed combat hulls (>= 40 m) across all 9 factions from gun-list.js
export const ROSTER = (() => {
  const seen = new Set();
  const list = [];
  for (const raw of GUN_SHIPS) {
    if (!FLEETS[raw.fleet] || raw.len < 40 || !raw.guns?.length) continue;
    const model = idToModel(raw.id);
    if (seen.has(model)) continue;
    seen.add(model);
    const cls = classOfLen(raw.len);
    const kind = CLS_KIND[cls];
    const shipKey = CLS_SHIP[cls];
    const barrels = raw.guns.reduce((a, g) => a + (g.barrels || 1), 0);
    const sh = shieldOf(raw.fleet, kind, raw.len);
    const bone = !!FLEETS[raw.fleet].bone;
    const hasBeam = raw.guns.some((g) => g.kind === 'beam' || g.kind === 'laser');
    const greatGun = cls >= 5 && raw.fleet === 'uic' ? 'nevenium_cannon'
      : cls >= 5 && raw.fleet === 'gfd' ? 'nevenium_lance'
      : hasBeam && cls >= 4 && ['cng', 'asi', 'nmb'].includes(raw.fleet) ? 'nevenium_lance'
      : 'railgun';
    list.push({
      id: raw.id, model, name: raw.name, fleet: raw.fleet,
      len: raw.len, cls, clsName: CLASS_NAMES[cls], kind, shipKey,
      guns: raw.guns.length, barrels,
      hull: CLS_HULL[cls], shield: CLS_SHIELD[cls], speed: CLS_SPEED[cls],
      shieldKind: sh.kind, layers: sh.layers, bone, greatGun,
    });
  }
  list.sort((a, b) => FACTION_ORDER.indexOf(a.fleet) - FACTION_ORDER.indexOf(b.fleet) || a.cls - b.cls || a.len - b.len || a.name.localeCompare(b.name));
  return list;
})();

export const BY_MODEL = Object.fromEntries(ROSTER.map((r) => [r.model, r]));
export const BY_FACTION = Object.fromEntries(FACTION_ORDER.map((f) => [f, ROSTER.filter((r) => r.fleet === f)]));

export function rosterOf(model) {
  return BY_MODEL[model] || BY_MODEL[idToModel(model)] || ROSTER[0];
}

export function levelToCrew(level) {
  const lv = Math.max(1, Math.min(10, Math.round(+level || 5)));
  return lv <= 3 ? 'green' : lv >= 8 ? 'veteran' : 'steady';
}

export function defaultCustom() {
  return {
    own: { model: 'exuPship2', level: 5, great: 'auto' },
    escorts: [{ model: 'exuPship1', level: 5 }],
    foes: [
      { model: 'gfdAship2', level: 5, does: 'attack' },
      { model: 'mmaPship2', level: 5, does: 'runs' },
      { model: 'jsnPship1', level: 5, does: 'flanks' },
    ],
  };
}

export const CUSTOM_PRESETS = {
  mixed: {
    name: 'Mixed factions',
    says: 'Union Cruiser and escort against Federation, Reach bone, and Navy.',
    spec: defaultCustom,
  },
  duel: {
    name: 'Capital 1v1',
    says: 'Union Dreadnought against a UIC Dreadnought with 2-layer shield and Nevenium Cannon.',
    spec: () => ({
      own: { model: 'exuPship3', level: 6, great: 'auto' },
      escorts: [],
      foes: [{ model: 'uicAship4', level: 6, does: 'attack' }],
    }),
  },
  sovereign: {
    name: 'Sovereign watch',
    says: 'No More Beyond Sovereign against a mixed Federation and Congress squadron.',
    spec: () => ({
      own: { model: 'nmbProle10', level: 8, great: 'auto' },
      escorts: [],
      foes: [
        { model: 'gfdAship3', level: 5, does: 'attack' },
        { model: 'cngAship2', level: 5, does: 'runs' },
        { model: 'gfdAship2', level: 5, does: 'attack' },
        { model: 'gfdRrole1', level: 5, does: 'flanks' },
      ],
    }),
  },
  reach: {
    name: 'Reach & Nevenium',
    says: 'Test cracking bone armor, modular shields, and a Nevenium Lance flagship.',
    spec: () => ({
      own: { model: 'exuPship2', level: 6, great: 'nevenium_lance' },
      escorts: [{ model: 'uicAship1', level: 6 }],
      foes: [
        { model: 'gfdRrole8', level: 5, does: 'attack' },
        { model: 'mmaPship3', level: 5, does: 'runs' },
      ],
    }),
  },
};

export function traitsOf(r) {
  const out = [];
  if (r.bone) out.push('Bone armor');
  else out.push(r.layers === 2 ? `2-layer ${r.shieldKind}` : r.shieldKind);
  if (r.greatGun === 'nevenium_lance') out.push('Nevenium Lance');
  else if (r.greatGun === 'nevenium_cannon') out.push('Nevenium Cannon');
  return out;
}

export const PLAN_SCENARIOS = {
  standard: { name: 'Standard skirmish', flags: {} },
  fighters: { name: 'Fighters & carrier', flags: { fighters: true }, preset: () => ({ own: { model: 'exuPship2', level: 6, great: 'auto' }, escorts: [{ model: 'exuPship1', level: 6 }], foes: [{ model: 'gfdAship3', level: 5, does: 'attack' }, { model: 'gfdAship2', level: 5, does: 'flanks' }] }) },
  chase_hunt: { name: 'Chase (hunt)', flags: { chase: 'hunt' }, preset: () => ({ own: { model: 'exuPship2', level: 6, great: 'auto' }, escorts: [], foes: [{ model: 'jsnPship1', level: 6, does: 'runs' }] }) },
  chase_flee: { name: 'Chase (flee)', flags: { chase: 'flee' }, preset: () => ({ own: { model: 'exuPship1', level: 6, great: 'auto' }, escorts: [], foes: [{ model: 'gfdAship3', level: 6, does: 'attack' }, { model: 'gfdAship2', level: 6, does: 'flanks' }] }) },
  boarding: { name: 'Boarding clash', flags: { plan: true }, preset: () => ({ own: { model: 'exuPship2', level: 6, great: 'auto' }, escorts: [{ model: 'exuPship1', level: 6 }], foes: [{ model: 'gfdAship2', level: 5, does: 'attack' }, { model: 'gfdRrole1', level: 5, does: 'flanks' }] }) },
  reach: { name: 'Reach grab & bite', flags: { plan: true }, preset: () => ({ own: { model: 'exuPship2', level: 6, great: 'auto' }, escorts: [{ model: 'uicAship1', level: 6 }], foes: [{ model: 'mmaPship3', level: 5, does: 'attack' }, { model: 'mmaPship2', level: 5, does: 'flanks' }] }) },
  cutters: { name: 'Guild cutters', flags: { plan: true }, preset: () => ({ own: { model: 'exuPship2', level: 6, great: 'auto' }, escorts: [], foes: [{ model: 'spcPship3', level: 5, does: 'attack' }, { model: 'spcPship1', level: 5, does: 'flanks' }] }) },
  convoy: { name: 'Guard a convoy', flags: { goal: 'convoy' }, preset: () => ({ own: { model: 'exuPship2', level: 6, great: 'auto' }, escorts: [{ model: 'exuPship1', level: 6 }], foes: [{ model: 'spcPship1', level: 5, does: 'flanks' }, { model: 'gfdAship2', level: 5, does: 'attack' }] }) },
  courier: { name: 'Stop a courier', flags: { goal: 'courier' }, preset: () => ({ own: { model: 'exuPship2', level: 6, great: 'auto' }, escorts: [], foes: [{ model: 'jsnPship1', level: 6, does: 'runs' }, { model: 'jsnPship2', level: 5, does: 'attack' }] }) },
  holdout: { name: 'Hold out', flags: { goal: 'holdout' }, preset: () => ({ own: { model: 'exuPship3', level: 6, great: 'auto' }, escorts: [{ model: 'exuPship1', level: 6 }], foes: [{ model: 'gfdAship2', level: 5, does: 'attack' }, { model: 'cngAship2', level: 5, does: 'attack' }, { model: 'mmaPship2', level: 5, does: 'flanks' }] }) },
};

// Build exact Fight constructor options for either custom "any ship vs any ship" or quick presets,
// using the settled difficulty-test rules in live combat and matching the exact same ships in the practice lesson.
export function buildFightSpec(set, { seed = 1, practice = false, urlOver = {} } = {}) {
  const settled = set.settled !== false;
  const custom = set.custom || defaultCustom();
  const scen = set.mode === 'quick' ? PLAN_SCENARIOS.standard : (PLAN_SCENARIOS[set.scenario] || PLAN_SCENARIOS.standard);
  const planHow = practice ? {} : {
    plan: true,
    slug: set.slug || 'standard',
    terrain: set.mode === 'quick' ? 'open' : (set.terrain || 'open'),
    ...scen.flags,
    ...(set.hullCarry > 0 && set.hullCarry < 1 ? { hull: set.hullCarry } : {}),
  };
  const baseHow = { ...(set.how || {}), ...(settled ? SETTLED_HOW : {}), ...planHow, ...(urlOver || {}) };

  if (set.mode !== 'custom') {
    const isAce = !!FLEETS[set.foe]?.ace;
    const foesN = set.fight === 0 ? 1 : isAce ? 2 : set.fight === 1 ? 3 : 4;
    const how = practice
      ? { ...baseHow, flies: false, few: false, crews: false }
      : { ...baseHow, ...(settled && foesN > 3 ? { tough: 'crowd' } : {}) };
    return { ...set, seed, practice, how };
  }

  const ownModel = urlOver?.model || custom.own?.model || 'exuPship2';
  const ownR = rosterOf(ownModel);
  const ownLv = Math.max(1, Math.min(10, Math.round(+(custom.own?.level ?? 5))));
  const great = custom.own?.great && custom.own.great !== 'auto' ? custom.own.great : ownR.greatGun;

  const foesRaw = (custom.foes?.length ? custom.foes : [{ model: 'gfdAship2', level: 5, does: 'attack' }]).slice(0, 8);
  const escortsRaw = (custom.escorts || []).slice(0, 4);

  const list = foesRaw.map((entry, idx) => {
    const r = rosterOf(entry.model);
    const lv = Math.max(1, Math.min(10, Math.round(+(entry.level ?? 5))));
    const gData = gunDataOf(r.model);
    const dps = gData ? gData.guns.reduce((a, g) => a + (g.kind === 'guard' ? 0 : g.barrels * 1.4), 0) : 14;
    const harm = Math.max(10, Math.min(48, Math.round(10 + Math.sqrt(dps) * 2.2)));
    const hasNeven = r.greatGun !== 'railgun';
    return [r.kind, r.name, {
      model: r.model, fleet: r.fleet, len: r.len,
      hull: r.hull, shield: r.shield, harm, speed: r.speed,
      arms: [FLEETS[r.fleet]?.arms || 'slug'],
      level: lv, crewLevel: lv, crew: levelToCrew(lv),
      does: entry.does || (r.cls <= 2 ? 'flanks' : 'attack'),
      sort: r.clsName,
      ...(r.shieldKind === 'encompassing' && { round: true }),
      ...(hasNeven && { type: r.greatGun === 'nevenium_lance' ? 'lance' : 'siege', greatGun: r.greatGun }),
      ...(idx === 0 && r.cls >= 5 && { leads: true }),
    }];
  });

  const wing = escortsRaw.map((entry, i) => {
    const r = rosterOf(entry.model);
    const lv = Math.max(1, Math.min(10, Math.round(+(entry.level ?? 5))));
    const az = (i % 2 ? 1 : -1) * (34 + Math.floor(i / 2) * 18);
    return {
      model: r.model, name: r.name, fleet: r.fleet, kind: r.kind,
      len: r.len, level: lv, crewLevel: lv, crew: levelToCrew(lv),
      hull: r.hull, shield: r.shield,
      arms: [FLEETS[r.fleet]?.arms || 'slug'],
      greatGun: r.greatGun, az,
    };
  });

  const ownHull = ownR.cls >= 6 ? 1200 : ownR.cls === 5 ? 620 : ownR.cls === 4 ? 420 : ownR.cls === 3 ? 210 : 125;
  const ownShield = ownR.cls >= 6 ? 520 : ownR.cls === 5 ? 280 : ownR.cls === 4 ? 190 : ownR.cls === 3 ? 95 : 52;

  const how = {
    ...baseHow,
    ...(settled && list.length > 3 ? { tough: 'crowd' } : {}),
    model: ownR.model,
    len: ownR.len,
    ownName: ownR.name,
    ownLevel: ownLv,
    ownHull,
    ownShield,
    wing,
    ...(practice ? { flies: false, few: false, crews: false } : {}),
  };

  return {
    fight: 2,
    fleet: ownR.fleet,
    ship: ownR.shipKey,
    hull: 'order',
    foe: fleetOf(list[0][2].model) || 'gfd',
    crew: levelToCrew(ownLv),
    theirs: levelToCrew(foesRaw[0]?.level ?? 5),
    sensors: set.sensors || 'fair',
    counter: set.counter || 'some',
    jets: set.jets || 'some',
    eyes: set.eyes || null,
    jam: set.jam || null,
    prefer: set.prefer || 'guns',
    great,
    list,
    how,
    seed,
    practice,
  };
}

// Random "any ship vs any ship" mix for Surprise Me
export function randomCustom(r = Math.random) {
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const own = pick(ROSTER.filter((x) => x.cls >= 2));
  const nEsc = Math.floor(r() * 3);
  const nFoe = 1 + Math.floor(r() * 4);
  const escorts = Array.from({ length: nEsc }, () => ({ model: pick(ROSTER.filter((x) => x.cls <= Math.min(3, own.cls))).model, level: 3 + Math.floor(r() * 6) }));
  const foes = Array.from({ length: nFoe }, () => {
    const f = pick(ROSTER.filter((x) => x.fleet !== own.fleet && x.cls <= Math.min(5, own.cls + 1)));
    return { model: f.model, level: 3 + Math.floor(r() * 6), does: f.cls <= 2 ? 'flanks' : r() < .4 ? 'runs' : 'attack' };
  });
  return { own: { model: own.model, level: 4 + Math.floor(r() * 5), great: 'auto' }, escorts, foes };
}
