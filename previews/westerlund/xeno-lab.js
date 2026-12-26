// What a faction learns from a Xenoform part, and what it makes of it. Pure rules, taken out of the research screen (show-panels-research.js), which draws them. All names and numbers are samples. The web of all research is in research.js
import { PARTS } from './parts.js';
const ONLY = { belt: { plate: 320 } }; // mm: only the builder screen has this number
// ---------- the rules
// weeks: how long one turn takes. gain: % learned. cap: nobody learns more than this with it. odds: the chance that something happens. cut: the part is lost
export const METHODS = {
  watch: { name: 'Watch it', plan: 'Watch', weeks: 4, gain: 9, cap: 35, odds: 0, say: 'Nobody touches it. Slow, and the part stays whole.' },
  wake: { name: 'Give it power', plan: 'Power', weeks: 3, gain: 14, cap: 70, odds: .12, say: 'It answers. The part stays whole.' },
  cut: { name: 'Cut it open', plan: 'Cut', weeks: 2, gain: 40, cap: 90, odds: .25, cut: 1, say: 'The most in one step. Then the part is lost.' },
};
// speed: how fast they learn. odds: how careless they are. cap: where their understanding ends. need: % for a new module
export const HOMES = {
  nmb: { name: 'No More Beyond Corp.', short: 'No More Beyond', speed: 1, odds: 1, cap: 90, need: 50, say: 'They copy it well.' },
  mma: { name: 'Perdition’s Reach', short: 'The Reach', speed: 2, odds: 2, cap: 55, need: 25, say: 'They copy it fast, badly, and in bone.' },
  exu: { name: 'Extrasolar Union', short: 'The Union', speed: .8, odds: .7, cap: 75, need: 50, say: 'They take one solid lesson from it.' },
  jsn: { name: 'Jovian Systems Navy', short: 'Jovian Navy', speed: .9, odds: .5, cap: 80, need: 50, say: 'They learn to see it coming.' },
  gfd: { name: 'Golden Federation', short: 'The Federation', speed: .8, odds: 1, cap: 70, need: 50, say: 'They make what they have larger.' },
  spc: { name: 'Spacers Guild', short: 'Spacers Guild', speed: .9, odds: .8, cap: 65, need: 50, say: 'They mend old things with it.' },
  // the four last factions are a proposal. The screen shows the first six
  uic: { name: 'Ultramarine Interstellar Combine', short: 'The Combine', speed: 1.1, odds: .6, cap: 80, need: 50, say: 'They learn it slowly and well, and they tell everybody.' },
  cng: { name: 'The Congress', short: 'The Congress', speed: 1, odds: .6, cap: 80, need: 50, say: 'They think about it in many bodies at one time.' },
  asi: { name: 'Aggregated Synthetic Intelligence', short: 'ASI', speed: 1.4, odds: 1.5, cap: 85, need: 50, say: 'It learns fast, and it tells nobody.' },
};
// what each part tells, and how much must be learned first. The last line answers nothing
export const FINDS = {
  ring: { name: 'The still ring', mass: '120 to 700 t', from: 'Taken from a drive', notes: [[10, 'It weighs 410 t. One hour later it weighs 120 t.'], [25, 'It is never quite where the ruler says.'], [45, 'A clock inside it loses the same nine minutes each day.'], [65, 'It has no seam. It was never longer or shorter.'], [85, 'There is a second ring inside. It is the same ring.']], bad: ['Every clock in the room is four minutes late. Three of us remember a longer night.', 'It stands one metre to the left. The floor below it moved too.'] },
  skin: { name: 'The scales', mass: '40 to 210 t', from: 'Taken from a hull', notes: [[10, 'Each scale weighs 40 kg. None of them touches another.'], [25, 'They move before the shot arrives.'], [45, 'They moved on Tuesday. We fired on Wednesday.'], [65, 'Two scales from two wrecks know each other.'], [85, 'Under the last layer is the outside.']], bad: ['They closed round the test arm. The arm came back clean.', 'In the morning they lay in another order. It is the order of our desks.'] },
  cold: { name: 'The cold thing', mass: '90 to 160 t', from: 'Taken from beside a dead reactor', notes: [[10, 'Heat goes in. It does not come out on any side.'], [25, 'The frost grows back in the same shape each time.'], [45, 'It is colder than space. We do not see who pays for that.'], [65, 'A hand lamp lay on it for a week. The lamp is cold, and it still shines.'], [85, 'The heat arrives somewhere. It is expected there.']], bad: ['The lamps went out one by one, the nearest first.', 'The room is at 4 degrees. The heaters are on, and so is everything else.'] },
  needle: { name: 'The needle', mass: '150 to 260 t', from: 'Found alone, 900 km from the wreck', notes: [[10, 'A line of nothing goes through it from end to end.'], [25, 'One end always points at the bridge. We turned it round twice.'], [45, 'We took it to a place without a bridge. It points at the officer of the watch.'], [65, 'The hole in the test plate is older than the plate.'], [85, 'It was never fired. It was only aimed.']], bad: ['There is a hole in the wall behind it, and in the wall behind that.', 'It turned by one degree. We moved the beds.'] },
  knot: { name: 'The knot', mass: '200 to 900 t', from: 'Taken from the middle of the wreck', notes: [[10, 'It gives power. Some days.'], [25, 'It gives more when people sleep near it.'], [45, 'We followed the line with a finger for two hours. It did not come back to its start.'], [65, 'It is not a knot. It is in the middle of coming undone.'], [85, 'It is looser than it was in spring. Nobody touched it.']], bad: ['The whole shift slept for eleven hours. Nobody was tired before.', 'It gave 150 MW for one second, to a cable that was not connected.'] },
};
const better = (id, key, to, unit, label, name, say, shape = id) => ({ id, key, from: PARTS[id][key] ?? ONLY[id][key], to, unit, label, name, say, shape, base: PARTS[id].name }), fresh = (name, label, from, to, unit, shape, say) => ({ name, label, from, to, unit, shape, say });
// what each faction makes of each part. base: a better value for a module that exists. No base: a new module. from: the first copy, to: all that this faction can reach
export const RESULTS = {
  ring: {
    nmb: better('folder2', 'burn', 1.7, 'kg for 1,000 t', 'Burns', 'Large Folder engine, tuned', 'The ring stands still now, and so it wastes less nevenite.'),
    mma: fresh('Bone ring', 'Lifts', 1900, 2700, 't', 'folder1', 'A ring of ribs round the ship. They have it first, and it burns 60% more nevenite.'),
    exu: better('folder1', 'heat', 8, 'MW', 'Makes heat', 'Quiet mounts for a Folder engine', 'A heavy ring that does not shake makes less heat.'),
    jsn: fresh('Arrival watch', 'Warns', 8, 40, 's', 'array', 'It hears a ship before the ship is there.'),
    gfd: fresh('Anchor keel', 'Holds for', 6, 25, 's', 'spine', 'No ship within 5,000 km can hop away.'),
    spc: better('folder1', 'burn', 2.6, 'kg for 1,000 t', 'Burns', 'Patched Folder engine', 'One turn of wire in the right place. They will not say who found it.'),
    uic: better('folder2', 'heat', 18, 'MW', 'Makes heat', 'Large Folder engine, open drawings', 'The drawings lie on every table of the Combine.'),
    cng: better('folder2', 'mw', 34, 'MW', 'Uses', 'Large Folder engine, one mind', 'A mind holds the ring still, so it needs less power.'),
    asi: better('folder2', 'burn', 1.9, 'kg for 1,000 t', 'Burns', 'Folder engine without a name', 'It works. It does not say how.'),
  },
  skin: {
    nmb: fresh('Scale shield', 'Stops', 900, 1500, 'MJ', 'scales', 'Ceramic plates on small arms, in a net that a person can draw.'),
    mma: fresh('Bone scales', 'Stops', 300, 600, 'MJ', 'scales', 'Bone plates on wire. They open one time, and then they fall off.'),
    exu: fresh('Layered plate', 'Weighs less', 5, 15, '%', 'belt', 'Thin plates with gaps stop as much as one thick plate.'),
    jsn: fresh('Black tile', 'Seen from', 80, 55, '% of the distance', 'sink', 'A tile that lies flat on the hull and gives no light back.'),
    gfd: better('belt', 'plate', 400, 'mm against a jet', 'Worth', 'Powered armour belt, second model', 'The tiles turn a little before the jet comes.'),
    spc: better('sand', 'shots', 10, 'charges', 'Holds', 'Sand screen with scales', 'Small flat grains hang in place for longer.'),
    uic: fresh('Glass scales', 'Stops', 700, 1200, 'MJ', 'scales', 'Clear plates on small arms. Everybody can see how they work.'),
    cng: fresh('Closed facets', 'Stops', 600, 1100, 'MJ', 'scales', 'The hull turns its own faces to the shot.'),
    asi: fresh('Black scales', 'Stops', 600, 1300, 'MJ', 'scales', 'They close, and there is nothing to see any more.'),
  },
  cold: {
    nmb: better('rad3', 'shed', 620, 'MW', 'Takes away', 'Droplet radiator, cold side', 'The drops come back colder than they should.'),
    mma: fresh('Cold rib', 'Takes away', 50, 90, 'MW', 'rad1', 'A rib with frost on it. Nobody can sleep within ten metres.'),
    exu: better('sink', 'sink', 3600, 'MJ', 'Takes', 'Heat sink, packed', 'The same block, with the inside in another order.'),
    jsn: fresh('Cold coat', 'Hides for', 10, 45, 's', 'rad2', 'The ship shows no heat for a short time. Then it shows all of it.'),
    gfd: better('spine', 'heat', 40, 'MW', 'Makes heat', 'Spine gun, cooled', 'It fires again sooner.'),
    spc: better('rad1', 'shed', 30, 'MW', 'Takes away', 'Short radiator with frost lines', 'They scratched the pattern of the frost into the metal. It works.'),
    uic: better('rad3', 'shed', 580, 'MW', 'Takes away', 'Droplet radiator, new drops', 'They published the recipe of the drops.'),
    cng: better('cold', 'sink', 78000, 'MJ', 'Takes', 'Cold store, second form', 'More ice in the same room.'),
    asi: better('cold', 'sink', 84000, 'MJ', 'Takes', 'Cold store without an edge', 'It takes more heat than it has room for.'),
  },
  needle: {
    nmb: fresh('Thin lance', 'Goes through', 180, 420, 'mm', 'lance', 'A hole of 4 mm through everything in its way.'),
    mma: fresh('Splinter gun', 'Goes through', 90, 200, 'mm', 'rail', 'It throws bone needles. One in forty comes back.'),
    exu: better('rail', 'heat', 11, 'MW', 'Makes heat', 'Railgun, straight bore', 'A straighter rail loses less.'),
    jsn: better('array', 'sees', 1900000, 'km', 'Sees to', 'Long array, one line', 'It looks along one line, and it looks further.'),
    gfd: better('spine', 'mw', 66, 'MW', 'Uses', 'Spine gun, long rail', 'The rail does not bend now, and it asks for less.'),
    spc: better('laser', 'mw', 11, 'MW', 'Uses', 'Laser with a new mirror', 'They only turned the mirror. The needle showed them where.'),
    uic: better('array', 'sees', 1700000, 'km', 'Sees to', 'Long array, true line', 'It looks along one line, and the picture belongs to everybody.'),
    cng: better('laser2', 'mw', 86, 'MW', 'Uses', 'Heavy laser, one line', 'The light goes where the mind looks.'),
    asi: fresh('Last needle', 'Goes through', 200, 450, 'mm', 'lance', 'It is fired one time. Nobody comes back with it.'),
  },
  knot: {
    nmb: fresh('Knot cell', 'Gives', 25, 60, 'MW', 'score', 'Power without heat. They print a date on it, and they take it back on that date.'),
    mma: fresh('The heart', 'Gives', 15, 40, 'MW', 'bank', 'It beats, a little slower each week. When it stops, everything stops.'),
    exu: better('bank', 'hold', 62000, 'MJ', 'Stores', 'Battery bank, wound', 'The cells lie in the shape of the knot. They hold more.'),
    jsn: better('reactor2', 'out', 310, 'MW', 'Gives', 'Reactor, 260 MW, new coils', 'The coils cross each other three times.'),
    gfd: better('spine', 'mw', 74, 'MW', 'Uses', 'Spine gun, wound coil', 'The first part of each shot is free.'),
    spc: better('reactor1', 'heat', 40, 'MW', 'Makes heat', 'Reactor, 120 MW, re-wound', 'An old reactor that runs cooler than on its first day.'),
    uic: better('reactor3', 'heat', 280, 'MW', 'Makes heat', 'Reactor, 900 MW, open coils', 'Forty people signed the drawing.'),
    cng: better('bank2', 'hold', 32000, 'MJ', 'Stores', 'Large battery bank, wound', 'The mind says that it feels full.'),
    asi: better('reactor3', 'out', 1040, 'MW', 'Gives', 'Reactor, 900 MW, second state', 'It gives more when nobody measures it.'),
  },
};
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, dice = (a, b) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); };
export const fmt = (n) => (Math.abs(n) < 10 && n % 1 ? n.toFixed(1) : (Math.abs(n) >= 1e4 ? Math.round(n / 10 ** (Math.floor(Math.log10(Math.abs(n))) - 2)) * 10 ** (Math.floor(Math.log10(Math.abs(n))) - 2) : Math.round(n)).toLocaleString('en-US'));
export const need = (fac, r) => (r.base ? 25 : HOMES[fac].need);
export const oddsOf = (fac, m) => Math.min(.9, METHODS[m].odds * HOMES[fac].odds);
// what is learned after one more turn. It never goes down
export const learn = (k, fac, m) => { const M = METHODS[m], H = HOMES[fac]; return Math.max(k, Math.min(M.cap, H.cap, Math.round(k + M.gain * H.speed))); };
// the module that this faction has at k %: { open, value, part: 0 to 1 of all that it can reach }
export function outcome(find, fac, k) { const r = RESULTS[find][fac], n = need(fac, r), open = k >= n, part = open ? mix(r.base ? .25 : 0, 1, clamp((k - n) / (HOMES[fac].cap - n))) : 0, v = mix(r.from, r.to, part); return { r, need: n, open, part, value: Math.abs(r.to - r.from) < 8 ? Math.round(v * 10) / 10 : Math.round(v) }; }
export const known = (find, k) => FINDS[find].notes.filter((n) => k >= n[0]).map((n) => n[1]);

// one part after the other, one turn after the other. A turn cannot be taken back
export class Study {
  constructor(fac = 'nmb') { this.start(fac); }
  start(fac) { this.fac = fac; this.weeks = 0; this.turns = 0; this.finds = Object.fromEntries(Object.keys(FINDS).map((id) => [id, { k: 0, state: 'whole', bad: 0 }])); }
  able(id, m) { const f = this.finds[id]; if (f.state === 'gone') return 'It is not here any more.'; if (f.state === 'open') return 'It is cut. There is nothing more to do.'; if (learn(f.k, this.fac, m) <= f.k) return f.k >= HOMES[this.fac].cap ? 'We do not understand more than this.' : `That teaches nothing more after ${METHODS[m].cap}%.`; return ''; }
  // { ok, why } or { ok, k0, k, bad: what happened, fresh: new notes, opened }
  run(id, m) { const why = this.able(id, m); if (why) return { ok: false, why }; const f = this.finds[id], M = METHODS[m], k0 = f.k, was = outcome(id, this.fac, k0).open; this.turns++; const hit = dice(this.turns * 3.1 + Object.keys(FINDS).indexOf(id), 7 + m.length) < oddsOf(this.fac, m); f.k = learn(k0, this.fac, m); this.weeks += M.weeks; let bad = ''; if (M.cut) f.state = 'open'; if (hit) { bad = FINDS[id].bad[Math.min(1, f.bad)]; f.bad++; if (f.bad > 2 && f.state === 'whole') { f.state = 'gone'; bad = 'The room is empty. The lock was never opened.'; } } return { ok: true, k0, k: f.k, bad, fresh: known(id, f.k).slice(known(id, k0).length), opened: !was && outcome(id, this.fac, f.k).open }; }
}
