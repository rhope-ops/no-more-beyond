// Plain-data bridge for joining a standing hex battle and handing its result back (Part 5).
// Pure: never loads any fight page, DOM, three.js, or external fight engine.
import { HULLS } from './intel-data.js';
import { fieldOf, content, parse, bodyOf, centre } from './game-hex.js';
import { where } from './war-way.js';

export const JOIN = {
  sideGap: 4000,       // sample: initial half-separation (m) between side 0 and side 1 at battle hex
  shipSpread: 600,     // sample: lateral spacing (m) between ships on the same side
  maxWear: .99,        // sample: upper clamp for surviving ship wear
};

const clip = (n, a, b) => Math.max(a, Math.min(b, n));

// Export a standing hex battle as 100% plain data: both sides, ship stats/wear/damaged parts/place/heading, and field.
export function exportFight(w, battleId) {
  const b = (w.sys?.war?.battles || []).find((q) => q.id === battleId);
  if (!b) return null;
  const P = parse(b.hex);
  const isOpen = P.b === 'o';
  const c = content(w, b.hex);
  const B = isOpen ? null : bodyOf(w, b.hex);
  const center = centre(w, b.hex);

  const field = {
    key: fieldOf(b.hex),
    hex: b.hex,
    system: P.y,
    body: P.b,
    isOpen,
    kind: c.kind,
    dust: isOpen ? 0 : (c.dust || 0),
    rocks: isOpen ? 0 : (c.rocks || 0),
    place: b.place || null,
    placeName: b.place ? (w.places[b.place]?.name || null) : null,
    bodyKind: B?.kind || null,
    bodyClass: B?.class ?? null,
    point: [center[0], 0, center[2]],
  };

  const sides = b.sides.map((list, sideIdx) => {
    const dir = sideIdx === 0 ? -1 : 1;
    const defaultHeading = sideIdx === 0 ? 0 : Math.PI;
    return list
      .filter((id) => w.ships[id] && w.ships[id].state !== 'wreck')
      .map((id, i) => {
        const S = w.ships[id];
        const info = where(w, id);
        const lateral = (i - (list.length - 1) / 2) * JOIN.shipSpread;
        const pt = info?.point
          ? [info.point[0] + dir * JOIN.sideGap * .25, 0, info.point[2] + lateral]
          : [center[0] + dir * JOIN.sideGap, 0, center[2] + lateral];
        const dmg = w.sys?.damage?.ships?.[id]?.parts || [];
        return {
          id,
          own: S.own,
          hull: S.hull,
          cls: HULLS[S.hull]?.cls ?? 0,
          name: S.name || HULLS[S.hull]?.name || S.hull,
          modules: [...(S.mods || [])],
          crew: S.crew || 0,
          wear: Number((S.wear || 0).toFixed(4)),
          hullShare: Number(clip(1 - (S.wear || 0), 0, 1).toFixed(4)),
          damaged: dmg.map(([part, hurt]) => [part, hurt]),
          hold: { ...(S.hold || {}) },
          place: pt,
          heading: info?.moving ? info.heading : defaultHeading,
          tags: [...(S.tags || [])],
        };
      });
  });

  return {
    id: b.id,
    hex: b.hex,
    place: b.place || null,
    at: b.at,
    day: w.day,
    hour: w.hour || 0,
    dur: b.dur,
    endH: b.endH,
    enRoute: !!b.enRoute,
    factions: [...b.factions],
    field,
    sides,
  };
}

// Apply a plain-data fight result (complete or partial mid-fight player exit) inside war's context.
export function resolveJoinedBattle(S, battleId, res = {}) {
  const { w, x, my } = S;
  const idx = (my.battles || []).findIndex((q) => q.id === battleId);
  if (idx < 0) return { ok: false, why: 'No standing battle with that id.' };
  const b = my.battles[idx];

  const allSet = new Set(b.sides.flat());
  const sideOf = (id) => (b.sides[0].includes(id) ? 0 : b.sides[1].includes(id) ? 1 : -1);
  const foeOf = (id) => {
    const k = sideOf(id);
    return k >= 0 ? (b.factions[1 - k] || null) : null;
  };

  const lostSet = new Set((res.lost || []).filter((id) => allSet.has(id)));
  const fledSet = new Set((res.fled || []).filter((id) => allSet.has(id) && !lostSet.has(id)));
  const takenSet = new Set((res.taken || []).filter((id) => allSet.has(id) && !lostSet.has(id)));
  const hurtMap = {};
  const deadMap = {};
  const shipsMeta = {};

  // 1. Apply wear / hurt from the played phase (delta hurt, or absolute state.wear)
  const stateWear = res.state?.wear || res.wear || {};
  for (const id of allSet) {
    const sh = w.ships[id];
    if (!sh || sh.state === 'wreck') continue;
    let dw = 0;
    if (res.hurt && Number.isFinite(res.hurt[id]) && res.hurt[id] > 0) {
      dw = res.hurt[id];
    } else if (Number.isFinite(stateWear[id]) && stateWear[id] > (sh.wear || 0)) {
      dw = stateWear[id] - (sh.wear || 0);
    }
    if (dw > 0) {
      const clamped = Math.min(dw, Math.max(0, JOIN.maxWear - (sh.wear || 0)));
      if (clamped > 1e-6) {
        x.harm(id, clamped);
        hurtMap[id] = Math.round(clamped * 1000) / 1000;
      }
    }
    if (res.dead && Number.isFinite(res.dead[id]) && res.dead[id] > 0) {
      const dCrew = Math.min(sh.crew || 0, Math.floor(res.dead[id]));
      if (dCrew > 0) {
        x.set(id, { crew: Math.max(0, (sh.crew || 0) - dCrew) });
        deadMap[id] = dCrew;
      }
    }
    if (res.damaged && Array.isArray(res.damaged[id])) {
      shipsMeta[id] = { damage: { parts: res.damaged[id].map(([p, h]) => [p, h]) } };
    }
  }

  // 2. Apply ships lost and taken during the played phase
  const preAppliedLost = [];
  for (const id of lostSet) {
    if (w.ships[id] && w.ships[id].state !== 'wreck') {
      x.lose(id, 'a fight', { by: foeOf(id), pods: true });
      preAppliedLost.push(id);
    }
  }
  const takenList = [];
  for (const id of takenSet) {
    const sh = w.ships[id], foe = foeOf(id);
    if (sh && sh.state !== 'wreck' && foe && sh.own !== foe) {
      x.give(id, foe, 'taken');
      takenList.push(id);
    }
  }

  // 3. Decide final outcome: if partial (player left mid-fight), resolve remaining live ships from their current state via clash()
  let finalEvent;
  if (res.partial) {
    const live = b.sides.map((l) => l.filter((id) => (
      w.ships[id]
      && w.ships[id].state === 'fit'
      && !lostSet.has(id)
      && !fledSet.has(id)
      && !takenSet.has(id)
    )));
    if (live[0].length && live[1].length) {
      const rem = S.clash ? S.clash(live, b.at, { ships: shipsMeta }) : x.clash(live, b.at);
      for (const id of rem.lost || []) lostSet.add(id);
      for (const id of rem.fled || []) fledSet.add(id);
      for (const [id, dw] of Object.entries(rem.hurt || {})) hurtMap[id] = Math.round(((hurtMap[id] || 0) + dw) * 1000) / 1000;
      finalEvent = {
        place: b.at,
        sides: b.sides.map((l) => [...l]),
        won: rem.won,
        lost: [...lostSet],
        hurt: hurtMap,
        fled: [...fledSet],
        taken: takenList,
        dead: deadMap,
        ships: shipsMeta,
        joined: true,
        partial: true,
      };
    } else {
      const won = live[0].length ? 0 : live[1].length ? 1 : (res.won ?? null);
      finalEvent = {
        place: b.at,
        sides: b.sides.map((l) => [...l]),
        won,
        lost: [...lostSet],
        hurt: hurtMap,
        fled: [...fledSet],
        taken: takenList,
        dead: deadMap,
        ships: shipsMeta,
        joined: true,
        partial: true,
      };
      x.say('fight.end', finalEvent);
    }
  } else {
    const won = res.won === 0 || res.won === 1 ? res.won : null;
    finalEvent = {
      place: b.at,
      sides: b.sides.map((l) => [...l]),
      won,
      lost: [...lostSet],
      hurt: hurtMap,
      fled: [...fledSet],
      taken: takenList,
      dead: deadMap,
      ships: shipsMeta,
      joined: true,
    };
    x.say('fight.end', finalEvent);
  }

  // 4. Remove standing battle, update fleets/loot/retreats, and resume surviving en-route ships
  my.battles.splice(idx, 1);
  my.count.battles = (my.count.battles || 0) + 1;
  my.count.joined = (my.count.joined || 0) + 1;
  if (b.enRoute) my.count.enRoute = (my.count.enRoute || 0) + 1;
  else my.count.station = (my.count.station || 0) + 1;

  const groups = b.groups.map((ids) => ids.map((id) => my.fleets[id]).filter(Boolean));
  S.applyFight(b.at, groups, b.sides, b.was, finalEvent, preAppliedLost, b);
  S.resumeAfterBattle(b, groups, finalEvent);

  return { ok: true, id: battleId, won: finalEvent.won, lost: finalEvent.lost, fled: finalEvent.fled, taken: finalEvent.taken, partial: !!res.partial };
}

// Convenience top-level helpers for callers holding a Game instance g (guard-safe via g.run)
export function joinBattle(g, battleId) {
  const sys = g.by.get('war');
  if (!sys?.joinStanding) return null;
  return g.run(sys, sys.joinStanding, battleId);
}

export function applyResult(g, battleId, res) {
  const sys = g.by.get('war');
  if (!sys?.resolveStanding) return { ok: false, why: 'No war system.' };
  const out = g.run(sys, sys.resolveStanding, battleId, res);
  g.drain();
  return out;
}
