// The first order of the Union, "Nobody answered": from Relay Nine through four hexes to one hex with a wreck, and back to a rating and a reward. Pure: words and rules, plain data that can be saved. The plan: docs/tasks/westerlund-union.md, section 2
//   const m = start(person(c)); m.act(id) … m.state -> plain data; load(state) -> the same mission. m.view() -> { title, text: [], choices: [{ id, text, note, why }] } of the present place
//   m.hex() -> what the page of the hex needs; m.done(result) <- what happened there. m.stars() -> { order, learned, home }. The hex itself: hex-scene.js, the wreck: wreck-work.js, the fight: duel.js
import { PERSON, add } from './start-union.js'; import { PARTS } from './parts.js'; import { Map20, GOAL } from './union-map.js';
// the logs show what it does: when something hit it, when a curious captain stayed on it with every sensor, or after six turns near it
const shows = (x) => !!(x.hits || x.stayed || x.turns >= 6);
export const PAY = { base: 40000, star: 15000 }, HOURS = 3 /* sample: of one hex */, CHART = 2500 /* sample: credits for the chart of one hex */;
// how many parts of these kinds a design has. sample: three sensors are one good one, a hold takes 295 t
const count = (ship, ids) => (ship.design?.parts || []).filter(([id]) => ids.includes(id)).length;
const HAS = (m, id) => m.who.person.includes(id), num = (n) => Math.round(n).toLocaleString('en');
export const ORDER = {
  fight: { name: 'A ship of The Congress past the picket line', text: 'A ship of The Congress lies past the picket line and does not move on. It says that it waits for a vote. Make it leave. Long Patience went to look at it. They are late.', aim: 'Beat the ship of The Congress, or drive it away' },
  secure: { name: 'Rare metal from a rock', text: 'The yard has two drives without metal for them. There is a rock with thin veins, five hours past the picket line. Bring a sample that is worth a mine. Long Patience works near there. They do not answer.', aim: 'Bring rare metal from a rock' },
  explore: { name: 'A relay that went silent', text: 'A relay past the picket line went silent. Long Patience went to repair it, and now they are silent too. Go there. Listen first. Tell me what you see, and not what you think.', aim: 'Read the relay, and find out what happened to Long Patience' },
};
// the first four of the crew that the player meets. likes: the side of a character that they follow gladly
export const CREW = [{ name: 'Osei', job: 'pilot', likes: 'careful', yes: 'I have two children. I like the way you look at a map.', no: 'I fly what you say. I also say what I think.' }, { name: 'Brandt', job: 'gunner', likes: 'bold', yes: 'They told me that you do not wait. Good.', no: 'The gun is clean. Tell me when.' }, { name: 'Lindqvist', job: 'sensors', likes: 'curious', yes: 'You look at things. Finally one who does.', no: 'I hear a lot in the dark. Most of it is nothing.' }, { name: 'Mwangi', job: 'medic', likes: 'kind', yes: 'I asked for this ship when I heard your name.', no: 'Bring them home in the state in which I gave them to you.' }, { name: 'Castellan', job: 'mate', likes: 'disciplined', yes: 'Crew is on board, stores are on board, and nobody is late.', no: 'The crew is on board. Most of them were on time.' }, { name: 'Ruiz', job: 'marine', likes: 'ruthless', yes: 'You and I will not need many words.', no: 'If somebody comes through that door, I am behind it.' }];
export class Mission {
  constructor(state) { this.state = state; }
  get who() { return this.state.who; }
  get map() { return this.m20 ??= new Map20(this.state.seed, this.state.map); }
  say(text) { this.state.log.push({ t: this.state.t, text }); return text; }

  // ---- where the player is, and what is possible there
  view() {
    const s = this.state, w = this.who, O = ORDER[w.job], c = (id, text, note = '', why = '') => ({ id, text, note, why }); switch (s.at) {
      case 'relay': return { title: 'Relay Nine', who: 'Captain Harrow', text: [O.text, 'If you find a wreck, take what is on it. I allow it.', 'You leave with the next watch, in six hours. The escort is on the other side of the line, so you are alone.'], choices: [c('crew', 'Meet your crew'), ...(HAS(this, 'bold') ? [c('now', 'Leave now, and do not wait for the watch', 'Bold. Nobody out there expects you yet')] : [])] };
      case 'crew': return { title: `On board: ${w.ship.name}`, who: `${w.ship.people} people`, crew: this.crew(), text: [], choices: [c('undock', 'Undock')] };
      case 'way': { const M = this.map, n = M.left(), to = s.pick && M.near().includes(s.pick) ? s.pick : null; return { title: n ? `${n} ${n === 1 ? 'hex' : 'hexes'} to the place` : 'You are at the place', who: O.aim, map: true, text: [s.way ? s.last : 'The bright hex is next on the way to the place. Each hex takes three hours, and time passes only when you move. To go round, click another hex beside you.'], choices: n || to ? [c('listen', to ? 'Fly there and listen' : 'Fly on and listen', `${HOURS} hours. Nobody hears you`), c('scan', to ? 'Fly there and scan' : 'Fly on and scan', `${HOURS} hours. You see more, and everybody sees you`), ...(n ? [] : [c('enter', 'Go into the hex')])] : [c('enter', 'Go into the hex')] }; }
      case 'hex': return { title: 'The hex', who: O.aim, text: [], choices: [] };
      case 'tug': return { title: 'Nineteen hours later', who: 'A Union tug', text: ['Your ship drifts without light. Then somebody knocks on the hull from outside, in Union code.', 'The tug takes you home.'], choices: [c('home', 'Go home to Relay Nine')] };
      case 'ask': return { title: 'Relay Nine', who: 'Captain Harrow', text: [...(s.asked ? [s.last] : s.hex.xeno?.how === 'broken' ? ['Three ships met it before you. We found one of them.'] : ['Sit. I read your logs. I have three questions.']), this.question().text], choices: this.question().answers.map((a) => c(a.id, a.text)) };
      case 'pay': { const r = this.stars(), n = r.all; return { title: 'The rating', who: `${n} of 9 stars`, stars: r, text: [...(s.last ? [`Harrow: "${s.last}"`] : []), `${num(this.pay())} credits, and your standing with the Union goes from ${s.standing} to ${s.standing + Math.floor(n / 3)}.`, n < 4 ? 'You may take one of three things. They are not the best that the Union has.' : 'You may take one of three things.'], choices: this.rewards().map((q) => c(q.id, q.name, q.text)) }; }
      case 'end': { const N = ORDER[this.after()], j = this.after(), aim = j === 'explore' && s.hex.saved ? 'read the relay, and find out why it went silent' : N.aim[0].toLowerCase() + N.aim.slice(1), sum = [[w.money, 'when you began'], [s.hex.credits, 'from the wreck'], [this.pay(), 'for the order'], [s.charts || 0, 'for charts']].filter(([n]) => n > 0).map(([n, t]) => `${num(n)} ${t}`); return { title: 'The first order is done', who: O.name, stars: this.stars(), text: [`You have ${num(s.money)} credits${s.debt ? ` and a debt of ${num(s.debt)}` : ''}: ${[sum.slice(0, -1).join(', '), sum.at(-1)].filter(Boolean).join(' and ')}. Your standing with the Union is ${s.standing}.`, `Your reward: ${s.reward.name}. ${s.reward.now || ''}`, ...(s.extra || []), `Harrow has the next order for you: ${aim}.`], choices: [c('take', 'Take the order'), ...(w.mods.assembly && !s.swap ? [c('other', 'Ask the assembly for another order', 'Your name there still counts, once a month')] : []), c('refuse', 'Refuse it', 'Your standing with the Union goes down by 1'), c('again', 'A new game')] }; }
      default: return { title: s.next ? 'The next order is yours' : 'You refused the order', who: ORDER[this.after()].name, text: [s.next ? 'Your ship gets ready for it.' : `Harrow gives it to somebody else, and remembers it. Your standing with the Union is ${s.standing}.`, 'This is the end of the sandbox for now.'], choices: [c('again', 'A new game')] };
    }
  }
  act(id) {
    const s = this.state; if (s.at === 'way' && id.startsWith('hex:')) { const k = id.slice(4); if (k === s.map?.at && k === GOAL) return this.act('enter'); if (!this.map.near().includes(k)) return false; s.pick = s.pick === k ? null : k; return true; } const q = this.view().choices.find((c) => c.id === id); if (!q || q.why) return false; switch (s.at) {
      case 'relay': s.at = 'crew'; if (id === 'now') { s.early = true; this.say('You leave six hours before the plan.'); } else s.t += 360; return true;
      case 'crew': s.at = 'way'; s.map = this.map.s; this.say(`${this.who.ship.name} leaves Relay Nine.`); return true;
      case 'way': if (id === 'enter') { s.at = 'hex'; return true; } { const M = this.map, n = M.left(), g = M.go(s.pick && M.near().includes(s.pick) ? s.pick : M.next(), id === 'scan'); s.map = M.s; s.pick = null; s.way++; s.t += HOURS * 60; if (id === 'scan') s.scans++; s.last = [g.text, this.travel(id === 'scan', M.left(), n)].filter(Boolean).join(' '); } this.say(s.last); return true;
      case 'tug': s.at = 'ask'; return true;
      case 'ask': { const Q = this.question(), a = Q.answers.find((x) => x.id === id); s.last = a.true === false ? 'Your log says something else, Captain. I believe your log. That costs you one point of standing with the Union.' : a.back; if (a.true === false) s.standing--; s.asked++; if (s.asked >= 3) s.at = 'pay'; return true; }
      case 'pay': { const r = this.stars(); s.reward = { ...this.rewards().find((x) => x.id === id) }; s.reward.now = this.give(id, r.all < 4); s.money += this.pay(); s.standing += Math.floor(r.all / 3); s.extra = this.payday(r); s.at = 'end'; return true; }
      case 'end': if (id === 'again') return false; if (id === 'other') { s.swap = true; return true; } s.next = id === 'take'; if (!s.next) s.standing--; s.at = 'open'; return true;
      default: return false;
    }
  }
  // the Union always has an open order. It is of another kind than the first one
  after() { const next = { fight: 'secure', secure: 'explore', explore: 'fight' }, k = next[this.who.job]; return this.state.swap ? next[k] : k; }
  // what the past of the player does when the order is paid (start-union.js, GOOD and BAD)
  payday(r) {
    const s = this.state, w = s.who, m = w.mods, l = []; if (m.chart && s.scans) { const n = s.scans * CHART; s.money += (s.charts = n); l.push(`The survey buys your ${s.scans === 1 ? 'chart' : `${s.scans} charts`} of what you scanned: ${num(n)} credits.`); }
    if (m.prize && s.hex.raider === 'beaten') { const d = w.ship.design && add(w.ship.design, 'laser'); if (d) w.ship.design = d; else (s.hold ??= []).push('laser'); l.push(`You keep one whole module of the beaten ship: its ${PARTS.laser.name.toLowerCase()}. ${d ? 'It is on your ship now.' : 'It lies in the hold.'}`); }
    if (m.pressed) { const n = Math.min(w.ship.people - 4, r.home === 3 ? 0 : HAS(this, 'kind') ? 2 : 4); w.ship.people -= Math.max(0, n); l.push(n > 0 ? `It is payday, and your first crew did not choose you. ${n} of them go. ${w.ship.people} stay.` : 'It is payday. Your first crew did not choose you, and all of them stay: everybody came home.'); } return l;
  }
  // what a reward does at once: a module goes into the ship when there is a place for it, a person makes the crew better, a right has a last day
  give(id, low) {
    const s = this.state, w = s.who, ship = w.ship; if (id === 'right') { s.docks = Math.floor(s.t / 1440) + (low ? 30 : 90); return `It ends on day ${s.docks + 1}.`; }
    if (id === 'veteran') { ship.people++; const k = s.hex.saved ? 'engineering' : 'gunnery'; if (low) return `${ship.people} people are on board now.`; w.skills[k] = Math.min(5, w.skills[k] + 1); return `${k[0].toUpperCase()}${k.slice(1)} is ${w.skills[k]} now.`; }
    const part = { fight: 'rail', secure: 'cutter', explore: 'sensor' }[w.job], d = ship.design && add(ship.design, part); if (d) { ship.design = d; return `The yard has put it into ${ship.name}.`; } (s.hold ??= []).push(part); return `${ship.name} has no free place for it. It lies in the hold: ${PARTS[part].name.toLowerCase()}.`;
  }
  crew() { return CREW.slice(0, 6).map((p) => ({ name: p.name, job: p.job, text: HAS(this, p.likes) ? p.yes : p.no, glad: HAS(this, p.likes) })).sort((a, b) => b.glad - a.glad).slice(0, 4); }
  // what is told on the way: once at each distance from the place
  travel(scan, left, was) { const s = this.state; if (left >= was || left > 1 || s.told === left) return ''; s.told = left; return [
    s.scans > 1 ? 'You are at the place. Whoever is in this hex knows that somebody comes.' : 'You are at the place. Nobody called you on the way.',
    scan ? 'At the edge of the sensors there is a point. It is small, and it does not answer. For a second there were two.' : 'At the edge of the sensors there is a point. It is small and quiet. Lindqvist listens for a long time and says nothing.',
  ][left]; }
  // for far-hex.js
  hex() { const w = this.who, k = w.skills, m = w.mods; return { ship: w.ship, sensor: count(w.ship, ['sensor']) >= 3 ? 1 : 0, skill: k.science / 5, gain: m.listen || 1, scan: m.scan || 1, captain: k.captain, engineering: k.engineering, gunnery: k.gunnery / 5, diplomacy: k.diplomacy, person: w.person, room: Math.round((2.5e5 + (w.ship.id === 'ilmenite' ? 2 : count(w.ship, ['cargo', 'bay'])) * 2.95e5) * (m.room || 1)), work: (m.work || 1) * (1 + k.engineering * .04), job: w.job, seed: this.state.seed, early: !!this.state.early, loud: !!m.beacon || this.state.scans > 1, nododge: !!m.nododge, aim: ORDER[w.job].aim, intel: !!m.intel }; }
  done(r) { const s = this.state; if (s.at !== 'hex') return false; s.hex = { raider: 'none', metal: 0, log: false, looked: false, knocked: false, saved: 0, left: 0, hidden: 0, dead: 0, credits: 0, rare: [], xeno: null, ...r }; s.t += r.t || 0; s.money += s.hex.credits = Math.round(s.hex.credits * (1 + this.who.skills.trade * .05 + (this.who.mods.prize ? .05 : 0))); this.who.ship.people = Math.max(4, this.who.ship.people - s.hex.dead - s.hex.left); if (s.hex.xeno?.how === 'broken') { s.at = 'tug'; s.t += 19 * 60; } else s.at = 'ask'; const h = s.hex, x = h.xeno; for (const t of [{ beaten: 'You beat the ship of The Congress.', ran: 'The ship of The Congress goes.', lost: 'The ship of The Congress beats you.', avoided: 'You get away from the ship of The Congress.' }[h.raider], h.saved ? `${h.saved} people of Long Patience are on board.` : '', h.credits ? `The wreck gives ${num(h.credits)} credits.` : '', x ? 'Something without heat comes. Then you go home.' : 'You go home.']) if (t) this.say(t); return true; }

  // ---- what Harrow asks. true: false when the log says something else
  question() {
    const h = this.state.hex, x = h.xeno || {}; return [
      { text: 'What was it?', answers: [{ id: 'a', text: 'I do not know. It had no heat.', back: 'That is what the others said.' }, { id: 'b', text: 'A machine, and a large one.', back: 'You are careful with the word ship. Good.' }, { id: 'c', text: 'We saw nothing special.', true: !h.xeno, back: 'Then you were lucky.' }] },
      { text: 'Did you fire on it?', answers: [{ id: 'a', text: 'Yes.', true: !!x.shots, back: 'And it did not mind. Write down every hit.' }, { id: 'b', text: 'No.', true: !x.shots, back: 'Then it knows no more of us than before.' }] },
      { text: 'Is everybody home?', answers: [{ id: 'a', text: 'Everybody.', true: !h.left && !h.dead && (h.saved > 0 || !h.knocked), back: 'Tell them that I asked.' }, { id: 'b', text: 'No. Not everybody.', true: h.left > 0 || h.dead > 0 || h.hidden > 0 || !h.saved, back: 'I want the names. I write to the families myself.' }] },
    ][Math.min(2, this.state.asked)];
  }

  // ---- three stars for each of three things
  stars() {
    const h = this.state.hex, x = h.xeno || {}, job = this.who.job, order = job === 'fight' ? { beaten: 3, ran: 2, lost: 1, avoided: 1 }[h.raider] || 0 : job === 'secure' ? Math.min(3, h.metal ? 1 + h.metal : 0) : h.log + h.looked + (h.knocked || h.saved > 0);
    const learned = !!x.listened + !!x.scanned + shows(x), home = (h.saved ? 2 : 0) + (h.left || h.dead ? 0 : 1); return { order, learned, home, all: order + learned + home, why: { order: job === 'fight' ? { beaten: 'You beat the ship of The Congress', ran: 'You drove it away', lost: 'It beat you', avoided: 'You got away from it' }[h.raider] || 'You did not meet the ship of The Congress' : job === 'secure' ? (h.metal ? 'You brought rare metal' : 'You brought no metal') : [h.log && 'You read the relay', h.looked && 'you looked at the wreck', (h.knocked || h.saved > 0) && 'you found Long Patience'].filter(Boolean).join(', ') || 'You found nothing out', learned: ['You listened to it', 'You scanned it', 'Your logs show what it does'].filter((_, i) => [x.listened, x.scanned, shows(x)][i]).join(' · ') || 'Nobody listened to it, and nobody scanned it', home: `${h.saved ? `${h.saved} people of Long Patience` : 'Nobody of Long Patience'} · ${[h.dead ? `${h.dead} of yours died` : '', h.left ? `${h.left} of yours stayed out there` : ''].filter(Boolean).join(' · ') || 'all of yours'}${h.hidden ? ' · a machine waits at the wreck' : ''}` } };
  }
  pay() { return Math.round(((this.stars().order ? PAY.base : 0) /* no money for an order that was given up */ + PAY.star * this.stars().all) * (this.who.mods.reward || 1)); }
  rewards() {
    const low = this.stars().all < 4, h = this.state.hex, K = { fight: ['A heavy railgun of the Navy yards', 'A railgun of the Navy yards'], secure: ['A cutter of the Vane works, twice as quick', 'A cutter of the Vane works, used'], explore: ['A long ear: a sensor of the survey', 'A survey sensor, used'] }[this.who.job];
    return [{ id: 'module', name: K[+low], text: low ? 'It works. Somebody else had it before' : 'From a better maker than anything on your ship' }, h.saved ? { id: 'veteran', name: low ? 'Pike, cook of Long Patience' : 'Solberg, engineer of Long Patience', text: low ? 'Lived nineteen hours behind a door and still makes jokes' : 'Kept nine people alive for nineteen hours behind one door' } : { id: 'veteran', name: low ? 'Hale, a deckhand' : 'Okafor, a gunner with eleven years on the line', text: 'Asked to serve with you' }, { id: 'right', name: low ? '30 days of free docks' : '90 days of free docks', text: 'No fee and no bill for repairs at Union ports' }];
  }
}
export const start = (who, seed = 1 + Math.floor(Math.random() * 9999)) => new Mission({ v: 1, who, seed, at: 'relay', t: 0, way: 0, scans: 0, asked: 0, last: '', log: [], money: who.money, debt: who.debt, standing: 0, hex: null, reward: null });
// a saved mission. An old or damaged one gives null
export function load(s) { try { if (s?.v !== 1 || !s.who?.ok || !ORDER[s.who.job] || !Array.isArray(s.who.person) || !s.who.person.every((id) => PERSON.some((p) => p.id === id)) || !Array.isArray(s.log)) return null; const m = new Mission(s); m.view(); return m; } catch { return null; } }
