// M2.5 M4 (Wave A5.3d) R73 Spatial Acoustic Ecology: pure parameter mapping.
// It reads engine and camera state and returns finite audio parameters and rate-limited cues.
// src/audio.js plays them inside its existing <= 14 SFX voice cap and 30 ms gain ramps.
import { GAME } from '../catalog.js';
import { worldToFlowCell } from '../sim/m25.js';
import { CHAIN_SLING_CHARGE_SEC } from '../sim/m25_chains.js';
import { ASM_SLOTS_PER_FAC, ASM_GATHER } from '../sim/m25_coop_avatar.js';

const fin = (v, fb = 0) => (Number.isFinite(v) ? v : fb);
const clamp01 = (v) => Math.max(0, Math.min(1, fin(v)));

export function createAcousticTracker() {
  return { overtoneT: 0, quarryT: 0, tensionT: 0, quorumT: 0, lastLaunchTick: -1, lastQuorumHave: 0, lastDepth: 0 };
}

// Pan in [-1, 1] from the world x of a sound relative to the camera.
export function panFor(wx, camX) {
  let dx = fin(wx) - fin(camX);
  if (dx > 1) dx -= 2;
  else if (dx < -1) dx += 2;
  return Math.max(-1, Math.min(1, dx * 2.5));
}

export function quarryChimeHz(depth) {
  const d = Math.max(0, Math.min(15, fin(depth) | 0));
  return GAME.m25Ux.acoustics.quarryBaseHz * Math.pow(2, -d / 15);
}

export function tensionChordHz(frac) {
  const semis = Math.round(clamp01(frac) * GAME.m25Ux.acoustics.tensionMaxSemis);
  const root = 220 * Math.pow(2, semis / 12);
  return [root, root * Math.pow(2, 4 / 12), root * Math.pow(2, 7 / 12)];
}

// view: { camX, camY, zoom }. Returns { wetMult, fcFocus, cues[], stopTension }.
export function stepAcoustics(tr, engine, view, dt) {
  const a = GAME.m25Ux.acoustics;
  const d = Math.max(0, Math.min(0.25, fin(dt)));
  const out = { wetMult: 1, fcFocus: 0, cues: [], stopTension: false };
  const m = engine && engine.m25;
  if (!tr || !m || !m.enabled) return out;
  tr.overtoneT = Math.max(0, tr.overtoneT - d);
  tr.quarryT = Math.max(0, tr.quarryT - d);
  tr.tensionT = Math.max(0, tr.tensionT - d);
  tr.quorumT = Math.max(0, tr.quorumT - d);
  const camX = fin(view && view.camX);
  const camY = fin(view && view.camY);
  const zoom = fin(view && view.zoom, 1);

  // Focal Coherence: a focused hive is a dry, close room with a high overtone.
  const pres = m.presence;
  if (pres && pres.fcActive && pres.fcActive[0]) {
    const r = fin(pres.fcRadius[0], 0.11);
    out.fcFocus = clamp01(1 - (r - 0.05) / 0.25);
    if (tr.overtoneT <= 0 && out.fcFocus > 0.05) {
      tr.overtoneT = a.overtoneEverySec;
      out.cues.push({ kind: 'overtone', freq: 880 + 440 * out.fcFocus, gain: 0.018 + 0.02 * out.fcFocus, dur: 0.9, pan: 0 });
    }
  }
  out.wetMult = 1 - a.fcWetCut * out.fcFocus;

  // Quarry strata: a chime that falls one step per depth level under the camera (surface zoom only).
  if (pres && pres.quarryDepth && zoom < GAME.m25Ux.lod.regionZoom) {
    const depth = pres.quarryDepth[worldToFlowCell(camX, camY)] | 0;
    if (depth > 0 && tr.quarryT <= 0) {
      tr.quarryT = a.quarryChimeEverySec * (depth === tr.lastDepth ? 4 : 1);
      out.cues.push({ kind: 'quarry', freq: quarryChimeHz(depth), gain: 0.02, dur: 0.22, pan: 0, depth });
    }
    tr.lastDepth = depth;
  }

  // Living Chain: a rising chord while the player chain charges; silence on launch, then one release sweep.
  const ch = m.chains;
  if (ch) {
    const ev = ch.lastLaunchEvent;
    if (ev && ev.faction === 0 && ev.tick !== tr.lastLaunchTick) {
      tr.lastLaunchTick = ev.tick;
      out.stopTension = true;
      out.cues.push({ kind: 'release', freq: 880, endFreq: 180, gain: 0.05, dur: 0.6, pan: panFor(ch.anchorX[ev.chainId], camX) });
    } else {
      for (let s = 0; s < ch.active.length; s++) {
        if (!ch.active[s] || ch.faction[s] !== 0 || !ch.slingCharging[s]) continue;
        if (tr.tensionT > 0) break;
        tr.tensionT = a.tensionEverySec;
        const frac = clamp01(fin(ch.slingChargeT[s]) / CHAIN_SLING_CHARGE_SEC);
        const hz = tensionChordHz(frac);
        out.cues.push({ kind: 'tension', freq: hz[0], chord: hz, gain: 0.012 + 0.02 * frac, dur: a.tensionEverySec + 0.1, pan: panFor(ch.anchorX[s], camX) });
        break;
      }
    }
  }

  // MK-II Quorum Call: a soft blip when a helper joins the player's open assembly (<= 2 per second).
  const coop = m.coop;
  if (coop) {
    let have = 0;
    for (let s = 0; s < ASM_SLOTS_PER_FAC; s++) if (coop.asmState[s] === ASM_GATHER) have += coop.asmHave[s];
    if (have > tr.lastQuorumHave && tr.quorumT <= 0) {
      tr.quorumT = a.quorumEverySec;
      out.cues.push({ kind: 'quorum', freq: 660, gain: 0.02, dur: 0.12, pan: 0 });
    }
    tr.lastQuorumHave = have;
  }
  for (const c of out.cues) {
    c.freq = Math.max(20, Math.min(18000, fin(c.freq, 440)));
    c.gain = Math.max(0, Math.min(0.2, fin(c.gain)));
    c.pan = Math.max(-1, Math.min(1, fin(c.pan)));
  }
  out.wetMult = Math.max(0.1, Math.min(1, fin(out.wetMult, 1)));
  return out;
}
