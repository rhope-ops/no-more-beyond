#!/usr/bin/env python3
"""Smoke test: the game loads, a run starts, every weapon fires and deals damage.

  python3 tools/smoke.py [--shots DIR]

Drives the game with real keyboard and mouse input in headless Chromium:
BLK (hold LMB), SLC (Space), SWP (RMB aim / drag / LMB), NAM (Q), DRN (R), CLR (double
LMB + hold) and OVR (O). Fails if any page error occurs, the run never starts,
or any weapon deals no damage. Exit code 0 = pass.
"""
import functools
import http.server
import sys
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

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
    for (const n of SKILLS) if (n.live && n.kind !== 'cap' && n.kind !== 'ovr' && n.kind !== 'mastery' && !(n.id in GAME.permanentNodes.gains) && !['blkPiercingThought'].includes(n.id) && n.group !== 'UTILITY') out.push('live node without gain ' + n.id);
    const saved = meta.skills; meta.skills = {}; start(); drop = 0; p.loadoutChosen = true; p.nvn = 1e6;
    if (eligibleUpgrades().some(u => u.ovr)) out.push('OVR card eligible without the Overdrive root');
    if (liveActivateOVR()) out.push('OVR activated before its card was drafted');
    meta.skills = {utilityOverdrive: 1};
    if (!eligibleUpgrades().some(u => u.ovr)) out.push('OVR card not eligible with the Overdrive root');
    else { take('overdrive'); if (!p.ovrOwned) out.push('OVR card did not grant OVR'); if (eligibleUpgrades().some(u => u.ovr)) out.push('OVR card offered twice'); if (!liveActivateOVR()) out.push('OVR did not activate after its card'); }
    meta.skills = saved; }
  return out;
}"""


def main():
    shots = None
    if "--shots" in sys.argv:
        shots = Path(sys.argv[sys.argv.index("--shots") + 1]); shots.mkdir(parents=True, exist_ok=True)
    srv = serve()
    errors, failures = [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--mute-audio", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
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
        })""")
        if rules["namAutomation"]: failures.append("NAM Automation is offered (design: NAM is never automated)")
        if not rules["nvnCosts"]: failures.append("NVN costs differ from GAME.nevenite.costs")
        if not rules["interdictBossOnly"]: failures.append("Interdict is not boss-only")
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
    if failures:
        print("SMOKE FAIL:", "; ".join(failures))
        sys.exit(1)
    print("SMOKE PASS")


if __name__ == "__main__":
    main()
