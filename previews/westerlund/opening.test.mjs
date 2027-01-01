// Deterministic tests for Job 10: The Opening Mission.
// Proves: switches (JOINT_FORCE, WAKE_AT_FACTION_PORT), colossal un-winnable XFT in settled Fight engine,
// player cannot die (crippled transition), one-control-at-a-time serious fleet orders, No Quarter tune hook,
// brief Demi homeworld glimpse never explained, "Nobody answered" replaced, and wake-to-faction-port handoff.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Fight } from './lock.js';
import { Ears, TUNES } from './lock-ears.js';
import { create } from './game-systems.js';
import {
  JOINT_FORCE,
  WAKE_AT_FACTION_PORT,
  OPENING_MUSIC,
  REPLACES_FIRST_ORDER,
  OPENING_FACTIONS,
  OPENING_ORDERS,
  COLOSSAL_XFT,
  TIMING,
  OpeningMission,
  buildOpeningForce,
  buildOpeningFightConfig,
  defaultBgForFaction,
} from './opening.js';

test('default switches are named constants matching owner defaults', () => {
  assert.equal(JOINT_FORCE, true);
  assert.equal(WAKE_AT_FACTION_PORT, true);
  assert.equal(OPENING_MUSIC, 'no-quarter');
  assert.equal(REPLACES_FIRST_ORDER, 'Nobody answered');
  assert.ok(TUNES.battle.includes(OPENING_MUSIC), 'no-quarter is in lock-ears battle tunes');
  assert.equal(OPENING_FACTIONS.length, 9);
});

test('buildOpeningForce switches between joint multi-faction fleet and single faction', () => {
  const joint = buildOpeningForce({ faction: 'exu', joint: true });
  assert.equal(joint.joint, true);
  assert.equal(joint.wing.length, 3);
  const fleets = new Set([joint.ownFac, ...joint.wing.map((w) => w[3].fleet)]);
  assert.ok(fleets.size >= 3, `expected joint force across >=3 factions, got ${[...fleets]}`);
  assert.equal(joint.foe.model, 'xftAship4');
  assert.ok(joint.foe.len >= 2900);
  assert.equal(joint.foe.invulnerable, true);
  assert.equal(joint.foe.colossal, true);

  const solo = buildOpeningForce({ faction: 'jsn', joint: false });
  assert.equal(solo.joint, false);
  assert.equal(solo.wing.length, 3);
  assert.ok(solo.wing.every((w) => w[3].fleet === 'jsn'), 'solo switch keeps all wingmates in chosen faction');
});

test('fleet orders teach one control at a time with short, serious, plain sentences', () => {
  assert.ok(OPENING_ORDERS.length >= 5);
  const controls = OPENING_ORDERS.map((o) => o.control);
  assert.equal(new Set(controls).size, controls.length, 'each order teaches one distinct control');
  for (const o of OPENING_ORDERS) {
    assert.ok(o.who.length > 0 && o.text.length > 0);
    assert.ok(o.text.length <= 80, `order too long: ${o.text}`);
    assert.doesNotMatch(o.text, /demi|hearth|ring world|homeworld|because|actually|lol|joke/i);
  }
  const m = new OpeningMission({ faction: 'exu' });
  m.begin();
  m.setPhase('fight');
  assert.equal(m.currentOrder.control, 'aim');
  // Unrelated control does not skip ahead
  assert.equal(m.recordControl('burn'), false);
  assert.equal(m.currentOrder.control, 'aim');
  // Expected control advances strictly one step at a time
  assert.equal(m.recordControl('aim'), true);
  assert.equal(m.currentOrder.control, 'fire');
  assert.equal(m.recordControl('fire'), true);
  assert.equal(m.currentOrder.control, 'dodge');
  assert.equal(m.recordControl('dodge'), true);
  assert.equal(m.currentOrder.control, 'face');
  // orderTime must not advance while fight stage is still loading
  m.step(10, { fightReady: false });
  assert.equal(m.currentOrder.control, 'face');
  m.step(TIMING.orderMinSec + 0.1, { fightReady: true });
  assert.equal(m.currentOrder.control, 'burn');
});

test('colossal XFT cannot be destroyed and player cannot die (crippled transition) in real Fight engine', () => {
  const { config, meta } = buildOpeningFightConfig({ faction: 'nmb', joint: true });
  assert.equal(meta.kind, 'opening');
  assert.equal(meta.tune, 'no-quarter');
  assert.equal(config.how.tune, 'no-quarter');
  assert.equal(config.how.opening.noWin, true);
  assert.equal(config.how.opening.noDie, true);

  const f = new Fight(config);
  const xft = f.s[1];
  assert.equal(xft.model, COLOSSAL_XFT.model);
  assert.equal(xft.invulnerable, true);
  assert.equal(xft.colossal, true);

  // Attempt to destroy the colossal XFT with catastrophic damage
  for (let i = 0; i < 20; i++) {
    f.hurt(1, 5000, 'railgun', 'radiators');
    f.hurt(1, 5000, 'aimed', 'engines');
  }
  f.ends(xft, 'hull');
  assert.ok(!xft.gone, 'colossal XFT must never be destroyed');
  assert.ok(xft.hull >= Math.floor(xft.full * COLOSSAL_XFT.floorShare), `XFT hull floor breached: ${xft.hull}/${xft.full}`);
  assert.equal(f.over, null, 'opening firefight cannot be won');

  // Attempt to kill the player: must become crippled, never killed
  f.me.hull = -500;
  f.dead('struck');
  const events = f.take();
  assert.ok(f.over, 'player cripple ends the fight');
  assert.equal(f.over.won, false);
  assert.equal(f.over.crippled, true);
  assert.equal(f.over.killed, false);
  assert.ok(f.me.hull >= 1, 'player ship remains alive (crippled, not destroyed)');
  assert.ok(events.some((e) => e.kind === 'crippled'), 'emits crippled event');
  assert.ok(!events.some((e) => e.kind === 'lost'), 'never emits lost/death event');
});

test('full state machine sequence flows from faction pick through fold, unexplained Demi glimpse, wake beep, and handoff', () => {
  const m = new OpeningMission({ faction: 'uic' });
  assert.equal(m.phase, 'faction');
  assert.equal(m.begin(), true);
  assert.equal(m.phase, 'gate');
  assert.equal(m.lateArrival, true);

  m.step(TIMING.gate + 0.1);
  assert.equal(m.phase, 'arrive');
  assert.equal(m.music, 'no-quarter');

  m.step(TIMING.arrive + 0.1);
  assert.equal(m.phase, 'fight');
  assert.equal(m.music, 'no-quarter');

  // Simulate crippled event from Fight
  m.onFightEvent({ kind: 'crippled' });
  assert.equal(m.phase, 'crippled');
  assert.equal(m.crippled, true);
  assert.equal(m.killed, false);

  m.step(TIMING.crippled + 0.1);
  assert.equal(m.phase, 'fold');
  assert.equal(m.xftFolded, true);
  assert.equal(m.music, null);

  m.step(TIMING.fold + 0.1);
  assert.equal(m.phase, 'glimpse');
  assert.equal(m.glimpsedDemi, true);
  assert.equal(m.demiExplained, false);

  m.step(TIMING.glimpse + 0.1);
  assert.equal(m.phase, 'blackout');

  m.step(TIMING.blackout + 0.1);
  assert.equal(m.phase, 'wake');
  assert.equal(m.wakeBeeped, true);
  assert.equal(m.rescueHail.faction, 'uic');
  assert.doesNotMatch(m.rescueHail.text, /demi|hearth|ring|xenoform|homeworld/i);

  assert.equal(m.handoff(), true);
  assert.equal(m.phase, 'handoff');
  assert.equal(m.newGameUrl, './new-game.html?faction=uic&lock=1');
});

test('all 9 factions wake at their own faction port in Westerlund and receive faction-matched hails', () => {
  for (const fac of OPENING_FACTIONS) {
    const m = new OpeningMission({ faction: fac.id, wakeAtFactionPort: true });
    assert.equal(m.rescueHail.faction, fac.id);
    assert.equal(m.newGameUrl, `./new-game.html?faction=${fac.id}&lock=1`);
    assert.doesNotMatch(m.rescueHail.text, /\b(demi|homeworld|ring)\b/i);
    if (fac.id === 'mma') assert.equal(m.rescueHail.sender, 'Hull Voice');

    const g = create({ seed: 3 });
    const bg = defaultBgForFaction(fac.id);
    const a = g.act('story', 'begin', { bg, faction: fac.id, wakeAtFactionPort: true, sandbox: true });
    assert.ok(a.ok, `${fac.id}: ${a.why}`);
    const port = g.w.places[g.w.me.at];
    assert.ok(port, `${fac.id} starts docked at a real port`);
    assert.equal(port.own, fac.id, `${fac.id} wakes at a port owned by ${fac.id}, got ${port.own} (${port.name})`);
  }
});

test('game.js replaces direct new-game start with opening mission and locks new-game iframe to chosen faction', () => {
  const gameSrc = readFileSync(new URL('./game.js', import.meta.url), 'utf8');
  assert.match(gameSrc, /this\.mode\s*=\s*'opening'/);
  assert.match(gameSrc, /openOpening\(/);
  assert.match(gameSrc, /new-game\.html\?faction=\$\{encodeURIComponent\(this\.openingFaction/);
  assert.match(gameSrc, /wakeAtFactionPort:\s*WAKE_AT_FACTION_PORT/);

  const pageSrc = readFileSync(new URL('./opening-page.js', import.meta.url), 'utf8');
  assert.match(pageSrc, /new Fight\(config\)/);
  assert.match(pageSrc, /LockStage\.open\(/);
  assert.match(pageSrc, /new Hud\(\)/);
  assert.match(pageSrc, /playWakeBeep\(\)/);
});

test('lock-ears honors f.how.tune without crashing when mp3 files are absent', () => {
  const { config } = buildOpeningFightConfig({ faction: 'exu' });
  const f = new Fight(config);
  const ears = new Ears();
  // Headless Node: no AudioContext, no MP3s — must not throw
  ears.needs(f);
  assert.equal(ears.want, f);
  // With stubbed AudioContext, ears selects 'no-quarter' directly
  ears.c = { currentTime: 0, createGain: () => ({ gain: { value: 0 }, connect() {} }) };
  ears.bufs = new Map();
  ears.lost = new Set();
  ears.wait = new Map();
  ears.load = () => Promise.resolve(null);
  ears.needs(f);
  assert.equal(ears.next, 'no-quarter');
  assert.equal(ears.songs, null);
});
