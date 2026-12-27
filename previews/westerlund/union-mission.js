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
  fight: { name: 'A Congress ship past the picket line', text: 'There’s a Congress ship parked past the picket line, and it won’t move. Says it’s waiting on a vote. I’m not. Get rid of it. Long Patience went out for a look, and they’re overdue.', aim: 'Beat the Congress ship, or drive it off' },
  secure: { name: 'Rare metal from a rock', text: 'The yard’s got two drives it can’t finish, because nobody can get them the metal. There’s a rock with thin veins in it, five hours past the picket line. Bring me a sample worth digging a mine for. Long Patience is working out that way. They’ve stopped answering.', aim: 'Bring back rare metal' },
  explore: { name: 'The relay that went quiet', text: 'One of our relays past the picket line went quiet. Long Patience went out to fix it, and now they’re quiet too. Go take a look. Listen before you do anything else. Tell me what you see. Keep your theories.', aim: 'Read the relay, and find out what happened to Long Patience' },
};
// the first four of the crew that the player meets. likes: the side of a character that they follow gladly
export const CREW = [{ name: 'Osei', job: 'pilot', likes: 'careful', yes: 'I’ve got two kids at home. I saw how long you looked at that chart. Thank you.', no: 'I’ll fly it how you call it. I’ll also tell you when I don’t like it.' }, { name: 'Brandt', job: 'gunner', likes: 'bold', yes: 'Heard you don’t like waiting. Good.', no: 'Gun’s clean. Just say when.' }, { name: 'Lindqvist', job: 'sensors', likes: 'curious', yes: 'You actually look at things. Do you know how rare that is?', no: 'You hear all sorts out there in the dark. It’s nearly always nothing. Nearly.' }, { name: 'Mwangi', job: 'medic', likes: 'kind', yes: 'I put in for this ship when I heard it was yours.', no: 'Bring them back to me the way I gave them to you, please.' }, { name: 'Castellan', job: 'mate', likes: 'disciplined', yes: 'All hands aboard, stores aboard, nobody late. I could get used to this.', no: 'All hands aboard. Most of them on time.' }, { name: 'Ruiz', job: 'marine', likes: 'ruthless', yes: 'You and me, we won’t need a lot of words.', no: 'Anybody comes through that door, they meet me first.' }];
export class Mission {
  constructor(state) { this.state = state; }
  get who() { return this.state.who; }
  get map() { return this.m20 ??= new Map20(this.state.seed, this.state.map); }
  say(text) { this.state.log.push({ t: this.state.t, text }); return text; }

  // ---- where the player is, and what is possible there
  view() {
    const s = this.state, w = this.who, O = ORDER[w.job], c = (id, text, note = '', why = '') => ({ id, text, note, why }); switch (s.at) {
      case 'relay': return { title: 'Relay Nine', who: 'Captain Harrow', text: [O.text, 'If you find a wreck, whatever’s on it is yours. I’ll sign for it.', 'You go out with the next watch, six hours from now. The escort’s busy on the far side of the line, so you’re on your own.'], choices: [c('crew', 'Meet your crew'), ...(HAS(this, 'bold') ? [c('now', 'Leave now, don’t wait for the watch', 'Bold. Nobody out there’s expecting you yet')] : [])] };
      case 'crew': return { title: `Aboard ${w.ship.name}`, who: `${w.ship.people} crew`, crew: this.crew(), text: [], choices: [c('undock', 'Undock')] };
      case 'way': { const M = this.map, n = M.left(), to = s.pick && M.near().includes(s.pick) ? s.pick : null; return { title: n ? `${n} ${n === 1 ? 'hex' : 'hexes'} to go` : 'You’re here', who: O.aim, map: true, text: [s.way ? s.last : 'The bright hex is your quickest way there. Every hex costs you three hours, and the clock only runs while you’re moving. Want to go around? Click any hex next to you.'], choices: n || to ? [c('listen', to ? 'Fly there, listening' : 'Fly on, listening', `${HOURS} hours. Nobody hears you`), c('scan', to ? 'Fly there, scanning' : 'Fly on, scanning', `${HOURS} hours. You’ll see more, and everyone will see you`), ...(n ? [] : [c('enter', 'Go in')])] : [c('enter', 'Go in')] }; }
      case 'hex': return { title: 'The hex', who: O.aim, text: [], choices: [] };
      case 'tug': return { title: 'Nineteen hours later', who: 'A Union tug', text: ['You’ve been drifting with no power and no lights. Then somebody starts knocking on the hull. It’s Union code.', 'The tug tows you home.'], choices: [c('home', 'Go home to Relay Nine')] };
      case 'ask': return { title: 'Relay Nine', who: 'Captain Harrow', text: [...(s.asked ? [s.last] : s.hex.xeno?.how === 'broken' ? ['Three ships ran into it before you did. We found one of them.'] : ['Sit down. I’ve read your logs. Three questions.']), this.question().text], choices: this.question().answers.map((a) => c(a.id, a.text)) };
      case 'pay': { const r = this.stars(), n = r.all; return { title: 'How you did', who: `${n} of 9 stars`, stars: r, text: [...(s.last ? [`Harrow: "${s.last}"`] : []), `${this.pay() ? `That’s ${num(this.pay())} credits` : 'You don’t get paid for this one'}${n > 2 ? `, and your standing with the Union goes from ${s.standing} to ${s.standing + Math.floor(n / 3)}` : `. Your standing with the Union stays at ${s.standing}`}.`, n < 4 ? 'Pick one of these. It’s not the good stuff.' : 'Pick one of these.'], choices: this.rewards().map((q) => c(q.id, q.name, q.text)) }; }
      case 'end': { const N = ORDER[this.after()], j = this.after(), aim = j === 'explore' && s.hex.saved ? 'read the relay, and find out why it went silent' : N.aim[0].toLowerCase() + N.aim.slice(1), sum = [[w.money, 'to start with'], [s.hex.credits, 'from the wreck'], [this.pay(), 'for the order'], [s.charts || 0, 'for charts']].filter(([n]) => n > 0).map(([n, t]) => `${num(n)} ${t}`); return { title: 'First order done', who: O.name, stars: this.stars(), text: [`You’ve got ${num(s.money)} credits${s.debt ? `, and you owe ${num(s.debt)}` : ''}. That’s ${[sum.slice(0, -1).join(', '), sum.at(-1)].filter(Boolean).join(' and ')}. Your standing with the Union is ${s.standing}.`, `Your reward: ${s.reward.name}. ${s.reward.now || ''}`, ...(s.extra || []), `Harrow’s got the next order ready: ${aim}.`], choices: [c('take', 'Take it'), ...(w.mods.assembly && !s.swap ? [c('other', 'Ask the assembly for a different one', 'Your name still opens doors there, once a month')] : []), c('refuse', 'Turn it down', 'Costs you 1 standing with the Union'), c('again', 'New game')] }; }
      default: return { title: s.next ? 'The next order’s yours' : 'You turned it down', who: ORDER[this.after()].name, text: [s.next ? 'Your crew’s getting the ship ready.' : `Harrow gives it to somebody else, and won’t forget it. Your standing with the Union is ${s.standing}.`, 'That’s as far as the sandbox goes for now.'], choices: [c('again', 'New game')] };
    }
  }
  act(id) {
    const s = this.state; if (s.at === 'way' && id.startsWith('hex:')) { const k = id.slice(4); if (k === s.map?.at && k === GOAL) return this.act('enter'); if (!this.map.near().includes(k)) return false; s.pick = s.pick === k ? null : k; return true; } const q = this.view().choices.find((c) => c.id === id); if (!q || q.why) return false; switch (s.at) {
      case 'relay': s.at = 'crew'; if (id === 'now') { s.early = true; this.say('You leave six hours early.'); } else s.t += 360; return true;
      case 'crew': s.at = 'way'; s.map = this.map.s; this.say(`${this.who.ship.name} leaves Relay Nine.`); return true;
      case 'way': if (id === 'enter') { s.at = 'hex'; return true; } { const M = this.map, n = M.left(), g = M.go(s.pick && M.near().includes(s.pick) ? s.pick : M.next(), id === 'scan'); s.map = M.s; s.pick = null; s.way++; s.t += HOURS * 60; if (id === 'scan') s.scans++; s.last = [g.text, this.travel(id === 'scan', M.left(), n)].filter(Boolean).join(' '); } this.say(s.last); return true;
      case 'tug': s.at = 'ask'; return true;
      case 'ask': { const Q = this.question(), a = Q.answers.find((x) => x.id === id); s.last = a.true === false ? 'That’s not what your log says, Captain. I believe the log. That just cost you a point of standing.' : a.back; if (a.true === false) s.standing--; s.asked++; if (s.asked >= 3) s.at = 'pay'; return true; }
      case 'pay': { const r = this.stars(); s.reward = { ...this.rewards().find((x) => x.id === id) }; s.reward.now = this.give(id, r.all < 4); s.money += this.pay(); s.standing += Math.floor(r.all / 3); s.extra = this.payday(r); s.at = 'end'; return true; }
      case 'end': if (id === 'again') return false; if (id === 'other') { s.swap = true; return true; } s.next = id === 'take'; if (!s.next) s.standing--; s.at = 'open'; return true;
      default: return false;
    }
  }
  // the Union always has an open order. It is of another kind than the first one
  after() { const next = { fight: 'secure', secure: 'explore', explore: 'fight' }, k = next[this.who.job]; return this.state.swap ? next[k] : k; }
  // what the past of the player does when the order is paid (start-union.js, GOOD and BAD)
  payday(r) {
    const s = this.state, w = s.who, m = w.mods, l = []; if (m.chart && s.scans) { const n = s.scans * CHART; s.money += (s.charts = n); l.push(`The survey buys your ${s.scans === 1 ? 'chart' : `${s.scans} charts`} for ${num(n)} credits.`); }
    if (m.prize && s.hex.raider === 'beaten') { const d = w.ship.design && add(w.ship.design, 'laser'); if (d) w.ship.design = d; else (s.hold ??= []).push('laser'); l.push(`You get to keep one module off the ship you beat: its ${PARTS.laser.name.toLowerCase()}. ${d ? 'It’s on your ship now.' : 'It’s in the hold.'}`); }
    if (m.pressed) { const n = Math.min(w.ship.people - 4, r.home === 3 ? 0 : HAS(this, 'kind') ? 2 : 4); w.ship.people -= Math.max(0, n); l.push(n > 0 ? `It’s payday, and your first crew never asked to be here. ${n} of them ${n === 1 ? 'walks' : 'walk'}. ${w.ship.people} stay.` : 'It’s payday. Your first crew never asked to be here, and they all stay anyway. You brought everybody home.'); } return l;
  }
  // what a reward does at once: a module goes into the ship when there is a place for it, a person makes the crew better, a right has a last day
  give(id, low) {
    const s = this.state, w = s.who, ship = w.ship; if (id === 'right') { s.docks = Math.floor(s.t / 1440) + (low ? 30 : 90); return `Good until day ${s.docks + 1}.`; }
    if (id === 'veteran') { ship.people++; const k = s.hex.saved ? 'engineering' : 'gunnery'; if (low) return `That makes ${ship.people} of you.`; w.skills[k] = Math.min(5, w.skills[k] + 1); return `${k[0].toUpperCase()}${k.slice(1)} goes up to ${w.skills[k]}.`; }
    const part = { fight: 'rail', secure: 'cutter', explore: 'sensor' }[w.job], d = ship.design && add(ship.design, part); if (d) { ship.design = d; return `The yard’s already fitted it to ${ship.name}.`; } (s.hold ??= []).push(part); return `There’s no room for it on ${ship.name}, so it’s in the hold.`;
  }
  crew() { return CREW.slice(0, 6).map((p) => ({ name: p.name, job: p.job, text: HAS(this, p.likes) ? p.yes : p.no, glad: HAS(this, p.likes) })).sort((a, b) => b.glad - a.glad).slice(0, 4); }
  // what is told on the way: once at each distance from the place
  travel(scan, left, was) { const s = this.state; if (left >= was || left > 1 || s.told === left) return ''; s.told = left; return [
    s.scans > 1 ? 'You’re here. Whoever’s in this hex knows somebody’s coming.' : 'You’re here. Nobody called you on the way in.',
    scan ? 'There’s a dot right at the edge of your sensors. It’s small, and it won’t answer. For a second there were two.' : 'There’s a dot right at the edge of your sensors, small and quiet. Lindqvist listens to it for a long time and doesn’t say anything.',
  ][left]; }
  // for far-hex.js
  hex() { const w = this.who, k = w.skills, m = w.mods; return { ship: w.ship, sensor: count(w.ship, ['sensor']) >= 3 ? 1 : 0, skill: k.science / 5, gain: m.listen || 1, scan: m.scan || 1, captain: k.captain, engineering: k.engineering, gunnery: k.gunnery / 5, diplomacy: k.diplomacy, person: w.person, room: Math.round((2.5e5 + (w.ship.id === 'ilmenite' ? 2 : count(w.ship, ['cargo', 'bay'])) * 2.95e5) * (m.room || 1)), work: (m.work || 1) * (1 + k.engineering * .04), job: w.job, seed: this.state.seed, early: !!this.state.early, loud: !!m.beacon || this.state.scans > 1, nododge: !!m.nododge, aim: ORDER[w.job].aim, intel: !!m.intel }; }
  done(r) { const s = this.state; if (s.at !== 'hex') return false; s.hex = { raider: 'none', metal: 0, log: false, looked: false, knocked: false, saved: 0, left: 0, hidden: 0, dead: 0, credits: 0, rare: [], xeno: null, ...r }; s.t += r.t || 0; s.money += s.hex.credits = Math.round(s.hex.credits * (1 + this.who.skills.trade * .05 + (this.who.mods.prize ? .05 : 0))); this.who.ship.people = Math.max(4, this.who.ship.people - s.hex.dead - s.hex.left); if (s.hex.xeno?.how === 'broken') { s.at = 'tug'; s.t += 19 * 60; } else s.at = 'ask'; const h = s.hex, x = h.xeno; for (const t of [{ beaten: 'You beat the Congress ship.', ran: 'The Congress ship leaves.', lost: 'The Congress ship beats you.', avoided: 'You get away from the Congress ship.' }[h.raider], h.saved ? `${h.saved} people from Long Patience are aboard.` : '', h.credits ? `You make ${num(h.credits)} credits off the wreck.` : '', x ? 'Something with no heat shows up. Then you head home.' : 'You head home.']) if (t) this.say(t); return true; }

  // ---- what Harrow asks. true: false when the log says something else
  question() {
    const h = this.state.hex, x = h.xeno || {}; return [
      { text: 'What was it?', answers: [{ id: 'a', text: 'No idea. It had no heat.', back: 'That’s what the others said.' }, { id: 'b', text: 'Some kind of machine. A big one.', back: 'You didn’t call it a ship. Good. Neither do I.' }, { id: 'c', text: 'We didn’t see anything odd.', true: !h.xeno, back: 'Then you got lucky.' }] },
      { text: 'Did you shoot at it?', answers: [{ id: 'a', text: 'Yes.', true: !!x.shots, back: 'And it didn’t care. Write down every hit.' }, { id: 'b', text: 'No.', true: !x.shots, back: 'Good. Then it hasn’t learned anything new about us.' }] },
      { text: 'Did everybody make it home?', answers: [{ id: 'a', text: 'Everybody.', true: !h.left && !h.dead && (h.saved > 0 || !h.knocked), back: 'Tell them I asked.' }, { id: 'b', text: 'No. Not everybody.', true: h.left > 0 || h.dead > 0 || h.hidden > 0 || !h.saved, back: 'I’ll need their names. I write to the families myself.' }] },
    ][Math.min(2, this.state.asked)];
  }

  // ---- three stars for each of three things
  stars() {
    const h = this.state.hex, x = h.xeno || {}, job = this.who.job, order = job === 'fight' ? { beaten: 3, ran: 2, lost: 1, avoided: 1 }[h.raider] || 0 : job === 'secure' ? Math.min(3, h.metal ? 1 + h.metal : 0) : h.log + h.looked + (h.knocked || h.saved > 0);
    const learned = !!x.listened + !!x.scanned + shows(x), home = (h.saved ? 2 : 0) + (h.left || h.dead ? 0 : 1); return { order, learned, home, all: order + learned + home, why: { order: job === 'fight' ? { beaten: 'You beat the Congress ship', ran: 'You drove it off', lost: 'It beat you', avoided: 'You got away from it' }[h.raider] || 'You never met the Congress ship' : job === 'secure' ? (h.metal ? 'You brought back rare metal' : 'You didn’t bring any metal') : [h.log && 'you read the relay', h.looked && 'you looked the wreck over', (h.knocked || h.saved > 0) && 'you found Long Patience'].filter(Boolean).join(', ').replace(/^y/, 'Y') || 'You didn’t find anything out', learned: ['You listened to it', 'You scanned it', 'Your logs show what it can do'].filter((_, i) => [x.listened, x.scanned, shows(x)][i]).join(' · ') || 'Nobody listened to it or scanned it', home: `${h.saved ? `${h.saved} people from Long Patience` : 'Nobody from Long Patience'} · ${[h.dead ? `${h.dead} of yours died` : '', h.left ? `${h.left} of yours got left out there` : ''].filter(Boolean).join(' · ') || 'all of yours'}${h.hidden ? ' · a machine waits at the wreck' : ''}` } };
  }
  pay() { return Math.round(((this.stars().order ? PAY.base : 0) /* no money for an order that was given up */ + PAY.star * this.stars().all) * (this.who.mods.reward || 1)); }
  rewards() {
    const low = this.stars().all < 4, h = this.state.hex, K = { fight: ['A heavy railgun from the Navy yards', 'A railgun from the Navy yards'], secure: ['A Vane Works cutter, twice as fast', 'A Vane Works cutter, used'], explore: ['A long-range survey sensor', 'A survey sensor, used'] }[this.who.job];
    return [{ id: 'module', name: K[+low], text: low ? 'It works. Somebody else had it first' : 'Better made than anything you’ve got aboard' }, h.saved ? { id: 'veteran', name: low ? 'Pike, the cook from Long Patience' : 'Solberg, the engineer from Long Patience', text: low ? 'Nineteen hours behind a door and still cracking jokes' : 'Kept nine people alive for nineteen hours behind one door' } : { id: 'veteran', name: low ? 'Hale, a deckhand' : 'Okafor, a gunner with eleven years on the line', text: 'Asked to serve with you' }, { id: 'right', name: low ? '30 days of free docking' : '90 days of free docking', text: 'No fees and no repair bills in Union ports' }];
  }
}
export const start = (who, seed = 1 + Math.floor(Math.random() * 9999)) => new Mission({ v: 1, who, seed, at: 'relay', t: 0, way: 0, scans: 0, asked: 0, last: '', log: [], money: who.money, debt: who.debt, standing: 0, hex: null, reward: null });
// a saved mission. An old or damaged one gives null
export function load(s) { try { if (s?.v !== 1 || !s.who?.ok || !ORDER[s.who.job] || !Array.isArray(s.who.person) || !s.who.person.every((id) => PERSON.some((p) => p.id === id)) || !Array.isArray(s.log)) return null; const m = new Mission(s); m.view(); return m; } catch { return null; } }
