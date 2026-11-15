#!/usr/bin/env python3
"""Smoke test: the game loads, a run starts, every weapon fires and deals damage.

  python3 tools/smoke.py [--shots DIR]

Drives the game with real keyboard and mouse input in headless Chromium:
BLK (hold LMB), SLC (Space), SWP (RMB aim / drag / LMB), NAM (Q), DRN (R), CLR (double
LMB + hold) and OVR (O). Fails if any page error occurs, the run never starts,
or any weapon deals no damage. Also checks the CLAUDE.md invariants that are cheap to read: NAM never
automated, Interdict boss-only, red artillery warnings (GAME.palette.danger), LVL 1 start with BMR + SLC
(or DSH) and no draft before an earned level-up; all-caps HUD text (numeric suffixes like 1.5k allowed). Exit code 0 = pass.
"""
import functools
import re
import http.server
import sys
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

from browser import launch

ROOT = Path(__file__).resolve().parent.parent
W, H = 640, 360
CX, CY = W // 2, H // 2


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass
    class TestServer(http.server.ThreadingHTTPServer):
        request_queue_size = 64  # Startup requests scripts, art and media in parallel.
    srv = TestServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


# Keep the player alive, NVN full, cooldowns short and a ring of tough probes nearby.
SETUP = """() => {
  sound = false; meta.settings.musicVolume = 0;  // music has its own check (tests/music); keeps decode off the weapon timing
  start(); drop = 0;
  // Start-state invariants, read before the setup below changes anything (CLAUDE.md constraints).
  window.__smokeStart = {level, state, owned: WEAPON_KEYS.filter(k => hasWeapon(k)),
    dsh: typeof p.dsh !== 'undefined' || !!p.unlocked?.DSH};
  if (typeof openingDraftPending !== 'undefined') openingDraftPending = false;
  need = Infinity;
  for (const k of RING_WEAPONS) acquireWeapon(k);
  p.loadoutChosen = true; p.ovrOwned = true;  // OVR is a drafted card (D14/D15); the gate itself is checked in DRAFT_CHECK
  for (let i = 0; i < 300; i++) {
    makeEnemy();
    const e = enemies.at(-1), a = i * 2.399, r = 70 + (i % 30) * 9;
    Object.assign(e, {x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, emerge: 0, hp: 1e9, maxHp: 1e9, speed: 0, baseSpeed: 0});
  }
  rebuildEnemyGrid();
  window.__smokeKeep = setInterval(() => {
    if (!p) return;
    p.inv = 1e9; p.hp = p.max; need = Infinity;
    if (typeof p.nvn === 'number') p.nvn = 1e6;
    p.nabCd = 0; p.pathCd = 0; p.dash = 0; laserEnergy = 100;
    if (typeof p.sliceCharges === 'number') p.sliceCharges = Math.max(1, p.sliceCharges);
    if (state === 'upgrade') { state = 'play'; document.getElementById('up')?.classList.add('hidden'); }
  }, 100);
}"""


# Three-path drafting: ranks, milestones, gates and offers, on a fresh run (design doc: Weapon rules, Upgrade paths).
DRAFT_CHECK = """() => {
  const out = [];
  const take = id => { const u = RING_CARDS.find(c => c.id === id); return takeOffer({...u, tier: RARITIES[0]}); };
  start(); drop = 0; need = Infinity; for (const k of RING_WEAPONS) acquireWeapon(k); p.loadoutChosen = true;
  if (!p.pathRanks) return ['p.pathRanks missing'];
  const ids = RING_CARDS.filter(u => u.weapon && u.family).map(u => u.id);
  for (const k of RING_WEAPONS) for (const f of ['force','generation','recurrence']) if (!ids.includes(k + '_' + f)) out.push('missing card ' + k + '_' + f);
  for (const k of ['SLC']) if (!eligibleUpgrades().some(u => u.id === k + '_generation')) out.push(k + ' Generation not offered');
  for (let i = 0; i < 3; i++) take('SLC_generation'); if (slcEchoes() !== 1) out.push('SLC echoes ' + slcEchoes());
  if (eligibleUpgrades().some(u => !u.unlock && (u.weapon === 'SWP' || u.weapons?.includes('SWP')))) out.push('incompatible SWP offer');
  { const jobs = castJobs.length; p.sliceCharges = 1; p.nvn = 1e6; dashAim = true; releaseSlice(); if (castJobs.length !== jobs + 1) out.push('SLC echo not scheduled'); }
  const pierce0 = p.pierce; for (let i = 0; i < 3; i++) take('BLK_force');
  if (pathRank('BLK','force') !== 3) out.push('BLK force rank ' + pathRank('BLK','force'));
  if (p.pierce !== pierce0 + 1) out.push('BLK force milestone pierce ' + pierce0 + '->' + p.pierce);
  const rate0 = p.rate; take('BLK_recurrence'); if (!(p.rate < rate0)) out.push('BLK recurrence did not shorten cycle');
  const count0 = p.count; take('BLK_generation'); if (!(p.count > count0)) out.push('BLK generation did not add rounds');
  for (let i = 0; i < 3; i++) take('CLR_recurrence'); if (Math.abs(clrChargeTime() - 1.17) > 1e-9) out.push('CLR charge ' + clrChargeTime());
  for (let i = 0; i < 3; i++) take('NAM_recurrence'); if (Math.abs(namPullDuration() - 2.33 - (p.designNamDuration||0)) > 1e-9) out.push('NAM pull ' + namPullDuration());
  for (let i = 0; i < 3; i++) take('DRN_recurrence'); if (drnOrbits() !== 3) out.push('DRN orbits ' + drnOrbits());
  for (let i = 0; i < 3; i++) take('SLC_force'); if (Math.abs(nvnCost('SLC') - GAME.nevenite.costs.SLC * .95) > 1e-9) out.push('SLC cost ' + nvnCost('SLC'));
  for (let i = 0; i < 3; i++) if (take('SWP_recurrence')) out.push('held SWP card accepted');
  laserEnergy = 0; for (let i = 0; i < 2000; i++) laserEnergy = Math.min(swpCapacity(), laserEnergy + 1); if (laserEnergy !== 100) out.push('SWP energy cap ' + laserEnergy);
  for (let i = 0; i < 3; i++) take('BLK_recurrence');
  if (blkExtraRoundEvery() !== 20) out.push('BLK extra round every ' + blkExtraRoundEvery());
  else { const fire = () => { const n0 = bullets.length; fireRingRifle(); return bullets.length - n0; };
    p.blkShots = 18; const normal = fire(), extra = fire();
    if (extra !== normal + 1) out.push('BLK 20th shot fired ' + extra + ' rounds vs ' + normal); }
  if (eligibleUpgrades().some(u => u.id === 'eventHorizon')) out.push('Event Horizon eligible before NAM Force 10');
  for (let i = 0; i < 10; i++) take('NAM_force');
  if (pathRank('NAM','force') !== 10) out.push('NAM force did not reach 10');
  if (!eligibleUpgrades().some(u => u.id === 'eventHorizon')) out.push('Event Horizon not eligible at NAM Force 10');
  if (eligibleUpgrades().some(u => u.id === 'NAM_force')) out.push('NAM force offered past rank 10');
  for (let i = 0; i < 3; i++) { p.loadoutChosen = true; buildOffers(); if (!currentOffers.length) out.push('no offers built'); }
  state = 'play'; document.getElementById('up')?.classList.add('hidden');
  // T25 tree + OVR gate (design.md §9 T24, D13-D15)
  { const caps = SKILLS.filter(n => n.code === 'CAP'); if (SKILLS.length !== GAME.progression.skillNodes) out.push('tree nodes ' + SKILLS.length);
    for (const c of caps) if (c.group !== 'UTILITY' && c.requiresAll.length !== 3) out.push('capstone gate ' + c.id);
    for (const n of SKILLS) if (n.live && n.kind !== 'cap' && n.kind !== 'ovr' && n.kind !== 'mastery' && !(n.id in GAME.permanentNodes.gains) && !(n.id in GAME.permanentNodes.roots) && !['blkPiercingThought'].includes(n.id) && n.group !== 'UTILITY') out.push('live node without gain ' + n.id);
    const saved = meta.skills; meta.skills = {}; start(); drop = 0; p.loadoutChosen = true; p.nvn = 1e6;
    if (eligibleUpgrades().some(u => u.ovr)) out.push('OVR card eligible without the Overdrive root');
    if (liveActivateOVR()) out.push('OVR activated before its card was drafted');
    meta.skills = {utilityOverdrive: 1};
    if (!eligibleUpgrades().some(u => u.ovr)) out.push('OVR card not eligible with the Overdrive root');
    else { take('overdrive'); if (!p.ovrOwned) out.push('OVR card did not grant OVR'); if (eligibleUpgrades().some(u => u.ovr)) out.push('OVR card offered twice'); if (!liveActivateOVR()) out.push('OVR did not activate after its card'); }
    meta.skills = saved; }
  // T25b node effects (design.md Appendix A "T24 roster"): every node bought, each effect checked once.
  { const saved = meta.skills, G = GAME.permanentNodes.gains, E = GAME.permanentNodes.effects, S = GAME.abilities.sweep, near = (a, b) => Math.abs(a - b) < 1e-6;
    try {
    meta.skills = Object.fromEntries(SKILLS.map(n => [n.id, n.max])); start(); drop = 0; p.loadoutChosen = true; for (const k of RING_WEAPONS) acquireWeapon(k);
    const foe = (x, y, extra) => { const e = makeEnemy(); configureProbe(e, 0, false); Object.assign(e, {x, y, emerge: 0, hp: 1e6, maxHp: 1e6, auraMask: 0, ringAuraMask: 0, ringImmune: '', captured: false, shieldHP: 0}, extra || {}); markGridDirty(e); rebuildEnemyGrid(); return e; };
    if (!near(nvnCost('SLC'), GAME.nevenite.costs.SLC * (1 - G.slcLeanVector))) out.push('T25b Lean Vector cost ' + nvnCost('SLC'));
    if (!near(nvnCost('NAM'), GAME.nevenite.costs.NAM * (1 - G.namCleanBurn))) out.push('T25b Clean Burn cost ' + nvnCost('NAM'));
    if (p.nvn > GAME.nevenite.capacity) out.push('T25b Starting Reserve over capacity ' + p.nvn);
    p.nvn = 0; nvnUpdate(1); if (!near(p.nvn, G.utilityPassiveRecovery * 5)) out.push('T25b Passive Recovery ' + p.nvn);
    if (!near(swpRange(), S.range * (1 + G.swpLongMeridian)) || !near(swpFootMax(), S.footMax * (1 + G.swpFarIncision + G.swpWideBracket)) || !near(swpBlast(), GAME.permanentNodes.roots.swpActivation.blast * (1 + G.swpBlastShaping)) || swpMissileCount() !== S.missiles + G.swpSecondRack || !near(swpReturnTime(), S.returnTime * (1 - G.swpFastReturn))) out.push('T25b SWP geometry');
    Object.assign(swpAim, {x: p.x + 60, y: p.y, radius: S.footMin}); laser = true; laserEnergy = swpCapacity(); p.nvn = 1e6; const fired = convergenceSweepVolley(true);
    if (fired !== swpMissileCount()) out.push('T25b Second Rack salvo ' + fired);
    else { const m = swpMissiles[swpMissiles.length - 1], e = foe(m.x, m.y), n0 = swpMissiles.length; swpExplosion(m);
      if (swpMissiles.length !== n0 + E.swpClusterWarheads.count || !swpMissiles[n0].bomblet) out.push('T25b Cluster Warheads bomblets ' + (swpMissiles.length - n0));
      if (swpScorch.length !== 1) out.push('T25b Scorch Trace zones ' + swpScorch.length);
      const hp = e.hp; updateSwpScorch(E.swpScorchTrace.tick); if (!(e.hp < hp)) out.push('T25b Scorch Trace did not burn'); e.hp = 0; }
    { const n = {damage: 0, siphoned: 10, perUnit: 1}; if (!near(namExplosionDamage(n), 10 * GAME.response.nam.damagePerNVN * (1 + G.namDenseCore))) out.push('T25b Dense Core ' + namExplosionDamage(n)); }
    { const n0 = namCores.length; namEventHorizon({b: {x: p.x, y: p.y}, radius: 100, baseRadius: 100, auto: false, cycle: 0}); const h = namCores[namCores.length - 1];
      if (namCores.length !== n0 + 1 || h.stage !== 'horizon') out.push('T25b Event Horizon core missing');
      else { rebuildRingCores(); liveVortices = 1; const e = foe(p.x + 80, p.y), d0 = Math.hypot(e.x - p.x, e.y - p.y); applyNabPull(e, .1); if (!(Math.hypot(e.x - p.x, e.y - p.y) < d0)) out.push('T25b Event Horizon did not pull'); e.hp = 0; namCores.splice(namCores.indexOf(h), 1); ringCoreCount = -1; } }
    { const root = meta.skills.drnActivation; delete meta.skills.drnActivation; droneLife = 0; p.drnCd = 0; deployDrone(); if (root) meta.skills.drnActivation = root; /* T31: only the conventional perimeter is timed; the enhanced one is toggled */ if (!near(droneLife, GAME.abilities.drone.duration * (1 + G.drnPersistentArray))) out.push('T25b Persistent Array ' + droneLife); }
    { droneAge = 1; const inside = foe(p.x + 10, p.y), outside = foe(p.x + wallRadius() + 200, p.y);
      if (!near(designDamageTaken(inside, 'BLK', null), 1 + E.drnKillBox.damage) || !near(designDamageTaken(outside, 'BLK', null), 1)) out.push('T25b Kill Box');
      droneLife = 0; outside.shieldHP = 10; if (!near(designDamageTaken(outside, 'CLR', null), 1 + G.clrProjectionMastery)) out.push('T25b Projection Mastery');
      outside.shieldHP = 0; outside.overpressureUntil = time + 1; if (!near(designDamageTaken(outside, 'BMR', null), 1 + E.clrOverpressure.damage)) out.push('T25b Overpressure'); inside.hp = outside.hp = 0; }
    { p.sliceCharges = 1; p.designImmuneUntil = -1; slcSeams.length = 0; const x0 = p.x, y0 = p.y; dashAim = true; sliceCast();
      if (!((p.designImmuneUntil || -1) >= time + G.slcPhaseArrival - 1e-9)) out.push('T25b Phase Arrival');
      if (slcSeams.length !== 1) out.push('T25b Vector Seam missing'); else { const q = slcSeams[0], e = foe((q.ax + q.bx) / 2, (q.ay + q.by) / 2), hp = e.hp; updateSlcSeams(.01); const once = e.hp; updateSlcSeams(.01);
        if (!(once < hp) || e.hp !== once) out.push('T25b Vector Seam hit ' + (hp - once) + ' then ' + (once - e.hp)); e.hp = 0; } }
    { const b = {generation: 0, ricocheted: false, reflected: false, breach: false, damage: 10, pierce: 1}, c = {generation: 1, ricocheted: true, reflected: false, breach: false, damage: 10, pierce: 0};
      if (!blkBreach(b) || b.pierce !== Infinity || !near(b.damage, 10 * E.blkMaterielBreach.damage) || blkBreach(c)) out.push('T25b Materiel Breach'); }
    { p.hp = 5; p.shellHP = 0; playerDamageModel(1e4); if (p.hp !== E.utilitySecondWind.vit || !p.secondWindUsed) out.push('T25b Second Wind did not save ' + p.hp);
      p.hp = 5; playerDamageModel(1e4); if (p.hp > 0) out.push('T25b Second Wind fired twice'); p.hp = p.max; }
    } catch (err) { out.push('T25b check threw: ' + err.message); }
    meta.skills = saved; start(); drop = 0; }
  const near0 = (a, b) => Math.abs(a - b) < 1e-6;
  // D24 NVN roots (the Administrator, Nov 4): base forms free, enhanced forms replace them once the root is bought and always pay.
  { const saved = meta.skills, R = GAME.permanentNodes.roots, C = GAME.nevenite.costs, S = GAME.abilities.sweep;
    const foe = (x, y, extra) => { const e = makeEnemy(); configureProbe(e, 0, false); Object.assign(e, {x, y, emerge: 0, hp: 1e6, maxHp: 1e6, auraMask: 0, ringAuraMask: 0, ringImmune: '', captured: false, shieldHP: 0}, extra || {}); markGridDirty(e); rebuildEnemyGrid(); return e; };
    try {
    meta.skills = {}; start(); drop = 0; p.loadoutChosen = true; for (const k of RING_WEAPONS) acquireWeapon(k);
    if (rank('slcActivation') !== 1 || 'slcActivation' in meta.skills) out.push('D24 SLC root not granted (or stored)');
    for (const k of ['SWP', 'NAM', 'CLR']) if (nvnCost(k) !== 0) out.push('D24 base ' + k + ' not free');
    p.nvn = 0; p.nabCd = 0; if (!castConvergenceNAM(true) || !namCores[namCores.length - 1].base) out.push('D24 base NAM did not fire free without pull/siphon');
    if (!near0(swpBlast(), S.blast)) out.push('D24 base SWP blast ' + swpBlast());
    const armored = foe(p.x + 30, p.y); armored.type = 1; const plain = responseArmorDamage(armored, 100, 'BLK');
    meta.skills = {blkActivation: 1, swpActivation: 1, namActivation: 1, clrActivation: 1};
    if (nvnCost('SWP') !== C.SWP || nvnCost('NAM') !== C.NAM || nvnCost('CLR') !== C.CLR) out.push('D24 enhanced costs ' + JSON.stringify(nvnCosts()));
    if (!near0(swpBlast(), R.swpActivation.blast)) out.push('D24 enhanced SWP blast ' + swpBlast());
    const pen = responseArmorDamage(armored, 100, 'BLK'), armor = GAME.response.armor[1]; armored.hp = 0;
    if (!near0(plain, 100 * (1 - armor)) || !near0(pen, 100 * (1 - armor * (1 - R.blkActivation.armorPen)))) out.push('D24 BMR armor pen ' + plain + ' / ' + pen);
    Object.assign(swpAim, {x: p.x + 60, y: p.y, radius: S.footMin}); laser = true; laserEnergy = swpCapacity(); p.nvn = 0;
    if (convergenceSweepVolley(true) !== 0) out.push('D24 enhanced SWP fired without NVN');
    laser = true; laserEnergy = swpCapacity(); p.nvn = 100; const before = swpMissiles.length;
    if (!convergenceSweepVolley(true) || !near0(p.nvn, 100 - C.SWP) || !near0(swpMissiles[before].damage, sweepDamage()) || !near0(sweepDamage(), S.damage * combatScale() * (p.swpAutoPower || 1) * R.swpActivation.damage)) out.push('D24 enhanced SWP pay/damage ' + p.nvn);
    const row = [0, 1, 2, 3, 4].map(i => { const e = foe(p.x + 40 + i * 30, p.y); responseInitEnemy(e); e.response.externalMax = e.response.externalNVN = 10; return e; });
    clrDestroyNVN(p.x, p.y, 0, 400, .5); const left = row.map(e => +e.response.externalNVN.toFixed(3));
    if (JSON.stringify(left) !== JSON.stringify([0, 2.5, 5, 7.5, 10])) out.push('D24 CLR external NVN ' + JSON.stringify(left));
    for (const e of row) e.hp = 0;
    } catch (err) { out.push('D24 check threw: ' + err.message); }
    meta.skills = saved; start(); drop = 0; }
  // T54 SWP counter-missiles (design §6 SWP, D36; the Administrator Nov 8): one connected patch, at least 3 sites land, no damage on a cancelled site.
  { try { start(); drop = 0; p.loadoutChosen = true; acquireWeapon('SWP'); resetSwpCounters(); artilleryShells.length = 0; artilleryClock = 99;
    const C = GAME.abilities.sweep.counters, S = GAME.enemyCombat.artillery.hex, step = S * Math.sqrt(3), field = id => { const v = {id}; for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) if (hexDist(q, r) <= 2) artilleryCell(v, p.x + S * 1.5 * q, p.y + S * Math.sqrt(3) * (r + q / 2), 1); return v; };
    const v = field(9001), n = artilleryShells.length, got = swpInterceptField(v), cut = artilleryShells.filter(c => c.cut >= 0);
    const touches = c => cut.filter(o => o !== c && Math.abs(Math.hypot(o.x - c.x, o.y - c.y) - step) < 1).length;
    if (got !== C.pool || cut.length !== C.pool) out.push('T54 cancelled ' + cut.length + ' of pool ' + C.pool);
    if (cut.filter(c => touches(c) >= 2).length < 3) out.push('T54 patch not touching: ' + cut.map(touches));
    if (n - cut.length < C.minLand) out.push('T54 fewer than minLand sites left');
    const safe = cut[0]; p.x = safe.x; p.y = safe.y; p.inv = 0; const hp0 = p.hp = p.max; updateArtillery(1.2);
    if (p.hp !== hp0) out.push('T54 player hit on a cancelled site ' + (hp0 - p.hp));
    artilleryShells.length = 0; if (swpCounter.left !== 0) out.push('T54 pool not spent ' + swpCounter.left); updateArtillery(C.recovery);
    if (swpCounter.left !== swpCounterPool()) out.push('T54 pool did not recover ' + swpCounter.left);
    artilleryShells.length = 0; liveOVR.active = true; const v2 = field(9002); if (swpInterceptField(v2)) out.push('T54 intercepted during OVR'); liveOVR.active = false;
    artilleryShells.length = 0; p.unlocked.SWP = false; const v3 = field(9003); if (swpInterceptField(v3)) out.push('T54 intercepted without SWP');
    } catch (err) { out.push('T54 check threw: ' + err.message); }
    artilleryShells.length = 0; liveOVR.active = false; start(); drop = 0; }
  return out;
}"""


# Every string the HUD model draws on the canvas (dock, ring, notices, critical, tier, phase, DPS, clock).
HUD_TEXT = """() => { const m = NMBHUD.model(), out = [];
  const add = v => { if (typeof v === 'string' && v) out.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(add); };
  add(m.dock); add(m.ring); add(m.notices); add(m.critical); add(m.tier); add(m.phase); add(m.dps); add(m.clock);
  return out; }"""


def danger_hue(hex_colour):
    """Hue in degrees if the colour is a saturated red (hue within 20 deg of 0, saturation >= .6), else None."""
    r, g, b = (int(hex_colour[i:i + 2], 16) / 255 for i in (1, 3, 5))
    hi, lo = max(r, g, b), min(r, g, b)
    if hi == 0 or (hi - lo) / hi < .6:
        return None
    h = (60 * ((g - b) / (hi - lo)) % 360) if hi == r else 120 if hi == g else 240
    return h if h <= 20 or h >= 340 else None


def main():
    shots = None
    if "--shots" in sys.argv:
        shots = Path(sys.argv[sys.argv.index("--shots") + 1]); shots.mkdir(parents=True, exist_ok=True)
    srv = serve()
    errors, failures = [], []
    with sync_playwright() as pw:
        browser = launch(pw.chromium)
        page = browser.new_page(viewport={"width": W, "height": H})
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append("console.error: " + m.text) if m.type == "error" else None)
        page.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html", timeout=120_000)
        page.wait_for_function("typeof start==='function' && typeof RING_WEAPONS!=='undefined' && document.readyState==='complete'", timeout=120_000)
        time.sleep(1)
        page.evaluate(SETUP)
        time.sleep(1)
        if page.evaluate("state") != "play":
            failures.append("run did not start (state=%s)" % page.evaluate("state"))
        mouse, kb = page.mouse, page.keyboard

        def totals():
            return page.evaluate("Object.fromEntries(ledgerNames.map((n,i)=>[n,weaponTotals[i]]))")

        def snap(name):
            if shots:
                page.screenshot(path=str(shots / f"{name}.png"))

        rules = page.evaluate("""() => ({
          namAutomation: RING_CARDS.some(u => u.automation && u.weapon === 'NAM') || convergenceAutos.includes('NAM'),
          nvnCosts: JSON.stringify(NVN.costs) === JSON.stringify(GAME.nevenite.costs),
          interdictBossOnly: JSON.stringify(GAME.commandAuras.bossOnly) === '["Interdict"]',
          danger: GAME.palette.danger,
          start: window.__smokeStart,
        })""")
        if rules["namAutomation"]: failures.append("NAM Automation is offered (design: NAM is never automated)")
        if not rules["nvnCosts"]: failures.append("NVN costs differ from GAME.nevenite.costs")
        if not rules["interdictBossOnly"]: failures.append("Interdict is not boss-only")
        hue = danger_hue(rules["danger"])
        if hue is None: failures.append(f"artillery warning colour GAME.palette.danger {rules['danger']} is not a saturated red")
        st = rules["start"]
        if st["level"] != 1: failures.append(f"run starts at LVL {st['level']}, not 1")
        if st["state"] != "play": failures.append(f"run starts in state {st['state']!r} (first draft must wait for an earned level-up)")
        # BMR is built in (WEAPON_KEYS lists only draftable weapons), so the kit is SLC alone, or DSH alone on a first-ever run.
        if set(st["owned"]) - {"SLC"} or not (st["owned"] == ["SLC"] or st["dsh"]):
            failures.append(f"starting weapons {st['owned']} are not BMR + SLC (or DSH on the first-ever run)")
        before = totals()
        # BLK: hold LMB
        mouse.move(CX + 60, CY); mouse.down(); time.sleep(2.5); mouse.up(); snap("blk")
        # SLC: hold Space, aim, release
        mouse.move(CX + 80, CY + 20); kb.down("Space"); time.sleep(0.8); kb.up("Space"); time.sleep(1.2); snap("slc")
        # SWP: RMB click, drag, LMB confirm. Impact points are random inside the footprint, so one
        # salvo can miss every probe (~50% here); retry with readiness refilled until one deals damage.
        for attempt in range(8):
            page.evaluate("() => { laserEnergy = swpCapacity(); }")
            mouse.move(CX - 40, CY); mouse.down(button="right"); time.sleep(0.3); mouse.up(button="right"); mouse.move(CX + 100, CY + 10, steps=5)
            time.sleep(0.5); mouse.click(CX + 100, CY + 10)
            try:
                page.wait_for_function("weaponTotals[weaponIndex('sweep')] > 0 || (swpMissiles.length && swpMissiles.every(m => m.spent))", timeout=20000)
            except Exception:
                pass
            if page.evaluate("weaponTotals[weaponIndex('sweep')] > 0"): break
        snap("swp")
        # NAM: hold Q, release
        # NAM damages only on detonation (after its pull). Slow headless hosts run the sim at ~25% of
        # wall speed, so wait for the detonation (bounded) instead of a fixed sleep.
        mouse.move(CX + 50, CY - 20); kb.down("q"); time.sleep(0.6); kb.up("q")
        nam0 = before.get("NAM", 0); t_nam = time.time()
        while time.time() - t_nam < 20 and totals().get("NAM", 0) <= nam0: time.sleep(0.5)
        time.sleep(0.5); snap("nam")
        # DRN: press R
        kb.down("r"); time.sleep(0.2); kb.up("r"); time.sleep(4.0); snap("drn")
        # CLR: double-click LMB, hold the second click, release
        mouse.move(CX + 70, CY); mouse.click(CX + 70, CY); mouse.down(); time.sleep(2.5); mouse.up(); time.sleep(1.5); snap("clr")
        # OVR: press O
        kb.down("o"); time.sleep(0.2); kb.up("o"); time.sleep(2.0); snap("ovr")
        after = totals()
        hud_text = page.evaluate(HUD_TEXT)
        stats = page.evaluate("({version: GAME.version, enemies: enemies.length, time: +time.toFixed(2), simMs: +perf.simMs.toFixed(2), drawMs: +perf.drawMs.toFixed(2), dpsText: NMBHUD.model().dps, dock: NMBHUD.model().dock.join(' | '), ring: NMBHUD.model().ring})")
        draft = page.evaluate(DRAFT_CHECK)
        browser.close()
    srv.shutdown()

    dealt = {k: after[k] - before.get(k, 0) for k in after}
    for weapon in ["BLK", "SLC", "SWP", "NAM", "DRN", "CLR"]:
        if dealt.get(weapon, 0) <= 0:
            failures.append(f"{weapon} dealt no damage")
    if stats["dpsText"] in ("", "0"):
        failures.append("DPS readout never updated")
    if "RDY" not in stats["dock"] and "LOCK" not in stats["dock"]:
        failures.append("ability dock shows no state")
    print("damage dealt:", {k: round(v) for k, v in dealt.items() if k != "DISCHARGE"})
    print("state:", stats)
    for e in errors[:10]:
        print("ERROR:", e[:300])
    if errors:
        failures.append(f"{len(errors)} page error(s)")
    failures += ["draft: " + d for d in draft]
    print("drafting:", "ok" if not draft else draft)
    # All caps, except numeric unit suffixes such as the DPS "1.52k" (the Administrator, Nov 7; design.md §13 typography).
    lower = sorted({s for s in hud_text if re.sub(r"\d[\d.,]*[kmb]\b", "", s) != re.sub(r"\d[\d.,]*[kmb]\b", "", s).upper()})
    print("all-caps HUD:", "ok" if not lower else "lowercase in " + ", ".join(repr(s) for s in lower[:8]))
    if lower:
        failures.append("HUD text not all caps: " + ", ".join(repr(s) for s in lower[:8]))
    if failures:
        print("SMOKE FAIL:", "; ".join(failures))
        sys.exit(1)
    print("SMOKE PASS")


if __name__ == "__main__":
    main()
