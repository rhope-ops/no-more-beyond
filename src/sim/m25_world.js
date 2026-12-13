// Phase A.5 (M2.5) S5 "World events": the game-loop drivers of
// R69 Orbital Bolides and the Precursor Spire, R71 Truce Frontier and Apex pivot, R89 Abyssal vents,
// R90 Rift quakes and Storm steering, and R78 Rogue Visitor spawn. The rules live in m25_coop_avatar.js,
// m25_engines.js and system/patrol.js; this mixin calls them from NMBEngine._tickM25 (1 Hz passes),
// the window end (economy.js), the rival policy (combat.js), the quarry dig (probes.js), the Phage
// injection (m25_engines.js) and the space tick (system/patrol.js). Player = faction 0.
// Inert flag-off: every entry point needs m25.world, which only _initM25Subsystems creates.
// Zero per-tick allocation (state in m25.world typed arrays; events allocate only when they happen).

import { GAME } from '../catalog.js';
import { M25_FLOW_W, M25_FLOW_H, M25_FLOW_CELLS, M25_SEA_LEVEL, worldToFlowCell, initM25WorldState, M25_WORLD_BOLIDE_MAX, M25_WORLD_RIFT_MAX } from './m25.js';
import { CELLFX_QUARRY_COVER } from './m25_presence.js';
import {
  resolveBolideImpact, advancePrecursorSpireDecode, updateTruceFrontier, triggerRiftSeismicQuake, attemptStormSteering
} from './m25_coop_avatar.js';
import { harvestAbyssalVent } from './m25_engines.js';
import { CHAIN_MAX_SLOTS } from './m25_chains.js';
import { startSitedTrial, abortTrialAtSector, evaluateSitedTrialAt } from './m4.js';

const FAC_COUNT = new Uint16Array(32); // per-faction probe counts of one grid scan (reused)
const STORM_DRIFT = 0.015; // events.js local storm drift (world units per s, +x)

// Deterministic 32-bit hash (no engine RNG stream is consumed, so flag-on streams keep their order).
function worldHash32(a, b) {
  let h = (Math.imul((a | 0) ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul((b | 0) + 0x632BE5AB, 0xC2B2AE35)) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7FEB352D) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x846CA68B) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

function cellX(c) { return (((c % M25_FLOW_W) + 0.5) / M25_FLOW_W) * 2.0 - 1.0; }
function cellY(c) { return ((((c / M25_FLOW_W) | 0) + 0.5) / M25_FLOW_H) * 1.70 - 0.85; }

// Wrapped world distance squared (x wraps at +-1).
function worldDist2(ax, ay, bx, by) {
  let dx = ax - bx;
  if (dx > 1.0) dx -= 2.0;
  else if (dx < -1.0) dx += 2.0;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

// Geo grid index of a flow cell centre (the sample resolveBolideImpact and excavateQuarryCell use).
function geoIdx(engine, c) {
  const geoW = engine._geoW || 256;
  const geoH = engine._geoH || 192;
  const fx = c % M25_FLOW_W;
  const fy = (c / M25_FLOW_W) | 0;
  return Math.min(geoH - 1, fy * 4 + 2) * geoW + Math.min(geoW - 1, fx * 4 + 2);
}

export const m25WorldMethods = {
  // Called by _initM25Subsystems (state.js) after the world, the vents and the mass ledgers exist.
  _m25WorldInit() {
    const m = this.m25;
    if (!m || !m.enabled || !m.coop) return;
    const w = m.world = initM25WorldState();
    const cfg = GAME.m25Config;
    const seed = this.seed | 0;
    // R69 Precursor Spire: 1 per world on a seeded dry land cell away from every Core, hidden in fog
    let best = -1;
    let bestHidden = -1;
    const start = worldHash32(seed, 0x5917E) % M25_FLOW_CELLS;
    for (let k = 0; k < M25_FLOW_CELLS; k++) {
      const c = (start + Math.imul(k, 1031)) % M25_FLOW_CELLS; // 1031 is prime to 3072: visits every cell
      const x = cellX(c), y = cellY(c);
      if (!this._isDryLandPos(x, y, 0.02, 0.44) || this._m25NearCore(x, y, cfg.spireCoreClear)) continue;
      if (best < 0) best = c;
      if (!this.isRevealed(x, y)) { bestHidden = c; break; }
    }
    const sc = bestHidden >= 0 ? bestHidden : (best >= 0 ? best : 0);
    m.coop.spireCell = sc;
    w.spireX = cellX(sc);
    w.spireY = cellY(sc);
    // R90 rifts: land thermal vents away from every Core (vent 0 sits in the opening basin)
    const vents = this.vents || [];
    const want = Math.min(M25_WORLD_RIFT_MAX, cfg.riftCount | 0);
    const nv = vents.length;
    const off = nv > 1 ? worldHash32(seed, 0x21F7) % (nv - 1) : 0;
    for (let k = 0; k < nv - 1 && w.riftCount < want; k++) {
      const vt = vents[1 + ((off + k) % (nv - 1))];
      if (!vt || this._m25NearCore(vt.x, vt.y, cfg.riftCoreClear)) continue;
      const c = worldToFlowCell(vt.x, vt.y);
      let dup = false;
      for (let r = 0; r < w.riftCount; r++) if (w.riftCell[r] === c) { dup = true; break; }
      if (dup) continue;
      w.riftCell[w.riftCount++] = c;
    }
    this._m25WorldSeedThermal();
    // R78 Rogue Visitor: seeded spawn time after space unlock (late 2a)
    const span = Math.max(0, cfg.visitorMaxSec - cfg.visitorMinSec);
    w.visitorAtSec = cfg.visitorMinSec + (span > 0 ? worldHash32(seed, 0x7151) % (span + 1) : 0);
  },

  // R90: finite thermalMu of each rift, from the output of its vent (P6: a fixed budget, never refilled).
  _m25WorldSeedThermal() {
    const m = this.m25;
    const w = m && m.world;
    if (!w) return;
    const cfg = GAME.m25Config;
    m.thermalMu.fill(0);
    const vents = this.vents || [];
    for (let r = 0; r < w.riftCount; r++) {
      const c = w.riftCell[r];
      let out = 0;
      for (let v = 0; v < vents.length; v++) {
        if (worldToFlowCell(vents[v].x, vents[v].y) === c) { out = Math.max(out, vents[v].output || 0); }
      }
      m.thermalMu[r] = Math.round(out * cfg.riftThermalMuPerOutput);
    }
  },

  // true when (x, y) is within r of the player Core, a player bivouac or a live rival Core.
  _m25NearCore(x, y, r) {
    const r2 = r * r;
    const bv = this.bivouacs || [];
    for (let b = 0; b < bv.length; b++) if (worldDist2(x, y, bv[b].x, bv[b].y) < r2) return true;
    const rv = this.rivals || [];
    for (let k = 0; k < rv.length; k++) {
      if (rv[k] && rv[k].alive && worldDist2(x, y, rv[k].x, rv[k].y) < r2) return true;
    }
    return false;
  },

  // Count live probes per faction within r of (x, y) into FAC_COUNT (bounded by cap probes looked at).
  _m25CountNear(x, y, r, cap) {
    FAC_COUNT.fill(0);
    const gW = this._gridW, gH = this._gridH;
    const head = this._gridHead, next = this._gridNext;
    if (!head || !next) return;
    const cgx = Math.max(0, Math.min(gW - 1, ((x + 1.0) * 0.5 * gW) | 0));
    const cgy = Math.max(0, Math.min(gH - 1, ((y + 0.85) / 1.70 * gH) | 0));
    const span = Math.max(1, Math.ceil(r * gW * 0.5));
    const spanY = Math.max(1, Math.ceil(r / 1.70 * gH));
    const r2 = r * r;
    let seen = 0;
    for (let oy = -spanY; oy <= spanY && seen < cap; oy++) {
      const ny = cgy + oy;
      if (ny < 0 || ny >= gH) continue;
      for (let ox = -span; ox <= span && seen < cap; ox++) {
        let j = head[ny * gW + (((cgx + ox) % gW) + gW) % gW];
        while (j !== -1 && seen < cap) {
          seen++;
          if (this.alive[j] && worldDist2(this.px[j], this.py[j], x, y) <= r2) {
            const f = this.faction[j];
            if (f < 32) FAC_COUNT[f]++;
          }
          j = next[j];
        }
      }
    }
  },

  // Per-tick driver (from _tickM25). O(1) per tick; the passes run at 1 Hz.
  _tickM25World() {
    const m = this.m25;
    const w = m.world;
    const co = m.coop;
    if (!w || !co) return;
    const cfg = GAME.m25Config;
    const tick = m.tick | 0;
    if (w.bolPhase === 1 && tick >= w.bolEtaTick) this._m25BolideImpact();
    if (tick % cfg.worldEveryTicks !== 0) return;
    if (!w.planned) this._m25PlanBolides();
    if (w.bolPhase === 0 && w.bolNext < w.bolTotal) {
      const win = w.bolWin[w.bolNext];
      if (this.windowNum > win || (this.windowNum === win && this.phaseTime >= w.bolAtSec[w.bolNext] - cfg.bolideTelegraphSec)) {
        this._m25BolideTelegraph();
      }
    }
    this._m25SpirePass();
    this._m25ApexPass();
    this._m25StormPass();
    this._m25VentPass();
  },

  // --- R69 Orbital Bolides ---
  _m25PlanBolides() {
    const m = this.m25;
    const w = m.world;
    const cfg = GAME.m25Config;
    const seed = this.seed | 0;
    const bomb = Array.isArray(m.mutators) && m.mutators.includes('BOMB');
    const base = cfg.bolideMin + (worldHash32(seed, 0xB01D) % (cfg.bolideMax - cfg.bolideMin + 1));
    const n = Math.min(M25_WORLD_BOLIDE_MAX, base * (bomb ? cfg.bolideBombMult : 1));
    const span = cfg.bolideWinMax - cfg.bolideWinMin + 1;
    for (let i = 0; i < n; i++) {
      w.bolWin[i] = cfg.bolideWinMin + (worldHash32(seed, 0xB100 + i) % span);
    }
    // windows ascending (simple insertion sort, n <= 8)
    for (let i = 1; i < n; i++) {
      const v = w.bolWin[i];
      let j = i - 1;
      while (j >= 0 && w.bolWin[j] > v) { w.bolWin[j + 1] = w.bolWin[j]; j--; }
      w.bolWin[j + 1] = v;
    }
    const arr = GAME.pacing.windowByScale;
    for (let i = 0; i < n; i++) {
      const dur = arr[Math.min(arr.length - 1, Math.max(0, w.bolWin[i] - 1))];
      const lo = cfg.bolideTelegraphSec + 10;
      const hi = Math.max(lo, dur - 15);
      w.bolAtSec[i] = lo + (worldHash32(seed, 0xB200 + i) % (hi - lo + 1));
    }
    w.bolTotal = n;
    w.bolNext = 0;
    w.planned = 1;
  },

  // Next candidate impact cell: a deterministic seeded walk; E65 filters (live Cores, ocean, the Spire).
  _m25BolidePickSite() {
    const m = this.m25;
    const w = m.world;
    const cfg = GAME.m25Config;
    const geo = this._geoGrid;
    for (let k = 0; k < cfg.bolideSiteTries; k++) {
      const c = worldHash32(this.seed ^ 0xB07, (w.bolNext << 16) + w.bolTry) % M25_FLOW_CELLS;
      w.bolTry = (w.bolTry + 1) & 0xFFFF;
      if (c === m.coop.spireCell) continue;
      const x = cellX(c), y = cellY(c);
      const h = geo ? geo[geoIdx(this, c)] : 0.1;
      if (h < M25_SEA_LEVEL) continue;
      if (this._m25NearCore(x, y, cfg.bolideCoreClear)) continue;
      return c;
    }
    return -1;
  },

  _m25BolideTelegraph() {
    const m = this.m25;
    const w = m.world;
    const c = this._m25BolidePickSite();
    if (c < 0) return; // no valid site this pass; try again next second
    w.bolPhase = 1;
    w.bolCell = c;
    w.bolX = cellX(c);
    w.bolY = cellY(c);
    w.bolEtaTick = (m.tick | 0) + Math.round(GAME.m25Config.bolideTelegraphSec * 10);
    m.coop.lastBolideCell = c;
    m.coop.lastBolideTick = m.tick | 0;
    this.logEvent(`ORBITAL BOLIDE INBOUND · IMPACT IN ${GAME.m25Config.bolideTelegraphSec}S`, w.bolX, w.bolY);
  },

  _m25BolideImpact() {
    const m = this.m25;
    const w = m.world;
    const cfg = GAME.m25Config;
    // Source rock: the rock (0..7) with the most Exotic + Nevenite mass
    let rock = -1;
    let rockMu = 0;
    for (let r = 0; r < 8; r++) {
      const mu = m.rockMassMu[r * 3 + 1] + m.rockMassMu[r * 3 + 2];
      if (mu > rockMu) { rockMu = mu; rock = r; }
    }
    const on = rock >= 0 && this.orbitalNodes ? this.orbitalNodes[rock] : null;
    const onMu = on ? Math.max(0, Math.floor((on.amount || 0) * 1000)) : 0;
    const deposit = Math.min(cfg.bolideDepositMu, rockMu, onMu);
    if (deposit <= 0 || this.nodes.length > 1398) {
      // P6: no orbital mass left (or no room for a seam): nothing moves, nothing is minted
      w.bolFizzled++;
      this._m25BolideDone();
      this.logEvent('ORBITAL BOLIDE BURNED UP · NO MASS REACHED THE SURFACE', w.bolX, w.bolY);
      return;
    }
    for (let tries = 0; tries < 8; tries++) {
      let res;
      if (this._m25NearCore(w.bolX, w.bolY, cfg.bolideCoreClear)) {
        res = { ok: false, reason: 'core_excluded' };
      } else {
        const nvn0 = m.rockMassMu[rock * 3 + 2];
        const exo0 = m.rockMassMu[rock * 3 + 1];
        const gi = geoIdx(this, w.bolCell);
        const h0 = this._geoGrid ? this._geoGrid[gi] : 0;
        res = resolveBolideImpact(this, w.bolX, w.bolY, rock, deposit);
        if (res.ok) {
          const nvn = nvn0 - m.rockMassMu[rock * 3 + 2];
          const exo = exo0 - m.rockMassMu[rock * 3 + 1];
          on.amount = Math.max(0, on.amount - (nvn + exo) / 1000); // the rock itself loses the same mass
          w.rockInMu += nvn + exo;
          w.lastSeamNvnMu = nvn;
          w.lastSeamExoMu = exo;
          w.lastCraterDepth = h0 - res.floorH;
          if (nvn > 0) this._m25AddSeam(w.bolX, w.bolY, 4, nvn);
          if (exo > 0) this._m25AddSeam(w.bolX, w.bolY, 3, exo);
          this._m25BolideDone();
          this.logEvent('ORBITAL BOLIDE IMPACT · CRATER SEAM EXPOSED', w.bolX, w.bolY);
          return;
        }
      }
      if (res.reason !== 'core_excluded' && res.reason !== 'ocean_excluded' && res.reason !== 'spire_excluded') break;
      // E65: a Core moved under the target (or the site flooded): retarget to the next candidate now
      const c = this._m25BolidePickSite();
      if (c < 0) break;
      w.bolCell = c;
      w.bolX = cellX(c);
      w.bolY = cellY(c);
    }
    // No valid site this second: hold the telegraph one more second
    w.bolEtaTick = (m.tick | 0) + GAME.m25Config.worldEveryTicks;
  },

  _m25BolideDone() {
    const w = this.m25.world;
    w.bolPhase = 0;
    w.bolCell = -1;
    w.bolNext++;
    w.bolTry = 0;
  },

  // A harvestable seam: an ordinary vein node (saved with the quake veins) holding exactly `mu` of tier `tier`.
  _m25AddSeam(x, y, tier, mu) {
    const amt = mu / 1000;
    const size = 1.2;
    const id = this.nodes.length;
    this.nodes.push({
      id, x, y, tier,
      amount: amt,
      maxAmount: amt,
      size,
      maxSlots: Math.max(5, Math.round(3.5 + size * 5.0)),
      chokepoint: true,
      owner: -1,
      contested: false,
      quakeSpawned: true,
      bolideSeam: true
    });
    this._addNodeToGrid(id);
  },

  // --- R69 Precursor Spire (E66) ---
  _m25SpirePass() {
    const m = this.m25;
    const w = m.world;
    const co = m.coop;
    if (co.spireRelicGranted) return;
    const cfg = GAME.m25Config;
    const x = w.spireX, y = w.spireY;
    if (!w.spireRevealed && this.isRevealed(x, y)) {
      w.spireRevealed = 1;
      this.logEvent('PRECURSOR SPIRE SIGHTED · DORMANT SIGNAL', x, y);
    }
    this._m25CountNear(x, y, cfg.spireChoirRadius, cfg.spireScanCap);
    let link = false;
    const lr2 = cfg.spireLinkRadius * cfg.spireLinkRadius;
    const bv = this.bivouacs || [];
    for (let b = 1; b < bv.length && !link; b++) if (worldDist2(x, y, bv[b].x, bv[b].y) <= lr2) link = true;
    const sw = this.m2 && this.m2.swarm;
    if (!link && sw && sw.anX && sw.anFaction) {
      const nN = Math.min(256, sw.anCount | 0);
      for (let u = 0; u < nN && !link; u++) if (sw.anFaction[u] === 0 && worldDist2(x, y, sw.anX[u], sw.anY[u]) <= lr2) link = true;
    }
    const player = w.spireRevealed === 1 && (FAC_COUNT[0] >= cfg.spireChoirMin || link);
    let rivalFac = -1;
    let rivalN = 0;
    for (let f = 1; f < 16; f++) if (FAC_COUNT[f] > rivalN) { rivalN = FAC_COUNT[f]; rivalFac = f; }
    const rival = rivalN >= cfg.spireChoirMin;
    w.spireContested = player && rival ? 1 : 0;
    if (!player && !rival) return;
    w.spireTouched = 1;
    if (player && rival) {
      if (this.m4 && this.m4.enabled) {
        const trials = this.m4.sitedTrials || [];
        const spireTrial = trials.find((t) => t && t.siteKind === 'spire' && t.active !== false);
        if (spireTrial) {
          spireTrial.odds = evaluateSitedTrialAt(this, { x, y, contested: true });
        }
      }
      return; // E66: contested: progress holds on the Spire
    }
    const fac = player ? 0 : rivalFac;
    if (this.m4 && this.m4.enabled) {
      const trials = this.m4.sitedTrials || [];
      let spireTrial = trials.find((t) => t && t.siteKind === 'spire' && t.active !== false);
      if (fac === 0 && !spireTrial) {
        spireTrial = startSitedTrial(this, { id: 'SPIRE-1', siteKind: 'spire', x, y, owner: 0 });
      }
      if (spireTrial) {
        spireTrial.odds = evaluateSitedTrialAt(this, { x, y, contested: false });
        if (fac !== 0 && spireTrial.owner === 0) {
          abortTrialAtSector(this, { trialId: spireTrial.id, x, y, reason: 'captured', owner: 0, raider: fac });
        }
      }
    }
    w.spireAcc += 1000 / (cfg.spireDecodeWindows * this.getWindowDuration());
    const add = Math.floor(w.spireAcc);
    w.spireAcc -= add;
    if (add <= 0) return;
    const res = advancePrecursorSpireDecode(co, fac, add);
    if (res.decoded) {
      w.relicFac = co.spireDecodedBy;
      w.relicSeed = (worldHash32(this.seed | 0, 0x2E11C) & 0x7FFFFFFF) || 1; // seed-unique Relic Schema record
      this.logEvent(fac === 0 ? 'PRECURSOR SPIRE DECODED · RELIC SCHEMA RECOVERED' : 'PRECURSOR SPIRE DECODED BY A RIVAL HIVE', x, y);
    }
  },

  // --- R71 Truce Frontier (E67) ---
  _m25PeacefulRival(fac) {
    const rv = this.rivals || [];
    const list = GAME.m25Config.trucePeacefulSpecies;
    for (let k = 0; k < rv.length; k++) {
      const r = rv[k];
      if (r && r.id === fac) {
        const sp = r.species || r.archetype;
        return Boolean(r.alive && sp && list.includes(sp.id));
      }
    }
    return false;
  },

  // A raid, Phage or siege between the player and rival `fac` (either side): the truce breaks on this tick.
  _m25WorldHostile(fac) {
    const m = this.m25;
    const w = m && m.enabled ? m.world : null;
    if (!w || fac <= 0 || fac >= 16) return;
    const co = m.coop;
    if (w.hostileWin[fac] && co.truceHostileLock[fac] === 2 && !co.truceActive[fac]) return; // already applied
    if (!this._m25PeacefulRival(fac)) return;
    const was = co.truceActive[fac];
    updateTruceFrontier(co, fac, true, 0);
    w.hostileWin[fac] = 1;
    w.peaceWin[fac] = 0;
    if (was) this.logEvent('TRUCE FRONTIER BROKEN · HOSTILITY LOCK 2 WINDOWS');
  },

  // Player probes crowd the rival's border (inside its siege radius): this window is not peaceful.
  _m25WorldCrowd(fac) {
    const m = this.m25;
    const w = m && m.enabled ? m.world : null;
    if (w && fac > 0 && fac < 16) w.crowdWin[fac] = 1;
  },

  // --- R71 Apex pivot (E68) ---
  _m25ApexPass() {
    const m = this.m25;
    const w = m.world;
    const co = m.coop;
    const cfg = GAME.m25Config;
    let leader = w.domShare >= cfg.apexShare ? w.domFac : -1;
    const ch = m.chains;
    if (leader < 0 && ch) {
      let bestLinks = -1;
      for (let c = 0; c < CHAIN_MAX_SLOTS; c++) {
        if (ch.active[c] && ch.linkCount[c] > bestLinks) { bestLinks = ch.linkCount[c]; leader = ch.faction[c]; }
      }
    }
    const active = leader >= 0;
    if (active !== co.apexCoalitionActive || (active && leader !== w.apexFac)) {
      co.apexCoalitionActive = active;
      w.apexFac = leader;
      if (active) this.logEvent(leader === 0 ? 'APEX THREAT · RIVALS PIVOT AGAINST YOUR HIVE' : 'APEX THREAT · RIVALS PIVOT AGAINST A LEADING HIVE');
    }
  },

  _m25FacProbes(fac) {
    if (fac === 0) return typeof this.getLogicalPlayerProbes === 'function' ? this.getLogicalPlayerProbes() : (this.playerProbeCount | 0);
    const rv = this.rivals || [];
    for (let k = 0; k < rv.length; k++) if (rv[k] && rv[k].id === fac) return rv[k].alive ? (rv[k].probes || 0) : 0;
    return 0;
  },

  // Rival raid target choice (combat.js): a weaker rival re-aims its existing raid at the leader's chain anchor
  // (chain-raiding) or the nearest battlefield wreck (wreck-scavenging). No resource or stat is granted (E68).
  _m25WorldApexTarget(rA, cur) {
    const m = this.m25;
    const w = m && m.enabled ? m.world : null;
    if (!w || !m.coop.apexCoalitionActive || w.apexFac < 0 || rA.id === w.apexFac) return cur;
    if ((rA.probes || 0) >= this._m25FacProbes(w.apexFac)) return cur;
    const cfg = GAME.m25Config;
    let bestD2 = cfg.apexRaidRange * cfg.apexRaidRange;
    let tx = 0, ty = 0, kind = 0;
    const ch = m.chains;
    if (ch) {
      for (let c = 0; c < CHAIN_MAX_SLOTS; c++) {
        if (!ch.active[c] || ch.faction[c] !== w.apexFac) continue;
        const d2 = worldDist2(ch.anchorX[c], ch.anchorY[c], rA.x, rA.y);
        if (d2 < bestD2) { bestD2 = d2; tx = ch.anchorX[c]; ty = ch.anchorY[c]; kind = 1; }
      }
    }
    if (kind === 0) {
      const wr = this.wrecks || [];
      for (let k = 0; k < wr.length; k++) {
        const d2 = worldDist2(wr[k].x, wr[k].y, rA.x, rA.y);
        if (d2 < bestD2) { bestD2 = d2; tx = wr[k].x; ty = wr[k].y; kind = 2; }
      }
    }
    if (kind === 0) return cur;
    w.apexRetargets++;
    return kind === 1 ? { x: tx, y: ty, rivalId: w.apexFac, apexKind: 'chain' } : { x: tx, y: ty, apexKind: 'wreck' };
  },

  // --- Window end (economy.js _enterIntrospection, after the convergence shares) ---
  _m25WorldWindowEnd() {
    const m = this.m25;
    const w = m && m.enabled ? m.world : null;
    if (!w) return;
    const co = m.coop;
    const cfg = GAME.m25Config;
    // E66: abandoned decode progress decays <= 10% per window
    if (!co.spireRelicGranted && !w.spireTouched && co.spireProgress > 0) {
      co.spireProgress -= Math.floor(co.spireProgress * cfg.spireDecayPerWindow);
    }
    w.spireTouched = 0;
    // R71 truce: one peaceful window (no raid, no Phage, no border crowding) lets the frontier appear
    const rv = this.rivals || [];
    for (let k = 0; k < rv.length; k++) {
      const r = rv[k];
      const f = r ? r.id : 0;
      if (f <= 0 || f >= 16) continue;
      if (!this._m25PeacefulRival(f)) { co.truceActive[f] = 0; continue; }
      if (w.hostileWin[f] || w.crowdWin[f]) w.peaceWin[f] = 0;
      else if (w.peaceWin[f] < 255) w.peaceWin[f]++;
      const was = co.truceActive[f];
      updateTruceFrontier(co, f, false, w.peaceWin[f]);
      if (!was && co.truceActive[f]) this.logEvent(`TRUCE FRONTIER · ${r.name || 'RIVAL'} HOLDS THE BORDER`, r.x, r.y);
      if (co.truceHostileLock[f] > 0) co.truceHostileLock[f]--;
      w.hostileWin[f] = 0;
      w.crowdWin[f] = 0;
    }
    // R71 dominance share of the window (the R33.2 consolidated mass shares)
    const c = this.m2 && this.m2.convergence;
    if (c) {
      let leadFac = 0;
      let leadShare = c.lastConsolidatedShare || 0;
      const mass = c.rivalWindowMass || {};
      let total = 0;
      let pMass = Math.max(0, c.playerWindowMass || 0);
      for (let k = 0; k < rv.length; k++) {
        const r = rv[k];
        if (!r || !r.alive) continue;
        const rm = Math.max(0, mass[r.id] || 0);
        if (r.disposition === 'vassal' || r.disposition === 'merged') pMass += rm;
        else total += rm;
      }
      total += pMass;
      if (total > 0) {
        for (let k = 0; k < rv.length; k++) {
          const r = rv[k];
          if (!r || !r.alive || r.disposition === 'vassal' || r.disposition === 'merged') continue;
          const sh = Math.max(0, mass[r.id] || 0) / total;
          if (sh > leadShare) { leadShare = sh; leadFac = r.id; }
        }
      }
      w.domFac = leadFac;
      w.domShare = leadShare;
    }
  },

  // --- R90 Rift quake (probes.js _m25ExcavateQuarry, player quarries only) ---
  _m25WorldQuarry(x, y, depth) {
    const m = this.m25;
    const w = m && m.enabled ? m.world : null;
    if (!w || w.riftCount === 0) return;
    const cfg = GAME.m25Config;
    if (depth < cfg.riftQuakeDepth) return;
    const c = worldToFlowCell(x, y);
    let ri = -1;
    for (let r = 0; r < w.riftCount; r++) if (w.riftCell[r] === c) { ri = r; break; }
    if (ri < 0) return;
    const co = m.coop;
    if (co.riftQuakeWindow[ri] === this.windowNum) return; // P5: <= 1 quake per rift per window
    const isCore = this._m25NearCore(cellX(c), cellY(c), cfg.riftCoreClear);
    const res = triggerRiftSeismicQuake(this, ri, this.windowNum, c, isCore);
    if (!res.ok) return;
    w.quakes++;
    w.thermalTapMu += res.energyMu;
    this.energy += res.energyMu / 1000; // the siphon taps the debited thermal Energy (none minted)
    // Bounded quake: cells within radiusCells subside (clamped h >= -0.042) and rival quarry cover cracks;
    // cells near any live Core are untouched (E91)
    const pr = m.presence;
    const geo = this._geoGrid;
    const rc = res.radiusCells | 0;
    const cx0 = c % M25_FLOW_W;
    const cy0 = (c / M25_FLOW_W) | 0;
    const core = this.bivouacs && this.bivouacs[0];
    let cracked = 0;
    for (let dy = -rc; dy <= rc; dy++) {
      const fy = cy0 + dy;
      if (fy < 0 || fy >= M25_FLOW_H) continue;
      for (let dx = -rc; dx <= rc; dx++) {
        const cc = fy * M25_FLOW_W + (((cx0 + dx) % M25_FLOW_W) + M25_FLOW_W) % M25_FLOW_W;
        const qx = cellX(cc), qy = cellY(cc);
        if (this._m25NearCore(qx, qy, cfg.riftCoreClear)) continue;
        if (geo) {
          const gi = geoIdx(this, cc);
          const h = geo[gi];
          if (h > cfg.riftHMin) geo[gi] = Math.max(cfg.riftHMin, h - cfg.riftSubsideH);
        }
        if (pr && pr.quarryDepth[cc] > 0 && (pr.cellFx[cc] & CELLFX_QUARRY_COVER) && core && this._m25NearestCoreIsRival(qx, qy, core)) {
          pr.cellFx[cc] &= ~CELLFX_QUARRY_COVER;
          cracked++;
        }
      }
    }
    this.logEvent(cracked > 0 ? `SEISMIC QUAKE · RIFT SIPHON · ${cracked} RIVAL QUARRIES CRACKED` : 'SEISMIC QUAKE · RIFT SIPHON TAPPED', cellX(c), cellY(c));
  },

  _m25NearestCoreIsRival(x, y, core) {
    const dp = worldDist2(x, y, core.x, core.y);
    const rv = this.rivals || [];
    for (let k = 0; k < rv.length; k++) {
      if (rv[k] && rv[k].alive && worldDist2(x, y, rv[k].x, rv[k].y) < dp) return true;
    }
    return false;
  },

  // --- R90 Storm steering (E92) ---
  _m25StormPass() {
    const m = this.m25;
    const w = m.world;
    const ls = this.weather && this.weather.localStorm;
    if (!ls || !ls.active) { w.stormPinSec = 0; return; }
    const cfg = GAME.m25Config;
    if (ls !== w.stormRef) { w.stormRef = ls; w.stormSeq++; w.stormPinSec = 0; }
    // E92 pin clock: seconds the storm centre sits within 0.15 of a rival Core
    const rv = this.rivals || [];
    const pin2 = cfg.stormPinRadius * cfg.stormPinRadius;
    let pinned = false;
    for (let k = 0; k < rv.length && !pinned; k++) if (rv[k] && rv[k].alive && worldDist2(ls.x, ls.y, rv[k].x, rv[k].y) < pin2) pinned = true;
    w.stormPinSec = pinned ? w.stormPinSec + 1 : 0;
    // Does the track head into a friendly nursery (a player bivouac ahead of the storm, inside its band)?
    const bv = this.bivouacs || [];
    const ahead = Math.max(0, ls.timer || 0) * STORM_DRIFT + ls.r;
    let nb = -1;
    let nbDx = 1e9;
    for (let b = 0; b < bv.length; b++) {
      let dx = bv[b].x - ls.x;
      if (dx > 1.0) dx -= 2.0;
      else if (dx < -1.0) dx += 2.0;
      if (dx < -ls.r * 0.5 || dx > ahead || Math.abs(bv[b].y - ls.y) > ls.r) continue;
      if (b === 0) { nb = 0; break; }
      if (dx < nbDx) { nbDx = dx; nb = b; }
    }
    if (nb < 0) return;
    // Steering array: a player Biofilm plate (artery node) or a player relay near the storm centre
    const sr2 = cfg.stormSteerRange * cfg.stormSteerRange;
    let arr = false;
    for (let b = 1; b < bv.length && !arr; b++) if (worldDist2(ls.x, ls.y, bv[b].x, bv[b].y) <= sr2) arr = true;
    const sw = this.m2 && this.m2.swarm;
    const pr = m.presence;
    if (!arr && sw && sw.anX && pr) {
      const nN = Math.min(256, sw.anCount | 0);
      for (let u = 0; u < nN && !arr; u++) {
        if (pr.anPlate[u] > 0 && sw.anFaction[u] === 0 && worldDist2(ls.x, ls.y, sw.anX[u], sw.anY[u]) <= sr2) arr = true;
      }
    }
    if (!arr) return;
    const dir = ls.y >= bv[nb].y ? 1 : -1; // push the track away from the nursery
    const tSec = Math.max(0, ls.timer || 0);
    const vx = STORM_DRIFT;
    const vy = dir * cfg.stormSteerSpeed;
    const v2 = vx * vx + vy * vy;
    let tgt2 = 1e9;
    for (let k = 0; k < rv.length; k++) {
      if (!rv[k] || !rv[k].alive) continue;
      let rx = rv[k].x - ls.x;
      if (rx > 1.0) rx -= 2.0; else if (rx < -1.0) rx += 2.0;
      const ry = rv[k].y - ls.y;
      const tc = v2 > 1e-12 ? Math.max(0, Math.min(tSec, (rx * vx + ry * vy) / v2)) : 0;
      const dx = rx - vx * tc, dy = ry - vy * tc;
      const d2 = dx * dx + dy * dy;
      if (d2 < tgt2) tgt2 = d2;
    }
    const res = attemptStormSteering(m.coop, w.stormSeq & 15, m.tick | 0, Math.sqrt(tgt2), w.stormPinSec);
    if (!res.ok) return;
    ls.steerVy = dir * cfg.stormSteerSpeed; // events.js moves the storm across its track
    w.steers++;
    this.logEvent('STORM STEERED · TRACK DEFLECTED FROM THE NURSERY', ls.x, ls.y);
  },

  // --- R89 Abyssal vents (E90): player probes on a vent harvest its finite crust-debited trace ---
  _m25VentPass() {
    const m = this.m25;
    const w = m.world;
    const eng = m.engines;
    const n = eng ? eng.ventCount | 0 : 0;
    if (n <= 0) return; // E90 dry seed
    const cfg = GAME.m25Config;
    const per = Math.min(4, n);
    for (let k = 0; k < per; k++) {
      const v = (w.ventCursor + k) % n;
      if (m.ventMu[v] <= 0) continue;
      const c = eng.ventCells[v];
      this._m25CountNear(cellX(c), cellY(c), cfg.ventHarvestRadius, 128);
      const pn = Math.min(cfg.ventHarvestMaxProbes, FAC_COUNT[0]);
      if (pn <= 0) continue;
      const take = harvestAbyssalVent(this, v, pn * cfg.ventHarvestMuPerProbe * (n / per));
      if (take > 0) {
        this.resources.rare += take / 1000;
        w.ventHarvestMu += take;
      }
    }
    w.ventCursor = (w.ventCursor + per) % n;
  },

  // --- R78 Rogue Visitor (system/patrol.js _tickCosmicHazards) ---
  _m25WorldSpaceTick(dt) {
    const m = this.m25;
    const w = m && m.enabled ? m.world : null;
    const sp = this.space;
    if (!w || !sp || !sp.unlocked) return;
    w.spaceSec += dt;
    const rv = sp.rogueVisitor;
    if (!w.visitorSpawned && rv && rv.state === 'dormant' && w.spaceSec >= w.visitorAtSec) {
      w.visitorSpawned = 1;
      this.spawnRogueVisitor();
    }
  }
};
