// The page of the firing solution test: hands, clock, words and the choice of what is on. Rules: lock.js. Lines: lock-hud.js. Space: lock-stage.js. Sound: lock-ears.js
// ?fight=0…3 &ship=small|own|capital &seed= &go: begins at once, &fine: the full picture also without a graphics chip   window.lock: for the browser test
import { Bench, TIME } from './lock-bench.js'; import { CHAIN, Fight, HOW, pointed } from './lock.js'; import { FIGHTS, HULLS, MISSILES, MOVES, NAMES, SHIPS, TERMS as W, hullOf } from './lock-ships.js'; import { Lesson } from './lock-lesson.js'; import { Hud, MARK } from './lock-hud.js'; import { FINER, LockStage, OWN_END, SKY, castOf } from './lock-stage.js'; import { Card } from './fleet-govern.js'; import { Fence, Halves } from './lock-card.js'; import { WORLD } from './lock-near.js'; import { Ears } from './lock-ears.js'; import { Hand, choices, points } from './lock-cursor.js'; import { partOf } from './lock-shot.js'; import { FLEETS, fleetOf, modelOf, surprise } from './lock-fleets.js'; import { STRONG } from './lock-few.js';
import { BY_FACTION, CUSTOM_PRESETS, FACTION_ORDER, PLAN_SCENARIOS, SETTLED_HOW, buildFightSpec, defaultCustom, randomCustom, rosterOf, traitsOf } from './lock-roster.js';
import { SLUGS, qChoices } from './lock-plan.js';
import { CombatRun, GOAL_KINDS, PORT_EVERY, RENOWN_RANKS, TERRAINS } from './lock-run.js';
import { AFTERMATH_CFG, AftermathState, applyBattleCasualties, buildWrecksFromFight, defaultDemoWrecks, repairCost, resolveEject } from './lock-aftermath.js';
import { AftermathStage } from './lock-aftermath-view.js';
const $ = (id) => document.getElementById(id), marks = $('marks'), g = marks.getContext('2d'), q = new URLSearchParams(location.search), still = matchMedia('(prefers-reduced-motion:reduce)').matches, KEPT = 'nmb-lock-setup', ears = new Ears();
let set = { mode: 'custom', settled: true, skipLesson: false, slug: 'standard', terrain: 'open', scenario: 'standard', custom: defaultCustom(), fight: 0, fleet: 'exu', ship: 'own', hull: 'order', foe: 'cng', size: 'small', crew: 'steady', sensors: 'fair', counter: 'some', jets: 'some', theirs: 'steady', eyes: null, jam: null, prefer: 'guns', how: { ...HOW }, shot: 'beam' };
try { const s = JSON.parse(localStorage.getItem(KEPT)); if (s) set = { ...set, ...s, how: { ...HOW, ...s.how }, custom: s.custom?.own ? s.custom : defaultCustom() }; if (set.how.paint === 'perfect') set.how.paint = 'aim'; /* a setup from before the perfect shot */ } catch { /* nothing kept */ }
if (q.has('run')) set.mode = 'run'; else if (q.has('custom')) set.mode = 'custom'; else if (q.has('fight') || q.has('fleet') || q.has('foe') || q.has('size') || q.has('ship') || q.has('hull')) set.mode = 'quick';
if (q.get('scenario') && PLAN_SCENARIOS[q.get('scenario')]) { set.scenario = q.get('scenario'); const p = PLAN_SCENARIOS[set.scenario].preset; if (p) set.custom = p(); }
if (q.get('slug') && SLUGS.some((s) => s.id === q.get('slug'))) set.slug = q.get('slug');
if (q.get('terrain') && TERRAINS[q.get('terrain')]) set.terrain = q.get('terrain');
if (q.has('fight')) set.fight = Math.max(0, Math.min(FIGHTS.length - 1, +q.get('fight') || 0)); if (SHIPS[q.get('ship')]) set.ship = q.get('ship'); if (!SHIPS[set.ship]) set.ship = 'own'; if (q.has('hull')) set.hull = q.get('hull'); if (!HULLS[set.hull]) set.hull = 'order'; for (const k of ['fleet', 'foe']) { if (FLEETS[q.get(k)]) set[k] = q.get(k); if (!FLEETS[set[k]]) set[k] = k === 'foe' ? 'cng' : 'exu'; } if (q.has('size')) set.size = q.get('size'); fits();
const URL_OVER = { ...(q.has('realguns') && { realGuns: true }), ...(q.get('model') && { model: q.get('model') }) };
// a faction does not build every size: then the next smaller one
function fits() { if (!modelOf(set.fleet, set.ship)) set.ship = 'small'; if (!FLEETS[set.foe][set.size]) set.size = 'small'; }
// the difficulty test (ladder-page.js) plays the same fights in its own order: it stands before this file and takes the place of the setup, the tutorial and the end
const LAD = window.LADDER || null; if (LAD) set = { ...set, mode: 'quick', settled: false, ...LAD.set, how: { ...HOW } };
const KEPT_RUN = 'nmb-lock-run';
let _savedRun = null; try { _savedRun = JSON.parse(localStorage.getItem(KEPT_RUN)); } catch { /* none */ }
const S = { f: null, stage: null, hud: null, cur: { x: innerWidth / 2, y: innerHeight / 2 }, weave: false, last: 0, held: null, paused: false, over: false, made: -1, tally: null, lesson: null, ears, hand: new Hand(), menu: null, menuKind: null, aftermath: null, afStage: null, afAskLeave: false, afAskAction: null, afFromRun: false, afUiKey: '', afLoading: 0, oneOffFight: null, eject: null, afLast: 0, run: _savedRun ? CombatRun.fromJSON(_savedRun) : new CombatRun({ seed: 1 + Math.floor(Math.random() * 99999), ownModel: set.custom?.own?.model || 'exuPship2' }), runEnc: null }; window.lock = S;
const keepRun = () => { if (!LAD) try { localStorage.setItem(KEPT_RUN, JSON.stringify(S.run.toJSON())); } catch { /* not kept */ } };
// the digits of the HUD wait for no letter on the page: without this the first ones stand in another font
for (const w of [400, 500, 600]) document.fonts?.load?.(`${w} 30px "Saira Condensed"`, 'Aa0123456789.')?.catch?.(() => {});
const keep = () => { if (!LAD) try { localStorage.setItem(KEPT, JSON.stringify(set)); } catch { /* not kept */ } }, say = (t) => { $('where').textContent = t; $('where').hidden = !t; }, fault = (t) => { say(''); const p = document.createElement('p'); p.className = 'fault'; p.role = 'alert'; p.textContent = t; $('start').prepend(p); $('start').scrollTop = 0; }; // on the first screen, on top: a word under it nobody would see

// ---------- the setup
const KEYS = 10; /* s of a fight in which all keys stand at the bottom */
const CREW = { green: 'Green', steady: 'Steady', veteran: 'Veteran' }, SENSORS = { poor: 'Poor', fair: 'Fair', sharp: 'Sharp' }, SEES = [['poor', { name: 'Poor', says: `Everything takes longer to solve, and you read their state off the ship itself.` }], ['fair', { name: 'Fair', says: `No readouts. Burn marks, fires and a red shield show the state of a ship.` }], ['sharp', { name: 'Sharp', says: `One slim line beside each ship shows its hull and shield. You also solve faster.` }]], COUNTER = { none: 'None', some: 'Some', strong: 'Strong' }, JETS = { none: 'None', some: 'Some', heavy: 'Heavy' };
const TOGGLES = { dips: ['Time slows down at the moments that count', 'Always full speed'], chain: [`A crippled ship you've ${W.solved} opens a ${W.chain}`, `One perfect click, one shot`], drags: ['Time slows down on the heaviest hits', 'Heavy hits land at full speed'], deaths: ['Some ships get a scene when they are destroyed', 'No scene when a ship is destroyed'], lead: ['Aim ahead of the ship', 'Aim at the ship itself'], crew: ['Your crew keep solving two more ships', 'You solve every ship yourself'], turns: ['Their shots come one after another', 'They can all shoot at the same moment'], sweep: ['One perfect dodge breaks the lock of every ship that fires at that moment', 'One dodge breaks the lock of one ship'], sides: ['A side that was hit takes more the next time', 'Every hit counts the same'], twice: ['Two quick right clicks are an emergency burn', 'Only holding X is an emergency burn'], swings: ['A capital ship turns a loaded side to them after a dodge', 'A capital ship turns only when you say so'], theirs: ['They weave too', 'They only dodge'], brief: [`A second ${W.perfect} soon after gets a short scene`, `Every ${W.perfect} lets you pick the spot`], split: ['A gun that can\'t reach your target fires at your next one', 'All guns fire at your target, or not at all'], feeds: ['A perfect dodge brings your next full strike', 'A dodge is only a dodge'], learn: ['All ships aim better as the fight goes on', 'Aim stays the same during the fight'], hides: ['An emergency burn removes half of what they have learned', 'An emergency burn only breaks the locks on you'], apart: ['A dodge and a strike never fall together', 'They can fall together'] }, PAINT = { aim: 'You pick the spot', off: 'Like any other strike', key: 'Press C to draw a line' }, SHOT = { beam: 'Draw a line with the beam', slugs: 'Put slugs in a circle' };
const row = (what, l, now) => `<div class="row" role="group">${Object.entries(l).map(([k, n]) => `<button data-set="${what}" data-to="${k}" aria-pressed="${now === k}">${n}</button>`).join('')}</div>`;
// the ships of the setup are pictures of the real ones, all in one file: a row for each faction, a column for each size (tools: tests/aa_lock_visual_e2e.py, dock)
const SIZES = { small: 'Escort', cruiser: 'Cruiser', capital: 'Capital ship' }, FLY = { small: 'small', own: 'cruiser', capital: 'capital' }, NUMBER = ['', 'One', 'Two', 'Three', 'Four', 'Five'], DOCK = ['exu', 'cng', 'gfd', 'jsn', 'mma', 'nmb', 'spc', 'uic', 'asi'], built = (f, z) => (FLEETS[f][z] ? z : 'small'), ship = (f, z) => `<i class="ship" style="background-position:${Object.keys(SIZES).indexOf(built(f, z)) * 50}% ${DOCK.indexOf(f) * 12.5}%"></i>`;
// the cruisers that share a size have a picture file of their own, one row, in the order of HULLS without the first
const drawn = (k) => (k && k !== 'order' ? `<i class="ship hull" style="background-position:${(Object.keys(HULLS).indexOf(k) - 1) * 100}% 0"></i>` : null);
const view = (f, z, name, what, says, k) => `<div class="view">${drawn(k) || ship(f, z)}<p><b>${name}</b> ${what}</p></div><p class="pick">${says}</p>`, cards = (what, now, z) => `<div class="cards" role="group">${Object.entries(FLEETS).map(([k, F]) => `<button data-set="${what}" data-to="${k}" aria-pressed="${now === k}">${ship(k, z)}${F.short}</button>`).join('')}</div>`;
const sizes = (what, l, now, fleet) => `<div class="row seg" role="group">${l.map(([k, z, name]) => `<button data-set="${what}" data-to="${k}" aria-pressed="${now === k}"${FLEETS[fleet][z] ? '' : ` disabled title="They don't build one"`}>${name}</button>`).join('')}</div>`;
// a line of choices, and one sentence about the one that is chosen
const pick = (what, l, now) => `<div class="row" role="group">${l.map(([k, x]) => `<button data-set="${what}" data-to="${k}" aria-pressed="${`${now}` === `${k}`}">${x.name}</button>`).join('')}</div><p class="pick">${l.find(([k]) => `${now}` === `${k}`)?.[1].says || ''}</p>`, orders = () => pick('prefer', Object.entries(MOVES), set.prefer);
const facOpts = (cur) => FACTION_ORDER.map((f) => `<option value="${f}"${f === cur ? ' selected' : ''}>${FLEETS[f].short}</option>`).join('');
const hullOpts = (fleet, cur) => (BY_FACTION[fleet] || []).map((r) => `<option value="${r.model}"${r.model === cur ? ' selected' : ''}>${r.name} · ${r.clsName}</option>`).join('');
const lvOpts = (cur) => Array.from({ length: 10 }, (_, i) => i + 1).map((n) => `<option value="${n}"${n === +cur ? ' selected' : ''}>Lv ${n}</option>`).join('');
const roleOpts = (cur) => [['attack', 'Attack'], ['flanks', 'Flank'], ['runs', 'Kite']].map(([k, n]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${n}</option>`).join('');
const greatOpts = (cur) => [['auto', 'Hull default'], ['railgun', 'Railgun'], ['nevenium_lance', 'Nevenium Lance'], ['nevenium_cannon', 'Nevenium Cannon']].map(([k, n]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${n}</option>`).join('');
const slugOpts = (cur) => SLUGS.map((s) => `<option value="${s.id}"${s.id === cur ? ' selected' : ''}>${s.name}</option>`).join('');
const terrainOpts = (cur) => Object.values(TERRAINS).map((t) => `<option value="${t.id}"${t.id === cur ? ' selected' : ''}>${t.name}</option>`).join('');
const scenarioOpts = (cur) => Object.entries(PLAN_SCENARIOS).map(([k, s]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${s.name}</option>`).join('');
const gunSummary = (r) => `${r.guns} ${r.guns === 1 ? 'mount' : 'mounts'} (${r.barrels} ${r.barrels === 1 ? 'barrel' : 'barrels'})`;
function customBoard() {
  const C = set.custom || (set.custom = defaultCustom());
  const ownR = rosterOf(C.own.model), ownTraits = traitsOf(ownR).join(' · ');
  const escRows = C.escorts.length ? C.escorts.map((e, i) => {
    const r = rosterOf(e.model);
    return `<div class="roster-row"><div class="roster-top"><select class="fac-sel" aria-label="Escort ${i + 1} faction" data-c="escort-fac" data-i="${i}">${facOpts(r.fleet)}</select><select class="hull-sel" aria-label="Escort ${i + 1} hull" data-c="escort-hull" data-i="${i}">${hullOpts(r.fleet, r.model)}</select><select class="lv-sel" aria-label="Escort ${i + 1} level" data-c="escort-lv" data-i="${i}">${lvOpts(e.level)}</select><button class="del" data-act="del-escort" data-i="${i}" aria-label="Remove escort ${i + 1}">×</button></div><div class="row-meta"><span class="tag">${traitsOf(r).join(' · ')}</span><span>${r.len} m · ${gunSummary(r)}</span></div></div>`;
  }).join('') : `<p class="empty-note">No escorts. Add up to 4 from any faction.</p>`;
  const foeRows = C.foes.map((e, i) => {
    const r = rosterOf(e.model);
    return `<div class="roster-row"><div class="roster-top"><select class="fac-sel" aria-label="Enemy ${i + 1} faction" data-c="foe-fac" data-i="${i}">${facOpts(r.fleet)}</select><select class="hull-sel" aria-label="Enemy ${i + 1} hull" data-c="foe-hull" data-i="${i}">${hullOpts(r.fleet, r.model)}</select><select class="lv-sel" aria-label="Enemy ${i + 1} level" data-c="foe-lv" data-i="${i}">${lvOpts(e.level)}</select><select class="role-sel" aria-label="Enemy ${i + 1} role" data-c="foe-role" data-i="${i}">${roleOpts(e.does || 'attack')}</select>${C.foes.length > 1 ? `<button class="del" data-act="del-foe" data-i="${i}" aria-label="Remove enemy ${i + 1}">×</button>` : ''}</div><div class="row-meta"><span class="tag">${traitsOf(r).join(' · ')}</span><span>${r.len} m · ${gunSummary(r)}</span></div></div>`;
  }).join('');
  return `<div class="presets"><span>Presets</span>${Object.entries(CUSTOM_PRESETS).map(([k, p]) => `<button data-act="preset" data-to="${k}" title="${p.says}">${p.name}</button>`).join('')}<span class="plan-bar"><label>Scenario <select aria-label="Scenario" data-c="scenario">${scenarioOpts(set.scenario || 'standard')}</select></label><label>Terrain <select aria-label="Terrain" data-c="terrain">${terrainOpts(set.terrain || 'open')}</select></label><label>Slugs <select aria-label="Slug type" data-c="slug">${slugOpts(set.slug || 'standard')}</select></label></span></div>
<section class="side"><h2>You</h2>
<div class="own-card"><b>${ownR.name}</b><div class="meta">${FLEETS[ownR.fleet].name} · ${ownR.clsName} · ${ownR.len} m · ${gunSummary(ownR)} · ${ownTraits}</div></div>
<div class="roster-row"><div class="roster-top"><select class="fac-sel" aria-label="Your faction" data-c="own-fac">${facOpts(ownR.fleet)}</select><select class="hull-sel" aria-label="Your hull" data-c="own-hull">${hullOpts(ownR.fleet, ownR.model)}</select><select class="lv-sel" aria-label="Your level" data-c="own-lv">${lvOpts(C.own.level)}</select><select class="great-sel" aria-label="Great weapon" data-c="own-great">${greatOpts(C.own.great || 'auto')}</select></div></div>
<div class="subhead"><h3>Own escorts (${C.escorts.length}/4)</h3>${C.escorts.length < 4 ? `<button data-act="add-escort">+ Add escort</button>` : ''}</div>
<div class="roster-list">${escRows}</div></section>
<section class="side"><h2>Enemies (${C.foes.length}/8)</h2>
<div class="subhead"><h3>Any mix of hulls and levels</h3>${C.foes.length < 8 ? `<button data-act="add-foe">+ Add enemy</button>` : ''}</div>
<div class="roster-list">${foeRows}</div></section>`;
}
function runBoard() {
  const R = S.run;
  if (!S.runEnc || S.runEnc.port !== R.atPort) S.runEnc = R.nextFight();
  const enc = S.runEnc, ownR = rosterOf(R.ownModel);
  const rankBar = RENOWN_RANKS.map((rk) => `<span class="rank${rk === R.renown ? ' on' : ''}">${rk}</span>`).join('');
  const rivalsHtml = R.rivals.length ? R.rivals.map((rv) => `<div class="rival-line"><span class="tag">${rv.name}</span><span>${rosterOf(rv.model).name} (${rv.alive ? 'active' : 'defeated'})</span></div>`).join('') : '<span class="empty-note">No rivals yet — paths cross during the run.</span>';
  const body = R.atPort
    ? `<div class="own-card"><b>Port stop (after fight ${R.fightNo})</b><div class="meta">Hull: ${Math.round(R.hullFrac * 100)}% · Bounties: ${R.bounty} cr · Every ${PORT_EVERY} fights opens port refit.</div><div class="row port-btns"><button class="port-cta" data-act="port-repair">Repair hull & leave port</button><button class="port-sec" data-act="port-leave">Leave without repair</button></div></div>`
    : `<div class="own-card"><b>Fight ${enc.fightNo}${enc.isElite ? ` · ELITE: ${enc.eliteName}` : ''}${enc.rival ? ` · RIVAL: ${enc.rival.name}` : ''}</b><div class="meta">Terrain: ${TERRAINS[enc.terrain].name} · Goal: ${enc.goal ? GOAL_KINDS[enc.goal].name : 'Destroy enemies'} · Bounty: ${enc.reward} cr · Enemies: ${enc.custom.foes.map((x) => rosterOf(x.model).name).join(', ')}</div></div>`;
  const crewLine = `${R.crew.filter((m) => m.status === 'fit').length} fit` + (R.crew.some((m) => m.status === 'wounded') ? `, ${R.crew.filter((m) => m.status === 'wounded').length} wounded` : '') + (R.crew.some((m) => m.status === 'dead') ? `, ${R.crew.filter((m) => m.status === 'dead').length} dead` : '') + (R.crew.some((m) => m.status === 'missing') ? `, ${R.crew.filter((m) => m.status === 'missing').length} missing` : '');
  const invLine = R.inv && (R.inv.plate || R.inv.parts) ? ` · Salvage: ${R.inv.plate} plate, ${R.inv.parts} parts` : '';
  return `<section class="side"><h2>Commander & Ship</h2>
<div class="own-card"><b>${ownR.name}</b><div class="meta">Hull carried over: ${Math.round(R.hullFrac * 100)}% · Bounties: ${R.bounty} cr · Fights completed: ${R.fightNo}${invLine}</div><div class="meta">Crew: ${crewLine}</div></div>
<div class="run-ranks"><span>Commander Renown</span>${rankBar}</div>
<div class="roster-row"><div class="roster-top run-tools"><label>Slugs <select aria-label="Run slug type" data-c="slug">${slugOpts(set.slug || 'standard')}</select></label><button class="del" data-act="run-reset">New run</button></div></div>
<div class="subhead"><h3>Rivals (${R.rivals.length}/2)</h3></div><div class="rival-list">${rivalsHtml}</div></section>
<section class="side"><h2>${R.atPort ? 'Port' : 'Next encounter'}</h2>${body}
${R.history.length ? `<div class="subhead"><h3>Recent fights</h3></div><div class="roster-list">${R.history.slice(-3).reverse().map((h) => `<div class="row-meta">Fight ${h.fightNo}: ${h.won ? 'Won' : 'Lost'} · Efficiency ${h.eff}% · Renown ${h.renown} · Hull ${Math.round(h.hullFrac * 100)}%</div>`).join('')}</div>` : ''}</section>`;
}
function setup() {
  if (S.menu) menu(null);
  S.oneOffFight = null;
  closeAftermath();
  S.bench?.stops?.(); if (LAD) { S.over = true; S.f = S.bench = null; marks.classList.remove('live'); g.clearRect(0, 0, marks.width, marks.height); $('end').hidden = $('wait').hidden = $('keys').hidden = true; say(''); return LAD.setup(); }
  S.over = true; S.f = null; S.bench = null; S.lesson = null; $('teach').hidden = $('acts').hidden = true; marks.classList.remove('live'); g.clearRect(0, 0, marks.width, marks.height); $('end').hidden = $('wait').hidden = $('keys').hidden = true; const open = $('start').querySelector('.more')?.open; S.rest = $('start').querySelector('.rest')?.open; say('');
  const isCustom = set.mode === 'custom', isRun = set.mode === 'run', settled = set.settled !== false, ownCustom = isCustom ? rosterOf(set.custom?.own?.model || 'exuPship2') : null, foe = FLEETS[set.foe], own = FLEETS[set.fleet], hull = hullOf(set.ship, set.fleet, set.hull), F = FIGHTS[set.fight], they = set.fight ? (F.duels && set.ship === 'capital' ? 'capital' : foe.cruiser ? 'cruiser' : 'small') : set.size, two = 'Each of these ships counts as two.', says = set.fight && foe.ace ? (F.duels ? (own.ace ? 'Two against two.' : `They send two ships against your four. ${two}`) : `They send only two. ${two}`) : F.duels && own.ace ? `You bring one more ship, against four. ${two}` : set.fight && !foe.cruiser ? F.small : F.says, n = set.fight ? (foe.ace ? 2 : F.foes.length) : 1;
  const quickBody = `<section class="side"><h2>You</h2>${hull ? view(set.fleet, FLY[set.ship], own.name, hull.name, hull.says, set.hull) : view(set.fleet, FLY[set.ship], own.name, SHIPS[set.ship].name, own.says)}${cards('fleet', set.fleet, FLY[set.ship])}${sizes('ship', Object.entries(SHIPS).map(([k, x]) => [k, FLY[k], x.name]), set.ship, set.fleet)}${hull ? `<div class="row seg" role="group">${Object.entries(HULLS).map(([k, x]) => `<button data-set="hull" data-to="${k}" aria-pressed="${set.hull === k}">${x.name}</button>`).join('')}</div>` : ''}</section>
<section class="side"><h2>Enemy</h2>${view(set.foe, they, foe.name, n > 1 ? `${NUMBER[n]} ships` : SIZES[they], foe.says)}${cards('foe', set.foe, they)}${set.fight ? `<div class="row seg" role="group"><p>${foe.cruiser ? 'Their ships come in the sizes of this fight.' : 'They build no cruiser, so tougher escorts take that place.'}</p></div>` : sizes('size', Object.entries(SIZES).map(([k, x]) => [k, k, x]), set.size, set.foe)}</section>
<section class="fights"><h2>The fight</h2><div class="row seg" role="group">${Object.entries(FIGHTS).filter(([, x]) => !x.soon).map(([k, x]) => `<button data-set="fight" data-to="${k}" aria-pressed="${+k === set.fight}">${x.name}</button>`).join('')}</div><p class="pick">${says}</p></section>`;
  const showJets = isCustom ? ownCustom.shipKey === 'own' : !isRun && set.ship === 'own';
  const toggles = Object.entries(TOGGLES).filter(([k]) => !settled || !(k in SETTLED_HOW));
  $('start').innerHTML = `<div class="board"><header><h1>Firing solution</h1><p>Settled combat: real guns, faction shields, bone armor, Nevenium.</p><div class="mode" role="group"><button data-set="mode" data-to="custom" aria-pressed="${isCustom}">Any ship vs any ship</button><button data-set="mode" data-to="run" aria-pressed="${isRun}">The Run</button><button data-set="mode" data-to="quick" aria-pressed="${!isCustom && !isRun}">Quick match</button></div></header>
${isRun ? runBoard() : isCustom ? customBoard() : quickBody}
<footer>${isRun && S.run.atPort ? '' : `<button class="main" data-act="go">${isRun ? `Launch fight ${S.run.fightNo + 1}` : 'Take the bridge'}</button>`}<button class="skip-pill" data-act="toggle-skip" aria-pressed="${!set.skipLesson}">${set.skipLesson ? 'Tutorial: off' : 'Tutorial: on'}</button>${isRun ? '' : `<button data-act="any">${isCustom ? 'Random mix' : 'Surprise me'}</button>`}<button data-act="measure">Measure my PC</button></footer></div>
<details class="rest"${S.rest ? ' open' : ''}><summary>The controls</summary><div class="how"><b>Mouse</b><span>Keep the cursor on their circle until they're ${W.solved}.</span><b>Tab</b><span>Lock the ship at your cursor. Your cursor then stays on that ship. Press again for the next ship.</span><b>Left click</b><span>Fire when the lines with dots are inside the ${W.lock}. On the bright strip it's a ${W.perfect}: click the part of their ship that you want to hit. Below 60% of its hull, every ship shows two windows on its ring, and each part you break costs it a fifth. The magenta one starts the ${W.chain}: then click each time the line is in the gold. The teal one takes out its engines, and the ship is left for salvage.</span><b>Right click</b><span>Dodge when the red crescent touches the green, roll clear of fighter passes, pods, mines, cutters, or a Reach tether. Hold it to weave. Two quick clicks are an emergency burn: breaks all locks and frees a Reach grab.</span><b>Q (hold)</b><span>Radial squadron menu (ghost cursor): top Press / Hold / Break off; bottom Focus my target / Flank / Screen me.</span><b>B</b><span>Launch boarding pod at target once shield is down (never on Congress, ASI, or Reach).</span><b>Y / G / N</b><span>Answer a losing enemy's mercy hail: Accept (Y), Take offer (G), or Refuse (N).</span><b>1–4 / R / E</b><span>Pick or launch strong missiles (1–4 in settled combat), or tap R / hold E for missiles and capital repairs.</span><b>F / V / Alt+1–8</b><span>Toggle Focus or Spread fire (V in squadron duels), and toggle weapon banks with Alt+1–8. In squadron duels, perfect shots and dodges earn one order: point at an enemy and press F so all your ships attack it, or point at your own ship so the others defend it.</span><b>W, A, D, S</b><span>Turn bow or sides, hold W to burn closer, hold S to brake or pull away.</span><b>Space</b><span>Fire your great weapon (railgun, Nevenium Lance, or Nevenium Cannon) once charged and primed.</span><b>C</b><span>Drop chaff against incoming missiles.</span><b>Esc or P</b><span>Pause and resume.</span></div></details>
<details class="more"${open ? ' open' : ''}><summary>Orders, sensors, and combat rules</summary><h2>Combat rules</h2><div class="tog"><span>${settled ? 'Settled difficulty-test rules (rules 41 flight, 4 missiles, capital repairs, real guns)' : 'Classic custom toggles'}</span><button data-act="toggle-settled">Switch</button></div><h2>Your standing order for a dodge</h2>${orders()}<h2>Your sensors</h2>${pick('sensors', SEES, set.sensors)}${isCustom || isRun ? '' : `<h2>Your crew</h2>${row('crew', CREW, set.crew)}`}<h2>Your counter-sensors</h2>${row('counter', COUNTER, set.counter)}${showJets ? `<h2>Your swivel engines</h2>${row('jets', JETS, set.jets)}` : ''}${!isCustom && !isRun && foe.ace ? `<h2>Their crews, sensors and counter-sensors</h2><p class="pick">${foe.name} only sends its best.</p>` : `${isCustom || isRun ? '' : `<h2>Their crews</h2>${row('theirs', CREW, set.theirs)}`}<h2>Their sensors</h2>${row('eyes', { '': 'Their own', ...SENSORS }, set.eyes || '')}<h2>Their counter-sensors</h2>${row('jam', { '': 'Their own', ...COUNTER }, set.jam || '')}`}
<h2>How it works</h2>${toggles.map(([k, [a, b]]) => `<div class="tog"><span>${set.how[k] ? a : b}</span><button data-how="${k}">Switch</button></div>`).join('')}<h2>A ${W.perfect}</h2>${row('paint', PAINT, set.how.paint)}${set.how.paint === 'key' ? row('shot', SHOT, set.shot) : ''}</details>`; ($('start').querySelector('footer') || $('start')).append(ears.knob()); $('start').hidden = false;
}
function refocus(sel, scrollTop) {
  $('start').scrollTop = scrollTop;
  if (sel) $('start').querySelector(sel)?.focus?.({ preventScroll: true });
}
$('start').addEventListener('change', (e) => {
  const el = e.target.closest('select[data-c]'); if (!el || LAD) return;
  const C = set.custom || (set.custom = defaultCustom()), act = el.dataset.c, i = +el.dataset.i, v = el.value;
  if (act === 'own-fac') C.own.model = (BY_FACTION[v]?.[0] || rosterOf(C.own.model)).model;
  else if (act === 'own-hull') C.own.model = v;
  else if (act === 'own-lv') C.own.level = +v;
  else if (act === 'own-great') C.own.great = v;
  else if (act === 'slug') set.slug = v;
  else if (act === 'terrain') set.terrain = v;
  else if (act === 'scenario') { set.scenario = v; const p = PLAN_SCENARIOS[v]?.preset; if (p) set.custom = p(); }
  else if (act === 'escort-fac' && C.escorts[i]) C.escorts[i].model = (BY_FACTION[v]?.[0] || rosterOf(C.escorts[i].model)).model;
  else if (act === 'escort-hull' && C.escorts[i]) C.escorts[i].model = v;
  else if (act === 'escort-lv' && C.escorts[i]) C.escorts[i].level = +v;
  else if (act === 'foe-fac' && C.foes[i]) C.foes[i].model = (BY_FACTION[v]?.[0] || rosterOf(C.foes[i].model)).model;
  else if (act === 'foe-hull' && C.foes[i]) C.foes[i].model = v;
  else if (act === 'foe-lv' && C.foes[i]) C.foes[i].level = +v;
  else if (act === 'foe-role' && C.foes[i]) C.foes[i].does = v;
  keep(); const at = $('start').scrollTop, sel = el.dataset.i != null ? `select[data-c="${act}"][data-i="${el.dataset.i}"]` : `select[data-c="${act}"]`; setup(); refocus(sel, at);
});
$('start').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; ears.wake(); if (LAD) return;
  const act = b.dataset.act, at = $('start').scrollTop;
  if (act === 'go') return void begin();
  if (act === 'measure') return void measure();
  if (act === 'port-repair') { S.run.visitPort({ repair: true }); keepRun(); S.runEnc = S.run.nextFight(); setup(); return; }
  if (act === 'port-leave') { S.run.visitPort({ repair: false }); keepRun(); S.runEnc = S.run.nextFight(); setup(); return; }
  if (act === 'run-reset') { S.run = new CombatRun({ seed: 1 + Math.floor(Math.random() * 99999), ownModel: set.custom?.own?.model || 'exuPship2' }); keepRun(); S.runEnc = null; setup(); return; }
  if (act === 'toggle-skip') { set.skipLesson = !set.skipLesson; keep(); setup(); return refocus('[data-act="toggle-skip"]', at); }
  if (act === 'toggle-settled') { set.settled = set.settled === false; keep(); setup(); return refocus('[data-act="toggle-settled"]', at); }
  if (act === 'preset') { const p = CUSTOM_PRESETS[b.dataset.to]; if (p) { set.mode = 'custom'; set.scenario = 'standard'; set.custom = p.spec(); keep(); setup(); refocus(`[data-act="preset"][data-to="${b.dataset.to}"]`, at); } return; }
  if (act === 'add-escort') { const C = set.custom || (set.custom = defaultCustom()); if (C.escorts.length < 4) C.escorts.push({ model: 'exuPship1', level: 5 }); keep(); setup(); return refocus('[data-act="add-escort"]', at); }
  if (act === 'del-escort') { set.custom?.escorts?.splice(+b.dataset.i, 1); keep(); setup(); return refocus('[data-act="add-escort"]', at); }
  if (act === 'add-foe') { const C = set.custom || (set.custom = defaultCustom()); if (C.foes.length < 8) C.foes.push({ model: 'gfdAship2', level: 5, does: 'attack' }); keep(); setup(); return refocus('[data-act="add-foe"]', at); }
  if (act === 'del-foe') { if (set.custom?.foes?.length > 1) set.custom.foes.splice(+b.dataset.i, 1); keep(); setup(); return refocus('[data-act="add-foe"]', at); }
  if (act === 'any') { if (set.mode === 'custom') set.custom = randomCustom(); else Object.assign(set, (({ own, foe, ship, size }) => ({ fleet: own, foe, ship, size }))(surprise()), { fight: 0 }); keep(); setup(); return refocus('[data-act="any"]', at); }
  const { set: what, to, how } = b.dataset; if (how) set.how[how] = !set.how[how]; else if (what === 'fight') { set.fight = +to; if (FIGHTS[+to].brings) set.ship = FIGHTS[+to].brings; } else if (what === 'paint') set.how.paint = to; else if (what) set[what] = to || null; fits(); keep(); const sel = how ? `[data-how="${how}"]` : `[data-set="${what}"][data-to="${to}"]`; setup(); refocus(sel, at);
});
// ---------- a fight
function fightFor(seed, practice = false) {
  const lad = LAD?.fight();
  if (lad) return new Fight({ ...set, seed, ...lad, practice, how: { ...(lad.how ?? set.how), ...URL_OVER } });
  if (set.mode === 'run') {
    const enc = S.runEnc && !S.runEnc.port ? S.runEnc : (S.runEnc = S.run.nextFight());
    const runSet = { ...set, mode: 'custom', custom: enc.custom, terrain: enc.terrain, scenario: enc.goal || 'standard', hullCarry: S.run.hullFrac };
    return new Fight(buildFightSpec(runSet, { seed, practice, urlOver: URL_OVER }));
  }
  if (S.oneOffFight && !practice) return new Fight(buildFightSpec(S.oneOffFight, { seed, practice: false, urlOver: URL_OVER }));
  return new Fight(buildFightSpec(set, { seed, practice, urlOver: URL_OVER }));
}
async function begin(seed = +(q.get('seed') || 0) || 1 + Math.floor(Math.random() * 9999), bench = false) {
  if (S.busy) return; closeAftermath(); S.halves?.stop(); S.halves = null; if (!bench) middle(); S.busy = true; try { S.f = null; /* the old fight must not run on the new stage */ $('start').hidden = $('end').hidden = $('wait').hidden = true; const by = bench === true ? Bench : bench /* or another scene to measure: lock-compare.js */, f = by ? by.fight(set) : fightFor(seed, false), heard = ears.needs(f) /* its sounds load while the picture does */, made = f.s.map((s) => `${s.model}${s.mate ? ':m' : ''}`).join(); if (S.made !== made) { S.made = S.fence = null; S.stage?.free(); const c = $('gl'), n = c.cloneNode(); c.replaceWith(n); say('Loading'); S.stage = null; const soft = !q.has('fine') && weak(); const s = await LockStage.open($('gl'), { b: { s: f.s }, cast: castOf(f), small: false, soft, look: { sky: soft ? SKY : FINER, world: WORLD }, say }); if (!s) return; S.stage = s; S.made = made; s.start(f); await s.warm(() => say('Loading')); }
  S.bench = null; if (by) { bare(f); while (document.hidden) await new Promise((r) => { setTimeout(r, 200); }); /* a hidden page sets no pace */ if (!S.stage.pace) S.stage.tune(16); if (S.stage.pace) { S.stage.pace.hold = true; S.stage.pace.step = 0; S.stage.pace.ratio = S.stage.pace.full; S.stage.apply(); } S.bench = new by(f, S.stage); S.made = null; /* a fight gets a stage of its own again */ return; }
  S.seed = seed; const skipTut = LAD || q.has('nolesson') || !!set.skipLesson || !!S.oneOffFight; const l = skipTut ? null : fightFor(seed, true); await Promise.race([heard, new Promise((r) => { setTimeout(r, 4000); })]); arm(l || f, LAD?.knows); if (l) learn(l); LAD?.begins(f);
  } catch (e) { console.error(e); S.made = null; S.stage = null; setup(); fault(/dynamically imported module|module script failed/i.test(e?.message) ? "A ship couldn't be loaded. Reload the page and try again." : "The 3D picture didn't open. Try again, or use another browser."); } finally { S.busy = false; }
}
// 8 ships, always the same scene, at the best picture. What counts is the time that one picture takes with the graphics card, so a screen with 60 pictures in a second does not hide what is left
const measure = () => begin(5, true), bare = (f) => { arm(f); marks.classList.remove('live'); g.clearRect(0, 0, marks.width, marks.height); $('keys').hidden = true; S.over = true; /* no button of a fight works here */ };
function measured() { if (S.bench.turn) { const b = S.bench, st = S.stage; S.bench = S.f = null; S.over = true; say(''); return LAD?.compared?.(b.result, { points: [st.canvas.width, st.canvas.height], soft: !!st.soft }); } const r = S.bench.result, st = S.stage, w = [['calm', 'Calm'], ['fire', 'All ships fire'], ['torn', 'All ships damaged']], low = Math.min(r.calm, r.fire, r.torn); S.bench = null; S.f = null; S.over = true; say(''); $('end').innerHTML = `<p class="big">Your PC with 8 ships</p><p class="nums">${w.map(([k, n]) => `<span><b>${r[k]}</b> ${n}</span>`).join('')}</p><p>That's how many pictures it could draw in a second, ${st.soft ? 'without the help of a graphics card. The browser draws everything with the processor, so look in its settings for hardware acceleration.' : `at the best quality. ${low >= 75 /* a fight draws its lock and lines on top */ ? 'Everything runs smoothly.' : low >= 45 ? 'Close to smooth. In a fight the picture gets a little plainer by itself.' : 'Too heavy at this quality. In a fight the picture gets plainer by itself.'}`}</p><p class="small">${st.canvas.width} x ${st.canvas.height} points, slowest pictures ${r.worst.toFixed(0)} ms</p><div><button class="main" data-act="setup">Back to the setup</button><button data-act="measure">Measure again</button></div>`; $('end').hidden = false; }
// a fight takes the stage: the lesson, or the real one after it. Nothing of the one before may stay
function arm(f, done = {}) {
  S.stage.b.s = f.s; S.stage.calm2 = still; S.stage.start(f); S.drawn = null; S.hud = new Hud(); S.f = f; f.order = across; S.over = S.paused = false; S.done = done; S.tip = null; S.keys = {}; S.tally = { perfect: 0, strikes: 0, dodges: 0, close: 0, struck: 0, chains: 0 }; S.weave = S.space = S.tabLater = false; S.last = performance.now(); S.ticked = null; S.brush = null; S.take = S.chain = null; $('keys').style.opacity = ''; S.right = S.shift = S.tube = false; S.menu = S.hand.menu = null; S.steer = S.wAt = null; S.tapR = null; S.held = null; S.tap = null; S.lesson = null; $('teach').hidden = $('acts').hidden = $('wait').hidden = true; say(''); marks.classList.add('live'); keysOf(); document.activeElement?.blur?.();
}
function middle() { S.hand.starts(innerWidth / 2, innerHeight / 2); S.cur = S.hand.at; } // only when the page has not heard of the mouse yet
// ---------- the lesson: before each fight, with the ships of that fight (lock-lesson.js)
function learn(f) { S.kept = []; S.lesson = new Lesson(f); S.hud.show = S.lesson.show; S.hud.taught = true; S.taught = null; teach(); keysOf(); }
// what it says now. Written only when it changes, so that a click on a button is never lost
function teach() {
  const l = S.lesson; if (!l) return; const [a, b] = l.says, q = l.note, good = q && q.kind !== 'go', small = good ? q.text : b, key = `${l.i} ${a} ${small} ${q?.kind} ${l.helped && !l.won}`; $('teach').hidden = $('acts').hidden = S.paused; if (key === S.taught) return; S.taught = key; S.boxed = null;
  $('says').innerHTML = `<p class="line">${a}</p>`; $('note').textContent = small || (q?.kind === 'go' ? q.text : '\u00a0'); $('note').className = `note ${good ? q.kind : ''}`; $('count').textContent = `${l.i + 1} of ${l.n}${l.fresh ? `, ${l.fresh.toLowerCase()}` : ''}`; $('onward').className = l.helped && !l.won || l.reads ? 'lit' : '';
}
// where the page's own words stand, so that the picture writes none of its own there
const PARTS = ['teach', 'acts', 'keys'], boxes = () => PARTS.map($).filter((e) => !e.hidden).flatMap((e) => (e.id === 'teach' ? [...e.querySelectorAll('p')] : [e])).map((e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return { x0: b.left, x1: b.right, y0: b.top, y1: b.bottom, yields: e.id === 'keys' && !S.paused }; }).filter((b) => b.x1 > b.x0); /* yields: the row of the keys steps back while a warning stands */
// on to the fight. whole: he went through all of it, so nothing is said twice
function real(whole) { if (!S.lesson) return; arm(fightFor(S.seed, false), whole ? { lock: true, fire: true, dodge: 2, face: true, range: true, weave: true, aim: 2, chained: true } : {}); S.hud.word('The fight begins', [214, 226, 240], 'own'); }
const weak = () => { const x = document.createElement('canvas').getContext('webgl2'), i = x?.getExtension('WEBGL_debug_renderer_info'), n = String(x?.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : x.RENDERER)); x?.getExtension('WEBGL_lose_context')?.loseContext(); return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(n); };
// which mark the cursor is on, and how far from its middle
const ENDS = 4.2; // s after the last ship was beaten
// his own ship is gone: he sees what is left of it before the words come, and the quick clicks of the fight do not take that from him
const waits = (f) => (f.over.won ? ENDS : OWN_END.waits), reads = (f) => f.over.won || S.stage.gone(f) > OWN_END.hand;
function on(all = false) { const { f, stage, cur } = S; const l = []; if (f.fixed && !all) { const m = stage.see(f.mark(f.fixed)); return m.front ? { k: f.fixed, err: Math.hypot(m.x - cur.x, m.y - cur.y) / (MARK * innerHeight / 810 * f.me.x.mark) } : null; } /* Tab holds it: the others can't take the cursor */ for (const s of f.foes) { const m = stage.see(f.mark(s.k)); if (!m.front) continue; const err = Math.hypot(m.x - cur.x, m.y - cur.y) / (MARK * innerHeight / 810 * f.me.x.mark); l.push({ k: s.k, err }); } return pointed(l, f.cur); }
// the rules run up to this moment of the clock, so that a press counts when the hand made it and not when the picture was drawn
function until(now) { const { f } = S; if (!f) return; const dt = S.bench?.beat || Math.min(.25, Math.max(0, (now - S.last) / 1000)); S.last = Math.max(S.last, now); f.step(dt, { on: S.stage.W && !S.bench /* the cursor must not change the scene */ && !f.frozen ? on() : null, weave: S.weave && !f.frozen && !f.threat }); if (S.tube && now - S.tube > 220 /* the second tap is a volley, held on they go on */ && !f.frozen && !S.paused && S.stage.W) f.missiles(near(), true); if (!S.paused && !S.over) LAD?.step(f, dt, S.weave && !f.threat); news(dt); }
function news(dt = 0) { const l = S.f.take(); for (const e of l) { if (['primed', 'spun'].includes(e.kind)) e.told = !!S.lesson || (hint() || '').toLowerCase().includes(S.f.spine.g.name.toLowerCase()); /* the line on top says it already */ LAD?.hear(e); S.hud.hear(e); S.stage.hear(e); toEar(e); count(e); } const T = S.lesson; if (T && S.paused) S.kept.push(...l); /* what he did in the pause counts as well */ if (T && !S.paused) { const i = T.sets; T.step(dt, S.kept.splice(0).concat(l)); if (T.over) return void (S.finished = true); if (T.sets !== i) { S.tube = false; S.rAt = S.tapR = null; if (S.menu) menu(null); /* a button held since the step before is no act of this one */ S.stage.whole(); } } }
// what the ear gets: a ship that only goes dark does not blow up, and a shot that you dodged is heard when it passes, however fast time runs until then
function toEar(e) { if (e.adrift && (e.kind === 'beaten' || e.kind === 'mate')) return void ears.hear({ kind: 'part', k: e.k, t: e.t }); if (e.kind === 'shot' && e.miss && !e.to) return void (S.passes ??= []).push({ f: S.f, e: { ...e, t: e.go } }); ears.hear(e); }
function passing() { if (!S.passes?.length) return; S.passes = S.passes.filter((q) => { if (q.f !== S.f) return false; if (S.f.t < q.e.go) return true; ears.hear(q.e); return false; }); }
function count(e) { const T = S.tally; if (['mark', 'primed', 'unmarked', 'spun', 'trust', 'call', 'mate'].includes(e.kind)) keysOf(); if (e.kind === 'fire' && e.great) { S.done.great = true; keysOf(); } if (e.kind === 'fire' && e.n) { T.strikes++; if (e.perfect) T.perfect++; S.done.fire = true; } if (e.kind === 'perfect') T.dodges++; if (e.kind === 'good') T.close++; if (e.kind === 'beaten' && e.adrift && !e.by) T.taken = (T.taken || 0) + 1; if (['perfect', 'good'].includes(e.kind)) S.done.dodge = (S.done.dodge || 0) + 1; if (e.kind === 'struck') { if (e.share === 1) T.struck++; keysOf(); } if (e.kind === 'face') { if (!e.self) S.done.face = true; keysOf(); } if (e.kind === 'range') S.done.range = true; if (e.kind === 'chain') { S.take?.link(); S.tally.chains++; for (const o of S.stage.run1?.guns || []) ears.hear({ kind: 'shot', what: o.what, gun: o.id, j: 0 }); } if (e.kind === 'chained') { S.take?.unlink(e.dies); S.done.chained = true; } if (e.kind === 'dying') { if (still) { S.stage.take = null; S.stage.zoom = 0; S.f.resume(); } else { S.take = S.stage.take; S.xDown = S.held != null; S.held = S.tap = null; $('keys').style.opacity = 0; } } if (e.kind === 'aim') { S.take = S.stage.take; S.xDown = S.held != null; S.held = S.tap = null; S.spot = null; $('keys').style.opacity = 0; } if (e.kind === 'close') S.brush = { from: performance.now(), way: [], down: false }; if (e.kind === 'missiles' || e.kind === 'burn') { S.done[e.kind] = true; keysOf(); } }
function loop(now) {
  requestAnimationFrame(loop); const began = Date.now(), c00 = performance.now(); ears.step(S); if (S.afStage && !document.hidden) { const adt = Math.min(.1, Math.max(0, (now - (S.afLast || now)) / 1000)); S.afLast = now; if (S.aftermath && !S.aftermath.ended && !S.afAskLeave) { const evs = S.aftermath.advance(adt); if (evs.some((e) => e.kind === 'visitor_forced')) { engageVisitor(false, true); return; } if (evs.length || (Math.floor(now / 250) !== Math.floor((now - adt * 1000) / 250))) renderAftermath(); } S.afStage.render(adt); return; } const { f, stage, hud } = S; if (!f || !stage || document.hidden) return; until(now); if (S.tabLater && !f.frozen && !S.paused) { S.tabLater = false; fixes(); } passing(); if (S.finished) { S.finished = false; return real(true); } const ms = now - (S.drawn || now), dt = S.bench?.beat || Math.min(.1, ms / 1000); S.drawn = now; if (ms > 2 && ms < 60) S.beat = (S.beat ?? ms / 1000) * .95 + .05 * ms / 1000; /* s from one picture to the next. What he sees is about two of them old */ if (S.brush && S.paused) for (const k of ['from', 'pressed', 'done']) { if (S.brush[k]) S.brush[k] += ms; } else if (S.brush) brushing(now); if (S.take && !S.paused) taking(dt); if (S.paused) whys(); else if ((f.t >= KEYS || f.over) && !$('keys').hidden) keysOf(); S.bench?.step(dt); /* what a picture costs, for the numbers of his run: the script before it, the space, the marks, and for each sixth picture the graphics card */ const c0 = performance.now(), card = LAD && !S.bench && (S.pics = (S.pics || 0) + 1) % 6 === 0 ? (stage.card ??= new Card(stage.R)) : null; card?.begin(); stage.frame(f, dt, now); card?.end(); if (card && !card.x) (S.fence ??= new Fence(stage.R.getContext())).ask(); /* this browser hides the timer of the card */ if (S.halves && !S.halves.step(ms)) { LAD?.card?.(S.halves.data); S.halves = null; } const c1 = performance.now(); if (S.bench) { const gl = stage.R.getContext(), px = S.px ??= new Uint8Array(4); if (gl.isContextLost?.()) { S.made = null; setup(); return say('The graphics card stopped. Try again.'); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); /* waits for the graphics card */ S.bench.cost(Date.now() - began, ms); say(`Measuring, ${S.bench.left} s. Esc stops it`); const f1 = S.bench.turn?.(); if (f1) bare(f1); if (S.bench.over) measured(); return; }
  const r = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; if (marks.width !== Math.round(W * r) || marks.height !== Math.round(H * r)) { marks.width = Math.round(W * r); marks.height = Math.round(H * r); } g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H); if (S.menu || S.hand.ghost) { S.hand.rides(held(), dt); S.cur = S.hand.at; } /* the ghost stays with the ship that he holds */ if (now - (S.boxed ?? -1e9) > 120) { S.boxed = now; hud.page = boxes(); } $('keys').style.visibility = hud.alerts?.now && !S.paused ? 'hidden' : ''; hud.draw(g, f, { W, H, see: (p) => stage.see(p), px: (m, p) => stage.px(m, p), cur: S.over ? null : S.cur, ghost: S.menu ? null : S.hand.ghost, menu: menuNow(), work: atWork(), dt, still, hint: hint(), hull: stage.outline(), plain: stage.zoom > .3 || !!S.take?.great }); stage.ghosts(S.hud.behind || 0, dt); LAD?.sees?.(S.hud, dt, stage.pace, S.cost); S.cost = { script: c0 - c00, space: c1 - c0, marks: performance.now() - c1, card: stage.card?.x ? stage.card.ms : S.fence?.ms ?? null, last: stage.card?.x ? stage.card.ms : S.fence?.l.at(-1) ?? null /* of the newest picture alone */ }; marks.style.opacity = S.take?.great && S.take.phase !== 'home' ? (['turn', 'gather'].includes(S.take.phase) ? Math.max(0, 1 - S.take.age * 4) : S.take.phase === 'hit' ? Math.min(1, S.take.t * 3) : 0) : ''; if (S.brush) reticle(now, H / 810); if (S.take) aiming(dt); if (S.lesson) { teach(); hud.tags(g, S.lesson.tags, { W, H }); $('acts').classList.toggle('low', !!S.take); }
  const p = f.pass, near = f.line.length && p.mid - f.u < .02 && p.mid - f.u > -.1, key = `${p.u0} ${p.at4 ?? ''}`; if (near && S.ticked !== key) { S.ticked = key; ears.tick(p.all); } if (f.over && !S.over && (f.t > f.over.t + 5 + waits(f) || !S.take && !f.painting && stage.gone(f) > waits(f))) finish(); /* the words wait until the last ship has burnt out */ if (S.held && !S.paused && now - S.held > 300) { S.held = null; press('burn'); } if (S.wAt && !S.paused && now - S.wAt > 220) { S.wAt = null; if (f.wings) f.steers('push'); else ranges(-1); } /* W held: straight at them */ if (f.few) { if (f.few.held > f.t) S.off = true; else if (S.off) { S.off = false; if (S.steer && !S.wAt && f.wings && !S.paused) f.steers(S.steer === 'KeyS' || S.steer === 'ArrowDown' ? 'away' : 'push'); } } /* his key stayed down while their Disruptor held him: it counts again */ if (S.menu && !f.choosing) menu(null); /* a scene or the end has closed it */
}
// one short line at a time, until the player has done it once
function hint() {
  const { f, done, over } = S; if (over || !f || S.lesson || f.painting) return null; const L = f.s[f.cur]?.L || 0, th = f.threat, t = f.t, first = set.fight === 0; if (th && (done.dodge || 0) < 2) return 'Right click when the red crescent touches the green'; if (!done.lock) { if (L > .45) done.lock = true; return `Keep the cursor on their circle until they're ${W.solved}`; } if (!f.law.lines && f.spun && !done.great && (f.rail === 'space' || !f.wings)) return `Space fires the ${f.spine.g.name.toLowerCase()}. It can't miss`; if (!f.law.lines && f.primed && !f.spun && !done.great) return `The ${f.spine.g.name.toLowerCase()} is primed. Land one perfect hit`; if (f.hotLock) return S.weave ? 'Guns overheated. Release right click and they cool faster' : 'Guns overheated. Wait until they cool'; if (!done.fire) return `Left click when your guns are inside the ${W.lock}`;
  // the rest comes in when it matters, one at a time, and for some seconds only
  const l = [['weave', f.foes.some((s) => s.T > .6) && t > 9, 'Hold right click to weave. All locks on you grow slower'], ['face', t > 17, f.me.walls ? 'A or D shows them a side: more guns, and an undamaged side of your shield' : f.me.round ? 'A or D shows them a side: more guns' : f.hull && f.hull !== 'order' ? 'A or D shows them a side, and your shield is restored' : 'A or D shows them a side: more guns, no shield'], ['burn', f.me.hull < f.me.full * .5, 'Right click twice to break all locks. Your own aim starts over too'], ['missiles', !f.few && L > .6 && f.kind && f.tubes.left[f.tubes.id] > 0 && t > 16, 'R fires a missile. Hold E to pick another kind'], ['range', t > (first ? 34 : 26), 'Hold W to close in: easier shots for both sides. S moves away'], ['picture', !!S.stage.pace?.heavy && t > 12, 'If the picture is not smooth, pause with Esc and choose Smooth'], ['pause', t > (first ? 44 : 36), 'Esc or P pauses and resumes']]; const now = l.find(([k, yes]) => k === S.tip?.k || !done[k] && yes); if (!now || S.tip && t < S.tip.t) return null; if (done[now[0]] || S.tip?.k === now[0] && t > S.tip.t + 6) { done[now[0]] = true; S.tip = { k: null, t: t + 3 }; return null; } if (S.tip?.k !== now[0]) { S.tip = { k: now[0], t }; (S.keys ??= {})[now[0]] = true; keysOf(); } return now[2];
}
function keysOf() { const f = S.f; if (!f) return; const all = set.fight > 0 || !!S.lesson, has = (k) => all || S.keys?.[k]; $('keys').hidden = S.over || !!f.over || !!S.bench || !(S.paused || !S.lesson && f.t < KEYS); /* the ring says which key helps now. The whole row stands only in the first seconds of a fight and in the pause */ $('keys').innerHTML = `<span><b>Left</b> Fire</span><span><b>Right</b> Dodge</span>${f.set.foes.length > 1 ? '<span><b>Tab</b> Next ship</span>' : ''}` + (has('face') ? `<span>${[['A', 'port'], ['W', 'bow'], ['D', 'star']].map(([k, s]) => `<i class="${f.me.side === s ? 'on' : ''}${f.how.sides && f.wounds[s] >= 1 ? ' torn' : ''}"><b>${k}</b></i> `).join('')}${f.wings ? 'Bow, or break away to a side' : 'Turn'}</span>` : '') + `${has('range') ? (f.wings ? '<span>Hold <b>W</b> Burn after them</span><span>Hold <b>S</b> Brake</span>' : '<span>Hold <b>W</b> Closer</span><span><b>S</b> Away</span>') : ''}${f.few ? '<span><b>1</b> to <b>4</b> Missiles</span>' : has('missiles') ? `<span><b>R</b> Missile</span><span>Hold <b>E</b> ${f.crew ? 'Missiles, repairs' : 'Pick a missile'}</span>` : ''}${f.s.some((s) => s.type === 'missile') ? '<span><b>C</b> Chaff</span>' : ''}${f.spine ? `<span class="${f.woken ? 'on' : ''}"><b>Space</b> ${f.spine.g.name}</span>` : ''}<span><b>Esc</b> Pause</span>`; }
// where the crew repair now: at that part of the own ship, or in its middle for the shield
function atWork() { const N = S.f.crew?.now; return N ? S.stage.names(0).find((o) => o.n === N.id && o.front) || null : null; }
function finish() {
  const { f, tally: T } = S; menu(null); S.over = true;
  if (LAD) { marks.classList.remove('live'); $('keys').hidden = true; if (!q.has('go') && S.stage.pace && !S.stage.pace.hold) S.halves = new Halves(S.stage, S.fence ??= new Fence(S.stage.R.getContext())); return LAD.finish(f); }
  marks.classList.remove('live'); $('keys').hidden = true;
  const why = f.over.why || (f.over.won ? 'won' : 'hull');
  const shipLost = !f.over.won && (why === 'hull' || why === 'struck' || why === 'burn');
  const TITLES = {
    folded: ['You folded clear', 'Your folder drive completed in time and carried you out of the chase.'],
    escaped: ['Target escaped', 'Their folder drive completed before you could stop them.'],
    courier_stopped: ['Courier stopped', 'You intercepted the courier before it could fold away.'],
    courier_escaped: ['The courier got away', 'The courier completed its folder spool and vanished.'],
    convoy_saved: ['Convoy saved', 'Your freighters reached the fold point intact.'],
    convoy_lost: ['Convoy lost', 'The escorted freighters were destroyed before reaching the fold point.'],
    held_out: ['You held out', 'You survived the assault until friendly relief arrived.'],
    burn: ['Ship lost: emergency burn broke the hull', 'Too many emergency burns tore your hull apart.'],
  };
  const [title, sub] = TITLES[why] || [
    f.over.won ? 'Fight won' : 'Ship lost',
    f.over.won
      ? (f.me.hull > f.me.full * .8 ? 'Your hull is nearly undamaged.' : f.me.hull > f.me.full * .4 ? 'Your hull is damaged.' : 'Your hull is heavily damaged.')
      : 'Too many of their shots hit you. Dodge the ships whose red line pulses first.',
  ];
  let runNote = '';
  if (set.mode === 'run' && S.runEnc && !S.runEnc.port) {
    const mercyBounty = (f.plan?.mercy?.offersTaken || []).reduce((a, x) => a + (x.offer?.bounty || 0), 0);
    const mercyHonor = (f.plan?.mercy?.spared || []).filter((x) => x.honor).length;
    const rec = S.run.record(S.runEnc, { won: !!f.over.won, hullFrac: Math.max(0, f.me.hull / Math.max(1, f.me.full)), perfect: T.perfect, strikes: T.strikes, dodges: T.dodges, struck: T.struck, mercyBounty, mercyHonor, shipLost });
    const cas = applyBattleCasualties(S.run.crew, { hullFrac: Math.max(0, f.me.hull / Math.max(1, f.me.full)), struck: T.struck, won: !!f.over.won, shipLost, seed: S.seed || S.run.seed, fleet: f.me.fleet });
    S.run.crew = cas.crew;
    S.lastCasualties = cas.events;
    keepRun();
    S.runEnc = S.run.nextFight();
    const casTxt = cas.events.length ? ` · Crew: ${cas.events.filter((e) => e.kind === 'dead').length} dead, ${cas.events.filter((e) => e.kind === 'wounded').length} wounded` : '';
    runNote = `<p>Combat Efficiency: <b>${rec.eff}%</b> · Commander Renown: <b>${rec.renown}</b> · Bounties: <b>${rec.bounty} cr</b>${mercyBounty ? ` (+${mercyBounty} mercy)` : ''}${casTxt}${rec.atPort ? ' · Port open for refit.' : ''}</p>`;
  } else {
    const cas = applyBattleCasualties(S.lastBattleCrew || null, { hullFrac: Math.max(0, f.me.hull / Math.max(1, f.me.full)), struck: T.struck, won: !!f.over.won, shipLost, seed: S.seed || 1, fleet: f.me.fleet });
    S.lastBattleCrew = cas.crew;
    S.lastCasualties = cas.events;
  }
  const hasWrecks = f.over.won && f.s.some((s) => s.k && s.gone && !s.absent && !s.escaped);
  const n = (x, a, b) => `${x} ${x === 1 ? a : b}`;
  const endBtns = shipLost
    ? '<button class="main" data-act="eject">Eject pod</button>'
    : `${hasWrecks ? '<button class="main" data-act="aftermath">Survey wrecks</button>' : ''}<button class="main" data-act="${set.mode === 'run' ? 'setup' : 'again'}">${set.mode === 'run' ? (S.run.atPort ? 'Enter port' : 'Continue run') : 'Again'}</button>${set.mode !== 'run' && f.over.won && FIGHTS[set.fight + 1] && !FIGHTS[set.fight + 1].soon ? '<button class="main" data-act="next">Next fight</button>' : ''}<button class="main" data-act="setup">Change the setup</button>`;
  $('end').innerHTML = `<p class="big">${title}</p><p>${sub}</p>${runNote}<p>${n(T.strikes, 'strike', 'strikes')}, ${T.perfect} perfect.${T.chains ? ` ${n(T.chains, W.chain, `${W.chain}s`)}.` : ''} ${n(T.dodges, 'perfect dodge', 'perfect dodges')}, ${T.close} close. ${n(T.struck, 'hit', 'hits')} taken.${T.taken ? ` ${n(T.taken, 'ship', 'ships')} disabled for salvage.` : ''}</p><div>${endBtns}</div>`;
  $('end').className = f.over.won ? '' : 'lost'; $('end').hidden = false; $('end').querySelector('button').focus({ preventScroll: true });
}
// ---------- the perfect shot: the clock of the scene, and what the hand sees while it picks
function taking(dt) { if (S.take.great && S.f.painting) S.f.painting.speed = S.take.speed;
  const { take: K, f, stage } = S; if (!f.painting && !K.back) K.leave(); if (K.picks && stage.W && !K.wants) S.spot = stage.pick(S.cur.x, S.cur.y); for (const w of K.step(dt)) {
    if (w === 'resume') f.painting && (f.painting.speed = null);
    if (w === 'gather') ears.hear({ kind: 'drinks' });
    if (w === 'land' && stage.run1.great) ears.hear({ kind: 'shot', what: 'slug', gun: 'great', great: true, j: 0 }); if (w === 'ride') { stage.launch(K.brief ? null : S.spot); for (const g of S.stage.run1.guns) ears.hear({ kind: 'shot', what: g.what, gun: g.id, j: 0 }); } else if (w === 'land') { const s = f.s[stage.run1.k], h0 = s.hull; f.land(stage.run1.spot?.part); stage.lands((h0 - Math.max(0, s.hull)) / s.full); news(); if (f.s[stage.run1.k].gone && !f.s[stage.run1.k].adrift && !K.linked) K.dies(); } else if (w === 'resume') { $('keys').style.opacity = ''; f.resume(); if (S.space && f.spun) f.great(); S.space = false; news(); S.weave = !!(S.right || S.shift); if (S.xDown) S.held = performance.now(); S.last = performance.now(); } else if (w === 'done' && S.take === K) { S.take = stage.take = null; stage.zoom = 0; S.done.aim = (S.done.aim || 0) + 1; } }
}
function aiming(dt) {
  const { take: K, stage, spot, cur, f, hud } = S, q = stage.run1; if (!q) return; const F = stage.reel.ships[q.k], at = (p) => stage.see(F.g.localToWorld(p.clone()).toArray()), c = f.painting?.chain; if (c) S.chain = c; else if (S.chain && (S.chain.clock += S.paused ? 0 : dt) - S.chain.last > .9) S.chain = null; /* the last number stays for a moment */ if (S.chain && q.spot) { hud.chain(g, S.chain, S.ring = at(q.spot.p), { dt: S.paused ? 0 : dt, still }); }
  if (K.picks && spot) { hud.picks(g, { l: stage.names(), spot: { ...at(spot.p), part: spot.part }, cur, left: K.left, k: Math.max(0, stage.zoom * 2 - 1), hurt: f.s[q.k].hurt }); if (!S.lesson && (S.done.aim || 0) < 3) tell('Hit the engines or guns to leave a wreck for salvage. Hit the core to destroy the ship.'); }
}
// one line at the top while a scene runs
function tell(text) { S.hud.mark('hint', null, () => { const U = innerHeight / 810; g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#000'; g.shadowBlur = 8; g.font = `500 ${27 * U}px "Saira Condensed",sans-serif`; g.fillStyle = '#fff'; g.fillText(text, innerWidth / 2, 50 * U); g.restore(); }); }
// ---------- the close-up shot
function brushing(now) {
  const B = S.brush, { f, stage } = S; if (!f.painting) { S.brush = null; stage.paint = null; return; } const P = stage.paint ??= { k: f.painting.k, way: B.way, on: false, tip: null, slugs: null }, age = (now - B.from) / 1000, len = Math.max(stage.reel.ships[P.k].len, stage.reel.ships[P.k].box.max.y * 2); if (B.done) { if (now - B.done > 420) { f.paint(B.out); S.brush = null; stage.paint = null; S.last = now; } return; }
  P.on = B.down && set.shot === 'beam'; if (P.on) { const h = stage.brush(S.cur.x, S.cur.y); P.tip = h; if (h) { const w = B.way.at(-1), d = w ? h.p.distanceTo(w.p) : 0; if (!w || d > len * .012) { B.way.push({ ...h, at: now / 1000 }); if (w && d < len * .2) B.far = (B.far || 0) + d; } } ears.burn(true); if ((B.far || 0) > len * .95) ends(); } if (age > 3.6) ends();
}
function strokeOn() { const B = S.brush; if (!B || S.paused || B.done || performance.now() - B.from < 380) return; if (set.shot === 'slugs') { const { stage } = S, r = ring(performance.now()) * innerHeight / 810, l = [[0, -.6], [-.55, .4], [.55, .4], [0, 0]].map(([x, y]) => stage.brush(S.cur.x + x * r, S.cur.y + y * r)).filter(Boolean); stage.paint.slugs = { at: performance.now() / 1000, l }; B.way = l; B.far = null; B.out = { share: l.length / 4 * .85, parts: partsOf(l) }; B.done = performance.now() + 350; for (let i = 0; i < l.length; i++) ears.hear({ kind: 'hit', bite: 1, held: 0 }); return; } if (B.down) return ends(); B.down = true; B.pressed = performance.now(); if (S.stage.paint) S.stage.paint.from = B.pressed / 1000; }
// a click in the scene: this place, on to the hit, one more in the chain, or out of the death of a ship
function tapped(at = performance.now()) { const K = S.take; if (S.paused || !K) return; if (S.f.painting?.chain) { until(at); S.f.fire(); return news(); } if (K.picks) { if (S.stage.W) S.spot = S.stage.pick(S.cur.x, S.cur.y); K.choose(); } else K.skip(); }
function strokeOff() { const B = S.brush; if (B?.down && !B.done && performance.now() - B.pressed > 260) ends(); }
function ends() { const B = S.brush, { stage } = S; if (!B || B.done) return; ears.burn(false); B.done = performance.now(); if (stage.paint) stage.paint.on = false; const S1 = stage.reel.ships[stage.paint?.k ?? S.f.painting.k], len = Math.max(S1.len, S1.box.max.y * 2); B.out = { share: B.way.length ? Math.min(1, (B.far || 0) / (len * .8)) : 0, parts: partsOf(B.way) }; }
// what a line or a slug goes through
const partsOf = (l) => { const k = S.f.painting?.k, A = S.stage.reel.ships[k]; return [...new Set(l.map((w) => partOf(A, w.p, S.stage.reel.kin.s[k].star)).filter((n) => n !== 'radiators'))].slice(0, 2); }, ring = (now) => 34 + 22 * (.5 + .5 * Math.sin(now / 210));
function reticle(now, U) { const B = S.brush, { x, y } = S.cur, age = (now - B.from) / 1000; if (B.done) return; g.save(); g.lineCap = 'round'; g.strokeStyle = '#ffe2a0'; g.lineWidth = 2 * U; if (set.shot === 'slugs') { g.beginPath(); g.arc(x, y, ring(now) * U, 0, 7); g.stroke(); } g.globalAlpha = .9; g.beginPath(); g.arc(x, y, 17 * U, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.max(0, 1 - Math.max(0, age - .4) / 3.2)); g.stroke(); if (!B.down && age > .3) { g.font = `500 ${24 * U}px "Saira Condensed",sans-serif`; g.textAlign = 'center'; g.fillStyle = '#fff'; g.shadowColor = '#000'; g.shadowBlur = 8; g.fillText(set.shot === 'slugs' ? 'Click to put them there' : 'Press, draw a line across the hull, release', innerWidth / 2, innerHeight - 56 * U); } g.restore(); }
// ---------- hands
// the ship that the cursor means for a call: one of theirs, one of ours, the own one, or else the target
function meant() { const { f, stage, cur } = S, e = on(true); if (e && e.err < 1.15) return e.k; const l = [f.me, ...f.mates].map((s) => { const p = stage.see(f.at(s.k)); return { k: s.k, d: p.front ? Math.hypot(p.x - cur.x, p.y - cur.y) / Math.max(36 * innerHeight / 810, stage.px(s.len * .5, f.at(s.k))) : 9 }; }).filter((q) => q.d < 1.1).sort((a, b) => a.d - b.d); return l.length ? l[0].k : f.cur; }
function press(what, at = performance.now()) {
  const { f } = S; if (!f || S.over) return; if (f.over && !f.painting && !S.take && what === 'fire') return reads(f) ? finish() : undefined; until(at); if (f !== S.f || f.painting) return; if (S.lesson?.reads && what === 'fire') return S.lesson.click(); /* he only reads: his click means on */ if (what === 'fire') f.fire(2 * (S.beat || 0)); else if (what === 'dodge') hands(at); else if (what === 'burn') f.burn(); else if (what === 'missiles') f.missiles(near()); else if (what === 'volley') { f.volley(near()); S.tube = performance.now(); } else if (what === 'great') f.great(); else if (what === 'chaff') { if (f.mix) { if (f.mix.drops()) S.done.chaff = true; } else if (set.how.paint === 'key') f.close(); } else f.face(what); until(at);
}
// R only fires. A tap: one missile, at once. A second tap soon after: as many as go. Held: one after the other
function rDown(at) { const { f } = S; if (S.paused || f.frozen || S.menu) return; const twice = !f.few && at - (S.tapR ?? -1e9) < 320; S.tapR = twice ? null : at; press(twice ? 'volley' : 'missiles', at); S.tube = performance.now(); }
// E held: the menu of the own ship, missiles on top, orders to the crew below. The one that the mouse points at counts when the key comes up, no click. In the middle nothing is chosen. Time all but stands and his lock stays. Then the place of the mouse counts again, and a dashed cross shows for a moment where he was (lock-cursor.js)
const held = () => { const m = S.stage?.W ? S.stage.see(S.f.mark(S.f.cur)) : null; return m?.front ? m : S.cur; };
function menuNow() { if (!S.menu) return null; const U = innerHeight / 810, l = S.menuKind === 'q' ? qChoices(S.f) : choices(S.f), at = S.hand.menu.at, hot = points(l, S.hand.flick, U)?.id ?? null; return S.menu = { l, hot, at, ghost: S.cur }; }
function menu(yes, kind = 'e') {
  const { f, hand } = S; if (!f || S.bench) return; until(performance.now());
  if (yes) {
    const list = kind === 'q' ? qChoices(f) : choices(f);
    if (S.menu || !S.hud.U || f.frozen || list.length < 2) return;
    if (kind === 'e' && !f.choose(true)) return;
    if (kind === 'q') { if (!f.plan || S.paused || f.over) return; f.choosing = true; }
    S.menuKind = kind; S.menu = {}; S.tube = false; if (kind === 'e') S.done.missiles = true;
    hand.open(held(), S.hud.room(S.cur)); menuNow(); return;
  }
  if (!S.menu) return;
  const k0 = S.menuKind, q = yes === null || !f.choosing ? null : menuNow().l.find((o) => o.id === S.menu.hot);
  S.menu = null; S.menuKind = null; if (k0 === 'q') f.choosing = false; else f.choose(false);
  hand.close(); S.cur = hand.at;
  if (q) {
    if (k0 === 'q') { f.qOrder(q.id); S.hud.word(`Escorts: ${q.name}`, [159, 214, 255], 'own'); }
    else if (q.crew) f.crew.order(q.id);
    else f.pick(q.id);
    news();
  }
}
// one button, three depths. The press itself breaks when a line is about to arrive. Held on, the ship weaves. Pressed twice fast, it is the emergency burn, except when the first press already saved the ship
function hands(at) { const { f } = S, twice = f.how.twice && at - (S.tap ?? -1e9) < 280; if (twice) { S.tap = null; f.burn(); } else { const a = (f.threat || f.plan?.prompt || f.plan?.reach?.state !== 'idle') ? f.dodge() : null; S.tap = a === 'perfect' || a === 'good' || a === 'prompt' ? null : at; } S.weave = true; }
// Tab: the first press locks the ship nearest to the cursor, each one after it the next ship to the right (Fight.tabs()). While a scene has the picture, the press waits until he is back
const across = () => { const { f, stage } = S; return f.s.filter((s) => s.k && !s.mate && !s.absent).map((s) => { const m = stage.see(f.mark(s.k)), side = m.x < innerWidth / 2 ? -1 : 1; return [s.k, m.front ? m.x : side * 1e6 + s.k]; }); };
function fixes() { const { f, stage, cur } = S; if (f.frozen) return void (S.tabLater = true); if (!stage.W || S.paused) return; until(performance.now()); const l = f.foes.map((s) => { const m = stage.see(f.mark(s.k)); return { k: s.k, d: m.front ? Math.hypot(m.x - cur.x, m.y - cur.y) / (MARK * innerHeight / 810 * f.me.x.mark) : 1e9 }; }).sort((a, b) => a.d - b.d)[0]; f.tabs(across(), l?.d < 4 ? l.k : f.cur); }
// the part of the target nearest to the cursor
function near() { const { f, stage, cur } = S, s = f.s[f.cur]; return stage.names(f.cur).filter((o) => o.n !== 'radiators' && !s.hurt.includes(o.n)).map((o) => [o.n, Math.hypot(o.x - cur.x, o.y - cur.y)]).sort((a, z) => a[1] - z[1])[0]?.[0] || 'radiators'; }
const clock = (e) => (e.timeStamp > 0 && Math.abs(e.timeStamp - performance.now()) < 500 ? e.timeStamp : performance.now());
const moves = (e) => { S.hand.move(e, innerWidth, innerHeight); S.cur = S.hand.at; };
addEventListener('mousemove', moves, true); /* over a button too, so that a fight begins where his mouse is */
marks.addEventListener('mousemove', (e) => { if (S.right && !(e.buttons & 2)) loose(); if (S.shift && !e.shiftKey) { S.shift = false; if (!S.right) S.weave = false; } }); // mouse events: a second button that goes down while one is held has none of its own among the pointer events
const loose = () => { S.right = false; if (S.weave && S.done) S.done.weave = true; S.weave = false; }; addEventListener('contextmenu', (e) => { if (!$('start').contains(e.target)) e.preventDefault(); });
marks.addEventListener('mousedown', (e) => { moves(e); ears.wake(); if (S.paused) return pause(false); /* a click on the picture goes on, and does nothing else */ if (S.menu) return menu(false); /* no shot in the slow moment */ if (S.f?.frozen) { if (e.button === 0) tapped(clock(e)); if (e.button === 2) S.right = true; return; } if (S.brush) { if (e.button === 0) strokeOn(); return; } if (e.button === 0) press('fire', clock(e)); if (e.button === 2) { S.right = true; press('dodge', clock(e)); } });
addEventListener('mouseup', (e) => { if (e.button === 0) strokeOff(); if (e.button === 2) loose(); });
// the lesson: one step on, or straight into the fight
function onward(skip) { if (!S.lesson) return; if (skip) return real(false); S.take?.skip(); if (S.f?.painting) S.f.resume(); if (S.f) S.f.later = []; S.lesson.ask(); }
$('acts').addEventListener('click', (e) => { const a = e.target.closest('[data-act]')?.dataset.act; if (a) { e.target.closest('button').blur(); onward(a === 'skip'); } });
const KEY = { KeyA: 'port', ArrowLeft: 'port', KeyD: 'star', ArrowRight: 'star', KeyW: 'bow', ArrowUp: 'bow' }, FAR = { KeyS: 1, ArrowDown: 1 }; /* Q and E carry no distance any more: "Yes, drop Q and E" (the Maintainer, 2026-12-30). W held on closes in, S moves away */ function ranges(d) { const l = ['near', 'mid', 'far']; until(performance.now()); S.f.stand(l[Math.max(0, Math.min(2, l.indexOf(S.f.range) + d))]); }
addEventListener('keydown', (e) => { if (S.aftermath && !S.aftermath.ended && e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); requestMoveOn(); return; } const stops = e.code === 'Escape' || e.code === 'KeyP'; if (e.target?.closest?.('.sound') && !stops) return; /* the volume has the keys, but never the pause */ if (S.bench && e.code === 'Escape') return setup(); if (e.code === 'Tab' && S.f && !S.over && !S.paused && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); ears.wake(); if (!e.repeat) fixes(); return; } const bankN = e.altKey && !e.ctrlKey && !e.metaKey && !e.repeat && S.f && !S.over && !S.paused && /^(Digit|Numpad)([1-8])$/.exec(e.code); if (bankN && S.f.me?.real) { e.preventDefault(); S.f.toggleChoice(+bankN[2] - 1); return; } if (e.repeat || !S.f || S.over || e.ctrlKey || e.metaKey || e.altKey) return; ears.wake(); if (S.f.over && !S.f.over.won && !S.paused && !stops && !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) { e.preventDefault(); return press('fire'); } /* his ship is gone: any key goes on */ if (stops) { e.preventDefault(); return pause(!S.paused); } if (S.paused && (e.code === 'Enter' || e.code === 'Space')) return; /* the button has them */ if (e.code === 'Space') { e.preventDefault(); return S.f.frozen ? (S.f.painting.great ? tapped(clock(e)) : void (S.space = true) /* the third mark comes with this hit: she fires when the eye is back */) : S.brush ? undefined : press('great', clock(e)); } const N = /^(Digit|Numpad)([1-9])$/.exec(e.code); if (N && S.f.few) { const m = STRONG[N[2] - 1]; if (!m || S.f.frozen || S.paused || S.menu) return; e.preventDefault(); until(clock(e)); S.f.few.fires(m.id); return news(); } /* one press, one missile, and always the same key for the same kind */ if (N && MISSILES[N[2] - 1]) return void S.f.pick(MISSILES[N[2] - 1].id); if (e.code === 'KeyR') return rDown(clock(e)); if (e.code === 'KeyC') return S.f.frozen ? undefined : press('chaff', clock(e)); if (e.code === 'KeyE') return void menu(true, 'e'); if (e.code === 'KeyQ' && S.f.plan && !S.lesson && !S.paused && !S.f.over) return void menu(true, 'q'); if (e.code === 'KeyB' && S.f.plan && !S.lesson && !S.paused && !S.f.over && !S.f.frozen) { until(clock(e)); const res = S.f.board(S.f.cur); S.hud.word(res.ok ? `Boarding pod away (${res.left} left)` : res.why === 'forbidden' ? 'Cannot board Congress, ASI, or Reach' : res.why === 'empty' ? 'No boarding pods left' : res.why === 'cooldown' ? 'Boarding bay reloading' : res.why === 'inflight' ? 'Boarding pod already in flight' : 'Drop shield to board', res.ok ? [159, 214, 255] : [255, 170, 120], 'own'); return news(); } if (!S.paused && !S.f.over && S.f.plan?.mercy?.hail && ['KeyY', 'KeyG', 'KeyN'].includes(e.code)) { const map = { KeyY: 'accept', KeyG: 'offer', KeyN: 'refuse' }; const r = S.f.mercy(map[e.code]); if (r) S.hud.word(r.choice === 'offer' ? `Offer taken (+${r.bounty} cr)` : r.choice === 'accept' ? 'Mercy accepted' : 'Mercy refused', [255, 226, 160], 'own'); return news(); } if (e.key === 'Shift') S.shift = true; if (e.code === 'KeyX') S.xDown = true; if (S.lesson && (e.code === 'KeyT' || e.code === 'Enter')) { e.preventDefault(); if (!S.paused) onward(e.code === 'KeyT'); return; } if (e.code === 'KeyV' && S.f.duels) { until(performance.now()); return void S.f.toggleSpread(); } if (e.code === 'KeyF') { until(performance.now()); return void (S.f.duels ? S.f.lead(S.stage.W ? meant() : S.f.cur) : S.f.toggleSpread()); } if (S.f.frozen) return; if (e.key === 'Shift') return press('dodge', clock(e)); if (e.code === 'KeyX') { S.held = performance.now(); return; } if (S.f.wings && (e.code === 'KeyS' || e.code === 'ArrowDown')) { e.preventDefault(); until(performance.now()); S.steer = e.code; S.f.steers('away'); return; } if (FAR[e.code]) { e.preventDefault(); return ranges(1); } if (e.code === 'KeyW' || e.code === 'ArrowUp') { if (S.f.plan?.prompt?.key === 'W') S.f.plan.counter('cover'); S.steer = e.code; S.wAt = performance.now(); if (S.lesson && S.f.holds('face') && !S.f.holds('range')) return; /* the step about the distance: W only closes in */ } if (KEY[e.code]) { e.preventDefault(); press(KEY[e.code], clock(e)); } });
addEventListener('keyup', (e) => { if (e.code === S.steer) { S.steer = S.wAt = null; if (S.f) { until(performance.now()); S.f.steers(null); } } if (e.code === 'Tab') S.tabAt = null; if (e.code === 'KeyX') S.xDown = false; if (e.key === 'Shift') { S.shift = false; if (S.weave && S.done) S.done.weave = true; S.weave = false; } if (e.code === 'KeyX') S.held = null; if (e.code === 'KeyR') S.tube = false; if (e.code === 'KeyE' && S.menuKind === 'e') menu(false); if (e.code === 'KeyQ' && S.menuKind === 'q') menu(false); });
// the page never scrolls under a fight
marks.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
function pause(yes) { if (!S.f || S.over) return; if (S.lesson) $('teach').hidden = $('acts').hidden = yes; menu(null); S.tapR = null; until(performance.now()); S.paused = S.f.paused = yes; S.weave = !yes && !!(S.right || S.shift) /* still held: she weaves on */; S.tube = false; S.held = S.steer = S.wAt = null; S.f.steers?.(null); if (yes) whys(); $('wait').hidden = !yes; keysOf(); if (yes && !$('wait').querySelector('.sound')) ($('wait').querySelector('.acts') || $('wait')).append(ears.knob()); if (yes) { window.focus?.(); $('wait').scrollTop = 0; $('wait').querySelector('button')?.focus?.({ preventScroll: true }); } else document.activeElement?.blur?.(); }
// how sharp the picture is, and what that costs here
function picture() {
  const p = S.stage?.pace; if (!p?.per) return ''; const n = p.per > 56 ? 'smooth' : `about ${Math.round(p.per / 5) * 5} pictures a second`, says = p.lower ? `Less sharp than your screen allows, ${n}.` : p.heavy ? `Full sharpness, but only ${n}.` : `Full sharpness, ${n}.`;
  return `<h2>The picture</h2><p>${says}</p>${p.heavy || p.smooth || p.lower ? `<div class="row" role="group">${[['', 'Sharp'], ['1', 'Smooth']].map(([k, x]) => `<button data-set="picture" data-to="${k}" aria-pressed="${!!k === p.smooth}">${x}</button>`).join('')}</div>` : ''}`;
}
// why the two moments are as long as they are now, for whoever wants to think about it
function whys() {
  const { f } = S, T = f.s[f.cur], w = f.foes.filter((s) => s.phase !== 'off').sort((a, z) => z.T - a.T)[0] || T, part = (l) => l.filter(([, n]) => Math.abs(n) > .04).map(([k, n]) => `${NAMES[k]} ${n.toFixed(1).replace('.0', '')}`).join(', '), one = (title, q, us, them) => `<h2>${title}: ${q.secs.toFixed(2)} s</h2><p><b>${us}</b> ${part(q.mine)}</p><p><b>${them}</b> ${part(q.theirs)}</p>`, html = one(`Your ${W.lock} on ${T.name}`, f.why('strike', T.k), 'You:', 'Against you:') + one(`Your dodge window: ${w.name}`, f.why('dodge', w.k), 'You:', 'Against you:'), sides = Object.entries(f.wounds).filter(([, n]) => n >= .5).map(([k, n]) => `${{ bow: 'bow', port: 'port side', star: 'starboard side', stern: 'stern' }[k]} ${Math.round(25 * Math.min(3, n))}%`).join(', '), all = `<h2>Your standing order for a dodge</h2>${orders()}${html}${sides && f.how.sides ? `<h2>Damaged sides take more damage</h2><p>${sides}</p>` : ''}${picture()}`; if (all !== S.whys) { S.whys = all; $('why').innerHTML = all; }
}
// ---------- Job 17: Aftermath & Eject (real 3D drifting wrecks, EVA salvage, part-gated time-lapse repairs, escape pod)
function closeAftermath() {
  S.afLoading++;
  S.afStage?.free?.();
  S.afStage = null;
  S.aftermath = null;
  S.eject = null;
  S.afAskLeave = false;
  S.afAskAction = null;
  S.afFromRun = false;
  S.afUiKey = '';
  $('aftermath').hidden = true;
  $('eject').hidden = true;
  $('aftermath').innerHTML = '';
  $('eject').innerHTML = '';
}
function resetCanvas() {
  S.stage?.free?.();
  S.stage = null;
  S.made = null;
  S.afStage?.free?.();
  S.afStage = null;
  const c = $('gl'), n = c.cloneNode();
  c.replaceWith(n);
  return n;
}
async function openAftermath(opts = null) {
  const f = S.f;
  const isDemo = !!opts?.demo;
  const fromRun = !isDemo && set.mode === 'run';
  const seed = opts?.seed || S.seed || 7;
  const ownModel = opts?.ownModel || f?.me?.model || (set.mode === 'custom' ? set.custom?.own?.model : null) || 'exuPship2';
  const ownMeta = rosterOf(ownModel);
  const hullFrac = opts?.hullFrac ?? (f ? Math.max(0.12, f.me.hull / Math.max(1, f.me.full)) : 0.52);
  const runTag = fromRun ? `f${S.run.fightNo}-${seed}` : `d${seed}`;
  const wrecks = opts?.wrecks || (f ? buildWrecksFromFight(f, { seed, runTag }) : defaultDemoWrecks(seed));
  const useWrecks = wrecks.length ? wrecks : defaultDemoWrecks(seed);
  const crew = opts?.crew || (fromRun ? S.run.crew : S.lastBattleCrew || null);
  const inv = opts?.inv || (fromRun ? S.run.inv : null);
  // Real balance in run mode (never invent free 420 credits!); default 420 only for ?aftermath=1 demo
  const bounty = opts?.bounty ?? (isDemo ? 420 : fromRun ? S.run.bounty : 420);
  const af = new AftermathState({
    seed,
    ownModel,
    ownFleet: ownMeta.fleet || 'exu',
    ownName: f?.me?.name || ownMeta.name || 'Own ship',
    ownLen: f?.me?.long || ownMeta.len || 480,
    hullFrac,
    bounty,
    crew,
    inv,
    wrecks: useWrecks,
    casualtyEvents: S.lastCasualties || [],
  });
  S.f = null;
  S.over = true;
  S.paused = false;
  S.aftermath = null; // keep null during load so loop() & KeyM cannot advance/race before scene is ready
  S.afAskLeave = false;
  S.afAskAction = null;
  S.afFromRun = fromRun;
  S.afUiKey = '';
  S.eject = null;
  const loadId = ++S.afLoading;
  $('start').hidden = $('end').hidden = $('wait').hidden = $('keys').hidden = $('teach').hidden = $('acts').hidden = true;
  marks.classList.remove('live');
  g.clearRect(0, 0, marks.width, marks.height);
  $('eject').hidden = true;
  say('Loading wrecks');
  let stage = null;
  try {
    const c = resetCanvas();
    stage = new AftermathStage(c, { mode: 'aftermath', soft: !q.has('fine') && weak() });
    await stage.loadAftermath(af);
    if (S.afLoading !== loadId) { stage.free?.(); return; }
    S.afStage = stage;
    S.aftermath = af;
    S.afLast = performance.now();
    say('');
    $('aftermath').hidden = false;
    renderAftermath(true);
  } catch (e) {
    stage?.free?.();
    if (S.afLoading !== loadId) return;
    console.error(e);
    closeAftermath();
    setup();
    fault('Could not load aftermath scene.');
  }
}
function afStructKey(af) {
  const modsKey = af.wrecks.map((q) => `${q.id}:${q.stripped ? 1 : 0}:${q.modules.map((m) => (m.taken ? 1 : 0)).join('')}:${q.survivors.filter((s) => !s.rescued).length}`).join('|');
  return [
    af.selectedId,
    af.eva ? `eva-${af.eva.phase}` : 'noeva',
    af.repair ? 'rep' : 'norep',
    af.help ? `help-${af.help.kind}` : 'nohelp',
    af.visitor ? `vis-${af.visitor.kind}` : 'novis',
    af.canRepair().ok ? 'canrep' : 'norepbtn',
    S.afAskLeave ? 'ask' : 'noask',
    S.afAskAction || '',
    af.bounty >= AFTERMATH_CFG.help.faction.cost ? 'hf' : 'nhf',
    af.bounty >= AFTERMATH_CFG.help.nearby.cost ? 'hn' : 'nhn',
    af.fitCrew.length,
    af.woundedCrew.length,
    af.deadCrew.length,
    af.inv.modules.length,
    af.log.length,
    af.log.at(-1)?.text || '',
    modsKey,
  ].join('::');
}
function patchAftermathLive(af) {
  const root = $('aftermath');
  if (!root || root.hidden) return;
  const setTxt = (id, v) => { const el = root.querySelector(`[data-live="${id}"]`); if (el) el.textContent = v; };
  const riskPct = Math.round(af.risk * 100);
  const hullPct = Math.round(af.hullFrac * 100);
  setTxt('hull', `${hullPct}%`);
  setTxt('own-hull', `${hullPct}%`);
  setTxt('plate', `${af.inv.plate}`);
  setTxt('parts', `${af.inv.parts}`);
  setTxt('time', `${Math.round(af.minutes)}m`);
  setTxt('risk', `${riskPct}%`);
  const riskSpan = root.querySelector('[data-live="risk-wrap"]');
  if (riskSpan) riskSpan.className = riskPct >= 65 ? 'af-risk-high' : riskPct >= 35 ? 'af-risk-mid' : '';
  if (af.eva) {
    const pct = `${Math.round(af.eva.progress * 100)}%`;
    setTxt('eva-pct', pct);
    const bar = root.querySelector('[data-live="eva-bar"]');
    if (bar) bar.style.width = pct;
  }
  if (af.repair) {
    const pct = `${Math.round(af.repair.progress * 100)}%`;
    setTxt('rep-pct', pct);
    const bar = root.querySelector('[data-live="rep-bar"]');
    if (bar) bar.style.width = pct;
  }
  if (af.help) {
    const pct = `${Math.round(af.help.progress * 100)}%`;
    setTxt('help-pct', pct);
    const bar = root.querySelector('[data-live="help-bar"]');
    if (bar) bar.style.width = pct;
  }
  if (af.visitor) {
    setTxt('vis-eta', `${Math.max(0, Math.ceil(af.visitor.etaSec ?? af.visitor.etaMin ?? 0))}s`);
  }
}
function renderAftermath(force = false) {
  const af = S.aftermath;
  if (!af) return;
  const key = afStructKey(af);
  if (!force && key === S.afUiKey) {
    patchAftermathLive(af);
    return;
  }
  S.afUiKey = key;
  const riskPct = Math.round(af.risk * 100);
  const riskCls = riskPct >= 65 ? 'af-risk-high' : riskPct >= 35 ? 'af-risk-mid' : '';
  const hullPct = Math.round(af.hullFrac * 100);
  const fit = af.fitCrew.length, wounded = af.woundedCrew.length, dead = af.deadCrew.length, missing = af.crew.filter((m) => m.status === 'missing').length;
  const w = af.selectedWreck;
  const navRows = [
    ...af.wrecks.map((q) => {
      const openMods = q.modules.filter((m) => !m.taken).length;
      const surv = q.survivors.filter((s) => !s.rescued).length;
      const tag = surv ? `<span class="af-dot">${surv} alive</span>` : openMods ? `<small>${openMods} mod</small>` : `<small>${q.stripped ? 'stripped' : 'hull'}</small>`;
      return `<button data-af="fly" data-id="${q.id}" aria-pressed="${af.selectedId === q.id}"><span>${q.name}</span>${tag}</button>`;
    }),
    `<button data-af="fly" data-id="own" aria-pressed="${af.selectedId === 'own'}"><span>${af.ownName}</span><small data-live="own-hull">${hullPct}%</small></button>`,
  ].join('');

  let workHtml = '';
  if (af.visitor) {
    const eta = Math.max(0, Math.ceil(af.visitor.etaSec ?? af.visitor.etaMin ?? 0));
    workHtml += `<div class="af-alert"><span>${af.visitor.label} closing in (<b data-live="vis-eta">${eta}s</b>)</span><button data-af="engage">Engage</button></div>`;
  }
  if (af.eva) {
    const label = af.eva.phase === 'cutting' ? `EVA cutting: ${af.eva.label}` : af.eva.phase === 'carrying' ? `Carrying aboard: ${af.eva.label}` : 'EVA returning';
    workHtml += `<div class="af-work"><span>${label}</span><div class="af-bar"><i data-live="eva-bar" style="width:${Math.round(af.eva.progress * 100)}%"></i></div><span data-live="eva-pct">${Math.round(af.eva.progress * 100)}%</span>${af.eva.phase !== 'returning' ? '<button data-af="recall">Recall</button>' : ''}</div>`;
  }
  if (af.repair) {
    workHtml += `<div class="af-work"><span>Repairing hull</span><div class="af-bar"><i data-live="rep-bar" style="width:${Math.round(af.repair.progress * 100)}%"></i></div><span data-live="rep-pct">${Math.round(af.repair.progress * 100)}%</span></div>`;
  }
  if (af.help) {
    workHtml += `<div class="af-work"><span>${af.help.label} inbound</span><div class="af-bar"><i data-live="help-bar" style="width:${Math.round(af.help.progress * 100)}%"></i></div><span data-live="help-pct">${Math.round(af.help.progress * 100)}%</span></div>`;
  }

  let panelHtml = '';
  const chk = af.canRepair();
  const need = repairCost(af.hullFrac, af.ownLen);
  const blockedByVis = !!af.visitor;
  const noFit = af.fitCrew.length === 0;
  if (w) {
    const openSurv = w.survivors.filter((s) => !s.rescued).length;
    const modRows = w.modules.map((m) => `<div class="af-mod-row"><span><b>${m.name}</b> <small>+${m.plate} plate, +${m.parts} parts</small></span><button data-af="cut" data-id="${w.id}" data-mod="${m.id}"${noFit || blockedByVis || m.taken || af.eva || af.repair ? ' disabled' : ''}>${m.taken ? 'Cut' : noFit ? 'No fit crew' : 'EVA cut'}</button></div>`).join('');
    const repLabel = blockedByVis ? 'Engage or move on' : noFit ? 'No fit crew' : af.hullFrac >= 0.99 || need.gain <= 0 ? 'Hull intact' : chk.ok ? `Repair (${need.plate} plate, ${need.parts} parts)` : `Repair needs ${need.plate} plate, ${need.parts} parts`;
    panelHtml = `<h2>${w.name} · ${FLEETS[w.fleet]?.short || w.fleet.toUpperCase()} ${w.disabled ? 'disabled hulk' : 'wreck'}</h2>
<div class="af-mods">${modRows}</div>
<div class="af-acts">
  <button data-af="strip" data-id="${w.id}"${noFit || blockedByVis || w.stripped || af.eva || af.repair ? ' disabled' : ''}>${noFit ? 'No fit crew' : `Strip hull (+${Math.min(w.plateKg, AFTERMATH_CFG.stripKg.plate)} plate, +${Math.min(w.partsKg, AFTERMATH_CFG.stripKg.parts)} parts)`}</button>
  ${openSurv ? `<button class="af-rescue" data-af="rescue" data-id="${w.id}"${blockedByVis ? ' disabled' : ''}>Rescue ${openSurv} survivor${openSurv > 1 ? 's' : ''}</button>` : ''}
  <button class="af-repair" data-af="repair"${blockedByVis || !chk.ok || af.eva || af.repair ? ' disabled' : ''}>${repLabel}</button>
</div>
<div class="af-acts">
  <button data-af="help" data-kind="faction"${blockedByVis || af.help || af.bounty < AFTERMATH_CFG.help.faction.cost ? ' disabled' : ''}>Call faction (${AFTERMATH_CFG.help.faction.cost} cr)</button>
  <button data-af="help" data-kind="nearby"${blockedByVis || af.help || af.bounty < AFTERMATH_CFG.help.nearby.cost ? ' disabled' : ''}>Nearby ship (${AFTERMATH_CFG.help.nearby.cost} cr)</button>
</div>`;
  } else {
    const whyRep = blockedByVis ? 'Incoming contact — engage or move on.' : noFit ? 'No fit crew available. Wounded recover over time or at port.' : af.repair ? 'Crew working on hull in time-lapse.' : chk.ok ? `Ready: +${Math.round(need.gain * 100)}% hull in time-lapse.` : chk.why === 'full' ? 'Hull is intact.' : `Need ${need.plate} plate and ${need.parts} parts (have ${af.inv.plate}/${af.inv.parts}). Cut nearby wrecks or call for supply.`;
    panelHtml = `<h2>${af.ownName} · Field repairs</h2>
<p class="af-crew">${whyRep}</p>
<div class="af-acts">
  <button class="af-repair" data-af="repair"${blockedByVis || !chk.ok || af.eva || af.repair ? ' disabled' : ''}>${af.repair ? 'Repairing...' : noFit ? 'No fit crew' : chk.ok ? `Start repair (${need.plate} plate, ${need.parts} parts)` : 'Repair needs parts'}</button>
  <button data-af="help" data-kind="faction"${blockedByVis || af.help || af.bounty < AFTERMATH_CFG.help.faction.cost ? ' disabled' : ''}>Call faction (${AFTERMATH_CFG.help.faction.cost} cr)</button>
  <button data-af="help" data-kind="nearby"${blockedByVis || af.help || af.bounty < AFTERMATH_CFG.help.nearby.cost ? ' disabled' : ''}>Nearby ship (${AFTERMATH_CFG.help.nearby.cost} cr)</button>
</div>`;
  }
  const lastLog = af.visitor ? '' : (af.log.at(-1)?.text || '');
  const confirmHtml = S.afAskLeave
    ? `<div class="af-confirm"><div class="af-confirm-box"><p>Crew are still outside on EVA. Recall them first or ${S.afAskAction === 'engage' ? 'engage without them' : 'depart without them'}?</p><div><button data-af="cancel-leave">Recall & stay</button><button class="warn" data-af="force-leave">${S.afAskAction === 'engage' ? 'Leave them & engage' : 'Leave them & move on'}</button></div></div></div>`
    : '';
  $('aftermath').innerHTML = `<div class="af-top">
  <div class="af-stats">
    <h1>After the fight</h1>
    <div class="af-nums">
      <span>Hull <b data-live="hull">${hullPct}%</b></span>
      <span>Plate <b data-live="plate">${af.inv.plate}</b></span>
      <span>Parts <b data-live="parts">${af.inv.parts}</b></span>
      <span>Modules <b>${af.inv.modules.length}</b></span>
      <span>Credits <b>${af.bounty}</b></span>
      <span>Time <b data-live="time">${Math.round(af.minutes)}m</b></span>
      <span data-live="risk-wrap" class="${riskCls}">Discovery <b data-live="risk">${riskPct}%</b></span>
    </div>
  </div>
  <button class="af-move" data-af="move-on">Move on <i>M</i></button>
</div>
<div class="af-mid">${workHtml}</div>
<div class="af-bot">
  <div class="af-nav"><h2>Wrecks & ship</h2>${navRows}</div>
  <div class="af-panel">${panelHtml}<div class="af-crew">Crew: <b>${fit} fit</b>${wounded ? ` · <span class="af-hurt">${wounded} wounded</span>` : ''}${dead ? ` · <span class="af-dead">${dead} dead</span>` : ''}${missing ? ` · <span class="af-dead">${missing} missing</span>` : ''}</div>${lastLog ? `<div class="af-log">${lastLog}</div>` : ''}</div>
</div>${confirmHtml}`;
}
function persistAftermathToRun(out) {
  if (!S.afFromRun) {
    S.lastBattleCrew = out.crew;
    return;
  }
  S.run.hullFrac = out.hullFrac;
  S.run.bounty = out.bounty;
  S.run.inv = out.inv;
  S.run.crew = out.crew;
  keepRun();
}
function finishAftermath(leaveCrew = false) {
  const af = S.aftermath;
  if (!af) return;
  const out = af.moveOn({ leaveCrew });
  persistAftermathToRun(out);
  closeAftermath();
  setup();
}
function engageVisitor(leaveCrew = false, autoRecall = false) {
  const af = S.aftermath;
  if (!af || !af.visitor) return;
  if (af.crewOutside && !leaveCrew && !autoRecall) {
    S.afAskLeave = true;
    S.afAskAction = 'engage';
    renderAftermath(true);
    return;
  }
  const v = af.visitor;
  const ownModel = af.ownModel;
  const out = af.moveOn({ leaveCrew: autoRecall ? false : leaveCrew });
  persistAftermathToRun(out);
  if (S.afFromRun) {
    S.runEnc = {
      fightNo: S.run.fightNo + 1,
      port: false,
      terrain: 'open',
      goal: null,
      reward: 180,
      isElite: false,
      rival: null,
      custom: { own: { model: ownModel, level: 5, great: 'auto' }, escorts: [], foes: v.foes },
    };
  } else {
    S.oneOffFight = { ...set, mode: 'custom', custom: { own: { model: ownModel, level: 5, great: 'auto' }, escorts: [], foes: v.foes }, hullCarry: out.hullFrac };
  }
  closeAftermath();
  return void begin();
}
function requestMoveOn() {
  const af = S.aftermath;
  if (!af) return;
  if (S.afAskLeave) return;
  if (af.crewOutside) {
    S.afAskLeave = true;
    S.afAskAction = 'move-on';
    renderAftermath(true);
    return;
  }
  finishAftermath(false);
}
async function openEject(opts = null) {
  const f = S.f;
  const isDemo = !!opts?.demo;
  const fromRun = !isDemo && set.mode === 'run';
  const ownModel = opts?.ownModel || f?.me?.model || (set.mode === 'custom' ? set.custom?.own?.model : null) || 'exuPship2';
  const ownMeta = rosterOf(ownModel);
  const foeModel = opts?.foeModel || f?.foes?.[0]?.model || 'gfdAship2';
  const foeFleet = fleetOf(foeModel) || 'gfd';
  const alliesPresent = opts?.alliesPresent ?? (f ? f.mates.length : 0);
  const foePresent = opts?.foePresent ?? (f ? Math.max(1, f.foes.length) : 1);
  const seed = opts?.seed || S.seed || 7;
  const forced = opts?.outcome || null;
  const realBounty = isDemo ? 420 : fromRun ? S.run.bounty : 0;
  const crewIn = fromRun ? S.run.crew : (S.lastBattleCrew || S.run.crew);
  let ej = resolveEject({
    ownFleet: ownMeta.fleet || 'exu',
    foeFleet,
    alliesPresent,
    foePresent,
    bounty: realBounty,
    crew: crewIn,
    seed,
  });
  if (forced && (forced === 'rescued' || forced === 'captured')) {
    ej = {
      ...ej,
      outcome: forced,
      byFleet: forced === 'rescued' ? ownMeta.fleet : foeFleet,
      byName: FLEETS[forced === 'rescued' ? ownMeta.fleet : foeFleet]?.name || (forced === 'rescued' ? 'Union' : 'Federation'),
      summary: forced === 'rescued'
        ? `${FLEETS[ownMeta.fleet]?.name || 'Friendly'} recovery vessel pulled your escape pod aboard and returned survivors to port.`
        : `${FLEETS[foeFleet]?.name || 'Hostile'} patrol secured your drifting escape pod.`,
    };
  }
  if (fromRun) {
    S.run.bounty = Math.max(0, S.run.bounty - ej.penaltyCredits);
    S.run.crew = ej.crew;
    S.run.hullFrac = 1.0;
    S.run.lastEject = { outcome: ej.outcome, byFleet: ej.byFleet, byName: ej.byName };
    keepRun();
  }
  S.f = null;
  S.over = true;
  S.paused = false;
  S.aftermath = null;
  S.eject = ej;
  S.afLast = performance.now();
  const loadId = ++S.afLoading;
  $('start').hidden = $('end').hidden = $('wait').hidden = $('keys').hidden = $('teach').hidden = $('acts').hidden = $('aftermath').hidden = true;
  marks.classList.remove('live');
  g.clearRect(0, 0, marks.width, marks.height);
  say('Ejecting escape pod');
  let stage = null;
  try {
    const c = resetCanvas();
    stage = new AftermathStage(c, { mode: 'eject', soft: !q.has('fine') && weak() });
    await stage.loadEject({ ownModel, ownFleet: ownMeta.fleet || 'exu', outcome: ej.outcome, byFleet: ej.byFleet, seed });
    if (S.afLoading !== loadId) { stage.free?.(); return; }
    S.afStage = stage;
    say('');
    const fit = ej.crew.filter((m) => m.status === 'fit').length;
    const hurt = ej.crew.filter((m) => m.status === 'wounded').length;
    const dead = ej.crew.filter((m) => m.status === 'dead').length;
    const feeLine = ej.penaltyCredits ? `<p class="ej-crew">${ej.outcome === 'captured' ? 'Ransom' : 'Recovery fee'}: <b>${ej.penaltyCredits} cr</b></p>` : '';
    const ejBtns = set.mode === 'run'
      ? `<button class="main" data-ej="setup">${S.run.atPort ? 'Enter port' : 'Continue run'}</button>`
      : `<button class="main" data-ej="setup">Change the setup</button><button class="main" data-ej="again">Launch again</button>`;
    $('eject').className = ej.outcome;
    $('eject').innerHTML = `<span class="ej-tag">Escape pod · ${ej.outcome}</span>
<p class="big">${ej.outcome === 'rescued' ? 'Pod recovered' : 'Pod captured'}</p>
<p>${ej.summary}</p>
<p class="ej-crew">Picked up by <b>${ej.byName}</b><br>Crew: ${fit} fit · ${hurt} wounded · ${dead} dead</p>${feeLine}
<div class="ej-acts">${ejBtns}</div>`;
    $('eject').hidden = false;
    $('eject').querySelector('button')?.focus?.({ preventScroll: true });
  } catch (e) {
    stage?.free?.();
    if (S.afLoading !== loadId) return;
    console.error(e);
    closeAftermath();
    setup();
    fault('Could not load eject sequence.');
  }
}
$('aftermath').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-af]');
  if (!b || !S.aftermath) return;
  const act = b.dataset.af;
  if (act === 'move-on') return requestMoveOn();
  if (act === 'cancel-leave') { S.afAskLeave = false; S.afAskAction = null; S.aftermath.evaRecall(); return renderAftermath(true); }
  if (act === 'force-leave') return S.afAskAction === 'engage' ? engageVisitor(true) : finishAftermath(true);
  if (act === 'fly') { const r = S.aftermath.flyTo(b.dataset.id); if (r.ok) S.afStage?.focus(b.dataset.id); return renderAftermath(true); }
  if (act === 'cut') { S.aftermath.evaStart(b.dataset.id, b.dataset.mod); return renderAftermath(true); }
  if (act === 'strip') { S.aftermath.evaStart(b.dataset.id, 'strip'); return renderAftermath(true); }
  if (act === 'recall') { S.aftermath.evaRecall(); return renderAftermath(true); }
  if (act === 'rescue') { S.aftermath.rescueSurvivors(b.dataset.id); return renderAftermath(true); }
  if (act === 'repair') { const r = S.aftermath.startRepair(); if (r.ok) S.afStage?.focus('own'); return renderAftermath(true); }
  if (act === 'help') { S.aftermath.callHelp(b.dataset.kind); return renderAftermath(true); }
  if (act === 'engage') return engageVisitor(false);
});
$('eject').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-ej]');
  if (!b) return;
  if (b.dataset.ej === 'again') { closeAftermath(); return void begin(); }
  closeAftermath();
  setup();
});
let _afDrag = null;
addEventListener('pointerdown', (e) => { if (S.afStage && e.target.id === 'gl') _afDrag = { x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', (e) => { if (_afDrag && S.afStage) { S.afStage.drag(e.clientX - _afDrag.x, e.clientY - _afDrag.y); _afDrag = { x: e.clientX, y: e.clientY }; } });
addEventListener('pointerup', () => { _afDrag = null; });
addEventListener('wheel', (e) => { if (S.afStage) S.afStage.zoom(e.deltaY); }, { passive: true });
if (!q.has('go')) addEventListener('blur', () => pause(true)); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
for (const id of ['end', 'wait']) $(id).addEventListener('click', (e) => { const a = e.target.closest('[data-act]')?.dataset.act; if (a === 'aftermath') return void openAftermath(); else if (a === 'eject') return void openEject(); else if (a === 'again') begin(); else if (a === 'measure') measure(); else if (a === 'next') { set.fight++; keep(); begin(); } else if (a === 'setup') { if (LAD) LAD.stops(); else setup(); } else if (a === 'on') pause(false); const x = e.target.closest('[data-set="picture"]'); if (x) { S.stage?.smoother(!!x.dataset.to); whys(); } const p = e.target.closest('[data-set="prefer"]')?.dataset.to; if (p && S.f) { set.prefer = S.f.prefer = p; keep(); whys(); } });
S.press = press; S.tapped = tapped; S.onward = onward; S.real = real; S.strokeOn = strokeOn; S.ends = ends; S.openAftermath = openAftermath; S.openEject = openEject; S.requestMoveOn = requestMoveOn; requestAnimationFrame(loop); LAD?.ready({ S, begin, setup, ears, say, keysOf }); if (q.has('aftermath')) openAftermath({ demo: true }); else if (q.has('eject')) openEject({ demo: true, outcome: q.get('eject') === 'captured' ? 'captured' : q.get('eject') === 'rescued' ? 'rescued' : null }); else if (q.has('measure')) measure(); else if (q.has('go')) begin(); else setup();
