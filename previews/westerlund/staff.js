// The nine departments of a ship, who leads them, and what that is worth in a fight. Pure.
//   const crew = recruit(ship, 7);                       an average crew for this ship: it fights exactly like a ship without names
//   const b = aboard(ship, crew, player);                b.ship goes to new Battle([...]). Call it after armed() and before join() (shipdata.js), because both make a new list of people
//   after(crew, battle.sides[0].crew, b, { lost });      who died, who is wounded, who leads now
// Every number is a sample, if the line does not say who decided it
import { KINDS } from './crew.js';
import { Crew, KIND, DEPT, HAND, DEPUTY, LEADER, DEAD, GONE, hash, dice, need } from './people.js';

// name: for the screen. in: who does its work on a ship that is too small for it. from: crew number at which it opens, with: and with this on the ship already at the smaller number (the Maintainer: a small ship has three, a capital ship all nine)
// today: what a fight reads of it now. later: the place where battle.js can read its factor when the Maintainer wants more
export const DEPARTMENTS = {
  command: { name: 'Command', today: 'repairs at its station, defense against boarders', later: 'wit(): number and delay of the orders' },
  helm: { name: 'Helm', in: 'command', from: 20, today: 'the same', later: 'agile(): turn, roll and dodge' },
  gunnery: { name: 'Gunnery', today: 'time to aim, spread, reload of the flak', later: '' },
  engineering: { name: 'Engineering', today: 'repairs of reactor, drives and shield', later: 'cool() and loads(): heat, and the time to the jump' },
  control: { name: 'Damage control', in: 'engineering', from: 20, today: 'repairs where nobody stands', later: '' },
  sensors: { name: 'Sensors and signals', in: 'command', from: 100, with: ['sensor', 30], today: 'repairs at its station', later: 'eye in look(): what the ship sees' },
  medical: { name: 'Medical', in: 'command', from: 60, today: 'after the fight: who lives, and how fast they are well', later: '' },
  marines: { name: 'Marines', in: 'gunnery', from: 100, with: ['pods', 30], today: 'defense against boarders', later: 'send(): the strength of the own boarders' },
  deck: { name: 'Deck', in: 'engineering', from: 100, with: ['tool cargo', 20], today: 'experience from jobs', later: 'mining, cargo and fighters' },
};
const STATION = { bridge: 'command', gun: 'gunnery', missiles: 'gunnery', flak: 'gunnery', pd: 'gunnery', sand: 'gunnery', decoy: 'gunnery', sensor: 'sensors', tool: 'deck', cargo: 'deck', none: 'control' }; // every other station: Engineering
const BRIDGE = ['command', 'helm', 'command', 'sensors', 'command', 'helm', 'sensors', 'command'], RESERVE = { control: .4, marines: .3, medical: .1, deck: .2 };
export const open = (ship, n = ship.crew.length) => DEPT.filter((d) => { const D = DEPARTMENTS[d], [what, few] = D.with || []; return !D.in || n >= D.from || few && n >= few && (what === 'pods' ? ship.fit?.pods > 0 : ship.parts.some((q) => what.split(' ').includes(q.kind) && (what !== 'sensor' || q.seats))); });
const inside = (O, d) => (O.includes(d) ? d : DEPARTMENTS[d].in);
// the department of each place in ship.crew
export function berths(ship) {
  const O = open(ship), seat = {}, share = Object.entries(RESERVE).filter(([d]) => O.includes(d)), owe = share.map(() => 0);
  return ship.crew.map((c) => { if (c.at >= 0) { const kind = ship.parts[c.at].kind, k = seat[c.at] = (seat[c.at] ?? -1) + 1; return inside(O, kind === 'bridge' ? BRIDGE[k % BRIDGE.length] : STATION[kind] || 'engineering'); }
    if (!share.length) return 'engineering'; share.forEach(([, s], j) => { owe[j] += s; }); const j = owe.reduce((a, x, q) => (x > owe[a] + 1e-9 ? q : a), 0); owe[j] -= share.reduce((n, [, s]) => n + s, 0); return share[j][0]; });
}

// ---- how many people a leader can lead (the Maintainer: rank and skill set a number. Above it each extra person helps less, far above it the whole team gets worse. Deputies raise the number)
export const RANKS = ['Hand', 'Lead', 'Chief', 'Officer', 'Senior officer', 'Head'], SPAN = [2, 4, 8, 16, 40, 100], NEEDS = [1, 1, 3, 6, 10, 15]; // NEEDS: level for a rank on board. Who comes from a school has the rank already
export const spanOf = (rank, skill) => SPAN[rank] * (.4 + .2 * skill);               // skill 3 is 1
export const HALF = .5;                                                              // a deputy adds this share of the own span, and a leader can use as many deputies as the own rank
export const work = (x) => (x <= 1 ? x : x >= 3 ? 1 : x - (x - 1) ** 2 / 2);         // x: people / span. What the team gets done: most at x = 2, at 3 no more than at 1
export const ALONE = .25;                                                            // what a person still does whom nobody leads. Measured, 600 fights against the same ship: at .33 a crew wins 41% and loses 53%, at .2 21% and 74%, at .1 none
export const factor = (n, span) => { const x = n / span; return x <= 1 ? 1 : Math.max(ALONE, work(x) / x); };
// span of a list of people of one department. player: { rank, skill } when the player leads it: the leader is then the first deputy
export function reach(crew, list, player) {
  const by = (role) => list.filter((i) => crew.role[i] === role).map((i) => ({ rank: crew.rank[i], skill: crew.skill(i) })).sort((a, b) => spanOf(b.rank, b.skill) - spanOf(a.rank, a.skill)), l = [...(player ? [player] : []), ...by(LEADER), ...by(DEPUTY)];
  if (!l.length) return SPAN[0]; const [top, ...rest] = l; return spanOf(top.rank, top.skill) + rest.slice(0, top.rank).reduce((n, q) => n + HALF * spanOf(q.rank, q.skill), 0); // nobody leads: like a beginner
}
export const mayRise = (crew, i) => crew.fit(i) && crew.rank[i] < 5 && crew.level(i) >= NEEDS[crew.rank[i] + 1];
export const promote = (crew, i) => mayRise(crew, i) && !!++crew.rank[i];
export const appoint = (crew, i, role = LEADER) => { if (role === LEADER) crew.dept.forEach((d, j) => { if (d === crew.dept[i] && crew.role[j] === LEADER) crew.role[j] = DEPUTY; }); crew.role[i] = role; };
// a department without a leader who lives: the best deputy leads, else the best hand. Nobody gets a higher rank by it, so the team can be too large for them
export function succeed(crew) { DEPT.forEach((_, d) => { const l = [...crew.dept.keys()].filter((i) => crew.dept[i] === d && crew.out[i] >= 0); if (!l.length || l.some((i) => crew.role[i] === LEADER)) return; crew.role[l.reduce((a, b) => ((crew.cap(b) > 1) - (crew.cap(a) > 1) || crew.role[b] - crew.role[a] || crew.rank[b] - crew.rank[a] || crew.skill(b) - crew.skill(a) || crew.cap(b) - crew.cap(a)) > 0 ? b : a)] = LEADER; }); }

// a crew for this ship. level: mean level, spread: so many levels up or down by chance. Without them everybody is at level 1 and each leader has the rank for the team: the average crew
export function recruit(ship, seed = 1, { level = 1, spread = 0 } = {}) {
  const crew = new Crew(ship.fleet, seed), D = berths(ship), r = dice(hash(seed, 77)); ship.crew.forEach((c, j) => { const i = crew.add(c.kind, D[j]), l = level === 1 && !spread ? 1 : Math.max(1, Math.min(crew.cap(i), Math.round(level + (r() + r() - 1) * spread))); crew.xp[i] = Math.round(need(l)); });
  for (const d of new Set(D)) { const l = crew.dept.map((q, i) => i).filter((i) => DEPT[crew.dept[i]] === d).sort((a, b) => crew.skill(b) - crew.skill(a) || crew.cap(b) - crew.cap(a) || a - b) /* a robot leads only when nobody else can: it never rises */, n = l.length - 1; crew.role[l[0]] = LEADER;
    school: for (let rank = 1; rank <= 5; rank++) for (let k = n > 3 ? 1 : 0; k <= Math.min(rank, n); k++) { l.forEach((i, j) => { crew.rank[i] = !j ? rank : j <= k ? Math.max(1, rank - 1) : 0; crew.role[i] = !j ? LEADER : j <= k ? DEPUTY : HAND; }); if (reach(crew, l) >= n) break school; } }
  return crew;
}

// The ship with these people on it. Everybody goes to a place of the own department and kind, then of the own department; a station that is still empty takes somebody from the reserve. Who is not fit stays in bed
// Gives { ship, who: the person at each place of ship.crew, dept: where each works on this ship, team: { department: { n, span, factor } } }
export function aboard(ship, crew, player = null) {
  const O = open(ship), D = berths(ship), place = D.map(() => -1), free = new Set([...crew.out.keys()].filter((i) => crew.fit(i))), home = (i) => inside(O, DEPT[crew.dept[i]]), first = new Set(), rank = ship.crew.map((c) => (c.at < 0 ? 2 : first.has(c.at) ? 1 : (first.add(c.at), 0))), order = [...D.keys()].sort((a, b) => rank[a] - rank[b] || a - b);
  const fill = (ok) => { const todo = [...free]; for (const j of order) { if (place[j] >= 0) continue; const k = todo.findIndex((i) => ok(i, j)); if (k < 0) continue; place[j] = todo[k]; free.delete(todo[k]); todo.splice(k, 1); } };
  fill((i, j) => home(i) === D[j] && KIND[crew.kind[i]] === ship.crew[j].kind); fill((i, j) => home(i) === D[j]); fill((i, j) => KIND[crew.kind[i]] === ship.crew[j].kind); fill(() => true);
  for (const [n, j] of order.entries()) { if (rank[j] > 1) break; if (place[j] >= 0) continue; const from = order.findLast((q, k) => k > n && place[q] >= 0); if (from == null) break; /* the last place gives somebody: the reserve, then second seats, then the station that a captain fills last */ place[j] = place[from]; place[from] = -1; }
  const list = [...place.keys()].filter((j) => place[j] >= 0).map((j) => [place[j], ship.crew[j]]); for (const i of free) list.push([i, { at: -1, p: ship.citadel }]); // more people than places: they wait in the citadel
  const who = list.map(([i]) => i), dept = who.map(home), team = {}; for (const d of O) { const l = who.filter((_, k) => dept[k] === d), lead = player?.leads && inside(O, player.leads) === d ? player.lead(player.leads) : null /* a weak player in charge makes a large team worse: that is their choice */, n = Math.max(0, l.length - (lead ? 0 : 1)), span = reach(crew, l, lead); team[d] = { n, span, factor: factor(n, span) }; }
  const out = list.map(([i, c], k) => ({ ...c, kind: KIND[crew.kind[i]], skill: crew.skill(i), team: team[dept[k]].factor })), notable = who.map((i, k) => ({ name: crew.name(i), i: k })).filter((q) => crew.more[crew.born[who[q.i]]]?.notable); // ship.notable: whom No More Beyond boards for (branch westerlund-boarding). Nobody is notable until rare people exist
  return { ship: { ...ship, crew: out, ...(notable.length && { notable }) }, who, dept, team };
}

// ---- after the fight. The Maintainer: death is final, many are only wounded and come back
export const SAVED = .5, WARD = { hurt: [5, 15], down: [15, 45], saved: [40, 120] }; // SAVED: share of those who fell in the fight and are still alive when a medic comes, for an average medic. WARD: days in bed
export const DOSE = 100;                                                              // Gy, for a baseline human: above it nobody can help. The medicine of 2499: today 10 Gy is the end
// members: Side.crew of the battle. from: place of this ship in a joined group. lost: nothing = the ship is ours. 'left': who could act is in the pods. 'taken': who lives is a prisoner. 'destroyed': only who left before
export function after(crew, members, b, { from = 0, lost = '' } = {}) {
  if (b.done) throw new Error('This fight is counted already.'); b.done = true; const r = dice(hash(crew.seed, 1e6 + crew.fights++)), m = b.who.map((_, k) => members[from + k]), up = (q) => q.state === 'fit' || q.state === 'hurt' || q.state === 'down' && Number.isFinite(q.wake) && q.wake > 0, ward = b.dept.includes('medical') ? 'medical' : 'command', medics = b.who.filter((_, k) => b.dept[k] === ward && up(m[k])), care = lost || !medics.length ? .4 : Math.min(1.6, b.team[ward].factor * (.7 + .1 * Math.max(...medics.map((i) => crew.skill(i)))) * (ward === 'medical' ? 1 : .7)), out = { dead: [], wounded: [], gone: [] };
  const bed = ([a, z]) => Math.max(1, Math.round((a + (z - a) * r()) / care));
  if (lost === 'taken' || lost === 'destroyed') crew.out.forEach((d, i) => { if (d > 0) { out[lost === 'taken' ? 'gone' : 'dead'].push(i); crew.out[i] = lost === 'taken' ? GONE : DEAD; } }); // who was in bed is on the ship too
  b.who.forEach((i, k) => { const q = m[k], K = KINDS[q.kind], x = r(), set = (list, d) => { out[list].push(i); crew.out[i] = d; }; if (q.captive) return set('gone', GONE);
    if (lost === 'destroyed' || !K.hard && q.dose * (q.harm || 1) / K.flesh > DOSE) return set('dead', DEAD); if (q.state === 'dead' && (lost || x > SAVED * care)) return set('dead', DEAD); if (lost === 'taken') return set('gone', GONE); if (lost === 'left' && !up(q)) return set('dead', DEAD);
    if (q.state === 'dead') set('wounded', bed(WARD.saved)); else if (!up(q)) set('wounded', bed(WARD.down)); else if (q.state === 'hurt' || q.was === 'hurt' && q.state === 'down') set('wounded', bed(WARD.hurt)); });
  succeed(crew); return out;
}
