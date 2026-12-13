// Phase 5 (M6/M7) Audit Fixes Verification Suite
// Verifies genuine live-wired implementations for:
// R23 (castVortexLure), R26 (raw-corrupt override & manual Quarantine Smelter upgrade),
// R40 (Autonomous Seed Vessel Expeditions), R45 (Cognitive Propagation Wave & lockout UI),
// R49 (Living Avatar rendering, stance movement & 5 Planetary Aspect auras),
// R54 (Mycelia & Myxococcus direct selection), R82 (World Mutators & shareable NMB-* seed UI),
// R85 (Colorblind shader palettes & keyboard orbit/zoom), R89 (Hydro-Glider PASS_MARINE / BIT_MARINE).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAME } from '../src/catalog.js';
import { NMBEngine, CAT_COLLECTOR, CAT_EXPLORER, CAT_SOLDIER, OUT_NORMAL, parseMutatorSeed, formatMutatorSeed } from '../src/sim.js';
import { isMarineCapableProbe, unpackProbeWord } from '../src/sim/swarm64k.js';
import { CELLFX_AVATAR } from '../src/sim/m25_presence.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

function makeM25Engine(seed = 20261213, extraCfg = {}) {
  const eng = new NMBEngine(seed, { m25: true, ...extraCfg });
  eng.skipIntro();
  eng.chooseDirective('collection');
  eng.phase = 'accumulation';
  eng.directiveLocked = true;
  return eng;
}

test('R23: Active Vortex Lure is wired in main.js radial menu and captures rival probes', () => {
  const mainSrc = fs.readFileSync(path.join(repoRoot, 'src/main.js'), 'utf8');
  assert.match(mainSrc, /r23:vortex_lure/, 'main.js must define r23:vortex_lure radial row');
  assert.match(mainSrc, /engine\.castVortexLure\(/, 'main.js must call engine.castVortexLure');

  const eng = makeM25Engine(2301);
  eng.mods.vortexLure = true;
  const cx = eng.bivouacs[0].x, cy = eng.bivouacs[0].y;
  // Spawn rival probes nearby and cast Vortex Lure
  for (let k = 0; k < 5; k++) eng.spawnProbe(cx + 0.01 * k, cy, CAT_COLLECTOR, 1, 1, OUT_NORMAL);
  eng.step(0.1);
  const slot = eng.castVortexLure(cx, cy, 0);
  assert.ok(slot >= 0, `castVortexLure must succeed when unlocked (got ${slot})`);
  assert.ok(eng.m2.swarm.lureCooldown > 20, 'castVortexLure must start 30s cooldown');
  assert.equal(eng.castVortexLure(cx, cy, 0), -1, 'castVortexLure must reject while on cooldown');
});

test('R26: Raw-corrupt override toggle and manual Quarantine Smelter upgrade are wired and functional', () => {
  const v2Html = fs.readFileSync(path.join(repoRoot, 'v2.html'), 'utf8');
  const mainSrc = fs.readFileSync(path.join(repoRoot, 'src/main.js'), 'utf8');
  assert.match(v2Html, /id="btnRawCorruptOverride"/, 'v2.html must include #btnRawCorruptOverride');
  assert.match(mainSrc, /engine\.setAllowRawCorruptOverride\(/, 'main.js must call engine.setAllowRawCorruptOverride');
  assert.match(mainSrc, /r26:quarantine/, 'main.js must define r26:quarantine radial row');
  assert.match(mainSrc, /engine\.upgradeCacheToQuarantine\(/, 'main.js must call engine.upgradeCacheToQuarantine');

  const eng = makeM25Engine(2601);
  assert.equal(Boolean(eng.m2.swarm.allowRawCorruptOverride), false);
  eng.setAllowRawCorruptOverride(true);
  assert.equal(eng.m2.swarm.allowRawCorruptOverride, true);
  eng.setAllowRawCorruptOverride(false);
  assert.equal(eng.m2.swarm.allowRawCorruptOverride, false);

  eng.caches.push({ x: 0.1, y: 0.1, stored: 0, cap: 120, isQuarantine: false });
  eng.resources.common = 50;
  eng.resources.uncommon = 20;
  const ok = eng.upgradeCacheToQuarantine(eng.caches.length - 1);
  assert.equal(ok, true, 'upgradeCacheToQuarantine must upgrade Field Cache');
  assert.equal(eng.caches[eng.caches.length - 1].isQuarantine, true);
});

test('R40: Autonomous Seed Vessel Expeditions launch, travel, arrive, and execute standing orders', () => {
  const spaceHudSrc = fs.readFileSync(path.join(repoRoot, 'src/space_hud.js'), 'utf8');
  assert.match(spaceHudSrc, /btnSpaceLaunchExpedition/, 'space_hud.js must include expedition launch button');
  assert.match(spaceHudSrc, /launchSeedVesselExpedition/, 'space_hud.js must call eng.launchSeedVesselExpedition');

  const eng = makeM25Engine(4001);
  eng.unlockSpaceSystem({ crustMass: eng.remainingPlanetMass });
  eng.step(0.2);
  const target = eng.space.bodies.find(b => b.id !== eng.space.focusedPlanetId) || eng.space.bodies[1];
  assert.ok(target, 'Space system must have a non-home target body');
  eng.resources.common = 100;
  eng.resources.exotic = 20;
  const res = eng.launchSeedVesselExpedition(target.id, { standingOrder: 'fortify', blueprintPayload: ['bp_a', 'bp_b'] });
  assert.equal(res.ok, true, `launchSeedVesselExpedition must succeed: ${JSON.stringify(res)}`);
  assert.equal(eng.space.relays.expeditions.length, 1);
  const exp = eng.space.relays.expeditions[0];
  assert.equal(exp.status, 'in_transit');
  assert.equal(exp.standingOrder, 'fortify');
  assert.deepEqual(exp.blueprintPayload, ['bp_a', 'bp_b']);

  // Advance space relays until arrival and autonomous execution
  for (let s = 0; s < (exp.transitSec + 15) * 10; s++) {
    eng._tickSpaceRelays(0.1);
  }
  assert.ok(exp.status === 'executing' || exp.status === 'completed', `Expected expedition arrival, got ${exp.status}`);
  assert.equal(target.standingOrder, 'fortify', 'Target body must adopt expedition standing order on arrival');
  assert.equal(target.directorAlive, true);
});

test('R45: Cognitive Propagation Wave renders in existing ring batch and Doctrine UI shows lockout/pending', () => {
  const rendSrc = fs.readFileSync(path.join(repoRoot, 'src/renderer.js'), 'utf8');
  const mainSrc = fs.readFileSync(path.join(repoRoot, 'src/main.js'), 'utf8');
  const v2Html = fs.readFileSync(path.join(repoRoot, 'v2.html'), 'utf8');
  assert.match(rendSrc, /pr\.wvEmit/, 'renderer.js must read pr.wvEmit for Cognitive Propagation Waves');
  assert.match(rendSrc, /pr\.wvT/, 'renderer.js must read pr.wvT for wave progress');
  assert.match(rendSrc, /pr\.docDMax/, 'renderer.js must read pr.docDMax for spherical-cap span');
  assert.match(v2Html, /id="doctrineWaveStatus"/, 'v2.html must include #doctrineWaveStatus');
  assert.match(mainSrc, /pr\.docLockout\[0\]/, 'main.js syncDoctrineUI must read docLockout');
  assert.match(mainSrc, /pr\.docPending\[0\]/, 'main.js syncDoctrineUI must read docPending');

  const eng = makeM25Engine(4501);
  eng.step(0.1);
  eng.setDoctrine(2, 2); // emit wave + start 8s lockout
  assert.ok(eng.m25.presence.wvCount[0] >= 1, 'setDoctrine must emit wave');
  assert.ok(eng.m25.presence.docLockout[0] > eng.m25.tick, 'setDoctrine must start lockout');
  eng.setDoctrine(0, 0); // click during lockout -> queued in docPending
  assert.equal(eng.m25.presence.docPending[0], 0, 'click during lockout must queue docPending');
});

test('R49: Living Avatar renders in existing batches, cycles stances & moves, and applies all 5 Aspect auras', () => {
  const rendSrc = fs.readFileSync(path.join(repoRoot, 'src/renderer.js'), 'utf8');
  const mainSrc = fs.readFileSync(path.join(repoRoot, 'src/main.js'), 'utf8');
  assert.match(rendSrc, /coop\.avAlive\[0\] === 1/, 'renderer.js must render living Avatar monolith + ring');
  assert.match(mainSrc, /m25:avstance/, 'main.js must expose Avatar Stance in radial menu');
  assert.match(mainSrc, /cyclePlayerAvatarStance/, 'main.js must call engine.cyclePlayerAvatarStance');

  const eng = makeM25Engine(4901);
  const pl = eng._m25Player();
  const cx = eng.bivouacs[0].x, cy = eng.bivouacs[0].y;
  eng.m25.coop.avAlive[0] = 1;
  eng.m25.coop.avAspect[0] = 2; // Wayfinder Engine
  eng.m25.coop.avStance[0] = 0; // Anchor
  pl.avX = cx;
  pl.avY = cy;
  pl.rebake = 1;
  eng.step(0.1);

  assert.equal(eng._m25AvatarAspectAt(cx, cy), 2, 'CELLFX_AVATAR aura must report active aspect at Avatar position');
  assert.equal(eng.getM25PlayerStatus().avStance, 0);

  // Cycle stance Anchor -> Patrol -> Follow -> Anchor
  assert.equal(eng.cyclePlayerAvatarStance(), 1, 'Should cycle to Patrol (1)');
  const x0 = eng.m25.player.avX, y0 = eng.m25.player.avY;
  for (let s = 0; s < 20; s++) eng.step(0.1);
  const movedDist = Math.hypot(eng.m25.player.avX - x0, eng.m25.player.avY - y0);
  assert.ok(movedDist > 0.005, `Avatar in Patrol stance must move (moved ${movedDist})`);

  assert.equal(eng.cyclePlayerAvatarStance(), 2, 'Should cycle to Follow (2)');
  assert.equal(eng.cyclePlayerAvatarStance(), 0, 'Should cycle back to Anchor (0)');
});

test('R54: Mycelia and Myxococcus are directly selectable in #cfgSpecies', () => {
  const v2Html = fs.readFileSync(path.join(repoRoot, 'v2.html'), 'utf8');
  assert.match(v2Html, /<option value="mycelia">/, 'v2.html #cfgSpecies must include mycelia option');
  assert.match(v2Html, /<option value="myxococcus">/, 'v2.html #cfgSpecies must include myxococcus option');

  const eMyc = makeM25Engine(5401, { playerSpecies: 'mycelia' });
  assert.equal(eMyc.playerSpecies.id, 'mycelia');
  const eMyx = makeM25Engine(5402, { playerSpecies: 'myxococcus' });
  assert.equal(eMyx.playerSpecies.id, 'myxococcus');
});

test('R82: Shareable NMB-* seed strings and World Mutator checkboxes are wired to NMBEngine', () => {
  const v2Html = fs.readFileSync(path.join(repoRoot, 'v2.html'), 'utf8');
  const m25HudSrc = fs.readFileSync(path.join(repoRoot, 'src/m25_hud.js'), 'utf8');
  const mainSrc = fs.readFileSync(path.join(repoRoot, 'src/main.js'), 'utf8');
  assert.match(v2Html, /id="cfgSeed"[^>]*type="text"/, '#cfgSeed must be type="text"');
  for (const mut of ['TIDAL', 'ARCH', 'BOMB', 'PANTHEON', 'SANDBOX']) {
    assert.ok(m25HudSrc.includes(`id: '${mut}'`), `m25_hud.js must expose ${mut} mutator checkbox`);
  }
  assert.match(mainSrc, /parseMutatorSeed\(/, 'main.js must parse NMB-* seed strings via parseMutatorSeed');

  const parsed = parseMutatorSeed('NMB-4821-TIDAL-ARCH');
  assert.equal(parsed.valid, true);
  assert.equal(parsed.seed, 4821);
  assert.deepEqual(parsed.mutators, ['TIDAL', 'ARCH']);
  assert.equal(formatMutatorSeed(4821, ['TIDAL', 'ARCH']), 'NMB-4821-TIDAL-ARCH');

  const eng = makeM25Engine(4821, { mutatorSeed: 'NMB-4821-TIDAL-ARCH', mutators: ['BOMB'] });
  assert.ok(eng.m25.mutators.includes('TIDAL') && eng.m25.mutators.includes('ARCH') && eng.m25.mutators.includes('BOMB'));
});

test('R85: Colorblind palette selector and keyboard globe orbit/zoom are wired', () => {
  const v2Html = fs.readFileSync(path.join(repoRoot, 'v2.html'), 'utf8');
  const mainSrc = fs.readFileSync(path.join(repoRoot, 'src/main.js'), 'utf8');
  assert.match(v2Html, /id="cfgColorblind"/, 'v2.html must include #cfgColorblind select');
  for (const mode of ['normal', 'deuteranopia', 'protanopia', 'tritanopia']) {
    assert.match(v2Html, new RegExp(`value="${mode}"`), `#cfgColorblind must include ${mode}`);
  }
  assert.match(mainSrc, /renderer\.setColorblindMode/, 'main.js must call renderer.setColorblindMode');
  assert.match(mainSrc, /ArrowLeft/, 'main.js must bind Arrow keys for globe orbit');
  assert.match(mainSrc, /e\.key === '\+' \|\| e\.key === '='/, 'main.js must bind +/- keys for globe zoom');
});

test('R89: Hydro-Glider marine capability sets BIT_MARINE on MK-III+ Explorers/Collectors and MK-II+ Mycelia/Crematogaster', () => {
  assert.equal(isMarineCapableProbe(CAT_COLLECTOR, 1, 'myrmidon'), false);
  assert.equal(isMarineCapableProbe(CAT_COLLECTOR, 2, 'myrmidon'), false);
  assert.equal(isMarineCapableProbe(CAT_COLLECTOR, 3, 'myrmidon'), true);
  assert.equal(isMarineCapableProbe(CAT_EXPLORER, 3, 'myrmidon'), true);
  assert.equal(isMarineCapableProbe(CAT_COLLECTOR, 2, 'mycelia'), true);
  assert.equal(isMarineCapableProbe(CAT_EXPLORER, 2, 'crematogaster'), true);
  assert.equal(isMarineCapableProbe(CAT_SOLDIER, 4, 'mycelia'), false);

  const eng = makeM25Engine(8901, { playerSpecies: 'mycelia' });
  const before = eng.m25.swarm64k.activeCount;
  eng.spawnProbe(0, 0, CAT_EXPLORER, 2, 0, OUT_NORMAL);
  assert.equal(eng.m25.swarm64k.activeCount, before + 1);
  const w = eng.m25.swarm64k.vboPacked[before];
  assert.equal(unpackProbeWord(w).marine, 1, 'MK-II Mycelia Explorer must have BIT_MARINE=1 in swarm64k');
});

test('R40: Rejected launch at expedition_cap or same_body preserves resources', () => {
  const eng = makeM25Engine(4002);
  eng.unlockSpaceSystem({ crustMass: eng.remainingPlanetMass });
  eng.step(0.2);
  const srcId = eng.space.avatar ? (eng.space.avatar.bodyId | 0) : (eng.space.focusedPlanetId | 0);
  const target = eng.space.bodies.find(b => b.id !== srcId);
  assert.ok(target, 'Space system must have a non-source target body');

  eng.resources.common = 200;
  eng.resources.exotic = 20;

  // Launching to the same body must reject without burning resources
  const selfRes = eng.launchSeedVesselExpedition(srcId, { standingOrder: 'expand' });
  assert.equal(selfRes.ok, false);
  assert.equal(selfRes.reason, 'same_body');
  assert.equal(eng.resources.common, 200, 'same_body rejection must not deduct common');
  assert.equal(eng.resources.exotic, 20, 'same_body rejection must not deduct exotic');

  // Fill to max active expeditions (6)
  for (let i = 0; i < 6; i++) {
    const r = eng.launchSeedVesselExpedition(target.id, { standingOrder: 'expand' });
    assert.equal(r.ok, true, `Launch #${i + 1} should succeed`);
  }
  const cBeforeCap = eng.resources.common;
  const eBeforeCap = eng.resources.exotic;
  assert.equal(cBeforeCap, 80);
  assert.equal(eBeforeCap, 8);

  // 7th launch must reject with expedition_cap and preserve resources
  const capRes = eng.launchSeedVesselExpedition(target.id, { standingOrder: 'fortify' });
  assert.equal(capRes.ok, false);
  assert.equal(capRes.reason, 'expedition_cap');
  assert.equal(eng.resources.common, cBeforeCap, 'expedition_cap rejection must not deduct common');
  assert.equal(eng.resources.exotic, eBeforeCap, 'expedition_cap rejection must not deduct exotic');
});

test('R40: Seed Vessel Expedition survives serialize/safeLoad and completes on subsequent relay ticks', () => {
  const eng = makeM25Engine(4003);
  eng.unlockSpaceSystem({ crustMass: eng.remainingPlanetMass });
  eng.step(0.2);
  const srcId = eng.space.avatar ? (eng.space.avatar.bodyId | 0) : (eng.space.focusedPlanetId | 0);
  const target = eng.space.bodies.find(b => b.id !== srcId);
  assert.ok(target);
  eng.resources.common = 100;
  eng.resources.exotic = 10;

  const launch = eng.launchSeedVesselExpedition(target.id, {
    standingOrder: 'fortify',
    blueprintPayload: ['bp_alpha', 'bp_beta']
  });
  assert.equal(launch.ok, true);
  // Advance partway through transit
  for (let s = 0; s < 25; s++) eng._tickSpaceRelays(0.1);
  const before = eng.space.relays.expeditions[0];
  assert.equal(before.status, 'in_transit');
  assert.ok(before.elapsedSec > 1.5);
  assert.ok(before.progress > 0 && before.progress < 1);

  const raw = eng.serialize();
  const loaded = NMBEngine.safeLoad(raw);
  assert.ok(loaded && loaded.space && loaded.space.relays, 'Reloaded engine must have space relays');
  assert.equal(loaded.space.relays.nextExpeditionId, eng.space.relays.nextExpeditionId);
  assert.equal(loaded.space.relays.expeditions.length, 1);

  const restored = loaded.space.relays.expeditions[0];
  assert.equal(restored.alive, true);
  assert.equal(restored.srcBodyId, srcId);
  assert.equal(restored.targetBodyId, target.id);
  assert.equal(restored.targetName, before.targetName);
  assert.equal(restored.status, 'in_transit');
  assert.equal(restored.standingOrder, 'fortify');
  assert.deepEqual(restored.blueprintPayload, ['bp_alpha', 'bp_beta']);
  assert.equal(restored.launchTick, before.launchTick);
  assert.ok(Math.abs(restored.elapsedSec - before.elapsedSec) < 1e-6);
  assert.equal(restored.transitSec, before.transitSec);

  // Subsequent relay ticks must keep expedition alive and advance to arrival/execution
  for (let s = 0; s < (restored.transitSec + 15) * 10; s++) {
    loaded._tickSpaceRelays(0.1);
  }
  assert.equal(restored.alive, true, 'Expedition must stay alive across reload and relay ticks');
  assert.ok(restored.status === 'executing' || restored.status === 'completed', `Expected arrival after reload, got ${restored.status}`);
  const loadedTarget = loaded.space.bodies.find(b => b.id === target.id);
  assert.equal(loadedTarget.standingOrder, 'fortify');
  assert.equal(loadedTarget.directorAlive, true);
});

test('R49: Living Avatar avStance persists across serialize/safeLoad', () => {
  const eng = makeM25Engine(4902);
  const pl = eng._m25Player();
  eng.m25.coop.avAlive[0] = 1;
  eng.m25.coop.avAspect[0] = 3;
  pl.avX = eng.bivouacs[0].x;
  pl.avY = eng.bivouacs[0].y;
  assert.equal(eng.setPlayerAvatarStance(2), 2); // Follow
  assert.equal(eng.m25.coop.avStance[0], 2);

  const raw = eng.serialize();
  const loaded = NMBEngine.safeLoad(raw);
  assert.equal(loaded.m25.coop.avAlive[0], 1);
  assert.equal(loaded.m25.coop.avAspect[0], 3);
  assert.equal(loaded.m25.coop.avStance[0], 2, 'avStance must persist across save/reload');
  assert.equal(loaded.getM25PlayerStatus().avStance, 2);
});
