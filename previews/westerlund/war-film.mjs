// Part 6.2 tool: records 30 days (720 hours) of one star system hour-by-hour into
// docs/reviews/2026-12-31-war-moves/film.json, picking a seed/window where freighters,
// a raid, an escort, and a station fight all happen and naming their exact hours.
// Run: node previews/westerlund/war-film.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { create } from './game-systems.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(HERE, '../../docs/reviews/2026-12-31-war-moves');
const OUT_FILE = resolve(OUT_DIR, 'film.json');
const SYSTEM = 'y1';
const WINDOW_DAYS = 30;
const WINDOW_HOURS = WINDOW_DAYS * 24;

function recordWindow(seed, startDay) {
  const g = create({ seed });
  while (g.w.day < startDay) {
    g.days(1);
    if (g.w.fight) g.end({ won: null });
  }

  const w = g.w;
  const places = Object.entries(w.places)
    .filter(([, p]) => p.system === SYSTEM && !p.tags?.includes('state:hidden'))
    .map(([id, p]) => ({ id, name: p.name, kind: p.kind, own: p.own, hex: p.hex, pos: [Math.round(p.pos[0]), Math.round(p.pos[2])] }));

  const freighterHours = [];
  const escortHours = [];
  const raidHours = [];
  const stationFightHours = [];
  const enRouteFightHours = [];
  const raidsSeen = [];

  let hourRaids = [];
  g.hear = (e) => {
    if (e.kind === 'raid' && w.places[e.place]?.system === SYSTEM) {
      hourRaids.push({ place: e.place, by: e.by, own: e.own });
    }
  };

  const t0 = g.ask('war', 'traffic', { system: SYSTEM, all: true });
  const shipIdx = new Map(), ships = [];
  const hexIdx = new Map(), hexes = [];
  const ordIdx = new Map(), orders = [];
  const idxOf = (map, arr, key) => {
    let i = map.get(key);
    if (i === undefined) { i = arr.length; map.set(key, i); arr.push(key); }
    return i;
  };
  const addMeta = (s) => {
    let i = shipIdx.get(s.id);
    if (i === undefined) {
      i = ships.length;
      shipIdx.set(s.id, i);
      ships.push([s.id, s.owner, s.class, s.fleet || null]);
    } else if (s.fleet && ships[i][3] !== s.fleet) {
      ships[i][3] = s.fleet;
    }
    return i;
  };
  const init = t0.ships.map((s) => [
    addMeta(s),
    idxOf(hexIdx, hexes, s.hex),
    Math.round(s.point[0] / 1e4),
    Math.round(s.point[2] / 1e4),
    idxOf(ordIdx, orders, s.order),
  ]);

  const prev = new Map(t0.ships.map((s) => [s.id, `${s.hex}|${s.order}`]));
  const frames = [];

  for (let h = 0; h < WINDOW_HOURS; h++) {
    hourRaids = [];
    g.hour();
    if (g.w.fight) g.end({ won: null });
    const tr = g.ask('war', 'traffic', { system: SYSTEM, all: true });

    const moved = [];
    let hasFreighter = false, hasEscort = false;
    for (const s of tr.ships) {
      const si = addMeta(s);
      if (s.moving && (s.order === 'food' || s.order === 'trade')) hasFreighter = true;
      if (s.moving && s.order === 'escort') hasEscort = true;
      const sig = `${s.hex}|${s.order}`;
      if (prev.get(s.id) !== sig) {
        prev.set(s.id, sig);
        // Compact tuple: [shipIdx, hexIdx, x10km, z10km, heading, orderIdx]
        moved.push([
          si,
          idxOf(hexIdx, hexes, s.hex),
          Math.round(s.point[0] / 1e4),
          Math.round(s.point[2] / 1e4),
          Math.round(s.heading * 10) / 10,
          idxOf(ordIdx, orders, s.order),
        ]);
      }
    }
    const battles = tr.battles.map((b) => ({
      id: b.id, hex: b.hex, place: b.place, fac: b.factions, n: b.sides, enRoute: b.enRoute,
    }));
    const hasStationFight = battles.some((b) => !b.enRoute);
    const hasEnRouteFight = battles.some((b) => b.enRoute);

    if (hasFreighter) freighterHours.push(h);
    if (hasEscort) escortHours.push(h);
    if (hourRaids.length) {
      raidHours.push(h);
      for (const r of hourRaids) raidsSeen.push({ h, ...r });
    }
    if (hasStationFight) stationFightHours.push(h);
    if (hasEnRouteFight) enRouteFightHours.push(h);

    frames.push({
      h,
      d: tr.day,
      hr: tr.hour,
      ...(moved.length && { s: moved }),
      ...(battles.length && { b: battles }),
      ...(hourRaids.length && { r: hourRaids }),
    });
  }

  return {
    seed,
    system: SYSTEM,
    startDay,
    days: WINDOW_DAYS,
    hours: WINDOW_HOURS,
    unit: '10km',
    places,
    ships,
    hexes,
    orders,
    highlights: {
      freighter: { count: freighterHours.length, first: freighterHours[0] ?? null, sample: freighterHours.slice(0, 6) },
      escort: { count: escortHours.length, first: escortHours[0] ?? null, sample: escortHours.slice(0, 6) },
      raid: { count: raidHours.length, hours: raidHours, events: raidsSeen.slice(0, 8) },
      stationFight: { count: stationFightHours.length, hours: stationFightHours.slice(0, 12) },
      enRouteFight: { count: enRouteFightHours.length, hours: enRouteFightHours.slice(0, 12) },
    },
    init,
    frames,
  };
}

let best = null;
for (let seed = 1; seed <= 12 && !best; seed++) {
  for (const startDay of [15, 35, 60]) {
    const rec = recordWindow(seed, startDay);
    const hl = rec.highlights;
    if (hl.freighter.count > 0 && hl.escort.count > 0 && hl.raid.count > 0 && hl.stationFight.count > 0) {
      best = rec;
      break;
    }
  }
}

if (!best) {
  console.error('No seed/window matched all four events.');
  process.exit(1);
}

mkdirSync(OUT_DIR, { recursive: true });
const json = JSON.stringify(best);
writeFileSync(OUT_FILE, json);
console.log(JSON.stringify({
  file: 'docs/reviews/2026-12-31-war-moves/film.json',
  bytes: json.length,
  kb: +(json.length / 1024).toFixed(1),
  seed: best.seed,
  system: best.system,
  startDay: best.startDay,
  hours: best.hours,
  highlights: best.highlights,
}, null, 2));
