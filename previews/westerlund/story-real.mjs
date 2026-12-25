// A player who plays a whole campaign in the one world with the real travel: fuel, meetings, fights, a tow, work. Only acts and view(), as the screen does. No drawing.
//   real(bg, seed, most)  ->  { end, at, day, where, why }. end: null = it did not get there in `most` days
// By hand: node story-real.mjs cng.new:4 cng.old:4   (background:seed). Each must end, in one or two years
import { create, SYSTEMS } from './game-systems.js';
import story from './join-story.js';
import run from './join-run.js';
import leaders from './join-leaders.js';
import { way } from './game-map.js';
import { welcome } from './game-me.js';
import { random } from './quests.js';
export function real(bg, seed, most = 4000, each = null) { // each(g): called before each step, for a test that wants something to happen on the way
  const g = create({ seed, systems: [...SYSTEMS, run, story, leaders] }), r = random(`real/${bg}/${seed}`), my = () => g.w.sys.story.state; let led = 0; g.hear = (e) => { if (e.kind === 'office') led++; }; g.act('story', 'begin', { bg }); let why = [];
  for (let i = 0; i < 6000 && !my().end && g.w.day < most; i++) {
    each?.(g); const v = g.view();
    if (g.w.fight) { g.end({ won: 0, lost: [g.w.fight.sides[1][0]] }); continue; }
    if (v.pirates?.talk) { const l = v.pirates.talk.answers.filter((q) => q.ok), o = l[Math.floor(r() * l.length)]; g.act('pirates', 'answer', { do: o.do, claim: o.claim }); continue; }
    if (v.crew?.secrets) { const Q = v.crew.secrets; g.act('crew', 'hush', { f: Q.f, items: Q.items.map((q) => q.id), how: 'tell' }); continue; }
    if (v.life?.ask) { const l = v.life.ask.choices.filter((q) => q.ok); g.act('life', 'choose', { do: (l.find((q) => q.do === 'on') || l[0]).do }); continue; } // a question of the sensors or at a dock holds the trip until somebody answers
    if (v.me.meet) { if (v.me.meet.foe) g.act('me', 'fight'); else g.act('me', 'talk'); continue; }
    if (!g.w.me.ship) { g.act('rescue', 'wait'); continue; }
    if (g.w.me.at == null) { g.days(1); continue; }
    if (v.me.gate) { g.act('me', 'gate', { how: 'pay' }); continue; } // without money it is a debt
    if (v.me.trip) { const a = g.act('me', 'on'); if (!a.ok) g.days(1); continue; }
    const m = v.story.mission, to = m ? m.at : (v.run.leads.find((l) => l.thread === v.story.waits) || v.run.leads[0])?.at;
    if (to == null || to === g.w.me.at) { if (m) { const o = m.options.filter((q) => q.open); const a = g.act('story', 'end', m.battle ? { moments: m.battle.map(() => r() < .6) } : { choice: o[Math.floor(r() * o.length)]?.i }); if (!a.ok) { why.push(a.why); g.days(1); } } else g.act('run', 'search'); continue; }
    const a = g.act('me', 'go', { to }); if (a.ok) continue;
    const ship = v.me.ship, kg = Math.min(ship.tank - (ship.hold.nevenite || 0), 1e9), b = kg > 0 ? g.act('trade', 'buy', { good: 'nevenite', kg: Math.floor(Math.min(kg, (g.w.places[g.w.me.at]?.store?.nevenite || 0))) }) : { ok: false }; if (b.ok) continue;
    const needs = Math.ceil((way(g.w, g.w.ships[g.w.me.ship], to).kg || 0) * 1.05 - (ship.hold.nevenite || 0)); if (needs > 0 && g.act('trade', 'buy', { good: 'nevenite', kg: needs }).ok) continue; // no money for a full tank: enough for the way
    if (g.act('me', 'repair').ok) continue; if (g.act('rescue', 'tow', { to }).ok || g.act('rescue', 'tow').ok) continue;
    const near = Object.entries(v.me.ways || {}).filter(([p, q]) => q.can && welcome(g.w, p) /* a port that does not trade with the player has no fuel for it */).sort((x, y) => (g.w.places[y[0]].store?.nevenite || 0) - (g.w.places[x[0]].store?.nevenite || 0))[0]; if (near && (g.w.places[near[0]].store?.nevenite || 0) > 100 && g.act('me', 'go', { to: near[0] }).ok) continue;
    if (g.act('me', 'work').ok) { why.push(a.why + ' / ' + b.why); continue; } g.days(5);
  }
  return { led, office: g.ask('leaders', 'office', {})?.f ?? null, leads: my().leads, end: my().end, at: my().at, day: g.w.day, where: g.w.me.at, why: why.slice(-3) };
}
if (process.argv[1]?.endsWith('story-real.mjs')) for (const q of process.argv.slice(2)) { const [bg, s] = q.split(':'); const t = Date.now(); console.log(q, JSON.stringify(real(bg, +s)), Date.now() - t, 'ms'); }
