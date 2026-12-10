import { GAME } from '../catalog.js';
import {
  CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR,
  OUT_INSIGHT
} from './state.js';
import { _simGeoDist2 } from './grid.js';

export const convergenceMethods = {
  getCrustRemainingPct() {
    return Math.max(0, (this.remainingPlanetMass / Math.max(1, this.initialPlanetMass)) * 100);
  },

  getPlanetControlPct() {
    const aliveRivals = this.rivals.filter(r => r.alive);
    if (aliveRivals.length === 0) return 100;
    let rivalTotal = 0;
    for (const r of aliveRivals) rivalTotal += Math.max(1, r.probes);
    const mine = Math.max(1, this.getLogicalPlayerProbes());
    return Math.min(99, (mine / (mine + rivalTotal)) * 100);
  },

  _applyApexDisposition(choice, probeIdx, tier, cat, x, y, updateDoctrine = true) {
    const validProbe = Number.isInteger(probeIdx) && probeIdx >= 0 && probeIdx < this.maxProbes && this.alive[probeIdx] && this.faction[probeIdx] === 0;
    if (choice === 'consolidate' || choice === 'archive') {
      if (updateDoctrine) this.priorityIdx = 0;
      this.schemaXp += 28 * tier;
      const bp = this._createBlueprint(tier, cat, 'REVELATION');
      this.volatileBuffer.push(bp);
      if (validProbe) {
        this._archiveRecall[probeIdx] = 1;
        this.repChannel[probeIdx] = 0;
        this.targetNode[probeIdx] = -1;
        this.targetVent[probeIdx] = -1;
        this.patrolX[probeIdx] = 99;
        this._goalF[probeIdx] = 0;
        const core = this.bivouacs[0];
        if (core && _simGeoDist2(this.px[probeIdx], this.py[probeIdx], core.x, core.y) <= 0.018 * 0.018) {
          this.killProbe(probeIdx);
        }
      }
      this.logEvent(`Apex archived — +${28 * tier} Archival XP, ${bp.id} buffered`, x, y);
    } else if (choice === 'operate' || choice === 'field') {
      if (updateDoctrine) this.priorityIdx = 2;
      this.appliedXp += 32 * tier;
      if (validProbe) this.hp[probeIdx] *= 1.5;
      this.logEvent(`Apex remains in the field — +${32 * tier} Field XP`, x, y);
    } else {
      if (updateDoctrine) this.priorityIdx = 1;
      this.schemaXp += 16 * tier;
      this.appliedXp += 16 * tier;
      this.logEvent('Apex granted Autonomy — balanced Archival and Field XP', x, y);
    }
  },

  _promoteDeferredMiraclePrompt() {
    if (!this.miraclePrompt && !this.collapsePrompt && this._deferredMiraclePrompt) {
      const mp = this._deferredMiraclePrompt;
      this._deferredMiraclePrompt = null;
      this.miraclePrompt = mp;
      this._emitAudio('apex', mp.x, mp.y, 1.0, mp.tier, 0);
      this.logEvent(`Apex ${GAME.categories[mp.cat]?.name || 'Probe'} (MK-${mp.tier}) emerged`, mp.x, mp.y);
    }
  },

  resolveMiracleChoice(choice) {
    if (!this.miraclePrompt) return false;
    const { probeIdx, tier, cat, x, y } = this.miraclePrompt;
    this._applyApexDisposition(choice, probeIdx, tier, cat, x, y, true);
    this.miraclePrompt = null;
    return true;
  },

  resolveCollapseChoice(choice) {
    if (!this.collapsePrompt) return false;
    const rA = this.rivals.find(r => r.id === this.collapsePrompt.rivalId);
    this.collapsePrompt = null;
    if (!rA || !rA.alive) {
      this._promoteDeferredMiraclePrompt();
      return false;
    }
    rA.alive = false;
    rA.hp = 0;

    if (choice === 'dismantle') {
      rA.assimilatedBy = -1;
      rA.dismantled = true;
      // Clear surviving probes and node claims belonging to the dismantled hive
      for (let p = 0; p < this._highWaterSlot; p++) {
        if (this.alive[p] && this.faction[p] === rA.id) this.killProbe(p);
      }
      for (let n = 0; n < this.nodes.length; n++) {
        if (this.nodes[n].owner === rA.id) this.nodes[n].owner = -1;
      }
      const uncGain = Math.round(45 + rA.probes * 6);
      const rarGain = Math.round(18 + rA.probes * 2.5);
      const exoGain = Math.round(4 + rA.probes * 0.6);
      this.resources.uncommon += uncGain;
      this.resources.rare += rarGain;
      this.resources.exotic += exoGain;
      this.discoveredResources.uncommon = true;
      this.discoveredResources.rare = true;
      this.discoveredResources.exotic = true;
      if (this.fxWaves) this.fxWaves.push({ x1: rA.x, y1: rA.y, x2: this.bivouacs[0].x, y2: this.bivouacs[0].y, color: '#d8a657', ttl: 2.2, maxTtl: 2.2 });
      this.playerChronicle.unshift({ w: this.windowNum, t: Math.round(this.totalTime), delta: '+ Salvage', reason: `Dismantled ${rA.name} (+${uncGain} Uncommon, +${rarGain} Rare, +${exoGain} Exotic)` });
      const dLoad = GAME.antiSnowball?.exhaustion?.dismantleLoad ?? 0.06;
      this.exhaustion = Math.min(1.0, (this.exhaustion || 0) + dLoad);
      this._emitExhaustionPulse(0, 'overextended');
      this._pushFloater(rA.x, rA.y, `+${rarGain} Rare`, '#d8a657');
      this._emitAudio('dismantle', rA.x, rA.y, 1.0, rA.id, 0);
      this.logEvent(`${rA.name} dismantled — +${uncGain} Uncommon, +${rarGain} Rare, +${exoGain} Exotic`, rA.x, rA.y);
      this._promoteDeferredMiraclePrompt();
      return true;
    }

    // Assimilate: absorb probes, gain forward Relay + absorbed Caches + foreign blueprint, endure Integration Shock
    rA.assimilatedBy = 0;
    rA.dismantled = false;
    this.windowTelemetry.assimilations++;
    // Clear surviving hostile probes of the assimilated hive (no orphaned rival units!)
    for (let p = 0; p < this._highWaterSlot; p++) {
      if (this.alive[p] && this.faction[p] === rA.id) this.killProbe(p);
    }
    for (let n = 0; n < this.nodes.length; n++) {
      if (this.nodes[n].owner === rA.id) this.nodes[n].owner = 0;
    }
    const gainedProbes = Math.min(8, Math.max(2, Math.round(rA.probes * 0.25)));
    for (let k = 0; k < gainedProbes; k++) {
      this.spawnProbe(rA.x + (this.rng.world() - 0.5) * 0.05, rA.y + (this.rng.world() - 0.5) * 0.05, k === 0 ? CAT_DIRECTOR : CAT_SOLDIER, 2, 0, OUT_INSIGHT);
    }
    this.bivouacs.push({ x: rA.x, y: rA.y, hp: 100, kind: 'relay' });
    this._buildStructCd = Math.max(this._buildStructCd || 0, 26.0);
    this.revealFog(rA.x, rA.y, 0.044);
    if (rA.caches && rA.caches.length > 0) {
      for (let c = 0; c < Math.min(2, rA.caches.length) && this.caches.length < 24; c++) {
        const rc = rA.caches[c];
        this.caches.push({ x: rc.x, y: rc.y, stored: 0, cap: rc.cap || 120, faction: 0 });
        this.revealFog(rc.x, rc.y, 0.028);
      }
    }
    this.volatileBuffer.push(this._createBlueprint(3, CAT_SOLDIER, 'ASSIMILATION'));
    this.integrationShock = 22.0 * Math.max(0.2, 1 - (this.mods.shockCut || 0));
    const aLoad = GAME.antiSnowball?.exhaustion?.assimilateLoad ?? 0.12;
    this.exhaustion = Math.min(1.0, (this.exhaustion || 0) + aLoad);
    this._emitExhaustionPulse(0, 'overextended');
    if (this.fxWaves) this.fxWaves.push({ x1: this.bivouacs[0].x, y1: this.bivouacs[0].y, x2: rA.x, y2: rA.y, color: '#58b8a8', ttl: 2.6, maxTtl: 2.6 });
    this.playerChronicle.unshift({ w: this.windowNum, t: Math.round(this.totalTime), delta: '+ Assimilation', reason: `Assimilated ${rA.name} (+Relay, foreign blueprint)` });
    this._pushFloater(this.bivouacs[0].x, this.bivouacs[0].y, '+ Assimilation', '#58b8a8');
    this._emitAudio('assimilation', rA.x, rA.y, 1.0, rA.id, 0);
    this.logEvent(`${rA.name} assimilated — new Relay and foreign blueprint acquired`, rA.x, rA.y);
    this._promoteDeferredMiraclePrompt();
    return true;
  }
};
