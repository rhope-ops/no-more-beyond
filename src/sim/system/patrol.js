// Phase B Wave B3 — Mass-Driver Ore Streams, Corsair Piracy, Automated Patrol Routes & Space Overrides (R41, A26)
// Zero circular imports: depends ONLY on catalog.js.

import { GAME } from '../../catalog.js';
import { computeHohmannWindow, computeHyperbolicPos } from './orbits.js';
import { allocateTransitSlot, writeTransitSlot, clearTransitSlot } from './state.js';
import { spaceExtrasEnabled } from '../m4.js';

const VALID_PATROL_RULES = new Set(['engage', 'escort', 'retreat']);
const _wpScratch = { x: 0, y: 0, valid: false };
const _visScratch = { x: 0, y: 0, vx: 0, vy: 0 };

function resolveWaypointPos(sp, wp, out) {
  out.valid = false;
  if (!sp || !wp) return out;
  if (wp.kind === 'relay') {
    const nodes = sp.relays?.nodes;
    if (nodes) {
      for (let i = 0; i < nodes.length; i++) {
        if (nodes[i].id === wp.id && nodes[i].alive) {
          out.x = nodes[i].x;
          out.y = nodes[i].y;
          out.valid = true;
          return out;
        }
      }
    }
    return out;
  }
  // Default: 'body'
  const bodies = sp.bodies;
  if (bodies) {
    for (let i = 0; i < bodies.length; i++) {
      if (bodies[i].id === wp.id) {
        out.x = i < sp.bodyX.length ? sp.bodyX[i] : 0;
        out.y = i < sp.bodyY.length ? sp.bodyY[i] : 0;
        out.valid = true;
        return out;
      }
    }
  }
  return out;
}

function findBodyIndex(bodies, bodyId) {
  if (!bodies) return -1;
  for (let i = 0; i < bodies.length; i++) {
    if (bodies[i].id === bodyId) return i;
  }
  return -1;
}

export const spacePatrolMethods = {
  _initSpacePatrols(snapshot = null) {
    const sp = this.space;
    if (!sp || !sp.patrols) return;
    // Metabolic route bonus: prebuilt Mass Driver on Home World (id: 0)
    const bonuses = snapshot?.routeBonus?.bonuses || this.spaceTransition?.routeBonus?.bonuses;
    if (Array.isArray(bonuses) && bonuses.includes('prebuilt_mass_driver')) {
      this.installMassDriver(0, 0);
    }
  },

  installMassDriver(bodyId, faction = 0) {
    const sp = this.space;
    if (!sp || !sp.patrols) return { ok: false, reason: 'space_locked' };
    const pat = sp.patrols;
    const cfg = GAME.space.massDriver;
    const body = this.getSpaceBody(bodyId);
    if (!body) return { ok: false, reason: 'invalid_body' };
    if (body.owner !== faction) return { ok: false, reason: 'not_owned' };
    for (let i = 0; i < pat.massDrivers.length; i++) {
      if (pat.massDrivers[i].bodyId === bodyId) {
        pat.massDrivers[i].active = true;
        body.hasMassDriver = true;
        return { ok: true, driver: pat.massDrivers[i], existing: true };
      }
    }
    if (pat.massDrivers.length >= cfg.maxDrivers) {
      return { ok: false, reason: 'max_drivers' };
    }
    body.hasMassDriver = true;
    const driver = {
      id: pat.driverSeq++,
      bodyId,
      faction,
      cooldown: cfg.fireIntervalSec * 0.25,
      active: true,
      totalShipped: 0,
      totalRaided: 0
    };
    pat.massDrivers.push(driver);
    this.logEvent(`MASS DRIVER ONLINE (${body.name.toUpperCase()})`);
    return { ok: true, driver };
  },

  spawnCorsairWing(sourceBodyId, x, y, faction = 1) {
    const sp = this.space;
    if (!sp || !sp.patrols) return null;
    const pat = sp.patrols;
    const cfg = GAME.space.corsair;
    if (pat.corsairs.length >= cfg.maxWings) return null;
    const wing = {
      id: pat.corsairSeq++,
      sourceBodyId,
      faction,
      x: Number.isFinite(x) ? x : 0.6,
      y: Number.isFinite(y) ? y : 0,
      hp: cfg.baseHp,
      maxHp: cfg.baseHp,
      dps: cfg.baseDps,
      targetType: null,
      targetId: -1
    };
    pat.corsairs.push(wing);
    return wing;
  },

  createPatrolRoute({
    waypoints,
    squadTemplate = 'escort',
    refillThreshold,
    standingRule = 'engage',
    retreatThreshold,
    faction = 0
  }) {
    const sp = this.space;
    if (!sp || !sp.patrols) return { ok: false, reason: 'space_locked' };
    const pat = sp.patrols;
    const cfg = GAME.space.patrol;

    // Enforce <= 8 routes per faction (hard cap R41 / A26)
    let factionCount = 0;
    for (let i = 0; i < pat.routes.length; i++) {
      if (pat.routes[i].faction === faction && pat.routes[i].alive !== false) {
        factionCount++;
      }
    }
    if (factionCount >= cfg.maxRoutesPerFaction) {
      return { ok: false, reason: 'max_routes' };
    }

    if (!Array.isArray(waypoints) || waypoints.length === 0) {
      return { ok: false, reason: 'no_waypoints' };
    }

    // Clamp to <= 6 waypoints per route (R41 / A26)
    const clampedWps = [];
    const maxWps = Math.min(waypoints.length, cfg.maxWaypointsPerRoute);
    for (let i = 0; i < maxWps; i++) {
      const wp = waypoints[i];
      if (!wp || typeof wp !== 'object') continue;
      const kind = wp.kind === 'relay' ? 'relay' : 'body';
      const id = Number.isFinite(wp.id) ? Math.trunc(wp.id) : 0;
      clampedWps.push({ kind, id });
    }
    if (clampedWps.length === 0) {
      return { ok: false, reason: 'invalid_waypoints' };
    }

    const startPos = resolveWaypointPos(sp, clampedWps[0], _wpScratch);
    const sx = startPos.valid ? startPos.x : (sp.bodyX[0] || 0);
    const sy = startPos.valid ? startPos.y : (sp.bodyY[0] || 0);

    const safeRule = VALID_PATROL_RULES.has(standingRule) ? standingRule : 'engage';
    const safeRefill = Number.isFinite(refillThreshold)
      ? Math.max(0.10, Math.min(0.95, refillThreshold))
      : cfg.defaultRefillThreshold;
    const safeRetreat = Number.isFinite(retreatThreshold)
      ? Math.max(0.05, Math.min(0.80, retreatThreshold))
      : cfg.defaultRetreatThreshold;

    const hasCombatChassis = faction === 0 && (
      sp.phaseB?.routeBonusApplied === 'hegemony'
      || (Array.isArray(this.spaceTransition?.routeBonus?.bonuses) && this.spaceTransition.routeBonus.bonuses.includes('combat_chassis'))
    );
    const baseStr = hasCombatChassis ? Math.round(cfg.baseSquadMaxStrength * 1.25) : cfg.baseSquadMaxStrength;

    const route = {
      id: pat.routeSeq++,
      faction,
      squadTemplate: typeof squadTemplate === 'string' ? squadTemplate.slice(0, 32) : 'escort',
      waypoints: clampedWps,
      wpIdx: clampedWps.length > 1 ? 1 : 0,
      x: sx,
      y: sy,
      strength: baseStr,
      maxStrength: baseStr,
      refillThreshold: safeRefill,
      retreatThreshold: safeRetreat,
      standingRule: safeRule,
      status: 'patrolling',
      kills: 0,
      intercepts: 0,
      alive: true
    };
    pat.routes.push(route);
    return { ok: true, route };
  },

  issueManualMilitarySpaceCommand(routeId, action, payload = null) {
    const sp = this.space;
    if (!sp || !sp.patrols) return { ok: false, reason: 'space_locked' };
    const pat = sp.patrols;
    const tick = sp.relays ? sp.relays.tick : Math.round((this.totalTime || 0) * (GAME.space.tickRateHz || 10));
    pat.manualMilitaryCmdTicks.push(tick);
    if (pat.manualMilitaryCmdTicks.length > 256) {
      pat.manualMilitaryCmdTicks.shift();
    }
    for (let i = 0; i < pat.routes.length; i++) {
      const r = pat.routes[i];
      if (r.id === routeId) {
        if (action === 'set_rule' && payload && VALID_PATROL_RULES.has(payload.standingRule)) {
          r.standingRule = payload.standingRule;
        } else if (action === 'force_refill') {
          r.status = 'refilling';
        }
        break;
      }
    }
    return { ok: true, totalManualCmds: pat.manualMilitaryCmdTicks.length };
  },

  getManualMilitaryCmdsPerMin(windowSec = 600) {
    const sp = this.space;
    if (!sp || !sp.patrols) return { avgPerMin: 0, medianPerMin: 0, total: 0 };
    const ticks = sp.patrols.manualMilitaryCmdTicks;
    const tickRateHz = GAME.space.tickRateHz || 10;
    const nowTick = sp.relays ? sp.relays.tick : Math.round((this.totalTime || 0) * tickRateHz);
    const totalMins = Math.max(1, Math.floor(windowSec / 60));
    const startTick = Math.max(0, nowTick - totalMins * 60 * tickRateHz);
    const buckets = new Array(totalMins).fill(0);
    let inWindow = 0;
    for (let i = 0; i < ticks.length; i++) {
      const t = ticks[i];
      if (t >= startTick && t <= nowTick) {
        const bIdx = Math.min(totalMins - 1, Math.floor((t - startTick) / (60 * tickRateHz)));
        buckets[bIdx]++;
        inWindow++;
      }
    }
    buckets.sort((a, b) => a - b);
    const mid = Math.floor(buckets.length / 2);
    const medianPerMin = buckets.length % 2 === 1
      ? buckets[mid]
      : (buckets[mid - 1] + buckets[mid]) * 0.5;
    return {
      avgPerMin: inWindow / totalMins,
      medianPerMin,
      total: inWindow
    };
  },

  getSpaceOverrideEffects() {
    const pat = this.space?.patrols;
    const act = pat?.activeOverrides || {};
    const ovs = GAME.space.overrides;
    const burnOv = ovs[0];
    const mdOv = ovs[1];
    const starOv = ovs[2];
    const burnActive = (act.burn_off_window || 0) > 0;
    const mdActive = (act.mass_driver_overload || 0) > 0;
    const starActive = (act.corona_star_lift || 0) > 0;
    return {
      burnOffWindowActive: burnActive,
      transitSpeedMult: burnActive ? burnOv.transitSpeedMult : 1.0,
      massBurnFrac: burnActive ? burnOv.massBurnFrac : 0.0,
      integrityMult: burnActive ? burnOv.integrityMult : 1.0,
      detectMult: burnActive ? burnOv.detectMult : 1.0,
      massDriverOverloadActive: mdActive,
      massDriverThroughputMult: mdActive ? mdOv.throughputMult : 1.0,
      corsairAggroMult: (mdActive ? mdOv.aggroMult : 1.0) * (burnActive ? burnOv.detectMult : 1.0),
      scatterLossFrac: mdActive ? mdOv.scatterLossFrac : 0.0,
      coronaStarLiftActive: starActive,
      lagMult: starActive ? starOv.lagMult : 1.0
    };
  },

  activateSpaceOverride(id, free = false) {
    const sp = this.space;
    if (!sp || !sp.unlocked || !sp.patrols) {
      return { ok: false, reason: 'space_locked' };
    }
    const pat = sp.patrols;
    const ov = GAME.space.overrides.find(x => x.id === id);
    if (!ov) return { ok: false, reason: 'unknown_override' };
    if ((pat.overrideCooldowns[id] || 0) > 0) return { ok: false, reason: 'on_cooldown' };
    if ((pat.activeOverrides[id] || 0) > 0) return { ok: false, reason: 'already_active' };

    if (!free) {
      if ((this.resources.exotic || 0) < ov.exoticCost || (this.resources.nevenite || 0) < ov.neveniteCost) {
        return { ok: false, reason: 'insufficient_resources' };
      }
      this.resources.exotic -= ov.exoticCost;
      this.resources.nevenite -= ov.neveniteCost;
    }

    pat.activeOverrides[id] = ov.duration;
    pat.overrideCooldowns[id] = ov.cooldown;

    if (id === 'burn_off_window') {
      // Immediate off-window delta-V launch mass burn deducted from tracked mass so ledger conservation holds (R42)
      const desiredBurn = Math.max(15, (this.resources.common || 0) * ov.massBurnFrac * 0.05);
      let remaining = desiredBurn;
      let actualBurn = 0;
      const availExtracted = Math.max(0, sp.ledger.surfaceExtractedMass || 0);
      if (availExtracted > 0 && remaining > 0) {
        const take = Math.min(availExtracted, remaining);
        sp.ledger.surfaceExtractedMass = availExtracted - take;
        actualBurn += take;
        remaining -= take;
      }
      if (remaining > 0) {
        const homeBody = typeof this.getSpaceBody === 'function' ? this.getSpaceBody(0) : null;
        if (homeBody) {
          const isHomeFocused = (sp.focusedPlanetId | 0) === 0;
          const availHome = isHomeFocused
            ? Math.max(0, Number.isFinite(this.remainingPlanetMass) ? this.remainingPlanetMass : homeBody.remainingMass)
            : Math.max(0, homeBody.remainingMass || 0);
          const take = Math.min(availHome, remaining);
          if (take > 0) {
            const nextMass = Math.max(0, availHome - take);
            homeBody.remainingMass = nextMass;
            if (isHomeFocused) this.remainingPlanetMass = nextMass;
            if (sp.planets && sp.planets[0]) sp.planets[0].remainingMass = nextMass;
            actualBurn += take;
            remaining -= take;
          }
        }
      }
      sp.ledger.overrideMassBurned += actualBurn;
      this.logEvent(`SPACE OVERRIDE: ${ov.name.toUpperCase()} (${ov.transitSpeedMult}× TRANSIT, −15% MASS BURN)`);
    } else if (id === 'mass_driver_overload') {
      this.logEvent(`SPACE OVERRIDE: ${ov.name.toUpperCase()} (${ov.throughputMult}× THROUGHPUT, ${ov.aggroMult}× CORSAIR AGGRO)`);
    } else if (id === 'corona_star_lift') {
      if (this.weather) {
        this.weather.solarStormTimer = Math.max(this.weather.solarStormTimer || 0, ov.stormDurationSec);
      }
      if (sp.relays) {
        sp.relays.graphDirty = true;
        if (typeof this.recomputeRelayGraph === 'function') {
          this.recomputeRelayGraph();
        }
      }
      this._emitAudio('solar_storm', 0, 0, 1.0, 0, 0);
      this.logEvent(`SPACE OVERRIDE: ${ov.name.toUpperCase()} (SOLAR STORM +35% LIGHT LAG)`);
    }

    this._emitAudio('space_override', 0, 0, 0.85, 0, 0);
    return { ok: true, id, duration: ov.duration, cooldown: ov.cooldown };
  },

  _tickSpaceOverrides(dt) {
    const sp = this.space;
    const pat = sp.patrols;
    const ovs = GAME.space.overrides;
    for (let i = 0; i < ovs.length; i++) {
      const ov = ovs[i];
      const id = ov.id;
      const a = pat.activeOverrides[id] || 0;
      if (a > 0) {
        if (id === 'corona_star_lift') {
          const lifted = ov.starLiftMassPerSec * dt;
          sp.ledger.starLiftedMass = (sp.ledger.starLiftedMass || 0) + lifted;
          if (sp.dyson) sp.dyson.starLiftedMass = sp.ledger.starLiftedMass;
          sp.ledger.dysonInvestedMass += lifted;
          this.resources.common += lifted * 0.5;
        }
        const nextA = a > dt ? a - dt : 0;
        pat.activeOverrides[id] = nextA;
        if (nextA === 0 && id === 'corona_star_lift' && sp.relays) {
          sp.relays.graphDirty = true;
        }
      }
      const c = pat.overrideCooldowns[id] || 0;
      if (c > 0) {
        pat.overrideCooldowns[id] = c > dt ? c - dt : 0;
      }
    }
  },

  _tickMassDrivers(dt) {
    const sp = this.space;
    const pat = sp.patrols;
    const cfg = GAME.space.massDriver;
    const overloadActive = (pat.activeOverrides.mass_driver_overload || 0) > 0;
    const shkadovMult = (sp.megastructure && sp.megastructure.type === 'shkadov_foundry' && sp.megastructure.active) ? 1.5 : 1.0;
    const rateMult = (overloadActive ? cfg.overloadThroughputMult : 1.0) * (sp.mods?.spaceMassDriverMult || 1.0) * shkadovMult;
    const drivers = pat.massDrivers;
    const bodies = sp.bodies;

    for (let i = 0; i < drivers.length; i++) {
      const drv = drivers[i];
      if (!drv.active) continue;
      const bIdx = findBodyIndex(bodies, drv.bodyId);
      if (bIdx < 0) continue;
      const body = bodies[bIdx];
      if ((drv.bodyId | 0) === (sp.focusedPlanetId | 0) && Number.isFinite(this.remainingPlanetMass)) {
        body.remainingMass = Math.max(0, this.remainingPlanetMass);
      }
      if (body.owner !== drv.faction || body.remainingMass <= 1) continue;

      const degradeFrac = (sp.o2s?.driverDegradeTimers?.[drv.bodyId] || 0) > 0
        ? (GAME.space.o2s?.holdouts?.driverDegradeFrac ?? 0.35)
        : 0;
      drv.cooldown -= dt * rateMult * (1 - degradeFrac);
      if (drv.cooldown <= 0 && pat.oreStreams.length < cfg.maxStreams) {
        drv.cooldown += cfg.fireIntervalSec;
        const rawMass = Math.min(body.remainingMass, cfg.basePacketMass);
        body.remainingMass = Math.max(0, body.remainingMass - rawMass);
        if ((drv.bodyId | 0) === (sp.focusedPlanetId | 0)) {
          this.remainingPlanetMass = body.remainingMass;
          if (sp.activeMeta && sp.activeMeta[drv.bodyId]) {
            sp.activeMeta[drv.bodyId].remainingMass = body.remainingMass;
          }
        }
        if (sp.planets && sp.planets[drv.bodyId]) {
          sp.planets[drv.bodyId].remainingMass = body.remainingMass;
        }
        let pktMass = rawMass;
        if (overloadActive) {
          const scatter = rawMass * cfg.overloadScatterLossFrac;
          pktMass = rawMass - scatter;
          sp.ledger.overrideMassBurned += scatter;
        }
        pat.oreStreams.push({
          id: pat.streamSeq++,
          driverId: drv.id,
          bodyId: drv.bodyId,
          faction: drv.faction,
          x: sp.bodyX[bIdx],
          y: sp.bodyY[bIdx],
          mass: pktMass,
          initialMass: pktMass,
          active: true
        });
        drv.totalShipped += pktMass;
      }
    }
  },

  _tickOreStreams(dt) {
    const sp = this.space;
    const pat = sp.patrols;
    const cfg = GAME.space.massDriver;
    const streams = pat.oreStreams;
    const speed = cfg.streamSpeedUnitsPerSec;
    const recvR = cfg.receiverRadius;

    for (let i = streams.length - 1; i >= 0; i--) {
      const pkt = streams[i];
      if (!pkt.active || pkt.mass <= 0.01) {
        if (pkt.mass > 0) {
          sp.ledger.massLostToCorsairs += pkt.mass;
          sp.ledger.corsairRaidedMass = sp.ledger.massLostToCorsairs;
        }
        streams[i] = streams[streams.length - 1];
        streams.pop();
        continue;
      }
      const dist = Math.hypot(pkt.x, pkt.y);
      if (dist <= recvR) {
        sp.ledger.dysonInvestedMass += pkt.mass;
        if (pkt.faction === 0) {
          this.resources.common += pkt.mass;
        }
        streams[i] = streams[streams.length - 1];
        streams.pop();
        continue;
      }
      const step = Math.min(dist, speed * dt);
      pkt.x -= (pkt.x / dist) * step;
      pkt.y -= (pkt.y / dist) * step;
    }
  },

  _tickCorsairs(dt) {
    const sp = this.space;
    const pat = sp.patrols;
    const cfg = GAME.space.corsair;
    const overloadActive = (pat.activeOverrides.mass_driver_overload || 0) > 0;
    const burnActive = (pat.activeOverrides.burn_off_window || 0) > 0;
    const aggroMult = (overloadActive ? cfg.overloadAggroMult : 1.0) * (burnActive ? cfg.offWindowDetectMult : 1.0);

    // Periodic Corsair spawns from alive Rival Home Worlds using seeded rng.space
    pat.corsairSpawnTimer -= dt * aggroMult;
    if (pat.corsairSpawnTimer <= 0 && pat.corsairs.length < cfg.maxWings) {
      pat.corsairSpawnTimer += cfg.spawnIntervalSec;
      const bodies = sp.bodies || [];
      let rivalCount = 0;
      for (let i = 0; i < bodies.length; i++) {
        if (bodies[i].kind === 'rival' && bodies[i].owner > 0) rivalCount++;
      }
      if (rivalCount > 0) {
        const pick = Math.floor(this.rng.space() * rivalCount);
        let seen = 0;
        for (let i = 0; i < bodies.length; i++) {
          if (bodies[i].kind === 'rival' && bodies[i].owner > 0) {
            if (seen === pick) {
              this.spawnCorsairWing(bodies[i].id, sp.bodyX[i], sp.bodyY[i], bodies[i].owner);
              break;
            }
            seen++;
          }
        }
      }
    }

    const corsairs = pat.corsairs;
    const streams = pat.oreStreams;
    const relayNodes = sp.relays ? sp.relays.nodes : null;
    const speed = cfg.speedUnitsPerSec;
    const raidRange = cfg.raidRange;

    for (let i = corsairs.length - 1; i >= 0; i--) {
      const c = corsairs[i];
      if (c.hp <= 0) {
        corsairs[i] = corsairs[corsairs.length - 1];
        corsairs.pop();
        continue;
      }

      // Deterministic nearest target: exposed player oreStream or alive player Lagrange Relay
      let bestType = null;
      let bestIdx = -1;
      let bestDist = Infinity;
      let tx = 0;
      let ty = 0;

      for (let s = 0; s < streams.length; s++) {
        const pkt = streams[s];
        if (!pkt.active || pkt.faction !== 0 || pkt.mass <= 0.01) continue;
        const d = Math.hypot(pkt.x - c.x, pkt.y - c.y);
        if (d < bestDist) {
          bestDist = d;
          bestType = 'stream';
          bestIdx = s;
          tx = pkt.x;
          ty = pkt.y;
        }
      }

      if (relayNodes) {
        for (let r = 0; r < relayNodes.length; r++) {
          const rn = relayNodes[r];
          if (rn.kind !== 'relay' || !rn.alive || rn.faction !== 0) continue;
          const d = Math.hypot(rn.x - c.x, rn.y - c.y);
          if (d < bestDist) {
            bestDist = d;
            bestType = 'relay';
            bestIdx = r;
            tx = rn.x;
            ty = rn.y;
          }
        }
      }

      if (!bestType) continue;

      if (bestDist > raidRange) {
        const step = Math.min(bestDist, speed * dt);
        c.x += ((tx - c.x) / bestDist) * step;
        c.y += ((ty - c.y) / bestDist) * step;
      } else if (bestType === 'stream') {
        const pkt = streams[bestIdx];
        const siphoned = Math.min(pkt.mass, pkt.mass * cfg.raidSiphonFrac * dt);
        pkt.mass -= siphoned;
        sp.ledger.massLostToCorsairs += siphoned;
        sp.ledger.corsairRaidedMass = sp.ledger.massLostToCorsairs;
        // Credit driver raided counter
        for (let d = 0; d < pat.massDrivers.length; d++) {
          if (pat.massDrivers[d].id === pkt.driverId) {
            pat.massDrivers[d].totalRaided += siphoned;
            break;
          }
        }
        this._emitAudio('corsair_raid', 0, 0, 0.45, c.id, 0.25);
      } else if (bestType === 'relay') {
        const rn = relayNodes[bestIdx];
        rn.hp -= cfg.relayDps * dt;
        if (rn.hp <= 0 && typeof this.destroyRelayNode === 'function') {
          this.destroyRelayNode(rn.id);
        }
      }
    }
  },

  _tickPatrolRoutes(dt) {
    const sp = this.space;
    const pat = sp.patrols;
    const cfg = GAME.space.patrol;
    const routes = pat.routes;
    const corsairs = pat.corsairs;
    const bodies = sp.bodies || [];
    const speed = cfg.patrolSpeedUnitsPerSec;

    for (let i = 0; i < routes.length; i++) {
      const rt = routes[i];
      if (rt.alive === false || !rt.waypoints || rt.waypoints.length === 0) continue;

      const hpFrac = rt.strength / Math.max(1, rt.maxStrength);

      // Retreat (< 30%) immediately even mid-combat; Auto-Refill (< 60%) between engagements
      if (hpFrac < rt.retreatThreshold) {
        rt.status = 'retreating';
      } else if (rt.status !== 'retreating' && rt.status !== 'engaging' && hpFrac < rt.refillThreshold) {
        rt.status = 'refilling';
      }

      if (rt.status === 'retreating' || rt.status === 'refilling') {
        // Steer to nearest friendly owned body (fallback: Home World index 0)
        let fx = sp.bodyX[0] || 0;
        let fy = sp.bodyY[0] || 0;
        let bestD = Infinity;
        for (let b = 0; b < bodies.length; b++) {
          if (bodies[b].owner === rt.faction) {
            const d = Math.hypot(sp.bodyX[b] - rt.x, sp.bodyY[b] - rt.y);
            if (d < bestD) {
              bestD = d;
              fx = sp.bodyX[b];
              fy = sp.bodyY[b];
            }
          }
        }
        const dist = Math.hypot(fx - rt.x, fy - rt.y);
        if (dist > cfg.refillRadius) {
          const step = Math.min(dist, speed * 1.15 * dt);
          rt.x += ((fx - rt.x) / dist) * step;
          rt.y += ((fy - rt.y) / dist) * step;
        } else {
          rt.strength = Math.min(rt.maxStrength, rt.strength + rt.maxStrength * cfg.refillRatePerSec * dt);
          if (rt.strength >= rt.maxStrength * 0.98) {
            rt.strength = rt.maxStrength;
            rt.status = 'patrolling';
          }
        }
        continue;
      }

      // Scan for hostile Corsairs within engage / escort radius
      const scanR = rt.standingRule === 'escort' ? cfg.escortRadius : cfg.engageRadius;
      let targetCorsairIdx = -1;
      let bestCDist = scanR;
      for (let c = 0; c < corsairs.length; c++) {
        const wing = corsairs[c];
        if (wing.hp <= 0 || wing.faction === rt.faction) continue;
        const d = Math.hypot(wing.x - rt.x, wing.y - rt.y);
        if (d <= bestCDist) {
          bestCDist = d;
          targetCorsairIdx = c;
        }
      }

      if (targetCorsairIdx >= 0) {
        const wing = corsairs[targetCorsairIdx];
        rt.status = 'engaging';
        if (bestCDist > 0.04) {
          const step = Math.min(bestCDist, speed * 1.2 * dt);
          rt.x += ((wing.x - rt.x) / bestCDist) * step;
          rt.y += ((wing.y - rt.y) / bestCDist) * step;
        }
        if (bestCDist <= 0.10) {
          const squadDps = cfg.baseSquadDps * (this.mods?.combatMult || 1.0);
          wing.hp -= squadDps * dt;
          rt.strength = Math.max(0, rt.strength - wing.dps * dt);
          if (wing.hp <= 0) {
            corsairs[targetCorsairIdx] = corsairs[corsairs.length - 1];
            corsairs.pop();
            rt.kills++;
            rt.intercepts++;
            rt.status = 'patrolling';
            this._emitAudio('patrol_intercept', 0, 0, 0.7, rt.id, 0.12);
          } else if (rt.standingRule === 'retreat' && (rt.strength / Math.max(1, rt.maxStrength)) < rt.retreatThreshold) {
            rt.status = 'retreating';
          }
        }
        continue;
      }

      // Normal waypoint patrol tracking live orbital positions
      rt.status = 'patrolling';
      const wpCount = rt.waypoints.length;
      if (rt.wpIdx >= wpCount) rt.wpIdx = 0;
      let pos = resolveWaypointPos(sp, rt.waypoints[rt.wpIdx], _wpScratch);
      if (!pos.valid) {
        // Gracefully skip destroyed relay waypoints
        for (let stepTry = 1; stepTry < wpCount; stepTry++) {
          const nextIdx = (rt.wpIdx + stepTry) % wpCount;
          pos = resolveWaypointPos(sp, rt.waypoints[nextIdx], _wpScratch);
          if (pos.valid) {
            rt.wpIdx = nextIdx;
            break;
          }
        }
      }
      if (!pos.valid) continue;

      const dWp = Math.hypot(pos.x - rt.x, pos.y - rt.y);
      if (dWp <= cfg.waypointArriveRadius) {
        rt.wpIdx = (rt.wpIdx + 1) % wpCount;
      } else {
        const step = Math.min(dWp, speed * dt);
        rt.x += ((pos.x - rt.x) / dWp) * step;
        rt.y += ((pos.y - rt.y) / dWp) * step;
      }
    }
  },

  /**
   * R76: Shepherd an asteroid along a deterministic Hohmann arc ('crater' | 'dyson_orbit' | 'impactor').
   * Deducts exact finite mass from asteroidBody.remainingMass (zero minted mass).
   */
  shepherdAsteroid({ asteroidBodyId, targetBodyId = 0, mode = 'dyson_orbit', payloadMass = null } = {}) {
    const sp = this.space;
    if (!sp || !sp.unlocked || !sp.shepherding) return { ok: false, reason: 'space_locked' };
    const sh = sp.shepherding;
    if (sh.activeTransfers.length >= 16) return { ok: false, reason: 'transit_pool_full' };

    const srcIdx = findBodyIndex(sp.bodies, asteroidBodyId | 0);
    if (srcIdx < 0) return { ok: false, reason: 'invalid_source' };
    const srcBody = sp.bodies[srcIdx];
    const dstIdx = mode === 'dyson_orbit' ? -1 : findBodyIndex(sp.bodies, targetBodyId | 0);
    if (mode !== 'dyson_orbit' && dstIdx < 0) return { ok: false, reason: 'invalid_target' };

    if (payloadMass !== null && (!Number.isFinite(payloadMass) || payloadMass <= 0)) {
      return { ok: false, reason: 'invalid_mass' };
    }
    const isFocused = (srcBody.id | 0) === (sp.focusedPlanetId | 0);
    const avail = isFocused ? Math.max(0, this.remainingPlanetMass) : Math.max(0, srcBody.remainingMass || 0);
    const reqMass = payloadMass !== null ? Math.max(1, Math.round(payloadMass)) : Math.min(2500, Math.round(avail * 0.25));
    const mass = Math.min(Math.floor(avail), reqMass);
    if (mass <= 0) return { ok: false, reason: 'insufficient_mass' };

    // Deduct exact mass from source body
    const nextMass = Math.max(0, avail - mass);
    srcBody.remainingMass = nextMass;
    if (isFocused) this.remainingPlanetMass = nextMass;
    if (sp.planets && sp.planets[srcBody.id]) sp.planets[srcBody.id].remainingMass = nextMass;

    const dstBody = dstIdx >= 0 ? sp.bodies[dstIdx] : null;
    const win = dstBody ? computeHohmannWindow(srcBody, dstBody, this.totalTime || 0) : { dvMult: 1.0, open: true };
    const sx = sp.bodyX[srcIdx];
    const sy = sp.bodyY[srcIdx];
    const tx = dstIdx >= 0 ? sp.bodyX[dstIdx] : 0;
    const ty = dstIdx >= 0 ? sp.bodyY[dstIdx] : 0;
    const dist = Math.max(0.05, Math.hypot(tx - sx, ty - sy));
    const speed = 0.08 / Math.max(1.0, win.dvMult * 0.5);
    const durationSec = Math.max(2.0, dist / speed);
    const tickNow = sp.relays ? sp.relays.tick : (sp.tickSeq | 0);
    const tickRateHz = GAME.space.tickRateHz || 10;
    const arrivalTick = tickNow + Math.max(1, Math.round(durationSec * tickRateHz));

    const safeMode = (mode === 'crater' || mode === 'impactor' || mode === 'dyson_orbit') ? mode : 'dyson_orbit';
    const slot = allocateTransitSlot(sp.transitPool);
    const kindCode = safeMode === 'impactor' ? 3 : 2;
    if (slot >= 0) {
      writeTransitSlot(sp.transitPool, slot, kindCode, srcBody.id, dstBody ? dstBody.id : -1, tickNow, arrivalTick, mass, sx, 0);
    }

    const tr = {
      id: sh.nextTransferId++,
      srcBodyId: srcBody.id,
      targetBodyId: dstBody ? dstBody.id : -1,
      mode: safeMode,
      kind: safeMode === 'impactor' ? 'impactor' : 'transfer',
      mass,
      x: sx,
      y: sy,
      tx,
      ty,
      elapsedSec: 0,
      durationSec,
      etaSec: durationSec,
      splitDepth: 0,
      transitSlot: slot,
      interceptedBy: null,
      active: true
    };
    sh.activeTransfers.push(tr);
    return { ok: true, transferId: tr.id, transfer: tr, hohmann: win };
  },

  /**
   * R76 / E74 / P8: Mid-flight Lagrange Focal Beam intercepts an active Kinetic Impactor,
   * splitting exact integer mass M into 2 or 3 deflected fragments (max splitDepth === 1).
   */
  deflectKineticImpactor(transferId, beamPower = 30, beamSourcePos = null) {
    const sp = this.space;
    if (!sp || !sp.unlocked || !sp.shepherding) return { ok: false, reason: 'space_locked' };
    const list = sp.shepherding.activeTransfers;
    let tr = null;
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === transferId && list[i].active) {
        tr = list[i];
        break;
      }
    }
    if (!tr) return { ok: false, reason: 'not_found' };
    if (tr.mode !== 'impactor') return { ok: false, reason: 'not_impactor' };
    // P8: Max split depth 1 prevents 3^n exploit
    if ((tr.splitDepth | 0) >= 1) return { ok: false, reason: 'max_split_depth' };

    const fragCount = beamPower >= 50 ? 3 : 2;
    const totalMass = Math.round(tr.mass);
    const baseFrag = Math.floor(totalMass / fragCount);
    const remFrag = totalMass - baseFrag * fragCount;

    tr.active = false;
    if (tr.transitSlot >= 0) {
      clearTransitSlot(sp.transitPool, tr.transitSlot);
      tr.transitSlot = -1;
    }

    const tickNow = sp.relays ? sp.relays.tick : (sp.tickSeq | 0);
    const tickRateHz = GAME.space.tickRateHz || 10;
    const created = [];
    for (let k = 0; k < fragCount; k++) {
      const fMass = baseFrag + (k === 0 ? remFrag : 0);
      if (fMass <= 0) continue;
      const deflectAng = (k - (fragCount - 1) * 0.5) * 0.65;
      const cosA = Math.cos(deflectAng);
      const sinA = Math.sin(deflectAng);
      const dx = tr.tx - tr.x;
      const dy = tr.ty - tr.y;
      const ftx = tr.x + (dx * cosA - dy * sinA) * 1.25;
      const fty = tr.y + (dx * sinA + dy * cosA) * 1.25;
      const dur = Math.max(1.5, tr.etaSec * 0.8);
      const slot = allocateTransitSlot(sp.transitPool);
      if (slot >= 0) {
        writeTransitSlot(sp.transitPool, slot, 4, tr.srcBodyId, -1, tickNow, tickNow + Math.round(dur * tickRateHz), fMass, tr.x, 1);
      }
      const frag = {
        id: sp.shepherding.nextTransferId++,
        srcBodyId: tr.srcBodyId,
        targetBodyId: -1,
        mode: 'fragment',
        kind: 'fragment',
        mass: fMass,
        x: tr.x,
        y: tr.y,
        tx: ftx,
        ty: fty,
        elapsedSec: 0,
        durationSec: dur,
        etaSec: dur,
        splitDepth: 1,
        transitSlot: slot,
        interceptedBy: beamSourcePos ? { x: beamSourcePos.x, y: beamSourcePos.y } : { x: 0, y: 0 },
        active: true
      };
      list.push(frag);
      created.push(frag);
    }
    return { ok: true, fragments: created, totalMass };
  },

  _tickAsteroidShepherding(dt) {
    const sp = this.space;
    if (!sp || !sp.shepherding) return;
    const list = sp.shepherding.activeTransfers;
    for (let i = list.length - 1; i >= 0; i--) {
      const tr = list[i];
      if (!tr.active) {
        if (tr.transitSlot >= 0) {
          clearTransitSlot(sp.transitPool, tr.transitSlot);
          tr.transitSlot = -1;
        }
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }
      tr.elapsedSec += dt;
      tr.etaSec = Math.max(0, tr.durationSec - tr.elapsedSec);
      const frac = Math.min(1, tr.elapsedSec / Math.max(0.01, tr.durationSec));
      tr.x = tr.x + (tr.tx - tr.x) * Math.min(1, dt / Math.max(0.05, tr.etaSec + dt));
      tr.y = tr.y + (tr.ty - tr.y) * Math.min(1, dt / Math.max(0.05, tr.etaSec + dt));
      if (tr.transitSlot >= 0) {
        sp.transitPool[tr.transitSlot * 8 + 6] = tr.x;
      }

      if (frac >= 1.0) {
        tr.active = false;
        if (tr.transitSlot >= 0) {
          clearTransitSlot(sp.transitPool, tr.transitSlot);
          tr.transitSlot = -1;
        }
        if (tr.mode === 'crater') {
          const dst = this.getSpaceBody(tr.targetBodyId);
          if (dst) {
            dst.remainingMass += tr.mass;
            dst.massBudget = (dst.massBudget || 0) + tr.mass;
            if ((dst.id | 0) === (sp.focusedPlanetId | 0)) {
              this.remainingPlanetMass = dst.remainingMass;
              this.initialPlanetMass = (this.initialPlanetMass || 0) + tr.mass;
            }
            if (sp.planets && sp.planets[dst.id]) {
              sp.planets[dst.id].remainingMass = dst.remainingMass;
              sp.planets[dst.id].initialMass = (sp.planets[dst.id].initialMass || 0) + tr.mass;
            }
          } else {
            sp.ledger.kineticRodBurnedMass += tr.mass;
            sp.ledger.kineticRodBurned = sp.ledger.kineticRodBurnedMass;
          }
        } else if (tr.mode === 'dyson_orbit') {
          sp.ledger.dysonInvestedMass += tr.mass;
        } else if (tr.mode === 'impactor') {
          const dst = this.getSpaceBody(tr.targetBodyId);
          if (dst && sp.planets && sp.planets[dst.id]) {
            const pRec = sp.planets[dst.id];
            const dmgProbes = Math.min(pRec.rivalTotalProbes || 0, Math.max(1, Math.round(tr.mass * 0.02)));
            pRec.rivalTotalProbes = Math.max(0, (pRec.rivalTotalProbes || 0) - dmgProbes);
          }
          sp.ledger.kineticRodBurnedMass += tr.mass;
          sp.ledger.kineticRodBurned = sp.ledger.kineticRodBurnedMass;
        } else {
          // Deflected fragment: harmless dispersal, zero phantom cratering, exact mass conservation
          sp.ledger.kineticRodBurnedMass += tr.mass;
          sp.ledger.kineticRodBurned = sp.ledger.kineticRodBurnedMass;
        }
        list[i] = list[list.length - 1];
        list.pop();
      }
    }
  },

  /**
   * R78: Harvest mutated Schema from Feral Berserker Reef (provokes outer-belt quarantine).
   */
  harvestFeralReef() {
    const sp = this.space;
    if (this.m4 && this.m4.enabled && !spaceExtrasEnabled(this.m4.spaceFluxGate).feralReef) {
      return { ok: false, reason: 'space_extras_frozen' };
    }
    if (!sp || !sp.feralReef || !sp.feralReef.active) return { ok: false, reason: 'reef_inactive' };
    sp.feralReef.provoked = true;
    sp.feralReef.schemasHarvested++;
    this.logEvent('FERAL REEF PROVOKED — MUTATED SCHEMA HARVESTED');
    return {
      ok: true,
      fidelity: sp.feralReef.fidelity,
      provoked: true,
      schemasHarvested: sp.feralReef.schemasHarvested
    };
  },

  shatterFeralReef(damage = 100) {
    const sp = this.space;
    if (this.m4 && this.m4.enabled && !spaceExtrasEnabled(this.m4.spaceFluxGate).feralReef) {
      return { ok: false, reason: 'space_extras_frozen' };
    }
    if (!sp || !sp.feralReef || !sp.feralReef.active) return { ok: false, reason: 'reef_inactive' };
    sp.feralReef.reefStrength = Math.max(0, sp.feralReef.reefStrength - Math.max(0, damage));
    if (sp.feralReef.reefStrength <= 0) {
      sp.feralReef.active = false;
      this.logEvent('FERAL BERSERKER REEF SHATTERED');
    }
    return { ok: true, active: sp.feralReef.active, reefStrength: sp.feralReef.reefStrength };
  },

  /**
   * R78 / E77: Spawn deterministic 10-minute (600 s) hyperbolic Rogue Interstellar Visitor.
   */
  spawnRogueVisitor() {
    const sp = this.space;
    if (this.m4 && this.m4.enabled && !spaceExtrasEnabled(this.m4.spaceFluxGate).rogueVisitor) {
      return { ok: false, reason: 'space_extras_frozen' };
    }
    if (!sp || !sp.rogueVisitor) return { ok: false, reason: 'space_locked' };
    const rv = sp.rogueVisitor;
    rv.state = 'transiting';
    rv.active = true;
    rv.spawnTimeSec = this.totalTime || 0;
    rv.durationSec = 600;
    rv.elapsedSec = 0;
    computeHyperbolicPos(rv, 0, _visScratch);
    rv.x = _visScratch.x;
    rv.y = _visScratch.y;
    rv.vx = _visScratch.vx;
    rv.vy = _visScratch.vy;
    this.logEvent('ROGUE INTERSTELLAR VISITOR DETECTED — 600S HYPERBOLIC WINDOW');
    return { ok: true, visitor: rv };
  },

  whipSlingToVisitor(probeCount = 10, hitchhike = false) {
    const sp = this.space;
    if (this.m4 && this.m4.enabled && !spaceExtrasEnabled(this.m4.spaceFluxGate).rogueVisitor) {
      return { ok: false, reason: 'space_extras_frozen' };
    }
    if (!sp || !sp.rogueVisitor || sp.rogueVisitor.state !== 'transiting') {
      return { ok: false, reason: 'visitor_not_transiting' };
    }
    const rv = sp.rogueVisitor;
    const count = Math.max(1, probeCount | 0);
    rv.isotopesHarvested += count * 5;
    this.resources.exotic = (this.resources.exotic || 0) + count * 2;
    if (hitchhike || count >= 50) {
      rv.state = 'hitchhiked';
      rv.active = false;
      rv.hitchhikeVictory = true;
      if (sp.dyson) {
        sp.dyson.seedLaunchUnlocked = true;
        sp.dyson.seedLaunchReason = sp.dyson.seedLaunchReason || 'visitor_hitchhike';
      }
      this.logEvent('INTERSTELLAR HITCHHIKE VICTORY — SEED LAUNCH UNLOCKED');
    }
    return { ok: true, state: rv.state, isotopesHarvested: rv.isotopesHarvested, hitchhikeVictory: rv.hitchhikeVictory };
  },

  _tickCosmicHazards(dt) {
    const sp = this.space;
    if (!sp) return;
    const m4Extras = (this.m4 && this.m4.enabled) ? spaceExtrasEnabled(this.m4.spaceFluxGate) : null;
    // R78 / E76: Feral Reef outer-belt quarantine (r >= 0.75 * R_sys unless provoked)
    const fr = sp.feralReef;
    if (fr && fr.active && (!m4Extras || m4Extras.feralReef)) {
      const rCur = Math.hypot(fr.x, fr.y);
      if (!fr.provoked && rCur < fr.radiusMin) {
        const scale = fr.radiusMin / Math.max(0.01, rCur);
        fr.x *= scale;
        fr.y *= scale;
      }
      // Convert tiny finite mass from outer belt bodies (r >= 0.75) strictly conserving mass ledger
      if (this.m25?.enabled || fr.provoked) {
        const focusedId = sp.focusedPlanetId | 0;
        const bodies = sp.bodies || [];
        for (let i = 1; i < bodies.length; i++) {
          const b = bodies[i];
          if (b.id !== focusedId && b.orbitR >= fr.radiusMin && b.remainingMass > 10 && b.owner !== 0) {
            const take = Math.min(b.remainingMass, 0.5 * dt);
            b.remainingMass -= take;
            if (sp.planets && sp.planets[b.id]) sp.planets[b.id].remainingMass = b.remainingMass;
            fr.convertedMass += take;
            if (sp.ledger) sp.ledger.feralReefMass = (sp.ledger.feralReefMass || 0) + take;
            break;
          }
        }
      }
    }

    // R78 / E77: Rogue Interstellar Visitor deterministic 600s hyperbolic transit
    // S5 (M2.5 only): the visitor spawns once per system at a seeded time in late 2a
    if (this.m25 && this.m25.enabled && this.m25.world && (!m4Extras || m4Extras.rogueVisitor)) {
      this._m25WorldSpaceTick(dt);
    }
    const rv = sp.rogueVisitor;
    if (rv && rv.state === 'transiting' && (!m4Extras || m4Extras.rogueVisitor)) {
      rv.elapsedSec += dt;
      if (rv.elapsedSec >= rv.durationSec) {
        rv.elapsedSec = rv.durationSec;
        rv.state = 'escaped';
        rv.active = false;
        this.logEvent('ROGUE VISITOR ESCAPED SYSTEM — NORMAL VICTORY PATHS UNAFFECTED');
      } else {
        computeHyperbolicPos(rv, rv.elapsedSec, _visScratch);
        rv.x = _visScratch.x;
        rv.y = _visScratch.y;
        rv.vx = _visScratch.vx;
        rv.vy = _visScratch.vy;
      }
    }
  },

  /**
   * R79: Persistent Space Rival Archetypes (1 Hz AI accumulator, < 0.02 ms/step, 0 cheats).
   */
  _tickSpaceRivalArchetypes(dt) {
    if (!this.m25 || !this.m25.enabled) return;
    const sp = this.space;
    if (!sp || !sp.spaceRivals || !sp.bodies) return;
    const sr = sp.spaceRivals;
    sr.aiAccumSec += dt;
    if (sr.aiAccumSec < 1.0) return;
    sr.aiAccumSec -= 1.0;

    const bodies = sp.bodies;
    for (let i = 1; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.owner <= 0) continue;
      let doc = sr.doctrines[b.owner];
      if (!doc) {
        const aid = b.archetypeId || '';
        let archetype = 'locust_nomad';
        if (aid === 'melipona' || aid === 'mycelia' || (b.owner % 3 === 1)) {
          archetype = 'silent_gardener';
        } else if (aid === 'polyergus' || (b.owner % 3 === 0)) {
          archetype = 'solar_occlusion_corsair';
        }
        doc = { archetype, sanctuaryCount: 0, raidCooldown: 0 };
        sr.doctrines[b.owner] = doc;
      }
      b.spaceArchetype = doc.archetype;

      if (doc.archetype === 'silent_gardener') {
        b.standingOrder = 'defend';
      } else if (doc.archetype === 'locust_nomad') {
        if (b.kind !== 'rival' && b.remainingMass < b.massBudget * 0.05) {
          b.owner = -1; // Abandon depleted rock
        }
      } else if (doc.archetype === 'solar_occlusion_corsair') {
        if (doc.raidCooldown > 0) doc.raidCooldown -= 1.0;
        // E45 / E78: Launch occlusion raid during 30s Dyson closure hold to sever ring arc
        if (
          doc.raidCooldown <= 0 &&
          sp.ring &&
          sp.ring.arcFrac >= 1.0 &&
          sp.ring.closedHoldSec > 0 &&
          !sp.ring.closureBonusActive &&
          typeof this.severDysonRingArc === 'function'
        ) {
          this.severDysonRingArc(0.05);
          doc.raidCooldown = 30;
          this.logEvent('SOLAR-OCCLUSION CORSAIR RAID SEVERED DYSON CLOSURE HOLD');
        }
      }
    }
  },

  _tickSpacePatrols(dt) {
    const sp = this.space;
    if (!sp || !sp.unlocked || !sp.patrols) return;
    this._tickSpaceOverrides(dt);
    this._tickMassDrivers(dt);
    this._tickOreStreams(dt);
    this._tickCorsairs(dt);
    this._tickPatrolRoutes(dt);
    this._tickAsteroidShepherding(dt);
    this._tickCosmicHazards(dt);
    this._tickSpaceRivalArchetypes(dt);
  }
};
