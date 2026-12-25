// One number and its cause: reads only view() (never world state or hidden fields) and returns at most 5 urgent lines plus readable recent events from the last 30 days.
import { NAMES } from './intel-data.js';
import { STEPS } from './eco-supply.js';

export const LIMIT = 5;
export const WINDOW = 30;
// sample urgency scores (higher shows first)
export const URGENCY = {
  revolt: 100,
  meet: 96,
  warComes: 94,
  empty: 95,
  supplyNow: 92,
  mutiny: 90,
  wantedHigh: 88,
  hunt: 86,
  demiHunt: 85,
  promiseNow: 84,
  moodBad: 82,
  warHostile: 80,
  gateShut: 79,
  supplySoon: 78,
  warFront: 76,
  leakHigh: 74,
  wanted: 72,
  rivalNow: 70,
  wreckNow: 68,
  moodLow: 65,
  promiseSoon: 64,
  ammoLow: 62,
  debtHigh: 60,
  paySoon: 58,
  debt: 56,
  supplyMid: 55,
  rival: 54,
  leak: 52,
  loyalty: 50,
  yardNow: 45,
  sign: 44,
  wreck: 42,
  dear: 20,
  promise: 40,
  questSoon: 38,
  yard: 22,
  supplyOk: 15,
};

export const DEAR = 2, WAR_GOODS = ['supplies', 'fuel', 'nevenite', 'food', 'gas', 'parts', 'plate']; // DEAR: a sample, so many times the usual price is worth a line. WAR_GOODS: what a war uses up. Ore, ice and salvage cost six times the usual price in nearly every port, so they say nothing
const WHO = { ...NAMES, pir: 'Pirates', free: 'Free port' };
const num = (n) => Math.round(n).toLocaleString('en-US');
const who = (f) => WHO[f] || f || 'unknown';
const placeOf = (v, id) => v?.map?.places?.[id]?.name || (id ? 'another place' : 'this area');
const cleanFactions = (t) => String(t ?? '')
  .replace(/\b(exu|spc|nmb|gfd|jsn|mma|cng|uic|asi|xft|pir)\b/g, (k) => who(k))
  .replace(/\by\d+\.[a-zA-Z0-9:,_-]+/g, 'open space');
const sameLine = (s) => String(s ?? '').trim();

const LOYAL_BAD = new Set(['torn', 'doubtful']);
const OBEY_BAD = new Set(['may not obey', 'will hardly obey']);
const SKIP_KEYS = new Set(['secret', 'feel']);

function safeCause(text, fallback) {
  const s = sameLine(cleanFactions(text));
  return s || fallback;
}

function debtItems(v) {
  const out = [];
  const L = v.leaders;
  const tolls = L?.tolls || {};
  const debts = L?.debts || {};
  for (const [f, d] of Object.entries(debts)) {
    if (d?.sum > 0) out.push({ id: `debt:leaders:${f}`, sum: d.sum, until: d.by ?? null, cause: safeCause(`Unpaid debt owed to ${who(f)}.`, 'Unpaid faction debt.') });
  }
  let tollSum = 0;
  for (const [f, d] of Object.entries(tolls)) {
    if (d?.sum > 0) {
      tollSum += d.sum;
      out.push({ id: `debt:toll:${f}`, sum: d.sum, until: d.by ?? null, cause: safeCause(`Unpaid gate tolls owed to ${who(f)}.`, 'Unpaid gate tolls.') });
    }
  }
  if (!tollSum && v.me?.owe > 0) {
    out.push({ id: 'debt:me:tolls', sum: v.me.owe, until: null, cause: 'Unpaid gate tolls owed at gates you passed.' });
  }
  if (v.rescue?.debt > 0) {
    const first = v.rescue.debts?.find((d) => d?.cr > 0);
    out.push({ id: 'debt:rescue', sum: v.rescue.debt, until: null, cause: first?.to ? `Unpaid rescue or tug fees owed to ${who(first.to)}.` : 'Unpaid rescue or tug fees.' });
  }
  if (v.supply?.debt > 0) {
    out.push({ id: 'debt:supply', sum: v.supply.debt, until: null, cause: 'Unpaid emergency resupply tug fees.' });
  }
  if (v.crew?.crew?.debt > 0) {
    out.push({ id: 'debt:crew', sum: v.crew.crew.debt, until: v.crew.crew.days != null ? v.day + v.crew.crew.days : null, cause: 'Unpaid wages owed to your crew.' });
  }
  return out;
}

// Events in the last `days` days that are already visible to the player, each with a readable cause.
export function recent(v, days = WINDOW) {
  if (!v || typeof v !== 'object') return [];
  const day = Number.isFinite(v.day) ? v.day : 0;
  const from = day - days;
  const out = [];
  const add = (id, d, source, says, cause) => {
    if (!Number.isFinite(d) || d < from || d > day) return;
    const text = safeCause(says, '');
    const why = safeCause(cause, '');
    if (!text || !why) return;
    out.push({ id, day: d, source, says: text, cause: why });
  };

  // Player fight log
  for (const [i, e] of (v.me?.log || []).entries()) {
    if (!e || e.secret) continue;
    const at = placeOf(v, e.at);
    const foe = e.foe || (e.f ? `${who(e.f)} ship` : 'a ship');
    const says = e.won === 0 ? `You won against ${foe}` : e.won === 1 ? `You lost to ${foe}` : `Fight with ${foe} ended`;
    const cause = e.why || `You engaged ${e.f ? who(e.f) : foe} at ${at} on day ${e.day}.`;
    add(`me:log:${i}:${e.day}`, e.day, 'me', says, cause);
  }

  // Crew news (payday, leaks, mood, departures, loyalty signs, hires, repairs)
  for (const [i, e] of (v.crew?.news || []).entries()) {
    if (!e || e.secret) continue;
    const msg = sameLine(e.say || e.text);
    if (!msg) continue;
    const cause = e.why || (
      /left the ship|went home/i.test(msg) ? 'Crew loyalty or unpaid wages pushed them to leave.' :
      /told .* what you kept/i.test(msg) ? 'Withheld information was shared by a loyal faction member.' :
      /payday/i.test(msg) ? 'The crew is paid at each dock.' :
      /mutiny/i.test(msg) ? 'Crew mood fell too low or wages went unpaid.' :
      /no money for the prisoners/i.test(msg) ? 'Your credits could not pay prisoner upkeep.' :
      /came aboard|comes on board/i.test(msg) ? 'New crew joined your ship.' :
      /repaired/i.test(msg) ? 'Your captain docked to repair hull wear.' :
      /prisoners/i.test(msg) ? 'Crew survivors were captured after a battle.' :
      `Recorded crew event on day ${e.day}.`
    );
    add(`crew:news:${i}:${e.day}`, e.day, 'crew', msg, cause);
  }

  // Leaders news (non-secret diplomacy / faction events)
  for (const [i, e] of (v.leaders?.news || []).entries()) {
    if (!e || e.secret) continue;
    const msg = sameLine(cleanFactions(e.text));
    if (!msg) continue;
    const cause = e.why || (
      e.kind === 'treaty' ? 'Faction leaders changed their treaty.' :
      e.kind === 'gone' ? 'Faction leadership changed.' :
      e.kind === 'fight' || e.kind === 'known' ? 'A battle report reached faction leaders.' :
      e.f ? `Reported from ${who(e.f)} on day ${e.d}.` : `Faction event on day ${e.d}.`
    );
    add(`leaders:news:${i}:${e.d}`, e.d, 'leaders', msg, cause);
  }

  // Kilo news (skip secret entries)
  for (const [i, e] of (v.kilo?.news || []).entries()) {
    if (!e || e.secret) continue;
    const msg = sameLine(cleanFactions(e.text || (e.f && e.what ? `${who(e.f)}: ${e.what}.` : '')));
    if (!msg) continue;
    add(`kilo:news:${i}:${e.day}`, e.day, 'kilo', msg, e.why || `Great structure update for ${who(e.f)}.`);
  }

  // Research news (skip secret entries)
  for (const [i, e] of (v.research?.news || []).entries()) {
    if (!e || e.secret) continue;
    const msg = sameLine(e.say || e.text);
    if (!msg) continue;
    const actor = e.f === 'me' ? 'Your laboratory' : who(e.f);
    add(`research:news:${i}:${e.day}`, e.day, 'research', `${actor}: ${msg}`, e.why || `${actor} finished a research step on day ${e.day}.`);
  }

  // Salvage news (single latest entry if it has a day or cause)
  if (v.salvage?.news && (v.salvage.news.why || v.salvage.news.kg)) {
    const s = v.salvage.news;
    const d = Number.isFinite(s.day) ? s.day : day;
    const says = s.kg ? `${num(Math.round(s.kg))} kg salvaged` : 'Salvage work updated';
    add(`salvage:news:${d}`, d, 'salvage', says, s.why || 'Latest salvage cut completed.');
  }

  return out.sort((a, b) => b.day - a.day || (a.id < b.id ? -1 : 1));
}

function addCandidate(list, urgency, entry) {
  if (!entry || !entry.id || !entry.says || !Number.isFinite(entry.number) || !entry.unit || !entry.cause) return;
  const says = sameLine(cleanFactions(entry.says));
  let cause = safeCause(entry.cause, 'See ship status for details.');
  if (cause === says) cause = 'See ship status for details.';
  const clean = {
    id: String(entry.id),
    says,
    number: entry.number,
    unit: String(entry.unit),
    cause,
    until: Number.isFinite(entry.until) ? entry.until : null,
    act: entry.act || null,
  };
  for (const k of SKIP_KEYS) delete clean[k];
  list.push({ urgency, entry: clean });
}

export function clear(v) {
  if (!v || typeof v !== 'object') return [];
  const day = Number.isFinite(v.day) ? v.day : 0;
  const items = [];
  const evs = recent(v, WINDOW);

  // 1. Supply
  const U = v.supply;
  if (U) {
    const makerMakes = (m, goodIds) => {
      if (!m || m.on || !m.why) return false;
      const out = m.out || (m.step ? STEPS[m.step]?.out : null);
      return !!(out && goodIds.some((g) => out[g] > 0));
    };
    if (U.empty?.length) {
      const GNAME = { supplies: 'water and air', food: 'food', gas: 'reactor gas', fuel: 'fuel', parts: 'spare parts', plate: 'plate', nevenite: 'nevenite', ore: 'ore', ice: 'ice', rare: 'rare metals', electronics: 'electronics', missiles: 'missiles', slugs: 'shots' };
      const names = U.empty.map((k) => GNAME[k] || k).join(', ');
      const stopped = (U.makers || []).find((m) => makerMakes(m, U.empty));
      const cause = stopped ? `${stopped.name} is stopped: ${stopped.why}` : `Empty: ${names}. Your ship is slow and weak until resupplied.`;
      addCandidate(items, URGENCY.empty, {
        id: 'supply:empty',
        says: `${U.empty.length === 1 ? '1 store is' : `${U.empty.length} stores are`} empty`,
        number: U.empty.length,
        unit: 'stores',
        cause,
        until: day,
        act: U.port ? { tab: 'ship', sys: 'supply', name: 'fill', o: {}, label: 'Fill all' } : { tab: 'ship', sys: 'supply', name: 'help', o: {}, label: 'Call a tug' },
      });
    } else if (U.stores?.length) {
      const low = [...U.stores].sort((a, b) => a.days - b.days || a.share - b.share)[0];
      const crewStore = low.id === 'supplies' || low.id === 'food';
      const crewEvt = crewStore ? evs.find((e) => e.source === 'crew' && /came aboard|comes on board|prisoners/i.test(e.says)) : null;
      const stopped = (U.makers || []).find((m) => makerMakes(m, [low.id]));
      const crewN = v.crew?.crew?.n ?? v.me?.ship?.crew;
      const daily = Number.isFinite(low.kg) && low.days > 0 ? Math.round(low.kg / low.days) : null;
      const cause = crewEvt
        ? `Because ${crewEvt.says.replace(/\.$/, '')} (day ${crewEvt.day}).`
        : stopped
          ? `${stopped.name} is stopped: ${stopped.why}`
          : daily != null && daily > 0
            ? `${low.name} is at ${Math.round(low.share * 100)}% of tank (about ${num(daily)} kg used each day${low.id === 'food' && crewN != null ? ` for ${crewN} ${crewN === 1 ? 'person' : 'people'}` : low.id === 'supplies' ? ' by the whole ship' : ''}).`
            : `${low.name} is at ${Math.round(low.share * 100)}% of tank at the current daily use rate.`;
      const urg = low.days <= 5 ? URGENCY.supplyNow : low.days <= 14 ? URGENCY.supplySoon : low.days <= 30 ? URGENCY.supplyMid : URGENCY.supplyOk;
      addCandidate(items, urg, {
        id: `supply:${low.id}`,
        says: `${low.days} ${low.days === 1 ? 'day' : 'days'} of ${low.name.toLowerCase()}`,
        number: low.days,
        unit: 'days',
        cause,
        until: day + low.days,
        act: U.port ? { tab: 'ship', sys: 'supply', name: 'fill', o: {}, label: 'Fill all' } : { tab: 'ship', sys: 'supply', name: 'help', o: {}, label: 'Call a tug' },
      });
    }
    for (const [k, label] of [['missiles', 'missiles'], ['slugs', 'shots']]) {
      const a = U.ammo?.[k];
      if (a && a.full > 0 && a.n / a.full < 0.25) {
        addCandidate(items, URGENCY.ammoLow, {
          id: `supply:ammo:${k}`,
          says: `${num(a.n)} ${label} left`,
          number: a.n,
          unit: label,
          cause: `${num(a.n)} of ${num(a.full)} ${label} remain on board.`,
          until: null,
          act: U.port ? { tab: 'ship', sys: 'supply', name: 'fill', o: {}, label: 'Fill all' } : null,
        });
      }
    }
  }

  // 2. Crew and loyalty
  const K = v.crew;
  if (K) {
    if (K.revolt) {
      const r = K.revolt;
      const cause = K.crew?.debt > 0
        ? `Because you owe ${num(K.crew.debt)} credits in unpaid crew pay.`
        : K.crew?.mood != null
          ? `Because crew mood fell to ${Math.round(K.crew.mood * 100)} of 100.`
          : 'Crew refused orders and took part of the ship.';
      addCandidate(items, URGENCY.revolt, {
        id: 'crew:revolt',
        says: `${r.name} leads ${r.rebels} rebels`,
        number: r.rebels,
        unit: 'rebels',
        cause,
        until: day,
        act: { tab: 'crew', sys: 'crew', name: 'answer', o: { how: 'talk' }, label: 'Answer mutiny' },
      });
    }
    const C = K.crew;
    if (C) {
      const moodPct = Math.round(C.mood * 100);
      if (C.mutiny > 0.2 || C.mood < 0.45) {
        const isShortPay = (txt) => {
          const m = /payday:\s*([\d,]+)\s+of\s+([\d,]+)/i.exec(txt);
          return m ? Number(m[1].replace(/,/g, '')) < Number(m[2].replace(/,/g, '')) : false;
        };
        const recentBad = evs.find((e) => e.source === 'crew' && (/left the ship|unpaid|mutiny|prisoners/i.test(e.says) || isShortPay(e.says)));
        const cause = C.debt > 0
          ? `Unpaid crew wages: ${num(C.debt)} credits owed.`
          : recentBad
            ? `${recentBad.says} (day ${recentBad.day}).`
            : C.mutiny > 0.2
              ? `Mutiny pressure is at ${Math.round(C.mutiny * 100)}%.`
              : `Crew mood is ${moodPct} of 100.`;
        addCandidate(items, C.mutiny >= 0.7 ? URGENCY.mutiny : C.mood < 0.3 ? URGENCY.moodBad : URGENCY.moodLow, {
          id: 'crew:mood',
          says: C.mutiny >= 0.5 ? `Mutiny risk at ${Math.round(C.mutiny * 100)}%` : `Crew mood at ${moodPct} of 100`,
          number: C.mutiny >= 0.5 ? Math.round(C.mutiny * 100) : moodPct,
          unit: C.mutiny >= 0.5 ? '%' : 'mood',
          cause,
          until: null,
          act: { tab: 'crew', sys: 'crew', name: C.due > 0 ? 'pay' : 'bonus', o: C.due > 0 ? {} : { credits: 5000 }, label: C.due > 0 ? 'Pay crew' : 'Open Crew' },
        });
      }
      if (C.due > 0 && C.days <= 30) {
        addCandidate(items, URGENCY.paySoon, {
          id: 'crew:pay',
          says: `${num(C.due)} credits due to crew`,
          number: C.due,
          unit: 'credits',
          cause: `A year without a dock: payday comes in ${C.days} ${C.days === 1 ? 'day' : 'days'}.`,
          until: day + C.days,
          act: { tab: 'crew', sys: 'crew', name: 'pay', o: {}, label: 'Pay crew' },
        });
      }
      // Crew loyalty warning (uses only visible loyal/sign fields; never secret traits)
      const P = C.people;
      if (P?.id?.length && P.loyal) {
        let bad = 0;
        let firstIdx = -1;
        for (let i = 0; i < P.id.length; i++) {
          if (LOYAL_BAD.has(P.loyal[i])) {
            bad++;
            if (firstIdx < 0) firstIdx = i;
          }
        }
        if (bad > 0) {
          const nm = P.name?.[firstIdx] || 'A crew member';
          const role = P.dept?.[firstIdx] || 'crew';
          const sign = P.sign?.[firstIdx];
          const fightEvt = evs.find((e) => e.source === 'me' && P.home?.[firstIdx] && e.cause.includes(who(P.home[firstIdx])));
          const cause = sign
            ? `${nm} (${role}) ${sign}.`
            : fightEvt
              ? `${fightEvt.says} on day ${fightEvt.day}.`
              : `${nm} (${role}) is ${P.loyal[firstIdx]} toward you.`;
          addCandidate(items, URGENCY.loyalty, {
            id: 'crew:loyalty',
            says: `${bad} ${bad === 1 ? 'person has' : 'people have'} low loyalty`,
            number: bad,
            unit: bad === 1 ? 'person' : 'people',
            cause,
            until: null,
            act: { tab: 'crew', label: 'Open Crew' },
          });
        }
      }
    }
    // Leak risk for withheld news (explicitly shown to player in view.crew.risk)
    const risks = Object.entries(K.risk || {}).filter(([, r]) => r && r.chance > 0).sort((a, b) => b[1].chance - a[1].chance);
    if (risks.length) {
      const [f, r] = risks[0];
      const pct = Math.round(r.chance * 100);
      const whoSays = r.who?.length ? r.who[0] : 'Your crew';
      addCandidate(items, r.chance >= 0.3 ? URGENCY.leakHigh : URGENCY.leak, {
        id: `crew:risk:${f}`,
        says: `${whoSays} may tell ${who(f)} (${pct}%)`,
        number: pct,
        unit: '%',
        cause: `${whoSays} knows withheld facts and favors ${who(f)}.`,
        until: null,
        act: { tab: 'crew', label: 'Open Crew' },
      });
    }
    // Captain obedience warning
    const shaky = (K.captains || []).find((c) => c && (OBEY_BAD.has(c.says) || c.mutiny > 0.2));
    if (shaky) {
      const pct = Math.round((shaky.mood ?? 0) * 100);
      const fightEvt = evs.find((e) => e.source === 'me' && e.won === 0);
      const cause = fightEvt
        ? `Captain ${shaky.name} ${shaky.says}; ${fightEvt.says} on day ${fightEvt.day}.`
        : `Captain ${shaky.name} ${shaky.says} (mood ${pct} of 100).`;
      addCandidate(items, URGENCY.loyalty + 2, {
        id: `crew:captain:${shaky.ship}`,
        says: `Captain ${shaky.name} ${shaky.says}`,
        number: pct,
        unit: 'mood',
        cause,
        until: null,
        act: { tab: 'crew', label: 'Open Crew' },
      });
    }
  }

  // 3. Debts (exact system book numbers; no double-counting me.owe with leaders.tolls)
  const debts = debtItems(v).sort((a, b) => {
    const au = a.until ?? Infinity;
    const bu = b.until ?? Infinity;
    return au - bu || b.sum - a.sum;
  });
  for (const d of debts.slice(0, 2)) {
    addCandidate(items, d.sum >= 10000 || (d.until != null && d.until - day <= 15) ? URGENCY.debtHigh : URGENCY.debt, {
      id: d.id,
      says: `${num(d.sum)} credits owed`,
      number: d.sum,
      unit: 'credits',
      cause: d.cause,
      until: d.until,
      act: d.id === 'debt:rescue' ? { tab: 'ship', sys: 'rescue', name: 'repay', o: {}, label: 'Pay debt' } : null,
    });
  }

  // 4. Law (bounties, hunts, Demiurge hunts, closed gates)
  const wanted = [...(v.pirates?.wanted || [])].sort((a, b) => b.sum - a.sum);
  if (wanted.length) {
    const q = wanted[0];
    addCandidate(items, q.sum >= 50000 ? URGENCY.wantedHigh : URGENCY.wanted, {
      id: `law:wanted:${q.f}`,
      says: `${who(q.f)} wants you (${num(q.sum)} credits)`,
      number: q.sum,
      unit: 'credits',
      cause: q.for?.length ? `Wanted for: ${q.for.join(', ')}.` : `Bounty posted by ${who(q.f)}.`,
      until: null,
      act: { tab: 'law', sys: 'pirates', name: 'pardon', o: { f: q.f }, label: 'Buy pardon' },
    });
  }
  if (v.leaders?.hunts?.length) {
    const h = v.leaders.hunts[0];
    addCandidate(items, URGENCY.hunt, {
      id: `law:hunt:${h.f}`,
      says: `${who(h.f)} hunts you`,
      number: v.leaders.hunts.length,
      unit: v.leaders.hunts.length === 1 ? 'faction' : 'factions',
      cause: h.how ? `Because of ${h.how}.` : `${who(h.f)} sent ships after you.`,
      until: null,
      act: { tab: 'people', label: 'Open Powers' },
    });
  }
  if (v.run?.hunters?.length) {
    const f = v.run.hunters[0];
    addCandidate(items, URGENCY.demiHunt, {
      id: `law:demi:${f}`,
      says: `${who(f)} hunts you for Demiurge tech`,
      number: v.run.hunters.length,
      unit: v.run.hunters.length === 1 ? 'faction' : 'factions',
      cause: 'Because you carry Demiurge technology that factions want.',
      until: null,
      act: { tab: 'search', label: 'Open Search' },
    });
  }
  if (v.me?.gate && !v.me.gate.ok) {
    const g = v.me.gate;
    const toll = g.high ?? g.toll ?? 0;
    addCandidate(items, URGENCY.gateShut, {
      id: 'law:gate',
      says: `${who(g.by)} closed the gate`,
      number: toll,
      unit: 'credits',
      cause: g.why || `${who(g.by)} denied you passage at this gate.`,
      until: null,
      act: null,
    });
  }

  // 5. War at your place
  const at = v.me?.at;
  if (v.me?.meet?.foe) {
    const m = v.me.meet;
    addCandidate(items, URGENCY.meet, {
      id: 'war:meet',
      says: `${m.name} stops you`,
      number: m.n || 1,
      unit: (m.n || 1) === 1 ? 'ship' : 'ships',
      cause: `${who(m.f)} hostile force blocked your ship at ${placeOf(v, m.at || at)}.`,
      until: day,
      act: null,
    });
  } else if (at && v.war?.front?.includes(at)) {
    const placeOwn = v.map?.places?.[at]?.own;
    const hereFactions = new Set((v.me?.here?.ships || []).filter((s) => !s.wreck && s.own).map((s) => s.own));
    const localWars = (v.war.wars || []).filter(([a, b]) => a === placeOwn || b === placeOwn || (hereFactions.has(a) && hereFactions.has(b)));
    const wars = localWars.length; // no war is known: the front itself is counted, and no war is invented
    addCandidate(items, URGENCY.warFront, {
      id: `war:front:${at}`,
      says: `Fighting at ${placeOf(v, at)}`,
      number: wars || 1,
      unit: !wars ? 'front' : wars === 1 ? 'war' : 'wars',
      cause: `${placeOf(v, at)} is an active war front right now.`,
      until: null,
      act: null,
    });
  } else if (at) {
    const own = v.map?.places?.[at]?.own;
    const st = own && v.me?.standing?.[own];
    if (own && st?.rel === 'war') {
      addCandidate(items, URGENCY.warHostile, {
        id: `war:hostile:${own}`,
        says: `${who(own)} is at war with you`,
        number: st.n,
        unit: 'standing',
        cause: `${placeOf(v, at)} belongs to ${who(own)} (standing ${st.n}).`,
        until: null,
        act: null,
      });
    }
  }

  // 6. Orders running out (promises, quests, rotting wrecks, yard jobs)
  const promises = [...(v.leaders?.promises || [])].filter((p) => Number.isFinite(p?.by)).sort((a, b) => a.by - b.by);
  if (promises.length) {
    const p = promises[0];
    const left = Math.max(0, p.by - day);
    const what = [p.do, p.not && `not ${p.not}`, p.to && who(p.to)].filter(Boolean).join(' ') || 'your agreement';
    addCandidate(items, left <= 5 ? URGENCY.promiseNow : left <= 15 ? URGENCY.promiseSoon : URGENCY.promise, {
      id: `order:promise:${p.f}`,
      says: `Promise to ${who(p.f)}: ${left} ${left === 1 ? 'day' : 'days'} left`,
      number: left,
      unit: 'days',
      cause: `You promised ${who(p.f)}: ${what}.`,
      until: p.by,
      act: { tab: 'people', label: 'Open Powers' },
    });
  }
  const timedQuest = (v.quests?.running || []).filter((q) => Number.isFinite(q?.due) && q.due > 0).sort((a, b) => a.due - b.due)[0];
  if (timedQuest) {
    const left = Math.max(0, timedQuest.due - day);
    addCandidate(items, left <= 7 ? URGENCY.promiseSoon : URGENCY.questSoon, {
      id: `order:quest:${timedQuest.key}`,
      says: `${timedQuest.title}: ${left} ${left === 1 ? 'day' : 'days'} left`,
      number: left,
      unit: 'days',
      cause: timedQuest.step || 'Active contract deadline is approaching.',
      until: timedQuest.due,
      act: { tab: 'work', label: 'Open Work' },
    });
  }
  const rots = Object.entries(v.me?.here?.rots || {}).filter(([, d]) => Number.isFinite(d)).sort((a, b) => a[1] - b[1]);
  if (rots.length) {
    const [sid, days] = rots[0];
    const wShip = (v.me?.here?.ships || []).find((s) => s.id === sid);
    const owner = wShip?.own;
    const isClaimed = !!(owner && owner !== 'free' && owner !== 'pir' && owner !== 'me');
    addCandidate(items, days <= 5 ? URGENCY.wreckNow : URGENCY.wreck, {
      id: `order:wreck:${sid}`,
      says: `Wreck breaks up in ${days} ${days === 1 ? 'day' : 'days'}`,
      number: days,
      unit: 'days',
      cause: isClaimed
        ? `${who(owner)} wreck is decaying at ${placeOf(v, at)}.`
        : owner === 'me'
          ? `Your wreck is decaying at ${placeOf(v, at)}.`
          : `Unclaimed salvage is decaying at ${placeOf(v, at)}.`,
      until: day + days,
      act: { tab: 'wrecks', label: 'Open Wrecks' },
    });
  }
  const jobs = [...(v.yard?.jobs || [])].filter((j) => Number.isFinite(j?.end)).sort((a, b) => a.end - b.end);
  if (jobs.length) {
    const j = jobs[0];
    const left = Math.max(0, j.end - day);
    addCandidate(items, left <= 3 ? URGENCY.yardNow : URGENCY.yard, {
      id: `order:yard:${j.at}`,
      says: `${j.what === 'refit' ? 'Ship refit' : 'New ship'} ready in ${left} ${left === 1 ? 'day' : 'days'}`,
      number: left,
      unit: 'days',
      cause: `Yard work is underway at ${placeOf(v, j.at)}.`,
      until: j.end,
      act: { tab: 'yard', label: 'Open Yard' },
    });
  }

  // 7. Rivals (real view.rivals shape: { list, scene, log }; never leak numeric feel values)
  const R = v.rivals;
  const openScene = R && !Array.isArray(R) && R.scene && typeof R.scene === 'object' && !Array.isArray(R.scene) ? R.scene : null;
  const rivalList = Array.isArray(R) ? R : Array.isArray(R?.list) ? R.list : Array.isArray(R?.seen) ? R.seen : [];
  const activeRival = rivalList.find((r) => r && (r.scene || r.waiting || r.why));
  if (openScene) {
    const label = openScene.name || 'A rival';
    const nChoices = Array.isArray(openScene.choices) ? openScene.choices.length : 1;
    const line = sameLine(openScene.line);
    const says = line ? `${label}: ${line}` : `${label} waits for your answer`;
    const cause = sameLine(openScene.why) || `Open encounter with ${label}.`;
    addCandidate(items, URGENCY.rivalNow, {
      id: `rival:scene:${openScene.id || label}`,
      says,
      number: nChoices,
      unit: nChoices === 1 ? 'choice' : 'choices',
      cause: cause === says ? `Open encounter with ${label}.` : cause,
      until: Number.isFinite(openScene.due) ? openScene.due : null,
      act: null,
    });
  } else if (activeRival) {
    const left = Number.isFinite(activeRival.due) ? Math.max(0, activeRival.due - day) : null;
    const label = activeRival.name || 'A rival';
    addCandidate(items, activeRival.scene || activeRival.waiting ? URGENCY.rivalNow : URGENCY.rival, {
      id: `rival:${activeRival.id || label}`,
      says: activeRival.says || `${label} remembers you`,
      number: left ?? rivalList.length,
      unit: left != null ? 'days' : rivalList.length === 1 ? 'rival' : 'rivals',
      cause: activeRival.why || `Past encounter with ${label}.`,
      until: Number.isFinite(activeRival.due) ? activeRival.due : null,
      act: null,
    });
  } else if (evs.some((e) => e.source === 'me' && /^You lost to /.test(e.says))) {
    const lost = evs.find((e) => e.source === 'me' && /^You lost to /.test(e.says));
    addCandidate(items, URGENCY.rival, {
      id: `rival:log:${lost.day}`,
      says: lost.says,
      number: Math.max(0, day - lost.day),
      unit: 'days',
      cause: lost.cause,
      until: null,
      act: null,
    });
  }

  // 8. Signs of the war and of people near you (signs.js), and what a shortage does to a price
  const signs = v.life?.signs || [], comes = signs.find((s) => s.kind === 'fleet' || (s.kind === 'raid' && s.foe)), other = signs.find((s) => s !== comes && s.kind !== 'convoy');
  const line = (id, urgency, s, says) => {
    const days = s.kind === 'fleet' ? s.days : Math.max(0, day - s.day);
    addCandidate(items, urgency, { id, says, number: days, unit: `${days === 1 ? 'day' : 'days'}${s.kind === 'fleet' ? '' : ' ago'}`, cause: `${s.says[0].toUpperCase()}${s.says.slice(1)}.`, until: null, act: null });
  };
  if (comes) line(`sign:comes:${comes.id}`, URGENCY.warComes, comes, comes.kind === 'fleet' ? 'Warships come to this port' : 'War over this port');
  if (other) line(`sign:near:${other.id}`, URGENCY.sign, other, 'Near you');
  const dear = (v.trade?.goods || []).filter((g) => WAR_GOODS.includes(g.id) && g.usual > 0 && g.price >= g.usual * DEAR).sort((a, b) => b.price / b.usual - a.price / a.usual)[0];
  if (dear) addCandidate(items, URGENCY.dear, { id: `price:${dear.id}`, says: `${dear.name}: a very high price here`, number: Math.round(dear.price), unit: 'credits', cause: `The usual price is ${num(dear.usual)} credits.`, until: null, act: null });

  return items
    .sort((a, b) => b.urgency - a.urgency || (a.entry.id < b.entry.id ? -1 : 1))
    .slice(0, LIMIT)
    .map((q) => q.entry);
}
