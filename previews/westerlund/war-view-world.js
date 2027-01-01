// The true world of the game (game-core.js + all systems) in its own worker thread,
// serving real hourly asks.traffic({ system, hour, all }) day packs and war-join.js join/resolve hooks.
import { create, open } from './game-systems.js';
import { HULLS } from './intel-data.js';
import { joinBattle, applyResult } from './war-join.js';
import { systemInfo, foodSummary, dayStep, hoursFrom, placesOf, HOURS } from './war-view-traffic.js';

const MAX_CHECKPOINTS = 14;

export function world() {
  let g = null;
  let sys = 'y1';
  let showAll = true;
  const seenMeta = new Map();
  const checkpoints = new Map(); // absHour -> save JSON string
  const absH = (game = g) => game.w.day * HOURS + (game.w.hour || 0);

  const saveCheckpoint = (game = g) => {
    const h = absH(game);
    checkpoints.set(h, game.save());
    if (checkpoints.size > MAX_CHECKPOINTS) {
      const oldest = Math.min(...checkpoints.keys());
      checkpoints.delete(oldest);
    }
  };

  const rewindTo = (targetDay, targetHour) => {
    const targetAbs = targetDay * HOURS + targetHour;
    if (absH(g) === targetAbs) return true;
    let bestH = -1;
    for (const h of checkpoints.keys()) {
      if (h <= targetAbs && h > bestH) bestH = h;
    }
    if (bestH < 0) return false;
    g = open(checkpoints.get(bestH));
    while (absH(g) < targetAbs) {
      g.hour();
      if (g.w.fight) g.auto();
      if ((g.w.hour || 0) === 0) saveCheckpoint(g);
    }
    return absH(g) === targetAbs;
  };

  const playerSnapshot = () => {
    const id = g.w.me?.ship;
    const S = id && g.w.ships[id];
    if (!S || S.state === 'wreck') return null;
    return {
      id,
      hull: S.hull,
      own: S.own,
      faction: g.w.me?.faction || 'exu',
      name: S.name || HULLS[S.hull]?.name || S.hull,
      cls: S.cls ?? HULLS[S.hull]?.cls ?? 0,
      wear: Number((S.wear || 0).toFixed(4)),
      crew: S.crew || 0,
      mods: [...(S.mods || [])],
    };
  };

  const shipStates = (ids = []) => {
    const out = {};
    for (const id of ids) {
      const S = g.w.ships[id];
      if (!S) { out[id] = null; continue; }
      out[id] = {
        id,
        own: S.own,
        hull: S.hull,
        state: S.state,
        wear: Number((S.wear || 0).toFixed(4)),
        crew: S.crew || 0,
        at: S.at ?? null,
      };
    }
    return out;
  };

  return (msg = {}) => {
    const { cmd, seed, skip = 0, system = 'y1', all = true } = msg;

    if (seed != null && !cmd) {
      showAll = all;
      seenMeta.clear();
      checkpoints.clear();
      g = create({ seed });
      sys = g.w.systems[system] ? system : 'y1';
      for (let i = 0; i < skip; i++) {
        g.days(1);
        if (g.w.fight) g.auto();
      }
      saveCheckpoint(g);
      const init = systemInfo(g.w, sys);
      const pack = dayStep(g, sys, { all: showAll, includeZero: true, seenMeta, onDayStart: saveCheckpoint });
      return { init, pack };
    }

    if (!g) throw new Error('world not started');

    if (cmd === 'join') {
      const { battleId, day, hour } = msg;
      if (day != null && hour != null) {
        if (!rewindTo(day, hour)) {
          return { ok: false, why: 'Battle hour is no longer in checkpoint history.' };
        }
      }
      const snap = joinBattle(g, battleId);
      if (!snap) {
        return { ok: false, why: 'That battle has already ended.' };
      }
      // Keep an exact checkpoint right before join so cancel restores cleanly if needed
      return {
        ok: true,
        fight: snap,
        player: playerSnapshot(),
        day: g.w.day,
        hour: g.w.hour || 0,
      };
    }

    if (cmd === 'cancel') {
      const { battleId } = msg;
      const b = (g.w.sys?.war?.battles || []).find((q) => q.id === battleId);
      if (b) b.joined = false;
      seenMeta.clear();
      const nowH = absH(g);
      for (const h of [...checkpoints.keys()]) if (h > nowH) checkpoints.delete(h);
      saveCheckpoint(g);
      const rem = Math.max(HOURS, HOURS - (g.w.hour || 0));
      const pack = hoursFrom(g, sys, rem, { all: showAll, seenMeta, onDayStart: saveCheckpoint });
      return { ok: true, pack, places: placesOf(g.w, sys) };
    }

    if (cmd === 'resolve') {
      const { battleId, res, playerWear, playerLost = false, battleShipIds = [] } = msg;
      const applied = applyResult(g, battleId, res);
      if (!applied?.ok) {
        return { ok: false, why: applied?.why || 'Could not apply battle result.' };
      }
      // Carry over player's ship loss or surviving wear (never leave a destroyed ship fit)
      const meId = g.w.me?.ship;
      const meS = meId && g.w.ships[meId];
      if (meS && meS.state !== 'wreck' && !battleShipIds.includes(meId)) {
        if (playerLost) {
          g.x('me').lose(meId, 'a fight', { pods: true });
          g.drain();
        } else if (Number.isFinite(playerWear)) {
          const targetWear = Math.min(0.92, Math.max(meS.wear || 0, playerWear));
          const dw = targetWear - (meS.wear || 0);
          if (dw > 0.001) g.x('me').harm(meId, dw);
          g.drain();
        }
      }

      const nowH = absH(g);
      for (const h of [...checkpoints.keys()]) if (h > nowH) checkpoints.delete(h);
      saveCheckpoint(g);
      seenMeta.clear();

      const baseIds = battleShipIds.length ? battleShipIds : [...new Set([...(applied.lost || []), ...(applied.fled || []), ...(applied.taken || [])])];
      const ids = meId && !baseIds.includes(meId) ? [...baseIds, meId] : baseIds;
      const shipsAfter = shipStates(ids);
      const balance = g.balance();
      const rem = Math.max(HOURS, HOURS - (g.w.hour || 0));
      const pack = hoursFrom(g, sys, rem, { all: showAll, seenMeta, onDayStart: saveCheckpoint });
      return {
        ok: true,
        applied,
        pack,
        places: placesOf(g.w, sys),
        shipsAfter,
        player: playerSnapshot(),
        playerLost: !!playerLost,
        balance,
      };
    }

    if (cmd === 'inspect') {
      const { ids = [], day, hour } = msg;
      const saved = (day != null && hour != null && absH(g) !== day * HOURS + hour) ? g.save() : null;
      let target = g;
      if (saved) {
        const targetAbs = day * HOURS + hour;
        let bestH = -1;
        for (const h of checkpoints.keys()) if (h <= targetAbs && h > bestH) bestH = h;
        if (bestH >= 0) {
          target = open(checkpoints.get(bestH));
          while (absH(target) < targetAbs) {
            target.hour();
            if (target.w.fight) target.auto();
          }
        }
      }
      const outShips = {};
      for (const id of ids) {
        const S = target.w.ships[id];
        outShips[id] = S ? { id, own: S.own, hull: S.hull, state: S.state, wear: Number((S.wear || 0).toFixed(4)), crew: S.crew || 0, at: S.at ?? null } : null;
      }
      return {
        ok: true,
        day: target.w.day,
        hour: target.w.hour || 0,
        ships: outShips,
        battles: target.ask('war', 'battles', { system: sys }),
        balance: target.balance(),
      };
    }

    if (cmd === 'system') {
      const { system: nextSys } = msg;
      if (!g.w.systems[nextSys]) return { ok: false, why: 'Unknown system.' };
      sys = nextSys;
      seenMeta.clear();
      const init = systemInfo(g.w, sys);
      const pack = dayStep(g, sys, { all: showAll, includeZero: true, seenMeta, onDayStart: saveCheckpoint });
      return { ok: true, init, pack };
    }

    return { pack: dayStep(g, sys, { all: showAll, includeZero: false, seenMeta, onDayStart: saveCheckpoint }), food: foodSummary(g.w) };
  };
}

if (typeof document === 'undefined' && typeof self !== 'undefined' && typeof self.postMessage === 'function') {
  const run = world();
  self.onmessage = ({ data }) => {
    try {
      self.postMessage({ n: data.n, s: run(data) });
    } catch (e) {
      self.postMessage({ n: data.n, bad: String(e?.message || e) });
    }
  };
  self.postMessage({ n: 0 });
}
