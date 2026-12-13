import { GAME } from '../catalog.js';
import { markAllM25FlowDirty } from './m25.js';
import { faultQuake } from './m4.js';

export const eventsMethods = {
  _pushFloater(x, y, text, color = '#7dd3fc') {
    if (!this.fxFloaters || this.fxFloaters.length > 24) return;
    this.fxFloaters.push({ x, y, text, color, ttl: 2.6, maxTtl: 2.6 });
  },

  _pushLimbAlert(x, y, color, label, kind, ttl = 8.0) {
    if (!this.limbAlerts || !Number.isFinite(x) || !Number.isFinite(y)) return;
    for (let k = 0; k < this.limbAlerts.length; k++) {
      const a = this.limbAlerts[k];
      if (a.kind === kind) {
        const dx = a.x - x, dy = a.y - y;
        if (dx * dx + dy * dy < 0.01) {
          a.x = x; a.y = y; a.label = label; a.ttl = Math.max(a.ttl, ttl);
          return;
        }
      }
    }
    if (this.limbAlerts.length >= 8) this.limbAlerts.shift();
    this.limbAlerts.push({ id: this._internal.limbAlertSeq++, x, y, color, label, kind, ttl });
  },

  _emitAudio(type, x = null, y = null, intensity = 1.0, meta = 0, minGapSec = 0) {
    if (!this.audioEvents) return;
    // Reserve top 8 slots (24..31) for rare high-priority events (minGapSec === 0)
    const cap = minGapSec > 0 ? 24 : 32;
    if (this.audioEvents.length >= cap) return;
    if (minGapSec > 0) {
      const last = this._internal.audioLastT[type];
      if (last !== undefined && (this.totalTime - last) < minGapSec) return;
      this._internal.audioLastT[type] = this.totalTime;
    }
    this.audioEvents.push({ type, x, y, intensity, meta });
  },

  drainAudioEvents() {
    if (!this.audioEvents || this.audioEvents.length === 0) return [];
    const out = this.audioEvents;
    this.audioEvents = [];
    return out;
  },

  logEvent(msg, x = null, y = null) {
    this.events.unshift({ t: Math.round(this.totalTime), msg, x, y });
    if (this.events.length > 18) this.events.length = 18;
  },

  // R51: an owned orbital rock claim gives the owner exclusive +50% extraction from that rock (flag-off: 1.0)
  _m25RockMult(o) {
    const eg = this.m25 && this.m25.enabled && this.m25.engines;
    return (eg && o < 8 && eg.rockOwner[o] === 0 && (this.windowNum | 0) < eg.rockClaimExpires[o]) ? 1.5 : 1.0;
  },

  _tickOrbitalNodes(dt) {
    if (!this.orbitalNodes || this.orbitalNodes.length === 0) return;
    const TWO_PI = Math.PI * 2;
    const anchors = this.bivouacs && this.bivouacs.length > 0 ? this.bivouacs : [{ x: 0, y: 0 }];
    const core = anchors[0];
    const orbitMult = this.mods.orbitMult || 1.0;

    for (let o = 0; o < this.orbitalNodes.length; o++) {
      const on = this.orbitalNodes[o];
      on.angle = (on.angle + on.speed * dt) % TWO_PI;
      const unlocked = on.isNearOrbit ? this.nearOrbitUnlocked : this.lowOrbitUnlocked;
      if (!unlocked || on.amount <= 0.05) {
        on.tethered = false;
        on.anchorX = core.x;
        on.anchorY = core.y;
        continue;
      }
      // Sub-orbital surface point matching spherical orbit projection
      let subWx = (on.angle / Math.PI) - 1.0;
      if (subWx > 1.0) subWx -= 2.0;
      else if (subWx < -1.0) subWx += 2.0;
      const subWy = Math.max(-0.82, Math.min(0.82, Math.sin(on.angle) * on.inclination * 0.85));

      const useM25Cone = Boolean(this.m25 && this.m25.enabled && GAME.m25x.orbitalCone);
      if (useM25Cone) {
        // R59: True 3D unit-sphere overhead pass cone with hysteresis
        const latScale = (Math.PI * 0.44) / 0.85;
        const rLon = subWx * Math.PI;
        const rLat = subWy * latScale;
        const rcLat = Math.cos(rLat);
        const rx = rcLat * Math.sin(rLon);
        const ry = Math.sin(rLat);
        const rz = rcLat * Math.cos(rLon);

        let bestAnchor = core;
        let bestDot = -2.0;
        for (let b = 0; b < anchors.length; b++) {
          const bv = anchors[b];
          const aLon = bv.x * Math.PI;
          const aLat = bv.y * latScale;
          const acLat = Math.cos(aLat);
          const dot = (acLat * Math.sin(aLon)) * rx + Math.sin(aLat) * ry + (acLat * Math.cos(aLon)) * rz;
          if (dot > bestDot) { bestDot = dot; bestAnchor = bv; }
        }
        on.anchorX = bestAnchor.x;
        on.anchorY = bestAnchor.y;
        on.overheadDot = bestDot;

        const cfg = GAME.m25Config;
        const lockDot = on.isNearOrbit ? cfg.orbitalNearLockDot : cfg.orbitalLowLockDot;
        const detachDot = on.isNearOrbit ? cfg.orbitalNearDetachDot : cfg.orbitalLowDetachDot;
        const nowTethered = on.tethered ? (bestDot >= detachDot) : (bestDot >= lockDot);
        on.tethered = nowTethered;
        on.acquiring = !nowTethered && bestDot >= (lockDot - cfg.orbitalPreLockBand);

        if (nowTethered) {
          const baseRate = (on.isNearOrbit ? (on.tier === 4 ? 0.08 : 0.22) : 0.28) * cfg.orbitalOverheadRateMult * this._m25RockMult(o);
          const pulled = Math.min(on.amount, baseRate * orbitMult * dt);
          on.amount -= pulled;
          const resId = GAME.resources[Math.min(4, on.tier)].id;
          this.resources[resId] += pulled;
          this.discoveredResources[resId] = true;
          this.windowTelemetry.harvested += pulled;
          if (this.m2?.convergence) this.m2.convergence.playerWindowMass += pulled;
          if (on.isNearOrbit && on.tier === 4 && this.m2) {
            this.m2.nearOrbitNeveniteThisWindow = (this.m2.nearOrbitNeveniteThisWindow || 0) + pulled;
          }
        }
        continue;
      }

      // Anchor to nearest player Core or Relay (with longitude wrap)
      let bestAnchor = core;
      let bestD2 = 1e9;
      for (let b = 0; b < anchors.length; b++) {
        const bv = anchors[b];
        let dl = subWx - bv.x;
        if (dl > 1.0) dl -= 2.0;
        else if (dl < -1.0) dl += 2.0;
        const dy = subWy - bv.y;
        const d2 = dl * dl + dy * dy;
        if (d2 < bestD2) { bestD2 = d2; bestAnchor = bv; }
      }
      on.anchorX = bestAnchor.x;
      on.anchorY = bestAnchor.y;

      // Lock mining tether when within line-of-sight horizon (dist <= 0.85 -> guarantees >= 1 rock tethered on unlock)
      if (bestD2 <= 0.7225) {
        on.tethered = true;
        const baseRate = (on.isNearOrbit ? (on.tier === 4 ? 0.08 : 0.22) : 0.28) * this._m25RockMult(o);
        const pulled = Math.min(on.amount, baseRate * orbitMult * dt);
        on.amount -= pulled;
        const resId = GAME.resources[Math.min(4, on.tier)].id;
        this.resources[resId] += pulled;
        this.discoveredResources[resId] = true;
        this.windowTelemetry.harvested += pulled;
        if (this.m2?.convergence) this.m2.convergence.playerWindowMass += pulled;
        if (on.isNearOrbit && on.tier === 4 && this.m2) {
          this.m2.nearOrbitNeveniteThisWindow = (this.m2.nearOrbitNeveniteThisWindow || 0) + pulled;
        }
      } else {
        on.tethered = false;
      }
    }
  },

  _tickWeather(dt) {
    const w = this.weather;
    if (w.solarStormTimer > 0) {
      w.solarStormTimer = Math.max(0, w.solarStormTimer - dt);
    } else {
      w.nextSolarStorm -= dt;
      if (w.nextSolarStorm <= 0) {
        w.solarStormTimer = 18.0;
        w.nextSolarStorm = (65 + this.rng.weather() * 45) / Math.max(0.2, this.config.stormRate);
        this._emitAudio('solar_storm', null, null, 1.0, 0, 0);
        this.logEvent('SOLAR STORM INCOMING · IMPROVISATION & ABERRATION SPIKE');
      }
    }
    if (w.localStorm.active) {
      w.localStorm.timer -= dt;
      w.localStorm.x += 0.015 * dt;
      // S5 R90 (M2.5 only): a steered storm also moves across its track (steerVy is never set flag-off)
      if (w.localStorm.steerVy) w.localStorm.y = Math.max(-0.8, Math.min(0.8, w.localStorm.y + w.localStorm.steerVy * dt));
      if (w.localStorm.timer <= 0) {
        w.localStorm.active = false;
        w.nextLocalStorm = (36 + this.rng.weather() * 28) / Math.max(0.2, this.config.stormRate);
      }
    } else {
      w.nextLocalStorm = (w.nextLocalStorm ?? (28 / Math.max(0.2, this.config.stormRate))) - dt;
      if (w.nextLocalStorm <= 0) {
        w.localStorm = { x: (this.rng.weather() - 0.5) * 1.2, y: (this.rng.weather() - 0.5) * 1.0, r: 0.18, kind: this.rng.weather() > 0.5 ? 'dust' : 'ion', active: true, timer: 22 };
      }
    }
    // R19 Deterministic Tectonic Quakes
    if (w.quake && w.quake.active) {
      w.quake.timer -= dt;
      if (w.quake.timer <= 0) {
        w.quake.active = false;
        w.quake.timer = 0;
      }
    } else {
      w.nextQuake = (w.nextQuake ?? (58 / Math.max(0.2, this.config.stormRate))) - dt;
      if (w.nextQuake <= 0) {
        this._triggerTectonicQuake();
      }
    }
  },

  _triggerTectonicQuake() {
    const w = this.weather;
    const core = this.bivouacs[0] || { x: 0, y: 0 };
    let qx = core.x, qy = core.y, found = false;

    // 24 attempts biased near player theater, then 24 global attempts — strictly passable dry land (0.02 <= h <= 0.44)
    for (let tries = 0; tries < 48; tries++) {
      let tx, ty;
      if (tries < 24) {
        const ang = this.rng.weather() * Math.PI * 2;
        const dist = 0.06 + this.rng.weather() * 0.28;
        tx = Math.max(-0.92, Math.min(0.92, core.x + Math.cos(ang) * dist));
        ty = Math.max(-0.78, Math.min(0.78, core.y + Math.sin(ang) * dist));
      } else {
        tx = -0.92 + this.rng.weather() * 1.84;
        ty = -0.78 + this.rng.weather() * 1.56;
      }
      if (this._isDryLandPos(tx, ty, 0.02, 0.44)) {
        qx = tx; qy = ty; found = true; break;
      }
    }

    const qRad = 0.11;
    const maxT = 4.5;
    w.quake = { active: true, x: qx, y: qy, r: qRad, timer: maxT, maxTimer: maxT };
    w.nextQuake = (70 + this.rng.weather() * 50) / Math.max(0.2, this.config.stormRate);
    if (!found) return;

    // R97: Under M4, replace mass-minting Tectonic Quake with mass-conserving Seeded Fault Quake (0 minted, severs crossing links)
    if (this.m4 && this.m4.enabled) {
      faultQuake(this, { seedFault: true });
      if (this.fxRipples) this.fxRipples.push({ x: qx, y: qy, r: 0.005, maxR: qRad, color: '#d8a657', ttl: 2.4, maxTtl: 2.4 });
      this._pushLimbAlert(qx, qy, '#d8a657', 'Fault Quake · Crust shifted', 'quake', 9.0);
      this._emitAudio('tectonic_quake', qx, qy, 1.0, 2, 0);
      this.logEvent('Fault quake shifted crust mass & severed crossing links', qx, qy);
      if (this.m25 && this.m25.enabled && GAME.m25x.flow) markAllM25FlowDirty(this);
      return;
    }

    // Spawn fresh Rare (tier 2) or Exotic (tier 3) vein on dry land and register in _nodeGrid (do NOT alter remainingPlanetMass!)
    const tier = (this.windowNum >= 2 && this.rng.weather() < 0.42) ? 3 : 2;
    if (this.nodes.length < 1400) {
      const baseAmt = (tier === 3 ? 1180 : 960) * this.config.richness;
      const size = +(1.05 + this.rng.weather() * 0.45).toFixed(2);
      const newId = this.nodes.length;
      this.nodes.push({
        id: newId, x: qx, y: qy, tier,
        amount: baseAmt * size,
        maxAmount: baseAmt * size,
        size,
        maxSlots: Math.max(5, Math.round(3.5 + size * 5.0)),
        chokepoint: true,
        owner: -1,
        contested: false,
        quakeSpawned: true
      });
      this._addNodeToGrid(newId);
    }

    // Visual shockwave & beacon pillar
    if (this.fxRipples) this.fxRipples.push({ x: qx, y: qy, r: 0.005, maxR: qRad, color: '#d8a657', ttl: 2.4, maxTtl: 2.4 });
    if (this.fxPillars) this.fxPillars.push({ x: qx, y: qy, color: tier === 3 ? '#b48fd8' : '#8ab5db', ttl: 3.4, maxTtl: 3.4 });

    // O(1) spatial-grid nudge of nearby ground probes — strictly clamped to passable _geoGrid (-0.05 <= h <= 0.48)!
    if (this._gridHead && this._geoGrid) {
      const gW = this._gridW, gH = this._gridH;
      const cgx = Math.max(0, Math.min(gW - 1, ((qx + 1.0) * 0.5 * gW) | 0));
      const cgy = Math.max(0, Math.min(gH - 1, ((qy + 0.85) / 1.70 * gH) | 0));
      const rCellsX = Math.ceil(qRad * 0.5 * gW) + 1;
      const rCellsY = Math.ceil((qRad / 1.70) * gH) + 1;
      const qRad2 = qRad * qRad;
      for (let oy = -rCellsY; oy <= rCellsY; oy++) {
        const gy = cgy + oy;
        if (gy < 0 || gy >= gH) continue;
        for (let ox = -rCellsX; ox <= rCellsX; ox++) {
          const gx = ((cgx + ox) % gW + gW) % gW;
          let j = this._gridHead[gy * gW + gx];
          while (j !== -1) {
            if (this.alive[j] && !this.isAerial[j] && !this.isReplete[j]) {
              const dx = this.px[j] - qx, dy = this.py[j] - qy;
              const d2 = dx * dx + dy * dy;
              if (d2 > 1e-8 && d2 < qRad2) {
                const d = Math.sqrt(d2);
                const push = (1 - d / qRad) * 0.012;
                const candX = Math.max(-0.95, Math.min(0.95, this.px[j] + (dx / d) * push));
                const candY = Math.max(-0.84, Math.min(0.84, this.py[j] + (dy / d) * push));
                const ch = this._geoGrid[this._geoIndex(candX, candY)];
                if (ch >= -0.05 && ch <= 0.48) {
                  this.px[j] = candX;
                  this.py[j] = candY;
                }
              }
            }
            j = this._gridNext[j];
          }
        }
      }
    }

    const rName = GAME.resources[tier].name;
    this._pushLimbAlert(qx, qy, '#d8a657', `Quake · ${rName} vein`, 'quake', 9.0);
    this._emitAudio('tectonic_quake', qx, qy, 1.0, tier, 0);
    this.logEvent(`Tectonic quake exposed ${rName} vein`, qx, qy);
    if (this.m25 && this.m25.enabled) {
      if (GAME.m25x.flow) markAllM25FlowDirty(this);
    }
  },

  _decayFxQueue(arr, dt) {
    if (!arr) return;
    for (let k = arr.length - 1; k >= 0; k--) {
      arr[k].ttl -= dt;
      if (arr[k].ttl <= 0) arr.splice(k, 1);
    }
  }
};
