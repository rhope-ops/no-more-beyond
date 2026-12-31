// The nine departments of a ship, who leads them, and what that is worth in a fight. Pure.
//   const crew = recruit(ship, 7);                       an average crew for this ship: it fights exactly like a ship without names
//   const b = aboard(ship, crew, player);                b.ship goes to new Battle([...]). Call it after armed() and before join() (shipdata.js), because both make a new list of people
//   after(crew, battle.sides[0].crew, b, { lost });      who died, who is wounded, who leads now. Then earn() of deeds.js, and only then time goes on: worked() takes the dead off the list, and b.who is old
// Every number is a sample, if the line does not say who decided it
import { KINDS } from './crew.js';
import { Crew, KIND, DEPT, RARE, HAND, DEPUTY, LEADER, DEAD, GONE, hash, dice, need, GROW } from './people.js';
import { sumOf } from './traits.js'; import { effects, expertOf, LINE } from './perks.js'; import { heart, refuse, deed } from './loyal.js'; import { seats as beside } from './crew-mix.js'; import { sense } from './neven-mind.js';

// name: for the screen. in: who does its work on a ship that is too small for it. from: crew number at which it opens, with: and with this on the ship already at the smaller number (the Administrator: a small ship has three, a capital ship all nine)
// today: what a fight reads of it now. later: the place where battle.js can read its factor when the Administrator wants more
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

// ---- how many people a leader can lead (the Administrator: rank and skill set a number. Above it each extra person helps less, far above it the whole team gets worse. Deputies raise the number)
export const RANKS = ['Hand', 'Lead', 'Chief', 'Officer', 'Senior officer', 'Head'], SPAN = [2, 4, 8, 16, 40, 100], NEEDS = [1, 1, 3, 6, 10, 15]; // NEEDS: level for a rank on board. Who comes from a school has the rank already
export const spanOf = (rank, skill) => SPAN[rank] * (.4 + .2 * skill);               // skill 3 is 1
export const HALF = .5;                                                              // a deputy adds this share of the own span, and a leader can use as many deputies as the own rank
export const work = (x) => (x <= 1 ? x : x >= 3 ? 1 : x - (x - 1) ** 2 / 2);         // x: people / span. What the team gets done: most at x = 2, at 3 no more than at 1
export const ALONE = .25;                                                            // what a person still does whom nobody leads. Measured, 600 fights against the same ship: at .33 a crew wins 41% and loses 53%, at .2 21% and 74%, at .1 none
export const factor = (n, span) => { const x = n / span; return x <= 1 ? 1 : Math.max(ALONE, work(x) / x); };
const span1 = (q) => spanOf(q.rank, q.skill) * (q.x ?? 1);
// what the traits of a person change. Only in the crew of the player, and a robot has none
// seen: only the traits that show, for everything that the player can read outside of a fight
export const nature = (crew, i, seen = false) => (crew.own && KIND[crew.kind[i]] !== 'machine' ? sumOf(crew.id[i], seen ? crew.days[i] : undefined) : null);
// the perks that work now: those of the player, and that of each expert or legend who leads a department
export const perksOf = (crew, player) => (crew.own ? [...(player?.perks || []), ...[...crew.id.keys()].filter((i) => crew.role[i] === LEADER && crew.fit(i)).map((i) => crew.more[crew.id[i]]?.perk || (RARE[crew.rare[i]] === 'expert' ? expertOf(DEPT[crew.dept[i]], crew.id[i]) : null)).filter(Boolean)] : []);
export const SULLEN = 45, SLOW = .7; // under this mood people work slower, down to SLOW at 0
// mood and loyalty (loyal.js). foe: the faction of the other side in a fight
export const will = (crew, i, foe = null) => (!crew.own || KIND[crew.kind[i]] === 'machine' ? 1 : (crew.mood[i] >= SULLEN ? 1 : SLOW + (1 - SLOW) * crew.mood[i] / SULLEN) * heart(crew, i, foe));
export const HAND_MOST = 1.5; // no more than that, for any number of points
export const HANDS_ON = .1; // each step of the player in a line above the start makes its departments so much better. Measured, 300 even fights, wins to losses: skill 6 in four lines 62 to 32, with all 28 perks 66 to 24 (aim of the builder: about 65%)
// span of a list of people of one department. player: { rank, skill } when the player leads it: the leader is then the first deputy
export function reach(crew, list, player, more = 1, seen = false) {
  const by = (role) => list.filter((i) => crew.role[i] === role).map((i) => ({ rank: crew.rank[i], skill: crew.skill(i), x: nature(crew, i, seen)?.span ?? 1 })).sort((a, b) => span1(b) - span1(a)), l = [...(player ? [player] : []), ...by(LEADER), ...by(DEPUTY)];
  if (!l.length) return SPAN[0]; const [top, ...rest] = l; return more * (span1(top) + rest.slice(0, top.rank).reduce((n, q) => n + HALF * span1(q), 0)); // nobody leads: like a beginner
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
// posts: { person id: [key of a part, day] } that the player gave (join-crew.js). Without them everything is as it was
// what the ship can do alone in a fight, 0 to 1: half from the Command of the captain (2 at the start, 6 for a master), half from what the crew has learned. A robot never learns. For led() in battle.js
export const lead = (crew, player) => { const l = [...crew.id.keys()].filter((i) => crew.fit(i)), n = l.reduce((t, i) => { const cap = GROW[KIND[crew.kind[i]]].cap; return t + (cap > 1 ? Math.min(1, (crew.level(i) - 1) / (cap - 1)) : 0); }, 0) / Math.max(1, l.length), c = Math.min(1, Math.max(0, ((player?.skill('command') ?? 2) - 2) / 4)); return Math.round((c + n) * 500) / 1000; };
// foe: the faction of the enemy. Who refuses to fight against their own people stays in the citadel (refuse() in loyal.js)
export function aboard(ship, crew, player = null, posts = null, foe = null) {
  if (ship.staffed) throw new Error('These people are on this ship already: give aboard() the ship without them.');
  const E = crew.own ? effects(perksOf(crew, player)) : null, O = open(ship), D = berths(ship), place = D.map(() => -1), free = new Set([...crew.out.keys()].filter((i) => crew.fit(i))), home = (i) => inside(O, DEPT[crew.dept[i]]), first = new Set(), rank = ship.crew.map((c) => (c.at < 0 ? 2 : first.has(c.at) ? 1 : (first.add(c.at), 0))), order = [...D.keys()].sort((a, b) => rank[a] - rank[b] || a - b);
  const fill = (ok) => { const todo = [...free]; for (const j of order) { if (place[j] >= 0) continue; const k = todo.findIndex((i) => ok(i, j)); if (k < 0) continue; place[j] = todo[k]; free.delete(todo[k]); todo.splice(k, 1); } };
  const idle = refuse(crew, foe); for (const i of idle) free.delete(i);
  const aside = [], fixed = new Set(); if (posts) for (const i of [...free]) { const key = posts[crew.id[i]]?.[0], n = key ? ship.parts.findIndex((q) => q.key === key && q.kind !== 'none') : -1; if (n < 0) continue; free.delete(i); const j = order.find((q) => place[q] < 0 && ship.crew[q].at === n); if (j == null) aside.push(i); else { place[j] = i; fixed.add(j); } } // a part without a free station: they stand by in the citadel
  fill((i, j) => home(i) === D[j] && KIND[crew.kind[i]] === ship.crew[j].kind); fill((i, j) => home(i) === D[j]); fill((i, j) => KIND[crew.kind[i]] === ship.crew[j].kind); fill(() => true);
  for (const [n, j] of order.entries()) { if (rank[j] > 1) break; if (place[j] >= 0) continue; if (aside.length && rank[j] === 0) { place[j] = aside.shift(); continue; } const from = order.findLast((q, k) => k > n && place[q] >= 0 && !fixed.has(q)) ?? (ship.parts[ship.crew[j].at]?.kind === 'bridge' ? order.findLast((q, k) => k > n && place[q] >= 0) : null); /* a post of the player holds, only an empty bridge takes everybody */ if (from == null) break; /* the last place gives somebody: the reserve, then second seats, then the station that a captain fills last */ place[j] = place[from]; place[from] = -1; }
  for (const j of order) if (rank[j] === 0 && place[j] < 0 && idle.length) place[j] = idle.pop(); // nobody lets the ship die for it: the last hand at a station works
  const list = [...place.keys()].filter((j) => place[j] >= 0).map((j) => [place[j], ship.crew[j]]); for (const i of [...free, ...aside, ...idle]) list.push([i, { at: -1, p: ship.citadel }]); // more people than places: they wait in the citadel
  const special = ([i]) => crew.own && crew.rare[i] > 1 || !!crew.more[crew.id[i]]?.special; list.sort((a, b) => special(a) - special(b)); const plain = list.filter((q) => !special(q)).length; // experts, legends and a mind of the Demiurges stand in ship.notable and not in ship.crew: No More Beyond boards for them. muster() puts them behind the others, so who, dept and the members of the battle have one order
  const M = crew.own ? beside(ship, crew, list) : null, mate = (i) => M?.get(i) ?? 1, who = list.map(([i]) => i), dept = who.map(home), team = {}; for (const d of O) { const l = who.filter((_, k) => dept[k] === d), lead = player?.leads && inside(O, player.leads) === d ? player.lead(player.leads) : null /* a weak player in charge makes a large team worse: that is their choice */, n = Math.max(0, l.length - (lead ? 0 : 1)), span = reach(crew, l, lead, (E?.span[d] || 1) * (E?.span.all || 1)), mood = l.length ? l.reduce((s, i) => s + will(crew, i, foe) * mate(i), 0) / l.length : 1; team[d] = { n, span, factor: factor(n, span) * (E && player ? Math.min(HAND_MOST, 1 + HANDS_ON * (player.skill(LINE[d]) - 2)) : 1), mood }; }
  const out = list.map(([i, c], k) => ({ ...c, kind: KIND[crew.kind[i]], skill: E ? able(crew, i, dept[k], E) : crew.skill(i), team: team[dept[k]].factor * will(crew, i, foe) * mate(i) })), notable = [...out.slice(plain).map((c, k) => ({ name: crew.name(who[plain + k]), ...c })), ...(ship.notable || [])];
  return { ship: { ...ship, staffed: true, ...(E && { lead: lead(crew, player) }), crew: out.slice(0, plain), teams: Object.fromEntries(O.map((d) => [d, team[d].factor * team[d].mood])), ...(E && gear(ship, E)), ...(notable.length && { notable }) }, who, dept, team, E, plain, idle };
}
// skill of a person of the player's crew with traits and perks
export const able = (crew, i, dept, E) => { const N = nature(crew, i); return Math.max(1, crew.skill(i) + (N ? N.all + (N.skill[dept] || 0) : 0) + (KIND[crew.kind[i]] === 'machine' ? 0 : E.skill[dept] || 0) + (dept === 'helm' || dept === 'sensors' ? sense(crew, i) : 0)); };
// what perks change on the ship itself
export function gear(ship, E) { const fit = { ...ship.fit }; for (const k in E.fit) if (fit[k] != null) fit[k] *= E.fit[k]; for (const k in E.more) if (fit[k] != null) fit[k] += E.more[k]; return { fit, ...(ship.board && { board: { ...ship.board, men: Math.round(ship.board.men * E.men) } }) }; }

// ---- after the fight. The Administrator: death is final, many are only wounded and come back
export const SAVED = .5, WARD = { hurt: [5, 15], down: [15, 45], saved: [40, 120] }; // SAVED: share of those who fell in the fight and are still alive when a medic comes, for an average medic. WARD: days in bed
export const DOSE = 100;                                                              // Gy, for a baseline human: above it nobody can help. The medicine of 2447: today 10 Gy is the end
// members: Side.crew of the battle. from: place of this ship in a joined group. lost: nothing = the ship is ours. 'left': who could act is in the pods. 'taken': who lives is a prisoner. 'destroyed': only who got out in time lives
// guests: place of the first special person of this ship in members, only for a joined group. fate: for each of members 'home', 'dead', 'taken' or nothing (left on the ship), when the rescue rules have run
// raided: the ship is still ours, but the boarders went home with their prisoners
// warning: seconds between the moment when everybody knew and the end. seats: places in the escape pods (nothing: one for each two people, and six in each boarding craft)
export const GETS_OUT = { deck: 12, marines: 15, control: 25, gunnery: 30, medical: 30, sensors: 30, helm: 40, command: 40, engineering: 45 }; // s to a pod. The captain and the engineers go last
export function after(crew, members, b, { from = 0, guests = from + b.plain, lost = '', warning = 20, seats, fate = null, raided = false } = {}) {
  if (b.done) throw new Error('This fight is counted already.'); b.done = true; const r = dice(hash(crew.seed, 1e6 + crew.fights++)), m = b.who.map((_, k) => members[k < b.plain ? from + k : guests + k - b.plain]), up = (q) => q.state === 'fit' || q.state === 'hurt' || q.state === 'down' && Number.isFinite(q.wake) && q.wake > 0, ward = b.dept.includes('medical') ? 'medical' : 'command', medics = b.who.filter((_, k) => b.dept[k] === ward && up(m[k])), care = lost || !medics.length ? .4 : Math.min(1.6, b.team[ward].factor * (.7 + .1 * Math.max(...medics.map((i) => crew.skill(i)))) * (ward === 'medical' ? 1 : .7)), out = { dead: [], wounded: [], gone: [], pods: [] };
  const bed = ([a, z], i) => Math.max(1, Math.round((a + (z - a) * r()) / care / (b.E?.heal || 1) / (nature(crew, i)?.heal ?? 1))), put = (list, i, d) => { out[list].push(i); crew.out[i] = d; }, all = b.who.length, ill = [...crew.out.keys()].filter((i) => crew.out[i] > 0), escape = new Set();
  if (fate) b.who.forEach((i, k) => { const x = fate[k < b.plain ? from + k : guests + k - b.plain]; if (x === 'home') { escape.add(i); out.pods.push(i); } }); // the rescue rules say who got home (branch westerlund-rescue)
  else if (lost === 'destroyed') { const want = [...b.who.map((i, k) => (up(m[k]) && !m[k].captive ? [i, GETS_OUT[b.dept[k]] * (m[k].state === 'hurt' ? 1.6 : 1) * (.6 + .8 * r())] : null)).filter(Boolean), ...ill.map((i) => [i, 40 * (.6 + .8 * r())])].filter(([, t]) => t < warning).sort((a, q) => a[1] - q[1]); for (const [i] of want.slice(0, seats ?? Math.ceil((all + ill.length) / 2) + 6 * (b.ship.fit?.pods || 0))) { escape.add(i); out.pods.push(i); } }
  if (lost === 'taken' || lost === 'destroyed') for (const i of ill) if (!escape.has(i)) put(lost === 'taken' ? 'gone' : 'dead', i, lost === 'taken' ? GONE : DEAD); // who was in bed is on the ship too
  b.who.forEach((i, k) => { const q = m[k], K = KINDS[q.kind], x = r(), end = fate?.[k < b.plain ? from + k : guests + k - b.plain]; if (q.captive && (lost || raided) || end === 'taken') return put('gone', i, GONE); /* boarders who were beaten leave their prisoners on board */ if (end === 'dead') return put('dead', i, DEAD); if (end === 'home') { if (q.state === 'hurt') put('wounded', i, bed(WARD.hurt, i)); else if (!up(q)) put('wounded', i, bed(WARD.down, i)); return; }
    if (lost === 'destroyed' && !escape.has(i) || !K.hard && q.dose * (q.harm || 1) / K.flesh > DOSE) return put('dead', i, DEAD); if (q.state === 'dead' && (lost || x > Math.min(.9, SAVED * care + (b.E?.save || 0)))) return put('dead', i, DEAD); if (lost === 'taken') return put('gone', i, GONE); if (lost === 'left' && !up(q)) return put('dead', i, DEAD);
    if (q.state === 'dead') put('wounded', i, bed(WARD.saved, i)); else if (!up(q)) put('wounded', i, bed(WARD.down, i)); else if (q.state === 'hurt' || q.was === 'hurt' && q.state === 'down') put('wounded', i, bed(WARD.hurt, i)); });
  out.pods = out.pods.filter((i) => crew.out[i] >= 0); if (crew.own) deed(crew, 'dead', { size: out.dead.length / Math.max(1, all) }); if (crew.own) crew.air -= GRIEF * out.dead.length / Math.max(1, all); succeed(crew); return out;
}
export const GRIEF = 60; // steps of mood when everybody dies. It fades (mood.js)
