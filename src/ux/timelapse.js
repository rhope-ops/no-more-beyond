// M2.5 M4 (Wave A5.3d) R72 History Time-Lapse: RLE snapshots of the 64x48 uTerrTex owner map (E69).
// Pure module: no DOM, no WebGL, no Math.random. Node imports it for tests.
import { GAME } from '../catalog.js';

export const TL_W = 64;
export const TL_H = 48;
export const TL_CELLS = TL_W * TL_H; // 3072
export const TL_NONE = 0xFF;

// Pack one RG8 uTerrTex texel (R = owner | 0x80 truce, G = strength 0..255) into one byte:
// bits 0-3 faction, bits 4-5 strength level (0..3), bit 7 truce; 0xFF = no owner.
export function packTerrCell(ownerByte, strengthByte) {
  const owner = ownerByte & 0xFF;
  if (owner === 0xFF) return TL_NONE;
  const fac = owner & 0x0F;
  const truce = (owner & 0x80) ? 0x80 : 0;
  const lvl = Math.max(0, Math.min(3, (strengthByte & 0xFF) >> 6));
  return truce | (lvl << 4) | fac;
}

export function unpackTerrCell(b) {
  if (b === TL_NONE) return { owner: -1, level: 0, truce: false };
  return { owner: b & 0x0F, level: (b >> 4) & 3, truce: Boolean(b & 0x80) };
}

// RLE: [count 1..255, value] pairs. Input is a Uint8Array of TL_CELLS packed bytes.
export function rleEncode(bytes) {
  const n = bytes.length;
  const out = new Uint8Array(n * 2);
  let o = 0;
  let i = 0;
  while (i < n) {
    const v = bytes[i];
    let run = 1;
    while (i + run < n && run < 255 && bytes[i + run] === v) run++;
    out[o++] = run;
    out[o++] = v;
    i += run;
  }
  return out.slice(0, o);
}

export function rleDecode(rle, outLen = TL_CELLS, out = null) {
  const dst = (out && out.length === outLen) ? out : new Uint8Array(outLen);
  let o = 0;
  for (let i = 0; i + 1 < rle.length && o < outLen; i += 2) {
    const run = rle[i];
    const v = rle[i + 1];
    const end = Math.min(outLen, o + run);
    for (; o < end; o++) dst[o] = v;
  }
  for (; o < outLen; o++) dst[o] = TL_NONE;
  return dst;
}

// Build a packed snapshot from engine.m25.terrTex (RG8, 6144 bytes). Returns null when no texture exists.
export function packTerrTex(terrTex, scratch = null) {
  if (!terrTex || terrTex.length < TL_CELLS * 2) return null;
  const packed = (scratch && scratch.length === TL_CELLS) ? scratch : new Uint8Array(TL_CELLS);
  for (let c = 0; c < TL_CELLS; c++) {
    packed[c] = packTerrCell(terrTex[c << 1], terrTex[(c << 1) + 1]);
  }
  return packed;
}

export function createHistoryRing(opts = {}) {
  const cfg = GAME.m25Ux.timelapse;
  return {
    capBytes: Number.isFinite(opts.capBytes) ? opts.capBytes : cfg.capBytes,
    maxFrames: Number.isFinite(opts.maxFrames) ? opts.maxFrames : cfg.maxFrames,
    everySec: Number.isFinite(opts.everySec) ? opts.everySec : cfg.snapshotEverySec,
    frames: [], // { t, rle }
    totalBytes: 0,
    nextT: 0,
    decimations: 0,
    scratch: new Uint8Array(TL_CELLS)
  };
}

// E69: drop every second frame of the older part (stride 2x), always keep the first and the last frame.
export function decimateHistory(ring) {
  const f = ring.frames;
  if (f.length <= 2) return false;
  const kept = [f[0]];
  for (let i = 1; i < f.length - 1; i++) {
    if (i % 2 === 0) kept.push(f[i]);
  }
  kept.push(f[f.length - 1]);
  ring.frames = kept;
  let bytes = 0;
  for (let i = 0; i < kept.length; i++) bytes += kept[i].rle.length;
  ring.totalBytes = bytes;
  ring.decimations++;
  return true;
}

export function pushHistoryFrame(ring, t, packedBytes) {
  if (!ring || !packedBytes || !Number.isFinite(t)) return false;
  const rle = rleEncode(packedBytes);
  ring.frames.push({ t, rle });
  ring.totalBytes += rle.length;
  let guard = 0;
  while ((ring.totalBytes > ring.capBytes || ring.frames.length > ring.maxFrames) && guard++ < 32) {
    if (!decimateHistory(ring)) break;
  }
  return true;
}

// Sample on sim time: one frame every `everySec` seconds of engine.totalTime.
export function maybeSnapshot(ring, simTime, terrTex) {
  if (!ring || !Number.isFinite(simTime)) return false;
  if (simTime + 1e-9 < ring.nextT) return false;
  const packed = packTerrTex(terrTex, ring.scratch);
  if (!packed) return false;
  pushHistoryFrame(ring, simTime, packed);
  ring.nextT = (Math.floor(simTime / ring.everySec) + 1) * ring.everySec;
  return true;
}

// 10-second playback: map elapsed real seconds to a frame index (0 frames -> -1; never NaN).
export function timelapseFrameAt(frameCount, elapsedSec, playSec = GAME.m25Ux.timelapse.playSec) {
  if (!(frameCount > 0)) return -1;
  const dur = playSec > 0 ? playSec : 10;
  const u = Math.max(0, Math.min(1, (Number.isFinite(elapsedSec) ? elapsedSec : 0) / dur));
  return Math.min(frameCount - 1, Math.floor(u * frameCount));
}

export function historyBytes(ring) {
  return ring ? ring.totalBytes : 0;
}
