#!/usr/bin/env python3
"""Playwright 1280x720 Live-UI Reachability & Visual Gate 2 E2E for Phase 4b.

Verifies M3 Reachability (R38, R40-R43) and D1 Unified Space Input UI (R74-R78, R83)
directly through live DOM controls in v2.html -> src/main.js -> src/space_hud.js.
"""
from __future__ import annotations

import argparse
import functools
import http.server
import json
import os
import sys
import threading
from pathlib import Path
from typing import Any

from playwright.sync_api import sync_playwright

BROWSER_ARGS = [
    "--mute-audio",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        return


def start_server(repo_root: Path) -> tuple[http.server.ThreadingHTTPServer, int]:
    handler = functools.partial(QuietHandler, directory=str(repo_root))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = srv.server_address[1]
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv, port


def run_suite(screenshots_dir: Path | None = None) -> dict[str, Any]:
    repo_root = Path(__file__).resolve().parent.parent
    srv, port = start_server(repo_root)
    url = f"http://127.0.0.1:{port}/v2.html"
    results: dict[str, Any] = {"ok": False, "checks": {}, "errors": [], "screenshots": []}

    if screenshots_dir is not None:
        screenshots_dir.mkdir(parents=True, exist_ok=True)

    def snap(page: Any, name: str) -> None:
        if screenshots_dir is None:
            return
        out = screenshots_dir / name
        page.evaluate("() => window.__p4bPauseRaf && window.__p4bPauseRaf(true)")
        try:
            page.screenshot(path=str(out), animations="disabled", timeout=30000)
        finally:
            page.evaluate("() => window.__p4bPauseRaf && window.__p4bPauseRaf(false)")
        size = out.stat().st_size
        assert size > 1000, f"Screenshot {name} is unexpectedly small ({size} bytes)"
        assert size < 500_000, f"Screenshot {name} exceeds 500 KB cap ({size} bytes)"
        results["screenshots"].append({"file": str(out), "bytes": size})

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, args=BROWSER_ARGS)
            ctx = browser.new_context(viewport={"width": 1280, "height": 720})
            page = ctx.new_page()
            page.set_default_timeout(20000)
            page.add_init_script("""
                (() => {
                    const _origRaf = window.requestAnimationFrame.bind(window);
                    let _paused = false;
                    let _queued = [];
                    window.requestAnimationFrame = function(cb) {
                        if (_paused) { _queued.push(cb); return _queued.length; }
                        return _origRaf(cb);
                    };
                    window.__p4bPauseRaf = function(v) {
                        _paused = Boolean(v);
                        if (!_paused && _queued.length > 0) {
                            const batch = _queued.splice(0);
                            for (const fn of batch) _origRaf(fn);
                        }
                    };
                })();
            """)

            page.on("pageerror", lambda err: results["errors"].append(f"pageerror: {err}"))
            page.on(
                "console",
                lambda msg: results["errors"].append(f"console.{msg.type}: {msg.text}")
                if msg.type == "error"
                else None,
            )

            page.goto(url, wait_until="domcontentloaded")
            page.wait_for_function("() => Boolean(window.__nmb && window.__nmb.spaceHud)")

            # 1. Planet view: Space dock & drawer must stay hidden (0% R80 impact)
            planet_hidden = page.evaluate("""() => {
                const dock = document.getElementById('spaceCommandDock');
                const drawer = document.getElementById('spaceCommandDrawer');
                return Boolean(dock && dock.hidden && drawer && drawer.hidden);
            }""")
            assert planet_hidden, "Space HUD must be hidden on Planet view"
            results["checks"]["planet_view_hidden"] = True

            # 2. Skip intro cleanly and let initial camera settle before zooming to Space
            page.evaluate("""() => {
                const nmb = window.__nmb;
                const eng = nmb.getEngine();
                if (eng.phase === 'intro' || eng.phase === 'orientation') {
                    eng.phaseTime = 99;
                    eng.skipIntro();
                }
                if (eng.phase === 'contemplation') eng.chooseDirective('collection');
                for (const id of ['modalIntro', 'modalIntrospection', 'modalDirective', 'modalWorld', 'modalGuide', 'modalMenu', 'modalEnd']) {
                    const m = document.getElementById(id);
                    if (m) m.hidden = true;
                }
                const tut = document.getElementById('tutorialCard');
                if (tut) tut.hidden = true;
            }""")
            page.wait_for_timeout(200)

            setup_info = page.evaluate("""() => {
                const nmb = window.__nmb;
                const eng = nmb.getEngine();
                eng.resources.uncommon = 500;
                eng.resources.rare = 500;
                eng.resources.exotic = 500;
                eng.resources.nevenite = 50;
                if (!eng.space.unlocked) {
                    eng.unlockSpaceSystem({ crustMass: eng.remainingPlanetMass });
                }
                eng.step(0.6);
                nmb.renderer.zoom = 1.45;
                nmb.renderer.targetZoom = 1.45;
                nmb.spaceHud.syncNow(true);
                return {
                    bodies: eng.space.bodies.map(b => ({ id: b.id, name: b.name, kind: b.kind })),
                    gasGiants: (eng.space.starLift?.gasGiants || []).map(g => g.bodyId),
                };
            }""")
            page.wait_for_timeout(350)

            # 3. Verify collapsed dock geometry (>= 88% unobstructed canvas), 0 overflow, <= 24 GPU draws
            layout = page.evaluate("""() => {
                const dock = document.getElementById('spaceCommandDock');
                const drawer = document.getElementById('spaceCommandDrawer');
                const r = dock.getBoundingClientRect();
                const dockArea = r.width * r.height;
                const vpArea = window.innerWidth * window.innerHeight;
                const overflow = document.documentElement.scrollWidth - window.innerWidth;
                const draws = window.__nmb.renderer.spaceRenderer?.lastDrawCalls ?? 0;
                return {
                    dockHidden: dock.hidden,
                    drawerHidden: drawer.hidden,
                    dockAreaPct: (dockArea / vpArea) * 100,
                    overflow,
                    draws,
                    zoom: window.__nmb.renderer.zoom,
                    targetZoom: window.__nmb.renderer.targetZoom,
                    unlocked: Boolean(window.__nmb.getEngine().space?.unlocked),
                    phase: window.__nmb.getEngine().phase,
                };
            }""")
            assert not layout["dockHidden"], f"Space dock must be visible in Space view: {layout}"
            assert layout["drawerHidden"], "Space drawer must start collapsed"
            assert layout["dockAreaPct"] < 5.0, f"Collapsed dock too large: {layout['dockAreaPct']:.2f}%"
            assert layout["overflow"] <= 0, f"Horizontal overflow detected: {layout['overflow']}px"
            assert layout["draws"] <= 24, f"Space draw calls exceeded 24: {layout['draws']}"
            results["checks"]["collapsed_layout"] = layout

            # Theater Mode (H) hides Space HUD
            page.keyboard.press("h")
            page.wait_for_timeout(120)
            theater_hidden = page.evaluate("""() => {
                const d = document.getElementById('spaceCommandDock');
                return getComputedStyle(d).display === 'none';
            }""")
            assert theater_hidden, "Theater Mode (H) must hide Space Command Dock"
            page.keyboard.press("h")
            page.wait_for_timeout(150)
            results["checks"]["theater_mode_hides_space_hud"] = True

            # Screenshot 1: Collapsed Space HUD
            snap(page, "space_collapsed_1280.png")

            # 4. ORBITAL tab: O2S Shade Array, 2-click Kinetic Rod, Avatar Transfer, Gas Giant Skim, Asteroid Shepherd
            page.click("#tabSpace_orbital")
            page.wait_for_selector("#btnO2s_shade_array")
            e_before = page.evaluate("() => window.__nmb.getEngine().space.o2s.orbitalEnergy")
            page.click("#btnO2s_shade_array")
            page.wait_for_timeout(120)
            e_after_shade = page.evaluate("() => window.__nmb.getEngine().space.o2s.orbitalEnergy")
            assert e_after_shade < e_before, f"Shade Array did not deduct energy ({e_before} -> {e_after_shade})"

            # 2-click armed Kinetic Rod (E31)
            page.click("#btnO2s_kinetic_rod")
            page.wait_for_timeout(100)
            page.click("#btnO2s_kinetic_rod")
            page.wait_for_timeout(120)
            e_after_rod = page.evaluate("() => window.__nmb.getEngine().space.o2s.orbitalEnergy")
            assert e_after_rod < e_after_shade, "Kinetic Rod did not fire on second confirmation click"
            results["checks"]["o2s_tools"] = True

            # Capture Screenshot 2: ORBITAL tab
            snap(page, "space_orbital_tab_1280.png")

            # Transfer Avatar to body #1
            bodies = setup_info["bodies"]
            if len(bodies) > 1:
                page.evaluate(f"() => window.__nmb.spaceHud.selectBody({bodies[1]['id']})")
                page.wait_for_timeout(120)
                page.click("#btnSpaceAvatarTransfer")
                page.wait_for_timeout(100)
                av_phase = page.evaluate("() => window.__nmb.getEngine().space.avatar.phase")
                assert av_phase == 1, "Avatar transfer did not start"
                results["checks"]["avatar_transfer"] = True

            # Gas Giant skimming (R75)
            gg_ids = setup_info["gasGiants"]
            if gg_ids:
                page.evaluate(f"() => window.__nmb.spaceHud.selectBody({gg_ids[0]})")
                page.wait_for_selector("#btnSpaceSkimGasGiant")
                exo_before = page.evaluate("() => window.__nmb.getEngine().resources.exotic")
                page.click("#btnSpaceSkimGasGiant")
                page.wait_for_timeout(100)
                exo_after = page.evaluate("() => window.__nmb.getEngine().resources.exotic")
                assert exo_after > exo_before, "Gas giant skim did not add Exotic"
                results["checks"]["gas_giant_skim"] = True

            # Asteroid shepherding in impactor mode (R76) + immediate HAZARDS tab deflection
            mineable = next((b for b in bodies if b["kind"] in ("asteroid", "moon")), None)
            assert mineable is not None, f"No asteroid or moon found in system bodies: {bodies}"
            page.evaluate(f"() => window.__nmb.spaceHud.selectBody({mineable['id']})")
            page.wait_for_selector("#selSpaceShepherdMode")
            page.select_option("#selSpaceShepherdMode", "impactor")
            page.wait_for_timeout(120)
            page.click("#btnSpaceShepherd")
            page.wait_for_timeout(120)
            imp_cnt = page.evaluate(
                "() => window.__nmb.getEngine().space.shepherding.activeTransfers.filter(t => t.active && t.mode === 'impactor').length"
            )
            assert imp_cnt >= 1, "Shepherd Asteroid (impactor) did not create active transfer"
            results["checks"]["asteroid_shepherd"] = True

            # Deflect the active kinetic impactor on HAZARDS tab before slow tab screenshots let its ETA elapse
            page.click("#tabSpace_hazards")
            page.wait_for_selector("#btnSpaceFocalBeam")
            imp_id = page.evaluate(
                "() => window.__nmb.getEngine().space.shepherding.activeTransfers.find(t => t.active && t.mode === 'impactor' && (t.splitDepth | 0) < 1)?.id ?? -1"
            )
            assert imp_id >= 0, "Expected active kinetic impactor in HAZARDS tab after shepherding"
            page.wait_for_selector(f"#btnDeflectImpactor_{imp_id}")
            page.click(f"#btnDeflectImpactor_{imp_id}")
            page.wait_for_timeout(120)
            deflect_ok = page.evaluate(
                f"""() => {{
                    const trs = window.__nmb.getEngine().space.shepherding.activeTransfers;
                    const orig = trs.find(t => t.id === {imp_id});
                    const frags = trs.filter(t => t.active && t.mode === 'fragment' && (t.splitDepth | 0) >= 1);
                    return (!orig || !orig.active) && frags.length >= 2;
                }}"""
            )
            assert deflect_ok, f"Deflecting impactor #{imp_id} did not deactivate impactor and spawn >=2 fragments"
            results["checks"]["impactor_deflect"] = True

            # 5. FLEET tab: Relay via map click (B + click), Jammer deploy & destroy, Patrol Route, Space Override
            page.click("#tabSpace_fleet")
            page.wait_for_selector("#btnSpaceDeployRelayMap")
            rel_before = page.evaluate(
                "() => window.__nmb.getEngine().space.relays.nodes.filter(n => n.kind === 'relay' && n.alive).length"
            )
            page.click("#btnSpaceDeployRelayMap")
            page.wait_for_timeout(80)
            page.mouse.click(520, 320)
            page.wait_for_timeout(120)
            rel_after = page.evaluate(
                "() => window.__nmb.getEngine().space.relays.nodes.filter(n => n.kind === 'relay' && n.alive).length"
            )
            assert rel_after == rel_before + 1, f"Canvas click relay deploy failed ({rel_before} -> {rel_after})"

            page.click("#btnSpaceDeployJammerNear")
            page.wait_for_timeout(120)
            jam_id = page.evaluate(
                "() => window.__nmb.getEngine().space.jammers.nodes.find(j => j.alive)?.id ?? -1"
            )
            assert jam_id >= 0, "Jammer deploy failed"

            page.click("#btnSpaceCreatePatrol")
            page.wait_for_timeout(120)
            rt_count = page.evaluate("() => window.__nmb.getEngine().space.patrols.routes.length")
            assert rt_count >= 1, "Create Patrol Route failed"

            page.click("#btnSpaceOverride_burn_off_window")
            page.wait_for_timeout(120)
            ov_active = page.evaluate(
                "() => (window.__nmb.getEngine().space.patrols.activeOverrides.burn_off_window || 0) > 0"
            )
            assert ov_active, "Space Override burn_off_window did not activate"

            # Screenshot 3: FLEET tab (with live jammer, patrol route, override active)
            snap(page, "space_fleet_tab_1280.png")

            # Destroy the jammer (R77/E75)
            page.click(f"#btnDestroyJammer_{jam_id}")
            page.wait_for_timeout(100)
            jam_alive = page.evaluate(
                f"() => Boolean(window.__nmb.getEngine().space.jammers.nodes.find(j => j.id === {jam_id} && j.alive))"
            )
            assert not jam_alive, "Destroy Jammer failed"
            results["checks"]["fleet_tab_all"] = True

            # 6. DYSON tab: Trial, Megastructure, Star-Lift Flux, Mass Ledger
            page.click("#tabSpace_dyson")
            page.wait_for_selector("#btnSpaceDysonTrial")
            page.click("#btnSpaceDysonTrial")
            page.wait_for_timeout(100)
            page.click("#btnMegaShkadov")
            page.wait_for_timeout(100)
            page.evaluate("""() => {
                const s = document.getElementById('rngSpaceStarLiftFlux');
                s.value = '40';
                s.dispatchEvent(new Event('input', { bubbles: true }));
            }""")
            page.wait_for_timeout(120)
            dyson_ok = page.evaluate("""() => {
                const sp = window.__nmb.getEngine().space;
                return Boolean(sp.dyson.activeTrial) && sp.megastructure.type === 'shkadov_foundry' && Math.abs(sp.starLift.siphonFlux - 0.4) < 0.02;
            }""")
            assert dyson_ok, "Dyson trial / megastructure / star-lift state did not update"
            results["checks"]["dyson_tab"] = True

            # Screenshot 4: DYSON tab
            snap(page, "space_dyson_tab_1280.png")

            # 7. HAZARDS tab: Focal Beam, Feral Reef, Rogue Visitor Hitchhike
            page.click("#tabSpace_hazards")
            page.wait_for_selector("#btnSpaceFocalBeam")
            page.click("#btnSpaceFocalBeam")
            page.wait_for_timeout(80)

            page.evaluate("""() => {
                const eng = window.__nmb.getEngine();
                eng.space.feralReef.active = true;
                eng.spawnRogueVisitor();
                window.__nmb.spaceHud.syncNow(true);
            }""")
            page.wait_for_timeout(120)
            page.click("#btnSpaceHarvestReef")
            page.wait_for_timeout(80)
            page.click("#btnSpaceShatterReef")
            page.wait_for_timeout(80)
            page.click("#btnSpaceWhipSlingHarvest")
            page.wait_for_timeout(80)
            page.click("#btnSpaceWhipSlingHitchhike")
            page.wait_for_timeout(120)
            haz_ok = page.evaluate("""() => {
                const sp = window.__nmb.getEngine().space;
                return sp.feralReef.schemasHarvested >= 1 && sp.rogueVisitor.hitchhikeVictory === true && sp.dyson.seedLaunchUnlocked === true;
            }""")
            assert haz_ok, "Hazards tab actions did not unlock Seed Launch via Rogue Visitor hitchhike"
            results["checks"]["hazards_tab"] = True

            # 8. R43 Seed Launch Modal -> Screenshot 5 -> R83 NG+ Jump
            page.click("#tabSpace_dyson")
            page.wait_for_selector("#btnSpaceSeedLaunch")
            page.click("#btnSpaceSeedLaunch")
            page.wait_for_timeout(200)
            modal_ok = page.evaluate("""() => {
                const m = document.getElementById('modalEnd');
                const title = document.getElementById('endTitle')?.textContent || '';
                const body = document.getElementById('endBody')?.textContent || '';
                const ngBtn = document.getElementById('btnEndNgPlus');
                return !m.hidden && title.includes('Interstellar Seed') && body.includes('Optimum') && ngBtn && !ngBtn.hidden;
            }""")
            assert modal_ok, "#modalEnd did not open in seed_launch mode with Coverage vs Optimum and NG+ button"
            results["checks"]["seed_launch_modal"] = True

            # Screenshot 5: Interstellar Seed Launch & NG+ score screen
            snap(page, "space_seed_launch_ngplus_1280.png")

            # Click NG+ button and verify System #2 (ngCycle === 1)
            page.click("#btnEndNgPlus")
            page.wait_for_timeout(200)
            ng_state = page.evaluate("""() => {
                const sp = window.__nmb.getEngine().space;
                return { ngCycle: sp.ngCycle, starName: sp.star?.name || '', starType: sp.starType || '' };
            }""")
            assert ng_state["ngCycle"] == 1, f"Expected ngCycle === 1 after NG+, got {ng_state}"
            results["checks"]["ng_plus_jump"] = ng_state

            browser.close()

        assert len(results["errors"]) == 0, f"Console/page errors occurred: {results['errors']}"
        results["ok"] = True
    finally:
        srv.shutdown()
        srv.server_close()

    return results


def main() -> int:
    parser = argparse.ArgumentParser(description="Phase 4b Space UI Visual & Reachability E2E")
    parser.add_argument("--target", type=str, default="server", help="Accepted for browser.yml; only the server target is supported")
    parser.add_argument("--out-dir", type=str, default="", help="Optional output dir for Visual Gate 2 PNGs (used by browser.yml)")
    parser.add_argument("--screenshots-dir", type=str, default="", help="Optional output dir for Visual Gate 2 PNGs (overrides --out-dir)")
    parser.add_argument("--no-fail-fast", action="store_true", help="Accepted for CLI compatibility with other visual E2E scripts")
    args = parser.parse_args()
    out_path = args.screenshots_dir or args.out_dir
    out_dir = Path(out_path) if out_path else None
    res = run_suite(out_dir)
    print(json.dumps(res, indent=2))
    return 0 if res.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
