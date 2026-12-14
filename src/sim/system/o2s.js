// Phase B Wave B4 — Orbital-to-Surface Warfare & Holdout Orbital Raiders (R38, E14, E31, A24)
// Zero circular imports: depends ONLY on catalog.js and sim/state.js.

import { GAME } from '../../catalog.js';
import { CAT_SOLDIER, OUT_NORMAL } from '../state.js';

const VALID_O2S_TOOLS = Object.freeze(['shade_array', 'kinetic_rod', 'relay_drop', 'signal_jam']);
const VALID_DROP_MODES = Object.freeze(['relay', 'squad', 'quarantine_smelter']);

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function pushO2SLog(o2s, bodyId, entry) {
  const cap = GAME.space?.o2s?.maxO2sLogEntries ?? 32;
  let log = o2s.o2sLog[bodyId];
  if (!log) {
    log = [];
    o2s.o2sLog[bodyId] = log;
  }
  if (log.length >= cap) log.shift();
  log.push(entry);
}

function pushO2SPulse(o2s, bodyId, tool, x, y) {
  const cap = GAME.space?.o2s?.maxVisualPulses ?? 24;
  const pulses = o2s.visualPulses;
  if (pulses.length >= cap) pulses.shift();
  pulses.push({
    bodyId: bodyId | 0,
    tool,
    x: Number.isFinite(x) ? x : 0,
    y: Number.isFinite(y) ? y : 0,
    age: 0,
    ttl: tool === 'kinetic_rod' ? 2.4 : 1.8
  });
}

function pushO2SWarning(o2s, tick, tool, bodyId, msg) {
  const cap = GAME.space?.o2s?.maxWarnings ?? 16;
  const arr = o2s.warnings;
  if (arr.length >= cap) arr.shift();
  arr.push({ tick, tool, bodyId, msg });
}

export const spaceO2SMethods = {
  _initSpaceO2S(snapshot = null) {
    const sp = this.space;
    if (!sp || !sp.o2s) return;
    const o2s = sp.o2s;
    const cfg = GAME.space.o2s;

    o2s.orbitalEnergyCap = cfg.orbitalEnergyCap + (sp.mods?.spaceOrbitalEnergy || 0);
    if (!Number.isFinite(o2s.orbitalEnergy) || o2s.orbitalEnergy <= 0) {
      o2s.orbitalEnergy = Math.min(o2s.orbitalEnergyCap, cfg.orbitalEnergyStart);
    }

    // Seed Holdout Orbital Raiders from frozen spaceTransition.holdoutList (R38, E14)
    if (o2s.holdouts.length === 0) {
      const srcSnap = snapshot || this.spaceTransition;
      const list = Array.isArray(srcSnap?.holdoutList) ? srcSnap.holdoutList : [];
      if (list.length > 0) {
        for (let i = 0; i < list.length; i++) {
          const h = list[i];
          if (!h || typeof h !== 'object') continue;
          o2s.holdouts.push({
            id: Number.isFinite(h.id) ? (h.id | 0) : (i + 1),
            name: typeof h.name === 'string' ? h.name : `Holdout-${i + 1}`,
            speciesId: typeof h.speciesId === 'string' ? h.speciesId : 'eciton',
            personality: typeof h.personality === 'string' ? h.personality : 'desperate',
            probes: Math.max(1, Math.round(Number.isFinite(h.probes) ? h.probes : 40)),
            x: Number.isFinite(h.x) ? h.x : 0,
            y: Number.isFinite(h.y) ? h.y : 0,
            orbitalProgress: 0,
            orbitalUnlocked: false,
            launchCooldown: 0,
            alive: true
          });
        }
      } else if (srcSnap?.earlyLaunch && Array.isArray(this.rivals)) {
        for (let i = 0; i < this.rivals.length; i++) {
          const rv = this.rivals[i];
          if (!rv || !rv.alive) continue;
          o2s.holdouts.push({
            id: rv.id | 0,
            name: rv.name || `Holdout-${rv.id}`,
            speciesId: rv.speciesId || 'eciton',
            personality: rv.personality || 'desperate',
            probes: Math.max(1, Math.round(rv.probes || 30)),
            x: rv.x || 0,
            y: rv.y || 0,
            orbitalProgress: 0,
            orbitalUnlocked: false,
            launchCooldown: 0,
            alive: true
          });
        }
      }
    }
  },

  /**
   * Issues one of the 4 approved O2S tools via Wave B2's fixed-arrival light-lag relay queue.
   * Uses `this.rng.space` exclusively and draws from the shared orbital energy pool.
   */
  issueO2STool({
    tool,
    targetBodyId = 0,
    x = 0,
    y = 0,
    targetFaction = 1,
    payloadMode = 'relay'
  } = {}) {
    const sp = this.space;
    if (!sp || !sp.unlocked || !sp.o2s) {
      return { ok: false, reason: 'space_locked' };
    }
    if (!VALID_O2S_TOOLS.includes(tool)) {
      return { ok: false, reason: 'invalid_tool' };
    }
    const o2s = sp.o2s;
    const toolCfg = GAME.space.o2s.tools[tool];
    const body = this.getSpaceBody(targetBodyId | 0);
    if (!body) {
      return { ok: false, reason: 'invalid_body' };
    }

    const remCd = o2s.cooldowns[tool] || 0;
    if (remCd > 0) {
      return { ok: false, reason: 'on_cooldown', remainingTicks: Math.ceil(remCd) };
    }
    if (o2s.orbitalEnergy < toolCfg.energyCost) {
      return { ok: false, reason: 'insufficient_energy', needed: toolCfg.energyCost, have: o2s.orbitalEnergy };
    }

    const safeX = clamp(Number.isFinite(x) ? x : 0, -0.95, 0.95);
    const safeY = clamp(Number.isFinite(y) ? y : 0, -0.84, 0.84);
    const safeMode = VALID_DROP_MODES.includes(payloadMode) ? payloadMode : 'relay';
    const ownerAtIssue = body.owner | 0;
    let warning = null;

    if (tool === 'kinetic_rod') {
      warning = 'KINETIC ROD WARNING — UNCONDITIONAL IMPACT AT ARRIVAL (FRIENDLY PROBES NOT SPARED · BURNS FINITE CRUST)';
    }

    const relayRes = this.issueSpaceCommand({
      targetNodeId: body.id,
      targetType: 'body',
      targetEntityId: body.id,
      action: `o2s_${tool}`,
      payload: {
        tool,
        x: safeX,
        y: safeY,
        targetFaction: targetFaction | 0,
        payloadMode: safeMode,
        ownerAtIssue
      }
    });

    if (!relayRes || !relayRes.ok) {
      return {
        ok: false,
        reason: relayRes?.reason || 'relay_failed',
        msg: relayRes?.msg || 'RELAY UNREACHABLE'
      };
    }

    // Commit orbital energy spend & cooldown only after relay command is accepted
    o2s.orbitalEnergy = Math.max(0, o2s.orbitalEnergy - toolCfg.energyCost);
    o2s.cooldowns[tool] = toolCfg.cooldownTicks;

    const tick = sp.relays ? sp.relays.tick : (sp.tickSeq | 0);
    if (warning) {
      pushO2SWarning(o2s, tick, tool, body.id, warning);
      this.logEvent(warning);
    } else {
      this.logEvent(`O2S ${tool.toUpperCase()} DISPATCHED TO ${body.name.toUpperCase()}`);
    }

    return {
      ok: true,
      cmdId: relayRes.cmdId,
      arrivalTick: relayRes.arrivalTick,
      lagSec: relayRes.lagSec,
      hops: relayRes.hops,
      tool,
      targetBodyId: body.id,
      ownerAtIssue,
      warning
    };
  },

  /**
   * Executes an arrived O2S command on either a hydrated focused world (live NMBEngine)
   * or a dehydrated world (DehydratedPlanetRecord + bounded o2sLog).
   */
  _executeO2SCommand(cmd, body) {
    const sp = this.space;
    if (!sp || !sp.o2s || !body || !cmd) return null;
    const o2s = sp.o2s;
    const p = cmd.payload || {};
    const tool = p.tool || (typeof cmd.action === 'string' ? cmd.action.slice(4) : '');
    const toolCfg = GAME.space.o2s.tools[tool];
    if (!toolCfg) return null;

    const tick = sp.relays ? sp.relays.tick : (sp.tickSeq | 0);
    const isHydrated = (body.id | 0) === (sp.focusedPlanetId | 0);
    const rec = sp.planets ? sp.planets[body.id] : null;
    const meta = sp.activeMeta ? sp.activeMeta[body.id] : null;
    const sx = clamp(Number.isFinite(p.x) ? p.x : 0, -0.95, 0.95);
    const sy = clamp(Number.isFinite(p.y) ? p.y : 0, -0.84, 0.84);
    const targetFaction = Number.isFinite(p.targetFaction) ? (p.targetFaction | 0) : 1;
    const ownerAtIssue = Number.isFinite(p.ownerAtIssue) ? (p.ownerAtIssue | 0) : (body.owner | 0);
    const ownerAtImpact = body.owner | 0;

    let result = {
      tick,
      tool,
      bodyId: body.id,
      hydrated: isHydrated,
      x: sx,
      y: sy,
      crustBurned: 0,
      ownerAtIssue,
      ownerAtImpact,
      ownerChangedDuringLag: ownerAtIssue !== ownerAtImpact
    };

    if (tool === 'shade_array') {
      // Starves target rival solar window -> Recession brownout, 0 crust burned
      const dur = toolCfg.durationSec;
      o2s.activeShades[body.id] = { factionId: targetFaction, timer: dur };
      if (isHydrated) {
        if (this.m4 && this.m4.enabled) {
          this.m4.shadeOcclusion = toolCfg.supplyDrop;
        }
        if (meta) meta.shadeTimer = Math.max(meta.shadeTimer || 0, dur);
        if (rec) rec.shadeTimer = Math.max(rec.shadeTimer || 0, dur);
        if (Array.isArray(this.rivals)) {
          for (let r = 0; r < this.rivals.length; r++) {
            const rv = this.rivals[r];
            if (!rv || !rv.alive) continue;
            if (targetFaction <= 0 || rv.id === targetFaction) {
              rv.shadedTimer = Math.max(rv.shadedTimer || 0, dur);
              rv.power = Math.max(0.25, (rv.power || 1.0) * (1 - toolCfg.supplyDrop * 0.4));
            }
          }
        }
      } else if (rec) {
        rec.shadeTimer = Math.max(rec.shadeTimer || 0, dur);
        rec.energy = Math.max(0, rec.energy * (1 - toolCfg.supplyDrop));
      }
      result.durationSec = dur;
      result.crustBurned = 0;
      this.logEvent(`SHADE ARRAY ACTIVE ON ${body.name.toUpperCase()} (0 CRUST BURNED)`);
      this._emitAudio('o2s_pulse', sx, sy, 0.7, body.id, 0);
    } else if (tool === 'kinetic_rod') {
      // E31: Unconditional impact at arrivalTick even if sector owner changed during lag.
      // Friendly probes are NOT spared; finite crust mass is permanently burned and recorded in ledger.
      const availMass = isHydrated ? Math.max(0, this.remainingPlanetMass) : Math.max(0, rec ? rec.remainingMass : body.remainingMass);
      const burnMass = Math.min(availMass, toolCfg.crustBurnMass);
      let friendlyKilled = 0;
      let rivalKilled = 0;

      if (isHydrated) {
        this.remainingPlanetMass = Math.max(0, this.remainingPlanetMass - burnMass);
        body.remainingMass = this.remainingPlanetMass;
        if (meta) {
          meta.remainingMass = this.remainingPlanetMass;
          meta.crustBurned = (meta.crustBurned || 0) + burnMass;
        }
        if (rec) {
          rec.remainingMass = this.remainingPlanetMass;
          rec.crustBurned = (rec.crustBurned || 0) + burnMass;
        }

        // Damage/clear probes in impact radius (friendly probes NOT spared!)
        const r2 = toolCfg.radius * toolCfg.radius;
        const hw = Math.min(this.maxProbes || 0, this._highWaterSlot || 0);
        for (let i = 0; i < hw; i++) {
          if (!this.alive[i]) continue;
          const dx = this.px[i] - sx;
          const dy = this.py[i] - sy;
          if (dx * dx + dy * dy <= r2) {
            if (this.rng.space() < toolCfg.probeDamageFrac) {
              const fac = this.faction[i];
              this.killProbe(i);
              if (fac === 0) friendlyKilled++;
              else rivalKilled++;
            }
          }
        }

        // Crack rival fortifications / cores and spike surrender pressure
        if (Array.isArray(this.rivals)) {
          for (let r = 0; r < this.rivals.length; r++) {
            const rv = this.rivals[r];
            if (!rv || !rv.alive) continue;
            const d = Math.hypot(rv.x - sx, rv.y - sy);
            if (d <= toolCfg.radius * 2.5 || rv.id === targetFaction) {
              rv.hp = Math.max(0, (rv.hp || 280) - toolCfg.fortDamage);
              rv.surrenderPressure = Math.min(1.0, (rv.surrenderPressure || 0) + toolCfg.surrenderSpike);
              const lost = Math.min(rv.probes || 0, Math.max(1, Math.round((rv.probes || 0) * 0.18)));
              rv.probes = Math.max(0, (rv.probes || 0) - lost);
              rivalKilled += lost;
              if (rv.hp <= 0) rv.alive = false;
            }
          }
        }
      } else if (rec) {
        rec.remainingMass = Math.max(0, rec.remainingMass - burnMass);
        body.remainingMass = rec.remainingMass;
        rec.crustBurned = (rec.crustBurned || 0) + burnMass;

        // Friendly probes NOT spared on dehydrated worlds either
        if (rec.playerProbes > 0) {
          friendlyKilled = Math.min(rec.playerProbes, Math.max(1, Math.round(rec.playerProbes * 0.20)));
          rec.playerProbes = Math.max(0, rec.playerProbes - friendlyKilled);
          rec.playerSoldiers = Math.min(rec.playerSoldiers, rec.playerProbes);
          rec.playerDirectors = Math.min(rec.playerDirectors, rec.playerProbes);
        }
        if (rec.rivalTotalProbes > 0) {
          rivalKilled = Math.min(rec.rivalTotalProbes, Math.max(1, Math.round(rec.rivalTotalProbes * 0.25)));
          rec.rivalTotalProbes = Math.max(0, rec.rivalTotalProbes - rivalKilled);
          rec.rivalPowerSum = Math.max(0, rec.rivalPowerSum * 0.78);
          if (rec.rivalTotalProbes <= 0) rec.rivalAliveCount = 0;
        }
        rec.exhaustion = Math.min(1.0, (rec.exhaustion || 0) + toolCfg.surrenderSpike);
      }

      if (typeof this.recordKineticRodBurn === 'function') {
        this.recordKineticRodBurn(burnMass);
      } else if (sp.ledger) {
        sp.ledger.kineticRodBurned = (sp.ledger.kineticRodBurned || 0) + burnMass;
        sp.ledger.kineticRodBurnedMass = sp.ledger.kineticRodBurned;
      }

      result.crustBurned = burnMass;
      result.friendlyKilled = friendlyKilled;
      result.rivalKilled = rivalKilled;
      this.logEvent(`KINETIC ROD IMPACT ON ${body.name.toUpperCase()} (−${Math.round(burnMass)} CRUST MASS)`);
      this._emitAudio('o2s_impact', sx, sy, 1.0, body.id, 0);
    } else if (tool === 'relay_drop') {
      const mode = VALID_DROP_MODES.includes(p.payloadMode) ? p.payloadMode : 'relay';
      result.payloadMode = mode;
      if (isHydrated) {
        if (mode === 'relay') {
          this.bivouacs.push({ x: sx, y: sy, hp: toolCfg.relayHp, kind: 'relay', active: true });
          if (typeof this.revealFog === 'function') this.revealFog(sx, sy, 0.044);
        } else if (mode === 'squad') {
          let spawned = 0;
          for (let k = 0; k < toolCfg.squadSize; k++) {
            const ang = (k / toolCfg.squadSize) * Math.PI * 2;
            const slot = this.spawnProbe(
              clamp(sx + Math.cos(ang) * 0.012, -0.95, 0.95),
              clamp(sy + Math.sin(ang) * 0.012, -0.84, 0.84),
              CAT_SOLDIER,
              1,
              0,
              OUT_NORMAL,
              -1
            );
            if (slot >= 0) spawned++;
          }
          result.spawned = spawned;
        } else if (mode === 'quarantine_smelter') {
          this.caches.push({
            x: sx,
            y: sy,
            stored: 0,
            cap: toolCfg.cacheCap,
            faction: 0,
            isQuarantine: true,
            qQueue: 0,
            qProgress: 0
          });
          if (typeof this.revealFog === 'function') this.revealFog(sx, sy, 0.028);
        }
      } else if (rec) {
        if (mode === 'relay') {
          rec.playerRelays = (rec.playerRelays || 0) + 1;
        } else if (mode === 'squad') {
          rec.playerProbes = (rec.playerProbes || 0) + toolCfg.squadSize;
          rec.playerSoldiers = (rec.playerSoldiers || 0) + toolCfg.squadSize;
          result.spawned = toolCfg.squadSize;
        } else if (mode === 'quarantine_smelter') {
          rec.playerCaches = (rec.playerCaches || 0) + 1;
          rec.playerQuarantineSmelters = (rec.playerQuarantineSmelters || 0) + 1;
        }
      }
      this.logEvent(`ORBITAL DROP (${mode.toUpperCase()}) ON ${body.name.toUpperCase()}`);
      this._emitAudio('o2s_pulse', sx, sy, 0.65, body.id, 0);
    } else if (tool === 'signal_jam') {
      const dur = toolCfg.durationSec;
      o2s.activeJams[body.id] = { factionId: targetFaction, timer: dur };
      let milledCount = 0;
      if (isHydrated) {
        if (meta) meta.jamTimer = Math.max(meta.jamTimer || 0, dur);
        if (rec) rec.jamTimer = Math.max(rec.jamTimer || 0, dur);

        // Reuse Phase A m2.swarm mill pool (millPoolSize: 32) respecting sink ball (3) > lure (2) > mill (1)
        const sw = this.m2 && this.m2.swarm;
        if (sw && typeof this._assignSwarmPool === 'function') {
          let freeSlot = -1;
          for (let m = 0; m < sw.millPoolSize; m++) {
            if (!sw.millActive[m]) {
              freeSlot = m;
              break;
            }
          }
          if (freeSlot >= 0) {
            sw.millActive[freeSlot] = 1;
            sw.millCx[freeSlot] = sx;
            sw.millCy[freeSlot] = sy;
            sw.millR[freeSlot] = Math.max(0.03, toolCfg.radius * 0.5);
            sw.millTtl[freeSlot] = toolCfg.millTtl;
            sw.millFaction[freeSlot] = Math.max(1, targetFaction);
            sw.millLureOwner[freeSlot] = -1; // mill priority = 1 (never overrides lure=2 or sink=3)
            sw.millCount[freeSlot] = 0;
            sw.activeMillSlots++;

            const r2 = toolCfg.radius * toolCfg.radius;
            const hw = Math.min(this.maxProbes || 0, this._highWaterSlot || 0);
            for (let i = 0; i < hw; i++) {
              if (!this.alive[i]) continue;
              const fac = this.faction[i];
              if (fac === 0) continue; // jam targets enemy probes
              if (targetFaction > 0 && fac !== targetFaction) continue;
              const dx = this.px[i] - sx;
              const dy = this.py[i] - sy;
              if (dx * dx + dy * dy <= r2) {
                if (this._assignSwarmPool(i, freeSlot)) {
                  milledCount++;
                }
              }
            }
            if (milledCount === 0 && typeof this._dissolveMillSlot === 'function') {
              this._dissolveMillSlot(freeSlot);
            }
          }
        }
        // Disrupt rival command links
        if (Array.isArray(this.rivals)) {
          for (let r = 0; r < this.rivals.length; r++) {
            const rv = this.rivals[r];
            if (!rv || !rv.alive) continue;
            if (targetFaction <= 0 || rv.id === targetFaction) {
              rv.jammedTimer = Math.max(rv.jammedTimer || 0, dur);
            }
          }
        }
      } else if (rec) {
        rec.jamTimer = Math.max(rec.jamTimer || 0, dur);
      }
      result.durationSec = dur;
      result.milledCount = milledCount;
      this.logEvent(`SIGNAL JAM ACTIVE ON ${body.name.toUpperCase()}`);
      this._emitAudio('o2s_pulse', sx, sy, 0.75, body.id, 0);
    }

    pushO2SLog(o2s, body.id, result);
    pushO2SPulse(o2s, body.id, tool, sx, sy);
    return result;
  },

  _tickHoldoutRaiders(dt) {
    const sp = this.space;
    const o2s = sp.o2s;
    const cfg = GAME.space.o2s.holdouts;
    const bodies = sp.bodies || [];
    const homeX = bodies.length > 0 ? sp.bodyX[0] : 0;
    const homeY = bodies.length > 0 ? sp.bodyY[0] : 0;

    // 1. Advance Holdout orbital thresholds & launch orbital raiders (R38, E14)
    for (let i = 0; i < o2s.holdouts.length; i++) {
      const h = o2s.holdouts[i];
      if (!h.alive) continue;

      // Sync surviving probes from Home World (hydrated or dehydrated)
      let liveProbes = h.probes;
      if (sp.focusedPlanetId === 0 && Array.isArray(this.rivals)) {
        for (let r = 0; r < this.rivals.length; r++) {
          if (this.rivals[r].id === h.id) {
            if (!this.rivals[r].alive) {
              h.alive = false;
              liveProbes = 0;
            } else {
              liveProbes = Math.max(1, Math.round(this.rivals[r].probes || 1));
              h.probes = liveProbes;
            }
            break;
          }
        }
      } else if (sp.planets && sp.planets[0]) {
        if (sp.planets[0].rivalAliveCount <= 0) {
          h.alive = false;
          liveProbes = 0;
        }
      }
      if (!h.alive) continue;

      if (!h.orbitalUnlocked) {
        const gain = Math.max(cfg.minProgressPerSec, liveProbes * cfg.progressPerProbeSec) * dt;
        h.orbitalProgress += gain;
        if (h.orbitalProgress >= cfg.orbitalThreshold) {
          h.orbitalProgress = cfg.orbitalThreshold;
          h.orbitalUnlocked = true;
          h.launchCooldown = 0;
          this.logEvent(`HOLDOUT ${h.name.toUpperCase()} ENTERED ORBIT — LAUNCHING RAIDERS`);
        }
      }

      if (h.orbitalUnlocked) {
        h.launchCooldown = Math.max(0, h.launchCooldown - dt);
        if (h.launchCooldown <= 0 && o2s.holdoutRaiders.length < cfg.maxRaiders) {
          h.launchCooldown = cfg.raiderLaunchIntervalSec;
          // Target either Home World's Mass Driver (0) or race for nearest unowned moon
          let targetKind = 'mass_driver';
          let targetBodyId = 0;
          if (this.rng.space() < 0.45) {
            let bestMoonId = -1;
            let bestDist = Infinity;
            for (let b = 1; b < bodies.length; b++) {
              if (bodies[b].kind === 'moon' && bodies[b].owner !== 0) {
                const d = Math.hypot(sp.bodyX[b] - homeX, sp.bodyY[b] - homeY);
                if (d < bestDist) {
                  bestDist = d;
                  bestMoonId = bodies[b].id;
                }
              }
            }
            if (bestMoonId >= 0) {
              targetKind = 'moon_race';
              targetBodyId = bestMoonId;
            }
          }
          o2s.holdoutRaiders.push({
            id: o2s.raiderSeq++,
            holdoutId: h.id,
            faction: h.id,
            targetKind,
            targetBodyId,
            x: homeX + (this.rng.space() - 0.5) * 0.04,
            y: homeY + (this.rng.space() - 0.5) * 0.04,
            hp: cfg.raiderHp,
            maxHp: cfg.raiderHp,
            dps: cfg.raiderDps
          });
          this._emitAudio('holdout_raider', 0, 0, 0.75, h.id, 0);
        }
      }
    }

    // 2. Tick active Holdout orbital raiders (interceptable by Wave B3 Patrols; never locks zoom-back E14)
    const raiders = o2s.holdoutRaiders;
    const routes = sp.patrols?.routes || [];
    const patCfg = GAME.space.patrol;
    for (let i = raiders.length - 1; i >= 0; i--) {
      const rd = raiders[i];
      if (rd.hp <= 0) {
        raiders[i] = raiders[raiders.length - 1];
        raiders.pop();
        continue;
      }

      // Check interception by player automated patrol routes
      for (let p = 0; p < routes.length; p++) {
        const rt = routes[p];
        if (rt.alive === false || rt.faction !== 0 || rt.status === 'retreating') continue;
        const dPat = Math.hypot(rt.x - rd.x, rt.y - rd.y);
        if (dPat <= (patCfg?.engageRadius ?? 0.22)) {
          rd.hp -= (patCfg?.baseSquadDps ?? 24) * dt;
          rt.strength = Math.max(0, rt.strength - rd.dps * 0.5 * dt);
          if (rd.hp <= 0) {
            rt.kills++;
            rt.intercepts++;
            this._emitAudio('patrol_intercept', 0, 0, 0.7, rt.id, 0.1);
            break;
          }
        }
      }
      if (rd.hp <= 0) {
        raiders[i] = raiders[raiders.length - 1];
        raiders.pop();
        continue;
      }

      // Move toward target body
      let tx = homeX;
      let ty = homeY;
      for (let b = 0; b < bodies.length; b++) {
        if (bodies[b].id === rd.targetBodyId) {
          tx = sp.bodyX[b];
          ty = sp.bodyY[b];
          break;
        }
      }
      const dist = Math.hypot(tx - rd.x, ty - rd.y);
      if (dist > 0.04) {
        const step = Math.min(dist, cfg.raiderSpeed * dt);
        rd.x += ((tx - rd.x) / dist) * step;
        rd.y += ((ty - rd.y) / dist) * step;
      } else if (rd.targetKind === 'mass_driver') {
        // Degrade Home World Mass Driver throughput cleanly without locking zoom-back
        o2s.driverDegradeTimers[0] = Math.max(o2s.driverDegradeTimers[0] || 0, cfg.driverDegradeDurSec);
      } else if (rd.targetKind === 'moon_race') {
        const moon = this.getSpaceBody(rd.targetBodyId);
        if (moon && moon.owner === -1) {
          moon.owner = rd.faction;
          this.logEvent(`HOLDOUT RAIDER CLAIMED ${moon.name.toUpperCase()}`);
        }
      }
    }

    // 3. Decay Mass Driver degrade timers
    const dKeys = Object.keys(o2s.driverDegradeTimers);
    for (let i = 0; i < dKeys.length; i++) {
      const k = dKeys[i];
      const rem = o2s.driverDegradeTimers[k];
      if (rem > dt) o2s.driverDegradeTimers[k] = rem - dt;
      else delete o2s.driverDegradeTimers[k];
    }
  },

  _tickSpaceO2S(dt) {
    const sp = this.space;
    if (!sp || !sp.unlocked || !sp.o2s) return;
    const o2s = sp.o2s;
    const cfg = GAME.space.o2s;
    const tickRateHz = GAME.space.tickRateHz || 10;

    // 1. Regenerate shared orbital energy pool
    o2s.orbitalEnergyCap = cfg.orbitalEnergyCap + (sp.mods?.spaceOrbitalEnergy || 0);
    if (o2s.orbitalEnergy < o2s.orbitalEnergyCap) {
      o2s.orbitalEnergy = Math.min(
        o2s.orbitalEnergyCap,
        o2s.orbitalEnergy + cfg.orbitalEnergyRegenPerSec * dt
      );
    }

    // 2. Tick down O2S tool cooldowns (in 10 Hz ticks)
    const tickDelta = dt * tickRateHz;
    for (let i = 0; i < VALID_O2S_TOOLS.length; i++) {
      const tId = VALID_O2S_TOOLS[i];
      const c = o2s.cooldowns[tId] || 0;
      if (c > 0) o2s.cooldowns[tId] = c > tickDelta ? c - tickDelta : 0;
    }

    // 3. Tick active hydrated shades & jams
    const shadeKeys = Object.keys(o2s.activeShades);
    for (let i = 0; i < shadeKeys.length; i++) {
      const k = shadeKeys[i];
      const s = o2s.activeShades[k];
      if (s.timer > dt) s.timer -= dt;
      else delete o2s.activeShades[k];
    }
    if (this.m4 && this.m4.enabled) {
      const focusedShade = o2s.activeShades[sp.focusedPlanetId | 0];
      this.m4.shadeOcclusion = (focusedShade && focusedShade.timer > 0) ? (cfg.tools?.shade_array?.supplyDrop ?? 0.5) : 0;
    }
    const jamKeys = Object.keys(o2s.activeJams);
    for (let i = 0; i < jamKeys.length; i++) {
      const k = jamKeys[i];
      const j = o2s.activeJams[k];
      if (j.timer > dt) j.timer -= dt;
      else delete o2s.activeJams[k];
    }

    // 4. Tick visual pulses (swap-remove)
    const pulses = o2s.visualPulses;
    for (let i = pulses.length - 1; i >= 0; i--) {
      pulses[i].age += dt;
      if (pulses[i].age >= pulses[i].ttl) {
        pulses[i] = pulses[pulses.length - 1];
        pulses.pop();
      }
    }

    // 5. Tick Holdout Orbital Raiders (R38, E14)
    this._tickHoldoutRaiders(dt);
  }
};
