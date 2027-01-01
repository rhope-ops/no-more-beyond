// Nevenium great weapons (Job 4): a second kind of great weapon beside the railgun.
//   Nevenium Lance: beam on a mount that turns 270 to 360 degrees slowly; mount can be shot off; hits less hard than the railgun.
//   Nevenium Cannon: the same beam along the spine; the bow must point at the target.
//   Both are announced and both can be dodged with the double right click (emergency burn).
//   The railgun stays untouched: flat 170, bow on the target. Pure rules, no picture.
import { cross, dot } from './duel-law.js';

export const NEVEN = {
  lance: {
    id: 'nevenium_lance',
    name: 'Nevenium Lance',
    arc: 320,      // degrees of turret traversal (within 270..360 deg)
    rate: 28,      // deg/s slow turning mount
    aimTol: 14,    // degrees of barrel alignment required to lock & fire
    takes: .45,    // share of player hull on enemy hit (less hard than railgun's 0.70)
    ownHarm: 115,  // player Nevenium Lance flat damage (less hard than railgun's flat 170)
    mountHp: .24,  // share of ship hull to shoot the turret mount off
    color: [.42, 1.35, 2.6],
  },
  cannon: {
    id: 'nevenium_cannon',
    name: 'Nevenium Cannon',
    spinal: true,  // along the spine: bow must point at target
    takes: .62,    // share of player hull on enemy hit (stronger than Lance, distinct from railgun)
    ownHarm: 150,  // player Nevenium Cannon flat damage
    color: [.42, 1.35, 2.6],
  },
};

export const isNeven = (w) => w === 'nevenium_lance' || w === 'nevenium_cannon';
export const wrapDeg = (a) => ((a + 540) % 360) - 180;

export function initMount(s) {
  const hp = Math.max(18, Math.round((s.full || s.hull || 150) * NEVEN.lance.mountHp));
  s.mount = {
    yaw: 0,
    arc: s.mountArc ?? NEVEN.lance.arc, // 270..360 deg
    rate: s.mountRate ?? NEVEN.lance.rate, // slow deg/s
    hp,
    maxHp: hp,
    gone: false,
  };
  return s.mount;
}

// signed horizontal bearing in degrees from ship s's bow (+ = starboard, - = port) to unit vector u (ship -> target)
export function relYaw(s, u) {
  if (!s.helm) return 0;
  const f = s.helm.n, up = s.helm.up, r = cross(f, up);
  return Math.atan2(dot(u, r), dot(u, f)) * 180 / Math.PI;
}

// slew the slow turret mount toward target relative bearing rel (deg) over dt seconds
export function slewMount(s, rel, dt) {
  const m = s.mount;
  if (!m || m.gone) return { yaw: m?.yaw ?? 0, err: 180, inArc: false };
  const half = m.arc * .5;
  const inArc = Math.abs(rel) <= half + 1e-6;
  const want = Math.max(-half, Math.min(half, rel));
  const diff = m.arc >= 359.5 ? wrapDeg(want - m.yaw) : want - m.yaw;
  const step = m.rate * dt;
  m.yaw = Math.abs(diff) <= step ? want : m.yaw + Math.sign(diff) * step;
  if (m.arc >= 359.5) m.yaw = wrapDeg(m.yaw);
  const err = Math.abs(wrapDeg(rel - m.yaw));
  return { yaw: m.yaw, err, inArc };
}

// damage the Lance mount; returns true on the hit that shoots the mount off
export function hitMount(s, dmg, direct = false) {
  const m = s.mount;
  if (!m || m.gone || dmg <= 0) return false;
  m.hp = Math.max(0, m.hp - dmg * (direct ? 1 : .45));
  if (m.hp <= 0) {
    m.gone = true;
    return true;
  }
  return false;
}
