// Phase B Wave B2 — Speed-of-Light Latency & Multi-Hop Lagrange Relays (R40, E12, E19, E22-E23, A25)
// Zero circular imports: depends ONLY on catalog.js and sim/system/orbits.js.

import { GAME } from '../../catalog.js';
import { isSolarOccluded } from './orbits.js';

const MAX_RELAY_NODES = 64;
const _dDist = new Float64Array(MAX_RELAY_NODES);
const _dPrev = new Int16Array(MAX_RELAY_NODES);
const _dHops = new Uint8Array(MAX_RELAY_NODES);
const _dVisited = new Uint8Array(MAX_RELAY_NODES);
const _dueCmdsBuf = [];

/**
 * Exact 2D segment-to-circle Star disc occlusion test at origin (0, 0).
 * Zero allocations, fully deterministic.
 */
export function isSegmentOccludedByStar(x1, y1, x2, y2, starR) {
  const r = Number.isFinite(starR) ? starR : (GAME.space?.relay?.starOcclusionRadius ?? 0.14);
  return isSolarOccluded(x1, y1, x2, y2, r);
}

function findNodeIdxById(nodes, id) {
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].id === id) return i;
  }
  return -1;
}

function pushTelemetryNotice(relays, tick, kind, msg, nodeId, cmdId) {
  const cap = GAME.space?.relay?.telemetryBufferSize ?? 16;
  const arr = relays.telemetryNotices;
  if (arr.length >= cap) arr.shift();
  arr.push({ tick, kind, msg, nodeId, cmdId });
}

function spawnLightRing(relays, fromNode, toNode, startTick, endTick, cmdId, hopIdx) {
  const cap = GAME.space?.relay?.maxLightRings ?? 32;
  const rings = relays.lightRings;
  if (rings.length >= cap) rings.shift();
  const dx = toNode.x - fromNode.x;
  const dy = toNode.y - fromNode.y;
  const maxRadius = Math.max(0.04, Math.hypot(dx, dy));
  rings.push({
    x: fromNode.x,
    y: fromNode.y,
    radius: 0,
    maxRadius,
    startTick,
    endTick: Math.max(startTick + 1, endTick),
    cmdId,
    hopIdx,
    severed: false
  });
}

export const spaceRelayMethods = {
  _initSpaceRelays(snapshot = null) {
    const sp = this.space;
    if (!sp || !sp.relays) return;
    const rel = sp.relays;
    const cfg = GAME.space.relay;
    const bodies = sp.bodies || [];

    if (rel.nodes.length === 0 && bodies.length > 0) {
      const limit = Math.min(bodies.length, cfg.maxNodes);
      for (let i = 0; i < limit; i++) {
        const b = bodies[i];
        const bx = i < sp.bodyX.length ? sp.bodyX[i] : 0;
        const by = i < sp.bodyY.length ? sp.bodyY[i] : 0;
        rel.nodes.push({
          id: b.id,
          kind: b.kind === 'home' ? 'home' : 'body',
          bodyId: b.id,
          faction: b.owner === 0 ? 0 : b.owner,
          x: bx,
          y: by,
          hp: cfg.relayHp * 4,
          maxHp: cfg.relayHp * 4,
          alive: true,
          range: cfg.maxEdgeRange,
          routeDistSec: b.id === 0 ? 0 : Infinity,
          routePrev: -1,
          routeHops: 0,
          reachable: b.id === 0
        });
      }
      rel.nextNodeId = rel.nodes.length;

      // Cognitive route bonus: deploy an extra off-axis Lagrange Relay at launch
      const bonuses = snapshot?.routeBonus?.bonuses || this.spaceTransition?.routeBonus?.bonuses;
      if (Array.isArray(bonuses) && bonuses.includes('extra_relay_payload') && rel.nodes.length < cfg.maxNodes) {
        const homeX = sp.bodyX[0] || GAME.space.homeOrbitR;
        const homeY = sp.bodyY[0] || 0;
        // Place at 60-degree L4-style offset from Home World
        const c60 = 0.5;
        const s60 = 0.8660254;
        const rx = homeX * c60 - homeY * s60;
        const ry = homeX * s60 + homeY * c60;
        this.buildLagrangeRelay(rx, ry, 0, true);
      }
    }

    rel.graphDirty = true;
    this.recomputeRelayGraph();
  },

  _getEffectiveLagMult() {
    const cfg = GAME.space.relay;
    let mult = 1.0;
    const bonuses = this.spaceTransition?.routeBonus?.bonuses;
    if (this.spaceTransition?.route === 'cognitive' || (Array.isArray(bonuses) && bonuses.includes('shorter_light_lag'))) {
      mult *= cfg.cognitiveLagMult;
    }
    const cardCut = this.space?.mods?.spaceLagCut || 0;
    if (cardCut > 0) {
      mult *= Math.max(0.25, 1.0 - cardCut);
    }
    const stormActive = (this.weather?.solarStormTimer || 0) > 0 || (this.space?.dyson?.solarStormTimer || 0) > 0;
    const starLiftActive = (this.space?.patrols?.activeOverrides?.corona_star_lift || 0) > 0;
    if (stormActive || starLiftActive) {
      mult *= cfg.stormLagMult;
    }
    return mult < 0.25 ? 0.25 : (mult > 3.0 ? 3.0 : mult);
  },

  /**
   * Pre-allocated typed-array O(V^2) Dijkstra (V <= 64, zero GC) from Node 0 (Home World)
   * with exact 2D segment-to-circle Star disc occlusion check.
   */
  recomputeRelayGraph() {
    const sp = this.space;
    if (!sp || !sp.relays) return;
    const rel = sp.relays;
    const nodes = rel.nodes;
    const n = Math.min(nodes.length, MAX_RELAY_NODES);
    if (n === 0) return;

    const cfg = GAME.space.relay;
    const starR = sp.star ? sp.star.occludeRadius : cfg.starOcclusionRadius;
    const bodies = sp.bodies || [];

    // Sync live orbital positions for body/home nodes
    for (let i = 0; i < n; i++) {
      const nd = nodes[i];
      if (nd.bodyId >= 0 && nd.bodyId < bodies.length && !nd.pinnedPos) {
        nd.x = sp.bodyX[nd.bodyId];
        nd.y = sp.bodyY[nd.bodyId];
        const b = bodies[nd.bodyId];
        if (b) nd.faction = b.owner === 0 ? 0 : b.owner;
      }
      _dDist[i] = Infinity;
      _dPrev[i] = -1;
      _dHops[i] = 0;
      _dVisited[i] = 0;
    }

    const lagMult = this._getEffectiveLagMult();
    const cEff = Math.max(1e-4, cfg.lightSpeedUnitsPerSec / lagMult);
    const hopLatency = cfg.hopLatencySec;

    if (nodes[0].alive) {
      _dDist[0] = 0;
    }

    for (let iter = 0; iter < n; iter++) {
      let u = -1;
      let best = Infinity;
      for (let i = 0; i < n; i++) {
        if (_dVisited[i] === 0 && _dDist[i] < best) {
          best = _dDist[i];
          u = i;
        }
      }
      if (u === -1) break;
      _dVisited[u] = 1;

      const nu = nodes[u];
      if (!nu.alive) continue;
      // Only Home World (0), player Lagrange Relays, or player-owned bodies can forward signals
      if (u !== 0 && nu.faction !== 0) continue;

      for (let v = 0; v < n; v++) {
        if (_dVisited[v] !== 0 || v === u) continue;
        const nv = nodes[v];
        if (!nv.alive) continue;
        // Never route through hostile rival relays
        if (nv.kind === 'relay' && nv.faction !== 0) continue;

        const dx = nv.x - nu.x;
        const dy = nv.y - nu.y;
        const dist = Math.hypot(dx, dy);
        const maxR = nu.range < nv.range ? nu.range : nv.range;
        if (dist > maxR) continue;
        if (isSegmentOccludedByStar(nu.x, nu.y, nv.x, nv.y, starR)) continue;

        const edgeSec = (dist / cEff) + (u === 0 ? 0 : hopLatency);
        const alt = best + edgeSec;
        if (alt < _dDist[v]) {
          _dDist[v] = alt;
          _dPrev[v] = u;
          _dHops[v] = _dHops[u] + 1;
        }
      }
    }

    for (let i = 0; i < n; i++) {
      const nd = nodes[i];
      nd.routeDistSec = _dDist[i];
      nd.routePrev = _dPrev[i];
      nd.routeHops = _dHops[i];
      nd.reachable = Number.isFinite(_dDist[i]);

      if (nd.bodyId >= 0 && nd.bodyId < bodies.length) {
        const b = bodies[nd.bodyId];
        if (!b) continue;
        if (b.id === 0) {
          b.occluded = false;
          b.commStatus = 'LINKED';
          b.telemetryLagSec = 0;
          b.telemetryLabel = 'as of T−0 s';
        } else if (!nd.reachable) {
          b.occluded = true;
          b.commStatus = 'SOLAR OCCLUSION — STANDING ORDERS';
          b.telemetryLagSec = Infinity;
          b.telemetryLabel = 'SOLAR OCCLUSION — STANDING ORDERS';
        } else {
          const clampedLag = Math.max(cfg.minTransitSec, Math.min(cfg.maxTransitSec, nd.routeDistSec));
          b.occluded = false;
          b.commStatus = 'LINKED';
          b.telemetryLagSec = Math.round(clampedLag * 10) / 10;
          b.telemetryLabel = `as of T−${Math.round(clampedLag)} s`;
        }
      }
    }

    rel.graphDirty = false;
    rel.lastRecomputeTick = rel.tick;
  },

  _recordBodyTelemetrySnapshots() {
    const sp = this.space;
    if (!sp || !sp.relays || !sp.bodies) return;
    const rel = sp.relays;
    const cap = GAME.space.relay.telemetryBufferSize ?? 16;
    const tick = rel.tick;
    for (let i = 0; i < sp.bodies.length; i++) {
      const b = sp.bodies[i];
      let hist = rel.telemetryHistory[b.id];
      if (!hist) {
        hist = [];
        rel.telemetryHistory[b.id] = hist;
      }
      if (hist.length > 0 && hist[hist.length - 1].tick === tick) continue;
      if (hist.length >= cap) hist.shift();
      const rec = sp.planets ? sp.planets[b.id] : null;
      hist.push({
        tick,
        remainingMass: b.remainingMass,
        owner: b.owner,
        playerProbes: rec ? rec.playerProbes : 0,
        commStatus: b.commStatus
      });
    }
  },

  getLaggedBodyTelemetry(bodyId) {
    const sp = this.space;
    if (!sp || !sp.relays) return null;
    const rel = sp.relays;
    if (rel.graphDirty) this.recomputeRelayGraph();
    const body = this.getSpaceBody(bodyId);
    if (!body) return null;
    const idx = findNodeIdxById(rel.nodes, bodyId);
    const node = idx >= 0 ? rel.nodes[idx] : null;
    const hist = rel.telemetryHistory[bodyId] || [];
    if (!node || !node.reachable) {
      return {
        bodyId,
        occluded: true,
        commStatus: 'SOLAR OCCLUSION — STANDING ORDERS',
        lagSec: Infinity,
        label: 'SOLAR OCCLUSION — STANDING ORDERS',
        snapshot: hist.length > 0 ? hist[hist.length - 1] : null
      };
    }
    const tickRateHz = GAME.space.tickRateHz || 10;
    const lagSec = body.telemetryLagSec;
    const targetTick = rel.tick - Math.round(lagSec * tickRateHz);
    let snap = hist.length > 0 ? hist[0] : null;
    for (let i = hist.length - 1; i >= 0; i--) {
      if (hist[i].tick <= targetTick) {
        snap = hist[i];
        break;
      }
    }
    return {
      bodyId,
      occluded: false,
      commStatus: 'LINKED',
      lagSec,
      label: `as of T−${Math.round(lagSec)} s`,
      snapshot: snap
    };
  },

  previewSpaceCommandLag(targetNodeId) {
    const sp = this.space;
    if (!sp || !sp.relays) {
      return { reachable: false, occluded: true, lagSec: Infinity, arrivalTick: -1, hops: [], reason: 'SPACE LOCKED' };
    }
    const rel = sp.relays;
    if (rel.graphDirty) this.recomputeRelayGraph();
    const cfg = GAME.space.relay;
    const tickRateHz = GAME.space.tickRateHz || 10;

    const tIdx = findNodeIdxById(rel.nodes, targetNodeId);
    if (tIdx < 0 || !rel.nodes[tIdx].alive || !rel.nodes[tIdx].reachable) {
      return {
        reachable: false,
        occluded: true,
        lagSec: Infinity,
        arrivalTick: -1,
        hops: [],
        reason: 'SOLAR OCCLUSION — STANDING ORDERS'
      };
    }

    // Reconstruct path [0, ..., targetNodeId]
    const rev = [];
    let cur = tIdx;
    let guard = 0;
    while (cur >= 0 && guard <= MAX_RELAY_NODES) {
      rev.push(rel.nodes[cur].id);
      if (cur === 0) break;
      cur = rel.nodes[cur].routePrev;
      guard++;
    }
    if (rev[rev.length - 1] !== rel.nodes[0].id) {
      return {
        reachable: false,
        occluded: true,
        lagSec: Infinity,
        arrivalTick: -1,
        hops: [],
        reason: 'SOLAR OCCLUSION — STANDING ORDERS'
      };
    }
    rev.reverse();

    const rawSec = rel.nodes[tIdx].routeDistSec;
    const lagSec = targetNodeId === 0
      ? 0
      : Math.max(cfg.minTransitSec, Math.min(cfg.maxTransitSec, rawSec));
    const delayTicks = targetNodeId === 0 ? 1 : Math.max(1, Math.round(lagSec * tickRateHz));
    const arrivalTick = rel.tick + delayTicks;

    return {
      reachable: true,
      occluded: false,
      lagSec,
      arrivalTick,
      hops: rev,
      reason: 'LINKED'
    };
  },

  issueSpaceCommand({
    targetNodeId,
    targetType = 'body',
    targetEntityId = null,
    action = 'set_standing_order',
    payload = null
  }) {
    const sp = this.space;
    if (!sp || !sp.unlocked || !sp.relays) {
      return { ok: false, reason: 'space_locked' };
    }
    const rel = sp.relays;
    const cfg = GAME.space.relay;
    const preview = this.previewSpaceCommandLag(targetNodeId);

    if (!preview.reachable) {
      pushTelemetryNotice(rel, rel.tick, 'solar_occlusion', 'SOLAR OCCLUSION — STANDING ORDERS', targetNodeId, -1);
      this.logEvent('SOLAR OCCLUSION — STANDING ORDERS');
      return { ok: false, reason: 'occluded', msg: 'SOLAR OCCLUSION — STANDING ORDERS' };
    }
    if (rel.commandQueue.length >= cfg.maxCommandQueue) {
      return { ok: false, reason: 'queue_full' };
    }

    const hops = preview.hops;
    const issueTick = rel.tick;
    const arrivalTick = preview.arrivalTick;
    const totalDelay = Math.max(1, arrivalTick - issueTick);

    // Compute per-hop arrival ticks monotonically ending at exact arrivalTick
    const hopCount = Math.max(1, hops.length - 1);
    const hopDists = new Array(hopCount);
    let totalDist = 0;
    for (let h = 0; h < hopCount; h++) {
      const aIdx = findNodeIdxById(rel.nodes, hops[h]);
      const bIdx = findNodeIdxById(rel.nodes, hops[Math.min(h + 1, hops.length - 1)]);
      const d = (aIdx >= 0 && bIdx >= 0)
        ? Math.max(0.01, Math.hypot(rel.nodes[bIdx].x - rel.nodes[aIdx].x, rel.nodes[bIdx].y - rel.nodes[aIdx].y))
        : 0.1;
      hopDists[h] = d;
      totalDist += d;
    }
    const hopArrivalTicks = new Array(hopCount);
    let accum = 0;
    for (let h = 0; h < hopCount; h++) {
      if (h === hopCount - 1) {
        hopArrivalTicks[h] = arrivalTick;
      } else {
        accum += hopDists[h];
        const frac = accum / Math.max(1e-6, totalDist);
        const tHop = issueTick + Math.max(1, Math.round(totalDelay * frac));
        hopArrivalTicks[h] = Math.min(arrivalTick - (hopCount - 1 - h), tHop);
      }
    }

    const cmd = {
      id: rel.cmdSeq++,
      issueTick,
      arrivalTick,
      lagSec: preview.lagSec,
      targetNodeId,
      targetType,
      targetEntityId: targetEntityId !== null ? targetEntityId : targetNodeId,
      action,
      payload: payload ? { ...payload } : null,
      hops: hops.slice(),
      hopArrivalTicks,
      currentHopIdx: 0,
      severed: false,
      severedNodeId: -1
    };
    rel.commandQueue.push(cmd);

    if (hops.length >= 2) {
      const n0 = rel.nodes[findNodeIdxById(rel.nodes, hops[0])];
      const n1 = rel.nodes[findNodeIdxById(rel.nodes, hops[1])];
      if (n0 && n1) {
        spawnLightRing(rel, n0, n1, issueTick, hopArrivalTicks[0], cmd.id, 0);
      }
    }

    this._emitAudio('light_ring', 0, 0, 0.5, cmd.id, 0.08);
    return {
      ok: true,
      cmdId: cmd.id,
      arrivalTick: cmd.arrivalTick,
      lagSec: cmd.lagSec,
      hops: cmd.hops.slice()
    };
  },

  buildLagrangeRelay(x, y, faction = 0, free = false) {
    const sp = this.space;
    if (!sp || !sp.relays) return { ok: false, reason: 'space_locked' };
    const rel = sp.relays;
    const cfg = GAME.space.relay;

    // Enforce <= 64 total relay graph nodes (reuse a dead relay slot if at cap)
    let reuseIdx = -1;
    if (rel.nodes.length >= cfg.maxNodes) {
      for (let i = 0; i < rel.nodes.length; i++) {
        if (rel.nodes[i].kind === 'relay' && !rel.nodes[i].alive) {
          reuseIdx = i;
          break;
        }
      }
      if (reuseIdx < 0) {
        return { ok: false, reason: 'max_nodes' };
      }
    }

    if (faction === 0 && !free) {
      const cost = cfg.relayBuildCost;
      if (
        (this.resources.uncommon || 0) < cost.uncommon ||
        (this.resources.rare || 0) < cost.rare ||
        (this.resources.exotic || 0) < cost.exotic
      ) {
        return { ok: false, reason: 'insufficient_resources' };
      }
      this.resources.uncommon -= cost.uncommon;
      this.resources.rare -= cost.rare;
      this.resources.exotic -= cost.exotic;
    }

    const node = {
      id: rel.nextNodeId++,
      kind: 'relay',
      bodyId: -1,
      faction,
      x: Math.max(-2.5, Math.min(2.5, Number.isFinite(x) ? x : 0)),
      y: Math.max(-2.5, Math.min(2.5, Number.isFinite(y) ? y : 0)),
      hp: cfg.relayHp,
      maxHp: cfg.relayHp,
      alive: true,
      range: cfg.maxEdgeRange,
      routeDistSec: Infinity,
      routePrev: -1,
      routeHops: 0,
      reachable: false
    };

    if (reuseIdx >= 0) {
      rel.nodes[reuseIdx] = node;
    } else {
      rel.nodes.push(node);
    }

    rel.graphDirty = true;
    this.recomputeRelayGraph();
    this.logEvent('LAGRANGE RELAY DEPLOYED');
    this._emitAudio('build_relay', 0, 0, 0.7, node.id, 0.1);
    return { ok: true, nodeId: node.id, node };
  },

  destroyRelayNode(nodeId) {
    const sp = this.space;
    if (!sp || !sp.relays) return false;
    const rel = sp.relays;
    const idx = findNodeIdxById(rel.nodes, nodeId);
    if (idx < 0 || !rel.nodes[idx].alive) return false;

    const node = rel.nodes[idx];
    node.alive = false;
    node.hp = 0;
    rel.graphDirty = true;

    // E19: Mark any in-flight command traversing this relay (not yet passed) as severed,
    // keeping arrivalTick intact so it times out at expected arrival with RELAY LINK SEVERED.
    const queue = rel.commandQueue;
    for (let i = 0; i < queue.length; i++) {
      const cmd = queue[i];
      if (cmd.severed) continue;
      for (let h = cmd.currentHopIdx + 1; h < cmd.hops.length; h++) {
        if (cmd.hops[h] === nodeId) {
          // If it's an intermediate relay (or the target is a relay node that died)
          if (h < cmd.hops.length - 1 || node.kind === 'relay') {
            cmd.severed = true;
            cmd.severedNodeId = nodeId;
            break;
          }
        }
      }
    }

    // Mark active light rings tied to severed commands
    for (let i = 0; i < rel.lightRings.length; i++) {
      const r = rel.lightRings[i];
      for (let j = 0; j < queue.length; j++) {
        if (queue[j].id === r.cmdId && queue[j].severed) {
          r.severed = true;
          break;
        }
      }
    }

    this.logEvent('LAGRANGE RELAY DESTROYED');
    this._emitAudio('relay_severed', 0, 0, 0.85, nodeId, 0);
    return true;
  },

  _resolveSpaceTarget(cmd) {
    const sp = this.space;
    const rel = sp.relays;
    if (cmd.targetType === 'expedition') {
      const exps = rel.expeditions || [];
      for (let i = 0; i < exps.length; i++) {
        if (exps[i].id === cmd.targetEntityId) {
          return (exps[i].alive && exps[i].hasDirector !== false) ? exps[i] : null;
        }
      }
      return null;
    }
    if (cmd.targetType === 'relay') {
      const idx = findNodeIdxById(rel.nodes, cmd.targetEntityId);
      return (idx >= 0 && rel.nodes[idx].alive) ? rel.nodes[idx] : null;
    }
    if (cmd.targetType === 'patrol') {
      const routes = sp.patrols?.routes || [];
      for (let i = 0; i < routes.length; i++) {
        if (routes[i].id === cmd.targetEntityId) {
          return routes[i].alive !== false ? routes[i] : null;
        }
      }
      return null;
    }
    // Default: 'body' (E31: kinetic_rod impacts unconditionally at arrivalTick even if owner/director changed)
    const b = this.getSpaceBody(cmd.targetEntityId);
    if (cmd.action === 'o2s_kinetic_rod') return b || null;
    return (b && b.directorAlive !== false) ? b : null;
  },

  _applySpaceCommand(cmd, target) {
    if (!target) return;
    target.lastCommandId = cmd.id;
    target.lastAction = cmd.action;
    if (typeof cmd.action === 'string' && cmd.action.startsWith('o2s_')) {
      if (typeof this._executeO2SCommand === 'function') {
        this._executeO2SCommand(cmd, target);
      }
      return;
    }
    if (cmd.action === 'set_standing_order' && cmd.payload && typeof cmd.payload.order === 'string') {
      target.standingOrder = cmd.payload.order;
    } else if (cmd.action === 'build_mass_driver' && cmd.targetType === 'body') {
      if (typeof this.installMassDriver === 'function') {
        this.installMassDriver(target.id, 0);
      } else {
        target.hasMassDriver = true;
      }
    } else if (cmd.action === 'build_relay' && cmd.payload) {
      this.buildLagrangeRelay(cmd.payload.x, cmd.payload.y, 0, Boolean(cmd.payload.free));
    } else if (cmd.action === 'set_patrol_rule' && cmd.targetType === 'patrol' && cmd.payload) {
      const validRules = ['engage', 'escort', 'retreat'];
      if (validRules.includes(cmd.payload.standingRule)) {
        target.standingRule = cmd.payload.standingRule;
      }
    }
  },

  _tickSpaceRelays(dt) {
    const sp = this.space;
    if (!sp || !sp.unlocked || !sp.relays) return;
    const rel = sp.relays;
    const cfg = GAME.space.relay;
    const tickRateHz = GAME.space.tickRateHz || 10;
    const tickStep = 1 / tickRateHz;

    if (rel.nodes.length === 0 && sp.bodies && sp.bodies.length > 0) {
      this._initSpaceRelays(this.spaceTransition);
    }

    rel.tickAccum += dt;
    while (rel.tickAccum >= tickStep) {
      rel.tickAccum -= tickStep;
      rel.tick++;

      // Recompute Dijkstra on topology change or every 10 ticks (1.0 s)
      if (rel.graphDirty || (rel.tick - rel.lastRecomputeTick) >= cfg.recomputeIntervalTicks) {
        this.recomputeRelayGraph();
        this._recordBodyTelemetrySnapshots();
      }

      // E23: Autonomous standing orders heartbeat every 10 ticks for occluded player colonies
      if (rel.tick % 10 === 0 && sp.bodies) {
        const focusedId = sp.focusedPlanetId | 0;
        for (let i = 1; i < sp.bodies.length; i++) {
          const b = sp.bodies[i];
          if (b.occluded && b.owner === 0) {
            b.autonomousTicks = (b.autonomousTicks || 0) + 1;
            if (b.standingOrder === 'harvest' && b.remainingMass > 1) {
              const isFocused = (b.id === focusedId);
              const avail = isFocused ? Math.min(b.remainingMass, Math.max(0, this.remainingPlanetMass)) : b.remainingMass;
              const pulled = Math.min(avail, 2.5);
              if (pulled > 0) {
                b.remainingMass -= pulled;
                if (isFocused) {
                  this.remainingPlanetMass = Math.max(0, this.remainingPlanetMass - pulled);
                  b.remainingMass = this.remainingPlanetMass;
                }
                if (sp.planets && sp.planets[b.id]) sp.planets[b.id].remainingMass = b.remainingMass;
                this.resources.common += pulled;
                if (sp.ledger) sp.ledger.surfaceExtractedMass = (sp.ledger.surfaceExtractedMass || 0) + pulled;
              }
            }
          }
        }
      }

      // Advance intermediate hops & collect due commands
      _dueCmdsBuf.length = 0;
      const queue = rel.commandQueue;
      for (let i = 0; i < queue.length; i++) {
        const cmd = queue[i];
        while (
          !cmd.severed &&
          cmd.currentHopIdx < cmd.hopArrivalTicks.length - 1 &&
          rel.tick >= cmd.hopArrivalTicks[cmd.currentHopIdx]
        ) {
          cmd.currentHopIdx++;
          const fromId = cmd.hops[cmd.currentHopIdx];
          const toId = cmd.hops[cmd.currentHopIdx + 1];
          const nFrom = rel.nodes[findNodeIdxById(rel.nodes, fromId)];
          const nTo = rel.nodes[findNodeIdxById(rel.nodes, toId)];
          if (nFrom && nTo && nFrom.alive) {
            spawnLightRing(
              rel,
              nFrom,
              nTo,
              rel.tick,
              cmd.hopArrivalTicks[cmd.currentHopIdx],
              cmd.id,
              cmd.currentHopIdx
            );
          }
        }
        if (cmd.arrivalTick <= rel.tick) {
          _dueCmdsBuf.push(cmd);
        }
      }

      if (_dueCmdsBuf.length > 0) {
        // Deterministic tie-break: (arrivalTick, issueTick, id)
        _dueCmdsBuf.sort((a, b) =>
          (a.arrivalTick - b.arrivalTick) ||
          (a.issueTick - b.issueTick) ||
          (a.id - b.id)
        );

        for (let i = 0; i < _dueCmdsBuf.length; i++) {
          const cmd = _dueCmdsBuf[i];
          if (cmd.severed) {
            // E19: Mid-transit relay loss
            pushTelemetryNotice(rel, rel.tick, 'relay_severed', 'RELAY LINK SEVERED', cmd.severedNodeId, cmd.id);
            this.logEvent('RELAY LINK SEVERED');
            this._emitAudio('relay_severed', 0, 0, 0.8, cmd.id, 0);
            rel.lastResolved = { cmdId: cmd.id, status: 'severed', msg: 'RELAY LINK SEVERED', tick: rel.tick };
          } else {
            const target = this._resolveSpaceTarget(cmd);
            if (!target) {
              // E12: Target destroyed before light-lag arrival
              pushTelemetryNotice(rel, rel.tick, 'signal_unacknowledged', 'SIGNAL UNACKNOWLEDGED', cmd.targetNodeId, cmd.id);
              this.logEvent('SIGNAL UNACKNOWLEDGED');
              this._emitAudio('relay_severed', 0, 0, 0.5, cmd.id, 0);
              rel.lastResolved = { cmdId: cmd.id, status: 'unacknowledged', msg: 'SIGNAL UNACKNOWLEDGED', tick: rel.tick };
            } else {
              this._applySpaceCommand(cmd, target);
              rel.executedCount++;
              rel.lastResolved = { cmdId: cmd.id, status: 'executed', msg: 'COMMAND ACKNOWLEDGED', tick: rel.tick };
            }
          }
        }

        // In-place compaction of commandQueue
        let write = 0;
        for (let i = 0; i < queue.length; i++) {
          if (queue[i].arrivalTick > rel.tick) {
            queue[write++] = queue[i];
          }
        }
        queue.length = write;
      }
    }

    // Update expanding lightRings (swap-remove completed rings)
    const rings = rel.lightRings;
    const curTick = rel.tick + rel.tickAccum * tickRateHz;
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      const span = Math.max(1, r.endTick - r.startTick);
      const frac = (curTick - r.startTick) / span;
      if (frac >= 1.0) {
        rings[i] = rings[rings.length - 1];
        rings.pop();
      } else {
        r.radius = Math.max(0, frac) * r.maxRadius;
      }
    }
  }
};
