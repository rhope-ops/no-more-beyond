import { GAME } from '../catalog.js';
import {
  CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR,
  OUT_NORMAL, OUT_INSIGHT, OUT_REVELATION, OUT_ANOMALY, OUT_ABERRATION
} from './state.js';
import { serializeM25, restoreM25, isM25On } from './m25.js';
import { isM4On, serializeM4, restoreM4, migrateM4Save } from './m4.js';
import { resolveDoctrineCells } from './m25_presence.js';
import { spawnSwarm64kProbe } from './swarm64k.js';

export const saveMethods = {
  _encodeFogRle() {
    const fog = this.fog;
    const len = fog.length;
    if (len === 0) return [];
    const out = [fog[0] ? 1 : 0];
    let cur = fog[0] ? 1 : 0;
    let run = 1;
    for (let i = 1; i < len; i++) {
      const v = fog[i] ? 1 : 0;
      if (v === cur) {
        run++;
      } else {
        out.push(run);
        cur = v;
        run = 1;
      }
    }
    out.push(run);
    return out;
  },

  serialize() {
    // Build 6x5 player probe category/tier histogram for faithful respawn on load (C3)
    const probeHist = new Array(30).fill(0);
    const hw = Math.min(this.maxProbes, this._highWaterSlot);
    for (let i = 0; i < hw; i++) {
      if (this.alive[i] && this.faction[i] === 0) {
        const c = Math.max(0, Math.min(5, this.cat[i]));
        const t = Math.max(0, Math.min(4, (this.tier[i] || 1) - 1));
        probeHist[c * 5 + t]++;
      }
    }
    const nodeState = [];
    const extraNodes = [];
    for (let n = 0; n < this.nodes.length; n++) {
      const nd = this.nodes[n];
      if (nd.quakeSpawned) {
        extraNodes.push({
          x: Math.round(nd.x * 10000) / 10000,
          y: Math.round(nd.y * 10000) / 10000,
          tier: nd.tier,
          amount: Math.round((nd.amount || 0) * 100) / 100,
          maxAmount: Math.round((nd.maxAmount || nd.amount || 0) * 100) / 100,
          size: nd.size || 1.1,
          maxSlots: nd.maxSlots || 6,
          owner: nd.owner ?? -1,
          contestedWindows: nd.contestedWindows || 0
        });
      } else {
        nodeState.push([
          Math.round((nd.amount || 0) * 100) / 100,
          nd.owner ?? -1,
          nd.contestedWindows || 0
        ]);
      }
    }
    const rivalState = this.rivals.map(r => ({
      id: r.id,
      x: Math.round(r.x * 10000) / 10000,
      y: Math.round(r.y * 10000) / 10000,
      hp: Math.round((r.hp || 0) * 100) / 100,
      maxHp: r.maxHp || 280,
      probes: Math.round(r.probes || 0),
      logicalMultiplier: Math.round((r.logicalMultiplier || 1) * 1000) / 1000,
      mass: Math.round((r.mass || 0) * 100) / 100,
      power: Math.round((r.power || 1) * 1000) / 1000,
      mods: r.mods || null,
      personality: r.personality,
      drives: r.drives ? {
        hunger: Math.round(r.drives.hunger ?? 50),
        caution: Math.round(r.drives.caution ?? 40),
        plasticity: Math.round(r.drives.plasticity ?? 45)
      } : null,
      directive: r.directive,
      relays: Array.isArray(r.relays) ? r.relays.map(rl => ({ x: Math.round(rl.x * 10000) / 10000, y: Math.round(rl.y * 10000) / 10000 })) : [],
      caches: Array.isArray(r.caches) ? r.caches.map(rc => ({ x: Math.round(rc.x * 10000) / 10000, y: Math.round(rc.y * 10000) / 10000, stored: Math.round((rc.stored || 0) * 10) / 10, cap: rc.cap || 120, faction: r.id })) : [],
      alive: Boolean(r.alive),
      assimilatedBy: r.assimilatedBy ?? -1,
      dismantled: Boolean(r.dismantled),
      res: r.res ? {
        common: Math.round((r.res.common || 0) * 100) / 100,
        uncommon: Math.round((r.res.uncommon || 0) * 100) / 100,
        rare: Math.round((r.res.rare || 0) * 100) / 100,
        exotic: Math.round((r.res.exotic || 0) * 100) / 100,
        nevenite: Math.round((r.res.nevenite || 0) * 100) / 100
      } : null,
      exhaustion: Math.round((r.exhaustion || 0) * 1000) / 1000,
      windowExhaustion: Math.round((r.windowExhaustion || 0) * 1000) / 1000,
      aggressionStreak: Math.round(r.aggressionStreak || 0),
      transmutedThisWindow: Math.round(r.transmutedThisWindow || 0),
      coreHpLossThisWindow: Math.round((r.coreHpLossThisWindow || 0) * 100) / 100,
      peakProbesThisWindow: Math.round(r.peakProbesThisWindow || 1),
      supplyFactor: Math.round((r.supplyFactor ?? 1) * 1000) / 1000,
      level: Math.round(r.level || 1),
      lastExhaustPulse: r.lastExhaustPulse || null,
      lastSeen: r.lastSeen || null,
      disposition: r.disposition || 'hostile',
      chronicle: Array.isArray(r.chronicle) ? r.chronicle.slice(0, 12) : []
    }));

    const introspectionPending = (this.phase === 'introspection' && this.introspectionPools)
      ? {
          accIds: (this.introspectionPools.accumulation || []).map(c => c.id),
          hivIds: (this.introspectionPools.hivemind || []).map(c => c.id),
          bpItems: (this.introspectionPools.blueprint || []).map(c => c.kind === 'blueprint_gamble' ? { kind: 'blueprint_gamble', bpId: c.bpId } : { id: c.id }),
          picks: {
            accumulation: Array.isArray(this.introspectionPicks?.accumulation) ? [...this.introspectionPicks.accumulation] : [],
            hivemind: Array.isArray(this.introspectionPicks?.hivemind) ? [...this.introspectionPicks.hivemind] : [],
            blueprint: Array.isArray(this.introspectionPicks?.blueprint) ? [...this.introspectionPicks.blueprint] : []
          },
          rerolls: this.introspectionRerolls ? { ...this.introspectionRerolls } : { accumulation: -1, hivemind: -1, blueprint: -1 }
        }
      : null;

    this._syncBankedQueue();
    const rngState = {
      main: this.rand.getState(),
      world: this.rng.world.getState(),
      improv: this.rng.improv.getState(),
      combat: this.rng.combat.getState(),
      swarm: this.rng.swarm.getState(),
      weather: this.rng.weather.getState(),
      draft: this.rng.draft.getState(),
      space: this.rng.space.getState(),
      myco: this.rng.myco ? this.rng.myco.getState() : 1,
      spore: this.rng.spore ? this.rng.spore.getState() : 1,
      plasmid: this.rng.plasmid ? this.rng.plasmid.getState() : 1
    };

    return JSON.stringify({
      v: 2,
      seed: this.seed,
      savedAt: Date.now(),
      config: this.config,
      phase: this.phase,
      phaseTime: Math.round((this.phaseTime || 0) * 100) / 100,
      totalTime: Math.round((this.totalTime || 0) * 100) / 100,
      coreHp: Math.round((this.coreHp ?? 100) * 100) / 100,
      autoCycle: Boolean(this.autoCycle),
      bankedIntrospections: this.bankedIntrospections || 0,
      bankedDraftQueue: this.bankedDraftQueue.slice(0, GAME.memory.maxBankedIntrospections).map(b => ({
        windowNum: b.windowNum,
        era: b.era
      })),
      currentDraftEra: this.currentDraftEra || this.getEraForWindow(this.windowNum),
      _currentDraftIsBanked: Boolean(this._internal.currentDraftIsBanked),
      _pendingWindowAdvance: Boolean(this._internal.pendingWindowAdvance),
      directiveLocked: Boolean(this.directiveLocked),
      orbitalMiningUnlocked: Boolean(this.orbitalMiningUnlocked),
      firstMiracleSeen: Boolean(this.firstMiracleSeen),
      bpSeq: this.bpSeq || 2,
      windowNum: this.windowNum,
      scaleTier: this.scaleTier,
      resources: this.resources,
      discoveredResources: this.discoveredResources,
      remainingPlanetMass: this.remainingPlanetMass,
      logicalMultiplier: this.logicalMultiplier,
      schemaXp: this.schemaXp,
      appliedXp: this.appliedXp,
      capacityCards: this.capacityCards,
      decayCut: this.decayCut,
      riskIdx: this.riskIdx,
      priorityIdx: this.priorityIdx,
      mods: this.mods,
      directiveMastery: this.directiveMastery,
      windowDirective: this.windowDirective,
      archivedBlueprints: this.archivedBlueprints,
      volatileBuffer: this.volatileBuffer,
      activeTrials: this.activeTrials,
      metaInsights: this.metaInsights,
      appliedCards: this.appliedCards,
      ownedUniqueIds: Array.from(this.ownedUniqueIds || []),
      caches: this.caches,
      bivouacs: this.bivouacs,
      energy: this.energy,
      energyCap: this.energyCap,
      lowOrbitUnlocked: this.lowOrbitUnlocked,
      nearOrbitUnlocked: this.nearOrbitUnlocked,
      exhaustion: this.exhaustion || 0,
      aggressionStreak: this.aggressionStreak || 0,
      gambleFailStreak: this.gambleFailStreak || 0,
      failureSchemaXpThisWindow: this.failureSchemaXpThisWindow || 0,
      fragmentationMemory: this.fragmentationMemory || 0,
      convergenceState: this.convergenceState || 'contested',
      convergenceRoute: this.convergenceRoute || null,
      launched: Boolean(this.launched),
      spaceTransition: this.spaceTransition || null,
      m2: {
        cardRanks: { ...this.m2.cardRanks },
        passiveSchemas: this.m2.passiveSchemas.map(s => ({
          id: s.id,
          title: s.title,
          era: s.era || 'early',
          rarity: s.rarity || 'Core',
          tag: s.tag || 'Schema',
          rank: s.rank || 1
        })),
        swapsUsedThisIntrospection: this.m2.swapsUsedThisIntrospection || 0,
        twinRepCounter: this.m2.twinRepCounter || 0,
        rawMods: { ...this.m2.rawMods },
        supplyFactor: Math.round((this.m2.supplyFactor ?? 1) * 1000) / 1000,
        transmutedThisWindow: Math.round(this.m2.transmutedThisWindow || 0),
        coreHpLossThisWindow: Math.round((this.m2.coreHpLossThisWindow || 0) * 100) / 100,
        nearOrbitNeveniteThisWindow: Math.round((this.m2.nearOrbitNeveniteThisWindow || 0) * 1000) / 1000,
        huskReclaimCount: Math.round(this.m2.huskReclaimCount || 0),
        windowExhaustion: Math.round((this.m2.windowExhaustion || 0) * 1000) / 1000,
        playerPeakProbes: Math.round(this.m2.playerPeakProbes || 1),
        overshootIntegral: Math.round((this.m2.overshootIntegral || 0) * 1000) / 1000,
        windowElapsed: Math.round((this.m2.windowElapsed || 0) * 100) / 100,
        convergence: this.m2.convergence ? {
          conqueredCores: Math.round(this.m2.convergence.conqueredCores || 0),
          playerWindowMass: Math.round((this.m2.convergence.playerWindowMass || 0) * 100) / 100,
          rivalWindowMass: { ...this.m2.convergence.rivalWindowMass },
          lastConsolidatedShare: Math.round((this.m2.convergence.lastConsolidatedShare || 0) * 10000) / 10000,
          lastLargestRivalShare: Math.round((this.m2.convergence.lastLargestRivalShare || 0) * 10000) / 10000,
          metabolicStreak: Math.round(this.m2.convergence.metabolicStreak || 0),
          massDriverRing: this.m2.convergence.massDriverRing ? {
            built: Boolean(this.m2.convergence.massDriverRing.built),
            destroyed: Boolean(this.m2.convergence.massDriverRing.destroyed),
            hp: Math.round((this.m2.convergence.massDriverRing.hp || 0) * 100) / 100,
            maxHp: Math.round(this.m2.convergence.massDriverRing.maxHp || GAME.convergence.massDriverRingHp),
            x: Math.round((this.m2.convergence.massDriverRing.x ?? -0.32) * 10000) / 10000,
            y: Math.round((this.m2.convergence.massDriverRing.y ?? 0.08) * 10000) / 10000
          } : null,
          launchTetherUnlocked: Boolean(this.m2.convergence.launchTetherUnlocked),
          triggerWindow: Math.round(this.m2.convergence.triggerWindow || 0),
          splitFrozen: Boolean(this.m2.convergence.splitFrozen),
          splitResults: Array.isArray(this.m2.convergence.splitResults) ? this.m2.convergence.splitResults.slice(0, 32) : [],
          sabotageAttackers: Array.isArray(this.m2.convergence.sabotageAttackers) ? this.m2.convergence.sabotageAttackers.slice(0, 32) : [],
          holdoutIds: Array.isArray(this.m2.convergence.holdoutIds) ? this.m2.convergence.holdoutIds.slice(0, 32) : [],
          sabotageDuration: Math.round((this.m2.convergence.sabotageDuration || 0) * 100) / 100,
          sabotageElapsed: Math.round((this.m2.convergence.sabotageElapsed || 0) * 100) / 100,
          sabotagePaused: Boolean(this.m2.convergence.sabotagePaused),
          assaultCount: Math.round(this.m2.convergence.assaultCount || 0),
          convergedAwarded: Boolean(this.m2.convergence.convergedAwarded),
          stateHistory: Array.isArray(this.m2.convergence.stateHistory) ? this.m2.convergence.stateHistory.slice(-16) : ['contested']
        } : null,
        swarm: this.m2.swarm ? {
          chaosSpike: Math.round((this.m2.swarm.chaosSpike || 0) * 10000) / 10000,
          infectWindowT: Math.round((this.m2.swarm.infectWindowT || 0) * 100) / 100,
          infectOdds: Math.round((this.m2.swarm.infectOdds || 0) * 10000) / 10000,
          allowRawCorruptOverride: Boolean(this.m2.swarm.allowRawCorruptOverride),
          lureCooldown: Math.round((this.m2.swarm.lureCooldown || 0) * 100) / 100,
          rngState: this.m2.swarm.rng ? this.m2.swarm.rng.getState() : 1
        } : null
      },
      space: (this.space && this.space.unlocked) ? {
        unlocked: true,
        activeView: this.space.activeView === 'system' ? 'system' : 'planet',
        focusedPlanetId: this.space.focusedPlanetId | 0,
        tickSeq: Math.max(0, Math.round(this.space.tickSeq || 0)),
        systemSize: this.space.systemSize ?? GAME.space.defaultSystemSize,
        phaseB: {
          spaceCardsEnabled: Boolean(this.space.phaseB?.spaceCardsEnabled),
          earlySurfacePhasedOut: Boolean(this.space.phaseB?.earlySurfacePhasedOut),
          routeBonusApplied: this.space.phaseB?.routeBonusApplied || null,
          foreignBlueprintsCount: Math.round(this.space.phaseB?.foreignBlueprintsCount || 0)
        },
        mods: { ...this.space.mods },
        bodyState: Array.isArray(this.space.bodies) ? this.space.bodies.map(b => ({
          id: b.id | 0,
          remainingMass: (b.id === (this.space.focusedPlanetId | 0) && Number.isFinite(this.remainingPlanetMass))
            ? Math.max(0, this.remainingPlanetMass)
            : b.remainingMass,
          owner: b.owner | 0,
          hasMassDriver: Boolean(b.hasMassDriver),
          standingOrder: typeof b.standingOrder === 'string' ? b.standingOrder : 'harvest',
          directorAlive: b.directorAlive !== false
        })) : [],
        planets: this.space.planets ? Object.assign({}, this.space.planets) : {},
        inputLog: Array.isArray(this.space.inputLog) ? this.space.inputLog.slice(-(GAME.space.maxInputLog || 256)) : [],
        ledger: this.space.ledger ? {
          totalSystemMass: this.space.ledger.totalSystemMass || 0,
          totalSystemMassBudget: this.space.ledger.totalSystemMassBudget || this.space.ledger.totalSystemMass || 0,
          starLiftedMass: this.space.ledger.starLiftedMass || 0,
          dysonInvestedMass: this.space.ledger.dysonInvestedMass || 0,
          terrestrialWarBurned: this.space.ledger.terrestrialWarBurned || 0,
          terrestrialWarBurnedMass: this.space.ledger.terrestrialWarBurnedMass || this.space.ledger.terrestrialWarBurned || 0,
          kineticRodBurned: this.space.ledger.kineticRodBurned || 0,
          kineticRodBurnedMass: this.space.ledger.kineticRodBurnedMass || this.space.ledger.kineticRodBurned || 0,
          massLostToCorsairs: this.space.ledger.massLostToCorsairs || 0,
          corsairRaidedMass: this.space.ledger.corsairRaidedMass || this.space.ledger.massLostToCorsairs || 0,
          overrideMassBurned: this.space.ledger.overrideMassBurned || 0,
          surfaceExtractedMass: this.space.ledger.surfaceExtractedMass || 0,
          activeEfficiencyMult: this.space.ledger.activeEfficiencyMult || 1.0
        } : null,
        relays: this.space.relays ? {
          tick: Math.max(0, Math.round(this.space.relays.tick || 0)),
          tickAccum: this.space.relays.tickAccum || 0,
          lastRecomputeTick: Math.round(this.space.relays.lastRecomputeTick || 0),
          nextNodeId: Math.max(0, Math.round(this.space.relays.nextNodeId || 0)),
          cmdSeq: Math.max(1, Math.round(this.space.relays.cmdSeq || 1)),
          executedCount: Math.max(0, Math.round(this.space.relays.executedCount || 0)),
          nextExpeditionId: Math.max(0, Math.round(this.space.relays.nextExpeditionId || 0)),
          nodes: this.space.relays.nodes.slice(0, GAME.space.relay.maxNodes).map(n => ({
            id: n.id | 0,
            kind: n.kind,
            bodyId: n.bodyId | 0,
            faction: n.faction | 0,
            x: n.x,
            y: n.y,
            hp: n.hp,
            maxHp: n.maxHp,
            alive: Boolean(n.alive),
            range: n.range,
            pinnedPos: Boolean(n.pinnedPos)
          })),
          commandQueue: this.space.relays.commandQueue.slice(0, GAME.space.relay.maxCommandQueue).map(c => ({
            id: c.id | 0,
            issueTick: c.issueTick | 0,
            arrivalTick: c.arrivalTick | 0,
            lagSec: c.lagSec,
            targetNodeId: c.targetNodeId | 0,
            targetType: c.targetType,
            targetEntityId: c.targetEntityId | 0,
            action: c.action,
            payload: c.payload ? { ...c.payload } : null,
            hops: Array.isArray(c.hops) ? c.hops.slice(0, GAME.space.relay.maxNodes) : [],
            hopArrivalTicks: Array.isArray(c.hopArrivalTicks) ? c.hopArrivalTicks.slice(0, GAME.space.relay.maxNodes) : [],
            currentHopIdx: c.currentHopIdx | 0,
            severed: Boolean(c.severed),
            severedNodeId: c.severedNodeId | 0
          })),
          expeditions: Array.isArray(this.space.relays.expeditions) ? this.space.relays.expeditions.slice(0, 64).map(e => ({
            id: e.id | 0,
            bodyId: e.bodyId | 0,
            nodeId: e.nodeId | 0,
            faction: e.faction | 0,
            srcBodyId: e.srcBodyId !== undefined ? (e.srcBodyId | 0) : 0,
            targetBodyId: e.targetBodyId !== undefined ? (e.targetBodyId | 0) : (e.bodyId | 0),
            targetName: typeof e.targetName === 'string' ? e.targetName.slice(0, 48) : '',
            x: e.x || 0,
            y: e.y || 0,
            targetX: e.targetX || 0,
            targetY: e.targetY || 0,
            progress: Number.isFinite(e.progress) ? e.progress : 0,
            elapsedSec: Number.isFinite(e.elapsedSec) ? e.elapsedSec : 0,
            transitSec: Number.isFinite(e.transitSec) ? e.transitSec : 8,
            status: typeof e.status === 'string' ? e.status : 'in_transit',
            blueprintPayload: Array.isArray(e.blueprintPayload) ? e.blueprintPayload.slice(0, 4).map(bp => String(bp).slice(0, 48)) : [],
            launchTick: e.launchTick | 0,
            autonomousExecTicks: e.autonomousExecTicks | 0,
            alive: Boolean(e.alive),
            hasDirector: e.hasDirector !== false,
            standingOrder: typeof e.standingOrder === 'string' ? e.standingOrder : 'harvest'
          })) : []
        } : null,
        patrols: this.space.patrols ? {
          driverSeq: Math.max(1, Math.round(this.space.patrols.driverSeq || 1)),
          streamSeq: Math.max(1, Math.round(this.space.patrols.streamSeq || 1)),
          corsairSeq: Math.max(1, Math.round(this.space.patrols.corsairSeq || 1)),
          routeSeq: Math.max(1, Math.round(this.space.patrols.routeSeq || 1)),
          corsairSpawnTimer: this.space.patrols.corsairSpawnTimer || 0,
          massDrivers: this.space.patrols.massDrivers.slice(0, GAME.space.massDriver.maxDrivers).map(d => ({
            id: d.id | 0,
            bodyId: d.bodyId | 0,
            faction: d.faction | 0,
            cooldown: d.cooldown,
            active: Boolean(d.active),
            totalShipped: d.totalShipped || 0,
            totalRaided: d.totalRaided || 0
          })),
          oreStreams: this.space.patrols.oreStreams.slice(0, GAME.space.massDriver.maxStreams).map(s => ({
            id: s.id | 0,
            driverId: s.driverId | 0,
            bodyId: s.bodyId | 0,
            faction: s.faction | 0,
            x: s.x,
            y: s.y,
            mass: s.mass,
            initialMass: s.initialMass,
            active: Boolean(s.active)
          })),
          corsairs: this.space.patrols.corsairs.slice(0, GAME.space.corsair.maxWings).map(c => ({
            id: c.id | 0,
            sourceBodyId: c.sourceBodyId | 0,
            faction: c.faction | 0,
            x: c.x,
            y: c.y,
            hp: c.hp,
            maxHp: c.maxHp,
            dps: c.dps
          })),
          routes: this.space.patrols.routes.slice(0, 64).map(r => ({
            id: r.id | 0,
            faction: r.faction | 0,
            squadTemplate: r.squadTemplate || 'escort',
            waypoints: Array.isArray(r.waypoints) ? r.waypoints.slice(0, GAME.space.patrol.maxWaypointsPerRoute).map(w => ({ kind: w.kind, id: w.id | 0 })) : [],
            wpIdx: r.wpIdx | 0,
            x: r.x,
            y: r.y,
            strength: r.strength,
            maxStrength: r.maxStrength,
            refillThreshold: r.refillThreshold,
            retreatThreshold: r.retreatThreshold,
            standingRule: r.standingRule,
            status: r.status,
            kills: r.kills | 0,
            intercepts: r.intercepts | 0,
            alive: r.alive !== false
          })),
          activeOverrides: { ...this.space.patrols.activeOverrides },
          overrideCooldowns: { ...this.space.patrols.overrideCooldowns },
          manualMilitaryCmdTicks: Array.isArray(this.space.patrols.manualMilitaryCmdTicks) ? this.space.patrols.manualMilitaryCmdTicks.slice(-256) : []
        } : null,
        o2s: this.space.o2s ? {
          orbitalEnergy: this.space.o2s.orbitalEnergy || 0,
          orbitalEnergyCap: this.space.o2s.orbitalEnergyCap || (GAME.space.o2s?.orbitalEnergyCap ?? 100),
          cooldowns: { ...this.space.o2s.cooldowns },
          raiderSeq: Math.max(1, Math.round(this.space.o2s.raiderSeq || 1)),
          holdouts: Array.isArray(this.space.o2s.holdouts) ? this.space.o2s.holdouts.slice(0, 16).map(h => ({
            id: h.id | 0,
            name: String(h.name || 'Holdout').slice(0, 40),
            speciesId: String(h.speciesId || 'eciton').slice(0, 24),
            personality: String(h.personality || 'desperate').slice(0, 24),
            probes: Math.max(0, Math.round(h.probes || 0)),
            x: h.x || 0,
            y: h.y || 0,
            orbitalProgress: h.orbitalProgress || 0,
            orbitalUnlocked: Boolean(h.orbitalUnlocked),
            launchCooldown: h.launchCooldown || 0,
            alive: h.alive !== false
          })) : [],
          holdoutRaiders: Array.isArray(this.space.o2s.holdoutRaiders) ? this.space.o2s.holdoutRaiders.slice(0, GAME.space.o2s?.holdouts?.maxRaiders ?? 16).map(r => ({
            id: r.id | 0,
            holdoutId: r.holdoutId | 0,
            faction: r.faction | 0,
            targetKind: r.targetKind === 'moon_race' ? 'moon_race' : 'mass_driver',
            targetBodyId: r.targetBodyId | 0,
            x: r.x || 0,
            y: r.y || 0,
            hp: r.hp || 0,
            maxHp: r.maxHp || 95,
            dps: r.dps || 16
          })) : [],
          o2sLog: this.space.o2s.o2sLog ? Object.assign({}, this.space.o2s.o2sLog) : {}
        } : null,
        dyson: this.space.dyson ? {
          starTargetMass: this.space.dyson.starTargetMass || (GAME.space.dyson?.starTargetMass ?? 2400000),
          etaRef: this.space.dyson.etaRef || 1.0,
          activeEfficiencyMult: this.space.dyson.activeEfficiencyMult || 1.0,
          starLiftingUnlocked: Boolean(this.space.dyson.starLiftingUnlocked),
          starLiftedMass: this.space.dyson.starLiftedMass || 0,
          dysonCoveragePct: this.space.dyson.dysonCoveragePct || 0,
          optimumCoveragePct: this.space.dyson.optimumCoveragePct || 0,
          seedLaunchUnlocked: Boolean(this.space.dyson.seedLaunchUnlocked),
          seedLaunchReason: this.space.dyson.seedLaunchReason || null,
          seedLaunched: Boolean(this.space.dyson.seedLaunched),
          activeTrial: this.space.dyson.activeTrial ? { ...this.space.dyson.activeTrial } : null,
          trialSeq: Math.max(1, Math.round(this.space.dyson.trialSeq || 1)),
          trialHistory: Array.isArray(this.space.dyson.trialHistory) ? this.space.dyson.trialHistory.slice(-(GAME.space.dyson?.maxTrialHistory ?? 16)) : [],
          solarStormTimer: this.space.dyson.solarStormTimer || 0
        } : null
      } : null,
      rngState,
      nodeState,
      extraNodes,
      fogRle: this._encodeFogRle(),
      rivals: rivalState,
      probeHist,
      introspectionPending,
      m25: (this.m25 && this.m25.enabled) ? serializeM25(this) : null,
      m4: (this.m4 && this.m4.enabled) ? serializeM4(this) : null
    });
  }
};

export function safeLoadEngine(EngineClass, rawJson) {
    try {
      const data = JSON.parse(rawJson);
      if (!data || data.v !== 2 || typeof data.seed !== 'number' || !Number.isFinite(data.seed)) return null;
      const numClamp = (v, lo, hi, fb) => {
        const safeLo = (typeof lo === 'number' && Number.isFinite(lo)) ? lo : 0;
        const safeHi = (typeof hi === 'number' && Number.isFinite(hi)) ? Math.max(safeLo, hi) : safeLo;
        const raw = (typeof v === 'number' && Number.isFinite(v))
          ? v
          : ((typeof fb === 'number' && Number.isFinite(fb)) ? fb : safeLo);
        return Math.max(safeLo, Math.min(safeHi, raw));
      };
      const rawCfg = (data.config && typeof data.config === 'object' && !Array.isArray(data.config)) ? data.config : {};
      const safeCfg = {
        worldSize: numClamp(rawCfg.worldSize, 0.6, 1.6, GAME.presets.standard.worldSize),
        rivalAggression: numClamp(rawCfg.rivalAggression, 0.4, 2.0, GAME.presets.standard.rivalAggression),
        richness: numClamp(rawCfg.richness, 0.5, 2.0, GAME.presets.standard.richness),
        stormRate: numClamp(rawCfg.stormRate, 0.0, 2.5, GAME.presets.standard.stormRate),
        volatility: numClamp(rawCfg.volatility, 0.4, 2.5, GAME.presets.standard.volatility),
        decayRate: numClamp(rawCfg.decayRate, 0.2, 2.5, GAME.presets.standard.decayRate),
        playerSpecies: (typeof rawCfg.playerSpecies === 'string' && (
          rawCfg.playerSpecies === 'random' ||
          GAME.species.some(s => s.id === rawCfg.playerSpecies) ||
          (isM25On(rawCfg) && Array.isArray(GAME.m25Species) && GAME.m25Species.some(s => s.id === rawCfg.playerSpecies))
        ))
          ? rawCfg.playerSpecies
          : GAME.presets.standard.playerSpecies,
        ...(typeof rawCfg.systemSize === 'number' && Number.isFinite(rawCfg.systemSize)
          ? { systemSize: numClamp(rawCfg.systemSize, 0.7, 1.3, GAME.space.defaultSystemSize) }
          : {}),
        ...(typeof rawCfg.m25 === 'boolean' ? { m25: rawCfg.m25 } : {}),
        ...(typeof rawCfg.m4 === 'boolean' ? { m4: rawCfg.m4 } : {}),
        ...(typeof rawCfg.maxProbes === 'number' && Number.isFinite(rawCfg.maxProbes)
          ? { maxProbes: Math.round(numClamp(rawCfg.maxProbes, 1024, GAME.m25Config?.stretchMaxProbes || 524288, GAME.m25Config?.maxProbes || 262144)) }
          : {}),
        // R62-HW: persisted 5-tier probe selector label (the cap itself is maxProbes above)
        ...(typeof rawCfg.hwTier === 'string' && ['Low', 'Mid', 'High', 'Ultra', 'Max'].includes(rawCfg.hwTier)
          ? { hwTier: rawCfg.hwTier }
          : {}),
        // A42 (M2.5 only): prefers-reduced-motion captured at world creation (chain sway 0, static sun)
        ...(isM25On(rawCfg) && rawCfg.reducedMotion === true ? { reducedMotion: true } : {})
      };
      if (isM4On(safeCfg)) migrateM4Save(data);
      const eng = new EngineClass(data.seed >>> 0, safeCfg);
      eng.windowNum = Math.round(numClamp(data.windowNum, 1, 9999, 1));
      eng.scaleTier = Math.round(numClamp(data.scaleTier, 0, 3, 0));
      eng.totalTime = numClamp(data.totalTime, 0, 1e9, 0);
      eng.coreHp = numClamp(data.coreHp, data.phase === 'core_reset' ? 0 : 1, 100, 100);
      eng.autoCycle = Boolean(data.autoCycle);
      const validEras = new Set(['early', 'mid', 'late']);
      eng.bankedDraftQueue = [];
      if (Array.isArray(data.bankedDraftQueue)) {
        for (const item of data.bankedDraftQueue) {
          if (eng.bankedDraftQueue.length >= GAME.memory.maxBankedIntrospections) break;
          if (!item || typeof item !== 'object') continue;
          const wn = Math.round(numClamp(item.windowNum, 1, 9999, eng.windowNum));
          const era = (typeof item.era === 'string' && validEras.has(item.era)) ? item.era : eng.getEraForWindow(wn);
          eng.bankedDraftQueue.push({ windowNum: wn, era });
        }
      }
      const rawBankedCount = Math.round(numClamp(data.bankedIntrospections, 0, GAME.memory.maxBankedIntrospections, eng.bankedDraftQueue.length));
      while (eng.bankedDraftQueue.length < rawBankedCount) {
        eng.bankedDraftQueue.push({ windowNum: eng.windowNum, era: eng.getEraForWindow(eng.windowNum) });
      }
      eng.bankedIntrospections = eng.bankedDraftQueue.length;
      eng.currentDraftEra = (typeof data.currentDraftEra === 'string' && validEras.has(data.currentDraftEra))
        ? data.currentDraftEra
        : eng.getEraForWindow(eng.windowNum);
      eng._internal.currentDraftIsBanked = Boolean(data._currentDraftIsBanked);
      eng._internal.pendingWindowAdvance = Boolean(data._pendingWindowAdvance);
      eng.exhaustion = numClamp(data.exhaustion, 0, 1, 0);
      eng.aggressionStreak = Math.round(numClamp(data.aggressionStreak, 0, 999, 0));
      eng.gambleFailStreak = Math.round(numClamp(data.gambleFailStreak, 0, 20, 0));
      eng.failureSchemaXpThisWindow = numClamp(data.failureSchemaXpThisWindow, 0, 40, 0);
      eng.fragmentationMemory = numClamp(data.fragmentationMemory, 0, 500, 0);
      const validConvStates = new Set(['contested', 'converging', 'split', 'sabotage', 'converged']);
      eng.convergenceState = (typeof data.convergenceState === 'string' && validConvStates.has(data.convergenceState))
        ? data.convergenceState
        : 'contested';
      const validConvRoutes = new Set(['hegemony', 'metabolic', 'cognitive']);
      eng.convergenceRoute = (typeof data.convergenceRoute === 'string' && validConvRoutes.has(data.convergenceRoute))
        ? data.convergenceRoute
        : null;
      eng.launched = Boolean(data.launched);
      if (data.spaceTransition && typeof data.spaceTransition === 'object' && !Array.isArray(data.spaceTransition)) {
        const st = data.spaceTransition;
        const stRoute = (typeof st.route === 'string' && validConvRoutes.has(st.route)) ? st.route : null;
        const stConvState = (typeof st.convergenceState === 'string' && validConvStates.has(st.convergenceState))
          ? st.convergenceState
          : eng.convergenceState;
        const bonusKey = stRoute || 'early_launch';
        const bonusSpec = GAME.convergence.routeBonuses[bonusKey] || GAME.convergence.routeBonuses.early_launch;
        const safeHoldoutList = Array.isArray(st.holdoutList)
          ? st.holdoutList.slice(0, 16).filter(h => h && typeof h === 'object').map(h => Object.freeze({
              id: Math.round(numClamp(h.id, 1, 32, 1)),
              name: typeof h.name === 'string' ? h.name.slice(0, 48) : 'Rival',
              speciesId: typeof h.speciesId === 'string' ? h.speciesId.slice(0, 32) : 'eciton',
              personality: (typeof h.personality === 'string' && GAME.personalities[h.personality]) ? h.personality : 'curious',
              probes: Math.round(numClamp(h.probes, 0, 1200000, 0)),
              x: numClamp(h.x, -0.95, 0.95, 0),
              y: numClamp(h.y, -0.84, 0.84, 0)
            }))
          : [];
        const safeArchivedList = Array.isArray(st.archivedBlueprintList)
          ? st.archivedBlueprintList.slice(0, 100).filter(bp => bp && typeof bp === 'object').map(bp => Object.freeze({
              id: typeof bp.id === 'string' ? bp.id.slice(0, 48) : 'BP',
              name: typeof bp.name === 'string' ? bp.name.slice(0, 64) : 'Blueprint',
              tier: Math.round(numClamp(bp.tier, 1, 5, 1)),
              cat: Math.round(numClamp(bp.cat, 0, 5, 0)),
              origin: typeof bp.origin === 'string' ? bp.origin.slice(0, 32) : 'TRIAL',
              era: (typeof bp.era === 'string' && validEras.has(bp.era)) ? bp.era : null
            }))
          : [];
        eng.spaceTransition = Object.freeze({
          v: Math.round(numClamp(st.v, 1, 10, 1)),
          seed: (typeof st.seed === 'number' && Number.isFinite(st.seed)) ? (st.seed >>> 0) : eng.seed,
          windowNum: Math.round(numClamp(st.windowNum, 1, 9999, eng.windowNum)),
          committedAt: numClamp(st.committedAt, 0, 1e9, eng.totalTime),
          convergenceState: stConvState,
          route: stRoute,
          earlyLaunch: typeof st.earlyLaunch === 'boolean' ? st.earlyLaunch : (stConvState !== 'converged'),
          routeBonus: Object.freeze({
            id: bonusSpec.id,
            label: bonusSpec.label,
            summary: bonusSpec.summary,
            bonuses: Object.freeze([...bonusSpec.bonuses])
          }),
          crustMass: numClamp(st.crustMass, 0, 1e12, 0),
          crustRemainingPct: numClamp(st.crustRemainingPct, 0, 100, 0),
          level: Math.round(numClamp(st.level, 1, 999, 1)),
          holdouts: Math.round(numClamp(st.holdouts, 0, 16, safeHoldoutList.length)),
          holdoutList: Object.freeze(safeHoldoutList),
          archivedBlueprints: Math.round(numClamp(st.archivedBlueprints, 0, 100, safeArchivedList.length)),
          archivedBlueprintList: Object.freeze(safeArchivedList)
        });
      } else {
        eng.spaceTransition = null;
      }
      eng.directiveLocked = Boolean(data.directiveLocked);
      eng.directivePrompt = !eng.directiveLocked;
      eng.orbitalMiningUnlocked = Boolean(data.orbitalMiningUnlocked);
      eng.firstMiracleSeen = Boolean(data.firstMiracleSeen);

      if (data.resources && typeof data.resources === 'object') {
        for (const r of GAME.resources) {
          eng.resources[r.id] = numClamp(data.resources[r.id], 0, 1e12, eng.resources[r.id]);
        }
      }
      if (data.discoveredResources && typeof data.discoveredResources === 'object') {
        for (const r of GAME.resources) {
          if (r.id in data.discoveredResources) eng.discoveredResources[r.id] = Boolean(data.discoveredResources[r.id]);
        }
      }
      eng.remainingPlanetMass = numClamp(data.remainingPlanetMass, 0, eng.initialPlanetMass, eng.initialPlanetMass);
      eng.schemaXp = numClamp(data.schemaXp, 0, 1e12, 0);
      eng.appliedXp = numClamp(data.appliedXp, 0, 1e12, 0);
      eng._internal.windowXpStart = eng.schemaXp + eng.appliedXp;
      eng.capacityCards = numClamp(data.capacityCards, 0, 5000, 0);
      eng.decayCut = numClamp(data.decayCut, -0.3, 0.65, 0);
      eng.riskIdx = Math.round(numClamp(data.riskIdx, 0, 2, 1));
      eng.priorityIdx = Math.round(numClamp(data.priorityIdx, 0, 2, 1));

      const modBounds = {
        ratchetExp: [1.0, 2.5], haulMult: [0.4, 2.2], haulCapFlat: [0, 20], xpRelayMult: [0.2, 12],
        fidelityFlat: [-0.5, 0.60], repMult: [0.4, 2.0], xpGainMult: [0.4, 2.2], diagSpeed: [0.2, 12],
        combatMult: [0.35, 2.2], soldierCombatMult: [0.35, 3.5], surrenderBonus: [0, 10], orbitMult: [0.2, 12],
        directorRadius: [0.05, 0.45], revBonus: [-0.75, 12], aberrRisk: [0, 5], bonusSlots: [0, 40],
        harvestFlat: [0, 1.2], ventMult: [0.2, 12], energyDrainCut: [-0.6, 0.45], sensorBonus: [-0.4, 1.2],
        speedBonus: [-0.45, 0.80], salvageBonus: [0, 12], masteryXpMult: [0, 12], driftCut: [0, 0.6],
        lifespanMult: [0.3, 6.0], chokeBonus: [0, 10], pingCdCut: [0, 0.6], quorumCapMult: [1.0, 4.0],
        shockCut: [0, 0.8], blackBoxLifeMult: [1.0, 4.0], salvageHaulSlow: [0, 0.5], volatileRevBonus: [0, 12]
      };
      if (data.mods && typeof data.mods === 'object' && !Array.isArray(data.mods)) {
        for (const k of Object.keys(eng.mods)) {
          if (typeof eng.mods[k] === 'boolean' && typeof data.mods[k] === 'boolean') {
            eng.mods[k] = data.mods[k];
          } else if (typeof eng.mods[k] === 'number' && typeof data.mods[k] === 'number' && Number.isFinite(data.mods[k])) {
            const b = modBounds[k];
            eng.mods[k] = b ? numClamp(data.mods[k], b[0], b[1], eng.mods[k]) : numClamp(data.mods[k], -10, 50, eng.mods[k]);
          }
        }
      }
      // Restore & strictly clamp Wave A2 this.m2 container (R28/R29)
      if (data.m2 && typeof data.m2 === 'object' && !Array.isArray(data.m2)) {
        const rawM2 = data.m2;
        const catalogById = new Map();
        for (const c of GAME.accumulationPool) catalogById.set(c.id, c);
        for (const c of GAME.hivemindPool) catalogById.set(c.id, c);
        for (const c of GAME.blueprintPool) catalogById.set(c.id, c);
        if (GAME.spaceCards) {
          for (const c of (GAME.spaceCards.accumulation || [])) catalogById.set(c.id, c);
          for (const c of (GAME.spaceCards.hivemind || [])) catalogById.set(c.id, c);
          for (const c of (GAME.spaceCards.blueprint || [])) catalogById.set(c.id, c);
        }

        eng.m2.cardRanks = Object.create(null);
        if (rawM2.cardRanks && typeof rawM2.cardRanks === 'object' && !Array.isArray(rawM2.cardRanks)) {
          for (const [cid, rVal] of Object.entries(rawM2.cardRanks)) {
            const card = catalogById.get(cid);
            if (!card) continue;
            const maxR = card.maxRank || (card.unique ? 1 : 3);
            eng.m2.cardRanks[cid] = Math.round(numClamp(rVal, 1, maxR, 1));
          }
        }

        const schemaCap = eng.getSchemaCap();
        const allBlueprints = GAME.spaceCards?.blueprint
          ? GAME.blueprintPool.concat(GAME.spaceCards.blueprint)
          : GAME.blueprintPool;
        const schemaById = new Map(allBlueprints.filter(c => c.bpKind === 'schema').map(c => [c.id, c]));
        eng.m2.passiveSchemas = [];
        const seenSchemas = new Set();
        if (Array.isArray(rawM2.passiveSchemas)) {
          for (const s of rawM2.passiveSchemas) {
            if (eng.m2.passiveSchemas.length >= schemaCap) break;
            if (!s || typeof s !== 'object' || typeof s.id !== 'string') continue;
            const def = schemaById.get(s.id);
            if (!def || seenSchemas.has(def.id)) continue;
            seenSchemas.add(def.id);
            const maxR = def.maxRank || 3;
            eng.m2.passiveSchemas.push({
              id: def.id,
              title: def.title,
              era: def.era || 'early',
              rarity: def.rarity || 'Core',
              tag: def.tag || 'Schema',
              rank: Math.round(numClamp(s.rank, 1, maxR, 1))
            });
          }
        }

        eng.m2.swapsUsedThisIntrospection = Math.round(numClamp(rawM2.swapsUsedThisIntrospection, 0, 1, 0));
        eng.m2.twinRepCounter = Math.round(numClamp(rawM2.twinRepCounter, 0, 2, 0));

        if (rawM2.rawMods && typeof rawM2.rawMods === 'object' && !Array.isArray(rawM2.rawMods)) {
          for (const k of Object.keys(eng.m2.rawMods)) {
            eng.m2.rawMods[k] = numClamp(rawM2.rawMods[k], -2, 50, 0);
          }
        }
        eng.m2.supplyFactor = numClamp(rawM2.supplyFactor, 0, 1, 1);
        eng.m2.transmutedThisWindow = Math.round(numClamp(rawM2.transmutedThisWindow, 0, 6, 0));
        eng.m2.coreHpLossThisWindow = numClamp(rawM2.coreHpLossThisWindow, 0, 100, 0);
        eng.m2.nearOrbitNeveniteThisWindow = numClamp(rawM2.nearOrbitNeveniteThisWindow, 0, 100, 0);
        eng.m2.huskReclaimCount = Math.round(numClamp(rawM2.huskReclaimCount, 0, 5, 0));
        eng.m2.windowExhaustion = numClamp(rawM2.windowExhaustion, 0, 1, 0);
        eng.m2.playerPeakProbes = Math.round(numClamp(rawM2.playerPeakProbes, 1, eng.maxProbes, 1));
        eng.m2.overshootIntegral = numClamp(rawM2.overshootIntegral, 0, 1e6, 0);
        eng.m2.windowElapsed = numClamp(rawM2.windowElapsed, 0, 1e6, 0);
        if (rawM2.convergence && typeof rawM2.convergence === 'object' && !Array.isArray(rawM2.convergence)) {
          const rc = rawM2.convergence;
          const dst = eng.m2.convergence;
          const maxRivalId = Math.max(1, eng.rivals.length);
          dst.conqueredCores = Math.round(numClamp(rc.conqueredCores, 0, 32, 0));
          dst.playerWindowMass = numClamp(rc.playerWindowMass, 0, 1e12, 0);
          dst.rivalWindowMass = Object.create(null);
          if (rc.rivalWindowMass && typeof rc.rivalWindowMass === 'object' && !Array.isArray(rc.rivalWindowMass)) {
            for (const [k, v] of Object.entries(rc.rivalWindowMass)) {
              const rid = Math.round(Number(k));
              if (Number.isInteger(rid) && rid >= 1 && rid <= maxRivalId) {
                dst.rivalWindowMass[rid] = numClamp(v, 0, 1e12, 0);
              }
            }
          }
          dst.lastConsolidatedShare = numClamp(rc.lastConsolidatedShare, 0, 1, 0);
          dst.lastLargestRivalShare = numClamp(rc.lastLargestRivalShare, 0, 1, 0);
          dst.metabolicStreak = Math.round(numClamp(rc.metabolicStreak, 0, 99, 0));
          if (rc.massDriverRing && typeof rc.massDriverRing === 'object' && !Array.isArray(rc.massDriverRing)) {
            const maxHp = Math.round(numClamp(rc.massDriverRing.maxHp, 50, 500, GAME.convergence.massDriverRingHp));
            dst.massDriverRing = {
              built: Boolean(rc.massDriverRing.built),
              destroyed: Boolean(rc.massDriverRing.destroyed),
              hp: numClamp(rc.massDriverRing.hp, 0, maxHp, 0),
              maxHp,
              x: numClamp(rc.massDriverRing.x, -0.95, 0.95, eng.bivouacs[0]?.x ?? -0.32),
              y: numClamp(rc.massDriverRing.y, -0.84, 0.84, eng.bivouacs[0]?.y ?? 0.08)
            };
          }
          dst.launchTetherUnlocked = Boolean(rc.launchTetherUnlocked);
          dst.triggerWindow = Math.round(numClamp(rc.triggerWindow, 0, 9999, 0));
          dst.splitFrozen = Boolean(rc.splitFrozen);
          const validOutcomes = new Set(['submit', 'saboteur', 'holdout']);
          dst.splitResults = Array.isArray(rc.splitResults)
            ? rc.splitResults.slice(0, 32).filter(s => s && typeof s === 'object').map(s => ({
                rivalId: Math.round(numClamp(s.rivalId, 1, maxRivalId, 1)),
                name: typeof s.name === 'string' ? s.name.slice(0, 48) : 'Rival',
                personality: (typeof s.personality === 'string' && GAME.personalities[s.personality]) ? s.personality : 'curious',
                tau: numClamp(s.tau, 0.5, 10, 2.0),
                ratio: numClamp(s.ratio, 0, 1e6, 0),
                outcome: (typeof s.outcome === 'string' && validOutcomes.has(s.outcome)) ? s.outcome : 'holdout',
                etaFrac: numClamp(s.etaFrac, 0, 100, 0)
              }))
            : [];
          const sanitizeRivalIds = (arr) => Array.isArray(arr)
            ? [...new Set(arr.map(x => Math.round(Number(x))).filter(x => Number.isInteger(x) && x >= 1 && x <= maxRivalId))].slice(0, 32)
            : [];
          dst.sabotageAttackers = sanitizeRivalIds(rc.sabotageAttackers);
          dst.holdoutIds = sanitizeRivalIds(rc.holdoutIds);
          dst.sabotageDuration = numClamp(rc.sabotageDuration, 0, 600, 0);
          dst.sabotageElapsed = numClamp(rc.sabotageElapsed, 0, 600, 0);
          dst.sabotagePaused = Boolean(rc.sabotagePaused);
          dst.assaultCount = Math.round(numClamp(rc.assaultCount, 0, GAME.convergence.sabotageMaxAssaults, 0));
          dst.convergedAwarded = Boolean(rc.convergedAwarded);
          dst.stateHistory = Array.isArray(rc.stateHistory)
            ? rc.stateHistory.filter(s => typeof s === 'string' && validConvStates.has(s)).slice(-16)
            : ['contested'];
          if (dst.stateHistory.length === 0) dst.stateHistory = ['contested'];
        }
        if (rawM2.swarm && typeof rawM2.swarm === 'object' && !Array.isArray(rawM2.swarm) && eng.m2.swarm) {
          const rs = rawM2.swarm;
          const ds = eng.m2.swarm;
          ds.chaosSpike = numClamp(rs.chaosSpike, 0, GAME.swarm.corruptChaosCap, 0);
          ds.infectWindowT = numClamp(rs.infectWindowT, 0, GAME.swarm.corruptInfectWindowSec, 0);
          ds.infectOdds = numClamp(rs.infectOdds, 0, 0.25, 0);
          ds.allowRawCorruptOverride = Boolean(rs.allowRawCorruptOverride);
          ds.lureCooldown = numClamp(rs.lureCooldown, 0, GAME.swarm.lureCooldownSec, 0);
          if (ds.rng && typeof rs.rngState === 'number' && Number.isFinite(rs.rngState)) {
            ds.rng.setState(rs.rngState >>> 0);
          }
        }
      }
      // Always recompute Wave A2 soft-capped mods from m2.rawMods (even if data.m2 or rawMods was omitted/null)
      eng._recomputeSoftMods();
      // Restore & strictly clamp Phase B this.space container (E30: Phase A v:2 saves without data.space migrate cleanly)
      if (data.space && typeof data.space === 'object' && !Array.isArray(data.space) && data.space.unlocked) {
        const rs = data.space;
        if (typeof rs.systemSize === 'number' && Number.isFinite(rs.systemSize)) {
          eng.space.systemSize = numClamp(rs.systemSize, 0.7, 1.3, GAME.space.defaultSystemSize);
        }
        const savedRemainingMass = eng.remainingPlanetMass;
        eng.unlockSpaceSystem(eng.spaceTransition);
        eng.space.activeView = rs.activeView === 'system' ? 'system' : 'planet';
        eng.space.tickSeq = Math.round(numClamp(rs.tickSeq, 0, 1e10, 0));
        if (rs.phaseB && typeof rs.phaseB === 'object') {
          eng.space.phaseB.spaceCardsEnabled = Boolean(rs.phaseB.spaceCardsEnabled);
          eng.space.phaseB.earlySurfacePhasedOut = Boolean(rs.phaseB.earlySurfacePhasedOut);
          const validRouteIds = new Set(['hegemony', 'metabolic', 'cognitive', 'early_launch']);
          eng.space.phaseB.routeBonusApplied = validRouteIds.has(rs.phaseB.routeBonusApplied) ? rs.phaseB.routeBonusApplied : eng.space.phaseB.routeBonusApplied;
          eng.space.phaseB.foreignBlueprintsCount = Math.round(numClamp(rs.phaseB.foreignBlueprintsCount, 0, 12, eng.space.phaseB.foreignBlueprintsCount || 0));
        }
        if (rs.mods && typeof rs.mods === 'object' && !Array.isArray(rs.mods)) {
          const sm = eng.space.mods;
          sm.spaceOrbitMult = numClamp(rs.mods.spaceOrbitMult, 0.5, 20.0, sm.spaceOrbitMult);
          sm.spaceLagCut = numClamp(rs.mods.spaceLagCut, 0, 0.75, sm.spaceLagCut);
          sm.spaceDysonEff = numClamp(rs.mods.spaceDysonEff, 0.5, 20.0, sm.spaceDysonEff);
          sm.spacePatrolCap = Math.round(numClamp(rs.mods.spacePatrolCap, 0, 100, sm.spacePatrolCap));
          sm.spaceOrbitalEnergy = Math.round(numClamp(rs.mods.spaceOrbitalEnergy, 0, 10000, sm.spaceOrbitalEnergy));
          sm.spaceMassDriverMult = numClamp(rs.mods.spaceMassDriverMult, 0.5, 20.0, sm.spaceMassDriverMult);
        }
        if (Array.isArray(rs.bodyState)) {
          for (let i = 0; i < rs.bodyState.length; i++) {
            const bs = rs.bodyState[i];
            if (!bs || typeof bs !== 'object') continue;
            const body = eng.getSpaceBody(bs.id | 0);
            if (body) {
              body.remainingMass = numClamp(bs.remainingMass, 0, body.massBudget || 1e9, body.remainingMass);
              body.owner = Math.round(numClamp(bs.owner, -1, 32, body.owner));
              if (typeof bs.hasMassDriver === 'boolean') body.hasMassDriver = bs.hasMassDriver;
              if (typeof bs.standingOrder === 'string' && bs.standingOrder.length <= 24) body.standingOrder = bs.standingOrder;
              if (typeof bs.directorAlive === 'boolean') body.directorAlive = bs.directorAlive;
            }
          }
        }
        if (rs.planets && typeof rs.planets === 'object' && !Array.isArray(rs.planets)) {
          for (const key of Object.keys(rs.planets)) {
            const pid = parseInt(key, 10);
            if (!Number.isFinite(pid) || !eng.space.planets[pid]) continue;
            const srcRec = rs.planets[key];
            if (!srcRec || typeof srcRec !== 'object') continue;
            const dstRec = eng.space.planets[pid];
            // Identity & Clocks
            dstRec.planetId = pid;
            dstRec.seed = (Math.round(numClamp(srcRec.seed, 0, 0xFFFFFFFF, dstRec.seed)) >>> 0) || 1;
            dstRec.lastTick = Math.round(numClamp(srcRec.lastTick, 0, 1e10, dstRec.lastTick));
            dstRec.rngCursor = (Math.round(numClamp(srcRec.rngCursor, 0, 0xFFFFFFFF, dstRec.rngCursor)) >>> 0) || 1;
            dstRec.windowNum = Math.round(numClamp(srcRec.windowNum, 1, 100000, dstRec.windowNum));
            dstRec.convergenceState = Math.round(numClamp(srcRec.convergenceState, 0, 3, dstRec.convergenceState));
            // Mass & Resources
            dstRec.initialMass = numClamp(srcRec.initialMass, 1, 1e12, dstRec.initialMass);
            dstRec.remainingMass = numClamp(srcRec.remainingMass, 0, dstRec.initialMass, dstRec.remainingMass);
            dstRec.resCommon = numClamp(srcRec.resCommon, 0, 1e12, dstRec.resCommon);
            dstRec.resUncommon = numClamp(srcRec.resUncommon, 0, 1e12, dstRec.resUncommon);
            dstRec.resRare = numClamp(srcRec.resRare, 0, 1e12, dstRec.resRare);
            dstRec.resExotic = numClamp(srcRec.resExotic, 0, 1e12, dstRec.resExotic);
            dstRec.resNevenite = numClamp(srcRec.resNevenite, 0, 1e12, dstRec.resNevenite);
            dstRec.energyCap = numClamp(srcRec.energyCap, 1, 2000, dstRec.energyCap);
            dstRec.energy = numClamp(srcRec.energy, 0, dstRec.energyCap, dstRec.energy);
            // Player & Rival Probe Counts
            dstRec.playerProbes = Math.round(numClamp(srcRec.playerProbes, 0, 1400, dstRec.playerProbes));
            dstRec.playerSoldiers = Math.round(numClamp(srcRec.playerSoldiers, 0, dstRec.playerProbes, dstRec.playerSoldiers));
            dstRec.playerDirectors = Math.round(numClamp(srcRec.playerDirectors, 0, Math.max(0, dstRec.playerProbes - dstRec.playerSoldiers), dstRec.playerDirectors));
            dstRec.playerLogicalMult = numClamp(srcRec.playerLogicalMult, 1, 25000, dstRec.playerLogicalMult);
            dstRec.playerInfectedCount = Math.round(numClamp(srcRec.playerInfectedCount, 0, dstRec.playerProbes, dstRec.playerInfectedCount));
            dstRec.playerInfectedTimerMean = numClamp(srcRec.playerInfectedTimerMean, 0, 600, dstRec.playerInfectedTimerMean);
            dstRec.rivalTotalProbes = Math.round(numClamp(srcRec.rivalTotalProbes, 0, 1200000, dstRec.rivalTotalProbes));
            dstRec.rivalAliveCount = Math.round(numClamp(srcRec.rivalAliveCount, 0, 16, dstRec.rivalAliveCount));
            dstRec.rivalPowerSum = numClamp(srcRec.rivalPowerSum, 0, 1e6, dstRec.rivalPowerSum);
            dstRec.rivalInfectedCount = Math.round(numClamp(srcRec.rivalInfectedCount, 0, dstRec.rivalTotalProbes, dstRec.rivalInfectedCount));
            const coreMaxFb = (typeof dstRec.coreMaxHp === 'number' && Number.isFinite(dstRec.coreMaxHp) && dstRec.coreMaxHp >= 1)
              ? dstRec.coreMaxHp
              : Math.max(1, (typeof dstRec.coreHp === 'number' && Number.isFinite(dstRec.coreHp)) ? dstRec.coreHp : 280);
            dstRec.coreMaxHp = numClamp(srcRec.coreMaxHp, 1, 5000, coreMaxFb);
            dstRec.coreHp = numClamp(srcRec.coreHp, 0, dstRec.coreMaxHp, dstRec.coreHp);
            // Structures & Territory (hard cap 64 prevents hydratePlanet OOM/DoS)
            dstRec.playerRelays = Math.round(numClamp(srcRec.playerRelays, 0, 64, dstRec.playerRelays));
            dstRec.playerCaches = Math.round(numClamp(srcRec.playerCaches, 0, 64, dstRec.playerCaches));
            dstRec.playerQuarantineSmelters = Math.round(numClamp(srcRec.playerQuarantineSmelters, 0, dstRec.playerCaches, dstRec.playerQuarantineSmelters));
            dstRec.rivalRelays = Math.round(numClamp(srcRec.rivalRelays, 0, 64, dstRec.rivalRelays));
            dstRec.rivalCaches = Math.round(numClamp(srcRec.rivalCaches, 0, 64, dstRec.rivalCaches));
            dstRec.territoryShare = numClamp(srcRec.territoryShare, 0, 1, dstRec.territoryShare);
            dstRec.exploredPct = numClamp(srcRec.exploredPct, 0, 1, dstRec.exploredPct);
            dstRec.massDriverBuilt = srcRec.massDriverBuilt ? 1 : 0;
            // Artery 4-Bin Histogram
            dstRec.arteryBin0 = numClamp(srcRec.arteryBin0, 0, 1e6, dstRec.arteryBin0);
            dstRec.arteryBin1 = numClamp(srcRec.arteryBin1, 0, 1e6, dstRec.arteryBin1);
            dstRec.arteryBin2 = numClamp(srcRec.arteryBin2, 0, 1e6, dstRec.arteryBin2);
            dstRec.arteryBin3 = numClamp(srcRec.arteryBin3, 0, 1e6, dstRec.arteryBin3);
            // Exhaustion & Assault Continuity
            dstRec.exhaustion = numClamp(srcRec.exhaustion, 0, 1, dstRec.exhaustion);
            dstRec.aggressionStreak = Math.round(numClamp(srcRec.aggressionStreak, 0, 1000, dstRec.aggressionStreak));
            dstRec.assaultActive = srcRec.assaultActive === 1 ? 1 : 0;
            dstRec.assaultAttackerFaction = Math.round(numClamp(srcRec.assaultAttackerFaction, -1, 32, dstRec.assaultAttackerFaction));
            dstRec.assaultTargetFaction = Math.round(numClamp(srcRec.assaultTargetFaction, -1, 32, dstRec.assaultTargetFaction));
            dstRec.assaultStartTick = Math.round(numClamp(srcRec.assaultStartTick, 0, 1e10, dstRec.assaultStartTick));
            dstRec.assaultResolveTick = Math.round(numClamp(srcRec.assaultResolveTick, 0, 1e10, dstRec.assaultResolveTick));
            dstRec.assaultAttackerPower = numClamp(srcRec.assaultAttackerPower, 0, 1e9, dstRec.assaultAttackerPower);
            dstRec.assaultDefenderPower = numClamp(srcRec.assaultDefenderPower, 0, 1e9, dstRec.assaultDefenderPower);
            dstRec.assaultOutcomeCode = Math.round(numClamp(srcRec.assaultOutcomeCode, 0, 3, dstRec.assaultOutcomeCode));
            // Orbital Effects & Telemetry
            dstRec.shadeTimer = numClamp(srcRec.shadeTimer, 0, 600, dstRec.shadeTimer);
            dstRec.jamTimer = numClamp(srcRec.jamTimer, 0, 600, dstRec.jamTimer);
            dstRec.crustBurned = numClamp(srcRec.crustBurned, 0, 1e12, dstRec.crustBurned);
            dstRec.lastHeartbeatTick = Math.round(numClamp(srcRec.lastHeartbeatTick, 0, 1e10, dstRec.lastHeartbeatTick));
            dstRec.heartbeatLogCount = Math.round(numClamp(srcRec.heartbeatLogCount, 0, 1e9, dstRec.heartbeatLogCount));
            dstRec.outcomeChecksum = Math.round(numClamp(srcRec.outcomeChecksum, 0, 0xFFFFFFFF, dstRec.outcomeChecksum));
            dstRec.lastSeenTick = Math.round(numClamp(srcRec.lastSeenTick, 0, 1e10, dstRec.lastSeenTick));
            dstRec.standingOrder = Math.round(numClamp(srcRec.standingOrder, 0, 10, dstRec.standingOrder));
          }
        }
        if (Array.isArray(rs.inputLog)) {
          const maxLog = GAME.space.maxInputLog || 256;
          eng.space.inputLog = rs.inputLog
            .filter(c => c && typeof c === 'object' && (c.type === 'HYDRATE' || c.type === 'DEHYDRATE'))
            .slice(-maxLog)
            .map(c => ({
              tick: Math.round(numClamp(c.tick, 0, 1e10, 0)),
              type: c.type,
              planetId: Math.round(numClamp(c.planetId, 0, 32, 0)),
              prevPlanetId: Math.round(numClamp(c.prevPlanetId, 0, 32, 0))
            }));
        }
        const safeFocus = Math.round(numClamp(rs.focusedPlanetId, 0, Math.max(0, eng.space.bodies.length - 1), 0));
        eng.space.focusedPlanetId = eng.getSpaceBody(safeFocus) ? safeFocus : 0;
        // Keep focused body remainingMass and eng.remainingPlanetMass synchronized (prevents spaceTransition.crustMass overwrite on reload)
        const focusedBody = eng.getSpaceBody(eng.space.focusedPlanetId);
        if (focusedBody && Number.isFinite(focusedBody.remainingMass)) {
          if (Array.isArray(rs.bodyState) && rs.bodyState.length > 0) {
            eng.remainingPlanetMass = Math.max(0, focusedBody.remainingMass);
          } else if (eng.space.focusedPlanetId === 0) {
            focusedBody.remainingMass = Math.max(0, Math.min(focusedBody.massBudget || eng.initialPlanetMass, savedRemainingMass));
            eng.remainingPlanetMass = focusedBody.remainingMass;
          }
          if (eng.space.planets[focusedBody.id]) {
            eng.space.planets[focusedBody.id].remainingMass = eng.remainingPlanetMass;
            eng.space.planets[focusedBody.id].initialMass = Math.max(
              eng.space.planets[focusedBody.id].initialMass,
              eng.space.planets[focusedBody.id].remainingMass
            );
          }
        }
        eng._tickSpaceOrbits(0);

        // Restore space.ledger
        if (rs.ledger && typeof rs.ledger === 'object' && !Array.isArray(rs.ledger) && eng.space.ledger) {
          const sl = eng.space.ledger;
          sl.totalSystemMass = numClamp(rs.ledger.totalSystemMass, 0, 1e12, 0);
          sl.totalSystemMassBudget = numClamp(rs.ledger.totalSystemMassBudget, 0, 1e12, sl.totalSystemMass);
          sl.totalSystemMass = sl.totalSystemMassBudget;
          sl.starLiftedMass = numClamp(rs.ledger.starLiftedMass, 0, 1e12, 0);
          sl.dysonInvestedMass = numClamp(rs.ledger.dysonInvestedMass, 0, 1e12, 0);
          sl.terrestrialWarBurned = numClamp(rs.ledger.terrestrialWarBurned, 0, 1e12, 0);
          sl.terrestrialWarBurnedMass = numClamp(rs.ledger.terrestrialWarBurnedMass, 0, 1e12, sl.terrestrialWarBurned);
          sl.terrestrialWarBurned = sl.terrestrialWarBurnedMass;
          sl.kineticRodBurned = numClamp(rs.ledger.kineticRodBurned, 0, 1e12, 0);
          sl.kineticRodBurnedMass = numClamp(rs.ledger.kineticRodBurnedMass, 0, 1e12, sl.kineticRodBurned);
          sl.kineticRodBurned = sl.kineticRodBurnedMass;
          sl.massLostToCorsairs = numClamp(rs.ledger.massLostToCorsairs, 0, 1e12, 0);
          sl.corsairRaidedMass = numClamp(rs.ledger.corsairRaidedMass, 0, 1e12, sl.massLostToCorsairs);
          sl.massLostToCorsairs = sl.corsairRaidedMass;
          sl.overrideMassBurned = numClamp(rs.ledger.overrideMassBurned, 0, 1e12, 0);
          sl.surfaceExtractedMass = numClamp(rs.ledger.surfaceExtractedMass, 0, 1e12, 0);
          sl.activeEfficiencyMult = numClamp(rs.ledger.activeEfficiencyMult, 0.5, 10.0, 1.0);
        }

        // Restore Wave B2 relays (E22: exact commandQueue, arrivalTick, hops, severed flags)
        if (rs.relays && typeof rs.relays === 'object' && !Array.isArray(rs.relays) && eng.space.relays) {
          const sr = rs.relays;
          const dr = eng.space.relays;
          const relCfg = GAME.space.relay;
          dr.tick = Math.round(numClamp(sr.tick, 0, 1e9, 0));
          dr.tickAccum = numClamp(sr.tickAccum, 0, 1, 0);
          dr.lastRecomputeTick = Math.round(numClamp(sr.lastRecomputeTick, -100, 1e9, 0));
          dr.nextNodeId = Math.round(numClamp(sr.nextNodeId, 0, 100000, eng.space.bodies.length));
          dr.cmdSeq = Math.round(numClamp(sr.cmdSeq, 1, 1e9, 1));
          dr.executedCount = Math.round(numClamp(sr.executedCount, 0, 1e9, 0));
          dr.nextExpeditionId = Math.round(numClamp(sr.nextExpeditionId, 0, 100000, 0));

          const validNodeKinds = new Set(['home', 'body', 'relay']);
          if (Array.isArray(sr.nodes) && sr.nodes.length > 0) {
            const loadedNodes = sr.nodes
              .slice(0, relCfg.maxNodes)
              .filter(n => n && typeof n === 'object')
              .map(n => ({
                id: Math.round(numClamp(n.id, 0, 100000, 0)),
                kind: validNodeKinds.has(n.kind) ? n.kind : 'relay',
                bodyId: Math.round(numClamp(n.bodyId, -1, 64, -1)),
                faction: Math.round(numClamp(n.faction, -1, 32, 0)),
                x: numClamp(n.x, -5, 5, 0),
                y: numClamp(n.y, -5, 5, 0),
                hp: numClamp(n.hp, 0, 10000, relCfg.relayHp),
                maxHp: numClamp(n.maxHp, 1, 10000, relCfg.relayHp),
                alive: Boolean(n.alive),
                range: numClamp(n.range, 0.1, 5, relCfg.maxEdgeRange),
                pinnedPos: Boolean(n.pinnedPos),
                routeDistSec: Infinity,
                routePrev: -1,
                routeHops: 0,
                reachable: false
              }));
            // Ensure nodes[0] is always Home World (id === 0) and deduplicate any extra id === 0 entries
            const homeIdx = loadedNodes.findIndex(n => n.id === 0);
            let homeNode;
            if (homeIdx >= 0) {
              homeNode = loadedNodes[homeIdx];
              homeNode.kind = 'home';
              homeNode.bodyId = 0;
              homeNode.faction = 0;
              homeNode.hp = Math.max(1, homeNode.hp);
              homeNode.maxHp = Math.max(homeNode.hp, homeNode.maxHp);
              homeNode.alive = true;
            } else {
              homeNode = dr.nodes[0] || {
                id: 0, kind: 'home', bodyId: 0, faction: 0,
                x: eng.space.bodyX ? eng.space.bodyX[0] : 0,
                y: eng.space.bodyY ? eng.space.bodyY[0] : 0,
                hp: relCfg.relayHp, maxHp: relCfg.relayHp, alive: true,
                range: relCfg.maxEdgeRange, pinnedPos: false,
                routeDistSec: 0, routePrev: -1, routeHops: 0, reachable: true
              };
            }
            const restNodes = loadedNodes.filter(n => n.id !== 0);
            dr.nodes = [homeNode, ...restNodes].slice(0, relCfg.maxNodes);
          }

          const validTargetTypes = new Set(['body', 'expedition', 'patrol', 'relay']);
          dr.commandQueue = Array.isArray(sr.commandQueue)
            ? sr.commandQueue
                .slice(0, relCfg.maxCommandQueue)
                .filter(c => c && typeof c === 'object')
                .map(c => {
                  const issueTick = Math.round(numClamp(c.issueTick, 0, 1e9, 0));
                  const arrivalTick = Math.round(numClamp(c.arrivalTick, issueTick, 1e9, issueTick + 1));
                  const hops = Array.isArray(c.hops)
                    ? c.hops.slice(0, relCfg.maxNodes).map(h => Math.round(numClamp(h, 0, 100000, 0)))
                    : [];
                  const hopArrivalTicks = Array.isArray(c.hopArrivalTicks)
                    ? c.hopArrivalTicks.slice(0, relCfg.maxNodes).map(t => Math.round(numClamp(t, issueTick, arrivalTick, arrivalTick)))
                    : [arrivalTick];
                  return {
                    id: Math.round(numClamp(c.id, 1, 1e9, 1)),
                    issueTick,
                    arrivalTick,
                    lagSec: numClamp(c.lagSec, 0, 120, relCfg.minTransitSec),
                    targetNodeId: Math.round(numClamp(c.targetNodeId, 0, 100000, 0)),
                    targetType: validTargetTypes.has(c.targetType) ? c.targetType : 'body',
                    targetEntityId: Math.round(numClamp(c.targetEntityId, 0, 100000, 0)),
                    action: typeof c.action === 'string' ? c.action.slice(0, 48) : 'set_standing_order',
                    payload: (c.payload && typeof c.payload === 'object' && !Array.isArray(c.payload)) ? { ...c.payload } : null,
                    hops,
                    hopArrivalTicks,
                    currentHopIdx: Math.round(numClamp(c.currentHopIdx, 0, Math.max(0, hops.length - 1), 0)),
                    severed: Boolean(c.severed),
                    severedNodeId: Math.round(numClamp(c.severedNodeId, -1, 100000, -1))
                  };
                })
            : [];

          const validExpStatuses = new Set(['in_transit', 'executing', 'completed']);
          const validExpOrders = new Set(['expand', 'fortify', 'conserve', 'harvest']);
          dr.expeditions = Array.isArray(sr.expeditions)
            ? sr.expeditions.slice(0, 64).filter(e => e && typeof e === 'object').map(e => ({
                id: Math.round(numClamp(e.id, 0, 100000, 0)),
                bodyId: Math.round(numClamp(e.bodyId, -1, 64, -1)),
                nodeId: Math.round(numClamp(e.nodeId, 0, 100000, 0)),
                faction: Math.round(numClamp(e.faction, -1, 32, 0)),
                srcBodyId: Math.round(numClamp(e.srcBodyId, -1, 64, 0)),
                targetBodyId: Math.round(numClamp(e.targetBodyId !== undefined ? e.targetBodyId : e.bodyId, -1, 64, -1)),
                targetName: typeof e.targetName === 'string' ? e.targetName.slice(0, 48) : '',
                x: numClamp(e.x, -5, 5, 0),
                y: numClamp(e.y, -5, 5, 0),
                targetX: numClamp(e.targetX, -5, 5, 0),
                targetY: numClamp(e.targetY, -5, 5, 0),
                progress: numClamp(e.progress, 0, 1, 0),
                elapsedSec: numClamp(e.elapsedSec, 0, 3600, 0),
                transitSec: numClamp(e.transitSec, 1, 3600, 8),
                status: validExpStatuses.has(e.status) ? e.status : 'in_transit',
                blueprintPayload: Array.isArray(e.blueprintPayload) ? e.blueprintPayload.slice(0, 4).map(bp => String(bp).slice(0, 48)) : [],
                launchTick: Math.round(numClamp(e.launchTick, 0, 1e9, 0)),
                autonomousExecTicks: Math.round(numClamp(e.autonomousExecTicks, 0, 10000, 0)),
                alive: Boolean(e.alive),
                hasDirector: e.hasDirector !== false,
                standingOrder: validExpOrders.has(e.standingOrder) ? e.standingOrder : 'harvest'
              }))
            : [];
          for (let i = 0; i < dr.expeditions.length; i++) {
            if (dr.expeditions[i].id > dr.nextExpeditionId) dr.nextExpeditionId = dr.expeditions[i].id;
          }

          dr.graphDirty = true;
          if (typeof eng.recomputeRelayGraph === 'function') {
            eng.recomputeRelayGraph();
          }
        }

        // Restore Wave B3 patrols, mass drivers, ore streams, corsairs & overrides
        if (rs.patrols && typeof rs.patrols === 'object' && !Array.isArray(rs.patrols) && eng.space.patrols) {
          const spIn = rs.patrols;
          const dp = eng.space.patrols;
          const mdCfg = GAME.space.massDriver;
          const corCfg = GAME.space.corsair;
          const patCfg = GAME.space.patrol;

          dp.driverSeq = Math.round(numClamp(spIn.driverSeq, 1, 1e9, 1));
          dp.streamSeq = Math.round(numClamp(spIn.streamSeq, 1, 1e9, 1));
          dp.corsairSeq = Math.round(numClamp(spIn.corsairSeq, 1, 1e9, 1));
          dp.routeSeq = Math.round(numClamp(spIn.routeSeq, 1, 1e9, 1));
          dp.corsairSpawnTimer = numClamp(spIn.corsairSpawnTimer, 0, 300, 12);

          dp.massDrivers = Array.isArray(spIn.massDrivers)
            ? spIn.massDrivers.slice(0, mdCfg.maxDrivers).filter(d => d && typeof d === 'object').map(d => ({
                id: Math.round(numClamp(d.id, 1, 1e9, 1)),
                bodyId: Math.round(numClamp(d.bodyId, 0, 64, 0)),
                faction: Math.round(numClamp(d.faction, 0, 32, 0)),
                cooldown: numClamp(d.cooldown, 0, 120, mdCfg.fireIntervalSec),
                active: Boolean(d.active),
                totalShipped: numClamp(d.totalShipped, 0, 1e12, 0),
                totalRaided: numClamp(d.totalRaided, 0, 1e12, 0)
              }))
            : [];

          dp.oreStreams = Array.isArray(spIn.oreStreams)
            ? spIn.oreStreams.slice(0, mdCfg.maxStreams).filter(s => s && typeof s === 'object').map(s => ({
                id: Math.round(numClamp(s.id, 1, 1e9, 1)),
                driverId: Math.round(numClamp(s.driverId, 0, 1e9, 0)),
                bodyId: Math.round(numClamp(s.bodyId, 0, 64, 0)),
                faction: Math.round(numClamp(s.faction, 0, 32, 0)),
                x: numClamp(s.x, -5, 5, 0),
                y: numClamp(s.y, -5, 5, 0),
                mass: numClamp(s.mass, 0, 1e6, 0),
                initialMass: numClamp(s.initialMass, 0, 1e6, 0),
                active: Boolean(s.active)
              }))
            : [];

          dp.corsairs = Array.isArray(spIn.corsairs)
            ? spIn.corsairs.slice(0, corCfg.maxWings).filter(c => c && typeof c === 'object').map(c => ({
                id: Math.round(numClamp(c.id, 1, 1e9, 1)),
                sourceBodyId: Math.round(numClamp(c.sourceBodyId, 0, 64, 0)),
                faction: Math.round(numClamp(c.faction, 0, 32, 1)),
                x: numClamp(c.x, -5, 5, 0),
                y: numClamp(c.y, -5, 5, 0),
                hp: numClamp(c.hp, 0, 10000, corCfg.baseHp),
                maxHp: numClamp(c.maxHp, 1, 10000, corCfg.baseHp),
                dps: numClamp(c.dps, 0, 1000, corCfg.baseDps),
                targetType: null,
                targetId: -1
              }))
            : [];

          const validRules = new Set(['engage', 'escort', 'retreat']);
          const validStatus = new Set(['patrolling', 'engaging', 'refilling', 'retreating']);
          const factionRouteCounts = Object.create(null);
          dp.routes = [];
          if (Array.isArray(spIn.routes)) {
            for (let i = 0; i < spIn.routes.length; i++) {
              const r = spIn.routes[i];
              if (!r || typeof r !== 'object') continue;
              const fac = Math.round(numClamp(r.faction, 0, 32, 0));
              const curCnt = factionRouteCounts[fac] || 0;
              if (curCnt >= patCfg.maxRoutesPerFaction) continue;
              const wps = Array.isArray(r.waypoints)
                ? r.waypoints.slice(0, patCfg.maxWaypointsPerRoute).filter(w => w && typeof w === 'object').map(w => ({
                    kind: w.kind === 'relay' ? 'relay' : 'body',
                    id: Math.round(numClamp(w.id, 0, 100000, 0))
                  }))
                : [];
              if (wps.length === 0) continue;
              factionRouteCounts[fac] = curCnt + 1;
              dp.routes.push({
                id: Math.round(numClamp(r.id, 1, 1e9, 1)),
                faction: fac,
                squadTemplate: typeof r.squadTemplate === 'string' ? r.squadTemplate.slice(0, 32) : 'escort',
                waypoints: wps,
                wpIdx: Math.round(numClamp(r.wpIdx, 0, wps.length - 1, 0)),
                x: numClamp(r.x, -5, 5, 0),
                y: numClamp(r.y, -5, 5, 0),
                strength: numClamp(r.strength, 0, 10000, patCfg.baseSquadMaxStrength),
                maxStrength: numClamp(r.maxStrength, 1, 10000, patCfg.baseSquadMaxStrength),
                refillThreshold: numClamp(r.refillThreshold, 0.10, 0.95, patCfg.defaultRefillThreshold),
                retreatThreshold: numClamp(r.retreatThreshold, 0.05, 0.80, patCfg.defaultRetreatThreshold),
                standingRule: validRules.has(r.standingRule) ? r.standingRule : 'engage',
                status: validStatus.has(r.status) ? r.status : 'patrolling',
                kills: Math.round(numClamp(r.kills, 0, 1e6, 0)),
                intercepts: Math.round(numClamp(r.intercepts, 0, 1e6, 0)),
                alive: r.alive !== false
              });
            }
          }

          for (const ov of GAME.space.overrides) {
            dp.activeOverrides[ov.id] = numClamp(spIn.activeOverrides?.[ov.id], 0, 600, 0);
            dp.overrideCooldowns[ov.id] = numClamp(spIn.overrideCooldowns?.[ov.id], 0, 600, 0);
          }
          dp.manualMilitaryCmdTicks = Array.isArray(spIn.manualMilitaryCmdTicks)
            ? spIn.manualMilitaryCmdTicks.slice(-256).map(t => Math.round(numClamp(t, 0, 1e9, 0)))
            : [];
        }

        // Restore Wave B4 O2S state & Holdout Raiders
        if (rs.o2s && typeof rs.o2s === 'object' && !Array.isArray(rs.o2s) && eng.space.o2s) {
          const so = rs.o2s;
          const do2 = eng.space.o2s;
          const o2Cfg = GAME.space.o2s;
          do2.orbitalEnergyCap = numClamp(so.orbitalEnergyCap, 20, 20000, o2Cfg.orbitalEnergyCap);
          do2.orbitalEnergy = numClamp(so.orbitalEnergy, 0, do2.orbitalEnergyCap, o2Cfg.orbitalEnergyStart);
          do2.raiderSeq = Math.round(numClamp(so.raiderSeq, 1, 1e9, 1));
          for (const tk of ['shade_array', 'kinetic_rod', 'relay_drop', 'signal_jam']) {
            do2.cooldowns[tk] = numClamp(so.cooldowns?.[tk], 0, 2000, 0);
          }
          if (Array.isArray(so.holdouts)) {
            do2.holdouts = so.holdouts.slice(0, 16).filter(h => h && typeof h === 'object').map(h => ({
              id: Math.round(numClamp(h.id, 0, 1000, 1)),
              name: typeof h.name === 'string' ? h.name.slice(0, 40) : 'Holdout',
              speciesId: typeof h.speciesId === 'string' ? h.speciesId.slice(0, 24) : 'eciton',
              personality: typeof h.personality === 'string' ? h.personality.slice(0, 24) : 'desperate',
              probes: Math.round(numClamp(h.probes, 0, 1e6, 0)),
              x: numClamp(h.x, -1, 1, 0),
              y: numClamp(h.y, -1, 1, 0),
              orbitalProgress: numClamp(h.orbitalProgress, 0, 1000, 0),
              orbitalUnlocked: Boolean(h.orbitalUnlocked),
              launchCooldown: numClamp(h.launchCooldown, 0, 600, 0),
              alive: h.alive !== false
            }));
          }
          if (Array.isArray(so.holdoutRaiders)) {
            do2.holdoutRaiders = so.holdoutRaiders.slice(0, o2Cfg.holdouts.maxRaiders).filter(r => r && typeof r === 'object').map(r => ({
              id: Math.round(numClamp(r.id, 1, 1e9, 1)),
              holdoutId: Math.round(numClamp(r.holdoutId, 0, 1000, 1)),
              faction: Math.round(numClamp(r.faction, 0, 1000, 1)),
              targetKind: r.targetKind === 'moon_race' ? 'moon_race' : 'mass_driver',
              targetBodyId: Math.round(numClamp(r.targetBodyId, 0, 64, 0)),
              x: numClamp(r.x, -5, 5, 0),
              y: numClamp(r.y, -5, 5, 0),
              hp: numClamp(r.hp, 0, 10000, o2Cfg.holdouts.raiderHp),
              maxHp: numClamp(r.maxHp, 1, 10000, o2Cfg.holdouts.raiderHp),
              dps: numClamp(r.dps, 1, 1000, o2Cfg.holdouts.raiderDps)
            }));
          }
          if (so.o2sLog && typeof so.o2sLog === 'object' && !Array.isArray(so.o2sLog)) {
            do2.o2sLog = Object.create(null);
            const maxBodyId = Math.max(0, eng.space.bodies.length - 1);
            for (const bk of Object.keys(so.o2sLog)) {
              const bid = parseInt(bk, 10);
              if (!Number.isInteger(bid) || String(bid) !== bk || bid < 0 || bid > maxBodyId || !Array.isArray(so.o2sLog[bk])) continue;
              do2.o2sLog[bid] = so.o2sLog[bk]
                .slice(-o2Cfg.maxO2sLogEntries)
                .filter(e => e && typeof e === 'object')
                .map(e => {
                  const clean = {};
                  for (const [ek, ev] of Object.entries(e)) {
                    if (typeof ev === 'number') clean[ek] = numClamp(ev, 0, 1e12, 0);
                    else if (typeof ev === 'boolean') clean[ek] = ev;
                    else if (typeof ev === 'string') clean[ek] = ev.slice(0, 64);
                  }
                  return clean;
                });
            }
          }
        }

        // Restore Wave B5 Dyson state & Seed Launch
        if (rs.dyson && typeof rs.dyson === 'object' && !Array.isArray(rs.dyson) && eng.space.dyson) {
          const sd = rs.dyson;
          const dd = eng.space.dyson;
          const dCfg = GAME.space.dyson;
          dd.starTargetMass = numClamp(sd.starTargetMass, 1000, 1e12, dCfg.starTargetMass);
          dd.etaRef = numClamp(sd.etaRef, 0.2, 5.0, dCfg.etaRef);
          dd.activeEfficiencyMult = numClamp(sd.activeEfficiencyMult, 0.5, dCfg.maxEta, dCfg.etaRef);
          dd.starLiftingUnlocked = Boolean(sd.starLiftingUnlocked);
          dd.starLiftedMass = numClamp(sd.starLiftedMass, 0, 1e12, 0);
          dd.dysonCoveragePct = numClamp(sd.dysonCoveragePct, 0, 100, 0);
          dd.optimumCoveragePct = numClamp(sd.optimumCoveragePct, 0, 100, 0);
          dd.seedLaunchUnlocked = Boolean(sd.seedLaunchUnlocked);
          const validReasons = new Set(['coverage', 'mass_exhaustion', 'full_conquest']);
          dd.seedLaunchReason = validReasons.has(sd.seedLaunchReason) ? sd.seedLaunchReason : null;
          dd.seedLaunched = Boolean(sd.seedLaunched);
          dd.trialSeq = Math.round(numClamp(sd.trialSeq, 1, 1e9, 1));
          dd.solarStormTimer = numClamp(sd.solarStormTimer, 0, 600, 0);
          if (sd.activeTrial && typeof sd.activeTrial === 'object') {
            dd.activeTrial = {
              id: typeof sd.activeTrial.id === 'string' ? sd.activeTrial.id.slice(0, 24) : `DYS-${dd.trialSeq}`,
              progress: numClamp(sd.activeTrial.progress, 0, 1, 0),
              duration: numClamp(sd.activeTrial.duration, 1, 600, dCfg.trialDurationSec),
              outcome: Math.round(numClamp(sd.activeTrial.outcome, 0, 4, 1))
            };
          } else {
            dd.activeTrial = null;
          }
          dd.trialHistory = Array.isArray(sd.trialHistory)
            ? sd.trialHistory
                .slice(-dCfg.maxTrialHistory)
                .filter(t => t && typeof t === 'object')
                .map(t => {
                  const clean = {};
                  for (const [tk, tv] of Object.entries(t)) {
                    if (typeof tv === 'number') clean[tk] = numClamp(tv, 0, 1e12, 0);
                    else if (typeof tv === 'boolean') clean[tk] = tv;
                    else if (typeof tv === 'string') clean[tk] = tv.slice(0, 64);
                  }
                  return clean;
                })
            : [];
          if (typeof eng.getDysonScoreSummary === 'function') eng.getDysonScoreSummary();
        }
      } else if (eng.launched) {
        // E30 backward migration: Phase A launched save auto-unlocks Star System cleanly
        eng.unlockSpaceSystem(eng.spaceTransition);
      }
      if (data.directiveMastery && typeof data.directiveMastery === 'object') {
        for (const d of GAME.directives) {
          eng.directiveMastery[d.id] = numClamp(data.directiveMastery[d.id], 0, 1e6, eng.directiveMastery[d.id]);
        }
      }
      if (typeof data.windowDirective === 'string' && GAME.directives.some(d => d.id === data.windowDirective)) {
        eng.windowDirective = data.windowDirective;
      }
      const sanitizeBp = (bp) => (bp && typeof bp === 'object' && typeof bp.id === 'string') ? {
        ...bp,
        cost: numClamp(bp.cost, 1, 500, 18),
        efficiency: numClamp(bp.efficiency, 0.5, 5.0, 1.1),
        decay: numClamp(bp.decay, 0.05, 1.0, 1.0),
        diagProgress: numClamp(bp.diagProgress, 0, 1.0, 0),
        anomalyDelta: numClamp(bp.anomalyDelta, -0.5, 0.5, 0)
      } : null;
      eng.archivedBlueprints = Array.isArray(data.archivedBlueprints)
        ? data.archivedBlueprints.map(sanitizeBp).filter(Boolean).slice(0, GAME.memory.maxCoreBlueprints || 12)
        : [];
      eng.volatileBuffer = Array.isArray(data.volatileBuffer) ? data.volatileBuffer.map(sanitizeBp).filter(Boolean) : [];
      if (Array.isArray(data.activeTrials)) {
        eng.activeTrials = data.activeTrials.map(sanitizeBp).filter(Boolean).slice(0, GAME.memory.maxActiveTrials);
      }
      // Rebase bpSeq above saved bpSeq and all loaded BP-<n> IDs so reloaded blueprints never collide
      let maxBpNum = Math.round(numClamp(data.bpSeq, 2, 1e7, eng.bpSeq || 2));
      for (const list of [eng.archivedBlueprints, eng.volatileBuffer, eng.activeTrials]) {
        for (const bp of list) {
          const m = /^BP-(\d+)$/.exec(bp.id);
          if (m) {
            const n = parseInt(m[1], 10);
            if (Number.isFinite(n) && n + 1 > maxBpNum) maxBpNum = n + 1;
          }
        }
      }
      eng.bpSeq = maxBpNum;

      if (data.metaInsights && typeof data.metaInsights === 'object') {
        eng.metaInsights = {
          planetsConquered: Math.round(numClamp(data.metaInsights.planetsConquered, 0, 1e6, 0)),
          resets: Math.round(numClamp(data.metaInsights.resets, 0, 1e6, 0)),
          permanentCapacity: numClamp(data.metaInsights.permanentCapacity, 0, 1e5, 0),
          fidelityFloor: numClamp(data.metaInsights.fidelityFloor, 0, 0.35, 0),
          worldsSeeded: Array.isArray(data.metaInsights.worldsSeeded) ? data.metaInsights.worldsSeeded.slice(-50) : []
        };
      }
      eng.appliedCards = Array.isArray(data.appliedCards)
        ? data.appliedCards
            .filter(c => c && typeof c.id === 'string')
            .map(c => ({
              id: c.id,
              title: String(c.title || c.id),
              pool: String(c.pool || 'core'),
              tag: String(c.tag || 'Core'),
              rarity: String(c.rarity || 'Core')
            }))
        : [];
      eng.ownedUniqueIds = new Set(
        Array.isArray(data.ownedUniqueIds) ? data.ownedUniqueIds.filter(id => typeof id === 'string') : []
      );

      // Restore node depletion & ownership (C3) without overwriting remainingPlanetMass (preserves initial crust scale + offline depletion)
      const maxFactionId = Math.max(0, eng.rivals.length);
      if (Array.isArray(data.nodeState) && data.nodeState.length > 0) {
        const nCount = Math.min(data.nodeState.length, eng.nodes.length);
        for (let n = 0; n < nCount; n++) {
          const st = data.nodeState[n];
          if (Array.isArray(st)) {
            const nd = eng.nodes[n];
            nd.amount = numClamp(st[0], 0, nd.maxAmount || 1e6, nd.amount);
            nd.owner = (typeof st[1] === 'number' && Number.isFinite(st[1]))
              ? Math.round(numClamp(st[1], -1, maxFactionId, -1))
              : -1;
            nd.contestedWindows = Math.round(numClamp(st[2], 0, 10, 0));
          }
        }
      }
      if (Array.isArray(data.extraNodes) && data.extraNodes.length > 0) {
        for (let k = 0; k < data.extraNodes.length && eng.nodes.length < 1400; k++) {
          const ex = data.extraNodes[k];
          if (!ex || typeof ex !== 'object' || !Number.isFinite(ex.x) || !Number.isFinite(ex.y)) continue;
          const newId = eng.nodes.length;
          const maxAmt = numClamp(ex.maxAmount, 10, 1e6, 1200);
          eng.nodes.push({
            id: newId,
            x: numClamp(ex.x, -0.95, 0.95, 0),
            y: numClamp(ex.y, -0.84, 0.84, 0),
            tier: Math.round(numClamp(ex.tier, 0, 4, 2)),
            amount: numClamp(ex.amount, 0, maxAmt, maxAmt),
            maxAmount: maxAmt,
            size: numClamp(ex.size, 0.6, 2.5, 1.15),
            maxSlots: Math.round(numClamp(ex.maxSlots, 3, 20, 6)),
            chokepoint: true,
            owner: (typeof ex.owner === 'number' && Number.isFinite(ex.owner))
              ? Math.round(numClamp(ex.owner, -1, maxFactionId, -1))
              : -1,
            contested: false,
            contestedWindows: Math.round(numClamp(ex.contestedWindows, 0, 10, 0)),
            quakeSpawned: true
          });
          eng._addNodeToGrid(newId);
        }
      }

      // Restore Bivouacs & Caches
      if (Array.isArray(data.bivouacs) && data.bivouacs.length > 0) {
        const validBiv = data.bivouacs
          .filter(b => b && Number.isFinite(b.x) && Number.isFinite(b.y))
          .map((b, idx) => ({
            x: numClamp(b.x, -0.95, 0.95, 0),
            y: numClamp(b.y, -0.84, 0.84, 0),
            hp: numClamp(b.hp, 0, 100, idx === 0 ? eng.coreHp : 100),
            kind: b.kind || (idx === 0 ? 'core' : 'relay')
          }));
        if (validBiv.length > 0) {
          validBiv[0].hp = eng.coreHp;
          eng.bivouacs = validBiv;
        }
      }
      if (Array.isArray(data.caches)) {
        const qCap = GAME.swarm.quarantineQueueCap;
        eng.caches = data.caches
          .filter(c => c && Number.isFinite(c.x) && Number.isFinite(c.y))
          .map(c => ({
            x: numClamp(c.x, -0.95, 0.95, 0),
            y: numClamp(c.y, -0.84, 0.84, 0),
            stored: numClamp(c.stored, 0, 1e6, 0),
            cap: numClamp(c.cap, 20, 1e5, 120),
            faction: Math.round(numClamp(c.faction, 0, maxFactionId, 0)),
            isQuarantine: Boolean(c.isQuarantine),
            qQueue: Math.round(numClamp(c.qQueue, 0, qCap, 0)),
            qProgress: numClamp(c.qProgress, 0, 1, 0)
          }));
      }
      if (typeof eng._rebuildArteryGraph === 'function') eng._rebuildArteryGraph();

      // Restore Fog-of-War RLE (C3) before re-lighting live structures/probes
      if (Array.isArray(data.fogRle) && data.fogRle.length >= 2) {
        eng.fog.fill(0);
        eng.liveVision.fill(0);
        let val = data.fogRle[0] ? 1 : 0;
        let ptr = 0;
        const fLen = eng.fog.length;
        for (let r = 1; r < data.fogRle.length && ptr < fLen; r++) {
          const run = Math.max(0, Math.min(fLen - ptr, Math.round(Number(data.fogRle[r]) || 0)));
          if (val === 1 && run > 0) eng.fog.fill(1, ptr, ptr + run);
          ptr += run;
          val = val ? 0 : 1;
        }
      }
      if (eng.bivouacs[0]) eng.revealFog(eng.bivouacs[0].x, eng.bivouacs[0].y, 0.052);
      for (let b = 1; b < eng.bivouacs.length; b++) eng.revealFog(eng.bivouacs[b].x, eng.bivouacs[b].y, 0.044);
      for (const c of eng.caches) eng.revealFog(c.x, c.y, 0.028);

      const sanitizeChronicle = (arr) => {
        if (!Array.isArray(arr)) return [];
        const out = [];
        for (const item of arr) {
          if (out.length >= 12) break;
          if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
          out.push({
            w: Math.round(numClamp(item.w, 1, 9999, eng.windowNum)),
            t: Math.round(numClamp(item.t, 0, 1e9, 0)),
            delta: typeof item.delta === 'string' ? item.delta.slice(0, 64) : '',
            reason: typeof item.reason === 'string' ? item.reason.slice(0, 160) : ''
          });
        }
        return out;
      };

      const sanitizeLastSeen = (ls, fallbackPers) => {
        if (!ls || typeof ls !== 'object' || Array.isArray(ls)) return null;
        return {
          hpPct: Math.round(numClamp(ls.hpPct, 0, 100, 100)),
          probes: Math.round(numClamp(ls.probes, 0, 1200000, 1)),
          relays: Math.round(numClamp(ls.relays, 0, 16, 0)),
          caches: Math.round(numClamp(ls.caches, 0, 32, 0)),
          windowNum: Math.round(numClamp(ls.windowNum, 1, 9999, eng.windowNum)),
          t: Math.round(numClamp(ls.t, 0, 1e9, 0)),
          personality: (typeof ls.personality === 'string' && GAME.personalities[ls.personality]) ? ls.personality : fallbackPers,
          drives: (ls.drives && typeof ls.drives === 'object' && !Array.isArray(ls.drives))
            ? {
                hunger: Math.round(numClamp(ls.drives.hunger, 0, 100, 50)),
                caution: Math.round(numClamp(ls.drives.caution, 0, 100, 40)),
                plasticity: Math.round(numClamp(ls.drives.plasticity, 0, 100, 45))
              }
            : null,
          exhaustion: numClamp(ls.exhaustion, 0, 1, 0),
          lastExhaustPulse: typeof ls.lastExhaustPulse === 'string' ? ls.lastExhaustPulse.slice(0, 32) : null,
          chronicle: sanitizeChronicle(ls.chronicle)
        };
      };

      // Restore Rivals & Reconcile Rival Physical Probes (C3)
      if (Array.isArray(data.rivals) && data.rivals.length > 0) {
        const byId = new Map();
        for (const rs of data.rivals) if (rs && typeof rs.id === 'number') byId.set(rs.id, rs);
        // Clear default constructor rival probes before repopulating exact saved state
        for (let p = 0; p < eng._highWaterSlot; p++) {
          if (eng.alive[p] && eng.faction[p] > 0) eng.killProbe(p);
        }
        eng.wrecks = [];
        for (const rv of eng.rivals) {
          const rs = byId.get(rv.id);
          if (!rs) continue;
          rv.x = numClamp(rs.x, -0.95, 0.95, rv.x);
          rv.y = numClamp(rs.y, -0.84, 0.84, rv.y);
          rv.maxHp = numClamp(rs.maxHp, 50, 2000, rv.maxHp || 280);
          rv.hp = numClamp(rs.hp, 0, rv.maxHp, rv.hp);
          rv.probes = Math.round(numClamp(rs.probes, 0, 1200000, rv.probes));
          rv.logicalMultiplier = numClamp(rs.logicalMultiplier, 1.0, 8000, 1.0);
          rv.mass = numClamp(rs.mass, 0, 1e9, rv.mass || 0);
          rv.power = numClamp(rs.power, 0.2, 8.0, rv.power || 1.0);
          if (rs.mods && typeof rs.mods === 'object' && !Array.isArray(rs.mods) && rv.mods) {
            for (const mk of Object.keys(rv.mods)) {
              if (typeof rv.mods[mk] === 'boolean' && typeof rs.mods[mk] === 'boolean') {
                rv.mods[mk] = rs.mods[mk];
              } else if (typeof rv.mods[mk] === 'number' && typeof rs.mods[mk] === 'number' && Number.isFinite(rs.mods[mk])) {
                const b = modBounds[mk];
                rv.mods[mk] = b ? numClamp(rs.mods[mk], b[0], b[1], rv.mods[mk]) : numClamp(rs.mods[mk], -10, 50, rv.mods[mk]);
              }
            }
          }
          if (typeof rs.personality === 'string' && GAME.personalities[rs.personality]) rv.personality = rs.personality;
          if (rs.drives && typeof rs.drives === 'object' && !Array.isArray(rs.drives) && rv.drives) {
            rv.drives.hunger = Math.round(numClamp(rs.drives.hunger, 0, 100, rv.drives.hunger));
            rv.drives.caution = Math.round(numClamp(rs.drives.caution, 0, 100, rv.drives.caution));
            rv.drives.plasticity = Math.round(numClamp(rs.drives.plasticity, 0, 100, rv.drives.plasticity));
            rv.drives.voracity = rv.drives.hunger;
            rv.drives.paranoia = rv.drives.caution;
          }
          if (typeof rs.directive === 'string' && GAME.directives.some(d => d.id === rs.directive)) rv.directive = rs.directive;
          rv.relays = Array.isArray(rs.relays)
            ? rs.relays.filter(rl => rl && Number.isFinite(rl.x) && Number.isFinite(rl.y)).slice(0, 8).map(rl => ({ x: numClamp(rl.x, -0.95, 0.95, rv.x), y: numClamp(rl.y, -0.84, 0.84, rv.y) }))
            : [];
          rv.caches = Array.isArray(rs.caches)
            ? rs.caches.filter(rc => rc && Number.isFinite(rc.x) && Number.isFinite(rc.y)).slice(0, 12).map(rc => ({ x: numClamp(rc.x, -0.95, 0.95, rv.x), y: numClamp(rc.y, -0.84, 0.84, rv.y), stored: numClamp(rc.stored, 0, 1e5, 0), cap: numClamp(rc.cap, 20, 1e5, 120), faction: rv.id }))
            : [];
          rv.alive = Boolean(rs.alive);
          rv.assimilatedBy = (typeof rs.assimilatedBy === 'number' && Number.isFinite(rs.assimilatedBy))
            ? Math.round(numClamp(rs.assimilatedBy, -1, maxFactionId, -1))
            : -1;
          rv.dismantled = Boolean(rs.dismantled);
          if (rs.res && typeof rs.res === 'object' && !Array.isArray(rs.res)) {
            if (!rv.res) rv.res = { common: 0, uncommon: 0, rare: 0, exotic: 0, nevenite: 0 };
            for (const rDef of GAME.resources) {
              rv.res[rDef.id] = numClamp(rs.res[rDef.id], 0, 1e12, rv.res[rDef.id] || 0);
            }
          }
          rv.exhaustion = numClamp(rs.exhaustion, 0, 1, 0);
          rv.windowExhaustion = numClamp(rs.windowExhaustion, 0, 1, 0);
          rv.aggressionStreak = Math.round(numClamp(rs.aggressionStreak, 0, 999, 0));
          rv.transmutedThisWindow = Math.round(numClamp(rs.transmutedThisWindow, 0, 6, 0));
          rv.coreHpLossThisWindow = numClamp(rs.coreHpLossThisWindow, 0, rv.maxHp || 2000, 0);
          rv.peakProbesThisWindow = Math.round(numClamp(rs.peakProbesThisWindow, 1, eng.maxProbes, 1));
          rv.supplyFactor = numClamp(rs.supplyFactor, 0, 1, 1);
          rv.level = Math.round(numClamp(rs.level, 1, 99, 1));
          rv.lastExhaustPulse = typeof rs.lastExhaustPulse === 'string' ? rs.lastExhaustPulse.slice(0, 32) : null;
          rv.lastSeen = sanitizeLastSeen(rs.lastSeen, rv.personality);
          const validDisps = new Set(['hostile', 'vassal', 'merged', 'saboteur', 'holdout']);
          rv.disposition = (typeof rs.disposition === 'string' && validDisps.has(rs.disposition)) ? rs.disposition : 'hostile';
          if (Array.isArray(rs.chronicle)) rv.chronicle = sanitizeChronicle(rs.chronicle);
          if (rv.alive && rv.probes > 0) {
            const wantPhys = Math.min(24, Math.max(1, rv.probes));
            const anchors = [{ x: rv.x, y: rv.y }, ...rv.relays];
            for (let k = 0; k < wantPhys; k++) {
              const anc = anchors[k % anchors.length];
              const ang = k * 2.39996;
              const catPick = k % 4 === 0 ? CAT_SOLDIER : (k % 5 === 1 ? CAT_EXPLORER : (k % 5 === 2 ? CAT_LOGISTIC : CAT_COLLECTOR));
              eng.spawnProbe(anc.x + Math.cos(ang) * 0.012, anc.y + Math.sin(ang) * 0.009, catPick, 1, rv.id, OUT_NORMAL);
            }
            const actualPhys = rv.id < 32 ? eng._factionCounts[rv.id] : wantPhys;
            if (actualPhys > 0) rv.logicalMultiplier = Math.min(8000, Math.max(1.0, rv.probes / actualPhys));
          }
        }
      }

      // Respawn player probes from saved category/tier histogram (C3)
      if (Array.isArray(data.probeHist) && data.probeHist.length === 30) {
        for (let p = 0; p < eng._highWaterSlot; p++) {
          if (eng.alive[p] && eng.faction[p] === 0) eng.killProbe(p);
        }
        eng.blackBoxes = [];
        if (eng.cairns && eng.cairns[0]) { eng.cairns[0].mass = 0; eng.cairns[0].husks = 0; }
        let totalWant = 0;
        for (let k = 0; k < 30; k++) totalWant += Math.round(numClamp(data.probeHist[k], 0, 1e6, 0));
        const capSpawn = Math.min(650, totalWant);
        const scale = totalWant > capSpawn && totalWant > 0 ? capSpawn / totalWant : 1.0;
        const anchors = eng.bivouacs.length > 0 ? eng.bivouacs : [{ x: 0, y: 0 }];
        let spawned = 0;
        for (let c = 0; c < 6; c++) {
          for (let t = 0; t < 5; t++) {
            const rawN = Math.round(numClamp(data.probeHist[c * 5 + t], 0, 1e6, 0));
            const n = Math.min(capSpawn - spawned, Math.round(rawN * scale));
            for (let k = 0; k < n; k++) {
              const anc = anchors[spawned % anchors.length];
              const ang = spawned * 2.39996;
              const rad = 0.005 + (spawned % 9) * 0.0014;
              eng.spawnProbe(anc.x + Math.cos(ang) * rad, anc.y + Math.sin(ang) * rad * 0.72, c, t + 1, 0, OUT_NORMAL);
              spawned++;
            }
          }
        }
        if (eng.playerProbeCount === 0 && eng.coreHp > 0 && eng.bivouacs[0]) {
          eng.spawnProbe(eng.bivouacs[0].x + 0.004, eng.bivouacs[0].y + 0.002, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
        }
      }
      // Reconcile M2.5 swarm64k pool cleanly with live legacy probes (eliminates constructor ghost probes)
      if (eng.m25 && eng.m25.enabled && eng.m25.swarm64k) {
        const pool = eng.m25.swarm64k;
        pool.activeCount = 0;
        pool.highWater = 0;
        pool.factionCounts.fill(0);
        pool.alive.fill(0);
        pool.dirtyCellCount = 0;
        pool.dirtyFacMask = 0;
        pool.contestedCount = 0;
        pool.pendingCasualties = 0;
        pool.killDebt.fill(0);
        pool.killDebtTotal = 0;
        const hw = Math.min(eng.maxProbes, eng._highWaterSlot);
        for (let p = 0; p < hw; p++) {
          if (eng.alive[p]) {
            spawnSwarm64kProbe(
              pool, eng.px[p], eng.py[p],
              eng.faction[p] & 15, eng.cat[p] & 7, Math.max(0, (eng.tier[p] | 0) - 1), 0
            );
          }
        }
      }
      if (eng.m2 && eng.m2.swarm) {
        const ds = eng.m2.swarm;
        let sCd = 0, sHeat = 0, sShut = 0, sInf = 0;
        const hw = Math.min(eng.maxProbes, eng._highWaterSlot);
        for (let p = 0; p < hw; p++) {
          if (!eng.alive[p]) continue;
          if (ds.targetSinkCd[p] > 0) sCd++;
          if (ds.targetBaseHeat[p] > 0) sHeat++;
          if (ds.targetShutdownT[p] > 0) sShut++;
          if (ds.infectTimer[p] > 0) sInf++;
        }
        ds.sinkCdCount = sCd;
        ds.baseHeatCount = sHeat;
        ds.shutdownCount = sShut;
        ds.infectCount = sInf;
      }

      // Restore logicalMultiplier AFTER respawning probes so overflow never distorts it
      eng.logicalMultiplier = numClamp(data.logicalMultiplier, 1.0, 25000, 1.0);
      eng.energyCap = numClamp(data.energyCap, 40, 400, eng.energyCap);
      eng.energy = numClamp(data.energy, 0, eng.energyCap, eng.energy);
      eng.lowOrbitUnlocked = Boolean(data.lowOrbitUnlocked || eng.scaleTier >= 2);
      eng.nearOrbitUnlocked = Boolean(data.nearOrbitUnlocked || eng.scaleTier >= 3);

      // C3 / MAJOR #5: Preserve terminal states AND in-progress Introspection drafts without double-applying Mastery XP or decay
      if (data.phase === 'victory' || data.phase === 'core_reset') {
        eng.phase = data.phase;
      } else if (data.phase === 'introspection') {
        eng.phase = 'introspection';
        const pend = data.introspectionPending && typeof data.introspectionPending === 'object' ? data.introspectionPending : null;
        const spaceUnlocked = Boolean(eng.space?.unlocked);
        const buildReloadPool = (basePool, spacePool) => {
          if (!spaceUnlocked) return basePool;
          const filteredBase = basePool.filter(c => c.era !== 'early' || c.spaceCard);
          return Array.isArray(spacePool) ? filteredBase.concat(spacePool) : filteredBase;
        };
        const accSrc = buildReloadPool(GAME.accumulationPool, GAME.spaceCards?.accumulation);
        const hivSrc = buildReloadPool(GAME.hivemindPool, GAME.spaceCards?.hivemind);
        const bpSrc = buildReloadPool(GAME.blueprintPool, GAME.spaceCards?.blueprint);
        const mapById = (arr) => new Map(arr.map(c => [c.id, c]));
        const accMap = mapById(accSrc);
        const hivMap = mapById(hivSrc);
        const bpMap = mapById(bpSrc);
        const fillPool = (savedIds, srcArr, mapObj) => {
          const out = [];
          const seen = new Set();
          if (Array.isArray(savedIds)) {
            for (const id of savedIds) {
              const card = typeof id === 'string' ? mapObj.get(id) : null;
              if (card && !seen.has(card.id) && out.length < 5) { out.push(card); seen.add(card.id); }
            }
          }
          if (out.length < 5) {
            const avail = srcArr.filter(c => !seen.has(c.id) && (!c.unique || !eng.ownedUniqueIds.has(c.id)));
            for (const c of eng._sampleUnique(avail.length >= 5 - out.length ? avail : srcArr.filter(x => !seen.has(x.id)), 5 - out.length)) {
              out.push(c); seen.add(c.id);
            }
          }
          return out;
        };
        const accOffers = fillPool(pend?.accIds, accSrc, accMap);
        const hivOffers = fillPool(pend?.hivIds, hivSrc, hivMap);
        const bpOffers = [];
        const bpSeen = new Set();
        const freeCap = Math.max(0, eng.getEffectiveCapacity() - eng.getArchiveUsed());
        if (Array.isArray(pend?.bpItems)) {
          for (const it of pend.bpItems) {
            if (!it || typeof it !== 'object' || bpOffers.length >= 5) continue;
            if (it.kind === 'blueprint_gamble' && typeof it.bpId === 'string') {
              const topBp = eng.volatileBuffer.find(b => b.id === it.bpId);
              if (topBp && !bpSeen.has(`codify_${topBp.id}`)) {
                const p = eng.computeOverCapGambleChance(topBp.cost, freeCap, topBp.tier || 3, topBp.cat || 0);
                const fidelityPct = Math.round(p * 100);
                bpOffers.push({
                  id: `codify_${topBp.id}`,
                  pool: 'blueprint',
                  era: eng.currentDraftEra,
                  rarity: 'Volatile',
                  bpKind: 'core',
                  bpType: 'Volatile',
                  kind: 'blueprint_gamble',
                  title: `Codify ${topBp.name}`,
                  desc: `${topBp.cost} Memory · Archive ${topBp.id} (${topBp.efficiency}× output).`,
                  tradeoff: fidelityPct < 100 ? `${fidelityPct}% fidelity — exceeds free Memory (${freeCap}/${topBp.cost}).` : '',
                  bpId: topBp.id,
                  cost: topBp.cost,
                  fidelityPct
                });
                bpSeen.add(`codify_${topBp.id}`);
              }
            } else if (typeof it.id === 'string') {
              const card = bpMap.get(it.id);
              if (card && !bpSeen.has(card.id)) { bpOffers.push(card); bpSeen.add(card.id); }
            }
          }
        }
        if (bpOffers.length < 5) {
          const availBp = bpSrc.filter(c => !bpSeen.has(c.id) && (!c.unique || !eng.ownedUniqueIds.has(c.id)));
          for (const c of eng._sampleUnique(availBp.length >= 5 - bpOffers.length ? availBp : bpSrc.filter(x => !bpSeen.has(x.id)), 5 - bpOffers.length)) {
            bpOffers.push(c); bpSeen.add(c.id);
          }
        }
        const clampPicks = (arr, maxLen) => Array.isArray(arr)
          ? [...new Set(arr.map(x => Math.round(Number(x))).filter(x => Number.isInteger(x) && x >= 0 && x < maxLen))].slice(0, 2)
          : [];
        const clampReroll = (v, maxLen, minIdx = 0) => (typeof v === 'number' && Number.isInteger(v) && v >= -1 && v < maxLen)
          ? v
          : (maxLen > minIdx ? minIdx : (maxLen > 0 ? 0 : -1));
        const bpVolCnt = bpOffers.filter(c => c.kind === 'blueprint_gamble').length;
        eng.introspectionPools = { accumulation: accOffers, hivemind: hivOffers, blueprint: bpOffers };
        eng.introspectionPicks = {
          accumulation: clampPicks(pend?.picks?.accumulation, accOffers.length),
          hivemind: clampPicks(pend?.picks?.hivemind, hivOffers.length),
          blueprint: clampPicks(pend?.picks?.blueprint, bpOffers.length)
        };
        eng.introspectionRerolls = {
          accumulation: clampReroll(pend?.rerolls?.accumulation, accOffers.length, 0),
          hivemind: clampReroll(pend?.rerolls?.hivemind, hivOffers.length, 0),
          blueprint: clampReroll(pend?.rerolls?.blueprint, bpOffers.length, bpVolCnt)
        };
        eng.introspectionOffers = [bpOffers[0], hivOffers[0], accOffers[0]];
      } else if (data.phase === 'accumulation' && eng.directiveLocked) {
        eng.phase = 'accumulation';
        eng.phaseTime = numClamp(data.phaseTime, 0, Math.max(0, eng.getWindowDuration() - 1), 0);
      } else {
        eng.phase = 'contemplation';
        eng.phaseTime = 0;
      }
      if (eng.phase !== 'accumulation') eng.phaseTime = 0;
      if (data.rngState && typeof data.rngState === 'object' && !Array.isArray(data.rngState)) {
        const rs = data.rngState;
        const restoreStream = (stream, val) => {
          if (stream && typeof stream.setState === 'function' && typeof val === 'number' && Number.isFinite(val)) {
            stream.setState((Math.trunc(val) >>> 0) || 1);
          }
        };
        if (typeof rs.main === 'number' && Number.isFinite(rs.main)) restoreStream(eng.rand, rs.main);
        for (const key of ['world', 'improv', 'combat', 'swarm', 'weather', 'draft', 'space', 'myco', 'spore', 'plasmid']) {
          restoreStream(eng.rng[key], rs[key]);
        }
      }
      restoreM25(eng, data.m25);
      // R45: each cell gets the doctrine of the latest restored wave front that reached it
      if (eng.m25?.presence) resolveDoctrineCells(eng.m25.presence, 0, eng.m25.tick | 0);
      restoreSwarmExtra(eng, data.m25);
      if (eng.m4 && eng.m4.enabled) restoreM4(eng, data);
      return eng;
    } catch (_) {
      return null;
    }
  }

// R44/R62/R58: the reconcile above rebuilds the swarm pool from legacy probes only; re-add each faction's
// saved swarm probes above the legacy pool, placed on that faction's legacy probes (round-robin) or its Core.
function restoreSwarmExtra(eng, rawM25) {
  const m = eng.m25;
  const pool = m && m.enabled ? m.swarm64k : null;
  const st = rawM25 && typeof rawM25 === 'object' ? rawM25.swarm64kStats : null;
  if (!pool || !st || !Array.isArray(st.extra) || st.extra.length !== 16) return;
  const hw = Math.min(eng.maxProbes, eng._highWaterSlot);
  for (let f = 0; f < 16; f++) {
    const v = Number(st.extra[f]);
    let want = Number.isFinite(v) ? Math.min(pool.maxProbes, Math.max(0, Math.round(v))) : 0;
    if (want <= 0) continue;
    const home = f === 0 ? eng.bivouacs[0] : (eng.rivals[f - 1] || null);
    let p = 0;
    let found = false;
    let scanned = false;
    while (want > 0 && pool.activeCount < pool.maxProbes) {
      // next live legacy probe of faction f (wraps; falls back to the Core when there is none)
      let x = home ? home.x : 0, y = home ? home.y : 0, cat = 0, tier = 0;
      for (let k = 0; k < hw && (found || !scanned); k++, p = (p + 1) % Math.max(1, hw)) {
        if (eng.alive[p] && eng.faction[p] === f) {
          x = eng.px[p]; y = eng.py[p]; cat = eng.cat[p] & 7; tier = Math.max(0, (eng.tier[p] | 0) - 1);
          found = true;
          p = (p + 1) % Math.max(1, hw);
          break;
        }
      }
      scanned = true;
      if (!found && !home) break;
      if (spawnSwarm64kProbe(pool, x, y, f, cat, tier, 0) === pool.nullSentinel) break;
      want--;
    }
  }
}

export function loadFromStorageEngine(EngineClass, storage, {
    saveKey = GAME.saveKey,
    now = Date.now,
    createFresh = null
  } = {}) {
    let raw = null;
    try { raw = storage ? storage.getItem(saveKey) : null; } catch (_) { raw = null; }
    if (!raw) {
      return { engine: createFresh ? createFresh() : null, status: 'empty', backupKey: null, raw: null };
    }
    const pickFreeBackupKey = (baseKey) => {
      let candidate = baseKey;
      try {
        let suffix = 1;
        while (suffix < 1000) {
          const existing = storage.getItem(candidate);
          if (existing === null || existing === undefined) break;
          candidate = `${baseKey}-${suffix++}`;
        }
      } catch (_) {
        return baseKey;
      }
      return candidate;
    };
    const archiveAndReset = (prefix, okStatus, failStatus) => {
      const baseKey = `${saveKey}.${prefix}-${now()}`;
      const backupKey = pickFreeBackupKey(baseKey);
      let backedUp = false;
      try {
        storage.setItem(backupKey, raw);
        backedUp = true;
      } catch (_) {
        backedUp = false;
      }
      const fresh = createFresh ? createFresh() : null;
      if (!backedUp) {
        return { engine: fresh, status: failStatus, backupKey: null, raw };
      }
      try { storage.removeItem(saveKey); } catch (_) {}
      if (fresh) {
        try { storage.setItem(saveKey, fresh.serialize()); } catch (_) {}
      }
      return { engine: fresh, status: okStatus, backupKey, raw };
    };

    let parsed = null;
    try { parsed = JSON.parse(raw); } catch (_) { parsed = null; }
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.v === 1) {
      return archiveAndReset('v1-backup', 'v1_backed_up', 'v1_backup_failed');
    }
    const loaded = EngineClass.safeLoad(raw);
    if (loaded) {
      return { engine: loaded, status: 'loaded', backupKey: null, raw };
    }
    return archiveAndReset('corrupt', 'corrupt_backed_up', 'corrupt_backup_failed');
  }
