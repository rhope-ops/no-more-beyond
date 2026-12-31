// Real-world traffic adapter for war-view.html, backed by asks.traffic({ system, hour, all })
// and war-way.js routes. Pure: reads the world and changes nothing.
import { hexAt, parse, grid, base, fields, real, centre } from './game-hex.js';
import { HULLS } from './intel-data.js';
import { named, sort } from './ship-names.js';
import { looksOf } from './sky-of.js';
import { route } from './war-way.js';

export const HOURS = 24;

export function jobOf(S) {
  const t = S?.tags || [];
  if (t.includes('role:food') || t.includes('role:trader') || t.includes('role:refugee')) return 'freighter';
  if (t.includes('role:salvage')) return 'salvage';
  return 'warship';
}

export function shipCard(w, id) {
  const S = w.ships[id];
  if (!S) return null;
  const placeName = (k) => (k && w.places[k] ? w.places[k].name : null);
  return {
    id,
    name: named(w, id),
    sort: sort(S),
    job: jobOf(S),
    cls: HULLS[S.hull]?.cls ?? S.cls ?? 0,
    at: S.at ?? null,
    atName: placeName(S.at),
    from: S.from ?? null,
    to: S.to ?? null,
    fromName: placeName(S.from),
    toName: placeName(S.to),
    due: S.due ?? null,
    h1: S.h1 || 0,
  };
}

export function placesOf(w, y) {
  const front = w.sys?.war?.front || {};
  const out = {};
  for (const id in w.places) {
    const p = w.places[id];
    if (p.system !== y || p.tags?.includes('state:hidden')) continue;
    out[id] = {
      name: p.name,
      kind: p.kind,
      own: p.own,
      hex: p.hex,
      pos: [Math.round(p.pos[0]), 0, Math.round(p.pos[2])],
      front: id in front,
      ...(p.link && w.places[p.link] ? { link: p.link, leads: w.systems[w.places[p.link].system]?.name || null } : {}),
    };
  }
  return out;
}

export function systemInfo(w, y = 'y1') {
  const S = w.systems[y];
  const lies = {};
  for (const f of fields(w, y)) {
    const list = [];
    for (const k of grid(w, f)) {
      const kind = base(w, k).kind;
      if (kind !== 'quiet' && kind !== 'body') list.push([k, kind]);
    }
    lies[f] = list;
  }
  return {
    system: y,
    name: S.name,
    star: S.star,
    rank: S.rank,
    systems: { [y]: S },
    places: placesOf(w, y),
    looks: looksOf(w, y),
    lies,
  };
}

export function hourFrame(w, y, tr, events = []) {
  const lost = [];
  for (const e of events) {
    if (e.kind !== 'ship.lost') continue;
    const h = e.at && hexAt(w, e.at);
    if (!h || !real(w, h) || parse(h).y !== y) continue;
    const pt = centre(w, h);
    lost.push({
      id: e.ship,
      owner: e.own,
      hull: e.hull,
      hex: h,
      point: [Math.round(pt[0]), 0, Math.round(pt[2])],
    });
  }
  const taken = [];
  for (const e of events) {
    if ((e.kind === 'place.taken' || e.kind === 'place.lost') && w.places[e.place]?.system === y) {
      taken.push({ place: e.place, own: e.own ?? null, was: e.was ?? null });
    }
  }
  return {
    day: tr.day,
    hour: tr.hour,
    traffic: tr,
    ...(lost.length ? { lost } : {}),
    ...(taken.length ? { taken } : {}),
  };
}

// Step one full game day (24 consecutive real hours) using g.hour() and asks.traffic.
// includeZero=true captures the current world hour (hour 0 after init/skip) first, then steps 23 hours;
// includeZero=false steps 24 consecutive hours (starting at next hour 0).
export function dayStep(g, y = 'y1', { all = true, includeZero = false, seenMeta = null } = {}) {
  const hours = [];
  let hourEvents = [];
  const prevHear = g.hear;
  g.hear = (e) => {
    hourEvents.push(e);
    if (prevHear) prevHear(e);
  };

  const capture = () => {
    const tr = g.ask('war', 'traffic', { system: y, all });
    const hMeta = {};
    let hasMeta = false;
    for (const s of tr.ships) {
      const c = shipCard(g.w, s.id);
      if (!c) continue;
      const sig = `${c.name}|${c.at}|${c.from}|${c.to}|${c.due}|${c.h1}`;
      if (!seenMeta || seenMeta.get(s.id) !== sig) {
        if (seenMeta) seenMeta.set(s.id, sig);
        hMeta[s.id] = c;
        hasMeta = true;
      }
    }
    const f = hourFrame(g.w, y, tr, hourEvents);
    if (hasMeta) f.meta = hMeta;
    hours.push(f);
    hourEvents = [];
  };

  try {
    if (includeZero) {
      capture();
      for (let i = 1; i < HOURS; i++) {
        g.hour();
        if (g.w.fight) g.auto();
        capture();
      }
    } else {
      for (let i = 0; i < HOURS; i++) {
        g.hour();
        if (g.w.fight) g.auto();
        capture();
      }
    }
  } finally {
    g.hear = prevHear;
  }

  return {
    day: hours[0].day,
    hours,
    places: placesOf(g.w, y),
  };
}

// Real discrete hex path between two places or hexes in the layout world (via war-way.js).
export function routeHexes(w, from, to) {
  if (!w || !from || !to) return [];
  return route(w, from, to);
}
