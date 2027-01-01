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

export function shipCard(w, id, y = 'y1') {
  const S = w.ships[id];
  if (!S) return null;
  const placeName = (k) => (k && w.places[k] ? w.places[k].name : null);
  let way = null;
  if (S.from && S.to) {
    const full = routeHexes(w, S.from, S.to);
    const local = [];
    let started = false;
    for (const hk of full) {
      if (parse(hk).y === y) {
        started = true;
        local.push(hk);
      } else if (started) {
        break;
      }
    }
    if (local.length >= 2) way = local;
  }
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
    ...(way ? { route: way } : {}),
  };
}

import { placeFoodInfo, foodSpotMult } from './war-supply.js';
import { placeBlowLoad } from './war-minds.js';
import { nature } from './game-stars.js';

export function placesOf(w, y) {
  const front = w.sys?.war?.front || {};
  const tr = w.sys?.trade;
  const war = w.sys?.war;
  const signs = war?.xeno?.signs || [];
  const xHere = new Set(Object.values(war?.fleets || {}).filter((m) => m.f === 'xft' && m.at && m.ships.length).map((m) => m.at));
  const out = {};
  for (const id in w.places) {
    const p = w.places[id];
    if (p.system !== y || p.tags?.includes('state:hidden')) continue;
    const pf = tr?.need?.[p.own] ? placeFoodInfo(w, tr, id) : null;
    const mult = pf?.hungry ? Number(foodSpotMult(w, tr, id).toFixed(2)) : 1;
    const sign = signs.findLast((s) => s.place === id && w.day - s.day <= 12);
    const blow = war && p.own ? placeBlowLoad(war, w.day, id, p.own) : 0;
    out[id] = {
      name: p.name,
      kind: p.kind,
      own: p.own,
      hex: p.hex,
      pos: [Math.round(p.pos[0]), 0, Math.round(p.pos[2])],
      front: id in front,
      ...(pf && { foodDays: pf.days, hungry: pf.hungry, spotMult: mult, refugees: pf.refugees, selfGrow: pf.selfGrow }),
      ...(blow > .02 && { blow: Math.round(blow * 100) / 100 }),
      ...(sign && { xenoSignAge: Math.max(0, w.day - sign.day), xenoSignText: sign.text }),
      ...(xHere.has(id) && { xenoHere: true }),
      ...(p.link && w.places[p.link] ? { link: p.link, leads: w.systems[w.places[p.link].system]?.name || null } : {}),
    };
  }
  return out;
}

export function regionList(w) {
  return Object.entries(w.systems).map(([id, S]) => {
    const places = Object.values(w.places).filter((p) => p.system === id && p.kind !== 'gate' && p.own !== 'free');
    const owners = [...new Set(places.map((p) => p.own).filter(Boolean))];
    return {
      id,
      name: S.name,
      rank: S.rank,
      worth: nature(S),
      coreDepth: S.coreDepth ?? .5,
      rim: !!S.rim,
      homeOf: S.homeOf || null,
      owners,
    };
  });
}

export function foodSummary(w) {
  const tr = w.sys?.trade;
  const war = w.sys?.war;
  if (!tr) return null;
  let hungry = 0, refugees = 0;
  for (const p in w.places) {
    const P = w.places[p];
    if (!P.own || !tr.need?.[P.own] || P.kind === 'gate') continue;
    const pf = placeFoodInfo(w, tr, p);
    if (pf?.hungry) hungry++;
    refugees += pf?.refugees || 0;
  }
  const st = tr.food?.stats || {};
  const xenoSigns = (war?.xeno?.signs || []).filter((s) => w.day - s.day <= 12).length;
  const xenoLive = Object.values(war?.fleets || {}).filter((m) => m.f === 'xft' && m.at && m.ships.length).length;
  return {
    hungry,
    lost: st.lost || 0,
    flipped: st.flipped || 0,
    refugees,
    inWay: tr.food?.way?.length || 0,
    xenoSigns,
    xenoLive,
  };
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
    coreDepth: S.coreDepth ?? .5,
    rim: !!S.rim,
    homeOf: S.homeOf || null,
    systems: { [y]: S },
    places: placesOf(w, y),
    region: regionList(w),
    food: foodSummary(w),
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

function makeCapture(g, y, all, seenMeta) {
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
      const S = g.w.ships[s.id];
      if (!S) continue;
      const sig = `${S.at ?? ''}|${S.from ?? ''}|${S.to ?? ''}|${S.due ?? ''}|${S.h1 || 0}`;
      if (!seenMeta || seenMeta.get(s.id) !== sig) {
        const c = shipCard(g.w, s.id, y);
        if (!c) continue;
        if (seenMeta) seenMeta.set(s.id, sig);
        hMeta[s.id] = c;
        hasMeta = true;
      }
    }
    if (seenMeta) {
      for (const e of hourEvents) {
        if (e.kind === 'ship.lost') seenMeta.delete(e.ship);
      }
    }
    const f = hourFrame(g.w, y, tr, hourEvents);
    if (hasMeta) f.meta = hMeta;
    hourEvents = [];
    return f;
  };
  return { capture, restore: () => { g.hear = prevHear; } };
}

// Step one full game day (24 consecutive real hours) using g.hour() and asks.traffic.
// includeZero=true captures the current world hour (hour 0 after init/skip) first, then steps 23 hours;
// includeZero=false steps 24 consecutive hours (starting at next hour 0).
export function dayStep(g, y = 'y1', { all = true, includeZero = false, seenMeta = null, onDayStart = null } = {}) {
  const hours = [];
  const { capture, restore } = makeCapture(g, y, all, seenMeta);

  try {
    if (includeZero) {
      if ((g.w.hour || 0) === 0 && onDayStart) onDayStart(g);
      hours.push(capture());
      for (let i = 1; i < HOURS; i++) {
        g.hour();
        if (g.w.fight) g.auto();
        if ((g.w.hour || 0) === 0 && onDayStart) onDayStart(g);
        hours.push(capture());
      }
    } else {
      for (let i = 0; i < HOURS; i++) {
        g.hour();
        if (g.w.fight) g.auto();
        if ((g.w.hour || 0) === 0 && onDayStart) onDayStart(g);
        hours.push(capture());
      }
    }
  } finally {
    restore();
  }

  // Attach end-of-day places snapshot to the last hour so prefetched packs never reveal future ownership early
  hours[hours.length - 1].places = placesOf(g.w, y);

  return {
    day: hours[0].day,
    hours,
  };
}

// Capture `count` consecutive hours starting AT the current world hour (index 0 = now, after a joined battle resolves).
export function hoursFrom(g, y = 'y1', count = HOURS, { all = true, seenMeta = null, onDayStart = null } = {}) {
  const n = Math.max(1, count);
  const hours = [];
  const { capture, restore } = makeCapture(g, y, all, seenMeta);
  try {
    const first = capture();
    first.places = placesOf(g.w, y);
    hours.push(first);
    for (let i = 1; i < n; i++) {
      g.hour();
      if (g.w.fight) g.auto();
      if ((g.w.hour || 0) === 0 && onDayStart) onDayStart(g);
      hours.push(capture());
    }
  } finally {
    restore();
  }
  hours[hours.length - 1].places = placesOf(g.w, y);
  return {
    day: hours[0].day,
    hours,
  };
}

// Real discrete hex path between two places or hexes (via war-way.js), guarded against missing endpoints.
export function routeHexes(w, from, to) {
  if (!w || !from || !to) return [];
  const hasEnd = (k) => (w.places && k in w.places) || (typeof k === 'string' && real(w, k));
  if (!hasEnd(from) || !hasEnd(to)) return [];
  try {
    return route(w, from, to);
  } catch {
    return [];
  }
}
