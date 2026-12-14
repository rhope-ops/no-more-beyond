// Phase 4b behavioral unit tests: M3 Reachability (R38, R40-R43) + D1 Unified Space Input UI (R74-R78, R83).
import test from 'node:test';
import assert from 'node:assert/strict';
import { NMBEngine } from '../src/sim.js';
import { SpaceRenderer } from '../src/space_renderer.js';
import { createSpaceHud } from '../src/space_hud.js';

function makeUnlockedSpaceEngine(seed = 4242) {
  const eng = new NMBEngine(seed, { m25: true });
  eng.resetWorld(true);
  eng.skipIntro();
  eng.resources.uncommon = 500;
  eng.resources.rare = 500;
  eng.resources.exotic = 500;
  eng.resources.nevenite = 50;
  if (!eng.space.unlocked) {
    eng.unlockSpaceSystem?.({ crustMass: eng.remainingPlanetMass });
  }
  eng.step(0.5);
  return eng;
}

test('SpaceRenderer.screenToWorld is exact inverse of worldToScreen across pans and zooms', () => {
  const sr = new SpaceRenderer(null, null);
  const cases = [
    { w: 1280, h: 720, zoom: 1.15, panX: 0, panY: 0, sx: 640, sy: 360 },
    { w: 1280, h: 720, zoom: 1.45, panX: 0.18, panY: -0.12, sx: 312, sy: 518 },
    { w: 1440, h: 900, zoom: 1.9, panX: -0.25, panY: 0.31, sx: 1105, sy: 184 }
  ];
  for (const c of cases) {
    sr.panX = c.panX;
    sr.panY = c.panY;
    sr._computeScale(c.w, c.h, c.zoom);
    const wpos = sr.screenToWorld(c.sx, c.sy);
    assert.ok(Number.isFinite(wpos.wx) && Number.isFinite(wpos.wy));
    const back = sr.worldToScreen(wpos.wx, wpos.wy);
    assert.ok(Math.abs(back.sx - c.sx) < 1e-6, `sx mismatch: ${back.sx} vs ${c.sx}`);
    assert.ok(Math.abs(back.sy - c.sy) < 1e-6, `sy mismatch: ${back.sy} vs ${c.sy}`);
  }
});

test('createSpaceHud visibility, Space-only hotkeys (G, [, ], B, J, Esc), and click-to-place Relay/Jammer', () => {
  const eng = makeUnlockedSpaceEngine(7001);
  const sr = new SpaceRenderer(null, null);
  sr._computeScale(1280, 720, 1.45);
  const mockRenderer = {
    zoom: 0.45, // Planet view initially
    spaceRenderer: sr,
    pickSpaceBodyAt: () => null,
    screenToSpaceWorld: (sx, sy) => sr.screenToWorld(sx, sy)
  };

  const hud = createSpaceHud({
    renderer: mockRenderer,
    audio: { playUiClick() {} },
    getEngine: () => eng,
    saveNow: () => {},
    openSeedLaunchModal: () => {},
    isBlockingModalOpen: () => false
  });

  // Hidden on Planet view; Space hotkeys must not fire
  assert.equal(hud.isSpaceView(), false);
  assert.equal(hud.onKey({ key: 'g' }), false);
  assert.equal(hud.state.open, false);

  // Switch to Space view
  mockRenderer.zoom = 1.45;
  assert.equal(hud.isSpaceView(), true);

  // G toggles drawer
  assert.equal(hud.onKey({ key: 'g' }), true);
  assert.equal(hud.state.open, true);

  // ] and [ cycle bodies
  const initialBodyId = hud.state.selectedBodyId;
  assert.equal(hud.onKey({ key: ']' }), true);
  assert.notEqual(hud.state.selectedBodyId, initialBodyId);
  assert.equal(hud.onKey({ key: '[' }), true);
  assert.equal(hud.state.selectedBodyId, initialBodyId);

  // B enters relay placement mode -> handleCanvasClick deploys a Lagrange Relay at exact world coords
  const relaysBefore = eng.space.relays.nodes.filter((n) => n.kind === 'relay' && n.alive).length;
  assert.equal(hud.onKey({ key: 'b' }), true);
  assert.equal(hud.state.placementMode, 'relay');
  assert.equal(hud.handleCanvasClick(760, 290), true);
  assert.equal(hud.state.placementMode, null);
  const relaysAfter = eng.space.relays.nodes.filter((n) => n.kind === 'relay' && n.alive).length;
  assert.equal(relaysAfter, relaysBefore + 1);

  // J enters jammer placement mode -> when M4 spaceFluxGate is closed, R77 jammers are frozen (C1 A82-03);
  // once spaceFluxGate is enabled, handleCanvasClick deploys a player-owned Lagrange Jammer (faction 0).
  const jammersBefore = eng.space.jammers.nodes.filter((j) => j.alive).length;
  if (eng.m4 && eng.m4.enabled) {
    const frozenRes = eng.deployLagrangeJammer({ x: 0.3, y: 0.2, faction: 0, targetBodyId: initialBodyId });
    assert.equal(frozenRes.ok, false);
    assert.equal(frozenRes.reason, 'space_extras_frozen');
    eng.m4.spaceFluxGate = { dysonWiredToFlux: true, starLiftingWiredToFlux: true, waveC3Green: true };
  }
  assert.equal(hud.onKey({ key: 'j' }), true);
  assert.equal(hud.state.placementMode, 'jammer');
  assert.equal(hud.handleCanvasClick(520, 410), true);
  assert.equal(hud.state.placementMode, null);
  const aliveJammers = eng.space.jammers.nodes.filter((j) => j.alive);
  assert.equal(aliveJammers.length, jammersBefore + 1);
  assert.equal(aliveJammers[aliveJammers.length - 1].faction, 0);

  // Esc cancels placement mode first, then closes drawer, then returns false
  assert.equal(hud.onKey({ key: 'b' }), true);
  assert.equal(hud.onEscape(), true);
  assert.equal(hud.state.placementMode, null);
  assert.equal(hud.state.open, true);
  assert.equal(hud.onEscape(), true);
  assert.equal(hud.state.open, false);
  assert.equal(hud.onEscape(), false);
});

test('R38, R40-R43 and R74-R78, R83 Space backend contracts work end-to-end with UI defaults', () => {
  const eng = makeUnlockedSpaceEngine(9191);
  const sp = eng.space;
  const bodies = sp.bodies;
  assert.ok(bodies.length >= 2);

  // R40: Lagged telemetry & lag preview
  const tel = eng.getLaggedBodyTelemetry(0);
  assert.ok(tel && !tel.occluded);
  const prev = eng.previewSpaceCommandLag(0);
  assert.equal(prev.reachable, true);

  // R38: O2S tool dispatch deducts orbital energy
  const eBefore = sp.o2s.orbitalEnergy;
  const o2sRes = eng.issueO2STool({ tool: 'shade_array', targetBodyId: 0 });
  assert.equal(o2sRes.ok, true);
  assert.ok(sp.o2s.orbitalEnergy < eBefore);

  // R41: Mass driver, patrol route, manual command, space override
  const mdRes = eng.installMassDriver(0, 0);
  assert.equal(mdRes.ok, true);
  const patRes = eng.createPatrolRoute({
    waypoints: [{ kind: 'body', id: 0 }, { kind: 'body', id: bodies[1].id }],
    squadTemplate: 'escort',
    standingRule: 'engage',
    faction: 0
  });
  assert.equal(patRes.ok, true);
  const manRes = eng.issueManualMilitarySpaceCommand(patRes.route.id, 'set_rule', { standingRule: 'escort' });
  assert.equal(manRes.ok, true);
  const ovRes = eng.activateSpaceOverride('burn_off_window', false);
  assert.equal(ovRes.ok, true);

  // R76: Asteroid shepherding + kinetic impactor deflection + focal beam
  const mineable = bodies.find((b) => b.kind === 'asteroid' || b.kind === 'moon');
  assert.ok(mineable, 'Expected at least one asteroid or moon in generated system');
  const shRes = eng.shepherdAsteroid({ asteroidBodyId: mineable.id, targetBodyId: 0, mode: 'impactor', payloadMass: 200 });
  assert.equal(shRes.ok, true);
  const defRes = eng.deflectKineticImpactor(shRes.transferId, 40, { x: 0, y: 0 });
  assert.equal(defRes.ok, true);
  assert.ok(defRes.fragments.length >= 2);
  const fbRes = eng.fireLagrangeFocalBeam(0, bodies[1].id, 40, 1.0);
  assert.equal(fbRes.ok, true);

  // R77: Jammer freeze when spaceFluxGate closed, deploy & destroy when open + avatar transfer
  if (eng.m4 && eng.m4.enabled) {
    const frozenRes = eng.deployLagrangeJammer({ x: 0.4, y: 0.2, faction: 0, targetBodyId: bodies[1].id });
    assert.equal(frozenRes.ok, false);
    assert.equal(frozenRes.reason, 'space_extras_frozen');
    eng.m4.spaceFluxGate = { dysonWiredToFlux: true, starLiftingWiredToFlux: true, waveC3Green: true };
  }
  const jmRes = eng.deployLagrangeJammer({ x: 0.4, y: 0.2, faction: 0, targetBodyId: bodies[1].id });
  assert.equal(jmRes.ok, true);
  const destRes = eng.destroyLagrangeJammer(jmRes.jammerId);
  assert.equal(destRes.ok, true);
  const avRes = eng.avatarTransfer(bodies[1].id);
  assert.equal(avRes.ok, true);

  // R75: Star-lift flux & gas giant skimming
  const fluxRes = eng.setStarLiftFlux(0.45);
  assert.equal(fluxRes.ok, true);
  assert.ok(Math.abs(sp.starLift.siphonFlux - 0.45) < 1e-6);
  if (sp.starLift.gasGiants.length > 0) {
    const ggRes = eng.skimGasGiant(sp.starLift.gasGiants[0].bodyId, 500);
    assert.equal(ggRes.ok, true);
  }

  // R42 & R74: Dyson trial, megastructure, mass ledger
  const trRes = eng.startDysonLatticeTrial();
  assert.equal(trRes.ok, true);
  const mgRes = eng.activateMegastructure('shkadov_foundry');
  assert.equal(mgRes.ok, true);
  const ledger = eng.getMassLedgerSnapshot();
  assert.ok(ledger && ledger.totalSystemMassBudget > 0);

  // R78: Feral Reef + Rogue Visitor hitchhike unlocks Seed Launch (R43)
  sp.feralReef.active = true;
  const reefH = eng.harvestFeralReef();
  assert.equal(reefH.ok, true);
  const reefS = eng.shatterFeralReef(35);
  assert.equal(reefS.ok, true);
  eng.spawnRogueVisitor();
  const visH = eng.whipSlingToVisitor(50, true);
  assert.equal(visH.ok, true);
  assert.equal(visH.hitchhikeVictory, true);

  // R43: Interstellar Seed Launch
  const seedRes = eng.launchInterstellarSeed();
  assert.equal(seedRes.ok, true);
  assert.ok(typeof seedRes.summary.coverageDisplay === 'string');
  assert.ok(typeof seedRes.summary.optimumDisplay === 'string');

  // R83: Generational Transit Drift (NG+)
  const ngRes = eng.startNewGamePlus({
    relicSchema: { id: 'archived_core_schema', name: 'ARCHIVED CORE SCHEMA' },
    inheritedTraits: [
      { id: 'solar_efficiency', value: 1.0, min: 0.25, max: 2.5 },
      { id: 'swarm_metabolism', value: 1.0, min: 0.25, max: 2.5 }
    ]
  });
  assert.equal(ngRes.ok, true);
  assert.equal(sp.ngCycle, 1);
  assert.equal(sp.ngCarry.inheritedTraits.length, 2);
});
