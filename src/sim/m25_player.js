// Phase A.5 (M2.5) S2 "Player core": the input side and the game-loop drivers of
// R47 Focal Coherence, R48 Quorum Call (cooperative assembly), R49 Avatar and R55 Living Chains.
// The rules live in m25_presence.js, m25_coop_avatar.js and m25_chains.js; this mixin calls them from
// player input (src/main.js radial menu) and from NMBEngine._tickM25. Player = faction 0.
// Zero per-tick allocation in the drivers (typed arrays in m25.player; events allocate only when they happen).

import { GAME } from '../catalog.js';
import { M25_FLOW_W, M25_FLOW_H, M25_FLOW_CELLS, worldToFlowCell, initM25PlayerState } from './m25.js';
import { CELLFX_FC, CELLFX_AVATAR } from './m25_presence.js';
import {
  ASM_SLOTS_PER_FAC, ASM_FREE, ASM_GATHER, ASM_ASSEMBLE, ASM_SEED, AVATAR_ASPECTS,
  openCooperativeAssembly, contributeAssemblyHelper, resolveAssemblyTimeout,
  scoreAvatarImprint, getAvatarMemoryLock, reabsorbAvatar
} from './m25_coop_avatar.js';
import { CHAIN_MAX_SLOTS, CHAIN_MAX_LINKS, createLivingChain, attachProbeToChain, triggerWhipSling, BIT_AIRBORNE, BIT_CHAIN } from './m25_chains.js'; // swarm64k packed word bits (swarm64k.js layout)
import { CAT_COLLECTOR, OUT_NORMAL, OUT_ANOMALY } from './state.js';

const KIND_PROBE = 0;
const KIND_AVATAR = 2;
const CELL_W = 2.0 / M25_FLOW_W;
const CELL_H = 1.70 / M25_FLOW_H;
const RES_IDS = ['common', 'uncommon', 'rare', 'exotic', 'nevenite'];

// Wrapped world distance squared (x wraps at +-1, as in the doctrine field).
function dist2(ax, ay, bx, by) {
  let dx = ax - bx;
  if (dx > 1.0) dx -= 2.0;
  else if (dx < -1.0) dx += 2.0;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

// Set `bit` on every flow cell whose centre is within r of (wx, wy) (and on the centre cell).
function bakeDisc(cellFx, bit, wx, wy, r) {
  const gx0 = Math.floor((wx + 1.0) / CELL_W);
  const gy0 = Math.floor((wy + 0.85) / CELL_H);
  const rx = Math.ceil(r / CELL_W) + 1;
  const ry = Math.ceil(r / CELL_H) + 1;
  const r2 = r * r;
  for (let gy = gy0 - ry; gy <= gy0 + ry; gy++) {
    if (gy < 0 || gy >= M25_FLOW_H) continue;
    const cy = ((gy + 0.5) / M25_FLOW_H) * 1.70 - 0.85;
    for (let k = -rx; k <= rx; k++) {
      const gx = (((gx0 + k) % M25_FLOW_W) + M25_FLOW_W) % M25_FLOW_W;
      const cx = ((gx + 0.5) / M25_FLOW_W) * 2.0 - 1.0;
      if (dist2(cx, cy, wx, wy) <= r2) cellFx[gy * M25_FLOW_W + gx] |= bit;
    }
  }
  cellFx[worldToFlowCell(wx, wy)] |= bit;
}

function clearBit(cellFx, bit) {
  const keep = (~bit) & 0xFF;
  for (let c = 0; c < M25_FLOW_CELLS; c++) cellFx[c] &= keep;
}

// R48 cost row of a player slot (replication tier row, or the Avatar cost).
function slotCost(kind, tier) {
  if (kind === KIND_AVATAR) return AVATAR_COST;
  return GAME.repCostByTier[Math.max(0, Math.min(4, (tier | 0) - 1))];
}
const AVATAR_COST = Object.freeze({
  exotic: GAME.m25Config.avatarCostExotic,
  nevenite: GAME.m25Config.avatarCostNevenite
});

function costMu(cost) {
  let mu = 0;
  for (let k = 0; k < RES_IDS.length; k++) mu += Math.round((cost[RES_IDS[k]] || 0) * 1000);
  return mu;
}

export const AVATAR_STANCES = Object.freeze(['Anchor', 'Patrol', 'Follow']);

// UI status record (reused; read by src/main.js radial menu).
const STATUS = {
  fcActive: 0, fcQ: 0, fcRadius: 0.11, fcUpkeep: 0, fcFee: 0,
  asmOpen: 0, asmSeeds: 0, asmAvatarPending: 0,
  avAlive: 0, avAspect: 0, avStance: 0, avLock: 0, avCooldown: 0,
  chains: 0, chainLinks: 0, slingCd: 0, slingCharging: 0, slingMin: 96
};

export const m25PlayerMethods = {
  _m25Player() {
    const m = this.m25;
    if (!m || !m.enabled || !m.presence || !m.coop) return null;
    return m.player || (m.player = initM25PlayerState());
  },

  // R47: E_FC = 0.50 + 4.0 * (r / 0.22)^2 Energy per second.
  getFocalCoherenceUpkeep(radius) {
    const c = GAME.m25Config;
    const r = Math.max(c.fcRadiusMin, Math.min(c.fcRadiusMax, radius));
    const n = r / c.fcRadiusMax;
    return c.fcUpkeepBase + c.fcUpkeepCoeff * n * n;
  },

  // R47: open (or move) the Focal Coherence circle at a world point. Returns true on success.
  activateFocalCoherence(wx, wy, radius = GAME.m25Config.fcRadiusDefault) {
    const pl = this._m25Player();
    if (!pl || this.phase !== 'accumulation' || !Number.isFinite(wx) || !Number.isFinite(wy)) return false;
    const pr = this.m25.presence;
    const c = GAME.m25Config;
    const r = Math.max(c.fcRadiusMin, Math.min(c.fcRadiusMax, Number.isFinite(radius) ? radius : c.fcRadiusDefault));
    if (pr.fcActive[0] === 1) {
      // Move: kappa scales by max(0, r - d) / r (R47 anti-pulse); no new fee
      const d = Math.sqrt(dist2(wx, wy, pl.fcX, pl.fcY));
      pr.fcKappaQ[0] = Math.floor(pr.fcKappaQ[0] * Math.max(0, r - d) / r);
    } else {
      if (pr.fcQ[0] === 0) return false;
      const fee = c.fcFeeSec * this.getFocalCoherenceUpkeep(r);
      if (this.energy < fee) return false;
      this.energy -= fee;
      pr.fcActive[0] = 1;
      pr.fcTailTicks[0] = 0;
    }
    pr.fcCell[0] = worldToFlowCell(wx, wy);
    pr.fcRadius[0] = r;
    pl.fcX = wx;
    pl.fcY = wy;
    if (pl.fcBaked) clearBit(pr.cellFx, CELLFX_FC);
    bakeDisc(pr.cellFx, CELLFX_FC, wx, wy, r);
    pl.fcBaked = 1;
    return true;
  },

  // R47: release with the 6 s b_FC tail.
  releaseFocalCoherence() {
    const pl = this._m25Player();
    if (!pl) return false;
    const pr = this.m25.presence;
    const wasActive = pr.fcActive[0] === 1;
    if (wasActive) {
      pr.fcActive[0] = 0;
      pr.fcTailTicks[0] = GAME.m25Config.fcTailTicks;
    }
    if (pl.fcBaked) {
      clearBit(pr.cellFx, CELLFX_FC);
      pl.fcBaked = 0;
    }
    return wasActive;
  },

  toggleFocalCoherence(wx, wy) {
    const pl = this._m25Player();
    if (!pl) return false;
    if (this.m25.presence.fcActive[0] === 1) return this.releaseFocalCoherence();
    return this.activateFocalCoherence(wx, wy);
  },

  // R47: replication speed / Fidelity bonus for a player probe at (x, y); 0 outside the circle.
  _m25FcBonusAt(x, y) {
    const pl = this.m25.player;
    if (!pl || pl.fcBonus <= 0 || !pl.fcBaked) return 0;
    return (this.m25.presence.cellFx[worldToFlowCell(x, y)] & CELLFX_FC) !== 0 ? pl.fcBonus : 0;
  },

  // R48: true when the player has a Portable Seed at the flow cell of (wx, wy); resuming it pays nothing (menu enable).
  hasPlayerSeedAt(wx, wy) {
    const m = this.m25;
    if (!m || !m.enabled || !m.coop || !Number.isFinite(wx) || !Number.isFinite(wy)) return false;
    const co = m.coop;
    const cell = worldToFlowCell(wx, wy);
    for (let s = 0; s < ASM_SLOTS_PER_FAC; s++) {
      if (co.asmState[s] === ASM_SEED && co.asmCell[s] === cell) return true;
    }
    return false;
  },

  // R48 Quorum Call: open a cooperative assembly at a world point (or resume the player's Seed there).
  // Returns the slot index or -1.
  openQuorumCall(wx, wy) {
    const pl = this._m25Player();
    if (!pl || this.phase !== 'accumulation' || !Number.isFinite(wx) || !Number.isFinite(wy)) return -1;
    const co = this.m25.coop;
    const tick = this.m25.tick | 0;
    const cell = worldToFlowCell(wx, wy);
    for (let s = 0; s < ASM_SLOTS_PER_FAC; s++) {
      if (co.asmState[s] === ASM_SEED && co.asmCell[s] === cell) {
        // Resume a Portable Seed Pattern: full need again, new gather window, escrow kept
        co.asmState[s] = ASM_GATHER;
        co.asmHave[s] = 0;
        co.asmHasArchitect[s] = 0;
        co.asmDeadline[s] = tick + 200 + 100 * Math.max(1, co.asmTier[s]);
        if (co.facSeedCount[0] > 0) co.facSeedCount[0]--;
        this.logEvent('QUORUM CALL · SEED RESUMED', pl.asmX[s], pl.asmY[s]);
        return s;
      }
    }
    let tier = 0;
    for (let t = 5; t >= 2; t--) {
      if (this._canAffordRepTier(t - 1)) { tier = t; break; }
    }
    if (tier === 0) return -1;
    const kq = this.m25.presence.fcKappaQ[0];
    const s = openCooperativeAssembly(co, 0, cell, tier, this.riskIdx | 0, tick, costMu(slotCost(KIND_PROBE, tier)), kq, false, false);
    if (s < 0) return -1;
    this._spendRepTier(tier - 1);
    pl.asmX[s] = wx;
    pl.asmY[s] = wy;
    pl.asmKind[s] = KIND_PROBE;
    pl.asmAspect[s] = 0;
    this.logEvent(`QUORUM CALL · MK-${['I', 'II', 'III', 'IV', 'V'][tier - 1]} ASSEMBLY OPEN`, wx, wy);
    return s;
  },

  // R49 hover-ring preview: imprint score of the ring of radius 0.08 around a world point (UI only; allocates).
  previewAvatarImprint(wx, wy) {
    const r = GAME.m25Config.avatarRingRadius;
    const r2 = r * r;
    const roles = [0, 0, 0, 0, 0, 0];
    const lp = this._livePlayerSlots;
    for (let k = 0; k < this._livePlayerCount; k++) {
      const p = lp[k];
      if (!this.alive[p] || this.faction[p] !== 0) continue;
      if (dist2(this.px[p], this.py[p], wx, wy) <= r2) roles[Math.min(5, this.cat[p])]++;
    }
    const sub = [0, 0, 0, 0, 0];
    // PROVISIONAL S2 substrate counts: 0 veins with mass, 1 wrecks, 2 unexplored flow cells, 3 bivouacs + caches
    // + artery nodes, 4 an active Solar Storm or the Precursor Spire in the ring.
    for (let n = 0; n < this.nodes.length; n++) {
      const nd = this.nodes[n];
      if (nd && nd.amount > 0 && dist2(nd.x, nd.y, wx, wy) <= r2) sub[0]++;
    }
    for (let w = 0; w < this.wrecks.length; w++) {
      if (dist2(this.wrecks[w].x, this.wrecks[w].y, wx, wy) <= r2) sub[1]++;
    }
    if (this.fog) {
      const gx0 = Math.floor((wx + 1.0) / CELL_W);
      const gy0 = Math.floor((wy + 0.85) / CELL_H);
      const rx = Math.ceil(r / CELL_W);
      const ry = Math.ceil(r / CELL_H);
      for (let gy = gy0 - ry; gy <= gy0 + ry; gy++) {
        if (gy < 0 || gy >= M25_FLOW_H) continue;
        const cy = ((gy + 0.5) / M25_FLOW_H) * 1.70 - 0.85;
        for (let k = -rx; k <= rx; k++) {
          const gx = (((gx0 + k) % M25_FLOW_W) + M25_FLOW_W) % M25_FLOW_W;
          const cx = ((gx + 0.5) / M25_FLOW_W) * 2.0 - 1.0;
          if (dist2(cx, cy, wx, wy) <= r2 && !this.isRevealed(cx, cy)) sub[2]++;
        }
      }
    }
    for (let b = 1; b < this.bivouacs.length; b++) {
      if (dist2(this.bivouacs[b].x, this.bivouacs[b].y, wx, wy) <= r2) sub[3]++;
    }
    for (let c = 0; c < this.caches.length; c++) {
      if (dist2(this.caches[c].x, this.caches[c].y, wx, wy) <= r2) sub[3]++;
    }
    const sw = this.m2 && this.m2.swarm;
    if (sw) {
      for (let a = 0; a < sw.anCount; a++) {
        if (sw.anFaction[a] === 0 && dist2(sw.anX[a], sw.anY[a], wx, wy) <= r2) sub[3]++;
      }
    }
    if (this.weather && this.weather.solarStormTimer > 0) sub[4]++;
    const co = this.m25 && this.m25.coop;
    if (co && co.spireCell > 0 && !co.spireRelicGranted) {
      const sc = co.spireCell;
      const sx = ((sc % M25_FLOW_W + 0.5) / M25_FLOW_W) * 2.0 - 1.0;
      const sy = ((((sc / M25_FLOW_W) | 0) + 0.5) / M25_FLOW_H) * 1.70 - 0.85;
      if (dist2(sx, sy, wx, wy) <= r2) sub[4]++;
    }
    let tot = 0;
    for (let i = 0; i < 5; i++) tot += sub[i];
    for (let i = 0; i < 5; i++) sub[i] = tot > 0 ? sub[i] / tot : 0.2;
    const res = scoreAvatarImprint(roles, sub);
    let sumQ = 0;
    for (let a = 0; a < 5; a++) sumQ += Math.max(0, res.scoresQ16[a]);
    res.share = sumQ > 0 ? res.scoresQ16[res.aspectIdx] / sumQ : 0.2;
    res.roleCounts = roles;
    res.subFracs = sub;
    return res;
  },

  // R49: Memory lock tier. PROVISIONAL S2: planet scale tier + 1 (1a..1d -> lock 35..50).
  _m25AvatarLockTier() {
    return Math.max(1, Math.min(5, (this.scaleTier | 0) + 1));
  },

  // R49: open the Avatar assembly at a world point; the previewed aspect locks now. Returns the slot or -1.
  manifestAvatar(wx, wy) {
    const pl = this._m25Player();
    if (!pl || this.phase !== 'accumulation' || !Number.isFinite(wx) || !Number.isFinite(wy)) return -1;
    const co = this.m25.coop;
    const tick = this.m25.tick | 0;
    if (co.avAlive[0] || this.m25.presence.avAlive[0]) return -1;
    if (tick < co.avCooldownUntil[0]) return -1;
    for (let s = 0; s < ASM_SLOTS_PER_FAC; s++) {
      if (co.asmState[s] !== ASM_FREE && pl.asmKind[s] === KIND_AVATAR) return -1; // 1 Avatar per faction
    }
    const lockTier = this._m25AvatarLockTier();
    const lock = getAvatarMemoryLock(lockTier);
    const free = this.getEffectiveCapacity() - this.getArchiveUsed();
    if (free < lock) return -1;
    if ((this.resources.exotic || 0) < AVATAR_COST.exotic || (this.resources.nevenite || 0) < AVATAR_COST.nevenite) return -1;
    const aspect = this.previewAvatarImprint(wx, wy).aspectIdx;
    const cell = worldToFlowCell(wx, wy);
    const s = openCooperativeAssembly(co, 0, cell, lockTier, this.riskIdx | 0, tick, costMu(AVATAR_COST), this.m25.presence.fcKappaQ[0], false, true);
    if (s < 0) return -1;
    this.resources.exotic -= AVATAR_COST.exotic;
    this.resources.nevenite -= AVATAR_COST.nevenite;
    pl.asmX[s] = wx;
    pl.asmY[s] = wy;
    pl.asmKind[s] = KIND_AVATAR;
    pl.asmAspect[s] = aspect;
    this.logEvent(`AVATAR CONVENING · ${AVATAR_ASPECTS[aspect].name.toUpperCase()}`, wx, wy);
    return s;
  },

  // R49: voluntary Reabsorb (Introspection, or during Accumulation). Returns the reabsorbAvatar result or null.
  reabsorbPlayerAvatar() {
    const pl = this._m25Player();
    if (!pl || (this.phase !== 'introspection' && this.phase !== 'accumulation')) return null;
    const co = this.m25.coop;
    if (!co.avAlive[0]) return null;
    const res = reabsorbAvatar(co, 0, this.m25.tick | 0);
    if (!res.reabsorbed) return null;
    const pr = this.m25.presence;
    pr.avAlive[0] = 0;
    pr.avIsVanguard[0] = 0;
    clearBit(pr.cellFx, CELLFX_AVATAR);
    this.logEvent('AVATAR REABSORBED · MEMORY FREED', pl.avX, pl.avY);
    return res;
  },

  // R55: grow a Living Chain from the nearest player bivouac within 0.12 of a world point. Returns the chain id or -1.
  growLivingChain(wx, wy) {
    const pl = this._m25Player();
    const chains = this.m25 && this.m25.chains;
    if (!pl || !chains || this.phase !== 'accumulation' || !this.lowOrbitUnlocked) return -1;
    if (!Number.isFinite(wx) || !Number.isFinite(wy)) return -1;
    const rA = GAME.m25Config.chainAnchorRadius;
    let bi = -1;
    let bd = rA * rA;
    for (let b = 0; b < this.bivouacs.length; b++) {
      const bv = this.bivouacs[b];
      if (!bv || (bv.hp !== undefined && bv.hp <= 0)) continue;
      const d = dist2(bv.x, bv.y, wx, wy);
      if (d <= bd) { bd = d; bi = b; }
    }
    if (bi < 0) return -1;
    const ax = this.bivouacs[bi].x;
    const ay = this.bivouacs[bi].y;
    // Nearest of the 8 discretized orbital rocks (sub-orbital point as in _tickOrbitalNodes)
    let rock = -1;
    let rd = Infinity;
    const orbs = this.orbitalNodes || [];
    for (let o = 0; o < Math.min(8, orbs.length); o++) {
      const on = orbs[o];
      let sx = (on.angle / Math.PI) - 1.0;
      if (sx > 1.0) sx -= 2.0;
      else if (sx < -1.0) sx += 2.0;
      const sy = Math.max(-0.82, Math.min(0.82, Math.sin(on.angle) * on.inclination * 0.85));
      const d = dist2(sx, sy, ax, ay);
      if (d < rd) { rd = d; rock = o; }
    }
    // Outward from the planet centre (map origin); straight up at the origin
    const mag = Math.hypot(ax, ay);
    const dx = mag > 1e-6 ? ax / mag : 0;
    const dy = mag > 1e-6 ? ay / mag : 1;
    const id = createLivingChain(this, 0, ax, ay, rock, dx, dy, bi);
    if (id >= 0) this.logEvent('LIVING CHAIN SEEDED · PROBES CLIMB TO ORBIT', ax, ay);
    return id;
  },

  // R55: whip-sling the player chain with the most links. Returns true when the charge starts.
  triggerPlayerWhipSling() {
    const chains = this.m25 && this.m25.enabled && this.m25.chains;
    if (!chains || this.phase !== 'accumulation') return false;
    let best = -1;
    for (let c = 0; c < CHAIN_MAX_SLOTS; c++) {
      if (chains.active[c] && chains.faction[c] === 0 && (best < 0 || chains.linkCount[c] > chains.linkCount[best])) best = c;
    }
    if (best < 0) return false;
    const ok = triggerWhipSling(this, best);
    if (ok) this.logEvent('WHIP-SLING CHARGING', chains.anchorX[best], chains.anchorY[best]);
    return ok;
  },

  // R49: returns active Avatar aspect index (0..4) if (x, y) is inside CELLFX_AVATAR aura, else -1
  _m25AvatarAspectAt(x, y) {
    const m = this.m25;
    if (!m || !m.enabled || !m.coop || !m.presence || m.coop.avAlive[0] !== 1) return -1;
    const cell = worldToFlowCell(x, y);
    return (m.presence.cellFx[cell] & CELLFX_AVATAR) !== 0 ? (m.coop.avAspect[0] | 0) : -1;
  },

  setPlayerAvatarStance(stance) {
    const pl = this._m25Player();
    if (!pl) return -1;
    const co = this.m25.coop;
    if (!co || co.avAlive[0] !== 1) return -1;
    const next = Math.max(0, Math.min(2, stance | 0));
    co.avStance[0] = next;
    this.logEvent(`AVATAR STANCE · ${AVATAR_STANCES[next].toUpperCase()}`, pl.avX, pl.avY);
    return next;
  },

  cyclePlayerAvatarStance() {
    const co = this.m25 && this.m25.coop;
    if (!co || co.avAlive[0] !== 1) return -1;
    return this.setPlayerAvatarStance((co.avStance[0] + 1) % 3);
  },

  // Radial-menu status (one reused record).
  getM25PlayerStatus() {
    const pl = this._m25Player();
    if (!pl) return null;
    const m = this.m25;
    const pr = m.presence;
    const co = m.coop;
    const st = STATUS;
    st.fcActive = pr.fcActive[0];
    st.fcQ = pr.fcQ[0];
    st.fcRadius = pr.fcActive[0] ? pr.fcRadius[0] : GAME.m25Config.fcRadiusDefault;
    st.fcUpkeep = this.getFocalCoherenceUpkeep(st.fcRadius);
    st.fcFee = GAME.m25Config.fcFeeSec * st.fcUpkeep;
    st.asmOpen = 0;
    st.asmAvatarPending = 0;
    for (let s = 0; s < ASM_SLOTS_PER_FAC; s++) {
      const a = co.asmState[s];
      if (a === ASM_GATHER || a === ASM_ASSEMBLE) {
        if (pl.asmKind[s] === KIND_AVATAR) st.asmAvatarPending = 1;
        else st.asmOpen++;
      } else if (a === ASM_SEED && pl.asmKind[s] === KIND_AVATAR) st.asmAvatarPending = 1;
    }
    st.asmSeeds = co.facSeedCount[0];
    st.avAlive = co.avAlive[0];
    st.avAspect = co.avAspect[0];
    st.avStance = co.avStance[0];
    st.avLock = getAvatarMemoryLock(this._m25AvatarLockTier());
    st.avCooldown = ((this.m25.tick | 0) < co.avCooldownUntil[0]) ? 1 : 0;
    st.chains = 0;
    st.chainLinks = 0;
    st.slingCd = 0;
    st.slingCharging = 0;
    const ch = m.chains;
    if (ch) {
      for (let c = 0; c < CHAIN_MAX_SLOTS; c++) {
        if (!ch.active[c] || ch.faction[c] !== 0) continue;
        st.chains++;
        if (ch.linkCount[c] >= st.chainLinks) {
          st.chainLinks = ch.linkCount[c];
          st.slingCd = ch.slingCd[c];
          st.slingCharging = ch.slingCharging[c];
        }
      }
    }
    st.slingMin = (m.mods && m.mods.minChainLinks) || 96;
    return st;
  },

  // Refund `frac` of a slot's escrowed cost to the player's stock.
  _m25AsmRefund(s, frac) {
    const pl = this.m25.player;
    const cost = slotCost(pl.asmKind[s], this.m25.coop.asmTier[s]);
    for (let k = 0; k < RES_IDS.length; k++) {
      const v = cost[RES_IDS[k]];
      if (v) this.resources[RES_IDS[k]] += v * frac;
    }
  },

  _m25FreeSlot(s) {
    const co = this.m25.coop;
    co.asmState[s] = ASM_FREE;
    co.asmHave[s] = 0;
    co.asmProgress[s] = 0;
    co.asmHasArchitect[s] = 0;
    co.asmEscrow[s * 4] = 0;
  },

  // R48/R49: an assembly finished: spawn the probe (or manifest the Avatar) at its centre.
  _m25CompleteAssembly(s, outcome) {
    const m = this.m25;
    const pl = m.player;
    const co = m.coop;
    const x = pl.asmX[s];
    const y = pl.asmY[s];
    const tier = Math.max(1, co.asmTier[s]);
    if (pl.asmKind[s] === KIND_AVATAR) {
      this._m25FreeSlot(s);
      if (outcome === OUT_ANOMALY) {
        // PROVISIONAL S2: a Bold solo Avatar that rolls Anomaly collapses (escrow burned)
        this.logEvent('AVATAR COLLAPSED · CHOIR TOO THIN', x, y);
        return;
      }
      const lock = getAvatarMemoryLock(tier);
      if (this.getEffectiveCapacity() - this.getArchiveUsed() < lock) {
        // R49: summon needs free Memory >= lock at manifestation too; short -> no Avatar, 90% of the cost back
        this._m25AsmRefund(s, GAME.m25Config.asmCancelRefund);
        this.logEvent('AVATAR FAILED · MEMORY TOO FULL · 90% REFUNDED', x, y);
        return;
      }
      const aspect = pl.asmAspect[s];
      const cell = worldToFlowCell(x, y);
      co.avAlive[0] = 1;
      co.avAspect[0] = aspect;
      co.avCell[0] = cell;
      co.avBornTick[0] = m.tick >>> 0;
      co.avMemLock[0] = lock;
      const pr = m.presence;
      pr.avAlive[0] = 1;
      pr.avIsVanguard[0] = aspect === 1 ? 1 : 0;
      pr.avCell[0] = cell;
      pl.avX = x;
      pl.avY = y;
      bakeDisc(pr.cellFx, CELLFX_AVATAR, x, y, GAME.m25Config.avatarAuraRadius);
      this.logEvent(`AVATAR MANIFESTED · ${AVATAR_ASPECTS[aspect].name.toUpperCase()}`, x, y);
      return;
    }
    this._m25FreeSlot(s);
    // spawnProbe returns -1 both when it overflowed into the swarm pool / logicalMultiplier (a probe was added)
    // and when every pool was full (nothing added); only the second case refunds the escrow.
    const pool = m.swarm64k;
    const swarm0 = pool ? pool.activeCount : 0;
    const logical0 = this.logicalMultiplier;
    const idx = this.spawnProbe(x, y, CAT_COLLECTOR, tier, 0, outcome);
    if (idx < 0 && (pool ? pool.activeCount : 0) === swarm0 && this.logicalMultiplier === logical0) {
      this._m25AsmRefund(s, GAME.m25Config.asmCancelRefund);
      this.logEvent('QUORUM ASSEMBLY · NO ROOM FOR THE PROBE · 90% REFUNDED', x, y);
      return;
    }
    this.logEvent(outcome === OUT_ANOMALY ? 'QUORUM ASSEMBLY · ANOMALOUS SOLO BUILD' : 'QUORUM ASSEMBLY COMPLETE', x, y);
  },

  // Game-loop driver (called from _tickM25 every tick, after stepFocalCoherenceTick). fcRes = its result or null.
  _tickM25Player(dt, fcRes) {
    const pl = this._m25Player();
    if (!pl) return;
    const m = this.m25;
    const pr = m.presence;
    const co = m.coop;
    const cfg = GAME.m25Config;
    const tick = m.tick | 0;

    // After a load: bake the restored circle and aura again
    if (pl.rebake) {
      pl.rebake = 0;
      clearBit(pr.cellFx, CELLFX_FC | CELLFX_AVATAR);
      pl.fcBaked = 0;
      if (pr.fcActive[0]) {
        bakeDisc(pr.cellFx, CELLFX_FC, pl.fcX, pl.fcY, pr.fcRadius[0]);
        pl.fcBaked = 1;
      }
      if (co.avAlive[0]) bakeDisc(pr.cellFx, CELLFX_AVATAR, pl.avX, pl.avY, cfg.avatarAuraRadius);
    }

    // R47 Focal Coherence: bonus, Energy upkeep, release on Q == 0 (stepFocalCoherenceTick) or unpaid upkeep
    pl.fcBonus = fcRes ? fcRes.effBonus : 0;
    if (pr.fcActive[0]) {
      const upkeep = this.getFocalCoherenceUpkeep(pr.fcRadius[0]) * dt;
      if (this.energy >= upkeep) this.energy -= upkeep;
      else this.releaseFocalCoherence();
    } else if (pl.fcBaked) {
      clearBit(pr.cellFx, CELLFX_FC);
      pl.fcBaked = 0;
    }

    // R48 assemblies (player slots 0..15)
    const gatherTick = tick % cfg.asmGatherEveryTicks === 0;
    // R48: helpers of all the player's open assemblies together <= 8% of the player's probes
    const helperCap = Math.floor(cfg.asmHelperFrac * (this.playerProbeCount | 0));
    let helpersUsed = 0;
    for (let s = 0; s < ASM_SLOTS_PER_FAC; s++) {
      if (co.asmState[s] === ASM_GATHER || co.asmState[s] === ASM_ASSEMBLE) helpersUsed += co.asmHave[s];
    }
    const hr2 = cfg.asmHelperRadius * cfg.asmHelperRadius;
    for (let s = 0; s < ASM_SLOTS_PER_FAC; s++) {
      const st = co.asmState[s];
      if (st === ASM_FREE) continue;
      if (st === ASM_GATHER) {
        if (tick >= co.asmDeadline[s]) {
          const res = resolveAssemblyTimeout(co, s, tick);
          if (res.action === 'cancel_refund') {
            this._m25AsmRefund(s, cfg.asmCancelRefund);
            this._m25FreeSlot(s);
            this.logEvent('QUORUM CALL CANCELLED · 90% REFUNDED', pl.asmX[s], pl.asmY[s]);
          } else if (res.action === 'bold_solo') {
            const chance = Math.min(1, -res.fidelityDelta);
            this._m25CompleteAssembly(s, this.rng.improv() < chance ? OUT_ANOMALY : OUT_NORMAL);
          } else if (res.action === 'extend') {
            // R48 Measured with have >= ceil(need / 2): one more gather window, then it Seeds (posture 0 on the next timeout)
            co.asmState[s] = ASM_GATHER;
            co.asmPosture[s] = 0;
            co.asmDeadline[s] = tick + 200 + 100 * Math.max(1, co.asmTier[s]);
            this.logEvent('QUORUM CALL · GATHER EXTENDED', pl.asmX[s], pl.asmY[s]);
          } else if (res.action === 'seed') {
            this.logEvent('QUORUM CALL · PACKED INTO A SEED', pl.asmX[s], pl.asmY[s]);
          }
          continue;
        }
        if (gatherTick) {
          const want = Math.min(co.asmNeed[s], co.asmHave[s] + Math.max(0, helperCap - helpersUsed));
          if (co.asmHave[s] < want) {
            let near = 0;
            const lp = this._livePlayerSlots;
            const cx = pl.asmX[s];
            const cy = pl.asmY[s];
            for (let k = 0; k < this._livePlayerCount && near < want; k++) {
              const p = lp[k];
              if (this.alive[p] && this.faction[p] === 0 && dist2(this.px[p], this.py[p], cx, cy) <= hr2) near++;
            }
            while (co.asmHave[s] < near && co.asmState[s] === ASM_GATHER) {
              const add = contributeAssemblyHelper(co, s, 1, false);
              if (add === 0) break;
              helpersUsed += add;
            }
          }
        }
        continue;
      }
      if (st === ASM_ASSEMBLE) {
        const add = Math.floor(cfg.asmWorkRate * Math.pow(1 + co.asmHave[s], cfg.asmWorkExp));
        co.asmProgress[s] = co.asmProgress[s] + add;
        if (co.asmProgress[s] >= co.asmWork[s]) this._m25CompleteAssembly(s, OUT_NORMAL);
        continue;
      }
      if (st === ASM_SEED && tick >= co.asmDeadline[s]) {
        this._m25AsmRefund(s, cfg.asmSeedRefund);
        this._m25FreeSlot(s);
        if (co.facSeedCount[0] > 0) co.facSeedCount[0]--;
        this.logEvent('SEED PATTERN EXPIRED · 50% REFUNDED', pl.asmX[s], pl.asmY[s]);
      }
    }

    // R55 Living Chains: recruit free faction-0 swarm probes near each player anchor
    const chains = m.chains;
    const pool = m.swarm64k;
    if (chains && pool && pool.activeCount > 0 && tick % cfg.chainEveryTicks === 0) {
      const n = pool.activeCount;
      const win = Math.min(n, cfg.chainScanSlots);
      const ar2 = cfg.chainAttachRadius * cfg.chainAttachRadius;
      const vboF = pool.vboFloat;
      const vboP = pool.vboPacked;
      const start = pl.chainCursor % n;
      for (let c = 0; c < CHAIN_MAX_SLOTS; c++) {
        if (!chains.active[c] || chains.faction[c] !== 0 || chains.linkCount[c] >= CHAIN_MAX_LINKS) continue;
        const ax = chains.anchorX[c];
        const ay = chains.anchorY[c];
        let added = 0;
        for (let j = 0; j < win && added < cfg.chainAttachPerPass; j++) {
          const p = (start + j) % n;
          const w = vboP[p];
          if (((w >>> 6) & 15) !== 0 || (w & (BIT_CHAIN | BIT_AIRBORNE)) !== 0) continue;
          if (dist2(vboF[p << 2], vboF[(p << 2) + 1], ax, ay) > ar2) continue;
          if (attachProbeToChain(this, c, p)) added++;
        }
      }
      pl.chainCursor = (start + win) % n;
    }

    // R49 Avatar Stance movement (0=Anchor, 1=Patrol, 2=Follow) + CELLFX_AVATAR aura rebake
    if (co.avAlive[0] === 1 && co.avStance[0] > 0 && dt > 0) {
      const stance = co.avStance[0];
      const core = this.bivouacs && this.bivouacs[0];
      let tx = pl.avX, ty = pl.avY;
      if (stance === 1) {
        // Patrol: steady orbital patrol around player Core (or latest ping if active)
        const cx = core ? core.x : 0;
        const cy = core ? core.y : 0;
        const ang = (this.totalTime || 0) * 0.45;
        tx = cx + Math.cos(ang) * 0.085;
        ty = cy + Math.sin(ang) * 0.068;
      } else if (stance === 2) {
        // Follow: move toward Focal Coherence circle, else highest-priority ping, else Core
        if (pr.fcActive[0]) {
          tx = pl.fcX;
          ty = pl.fcY;
        } else if (this.pings && this.pings.length > 0) {
          let bestP = this.pings[0];
          for (let k = 1; k < this.pings.length; k++) {
            if ((this.pings[k].tierIdx || 0) >= (bestP.tierIdx || 0)) bestP = this.pings[k];
          }
          tx = bestP.x;
          ty = bestP.y;
        } else if (core) {
          tx = core.x;
          ty = core.y;
        }
      }
      let dx = tx - pl.avX;
      if (dx > 1.0) dx -= 2.0;
      else if (dx < -1.0) dx += 2.0;
      const dy = ty - pl.avY;
      const d = Math.hypot(dx, dy);
      const maxStep = 0.036 * dt;
      if (d > 0.002) {
        const s = d > maxStep ? (maxStep / d) : 1.0;
        let nx = pl.avX + dx * s;
        if (nx > 1.0) nx -= 2.0;
        else if (nx < -1.0) nx += 2.0;
        const ny = Math.max(-0.82, Math.min(0.82, pl.avY + dy * s));
        pl.avX = nx;
        pl.avY = ny;
        const newCell = worldToFlowCell(nx, ny);
        if (newCell !== co.avCell[0]) {
          co.avCell[0] = newCell;
          pr.avCell[0] = newCell;
          clearBit(pr.cellFx, CELLFX_AVATAR);
          bakeDisc(pr.cellFx, CELLFX_AVATAR, nx, ny, cfg.avatarAuraRadius);
        }
      }
    }
  }
};
