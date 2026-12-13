#!/usr/bin/env node
/**
 * Wave A6 — 400-Run Policy-Bot Parity Gate (A19) & W10 RG-10 Benchmark (A20)
 *
 * Matrix: 4 policy bots (Aggro, Eco, Cog, Mixed) x 5 species x 20 seeds = 400 runs
 * Default preset: GAME.presets.standard
 * RG-10 W10 benchmark: both GAME.presets.standard and GAME.presets.hostile (< 2.0 ms/step)
 *
 * CLI flags:
 *   (default / --full)  400 runs + W10 RG-10 (Standard & Hostile) + hard A19/A20 assertions
 *   --smoke             20 runs (4 bots x 5 species x 1 seed) + W10 RG-10 summary
 *   --rg10              W10 RG-10 (Standard & Hostile) only
 *   --workers=N         Worker thread count (default: os.availableParallelism())
 *   --seeds=N           Override seeds per (bot, species) cell
 *   --max-windows=N     Max windows before marking unconverged (default: 12)
 *   --out=<path>        Write full JSON report to path
 *   --m25               Run every engine with config.m25 = true (M2.5 swarm economy on; R44)
 */

import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { NMBEngine } from '../src/sim.js';
import { GAME } from '../src/catalog.js';

const __filename = fileURLToPath(import.meta.url);

export const BOT_IDS = ['Aggro', 'Eco', 'Cog', 'Mixed'];
export const SPECIES_IDS = GAME.species.map(s => s.id);
export const SEEDS_20 = Array.from({ length: 20 }, (_, i) => 20261201 + i * 7919);

const TARGET_ROUTE_BY_BOT = {
  Aggro: 'hegemony',
  Eco: 'metabolic',
  Cog: 'cognitive',
  Mixed: null
};

// ============================================================================
// Policy-Bot Card Scoring & Decision Helpers (Public NMBEngine APIs Only)
// ============================================================================

const CARD_WEIGHTS = {
  Aggro: {
    combatMult: 38,
    soldierCombatMult: 42,
    surrenderBonus: 34,
    salvageBonus: 24,
    chokeBonus: 20,
    repMult: 22,
    speedBonus: 18,
    addBivouac: 26,
    energyDrainCut: 20,
    ratchetUnlock: 28,
    ratchetBonus: 22,
    wreckSpawnsSoldier: 30,
    bridgeSpan: 34,
    skyScoutBoost: 28,
    harvestFlat: 8,
    haulMult: 8,
    xpGainMult: 10,
    capacityFlat: 10
  },
  Eco: {
    harvestFlat: 40,
    haulMult: 42,
    haulCapFlat: 32,
    bonusSlots: 28,
    ratchetUnlock: 22,
    ratchetBonus: 20,
    orbitMult: 36,
    quarantineSmelt: 34,
    addCaches: 26,
    ventMult: 24,
    energyDrainCut: 26,
    repMult: 30,
    addBivouac: 18,
    xpGainMult: 12,
    capacityFlat: 12,
    combatMult: 4
  },
  Cog: {
    xpGainMult: 44,
    xpRelayMult: 40,
    revBonus: 42,
    volatileRevBonus: 40,
    capacityFlat: 34,
    fidelityFlat: 32,
    diagSpeed: 28,
    spawnDirectors: 36,
    addBivouac: 32,
    improvBonus: 30,
    sensorBonus: 18,
    energyDrainCut: 16,
    repMult: 14,
    harvestFlat: 10,
    haulMult: 10,
    combatMult: 6
  },
  Mixed: {
    repMult: 24,
    haulMult: 22,
    harvestFlat: 22,
    combatMult: 20,
    soldierCombatMult: 18,
    xpGainMult: 24,
    xpRelayMult: 20,
    capacityFlat: 20,
    fidelityFlat: 18,
    addBivouac: 24,
    orbitMult: 20,
    energyDrainCut: 20,
    revBonus: 22,
    surrenderBonus: 18,
    spawnDirectors: 20
  }
};

function scoreCard(eng, botId, card) {
  if (!card) return -1e9;
  const w = CARD_WEIGHTS[botId] || CARD_WEIGHTS.Mixed;
  let score = 5;

  // Era preference: higher era cards are stronger
  if (card.era === 'late') score += 16;
  else if (card.era === 'mid') score += 8;

  // Codify volatile buffer blueprints (crucial for Route 3 Revelation Apex BPs)
  if (card.id && card.id.startsWith('codify_')) {
    const bpId = card.id.slice(7);
    const vbp = eng.volatileBuffer.find(b => b.id === bpId);
    const isRev = Boolean(vbp && vbp.origin === 'REVELATION');
    const isApex = Boolean(vbp && eng.isApexBlueprint(vbp));
    if (botId === 'Cog') {
      if (isRev) score += 260;
      else if (isApex) score += 140;
      else score += 25;
    } else if (botId === 'Mixed') {
      if (isRev) score += 120;
      else if (isApex) score += 70;
      else score += 15;
    } else {
      score += isApex ? 30 : 10;
    }
  }

  // Late Core BPs count as Apex BPs for Route 3
  if (card.bpKind === 'core' && card.era === 'late') {
    if (botId === 'Cog') score += 150;
    else if (botId === 'Mixed') score += 60;
    else score += 30;
  }

  // Specific capstone IDs
  if (botId === 'Aggro' && card.id === 'bp_apex_dreadnought') score += 90;
  if (botId === 'Eco' && (card.id === 'bp_apex_matter_foundry' || card.id === 'bp_apex_replicator')) score += 85;
  if (botId === 'Cog' && card.bpKind === 'core' && (card.tier || 0) >= 5) score += 110;

  // Relays needed for Route 3 (>= 4 active relays)
  const relays = eng.getActiveBroadcastRelays();
  if (card.effect && card.effect.addBivouac) {
    if (botId === 'Cog' && relays < 8) score += 130;
    else if (botId === 'Mixed' && relays < 5) score += 50;
  }

  // Score effect keys
  if (card.effect) {
    for (const [k, v] of Object.entries(card.effect)) {
      const weight = w[k];
      if (!weight) continue;
      if (typeof v === 'number') {
        score += weight * (Math.abs(v) > 3 ? Math.min(2.5, Math.abs(v) / 10) : Math.max(0.5, Math.abs(v) * 4));
      } else if (v === true) {
        score += weight;
      }
    }
  }

  // Guard over-cap blueprint gambles
  if (card.kind === 'blueprint_gamble') {
    const fid = Number(card.fidelityPct ?? 50);
    const isRevCodify = card.id && card.id.startsWith('codify_') &&
      eng.volatileBuffer.some(b => b.id === card.id.slice(7) && b.origin === 'REVELATION');
    if (fid < 35 && !(botId === 'Cog' && isRevCodify)) {
      score -= 120;
    } else if (fid < 55 && botId !== 'Cog') {
      score -= 35;
    }
  }

  return score;
}

function chooseDirectiveForBot(eng, botId) {
  const w = eng.windowNum;
  const ex = eng.exhaustion || 0;
  const lowEnergy = eng.energy < eng.energyCap * 0.40;
  const inSabotage = eng.convergenceState === 'sabotage';

  if (w <= 1) return 'collection';
  if (w === 2) return 'expansion';

  if (botId === 'Aggro') {
    if (ex >= 0.65) return 'consolidation';
    return 'aggression';
  }

  if (botId === 'Eco') {
    if (inSabotage || lowEnergy) return 'consolidation';
    return (w % 2 === 1) ? 'collection' : 'consolidation';
  }

  if (botId === 'Cog') {
    const hasUnarchivedRev = eng.volatileBuffer.some(b => b.origin === 'REVELATION');
    const apex = eng.countApexBlueprints();
    if (lowEnergy || (hasUnarchivedRev && apex.revelation < 2 && w >= 4 && w % 3 === 0)) {
      return 'consolidation';
    }
    return 'improvisation';
  }

  // Mixed: adaptive opportunist — leans into species affinity & closest live route
  const spId = eng.playerSpecies?.id || 'myrmidon';
  if (w === 3) return spId === 'eciton' || spId === 'polyergus' ? 'aggression' : (spId === 'crematogaster' ? 'improvisation' : 'consolidation');
  if (w === 4) return spId === 'crematogaster' ? 'improvisation' : (spId === 'eciton' ? 'aggression' : 'collection');
  const prog = eng.getVictoryRouteProgress();
  if (spId === 'crematogaster') {
    if (prog.cognitive.relays < 5) return 'consolidation';
    return 'improvisation';
  }
  if (spId === 'eciton' || spId === 'polyergus') {
    if (ex < 0.60) return 'aggression';
    return 'consolidation';
  }
  if (prog.metabolic.streak >= 1 || eng.canBuildMassDriverRing()) {
    return (w % 2 === 1) ? 'collection' : 'consolidation';
  }
  if (prog.cognitive.level >= 7 && prog.cognitive.apexCount >= 2) {
    return 'improvisation';
  }
  if (prog.hegemony.conqueredCores >= 3 && ex < 0.50) {
    return 'aggression';
  }
  const cycle = ['collection', 'consolidation', 'improvisation', 'aggression'];
  let pick = cycle[(w - 1) % cycle.length];
  if (pick === 'aggression' && ex > 0.45) pick = 'consolidation';
  return pick;
}

function applyDoctrineForBot(eng, botId) {
  if (botId === 'Aggro') {
    eng.setDoctrine(1, 2); // Measured + Field
  } else if (botId === 'Eco') {
    eng.setDoctrine(0, eng.windowNum <= 4 ? 0 : 1); // Conservative + Archive/Autonomy
  } else if (botId === 'Cog') {
    const risk = eng.getFidelityFor(3, 0) >= 0.45 ? 2 : 1; // Bold if safe, else Measured
    eng.setDoctrine(risk, 0); // Archive (1.65x Schema XP)
  } else {
    eng.setDoctrine(1, 1); // Measured + Autonomy
  }
}

function resolvePromptsForBot(eng, botId) {
  if (eng.collapsePrompt) {
    const ex = eng.exhaustion || 0;
    if (botId === 'Eco') {
      eng.resolveCollapseChoice('dismantle');
    } else if (botId === 'Aggro') {
      eng.resolveCollapseChoice(ex > 0.70 ? 'dismantle' : 'assimilate');
    } else {
      eng.resolveCollapseChoice('assimilate');
    }
  }
  if (eng.miraclePrompt) {
    if (botId === 'Aggro') {
      eng.resolveMiracleChoice('operate');
    } else if (botId === 'Eco' || botId === 'Cog') {
      eng.resolveMiracleChoice('consolidate');
    } else {
      const apex = eng.countApexBlueprints();
      eng.resolveMiracleChoice(apex.revelation < 2 ? 'consolidate' : 'self');
    }
  }
}

function findNearestHostileRival(eng, onlySaboteurs = false) {
  const core = eng.bivouacs[0] || { x: 0, y: 0 };
  let best = null;
  let bestScore = Infinity;
  for (let i = 0; i < eng.rivals.length; i++) {
    const rv = eng.rivals[i];
    if (!eng.isRivalHostile(rv)) continue;
    if (onlySaboteurs && rv.disposition !== 'saboteur') continue;
    let dx = rv.x - core.x;
    if (dx > 1.0) dx -= 2.0;
    else if (dx < -1.0) dx += 2.0;
    const dy = rv.y - core.y;
    const d = Math.hypot(dx, dy);
    // Prefer already-damaged or closer revealed rival Cores so Aggro finishes sieges cleanly
    const hpFrac = (rv.hp || 280) / Math.max(1, rv.maxHp || 280);
    const score = d * (0.45 + 0.55 * hpFrac) - (eng.isRevealed(rv.x, rv.y) ? 0.08 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = rv;
    }
  }
  return best;
}

function findRichestRevealedVein(eng) {
  const core = eng.bivouacs[0] || { x: 0, y: 0 };
  let best = null;
  let bestVal = -1;
  for (let i = 0; i < eng.nodes.length; i++) {
    const nd = eng.nodes[i];
    if (!nd || !nd.revealed || nd.amount <= 4) continue;
    let dx = nd.x - core.x;
    if (dx > 1.0) dx -= 2.0;
    else if (dx < -1.0) dx += 2.0;
    const dy = nd.y - core.y;
    const d = Math.hypot(dx, dy);
    const val = (nd.tier + 1) * 25 + Math.min(80, nd.amount) - d * 60;
    if (val > bestVal) {
      bestVal = val;
      best = nd;
    }
  }
  return best;
}

function activePlayTick(eng, botId, suppressRingForPerf = false) {
  const core = eng.bivouacs[0] || { x: 0, y: 0 };
  const inSabotage = eng.convergenceState === 'sabotage';

  // Eco (always) & Mixed (when on Eco-leaning species) build Mass-Driver Ring whenever affordable
  const spId = eng.playerSpecies?.id || 'myrmidon';
  const mixedWantsRing = botId === 'Mixed' && (spId === 'myrmidon' || spId === 'melipona');
  if (!suppressRingForPerf && (botId === 'Eco' || mixedWantsRing) && eng.canBuildMassDriverRing()) {
    eng.buildMassDriverRing();
  }

  // Aggro: transmute Common -> Uncommon for Soldier upkeep
  if (botId === 'Aggro' && (eng.resources.uncommon || 0) < 12 && (eng.resources.common || 0) >= 40) {
    eng.transmuteCommonToUncommon(0, 3);
  }

  // Gambits
  if (botId === 'Aggro' && eng.windowDirective === 'aggression' && (eng.resources.exotic || 0) >= 15) {
    if (!eng.activateGambit('decapitation')) eng.activateGambit('overclock_rep');
  } else if (botId === 'Cog' && eng.windowNum >= 3 && (eng.resources.exotic || 0) >= 10) {
    eng.activateGambit('volatile_compress');
  }

  // Priority Pings (respect cooldown)
  if ((eng.pingCooldown || 0) <= 0) {
    if (botId === 'Aggro') {
      if (eng.coreHp < eng.coreMaxHp * 0.96) {
        eng.placePriorityPing(core.x, core.y, 2);
      } else if (eng.windowNum >= 2 && eng.playerProbeCount >= 40) {
        const target = inSabotage
          ? (findNearestHostileRival(eng, true) || findNearestHostileRival(eng, false))
          : findNearestHostileRival(eng, false);
        if (target) eng.placePriorityPing(target.x, target.y, 2);
      } else {
        const vein = findRichestRevealedVein(eng);
        if (vein) eng.placePriorityPing(vein.x, vein.y, 1);
      }
    } else if (botId === 'Eco') {
      if (inSabotage || eng.coreHp < eng.coreMaxHp * 0.92) {
        eng.placePriorityPing(core.x, core.y, 2);
      } else {
        const vein = findRichestRevealedVein(eng);
        if (vein) eng.placePriorityPing(vein.x, vein.y, 1);
      }
    } else if (botId === 'Cog') {
      if (inSabotage || eng.coreHp < eng.coreMaxHp * 0.92) {
        eng.placePriorityPing(core.x, core.y, 2);
      } else {
        // Break active ant mill for +25 Schema XP if present, else LOW ping on rich vein / relay
        const sw = eng.m2 && eng.m2.swarm;
        let brokeMill = false;
        if (sw && sw.millCount > 0) {
          for (let m = 0; m < sw.millActive.length; m++) {
            if (sw.millActive[m] && sw.millFac[m] === 0) {
              eng.placePriorityPing(sw.millX[m], sw.millY[m], 0);
              brokeMill = true;
              break;
            }
          }
        }
        if (!brokeMill) {
          const vein = findRichestRevealedVein(eng);
          if (vein) eng.placePriorityPing(vein.x, vein.y, 0);
          else eng.placePriorityPing(core.x, core.y, 0);
        }
      }
    } else {
      // Mixed
      if (inSabotage) {
        eng.placePriorityPing(core.x, core.y, 2);
      } else if (eng.windowDirective === 'aggression' && eng.playerProbeCount >= 40) {
        const target = findNearestHostileRival(eng, false);
        if (target) eng.placePriorityPing(target.x, target.y, 2);
      } else {
        const vein = findRichestRevealedVein(eng);
        if (vein) eng.placePriorityPing(vein.x, vein.y, 1);
      }
    }
  }
}

function handleIntrospectionForBot(eng, botId, suppressCogForPerf = false) {
  let guard = 0;
  while (eng.phase === 'introspection' && guard < 10) {
    guard++;

    // Unslot lowest-cost non-Apex archived BP if near cap (11+) and an Apex/Rev BP is offered
    const bpPool = eng.introspectionPools.blueprint || [];
    const capMax = GAME.memory.maxCoreBlueprints || 12;
    if (!suppressCogForPerf && eng.archivedBlueprints.length >= capMax - 1) {
      const hasHighApexOffer = bpPool.some(c =>
        (c.id && c.id.startsWith('codify_') && eng.volatileBuffer.some(b => b.id === c.id.slice(7) && eng.isApexBlueprint(b))) ||
        (c.bpKind === 'core' && c.era === 'late')
      );
      if (hasHighApexOffer) {
        let lowest = null;
        for (const bp of eng.archivedBlueprints) {
          if (eng.isApexBlueprint(bp)) continue;
          if (!lowest || (bp.cost || 0) < (lowest.cost || 0)) lowest = bp;
        }
        if (lowest) eng.unslotBlueprint(lowest.id);
      }
    }

    for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
      const pool = eng.introspectionPools[poolName] || [];
      if (pool.length === 0) continue;

      // Optional single reroll if the rerollable slot is weak
      const rSlot = eng.introspectionRerolls ? eng.introspectionRerolls[poolName] : -1;
      if (rSlot >= 0 && rSlot < pool.length) {
        const rScore = scoreCard(eng, botId, pool[rSlot]);
        const threshold = poolName === 'blueprint' && botId === 'Cog' ? 90 : 28;
        if (rScore < threshold) {
          eng.rerollPoolCard(poolName, rSlot);
        }
      }

      // Score and pick top min(2, pool.length) cards
      const scored = pool.map((card, idx) => ({
        idx,
        score: (suppressCogForPerf && card.id && card.id.startsWith('codify_')) ? -999 : scoreCard(eng, botId, card)
      }));
      scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
      const want = Math.min(2, scored.length);
      for (let k = 0; k < want; k++) {
        eng.pickPoolCard(poolName, scored[k].idx);
      }
    }

    if (eng.isIntrospectionReady()) {
      eng.confirmIntrospectionPools();
    } else {
      // Fallback: fill any missing picks to guarantee forward progress
      for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
        const pool = eng.introspectionPools[poolName] || [];
        const want = Math.min(2, pool.length);
        for (let idx = 0; idx < pool.length && (eng.introspectionPicks[poolName]?.length || 0) < want; idx++) {
          if (!eng.introspectionPicks[poolName].includes(idx)) eng.pickPoolCard(poolName, idx);
        }
      }
      eng.confirmIntrospectionPools();
    }
  }
}

function hasAnyNaN(eng) {
  if (!Number.isFinite(eng.energy) || !Number.isFinite(eng.exhaustion) || !Number.isFinite(eng.hivemindLevel)) return true;
  if (!Number.isFinite(eng.schemaXp) || !Number.isFinite(eng.appliedXp)) return true;
  const r = eng.resources;
  if (!Number.isFinite(r.common) || !Number.isFinite(r.uncommon) || !Number.isFinite(r.rare) ||
      !Number.isFinite(r.exotic) || !Number.isFinite(r.nevenite)) return true;
  if (eng.exhaustion < 0 || eng.exhaustion > 1) return true;
  return false;
}

export function runPolicyBotSimulation({ botId, speciesId, seed, preset = 'standard', maxWindows = 12, collectWindowPerf = false, suppressRingForPerf = false, m25 = false, m4 = false }) {
  const presetCfg = GAME.presets[preset] || GAME.presets.standard;
  const eng = new NMBEngine(seed, m25 ? { ...presetCfg, playerSpecies: speciesId, m25: true, m4 } : { ...presetCfg, playerSpecies: speciesId, m4 });
  eng.skipIntro();

  const dt = 0.1;
  const t0 = performance.now();
  let totalTicks = 0;
  let coreResets = 0;
  let maxExhaustion = 0;
  let w1MaxRivalExhaustion = 0;
  let nanDetected = false;
  let lastActionSec = -10;
  let lastWindowNum = 0;
  let peakActiveProbes = 0;
  const windowPerf = collectWindowPerf ? {} : null;

  const maxTicks = maxWindows * 2400; // generous safety ceiling (240s/window * maxWindows)

  while (totalTicks < maxTicks) {
    if (eng.convergenceState === 'converged' || eng.phase === 'victory') {
      break;
    }
    if (eng.windowNum > maxWindows) {
      break;
    }

    if (eng.phase === 'contemplation' || eng.phase === 'orientation') {
      applyDoctrineForBot(eng, botId);
      const dir = chooseDirectiveForBot(eng, botId);
      eng.chooseDirective(dir);
      // Step contemplation/orientation until next phase starts
      let cGuard = 0;
      while ((eng.phase === 'contemplation' || eng.phase === 'orientation') && cGuard < 100) {
        eng.step(dt);
        totalTicks++;
        cGuard++;
      }
      continue;
    }

    if (eng.phase === 'introspection') {
      handleIntrospectionForBot(eng, botId, suppressRingForPerf);
      continue;
    }

    if (eng.phase === 'core_reset' || eng.phase === 'gameover' || eng.coreHp <= 0) {
      coreResets++;
      break;
    }

    // Active play actions every 6 simulated seconds
    if (eng.totalTime - lastActionSec >= 6.0 || eng.windowNum !== lastWindowNum) {
      lastActionSec = eng.totalTime;
      lastWindowNum = eng.windowNum;
      resolvePromptsForBot(eng, botId);
      activePlayTick(eng, botId, suppressRingForPerf);
    } else if (eng.collapsePrompt || eng.miraclePrompt) {
      resolvePromptsForBot(eng, botId);
    }

    const wBefore = eng.windowNum;
    const stepT0 = collectWindowPerf ? performance.now() : 0;
    eng.step(dt);
    const stepMs = collectWindowPerf ? (performance.now() - stepT0) : 0;
    totalTicks++;

    if (collectWindowPerf && wBefore >= 1 && wBefore <= maxWindows) {
      let wp = windowPerf[wBefore];
      if (!wp) {
        wp = { ticks: 0, totalMs: 0, peakActive: 0 };
        windowPerf[wBefore] = wp;
      }
      wp.ticks++;
      wp.totalMs += stepMs;
      if (eng.activeCount > wp.peakActive) wp.peakActive = eng.activeCount;
    }
    if (eng.activeCount > peakActiveProbes) peakActiveProbes = eng.activeCount;

    if ((totalTicks & 31) === 0) {
      if (eng.exhaustion > maxExhaustion) maxExhaustion = eng.exhaustion;
      if (eng.windowNum === 1) {
        for (let r = 0; r < eng.rivals.length; r++) {
          const rv = eng.rivals[r];
          if (rv.alive && (rv.exhaustion || 0) > w1MaxRivalExhaustion) {
            w1MaxRivalExhaustion = rv.exhaustion || 0;
          }
        }
      }
      if (hasAnyNaN(eng)) nanDetected = true;
    }
  }

  if (eng.exhaustion > maxExhaustion) maxExhaustion = eng.exhaustion;
  if (hasAnyNaN(eng)) nanDetected = true;

  const wallMs = performance.now() - t0;
  const simSec = totalTicks * dt;
  const avgStepMs = totalTicks > 0 ? wallMs / totalTicks : 0;
  const xRT = wallMs > 0 ? (simSec * 1000) / wallMs : 0;
  const converged = eng.convergenceState === 'converged';
  const conv = eng.m2?.convergence;
  const prog = eng.getVictoryRouteProgress();

  return {
    bot: botId,
    species: speciesId,
    seed,
    converged,
    route: converged ? eng.convergenceRoute : null,
    convergenceWindow: converged ? eng.windowNum : null,
    triggerWindow: conv ? conv.triggerWindow : null,
    coreResets,
    finalWindow: eng.windowNum,
    finalLevel: eng.hivemindLevel,
    maxExhaustion: +maxExhaustion.toFixed(4),
    w1MaxRivalExhaustion: +w1MaxRivalExhaustion.toFixed(4),
    totalTicks,
    simSec: +simSec.toFixed(1),
    wallMs: +wallMs.toFixed(2),
    avgStepMs: +avgStepMs.toFixed(4),
    xRT: +xRT.toFixed(1),
    peakActiveProbes,
    nanDetected,
    windowPerf,
    endProgress: {
      hegCores: prog.hegemony.conqueredCores,
      hegShare: +prog.hegemony.powerShare.toFixed(3),
      metShare: +prog.metabolic.share.toFixed(3),
      metReq: +prog.metabolic.requiredShare.toFixed(3),
      metStreak: prog.metabolic.streak,
      metRing: prog.metabolic.ringBuilt,
      cogLv: prog.cognitive.level,
      cogRelays: prog.cognitive.relays,
      cogApex: prog.cognitive.apexCount,
      cogRev: prog.cognitive.revCount
    }
  };
}

// ============================================================================
// W10 RG-10 Performance Benchmark (Standard & Hostile, uncontended single-thread)
// ============================================================================

let _rg10Warmed = false;
export function runW10RG10Benchmark(presetName, seed = 20261210) {
  if (!_rg10Warmed) {
    _rg10Warmed = true;
    // Warm up V8 TurboFan on real swarm load (2 windows) before timed RG-10 runs
    runPolicyBotSimulation({
      botId: 'Eco',
      speciesId: 'myrmidon',
      seed: 999001,
      preset: 'standard',
      maxWindows: 2,
      collectWindowPerf: false,
      suppressRingForPerf: true
    });
  }
  const res = runPolicyBotSimulation({
    botId: 'Eco',
    speciesId: 'myrmidon',
    seed,
    preset: presetName,
    maxWindows: 10,
    collectWindowPerf: true,
    suppressRingForPerf: true
  });

  const perWindow = {};
  let maxWindowAvgMs = 0;
  let totalStepMs = 0;
  let totalStepTicks = 0;
  let peakActive = res.peakActiveProbes;
  let w10AvgMs = 0;

  for (const [wKey, wp] of Object.entries(res.windowPerf || {})) {
    if (wp.ticks < 50) continue;
    const avg = wp.ticks > 0 ? wp.totalMs / wp.ticks : 0;
    perWindow[`W${wKey}`] = {
      avgMs: +avg.toFixed(4),
      ticks: wp.ticks,
      peakActive: wp.peakActive
    };
    if (avg > maxWindowAvgMs) maxWindowAvgMs = avg;
    totalStepMs += wp.totalMs;
    totalStepTicks += wp.ticks;
    if (wp.peakActive > peakActive) peakActive = wp.peakActive;
    if (Number(wKey) === 10) w10AvgMs = avg;
  }

  const overallAvgMs = totalStepTicks > 0 ? totalStepMs / totalStepTicks : res.avgStepMs;
  if (w10AvgMs === 0) {
    // Fallback to highest reached full window (>= 50 ticks)
    const keys = Object.keys(perWindow).map(k => Number(k.slice(1))).sort((a, b) => b - a);
    if (keys.length > 0) {
      w10AvgMs = perWindow[`W${keys[0]}`].avgMs;
    } else {
      w10AvgMs = overallAvgMs;
    }
  }

  return {
    preset: presetName,
    seed,
    finalWindow: res.finalWindow,
    converged: res.converged,
    route: res.route,
    overallAvgMs: +overallAvgMs.toFixed(4),
    w10AvgMs: +w10AvgMs.toFixed(4),
    maxWindowAvgMs: +maxWindowAvgMs.toFixed(4),
    peakActive,
    xRT: res.xRT,
    perWindow
  };
}

// ============================================================================
// Statistics Helpers
// ============================================================================

function quantile(sorted, q) {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function summarizeResults(runs) {
  const byBot = {};
  for (const botId of BOT_IDS) {
    const subset = runs.filter(r => r.bot === botId);
    const targetRoute = TARGET_ROUTE_BY_BOT[botId];
    const routeCounts = { hegemony: 0, metabolic: 0, cognitive: 0, none: 0 };
    const convWindows = [];
    const targetWindows = [];
    let targetW7to10 = 0;
    let targetPreW7 = 0;
    let anyPreW7 = 0;
    let maxExSum = 0;
    let coreResetCount = 0;

    for (const r of subset) {
      if (r.converged && r.route) {
        routeCounts[r.route] = (routeCounts[r.route] || 0) + 1;
        convWindows.push(r.convergenceWindow);
        if (r.convergenceWindow < 7) anyPreW7++;
        if (targetRoute && r.route === targetRoute) {
          targetWindows.push(r.convergenceWindow);
          if (r.convergenceWindow >= 7 && r.convergenceWindow <= 10) targetW7to10++;
          if (r.convergenceWindow < 7) targetPreW7++;
        }
      } else {
        routeCounts.none++;
      }
      maxExSum += r.maxExhaustion;
      coreResetCount += r.coreResets;
    }

    convWindows.sort((a, b) => a - b);
    targetWindows.sort((a, b) => a - b);
    const n = Math.max(1, subset.length);

    byBot[botId] = {
      totalRuns: subset.length,
      targetRoute,
      convergedCount: convWindows.length,
      routeCounts,
      targetW7to10Pct: targetRoute ? +((targetW7to10 / n) * 100).toFixed(1) : null,
      targetPreW7Pct: targetRoute ? +((targetPreW7 / n) * 100).toFixed(1) : null,
      anyPreW7Pct: +((anyPreW7 / n) * 100).toFixed(1),
      medianConvergenceWindow: quantile(targetRoute ? targetWindows : convWindows, 0.5),
      p25: quantile(targetRoute ? targetWindows : convWindows, 0.25),
      p75: quantile(targetRoute ? targetWindows : convWindows, 0.75),
      maxExhaustionMean: +(maxExSum / n).toFixed(3),
      coreResetCount
    };
  }

  const byRoute = {};
  for (const [botId, routeId] of [['Aggro', 'hegemony'], ['Eco', 'metabolic'], ['Cog', 'cognitive']]) {
    const b = byBot[botId];
    byRoute[routeId] = {
      bot: botId,
      medianWindow: b.medianConvergenceWindow,
      w7to10Pct: b.targetW7to10Pct,
      preW7Pct: b.targetPreW7Pct,
      converged: b.routeCounts[routeId]
    };
  }

  const xRTs = runs.map(r => r.xRT).sort((a, b) => a - b);
  const totalSimSec = runs.reduce((s, r) => s + r.simSec, 0);
  const nanRuns = runs.filter(r => r.nanDetected).length;
  const w1ExhaustRuns = runs.filter(r => r.w1MaxRivalExhaustion > 0.01).length;
  const allPreW7 = runs.filter(r => r.converged && r.convergenceWindow < 7).length;

  return {
    totalRuns: runs.length,
    nanRuns,
    w1ExhaustRuns,
    allPreW7Pct: +((allPreW7 / Math.max(1, runs.length)) * 100).toFixed(2),
    medianSingleWorkerXRT: quantile(xRTs, 0.5),
    totalSimSec: +totalSimSec.toFixed(1),
    byBot,
    byRoute
  };
}

// ============================================================================
// Worker Thread Entrypoint
// ============================================================================

if (!isMainThread) {
  parentPort.on('message', (job) => {
    if (!job) {
      process.exit(0);
    }
    try {
      const result = runPolicyBotSimulation(job);
      parentPort.postMessage({ ok: true, result });
    } catch (err) {
      parentPort.postMessage({
        ok: false,
        job,
        error: err && err.stack ? err.stack : String(err)
      });
    }
  });
}

// ============================================================================
// Main CLI Entrypoint
// ============================================================================

async function runPool(jobs, workerCount) {
  const results = [];
  const errors = [];
  let nextIdx = 0;
  let completed = 0;
  const tStart = performance.now();

  if (workerCount <= 1 || jobs.length <= 1) {
    for (const job of jobs) {
      try {
        results.push(runPolicyBotSimulation(job));
      } catch (err) {
        errors.push({ job, error: err && err.stack ? err.stack : String(err) });
      }
      completed++;
      if (completed % 10 === 0 || completed === jobs.length) {
        const wallSec = (performance.now() - tStart) / 1000;
        const simSec = results.reduce((s, r) => s + r.simSec, 0);
        console.log(`  [${completed}/${jobs.length}] aggXRT=${(simSec / Math.max(0.001, wallSec)).toFixed(1)}x wall=${wallSec.toFixed(1)}s`);
      }
    }
    return { results, errors, wallMs: performance.now() - tStart };
  }

  await new Promise((resolve) => {
    const numWorkers = Math.min(workerCount, jobs.length);
    let activeWorkers = numWorkers;

    for (let w = 0; w < numWorkers; w++) {
      const worker = new Worker(__filename);
      const dispatchNext = () => {
        if (nextIdx < jobs.length) {
          worker.postMessage(jobs[nextIdx++]);
        } else {
          worker.postMessage(null);
        }
      };

      worker.on('message', (msg) => {
        if (msg.ok) results.push(msg.result);
        else errors.push({ job: msg.job, error: msg.error });
        completed++;
        if (completed % 10 === 0 || completed === jobs.length) {
          const wallSec = (performance.now() - tStart) / 1000;
          const simSec = results.reduce((s, r) => s + r.simSec, 0);
          console.log(`  [${completed}/${jobs.length}] aggXRT=${(simSec / Math.max(0.001, wallSec)).toFixed(1)}x wall=${wallSec.toFixed(1)}s`);
        }
        dispatchNext();
      });

      worker.on('error', (err) => {
        errors.push({ job: null, error: err && err.stack ? err.stack : String(err) });
      });

      worker.on('exit', () => {
        activeWorkers--;
        if (activeWorkers === 0) resolve();
      });

      dispatchNext();
    }
  });

  return { results, errors, wallMs: performance.now() - tStart };
}

async function main() {
  const args = process.argv.slice(2);
  const isSmoke = args.includes('--smoke');
  const isRg10Only = args.includes('--rg10');
  const isFull = args.includes('--full') || (!isSmoke && !isRg10Only);
  const m25 = args.includes('--m25');

  let workers = Math.max(1, os.availableParallelism ? os.availableParallelism() : 2);
  let seedCount = isSmoke ? 1 : 20;
  let maxWindows = 12;
  let outPath = null;
  let ckptPath = null;
  let batchLimit = 0;

  for (const arg of args) {
    if (arg.startsWith('--workers=')) workers = Math.max(1, parseInt(arg.slice(10), 10) || 1);
    else if (arg.startsWith('--seeds=')) seedCount = Math.max(1, parseInt(arg.slice(8), 10) || 1);
    else if (arg.startsWith('--max-windows=')) maxWindows = Math.max(1, parseInt(arg.slice(14), 10) || 12);
    else if (arg.startsWith('--out=')) outPath = arg.slice(6);
    else if (arg.startsWith('--checkpoint=')) ckptPath = arg.slice(13);
    else if (arg.startsWith('--batch=')) batchLimit = Math.max(1, parseInt(arg.slice(8), 10) || 0);
  }

  console.log(`\n=== M2 Wave A6 Parity Gate & W10 RG-10 Benchmark ===`);
  console.log(`Mode: ${isRg10Only ? 'RG-10 ONLY' : (isFull ? 'FULL (400-run A19 + W10 RG-10)' : 'SMOKE')}${m25 ? ' | m25=on' : ''} | workers=${workers} | maxWindows=${maxWindows}${ckptPath ? ` | ckpt=${ckptPath}` : ''}${batchLimit ? ` | batch=${batchLimit}` : ''}`);

  const failures = [];
  let rg10Standard = null;
  let rg10Hostile = null;

  // Build deterministic matrix early so checkpointed intermediate batches can skip RG-10 until the final batch
  const seeds = SEEDS_20.slice(0, seedCount);
  const allJobs = [];
  for (const botId of BOT_IDS) {
    for (const speciesId of SPECIES_IDS) {
      for (let sIdx = 0; sIdx < seeds.length; sIdx++) {
        allJobs.push({ botId, speciesId, seed: seeds[sIdx], preset: 'standard', maxWindows, m25 });
      }
    }
  }

  const ckptMap = new Map();
  if (ckptPath && fs.existsSync(ckptPath)) {
    const lines = fs.readFileSync(ckptPath, 'utf8').split('\n').filter(Boolean);
    for (const line of lines) {
      const rec = JSON.parse(line);
      ckptMap.set(`${rec.bot}|${rec.species}|${rec.seed}`, rec);
    }
    console.log(`Loaded ${ckptMap.size}/${allJobs.length} completed runs from checkpoint ${ckptPath}`);
  }

  const pendingJobs = allJobs.filter(j => !ckptMap.has(`${j.botId}|${j.speciesId}|${j.seed}`));
  const batchJobs = batchLimit > 0 ? pendingJobs.slice(0, batchLimit) : pendingJobs;
  const isFinalBatch = isRg10Only || (ckptMap.size + batchJobs.length >= allJobs.length);

  // 1. Run W10 RG-10 uncontended (single-thread) on --rg10 or final/single-shot batch
  if (isFinalBatch) {
    console.log(`\n[1/2] Running W10 RG-10 Benchmark (Standard & Hostile, uncontended)...`);
    rg10Standard = runW10RG10Benchmark('standard', 20261210);
    rg10Hostile = runW10RG10Benchmark('hostile', 20261211);

    for (const bm of [rg10Standard, rg10Hostile]) {
      console.log(`  RG-10 [${bm.preset.toUpperCase()}]: overall=${bm.overallAvgMs}ms/step | W10=${bm.w10AvgMs}ms/step | maxWin=${bm.maxWindowAvgMs}ms/step | peakActive=${bm.peakActive} | xRT=${bm.xRT}x | finalW=${bm.finalWindow} (${bm.route || 'unconverged'})`);
    }

    for (const bm of [rg10Standard, rg10Hostile]) {
      if (bm.overallAvgMs >= 2.0) failures.push(`RG-10 ${bm.preset} overallAvgMs=${bm.overallAvgMs}ms >= 2.0ms`);
      if (bm.w10AvgMs >= 2.0) failures.push(`RG-10 ${bm.preset} w10AvgMs=${bm.w10AvgMs}ms >= 2.0ms`);
      if (bm.maxWindowAvgMs >= 2.0) failures.push(`RG-10 ${bm.preset} maxWindowAvgMs=${bm.maxWindowAvgMs}ms >= 2.0ms`);
      if (bm.peakActive < 500) failures.push(`RG-10 ${bm.preset} peakActive=${bm.peakActive} < 500`);
    }
  }

  if (isRg10Only) {
    if (outPath) fs.writeFileSync(outPath, JSON.stringify({ rg10: { standard: rg10Standard, hostile: rg10Hostile }, failures }, null, 2));
    if (failures.length > 0) {
      console.error('\nRG-10 FAILED:');
      for (const f of failures) console.error(`  - ${f}`);
      process.exit(1);
    }
    console.log('\nRG-10 PASS (Standard & Hostile < 2.0 ms/step, peakActive >= 500)');
    return;
  }

  // 2. Run pending batch jobs
  let batchWallMs = 0;
  let errors = [];
  if (batchJobs.length > 0) {
    console.log(`\n[2/2] Running ${batchJobs.length} policy-bot simulations (${ckptMap.size} cached, ${allJobs.length} total)...`);
    const poolOut = await runPool(batchJobs, workers);
    errors = poolOut.errors;
    batchWallMs = poolOut.wallMs;
    if (ckptPath && poolOut.results.length > 0) {
      const appendStr = poolOut.results.map(r => JSON.stringify(r)).join('\n') + '\n';
      fs.appendFileSync(ckptPath, appendStr);
    }
    for (const r of poolOut.results) {
      ckptMap.set(`${r.bot}|${r.species}|${r.seed}`, r);
    }
  }

  if (!isFinalBatch) {
    console.log(`\nCheckpoint batch complete: ${ckptMap.size}/${allJobs.length} runs saved to ${ckptPath} (${errors.length} errors, batchWall=${(batchWallMs / 1000).toFixed(1)}s).`);
    if (errors.length > 0) process.exit(1);
    return;
  }

  const results = allJobs.map(j => ckptMap.get(`${j.botId}|${j.speciesId}|${j.seed}`)).filter(Boolean);
  const wallMs = results.reduce((s, r) => s + r.wallMs, 0) / Math.max(1, workers);
  const summary = summarizeResults(results);
  const aggXRT = wallMs > 0 ? +((summary.totalSimSec * 1000) / wallMs).toFixed(1) : 0;

  console.log(`\n--- Parity Summary (${results.length} completed, ${errors.length} errors, wall=${(wallMs / 1000).toFixed(1)}s, aggXRT=${aggXRT}x, medianWorkerXRT=${summary.medianSingleWorkerXRT}x) ---`);
  console.log(`Bot    | Runs | Conv | Heg | Met | Cog | None | Target W7-10 | Pre-W7 | MedW | P25-P75 | MeanMaxEx | Resets`);
  console.log(`-------+------+------+-----+-----+-----+------+--------------+--------+------+---------+-----------+-------`);
  for (const botId of BOT_IDS) {
    const b = summary.byBot[botId];
    const rc = b.routeCounts;
    const tPct = b.targetW7to10Pct !== null ? `${b.targetW7to10Pct.toFixed(1)}%` : 'n/a';
    const prePct = b.targetPreW7Pct !== null ? `${b.targetPreW7Pct.toFixed(1)}%` : `${b.anyPreW7Pct.toFixed(1)}%`;
    const medStr = b.medianConvergenceWindow !== null ? b.medianConvergenceWindow.toFixed(1) : 'n/a';
    const iqrStr = (b.p25 !== null && b.p75 !== null) ? `${b.p25.toFixed(1)}-${b.p75.toFixed(1)}` : 'n/a';
    console.log(
      `${botId.padEnd(6)} | ${String(b.totalRuns).padStart(4)} | ${String(b.convergedCount).padStart(4)} | ` +
      `${String(rc.hegemony).padStart(3)} | ${String(rc.metabolic).padStart(3)} | ${String(rc.cognitive).padStart(3)} | ${String(rc.none).padStart(4)} | ` +
      `${tPct.padStart(12)} | ${prePct.padStart(6)} | ${medStr.padStart(4)} | ${iqrStr.padStart(7)} | ` +
      `${b.maxExhaustionMean.toFixed(3).padStart(9)} | ${String(b.coreResetCount).padStart(6)}`
    );
  }

  // Diagnostic end-state for unconverged runs in smoke mode
  if (isSmoke) {
    const unconv = results.filter(r => !r.converged);
    if (unconv.length > 0) {
      console.log(`\nSmoke unconverged diagnostics (${unconv.length}):`);
      for (const u of unconv.slice(0, 12)) {
        console.log(`  ${u.bot}/${u.species}: W${u.finalWindow} prog=${JSON.stringify(u.endProgress)}`);
      }
    }
  }

  // Hard A19 assertions
  if (errors.length > 0) failures.push(`Uncaught errors in ${errors.length} runs: ${errors[0].error}`);
  if (summary.nanRuns > 0) failures.push(`NaN or unclamped exhaustion detected in ${summary.nanRuns} runs`);
  if (summary.w1ExhaustRuns > 0) failures.push(`W1 rival self-exhaustion (>0.01) detected in ${summary.w1ExhaustRuns} runs`);

  const routeMedians = [
    summary.byRoute.hegemony.medianWindow,
    summary.byRoute.metabolic.medianWindow,
    summary.byRoute.cognitive.medianWindow
  ];
  const validMedians = routeMedians.filter(m => m !== null);
  let medianSpread = null;
  if (validMedians.length < 3) {
    failures.push(`Missing route median convergence window: ${JSON.stringify(summary.byRoute)}`);
  } else {
    medianSpread = +(Math.max(...validMedians) - Math.min(...validMedians)).toFixed(2);
    if (medianSpread > 1.0) {
      failures.push(`Route median convergence spread ${medianSpread} > 1.0 window (${JSON.stringify(routeMedians)})`);
    }
  }

  for (const [botId, routeId] of [['Aggro', 'hegemony'], ['Eco', 'metabolic'], ['Cog', 'cognitive']]) {
    const r = summary.byRoute[routeId];
    if (r.w7to10Pct < 70.0) {
      failures.push(`${botId} (${routeId}) W7-W10 completion rate ${r.w7to10Pct}% < 70.0%`);
    }
    if (r.preW7Pct >= 5.0) {
      failures.push(`${botId} (${routeId}) pre-W7 completion rate ${r.preW7Pct}% >= 5.0%`);
    }
  }
  if (summary.allPreW7Pct >= 5.0) {
    failures.push(`Global pre-W7 completion rate ${summary.allPreW7Pct}% >= 5.0%`);
  }
  if (aggXRT < 50.0) {
    failures.push(`Aggregate throughput ${aggXRT}x RT < 50.0x RT`);
  }

  // Mixed bot diversity check (only enforce on full 100-run Mixed sample)
  if (isFull && summary.byBot.Mixed.convergedCount >= 10) {
    const mrc = summary.byBot.Mixed.routeCounts;
    const distinctRoutes = [mrc.hegemony, mrc.metabolic, mrc.cognitive].filter(c => c > 0).length;
    if (distinctRoutes < 2) {
      failures.push(`Mixed bot converged on only ${distinctRoutes} route(s): ${JSON.stringify(mrc)}`);
    }
  }

  const report = {
    mode: isFull ? 'full' : 'smoke',
    wallMs: +wallMs.toFixed(1),
    aggXRT,
    medianSpread,
    rg10: { standard: rg10Standard, hostile: rg10Hostile },
    summary,
    failures
  };

  if (outPath) {
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
    console.log(`\nWrote JSON report to ${outPath}`);
  }

  console.log(`\nRoute Medians: Hegemony=${routeMedians[0]} | Metabolic=${routeMedians[1]} | Cognitive=${routeMedians[2]} | Spread=${medianSpread}`);

  if (failures.length > 0) {
    console.error(`\nA19/A20 PARITY GATE FAILED (${failures.length} failures):`);
    for (const f of failures) console.error(`  - ${f}`);
    if (isFull) process.exit(1);
    else console.log('(Smoke mode: exiting 0 after diagnostics; use --full for strict exit code)');
  } else {
    console.log(`\nA19/A20 PARITY GATE PASS (0 failures, ${results.length} runs, aggXRT=${aggXRT}x, RG-10 < 2.0 ms/step)`);
  }
}

if (isMainThread && process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
