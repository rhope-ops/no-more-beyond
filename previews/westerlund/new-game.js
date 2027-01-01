// The new game: your name over your home world, two sides of yourself over its capital, then your job and your ship from a live 3D bay/dock of that capital.
// Supports all six Union job places (dock, pier, survey, yard, harbour, arrivals) and live 3D worlds + backgrounds for all nine factions.
// In a page around it: parent gets { start: person(c) } (or faction background payload for non-Union factions). globalThis.newGame: for tests.
import { ASK, LIFE, LIVES, SKILLS, PERSON, SHIPS, RULE, LIKE, SAY, STRONG, WEAK, JOBS, PARTS, POINTS, fresh, called, mend, live, trait, point, past, sail, build, strip, order, shown, bonus, room, left, person, stipend, cost, shop, design, add } from './start-self.js';
import { BACKGROUNDS } from './backgrounds.js';
import { SEATS } from './ship-rules.js';
import { called as spoken } from './union-mission.js';
import { Turn, ready } from './turn.js';
import { Live, able, PLACE, BERTH, PARTS_OF } from './new-game-live.js';
import { StartAudio } from './new-game-audio.js';

const from = (i) => (i ? Math.PI + .62 : -.62);
const root = document.querySelector('#new'), params = new URLSearchParams(location.search), asked = params.get('faction'), LOCKED = params.has('lock'), $ = (s) => root.querySelector(s), esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), num = (n) => Math.round(n).toLocaleString('en-US'), WORD = { captain: 'Captain', gunnery: 'Gunnery', engineering: 'Engineering', trade: 'Trade', science: 'Science', diplomacy: 'Diplomacy' };

// All nine playable factions: short labels, fallback still light tints, and starter ship labels for non-Union live bays
const VIEW = {
  exu: { label: 'Union', light: [92, 118, 158], jobs: true, stills: true },
  spc: { label: 'Spacers Guild', light: [150, 124, 92], stills: true, ships: [['s0', 'Fair Share', 'Clan trader. Built to haul and hold a line.'], ['s1', 'Not Today', 'Salvage gunboat. Fast cutter, hard teeth.']] },
  mma: { label: 'The Reach', light: [150, 84, 60], stills: true, ships: [['s0', 'First Impression', 'Grown escort. Living plate that heals between fights.'], ['s1', 'Trial Skin', 'Heavy hunter. Bone keel and close-range spines.']] },
  gfd: { label: 'Federation', light: [176, 146, 86], ships: [['s0', 'Colour Party', 'House escort. Brass ribs, twin railguns and forty hands.'], ['s1', 'Drayhorse', 'Work craft. Heavy lift frame and ice-works robots.']] },
  jsn: { label: 'Jovian Navy', light: [86, 114, 156], ships: [['s0', 'Aitne', 'Black-hull escort. Hidden bays and fast cyber-link fire control.'], ['s1', 'Remora', 'Rescue cutter. High thrust and salvage clamps.']] },
  nmb: { label: 'No More Beyond', light: [132, 116, 178], ships: [['s0', 'Due Diligence', 'Corporate cutter. Sleek white ceramic and violet drive core.'], ['s1', 'Lobby', 'Fast shuttle. Light frame built to slip past pickets.']] },
  uic: { label: 'Combine', light: [92, 142, 186], ships: [['s0', 'First Principles', 'Survey ship. Long-range sensors, lab and sixteen researchers.'], ['s1', 'Shared Findings', 'Research cruiser. Wide arrays and clean shields.']] },
  cng: { label: 'The Congress', light: [142, 150, 162], ships: [['s0', 'Proxy', 'Machine interceptor. Sharp diamond frame, zero life support.'], ['s1', 'Point of Order', 'Congress warship. Symmetrical star hull and beam spine.']] },
  asi: { label: 'ASI', light: [76, 156, 152], ships: [['s0', 'Best Response', 'Obsidian escort. Cold sensors and precision fire control.'], ['s1', 'Hidden Variable', 'Stealth scout. Minimal signature and long-range optics.']] },
};
const FACTION_LIST = Object.keys(VIEW), FACTION = Object.hasOwn(VIEW, asked) ? asked : 'exu', V = VIEW[FACTION], KEY = `nmb-new-game-2${FACTION === 'exu' ? '' : `-${FACTION}`}`;
const FAC_BGS = FACTION === 'exu' ? [] : Object.entries(BACKGROUNDS).filter(([, b]) => b.faction === FACTION);
const PIC = './stills/start/', MODEL = { jackal: 'role1', fight: 'role1', watch: 'ship1', tranquility: 'role3', explore: 'role3', ilmenite: 'craft2', haul: 'craft2' }, still = matchMedia('(prefers-reduced-motion:reduce)');
const LIGHT = { officer: [96, 142, 214], volunteer: [255, 160, 84], surveyor: [196, 188, 172], tow: [206, 142, 100], delegate: [170, 160, 190], custom: [150, 168, 172] };
const STEPS = ['name', 'self', 'job', 'good', 'bad', 'skills', 'gone'];

function told(q = c) { return !!q.life && (q.life !== 'custom' || (q.good.length === 2 && !!q.bad)); }
function whole(q = c) { return told(q) && !(q.life === 'custom' && left(q)); }

let c = fresh(), before = null, made = null, step = 'name', look = null, yard = false, u = 1, first = 'fight', wait = 0, facBg = FAC_BGS[0]?.[0] || null, facShip = null;
try {
  const o = JSON.parse(localStorage.getItem(KEY));
  if (o) {
    c = mend(o.c); before = o.before ? mend(o.before) : null; made = o.made ? mend({ mine: o.made }).mine : null;
    if (FACTION !== 'exu' && o.facBg && FAC_BGS.some(([id]) => id === o.facBg)) facBg = o.facBg;
    if (FACTION !== 'exu' && o.facShip && V.ships?.some(([id]) => id === o.facShip)) facShip = o.facShip;
    if (c.life && !told()) c = away();
    if (STEPS.includes(o.step) && c.captain) step = o.step === 'name' ? 'name' : c.person.length < 2 || o.step === 'self' ? 'self' : FACTION === 'exu' && told() && !whole() ? 'skills' : 'job';
  }
} catch { /* a page without a store starts new */ }
// Carry captain name across faction switches on the name screen
try { const carried = sessionStorage.getItem('nmb-ng-name'); if (carried && !c.captain) { c = called(c, carried); sessionStorage.removeItem('nmb-ng-name'); } } catch { /* ignore */ }

function none(q) { return { ...q, life: null, good: [], bad: null, ship: null }; }
function away() { const b = before || none(c); return b.life === 'custom' ? b : { ...b, mine: made || b.mine }; }

const audio = new StartAudio();
const scene = !params.has('stills') && able() ? new Live(root, './', FACTION) : null;
let close = null;
root.dataset.step = step; root.classList.toggle('live', !!scene);
root.insertAdjacentHTML('beforeend', `<div class="sky" aria-hidden="true"><div class="home"></div><div class="cap"></div><div class="near"></div></div><div class="stage"><div class="hall" aria-hidden="true"><div class="pics"></div><div class="wall"></div></div><div class="berths" role="radiogroup" aria-label="Your ship">${[0, 1].map((i) => `<div class="berth" data-side="${i}"><button class="ship" role="radio"><canvas></canvas><b></b><span></span></button><div class="more"></div></div>`).join('')}</div></div><canvas class="spark" aria-hidden="true"></canvas><button class="back" data-do="back">Back</button><button class="mute" data-do="mute" aria-pressed="true" aria-label="Toggle start music">Sound on</button>${scene ? '<div class="dim" aria-hidden="true"></div><div class="tags" role="radiogroup" aria-label="Your ship"></div><div class="calls"></div>' : ''}`);
const spark = $('.spark'), pen = spark.getContext('2d', { willReadFrequently: true }), berth = [...root.querySelectorAll('.berth')], turns = berth.map((e, i) => Object.assign(new Turn(e.querySelector('canvas')), { side: i ? -1 : 1, angle: from(i) }));

// ---------- stills fallback layers (used only when ?stills or WebGL2 is unavailable)
const stillFac = V.stills ? FACTION : 'exu';
const srcset = (id, w, t) => `srcset="${w.map((x) => `${PIC}${id}-${x}.${t} ${x}w`).join()}" src="${PIC}${id}-${w[0]}.${t}"`;
$('.home').innerHTML = `<img alt="" ${srcset(`${stillFac}-home`, [1280, 2560], 'jpg')} sizes="106vw">`;
$('.cap').innerHTML = `<img alt="" ${srcset(`${stillFac}-capital`, [1280, stillFac === 'exu' ? 2560 : 1920], 'webp')} sizes="100vw">`;
$('.near').innerHTML = `<img alt="" ${srcset(`${stillFac}-near`, [1280, 1920], 'webp')} sizes="100vw">`;
root.dataset.faction = FACTION;

const wall = new Image(); let lit = '';
function hall(l) {
  const id = l.join(); if (id === lit || !wall.naturalWidth) return; lit = id;
  const e = document.createElement('canvas'), g = e.getContext('2d'), w = e.width = wall.naturalWidth, h = e.height = wall.naturalHeight, box = $('.wall'), old = [...box.children]; e.className = 'room';
  g.drawImage(wall, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${l.join(' ')})`; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-in'; g.drawImage(wall, 0, 0);
  if (old.length) e.classList.add('new'); box.append(e); setTimeout(() => { for (const o of old) o.remove(); }, 950);
}
if (!scene) { wall.onload = () => { lit = ''; picture(); }; wall.src = `${PIC}${stillFac}-bay.webp`; }

let now = null, keyed = false;
function picture() {
  if (scene) {
    if (FACTION !== 'exu') {
      const target = step === 'name' ? 'home' : step === 'self' ? 'capital' : close ? `bay:${close}` : 'bay';
      scene.look(target, keyed ? .25 : 0);
      return;
    }
    const n = c.life && PLACE[c.life];
    const target = step === 'name' ? 'home' : step === 'job' && n ? (close ? `${n}:${BERTH[n][close]}` : n) : n && ['good', 'bad', 'skills', 'gone'].includes(step) ? n : 'capital';
    scene.look(target, keyed ? .25 : 0);
    const s = close || c.ship;
    scene.hot(step !== 'self' && n && BERTH[n]?.[s] ? `${n}:${BERTH[n][s]}` : null);
    return;
  }
  const id = V.jobs && step === 'job' && c.life ? c.life : null, box = $('.pics'), l = LIGHT[id] || V.light;
  hall(l); for (const t of turns) t.tint = l.map((x) => (x / 255) ** 2.2 * 1.5);
  root.classList.toggle('chosen', !!id); if (now === id) return;
  const way = LIFE.indexOf(id) < LIFE.indexOf(now) ? -1 : 1, was = [...box.children]; now = id;
  const out = () => { for (const o of was) { o.style.setProperty('--way', way); o.classList.remove('here'); o.classList.add('past'); setTimeout(() => o.remove(), 1300); } };
  if (!id) return out();
  const e = document.createElement('div'); e.className = 'pic'; e.style.setProperty('--way', way); e.innerHTML = `<img alt="" ${srcset(`job-${id}`, [1280, 1920], 'webp')} sizes="58vw">`; box.append(e);
  const on = () => { out(); if (now === id) e.classList.add('here'); else e.remove(); }; e.firstChild.decode().then(on, on);
}

// ---------- partial DOM updates that preserve keyboard focus
let was = {};
function put(sel, html) {
  const e = $(`.step:not(.off) ${sel}`) || $(sel); if (!e || was[sel] === html) return; was[sel] = html;
  const f = document.activeElement, key = e.contains(f) && f.dataset.do;
  e.innerHTML = html;
  if (key) {
    const b = e.querySelector(`[data-do="${CSS.escape(key)}"]`), l = b ? [...b.parentElement.querySelectorAll('button')] : [], n = l.indexOf(b);
    (b && !b.disabled ? b : [...l.slice(n), ...l.slice(0, Math.max(0, n)).reverse()].find((x) => !x.disabled) || e.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
  }
}

// ---------- floating or left-list trait/past questions
const radio = (what, id, on, text) => `<button class="opt" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" data-do="${what}|${id}">${esc(text)}</button>`;
const lower = (id) => PERSON.find((p) => p.id === id).name.toLowerCase(), SPOT = { 6: [[-.02, -1], [.95, -.44], [.86, .56], [.05, 1.02], [-.92, .47], [-.88, -.52]], 5: [[.03, -1], [.98, -.30], [.62, .86], [-.60, .92], [-.97, -.24]] };
const FLOAT = {
  self: { ask: () => `Define yourself, ${esc(c.captain)}.`, all: () => PERSON.map((p) => [p.id, p.name, LIKE[p.id].does]), on: () => c.person, need: 2, does: 'trait', mid: (l) => (l.length ? `I’m ${lower(l[0])} and${l[1] ? ` ${lower(l[1])}.` : '…'}` : 'I’m…'), next: 'job' },
  good: { ask: () => 'What have you got that nobody else does?', all: () => STRONG.map((id) => [id, RULE[id].name, RULE[id].does]), on: () => c.good, need: 2, does: 'past', mid: (l) => (l.length === 2 ? 'I’ve got both.' : l.length ? 'And…' : 'I’ve got…'), next: 'bad' },
  bad: { ask: () => 'And what’s the catch?', all: () => WEAK.map((id) => [id, RULE[id].name, RULE[id].does]), on: () => (c.bad ? [c.bad] : []), need: 1, does: 'past', mid: () => 'But…', next: 'skills', foe: true },
};
let words = [], mouse = null, glow = 0;
const still2 = (F) => `<h1>${F.ask()}</h1><p class="say" aria-live="polite"></p><div class="list" role="group" aria-label="Pick two">${F.all().map(([id, name, does]) => `<button class="row" data-do="${F.does}|${id}" data-id="${id}"><b>${name}</b><span>${does}</span></button>`).join('')}</div><div class="foot"></div>`;
const float = (F) => `<h1>${F.ask()}</h1><p class="mid${F.foe ? ' foe' : ''}" aria-live="polite"></p><div class="words" role="group" aria-label="Pick ${F.need === 2 ? 'two' : 'one'}">${F.all().map(([id, name]) => `<button class="word${F.foe ? ' foe' : ''}" data-do="${F.does}|${id}" data-id="${id}">${name}</button>`).join('')}</div><p class="hint" role="status"></p>`;
function drawFloat(F) {
  if (scene && step === 'self') {
    const l = F.on();
    put('.say', `I’m <i class="${l[0] ? 'own' : 'gap'}">${l[0] ? lower(l[0]) : ''}</i> and <i class="${l[1] ? 'own' : 'gap'}">${l[1] ? lower(l[1]) : ''}</i>.`);
    for (const e of root.querySelectorAll('.step:not(.off) .row')) e.setAttribute('aria-pressed', l.includes(e.dataset.id));
    return put('.foot', `<button class="act" data-do="next" ${l.length < 2 ? 'disabled' : ''}>Continue</button>`);
  }
  const on = F.on(); put('.mid', F.mid(on));
  for (const e of root.querySelectorAll('.step:not(.off) .word')) e.setAttribute('aria-pressed', on.includes(e.dataset.id));
  hint(); clearTimeout(wait); if (on.length === F.need) wait = setTimeout(() => go(F.next), 1150);
}
function hint(id) { const F = FLOAT[step]; if (!F) return; const q = F.all().find((a) => a[0] === (id || F.on().at(-1))); put('.hint', q ? `<b>${q[1]}.</b> ${q[2]}` : ''); }

// ---------- your job and your ship (Union 6-job live bays OR any other faction's backgrounds + starter ships)
const OWN = { intel: 'naval intelligence', freight: 'a freight family', surveyor: 'a surveyor’s license', prize: 'prize rights', assembly: 'friends in the assembly' };
function facStartPayload() {
  const B = BACKGROUNDS[facBg], S = V.ships?.find(([id]) => id === facShip) || V.ships?.[0];
  if (!B || !c.captain || c.person.length !== 2) return { ok: false, faults: [{ step: 'job', text: 'Pick a background and a ship.' }] };
  return { ok: true, faults: [], faction: FACTION, bg: facBg, captain: c.captain, person: [...c.person], skills: B.skills || {}, money: B.money || 0, debt: B.debt || 0, ship: { id: S?.[0] || 's0', name: S?.[1] || 'Your ship', model: B.ship }, job: 'fight', rules: [{ name: B.strength.name, rule: B.strength.text, now: true, bad: false }, { name: B.burden.name, rule: B.burden.text, now: true, bad: true }], mods: B.mods || {} };
}
function drawJob() {
  if (!V.jobs) {
    const B = BACKGROUNDS[facBg];
    put('.jobs', FAC_BGS.map(([id, b]) => `<button role="radio" aria-checked="${facBg === id}" tabindex="${facBg === id ? 0 : -1}" data-do="facbg|${id}">${esc(b.name)}</button>`).join(''));
    put('.gives', B ? `<p>${esc(B.strength.name)}: ${esc(B.strength.text)}</p>` : '');
    put('.takes', B ? `<p>${esc(B.burden.name)}: ${esc(B.burden.text)}</p>` : '');
    const ships = !scene && V.ships ? `<div class="fac-ships" role="radiogroup" aria-label="Your ship">${V.ships.map(([id, name]) => `<button class="link" role="radio" aria-checked="${facShip === id}" data-do="take|${id}">${esc(name)}</button>`).join(' &ensp; ')}</div>` : '';
    put('.foot', !B ? '' : `${ships}${!facShip ? '<p class="now">Pick a ship from the bay.</p>' : '<button class="act" data-do="start">Take command</button>'}`);
    return;
  }
  const L = LIVES[c.life], own = c.life === 'custom', q = person(c), f = q.faults[0], build1 = c.ship === 'blank' && f?.step === 'ship';
  put('.jobs', LIFE.map((id) => `<button role="radio" aria-checked="${c.life === id}" tabindex="${c.life === id || (!c.life && id === LIFE[0]) ? 0 : -1}" data-do="life|${id}">${LIVES[id].name}</button>`).join(''));
  put('.gives', L ? (own ? `<p>You’ve got ${c.good.map((id) => OWN[id]).join(' and ')}.</p><button class="link" data-do="again|good">Change it</button>` : `<p>${L.gives}</p>`) : '');
  put('.takes', L ? `<p>${own ? RULE[c.bad]?.does || '' : L.takes}</p>` : '');
  put('.foot', !L ? '' : !c.ship ? '<p class="now">Now pick your ship.</p>' : `<button class="act" data-do="${build1 ? 'yard' : 'start'}" ${f && !build1 ? 'disabled' : ''}>${build1 ? 'Build your ship' : 'Take command'}</button>`);
}

// clean minimal tags over docked ships; clicking brings the camera close with part callouts
function drawTags() {
  if (!V.jobs) {
    const ships = V.ships || [], on = step === 'job' && !close;
    put('.tags', on ? ships.map(([id, name]) => `<button class="tag" role="radio" aria-checked="${facShip === id}" data-id="${id}" data-do="near|${id}"><i></i><b>${esc(name)}</b></button>`).join('') : '');
    const pts = close ? (close === 's1' ? PARTS_OF.fac1 : PARTS_OF.fac0) : [];
    put('.calls', step === 'job' && close ? pts.map(([a, b]) => `<p class="call"><b>${esc(a)}</b><span>${esc(b)}</span></p>`).join('') : '');
    const e = $('.step:not(.off)'); e?.classList.toggle('close', step === 'job' && !!close); if (step !== 'job') return;
    const cur = ships.find(([id]) => id === close), oth = ships.find(([id]) => id !== close);
    put('.card', cur ? `<h1>${esc(cur[1])}</h1><p>${esc(cur[2])}</p><button class="act" data-do="take|${cur[0]}">${facShip === cur[0] ? 'Back to the bay' : 'Take this ship'}</button>${oth ? `<button class="link" data-do="near|${oth[0]}">Look at ${esc(oth[1])}</button>` : ''}` : '');
    return;
  }
  const L = LIVES[c.life], n = c.life && PLACE[c.life], on = step === 'job' && n && whole() && !close;
  put('.tags', on ? L.ships.map((id) => `<button class="tag" role="radio" aria-checked="${c.ship === id}" data-id="${id}" data-do="near|${id}"><i></i><b>${id === 'blank' && c.design?.parts.length ? 'Your own ship' : SHIPS[id].name}</b></button>`).join('') : '');
  put('.calls', step === 'job' && close && PARTS_OF[close] ? PARTS_OF[close].map(([a, b]) => `<p class="call"><b>${a}</b><span>${b}</span></p>`).join('') : '');
  const e = $('.step:not(.off)'); e?.classList.toggle('close', step === 'job' && !!close); if (step !== 'job') return;
  if (close) {
    const idx = L.ships.indexOf(close), other = L.ships[(idx + 1) % L.ships.length];
    const isBlank = close === 'blank', built = isBlank && c.design?.parts.length;
    const actLabel = isBlank ? (built ? 'Edit in the yard' : 'Build in the yard') : (c.ship === close ? 'Back to the dock' : 'Take this ship');
    put('.card', `<h1>${built ? 'Your own ship' : SHIPS[close].name}</h1><p>${built ? `${num(stipend(c) - cost(c))} credits left.` : SHIPS[close].what}</p><button class="act" data-do="take|${close}">${actLabel}</button><button class="link" data-do="near|${other}">Look at ${SHIPS[other].name}</button>`);
  } else {
    put('.card', '');
  }
}
function drawShips() {
  if (scene) return drawTags();
  const on = !!V.jobs && step === 'job' && whole(), l = on ? LIVES[c.life].ships : null; $('.berths').classList.toggle('on', on); if (!on) return; const own = c.life === 'custom'; if (own && c.ship && c.ship !== 'blank') first = c.ship;
  (own ? [first, 'blank'] : l).forEach((id, i) => { const e = berth[i], b = e.firstChild, S = SHIPS[id], sel = c.ship === id; if (e.dataset.ship !== id) { e.dataset.ship = id; e.classList.remove('come'); void e.offsetWidth; e.classList.add('come'); turns[i].angle = from(i); b.dataset.do = `ship|${id}`; } const built = id === 'blank' && c.design?.parts.length; b.children[1].textContent = built ? 'Your own ship' : S.name; b.children[2].textContent = built ? `${num(stipend(c) - cost(c))} credits left.` : S.what; b.setAttribute('aria-checked', sel); b.tabIndex = sel || (!i && !c.ship) ? 0 : -1; e.classList.toggle('rest', !!c.ship && !sel); if (id === 'blank') turns[i].hull(c.design || design('blank')); else turns[i].show(MODEL[id]).catch(() => { /* the name and the words stay */ }); });
  put('[data-side="0"] .more', own ? '<button data-do="other|-1" aria-label="The ship before">‹</button><button data-do="other|1" aria-label="The next ship">›</button>' : ''); put('[data-side="1"] .more', own && c.ship === 'blank' ? '<button class="link" data-do="yard">Open the yard</button>' : '');
}
function plan(d) { const w = 1000 / d.n, row = (seat, t) => (seat === 'side' ? [[6, 26], [36, 26], [98, 26], [128, 26]][t % 4] : seat === 'core' ? [67, 26] : [6, 148]); return `<svg viewBox="-4 0 1008 160" preserveAspectRatio="xMinYMid meet" role="img" aria-label="Plan of your ship"><clipPath id="hull"><path d="M0 50 40 4H930L1000 60V100L930 156H40L0 110Z"/></clipPath><path d="M0 50 40 4H930L1000 60V100L930 156H40L0 110Z" fill="#dcebea10" stroke="#dcebea" stroke-opacity=".55" stroke-width="2"/><g clip-path="url(#hull)">${[...d.parts].sort((a, b) => (SEATS[a[0]].seat === 'side') - (SEATS[b[0]].seat === 'side')).map(([id, x, t = 0]) => { const D = SEATS[id], [y, h] = row(D.seat, t), k = PARTS[id].kind; return `<rect x="${(x * w + 3).toFixed(1)}" y="${y}" width="${(D.len * w - 6).toFixed(1)}" height="${h}" fill="${['gun', 'missiles'].includes(k) ? '#ff9f63' : ['drive', 'reactor', 'folder'].includes(k) ? '#ffd9a0' : '#9ff0e2'}" fill-opacity="${D.seat === 'side' || D.seat === 'core' ? .8 : .26}"><title>${esc(PARTS[id].name)}</title></rect>`; }).join('')}</g></svg>`; }

// ---------- skills of "Someone else"
const RAD = 23.6, at = (i, r) => { const a = i * Math.PI / 3 - Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r]; }, pts = (f) => [0, 1, 2, 3, 4, 5].map((i) => at(i, f(i)).map((x) => x.toFixed(1)).join()).join(' '), signed = (n) => (n < 0 ? `−${-n}` : `${n}`);
function web() {
  const S = Object.fromEntries(SKILLS.map((k) => [k, shown(c, k)])), n = left(c), most = Math.max(...SKILLS.map((k) => S[k])), k1 = look || SKILLS.find((k) => S[k] === most), m = bonus(c, k1), low = (x) => Math.max(.12, x);
  const big = $('.step:not(.off) .big'); if (!big.firstChild) big.innerHTML = `<svg viewBox="-260 -163 520 326" aria-hidden="true"><g class="lines"></g></svg>${SKILLS.map((k, i) => { const [x, y] = at(i, 5 * RAD); return `<div class="skill" role="group" aria-label="${WORD[k]}" data-k="${k}" style="left:${(50 + (x + Math.sign(Math.round(x)) * 88) / 5.2).toFixed(2)}%;top:${(50 + (y + (i % 3 ? 0 : Math.sign(y) * 42)) / 3.26).toFixed(2)}%"><span>${WORD[k]}</span><button data-do="less|${k}" aria-label="${WORD[k]}, one point less"><i></i></button><b></b><button data-do="more|${k}" aria-label="${WORD[k]}, one point more"><i class="plus"></i></button></div>`; }).join('')}`;
  put('.lines', [1, 2, 3, 4, 5].map((r) => `<polygon class="web${r === 5 ? ' rim' : ''}" points="${pts(() => r * RAD)}"/>`).join('') + SKILLS.map((_, i) => { const [x, y] = at(i, 5 * RAD); return `<line class="spoke" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; }).join('') + `<polygon class="area" points="${pts((i) => low(S[SKILLS[i]]) * RAD)}"/>` + SKILLS.map((k, i) => { const [x, y] = at(i, low(S[k]) * RAD); return `<circle class="dot${S[k] < 0 ? ' less' : ''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${k === k1 ? 5.5 : 3.6}"/>`; }).join(''));
  for (const k of SKILLS) { const e = big.querySelector(`.skill[data-k=${k}]`), [a, b] = e.querySelectorAll('button'), v = e.querySelector('b'); v.textContent = signed(S[k]); v.classList.toggle('foe', S[k] < 0); e.classList.toggle('on', k === k1); a.setAttribute('aria-disabled', !c.points[k]); b.setAttribute('aria-disabled', !n || c.points[k] >= room(c, k)); }
  put('[data-t=ask]', `<span class="pips" aria-hidden="true">${Array.from({ length: POINTS.all }, (_, i) => `<i class="${i < n ? 'free' : ''}"></i>`).join('')}</span><span role="status">${n === POINTS.all ? `You’ve got ${n} points to give out.` : n ? `${n} ${n === 1 ? 'point' : 'points'} left.` : 'All your points are out. Take one back to move it.'}</span>`);
  put('[data-t=web]', `<p><b class="${S[k1] < 0 ? 'foe' : 'own'}">${WORD[k1]} ${signed(S[k1])}.</b> ${S[k1] < 0 ? 'Your past costs you a point here. The first one you give only makes up for it.' : `${SAY[k1](S[k1])}${m > 0 ? ` <span class="own">Your past gives you ${m} of that.</span>` : m < 0 ? ` <span class="foe">Your past takes ${-m}.</span>` : ''}`}</p>`);
}

// ---------- the yard: empty hull builder
const GROUP = [['Flying', ['drive', 'reactor', 'bridge', 'folder', 'tank']], ['Living', ['crew', 'radiator', 'sink', 'battery', 'med']], ['Fighting', ['gun', 'missiles', 'shield', 'flak', 'pd', 'sand', 'decoy']], ['Working', ['sensor', 'cargo', 'bay', 'tool', 'lab', 'relay']]];
function yards() {
  let e = $('.yard'); root.classList.toggle('busy', yard); if (!yard) { e?.remove(); delete was['.yard']; return; } if (!e) { e = document.createElement('section'); e.className = 'yard'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'The yard'); root.append(e); }
  const d = c.design || design('blank'), q = person(c), rest = stipend(c) - cost(c), f = q.faults.find((x) => x.step === 'ship'), many = new Map(); for (const [id] of d.parts) many.set(id, (many.get(id) || 0) + 1); const scroll = [...e.querySelectorAll('.mine,.shop')].map((x) => x.scrollTop);
  put('.yard', `<div class="top"><div><h1>Your own ship</h1><p class="${rest < 0 ? 'foe' : ''}">${rest < 0 ? `${num(-rest)} credits over` : `${num(rest)} credits left`}</p></div>${plan(d)}</div><div class="mine"><h2>On board</h2>${many.size ? [...many].map(([id, n]) => `<button class="part" data-do="strip|${id}" aria-label="Take out one ${esc(PARTS[id].name)}"><span>${n > 1 ? `${n} × ` : ''}${esc(PARTS[id].name)}</span><span>take out</span></button>`).join('') : '<p>Nothing yet. You need a drive, a reactor, a bridge, a Folder engine, radiators and beds for 12.</p>'}</div><div class="shop">${GROUP.map(([t, kinds]) => `<div><h2>${t}</h2>${shop(c).filter((id) => kinds.includes(PARTS[id].kind)).map((id) => `<button class="part" data-do="buy|${id}" ${add(d, id) ? '' : 'disabled'}><span>${esc(PARTS[id].name)}${PARTS[id].beds ? `, ${PARTS[id].beds} beds` : ''}</span><span>${num(PARTS[id].cost)}</span></button>`).join('')}</div>`).join('')}</div><div class="end"><div class="names" role="radiogroup" aria-label="Your first order">First order: ${Object.entries(JOBS).map(([id, t]) => radio('job', id, c.job === id, t)).join(' &ensp; ')}</div><p class="foe" role="status">${f ? esc(f.text) : ''}</p><button class="act" data-do="shut">${f ? 'Back' : 'It’s ready'}</button></div>`);
  [...e.querySelectorAll('.mine,.shop')].forEach((x, i) => { x.scrollTop = scroll[i] || 0; });
}

// ---------- the steps
const factionBar = () => (LOCKED ? '' : `<div class="factions" role="radiogroup" aria-label="Faction">${FACTION_LIST.map((f) => `<button role="radio" aria-checked="${f === FACTION}" tabindex="${f === FACTION ? 0 : -1}" data-do="faction|${f}">${VIEW[f].label}</button>`).join('')}</div>`);
const HTML = {
  name: () => `${factionBar()}<form><h1>Identify yourself to ${ASK[FACTION].to}.</h1><input maxlength="40" autocomplete="off" spellcheck="false" aria-label="Your name" value="${esc(c.captain)}"><button class="link" data-do="named">Continue</button></form>`,
  self: () => (scene ? still2 : float)(FLOAT.self),
  good: () => float(FLOAT.good),
  bad: () => float(FLOAT.bad),
  job: () => (scene
    ? `<h1>${ASK[FACTION].serve}</h1><div class="panel"><div class="jobs" role="radiogroup" aria-label="Your job"></div><div class="gives" role="status"></div><div class="takes" role="status"></div></div><div class="foot"></div><div class="card"></div>`
    : !V.jobs
      ? `<h1>${ASK[FACTION].serve}</h1><div class="jobs" role="radiogroup" aria-label="Your job"></div><div class="gives" role="status"></div><div class="takes" role="status"></div><div class="foot"></div>`
      : `<h1>${ASK[FACTION].serve}</h1><div class="jobs" role="radiogroup" aria-label="Your job"></div><div class="gives" role="status"></div><div class="takes" role="status"></div><div class="foot"></div>`),
  skills: () => '<h1>What are you good at?</h1><div class="sub" data-t="ask"></div><div class="hex big" role="group" aria-label="Your skills"></div><div class="tell" data-t="web" role="status"></div><div class="foot"></div>',
  gone: () => {
    const q = V.jobs ? person(c) : facStartPayload();
    const orderText = V.jobs ? `First order: ${JOBS[q.job][0].toLowerCase()}${JOBS[q.job].slice(1)}.` : `${BACKGROUNDS[facBg]?.place || ASK[FACTION].name}.`;
    return `<h1>${q.ship?.id === 'blank' ? 'Your ship’s ready' : `${esc(q.ship?.name)} is yours`}, Captain ${esc(spoken(c.captain))}.</h1><p class="sub">${esc(orderText)}</p><button class="link" data-do="back">Change something</button>`;
  },
};
const BACK = { self: 'name', job: 'self', good: 'job', bad: 'good', skills: 'bad', gone: 'job' };
let since = 0, ends = null, own = [];
function go(to, fromC = c) {
  if (['good', 'skills'].includes(to) && step === 'job') before = fromC.life === 'custom' && !whole(fromC) ? none(fromC) : fromC;
  if (to === 'job' && step === 'good') c = away();
  since = performance.now();
  clearTimeout(wait); const old = $('.step:not(.off)'); step = to;
  audio.setStep(to);
  if (to === 'self') c = { ...c, person: [] };
  if (to === 'good') for (const id of [...c.good]) c = past(c, id);
  if (to === 'bad' && c.bad) c = past(c, c.bad);
  look = null; was = {};
  if (old) { old.classList.add('off'); old.inert = true; setTimeout(() => { const s = old.querySelector('.berths'); if (s) $('.stage').append(s); old.remove(); }, 650); }
  const e = document.createElement('section'); e.className = `step ${to}`; e.innerHTML = HTML[to](); $('.stage').append(e);
  if (to === 'job' && V.jobs && !scene) e.querySelector('.foot').before($('.berths'));
  close = null;
  words = [...e.querySelectorAll('.word')].map((b, i, l) => ({ b, at: SPOT[l.length][i], k: i * 1.7 + 1 }));
  mouse = null; draw(); lay(performance.now() / 1000);
  const h = e.querySelector('input') || e.querySelector('h1'); if (h.matches('h1')) h.tabIndex = -1; h.focus({ preventScroll: true });
}
function draw() {
  root.dataset.step = step; picture();
  if (FLOAT[step]) drawFloat(FLOAT[step]);
  if (step === 'job') drawJob();
  if (step === 'skills') { web(); put('.foot', `<button class="act" data-do="skilled" ${left(c) ? 'disabled' : ''}>Continue</button>`); }
  drawShips(); yards();
  $('.stage').inert = yard;
  $('.back').hidden = step === 'name' || step === 'gone' || yard;
  const mb = $('.mute'); if (mb) { mb.textContent = audio.muted ? 'Sound off' : 'Sound on'; mb.setAttribute('aria-pressed', !audio.muted); mb.hidden = yard; }
  if (c.life === 'custom' && told()) made = { good: c.good, bad: c.bad, points: c.points };
  if (step !== 'gone') try { localStorage.setItem(KEY, JSON.stringify({ c, step, before, made, facBg, facShip })); } catch { /* as above */ }
}

// ---------- animation clock: floating words (stills / custom), energy line, live 3D world, tag/callout projection
const near = (b, x, y) => { const w = b.w / 2 + 16 * u, h = b.h / 2 + 12 * u, dx = x - b.x, dy = y - b.y, k = 1 / Math.max(1e-6, Math.hypot(dx / w, dy / h)); return k < 1 ? [b.x + dx * k, b.y + dy * k] : [b.x, b.y]; };
function sheet([ax, ay], [bx, by]) { const k = Math.min(2, devicePixelRatio || 1), m = 48 * u, x = Math.floor(Math.min(ax, bx) - m), y = Math.floor(Math.min(ay, by) - m), w = Math.ceil((Math.abs(bx - ax) + 2 * m) / 160) * 160, h = Math.ceil((Math.abs(by - ay) + 2 * m) / 160) * 160, W = Math.round(w * k), H = Math.round(h * k); if (spark.width !== W || spark.height !== H) { spark.width = W; spark.height = H; spark.style.width = `${w}px`; spark.style.height = `${h}px`; } spark.style.transform = `translate(${x}px,${y}px)`; pen.setTransform(k, 0, 0, k, -x * k, -y * k); }
function line(a, b, t, k) {
  const [ax, ay] = a, [bx, by] = b, l = Math.hypot(bx - ax, by - ay); if (l < 4) return; sheet(a, b);
  const nx = -(by - ay) / l, ny = (bx - ax) / l, n = Math.max(6, Math.round(l / (14 * u))), off = (s, q) => Math.sin(q * Math.PI) * Math.min(1, l / (260 * u)) * u * (Math.sin(q * 9 + t * 3.1 + s * 2.1) * 7 + Math.sin(q * 23 - t * 7.3 + s * 4.7) * 3.4 + Math.sin(q * 57 + t * 17 + s) * 1.7), rgb = FLOAT[step]?.foe ? '255,159,99' : '159,240,226';
  pen.globalCompositeOperation = 'lighter'; pen.lineCap = 'round'; pen.lineJoin = 'round';
  for (const [s, w, o] of [[0, 15, .07], [0, 7, .13], [1, 1.5, .5], [2, 1.5, .38], [0, 2.6, .95]]) { pen.beginPath(); for (let i = 0; i <= n; i++) { const q = i / n, d = off(s, q) * (s ? 1.5 : 1); pen.lineTo(ax + (bx - ax) * q + nx * d, ay + (by - ay) * q + ny * d); } pen.strokeStyle = `rgba(${s ? rgb : w < 3 ? '225,255,250' : rgb},${o * k})`; pen.lineWidth = w * u; pen.stroke(); }
  for (let i = 0; i < 5; i++) { const q = (t * .55 + i / 5) % 1, d = off(0, q), x = ax + (bx - ax) * q + nx * d, y = ay + (by - ay) * q + ny * d, r = 7 * u, g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(235,255,252,${.9 * k})`); g.addColorStop(1, `rgba(${rgb},0)`); pen.fillStyle = g; pen.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (const [x, y] of [a, b]) { const r = 20 * u, g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${.55 * k})`); g.addColorStop(1, `rgba(${rgb},0)`); pen.fillStyle = g; pen.fillRect(x - r, y - r, 2 * r, 2 * r); }
}
function quiet() {
  const o = root.getBoundingClientRect(), l = words.filter((w) => !own.includes(w)).map((w) => [w.x, w.y, w.w - 40 * u, w.h - 24 * u]), atR = document.createRange();
  for (const e of root.querySelectorAll('.step:not(.off) :is(h1,.mid,.hint)')) { atR.selectNodeContents(e); const b = atR.getBoundingClientRect(); if (b.width) l.push([b.left - o.left + b.width / 2, b.top - o.top + b.height / 2, b.width, b.height]); }
  pen.globalCompositeOperation = 'destination-out'; pen.fillStyle = '#0006'; for (const [x, y, w, h] of l) for (let i = 0; i < 6; i++) { const e = (22 - i * 4) * u; pen.beginPath(); pen.roundRect(x - w / 2 - e, y - h / 2 - e * .6, w + 2 * e, h + 1.2 * e, h / 2); pen.fill(); }
}
function lay(t) {
  const W = root.clientWidth, H = root.clientHeight, calm = still.matches;
  if (words.length) {
    const cx = W / 2, cy = H / 2 + (step === 'self' ? -72 : 0) * u;
    for (const w of words) {
      const [x, y] = w.at, d = calm ? 0 : 1;
      w.x = cx + x * 340 * u + d * Math.sin(t * .42 * (1 + w.k * .06) + w.k * 2) * 11 * u;
      w.y = cy + y * (step === 'self' ? 172 : 186) * u + d * Math.cos(t * .5 * (1 + w.k * .05) + w.k) * 9 * u;
      w.w = w.b.offsetWidth; w.h = w.b.offsetHeight;
      w.b.style.transform = `translate(${(w.x - W / 2).toFixed(1)}px,${(w.y - H / 2).toFixed(1)}px) translate(-50%,-50%)`;
    }
  }
}
const PACE = 2 * Math.PI / 60 / Math.sqrt(3.4);
let mark = null;
function behind() { const { g, fb } = turns[0]; if (!g) return false; if (mark?.g === g && mark.s && performance.now() - mark.t < 3000 && g.getSyncParameter(mark.s, g.SYNC_STATUS) === g.UNSIGNALED) return true; if (mark?.g === g && mark.s) g.deleteSync(mark.s); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.clear(g.DEPTH_BUFFER_BIT); mark = { g, t: performance.now(), s: g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0) }; g.flush(); return false; }

// project 3D ship tags and close-up callouts cleanly into the viewport with anti-overlap and viewport clamping
function place() {
  if (!scene) return;
  const W = root.clientWidth, H = root.clientHeight, quietNow = scene.w.fly ? 0 : 1;
  const atPos = (e, q, k, clampX = 0) => {
    const show = !!q && k > 0;
    e.classList.toggle('on', show);
    if (q) {
      const px = Math.max(clampX, Math.min(W - clampX, q[0] * W)), py = Math.max(76 * u, Math.min(H - 24 * u, q[1] * H));
      e.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`;
    }
  };
  const tags = [...root.querySelectorAll('.tag')];
  const placedTags = tags.map((e) => ({ e, q: scene.ship(c.life, e.dataset.id), w: (e.querySelector('b')?.offsetWidth || 120) }));
  // Gently separate any two ship tags that project close together on screen
  placedTags.sort((a, b) => (a.q?.[0] ?? 0) - (b.q?.[0] ?? 0));
  for (let i = 0; i < placedTags.length; i++) {
    const a = placedTags[i]; if (!a.q) { a.e.classList.toggle('on', false); continue; }
    for (let j = 0; j < i; j++) {
      const b = placedTags[j]; if (!b.q) continue;
      if (Math.abs(a.q[0] - b.q[0]) * W < (a.w + b.w) * .55 && Math.abs(a.q[1] - b.q[1]) * H < 44 * u) {
        a.q = [a.q[0], Math.max(.14, b.q[1] - 48 * u / H)];
      }
    }
    atPos(a.e, a.q, quietNow, a.w * .55 + 16);
  }
  const l = [...root.querySelectorAll('.call')];
  if (l.length) {
    const q = scene.parts(c.life, close);
    const all = l.map((e, i) => ({ e, q: q[i], w: e.w ||= Math.max(...[...e.children].map((x) => x.offsetWidth)) + 26 * u }));
    for (const x of all) if (!x.q) x.e.classList.toggle('on', false);
    const o = all.filter((x) => x.q).sort((a, b) => b.q[0] - a.q[0]);
    o.forEach((x, i) => {
      let y = Math.max(96 * u, Math.min(H - 28 * u, x.q[1] * H));
      const xPx = Math.min(W - x.w - 16, Math.max(540 * u, x.q[0] * W));
      x.px = xPx;
      const minGap = Math.max(68, 80 * u);
      for (const z of o.slice(0, i)) {
        if (xPx + x.w > z.px && xPx < z.px + z.w && Math.abs(y - z.y) < minGap) y = Math.max(88 * u, z.y - minGap - 4);
      }
      x.y = y;
      x.e.style.setProperty('--up', `${Math.max(0, (x.q[1] * H - y) / u).toFixed(1)}px`);
      x.e.classList.toggle('on', quietNow > 0);
      x.e.style.transform = `translate(${xPx.toFixed(1)}px,${Math.min(H - 20 * u, x.q[1] * H).toFixed(1)}px)`;
    });
  }
}

let then = 0, dirty = false, pace = .016, lazy = 0, slow = 0, odd = 0;
function tick(ms) {
  requestAnimationFrame(tick);
  if (scene ? scene.behind() : behind()) return;
  const t = ms / 1000, real = t - then, dt = Math.min(.1, real), calm = still.matches; then = t;
  const F = FLOAT[step], W = root.clientWidth, H = root.clientHeight;
  lay(t);
  const on = F ? F.on() : [];
  glow += ((F && on.length ? 1 : 0) - glow) * Math.min(1, dt * (F && on.length ? 7 : 4));
  if (glow > .01 || dirty) { pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, spark.width, spark.height); dirty = glow > .01; if (spark.hidden === dirty) spark.hidden = !dirty; }
  if (!F || !on.length) { if (ends && glow > .01) { line(...ends, calm ? 1 : t, glow); quiet(); } else ends = null; }
  else if (glow > .02) { const a = words.find((w) => w.b.dataset.id === on[0]), b = on[1] && words.find((w) => w.b.dataset.id === on[1]); if (a && b) { ends = [near(a, b.x, b.y), near(b, a.x, a.y)]; line(...ends, calm ? 1 : t, 1.25 * glow); own = [a, b]; quiet(); } else if (a && F.need > 1) { const m = mouse || [W / 2, H / 2], e = near(a, ...m); if (Math.hypot((m[0] - a.x) / (a.w / 2 + 16 * u), (m[1] - a.y) / (a.h / 2 + 12 * u)) > 1) { ends = [e, m]; line(...ends, calm ? 1 : t, glow); own = [a]; quiet(); } } }
  if (scene) { scene.calm = calm; scene.tick(dt); place(); }
  else if (step === 'job' && !yard && c.life) {
    pace += (dt - pace) * .05; odd ^= 1;
    turns.forEach((s, i) => { const sel = berth[i].dataset.ship === c.ship; s.hot += ((sel ? 1 : c.ship ? .1 : .55) - s.hot) * Math.min(1, dt * 6); if (!calm) s.angle += dt * PACE * (1 + 2.4 * Math.sin(s.angle) ** 2); if (lazy < 2 ? pace < .03 || i === odd : (s.rest = (s.rest ?? i * .2) - dt) < 0) { s.rest = .4; s.fine = lazy ? .55 : 1; s.draw(calm); } });
    if (!calm && (slow += Math.min(1, real)) > 1.5 && lazy < 2 && pace > .05) { lazy++; slow = 0; pace = .02; }
  }
}

// ---------- input
const fit = () => { scene?.size(); const w = root.clientWidth, h = root.clientHeight; if (!w) return; u = Math.max(2 / 3, Math.min(2, w / 1920, h / 1080)); root.style.setProperty('--u', u.toFixed(4)); const W = Math.max(w, h * 16 / 9, 1920 * u); root.style.setProperty('--w', `${W}px`); root.style.setProperty('--fit', Math.min(1, h * 16 / 9 / W).toFixed(3)); root.style.setProperty('--over', `${Math.max(0, (W * 9 / 16 - h) / 2)}px`); };
const DO = {
  faction: (f) => {
    if (!Object.hasOwn(VIEW, f) || f === FACTION) return;
    const typed = $('.step:not(.off) input')?.value?.trim() || c.captain;
    try { if (typed) sessionStorage.setItem('nmb-ng-name', typed); } catch { /* ignore */ }
    const next = new URL(location.href); next.searchParams.set('faction', f);
    location.href = next.toString();
  },
  mute: () => { audio.setMuted(!audio.muted); },
  named: () => { const c2 = called(c, $('.step:not(.off) input')?.value); if (!c2.captain) return $('.step:not(.off) input')?.focus(); c = c2; go('self'); },
  trait: (v) => { c = trait(c, v); },
  next: () => { if (c.person.length === 2) go('job'); },
  past: (v) => { c = past(c, v); },
  skilled: () => { if (!left(c)) go('job'); },
  more: (k) => { look = k; c = point(c, k, c.points[k] + 1); },
  less: (k) => { look = k; c = point(c, k, c.points[k] - 1); },
  near: (v) => { close = v; },
  take: (v) => {
    if (!V.jobs) { facShip = v; close = null; return; }
    c = sail(c, v); close = null;
    if (v === 'blank') yard = true;
  },
  facbg: (v) => { close = null; if (FAC_BGS.some(([id]) => id === v)) facBg = v; },
  life: (v) => { close = null; const wasC = c; c = live(c, v); if (v === 'custom' && !whole()) go(told() ? 'skills' : 'good', wasC); },
  again: (v) => go(v),
  ship: (v) => { c = sail(c, v); if (v === 'blank' && !c.design?.parts.length) yard = true; },
  other: (v) => { const l = LIVES.custom.ships.slice(0, 3); first = l[(l.indexOf(first) + +v + 3) % 3]; if (c.ship !== 'blank') c = { ...c, ship: null }; },
  job: (v) => { c = order(c, v); },
  buy: (v) => { c = build(c, v); },
  strip: (v) => { c = strip(c, v); },
  yard: () => { yard = true; },
  shut: () => { yard = false; },
  back: () => { if (close) close = null; else go(BACK[step] || 'name'); },
  start: () => {
    const q = V.jobs ? person(c) : facStartPayload();
    if (!q.ok) return;
    if (globalThis.parent !== globalThis) parent.postMessage({ start: q }, location.origin === 'null' ? '*' : location.origin);
    go('gone');
    try { localStorage.removeItem(KEY); } catch { /* as above */ }
  },
};
const act = (s) => {
  const [what, v] = s.split('|'), atStep = step, open = yard;
  DO[what]?.(v);
  if (step === atStep) draw();
  if (yard && !open) $('.yard .act')?.focus({ preventScroll: true });
  if (!yard && open) $('.foot .act')?.focus({ preventScroll: true });
};
const wakeAudio = () => audio.unlock();
root.addEventListener('pointerdown', wakeAudio, { once: true });
root.addEventListener('keydown', wakeAudio, { once: true });
root.addEventListener('submit', (e) => { e.preventDefault(); wakeAudio(); act('named'); });
let hit = {};
root.addEventListener('click', (e) => {
  wakeAudio();
  const b = e.target.closest('[data-do]');
  if (e.detail && b && !yard && (performance.now() - since < (step === 'job' ? 650 : 400) || (b.matches('.word') && b === hit.b && performance.now() - hit.t < 400))) return;
  hit = { b, t: performance.now() };
  if (b && !b.disabled) { if (b.form) e.preventDefault(); act(b.dataset.do); }
});
root.addEventListener('input', (e) => { wakeAudio(); root.classList.toggle('named', !!e.target.value.trim()); });
root.classList.toggle('named', !!c.captain);
root.addEventListener('pointermove', (e) => { const B = root.getBoundingClientRect(); mouse = [e.clientX - B.left, e.clientY - B.top]; if (!still.matches) { root.style.setProperty('--mx', (mouse[0] / B.width * 2 - 1).toFixed(3)); root.style.setProperty('--my', (mouse[1] / B.height * 2 - 1).toFixed(3)); } });
const see = (e) => {
  const w = e.target.closest?.('.word'); if (FLOAT[step]) hint(w?.dataset.id);
  if (e.type === 'focusin' && w) { const q = words.find((x) => x.b === w); if (q && w.matches(':focus-visible')) mouse = [q.x, q.y]; }
  const id = e.target.closest?.('.skill')?.dataset.k; if (step !== 'skills' || !id || look === id) return; look = id; web();
};
root.addEventListener('pointerover', see); root.addEventListener('focusin', see);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && (!$('.back').hidden || yard || close)) { e.preventDefault(); return act(yard ? 'shut' : 'back'); }
  const step1 = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key], g = e.target.closest?.('.skill');
  if (g && step1) { e.preventDefault(); return act(`${step1 > 0 ? 'more' : 'less'}|${g.dataset.k}`); }
  const r = e.target.closest?.('[role=radio],.word');
  if (r && step1) {
    e.preventDefault();
    const word = r.matches('.word'), l = [...r.closest('[role=radiogroup],.words').querySelectorAll('[role=radio],.word')], way = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1, to = l[(l.indexOf(r) + way + l.length) % l.length];
    const key = to.dataset.do;
    if (!word && key !== 'ship|blank' && key !== 'life|custom' && !key.startsWith('near') && !key.startsWith('faction')) { keyed = true; act(key); keyed = false; }
    (root.querySelector(`.step:not(.off) [data-do="${CSS.escape(key)}"],.berths [data-do="${CSS.escape(key)}"],.yard [data-do="${CSS.escape(key)}"],.tags [data-do="${CSS.escape(key)}"]`))?.focus({ preventScroll: true });
  }
});
new ResizeObserver(() => { fit(); draw(); lay(performance.now() / 1000); }).observe(root);
fit(); go(step); requestAnimationFrame(tick);
scene?.start(() => root.classList.add('ready')).catch((e) => { console.error(e); const q = new URLSearchParams(location.search); q.set('stills', ''); location.search = `?${q}`; });
if (V.jobs && !scene) setTimeout(() => { for (const id of LIFE) { const i = new Image(); i.sizes = '58vw'; i.srcset = [1280, 1920].map((x) => `${PIC}job-${id}-${x}.webp ${x}w`).join(); } }, 1200);
if (V.jobs && !scene) setTimeout(() => { for (const id of ['role1', 'role3', 'craft2', 'ship1']) ready(id).catch(() => {}); }, 1500);
globalThis.newGame = { get c() { return c; }, set c(v) { c = mend(v); draw(); }, get step() { return step; }, get faction() { return FACTION; }, go, person: () => (V.jobs ? person(c) : facStartPayload()), act, turns, get live() { return scene; }, audio, place };
