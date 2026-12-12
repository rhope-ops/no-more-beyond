// Phase B Wave B0 — Zero-GC LUT Keplerian Orbits, Solar Occlusion & Hohmann Windows (R37, A23)
// Zero circular imports: depends ONLY on catalog.js.

import { GAME } from '../../catalog.js';

const ORBIT_TWO_PI = Math.PI * 2;
const LUT_SIZE = GAME.space?.orbitLutSize || 1024;
const LUT_MASK = LUT_SIZE - 1;
const RAD_TO_LUT = LUT_SIZE / ORBIT_TWO_PI;

export const ORBIT_SIN_LUT = new Float32Array(LUT_SIZE);
export const ORBIT_COS_LUT = new Float32Array(LUT_SIZE);

for (let i = 0; i < LUT_SIZE; i++) {
  const a = (i / LUT_SIZE) * ORBIT_TWO_PI;
  ORBIT_SIN_LUT[i] = Math.sin(a);
  ORBIT_COS_LUT[i] = Math.cos(a);
}

function lutSin(rad) {
  const idx = (Math.floor(rad * RAD_TO_LUT) & LUT_MASK);
  return ORBIT_SIN_LUT[idx];
}

function lutCos(rad) {
  const idx = (Math.floor(rad * RAD_TO_LUT) & LUT_MASK);
  return ORBIT_COS_LUT[idx];
}

function wrapPi(rad) {
  let a = rad % ORBIT_TWO_PI;
  if (a > Math.PI) a -= ORBIT_TWO_PI;
  else if (a < -Math.PI) a += ORBIT_TWO_PI;
  return a;
}

/**
 * Evaluates 2nd-order eccentric-anomaly Keplerian ellipse via 1024-entry LUT.
 * Zero Math.pow, zero Math.sin/Math.cos, zero GC when outBuf is supplied.
 */
export function sampleOrbitPos(body, simTime, outBuf) {
  const t = Number.isFinite(simTime) ? simTime : 0;
  const M = body.phase0 + body.omega * t;
  const e = body.ecc || 0;
  const sinM = lutSin(M);
  const sin2M = lutSin(M * 2);
  const E = M + e * sinM + 0.5 * e * e * sin2M;

  const cosE = lutCos(E);
  const sinE = lutSin(E);
  const a = body.orbitR;
  const b = body.semiMinor !== undefined ? body.semiMinor : a * Math.sqrt(Math.max(0.01, 1 - e * e));

  const lx = a * (cosE - e);
  const ly = b * sinE;

  const cArg = body.cosArgP !== undefined ? body.cosArgP : 1;
  const sArg = body.sinArgP !== undefined ? body.sinArgP : 0;

  const x = lx * cArg - ly * sArg;
  const y = lx * sArg + ly * cArg;

  // Tangent velocity approximation (dE/dt ~= omega / (1 - e*cosE))
  const denom = Math.max(0.25, 1 - e * cosE);
  const dEdt = body.omega / denom;
  const vlx = -a * sinE * dEdt;
  const vly = b * cosE * dEdt;
  const vx = vlx * cArg - vly * sArg;
  const vy = vlx * sArg + vly * cArg;

  if (outBuf) {
    outBuf.x = x;
    outBuf.y = y;
    outBuf.vx = vx;
    outBuf.vy = vy;
    return outBuf;
  }
  return { x, y, vx, vy };
}

/**
 * Exact point-to-segment distance test from central Star (0, 0) to line segment A -> B.
 */
export function isSolarOccluded(ax, ay, bx, by, starRadius) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-12) return false;
  let t = -(ax * dx + ay * dy) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const px = ax + t * dx;
  const py = ay + t * dy;
  return (px * px + py * py) < (starRadius * starRadius);
}

/**
 * Computes Hohmann transfer phase window between bodyA and bodyB at simTime.
 * Uses x * Math.sqrt(x) (zero Math.pow).
 */
export function computeHohmannWindow(bodyA, bodyB, simTime) {
  const t = Number.isFinite(simTime) ? simTime : 0;
  const rA = Math.max(0.05, bodyA.orbitR || 0.34);
  const rB = Math.max(0.05, bodyB.orbitR || 0.50);
  const angA = bodyA.phase0 + bodyA.omega * t;
  const angB = bodyB.phase0 + bodyB.omega * t;

  const ratio = (rA + rB) / (2 * rB);
  const idealLead = Math.PI * (1 - ratio * Math.sqrt(ratio));
  const actualDiff = wrapPi(angB - angA);
  const deltaRad = wrapPi(actualDiff - idealLead);
  const absDelta = Math.abs(deltaRad);

  const openThreshold = 0.26; // ~15 deg
  const open = absDelta <= openThreshold;
  const synOmega = Math.abs((bodyA.omega || 0) - (bodyB.omega || 0));
  let nextWindowSec = 0;
  if (!open) {
    const remainRad = Math.max(0, absDelta - openThreshold);
    nextWindowSec = synOmega > 1e-6 ? remainRad / synOmega : 0;
  }
  const dvMult = 1.0 + Math.min(2.5, (absDelta / Math.PI) * 1.8);

  return { open, deltaRad, nextWindowSec, dvMult };
}

const _orbitScratch = { x: 0, y: 0, vx: 0, vy: 0 };

/**
 * R78: Deterministic hyperbolic flyby position for the Rogue Interstellar Visitor.
 * Zero Math.pow, zero GC when outBuf is supplied.
 */
export function computeHyperbolicPos(vis, elapsedSec, outBuf) {
  const dur = Math.max(1, vis && Number.isFinite(vis.durationSec) ? vis.durationSec : 600);
  const u = Math.max(0, Math.min(1, (Number.isFinite(elapsedSec) ? elapsedSec : 0) / dur));
  // Parameter s in [-1, 1] curving around perihelion near (0.28, 0.36)
  const s = u * 2.0 - 1.0;
  const x = s * 1.40;
  const y = 0.34 + 0.56 * Math.sqrt(1.0 + s * s * 2.2) - 0.56;
  const vx = 2.80 / dur;
  const vy = (0.56 * 2.2 * s / Math.sqrt(1.0 + s * s * 2.2)) * (2.0 / dur);
  if (outBuf) {
    outBuf.x = x;
    outBuf.y = y;
    outBuf.vx = vx;
    outBuf.vy = vy;
    return outBuf;
  }
  return { x, y, vx, vy };
}

export const spaceOrbitMethods = {
  _tickSpaceOrbits(_dt) {
    const sp = this.space;
    if (!sp || !sp.bodies || sp.bodies.length === 0) return;
    if (sp.ngCycle === 0 && this.m25?.ngPlus?.cycle > 0 && typeof this.syncSpaceNgPlusFromM25 === 'function') {
      this.syncSpaceNgPlusFromM25();
    }
    const bodies = sp.bodies;
    const len = Math.min(bodies.length, sp.bodyX.length);
    const t = this.totalTime || 0;
    const bx = sp.bodyX;
    const by = sp.bodyY;
    const bvx = sp.bodyVx;
    const bvy = sp.bodyVy;
    const bOcc = sp.bodyOccluded;

    for (let i = 0; i < len; i++) {
      sampleOrbitPos(bodies[i], t, _orbitScratch);
      bx[i] = _orbitScratch.x;
      by[i] = _orbitScratch.y;
      bvx[i] = _orbitScratch.vx;
      bvy[i] = _orbitScratch.vy;
    }

    // R83: Binary Twin-Terminator companion star orbit & uSun2 normalized vector
    if (sp.binarySun && sp.star2 && sp.star2.active) {
      const ang = (sp.star2.phase0 || 0) + (sp.star2.omega || 0.22) * t;
      const r2 = sp.star2.orbitR || 0.12;
      const sx2 = lutCos(ang) * r2;
      const sy2 = lutSin(ang) * r2;
      sp.star2.x = sx2;
      sp.star2.y = sy2;
      if (Array.isArray(sp.uSun2)) {
        const inv = 1.0 / Math.hypot(sx2, sy2, 0.35);
        sp.uSun2[0] = sx2 * inv;
        sp.uSun2[1] = sy2 * inv;
        sp.uSun2[2] = 0.35 * inv;
      }
    }

    const hx = bx[0];
    const hy = by[0];
    const occR = sp.star ? sp.star.occludeRadius : GAME.space.starRadius;
    bOcc[0] = 0;
    bodies[0].occluded = false;
    for (let i = 1; i < len; i++) {
      const occ = isSolarOccluded(hx, hy, bx[i], by[i], occR);
      bOcc[i] = occ ? 1 : 0;
      bodies[i].occluded = occ;
    }
  }
};
