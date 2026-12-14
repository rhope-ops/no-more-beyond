// M2.5 M4 (Wave A5.3d) R72 1-Hotkey Probe-Eye Chase Cam with E70 smooth release.
// Pure module: camera targets only (world x/y, zoom, tilt). The renderer owns the real camera.
import { GAME } from '../catalog.js';
import { CHAIN_MAX_LINKS } from '../sim/m25_chains.js';
import { M25_FLOW_W, M25_FLOW_H } from '../sim/m25.js';

export const CHASE_OFF = 'off';
export const CHASE_TRACK = 'tracking';
export const CHASE_HOLD = 'holding';
export const CHASE_RELEASE = 'releasing';

const finite = (v, fb) => (Number.isFinite(v) ? v : fb);
const smooth = (u) => u * u * (3 - 2 * u);

export function createChaseCam() {
  return {
    mode: CHASE_OFF,
    target: null, // { kind: 'probe' | 'avatar' | 'chain', id, faction, slot, link }
    x: 0,
    y: 0,
    holdT: 0,
    releaseT: 0,
    parentZoom: 0.14,
    parentTilt: 0.72,
    reducedMotion: false
  };
}

export function flowCellCenter(cell) {
  const c = Math.max(0, Math.min(M25_FLOW_W * M25_FLOW_H - 1, cell | 0));
  const fx = c % M25_FLOW_W;
  const fy = (c / M25_FLOW_W) | 0;
  return { x: ((fx + 0.5) / M25_FLOW_W) * 2 - 1, y: ((fy + 0.5) / M25_FLOW_H) * 1.70 - 0.85 };
}

// Resolve a chase target against live engine state. Returns { alive, x, y }; never NaN.
export function resolveChaseTarget(engine, target, interp = null) {
  const dead = { alive: false, x: NaN, y: NaN };
  if (!engine || !target) return dead;
  if (target.kind === 'probe') {
    const i = target.id | 0;
    if (!engine.alive || i < 0 || i >= engine.alive.length || !engine.alive[i]) return dead;
    const ip = interp ? interp.at(engine, i) : null;
    const x = ip ? ip[0] : engine.px[i];
    const y = ip ? ip[1] : engine.py[i];
    return (Number.isFinite(x) && Number.isFinite(y)) ? { alive: true, x, y } : dead;
  }
  const m = engine.m25;
  if (target.kind === 'avatar') {
    const coop = m && m.coop;
    const f = (target.faction | 0) & 15;
    if (!coop || !coop.avAlive[f]) return dead;
    const p = flowCellCenter(coop.avCell[f]);
    return { alive: true, x: p.x, y: p.y };
  }
  if (target.kind === 'chain') {
    const ch = m && m.chains;
    const pool = m && m.swarm64k;
    const s = target.slot | 0;
    const l = target.link | 0;
    if (!ch || !pool || s < 0 || s >= ch.active.length || !ch.active[s]) return dead;
    if (l < 0 || l >= ch.linkCount[s]) return dead; // E70: retraction shortened the chain past this link
    const idx = ch.linkProbes[s * CHAIN_MAX_LINKS + l];
    if (idx < 0 || idx >= pool.activeCount) return dead;
    const x = pool.vboFloat[idx << 2];
    const y = pool.vboFloat[(idx << 2) + 1];
    return (Number.isFinite(x) && Number.isFinite(y)) ? { alive: true, x, y } : dead;
  }
  return dead;
}

// Lock the chase cam. `parent` is the orbital camera to return to ({ zoom, tilt }).
export function engageChaseCam(cam, target, resolved, parent) {
  if (!cam || !target || !resolved || !resolved.alive) return false;
  cam.mode = CHASE_TRACK;
  cam.target = target;
  cam.x = resolved.x;
  cam.y = resolved.y;
  cam.holdT = 0;
  cam.releaseT = 0;
  cam.parentZoom = Math.max(0, Math.min(1, finite(parent && parent.zoom, 0.14)));
  cam.parentTilt = Math.max(0, Math.min(1.28, finite(parent && parent.tilt, 0.72)));
  return true;
}

// Manual release (hotkey again or Escape): ease back without the 1.2 s hold.
export function releaseChaseCam(cam) {
  if (!cam || cam.mode === CHASE_OFF) return false;
  cam.mode = CHASE_RELEASE;
  cam.releaseT = 0;
  return true;
}

// Advance one frame. Returns the desired camera { x, y, zoom, tilt, mode } or null when off.
export function stepChaseCam(cam, dt, resolved) {
  if (!cam || cam.mode === CHASE_OFF) return null;
  const cfg = GAME.m25Ux.chaseCam;
  const d = Math.max(0, Math.min(0.25, finite(dt, 0)));
  if (cam.mode === CHASE_TRACK) {
    if (resolved && resolved.alive && Number.isFinite(resolved.x) && Number.isFinite(resolved.y)) {
      cam.x = resolved.x;
      cam.y = resolved.y;
    } else {
      cam.mode = CHASE_HOLD; // E70: hold on the last impact / launch vector
      cam.holdT = 0;
    }
  }
  if (cam.mode === CHASE_HOLD) {
    cam.holdT += d;
    if (cam.holdT >= cfg.releaseSec) {
      cam.mode = CHASE_RELEASE;
      cam.releaseT = 0;
    }
  }
  if (cam.mode === CHASE_RELEASE) {
    cam.releaseT += d;
    const easeSec = cam.reducedMotion ? 0 : cfg.easeSec;
    const u = easeSec > 0 ? Math.min(1, cam.releaseT / easeSec) : 1;
    const k = smooth(u);
    const out = {
      x: cam.x,
      y: cam.y,
      zoom: cfg.zoom + (cam.parentZoom - cfg.zoom) * k,
      tilt: cfg.tilt + (cam.parentTilt - cfg.tilt) * k,
      mode: CHASE_RELEASE
    };
    if (u >= 1) {
      cam.mode = CHASE_OFF;
      cam.target = null;
      out.mode = CHASE_OFF;
    }
    return out;
  }
  return { x: cam.x, y: cam.y, zoom: cfg.zoom, tilt: cfg.tilt, mode: cam.mode };
}

// Pick what the hotkey locks onto: followed / hovered probe, else own Avatar, else first own chain link.
export function pickChaseTarget(engine, preferredProbeIdx = -1) {
  if (Number.isInteger(preferredProbeIdx) && preferredProbeIdx >= 0) {
    const t = { kind: 'probe', id: preferredProbeIdx };
    if (resolveChaseTarget(engine, t).alive) return t;
  }
  const m = engine && engine.m25;
  if (m && m.coop && m.coop.avAlive[0]) return { kind: 'avatar', faction: 0 };
  const ch = m && m.chains;
  if (ch) {
    for (let s = 0; s < ch.active.length; s++) {
      if (ch.active[s] && ch.faction[s] === 0 && ch.linkCount[s] > 0) {
        const t = { kind: 'chain', slot: s, link: ch.linkCount[s] - 1 };
        if (resolveChaseTarget(engine, t).alive) return t;
      }
    }
  }
  if (engine && engine.alive) {
    for (let i = 0; i < engine.alive.length; i++) {
      if (engine.alive[i] && engine.faction && engine.faction[i] === 0) return { kind: 'probe', id: i };
    }
  }
  return null;
}
