// Ships moving on real hexes, hour by hour. Pure: no DOM, no three, no file access.
//   where(w, ship, hour)   { hex, point, heading, next, moving, fleet, slot, step, steps }
//   route(w, from, to)     discrete hex path [h0, ..., hK]: neighboring hexes, round the central body, edge <-> open space, gates between stars
//   swept(w, ship, h0, h1) hexes traversed between absolute hours h0 and h1
//   isStep(w, a, b)        true if a -> b is same hex, neighbor, field edge <-> open space, or linked gate jump
import { parse, round, open, centre, sun, bodyOf, real, deep, apart, isHex, placesAt, WIDE } from './game-hex.js';
import { GROUND, radius } from './game-stars.js';

// Samples: all invented numbers in one table
export const WAY = {
  formationGap: 2.5e6,  // m between ships of a fleet inside one hex (hex width is 2e7 m)
  formationMax: 0.35,   // max fleet offset as a share of WIDE, so every ship stays inside its hex
  formationRing: 6,     // ships per ring around the flagship
  edgeStep: 0.25,       // radial step in hex units when finding a body's outer edge hex
  cacheMax: 8192,       // max cached hex paths per star-system layout
};

const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const TAU = Math.PI * 2;
const clip = (n, a, b) => Math.max(a, Math.min(b, n));
const axialSize = (q, r) => (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;

const staticHex = (w, id) => {
  if (!id) return null;
  if (isHex(id)) return id;
  if (w.places?.[id]) return w.places[id].hex;
  return null;
};

// Cube-coordinate hex line between two hexes in the same field: every step has apart === 1.
function hexLine(h0, h1) {
  if (h0 === h1) return [h0];
  const A = parse(h0), B = parse(h1), n = apart(h0, h1);
  if (!Number.isFinite(n) || n <= 0) return [h0];
  const f = A.f, aq = A.q, ar = A.r, as = -aq - ar;
  const bq = B.q, br = B.r, bs = -bq - br;
  const out = [h0];
  for (let i = 1; i < n; i++) {
    const t = i / n;
    // Tiny deterministic nudge breaks exact half-integer cube ties consistently
    const fq = aq + (bq - aq) * t + 1e-6;
    const fr = ar + (br - ar) * t + 2e-6;
    const fs = as + (bs - as) * t - 3e-6;
    let rq = Math.round(fq), rr = Math.round(fr);
    const rs = Math.round(fs);
    const dq = Math.abs(rq - fq), dr = Math.abs(rr - fr), ds = Math.abs(rs - fs);
    if (dq > dr && dq > ds) rq = -rr - rs;
    else if (dr > ds) rr = -rq - rs;
    const k = `${f}:${rq + 0},${rr + 0}`;
    if (k !== out[out.length - 1]) out.push(k);
  }
  if (out[out.length - 1] !== h1) out.push(h1);
  return out;
}

// Shortest 6-neighbor hex path inside one body field, staying within radius(B) and outside GROUND[B.class].
function fieldPath(w, h0, h1) {
  if (h0 === h1) return [h0];
  const A = parse(h0), B = parse(h1);
  if (A.b === 'o') return hexLine(h0, h1);
  const body = bodyOf(w, h0);
  if (!body) return hexLine(h0, h1);
  const R = radius(body), G = GROUND[body.class];
  const line = hexLine(h0, h1);
  let clear = true;
  for (let i = 1; i < line.length - 1; i++) {
    const d = deep(line[i]);
    if (d <= G || d > R) { clear = false; break; }
  }
  if (clear) return line;

  // Exact A* on the hex grid around the central body
  const f = A.f, gq = B.q, gr = B.r;
  const key = (q, r) => (q + 128) * 256 + (r + 128);
  const startK = key(A.q, A.r), goalK = key(gq, gr);
  const gScore = new Map([[startK, 0]]);
  const parent = new Map();
  const closed = new Set();
  // Binary min-heap of [fScore, gVal, q, r, k]
  const heap = [[axialSize(A.q - gq, A.r - gr), 0, A.q, A.r, startK]];
  const push = (node) => {
    heap.push(node);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] < heap[i][0] || (heap[p][0] === heap[i][0] && heap[p][4] <= heap[i][4])) break;
      const tmp = heap[p]; heap[p] = heap[i]; heap[i] = tmp; i = p;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < heap.length && (heap[l][0] < heap[m][0] || (heap[l][0] === heap[m][0] && heap[l][4] < heap[m][4]))) m = l;
        if (r < heap.length && (heap[r][0] < heap[m][0] || (heap[r][0] === heap[m][0] && heap[r][4] < heap[m][4]))) m = r;
        if (m === i) break;
        const tmp = heap[m]; heap[m] = heap[i]; heap[i] = tmp; i = m;
      }
    }
    return top;
  };

  while (heap.length) {
    const [, g, q, r, ck] = pop();
    if (closed.has(ck)) continue;
    closed.add(ck);
    if (ck === goalK) {
      const rev = [];
      let cur = ck;
      while (cur !== undefined) {
        const rq = Math.floor(cur / 256) - 128;
        const rr = (cur % 256) - 128;
        rev.push(`${f}:${rq},${rr}`);
        cur = parent.get(cur);
      }
      rev.reverse();
      return rev;
    }
    for (let i = 0; i < 6; i++) {
      const nq = q + DIRS[i][0], nr = r + DIRS[i][1];
      const nk = key(nq, nr);
      if (closed.has(nk)) continue;
      if (nk !== goalK) {
        const d = axialSize(nq, nr);
        if (d <= G || d > R) continue;
      }
      const ng = g + 1;
      if (ng < (gScore.get(nk) ?? Infinity)) {
        gScore.set(nk, ng);
        parent.set(nk, ck);
        push([ng + axialSize(nq - gq, nr - gr), ng, nq, nr, nk]);
      }
    }
  }
  return line;
}

// Outer-ring hex of field f facing targetPos in the same star system.
export function fieldEdge(w, f, targetPos) {
  const B = bodyOf(w, `${f}:0,0`);
  if (!B) return `${f}:0,0`;
  const s = sun(B), R = radius(B);
  const a = Math.atan2(targetPos[2] - s[2], targetPos[0] - s[0]);
  let r = R, k = `${f}:${R},0`;
  while (r > 0) {
    k = round(f, Math.cos(a) * r, Math.sin(a) * r);
    if (deep(k) <= R) return k;
    r -= WAY.edgeStep;
  }
  return `${f}:${R},0`;
}

// Same-star route from hex h0 to hex h1: field -> edge -> open space -> facing edge -> field.
function sameStarPath(w, h0, h1) {
  if (h0 === h1) return [h0];
  const A = parse(h0), B = parse(h1);
  if (A.f === B.f) return fieldPath(w, h0, h1);
  const P = centre(w, h0), Q = centre(w, h1);
  const out = [];
  const append = (seg) => {
    for (let i = 0; i < seg.length; i++) {
      if (!out.length || out[out.length - 1] !== seg[i]) out.push(seg[i]);
    }
  };
  let o0 = h0;
  if (A.b !== 'o') {
    const e0 = fieldEdge(w, A.f, Q);
    append(fieldPath(w, h0, e0));
    o0 = open(A.y, centre(w, e0));
  }
  let o1 = h1, tail = null;
  if (B.b !== 'o') {
    const e1 = fieldEdge(w, B.f, P);
    o1 = open(B.y, centre(w, e1));
    tail = fieldPath(w, e1, h1);
  }
  append(hexLine(o0, o1));
  if (tail) append(tail);
  return out;
}

// Shortest chain of star systems connected by linked gates.
function gateChain(w, y0, y1) {
  const prev = { [y0]: null }, queue = [y0];
  for (let i = 0; i < queue.length; i++) {
    const y = queue[i];
    if (y === y1) break;
    for (const id in w.places) {
      const p = w.places[id];
      if (p.kind !== 'gate' || p.system !== y || !p.link || !w.places[p.link]) continue;
      const ny = w.places[p.link].system;
      if (!(ny in prev)) { prev[ny] = y; queue.push(ny); }
    }
  }
  if (!(y1 in prev)) return null;
  const ys = [y1];
  while (ys[0] !== y0) ys.unshift(prev[ys[0]]);
  return ys;
}

const routeCaches = new WeakMap();

function gateSig(w) {
  let n = 0;
  for (const id in w.places) if (w.places[id].link) n++;
  return n;
}

// Pure cached route from place/hex `from` to place/hex `to`.
export function route(w, from, to) {
  const h0 = staticHex(w, from), h1 = staticHex(w, to);
  if (!h0 && !h1) return [];
  if (!h0) return [h1];
  if (!h1 || h0 === h1) return [h0];

  const A = parse(h0), B = parse(h1);
  let cache = routeCaches.get(w.systems);
  if (!cache) routeCaches.set(w.systems, cache = new Map());
  const directGate = w.places?.[from]?.link === to;
  const ck = A.y === B.y ? `${h0}|${h1}` : directGate ? `G:${h0}|${h1}` : `X${gateSig(w)}:${h0}|${h1}`;
  let list = cache.get(ck);
  if (list) return list;
  if (cache.size >= WAY.cacheMax) cache.clear();

  if (A.y === B.y) {
    list = sameStarPath(w, h0, h1);
  } else if (directGate) {
    list = [h0, h1];
  } else {
    const ys = gateChain(w, A.y, B.y);
    if (!ys) {
      list = [h0, h1];
    } else {
      list = [];
      const append = (seg) => {
        for (let i = 0; i < seg.length; i++) {
          if (!list.length || list[list.length - 1] !== seg[i]) list.push(seg[i]);
        }
      };
      let cur = h0;
      for (let i = 1; i < ys.length; i++) {
        const ya = ys[i - 1], yb = ys[i], curP = centre(w, cur);
        let best = null, bestD = Infinity;
        for (const id in w.places) {
          const p = w.places[id];
          if (p.kind !== 'gate' || p.system !== ya || !p.link || w.places[p.link]?.system !== yb) continue;
          const d = Math.hypot(p.pos[0] - curP[0], p.pos[2] - curP[2]);
          if (d < bestD) { bestD = d; best = id; }
        }
        if (!best) break;
        const gA = w.places[best], gB = w.places[gA.link];
        append(sameStarPath(w, cur, gA.hex));
        // Gate jump between stars
        if (!list.length || list[list.length - 1] !== gB.hex) list.push(gB.hex);
        cur = gB.hex;
      }
      if (parse(cur).y === B.y) append(sameStarPath(w, cur, h1));
    }
  }
  cache.set(ck, list);
  return list;
}

// Resolve absolute hour (hours since day 0, hour 0).
// Values in [0, 24) are interpreted as hour of w.day; values >= 24 as absolute hours; null/undefined as current world hour.
export function absHour(w, hour = null) {
  if (hour == null) return (w.day || 0) * 24 + (w.hour || 0);
  return hour >= 0 && hour < 24 ? (w.day || 0) * 24 + hour : hour;
}

function shipTrip(w, ship, hour = null) {
  const shipId = typeof ship === 'string' ? ship : ship?.id ?? null;
  const S = typeof ship === 'string' ? w.ships?.[ship] : ship;
  if (!S) return null;
  if (S.at != null) {
    const h = staticHex(w, S.at);
    return h ? { S, shipId, moving: false, path: [h], idx: 0, frac: 0 } : null;
  }
  const list = route(w, S.from, S.to);
  if (!list.length) return null;
  const sinceH = (S.since ?? w.day ?? 0) * 24 + (S.h0 || 0);
  const dueH = (S.due ?? S.since ?? w.day ?? 0) * 24 + (S.h1 || 0);
  const span = dueH - sinceH;
  const nowH = absHour(w, hour);
  const K = list.length - 1;
  if (span <= 0) return { S, shipId, moving: true, path: list, idx: K, frac: 0 };
  const elapsed = nowH <= sinceH ? 0 : nowH >= dueH ? span : nowH - sinceH;
  const f = (elapsed * K) / span;
  const idx = Math.min(K, Math.floor(f));
  return { S, shipId, moving: true, path: list, idx, frac: idx < K ? f - idx : 0 };
}

// Fast hex-only lookup for hexAt() without allocating trip objects or formation offsets.
export function whereHex(w, ship, hour = null) {
  const S = typeof ship === 'string' ? w.ships?.[ship] : ship;
  if (!S) return null;
  if (S.at != null) return staticHex(w, S.at);
  const list = route(w, S.from, S.to);
  const len = list.length;
  if (!len) return null;
  if (len === 1) return list[0];
  const sinceH = (S.since ?? w.day ?? 0) * 24 + (S.h0 || 0);
  const dueH = (S.due ?? S.since ?? w.day ?? 0) * 24 + (S.h1 || 0);
  const span = dueH - sinceH;
  if (span <= 0) return list[len - 1];
  const nowH = hour == null ? (w.day || 0) * 24 + (w.hour || 0) : (hour >= 0 && hour < 24 ? (w.day || 0) * 24 + hour : hour);
  const K = len - 1;
  const elapsed = nowH <= sinceH ? 0 : nowH >= dueH ? span : nowH - sinceH;
  const pos = (elapsed * K) / span;
  const idx = Math.min(K, Math.floor(pos));
  const frac = idx < K ? pos - idx : 0;
  return list[frac >= 0.5 && idx < K ? idx + 1 : idx];
}

// Look up a ship's fleet membership and formation slot.
export function fleetSlot(w, shipId) {
  const fleets = w.sys?.war?.fleets;
  if (!fleets || !shipId) return null;
  for (const id in fleets) {
    const m = fleets[id];
    const i = m.ships?.indexOf(shipId);
    if (i >= 0) return { fleet: id, slot: i, count: m.ships.length };
  }
  return null;
}

// Deterministic formation offset inside one hex so each ship of a fleet has its own point.
export function formationPoint(base, heading, slot, count) {
  if (!(count > 1) || slot <= 0) return [base[0], 0, base[2]];
  const ring = Math.floor((slot - 1) / WAY.formationRing) + 1;
  const posInRing = (slot - 1) % WAY.formationRing;
  const ringCount = Math.min(WAY.formationRing, count - 1 - (ring - 1) * WAY.formationRing);
  const maxR = WIDE * WAY.formationMax;
  const maxRings = Math.max(1, Math.ceil((count - 1) / WAY.formationRing));
  const step = Math.min(WAY.formationGap, maxR / maxRings);
  const r = ring * step;
  const ang = heading + Math.PI + ((posInRing + 0.5) / Math.max(1, ringCount) - 0.5) * TAU * 0.85;
  return [base[0] + Math.cos(ang) * r, 0, base[2] + Math.sin(ang) * r];
}

// Pure location of a ship at `hour`: { hex, point, heading, next, moving, fleet, slot, step, steps }.
export function where(w, ship, hour = null, slotInfo = undefined) {
  const t = shipTrip(w, ship, hour);
  if (!t) return null;
  const { shipId, moving, path: list, idx, frac } = t;
  const K = list.length - 1;
  const h0 = list[idx];
  const h1 = moving && idx < K ? list[idx + 1] : null;
  const P0 = centre(w, h0);
  let base = [P0[0], 0, P0[2]];
  let heading = 0;

  if (h1) {
    const sameStar = parse(h0).y === parse(h1).y;
    if (sameStar) {
      const P1 = centre(w, h1);
      const dx = P1[0] - P0[0], dz = P1[2] - P0[2];
      base = [P0[0] + dx * frac, 0, P0[2] + dz * frac];
      if (dx || dz) heading = Math.atan2(dz, dx);
    }
  } else if (moving && idx > 0 && parse(list[idx - 1]).y === parse(h0).y) {
    const Pm = centre(w, list[idx - 1]);
    const dx = P0[0] - Pm[0], dz = P0[2] - Pm[2];
    if (dx || dz) heading = Math.atan2(dz, dx);
  }

  // Nearest node owns the interpolated point (switch at frac >= 0.5 when same star)
  const sameStarStep = h1 && parse(h0).y === parse(h1).y;
  const ownIdx = (sameStarStep && frac >= 0.5) ? idx + 1 : idx;
  const hex = list[ownIdx];
  const next = moving && ownIdx < K ? list[ownIdx + 1] : null;

  const fs = slotInfo === undefined ? fleetSlot(w, shipId) : slotInfo;
  const point = fs ? formationPoint(base, heading, fs.slot, fs.count) : base;
  return {
    hex,
    point,
    heading,
    next,
    moving,
    fleet: fs?.fleet ?? null,
    slot: fs?.slot ?? 0,
    step: ownIdx,
    steps: K,
  };
}

// All hexes traversed by a ship between absolute hours h0 and h1 (inclusive), in travel order.
export function swept(w, ship, h0, h1) {
  const t0 = shipTrip(w, ship, h0), t1 = shipTrip(w, ship, h1);
  if (!t1) return [];
  const ownOf = (t) => {
    const K = t.path.length - 1;
    const h0k = t.path[t.idx], h1k = t.idx < K ? t.path[t.idx + 1] : null;
    const sameStar = h1k && parse(h0k).y === parse(h1k).y;
    return (sameStar && t.frac >= 0.5) ? t.idx + 1 : t.idx;
  };
  const i1 = ownOf(t1);
  if (!t0 || t0.path !== t1.path) return [t1.path[i1]];
  const i0 = ownOf(t0);
  const a = Math.min(i0, i1), b = Math.max(i0, i1);
  return t1.path.slice(a, b + 1);
}

// True if stepping directly from hex `a` to hex `b` is legal:
// same hex, neighbor in same field, body edge <-> enclosing open-space hex, or linked gate jump.
export function isStep(w, a, b) {
  if (!a || !b || !real(w, a) || !real(w, b)) return false;
  if (a === b) return true;
  const A = parse(a), B = parse(b);
  if (A.f === B.f) return apart(a, b) <= 1;
  if (A.y === B.y) {
    if ((A.b === 'o') === (B.b === 'o')) return false;
    const bodyHex = A.b === 'o' ? b : a;
    const openHex = A.b === 'o' ? a : b;
    const body = bodyOf(w, bodyHex);
    if (!body) return false;
    if (deep(bodyHex) < radius(body) - 1) return false;
    return apart(open(A.y, centre(w, bodyHex)), openHex) <= 1;
  }
  const pa = placesAt(w, a), pb = placesAt(w, b);
  return pa.some((ga) => w.places[ga]?.kind === 'gate' && w.places[ga].link && pb.includes(w.places[ga].link));
}
