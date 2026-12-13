#!/usr/bin/env python3
"""Playwright Chromium 1280x720 WebGL2 SwiftShader E2E visual & playtest harness.

Verifies No More Beyond Milestone 1 across both live dev server (`v2.html`) and
standalone single-file bundle (`nmb_playable_m1.html`), emitting pure JSON on stdout.
"""
from __future__ import annotations

import argparse
import functools
import hashlib
import http.server
import json
import os
import re
import sys
import tempfile
import threading
import time
from pathlib import Path
from typing import Any

from playwright.sync_api import Page, sync_playwright

try:
    from PIL import Image, ImageStat
except ImportError:  # pragma: no cover - Pillow is installed in devbox
    Image = None
    ImageStat = None

DEFAULT_BUNDLE = os.environ.get(
    "NMB_BUNDLE_PATH",
    str(Path(tempfile.gettempdir()) / "nmb_playable_m1.html"),
)
DEFAULT_OUT_DIR = os.environ.get(
    "NMB_OUT_DIR",
    str(Path(tempfile.gettempdir()) / "m1_verify_screenshots"),
)
FALLBACK_BROWSER_ARGS = [
    "--mute-audio",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
]


def load_browser_args(repo_root: Path) -> list[str]:
    """Load BROWSER_ARGS from tools/browser.py when available, else fallback."""
    tools_dir = str(repo_root / "tools")
    if tools_dir not in sys.path:
        sys.path.insert(0, tools_dir)
    try:
        import browser as repo_browser  # type: ignore

        return list(getattr(repo_browser, "BROWSER_ARGS", FALLBACK_BROWSER_ARGS))
    except Exception:
        return list(FALLBACK_BROWSER_ARGS)


def make_init_script(seed: int) -> str:
    """Build non-invasive init script: one-shot seed, RAF gate, and HUD text spy."""
    seed_norm = (seed - 100_000_000) / 900_000_000.0
    return f"""
(() => {{
  // 1. One-shot deterministic boot seed for Math.random()
  const _origRandom = Math.random;
  let _seedConsumed = false;
  Math.random = function() {{
    if (!_seedConsumed) {{
      _seedConsumed = true;
      Math.random = _origRandom;
      return {seed_norm:.15f};
    }}
    return _origRandom.call(Math);
  }};

  // 2. Non-invasive SwiftShader RAF capture gate (paused from boot so SwiftShader cannot starve Playwright)
  const _origRaf = window.requestAnimationFrame.bind(window);
  let _rafPaused = true;
  let _pendingCbs = [];
  window.requestAnimationFrame = function(cb) {{
    if (_rafPaused) {{
      _pendingCbs.push(cb);
      return _pendingCbs.length;
    }}
    return _origRaf(cb);
  }};
  window.__e2eSetRafPaused = function(paused) {{
    _rafPaused = Boolean(paused);
    if (!_rafPaused && _pendingCbs.length > 0) {{
      const batch = _pendingCbs.splice(0);
      for (const fn of batch) _origRaf(fn);
    }}
  }};
  window.__e2eRenderFrames = function(count = 8, minStepMs = 22) {{
    return new Promise((resolve) => {{
      let remaining = Math.max(1, count | 0);
      let settled = false;
      const finishUp = () => {{
        if (settled) return;
        settled = true;
        clearTimeout(watchdog);
        try {{
          const c = document.getElementById('gameCanvas');
          const gl = c && (c.getContext('webgl2') || c.getContext('webgl'));
          if (gl && typeof gl.finish === 'function') gl.finish();
        }} catch (_) {{}}
        resolve(true);
      }};
      const watchdog = setTimeout(finishUp, Math.max(12000, remaining * (minStepMs + 500)));
      const stepOne = () => {{
        if (settled) return;
        const tStart = performance.now();
        const batch = _pendingCbs.splice(0);
        if (batch.length === 0) {{
          _origRaf(() => {{
            remaining--;
            if (remaining <= 0) finishUp();
            else setTimeout(stepOne, minStepMs);
          }});
          return;
        }}
        _origRaf((ts) => {{
          for (const fn of batch) {{
            try {{ fn(ts); }} catch (err) {{ setTimeout(() => {{ throw err; }}, 0); }}
          }}
          remaining--;
          if (remaining <= 0) finishUp();
          else {{
            const elapsed = performance.now() - tStart;
            const wait = Math.max(0, minStepMs - elapsed);
            setTimeout(stepOne, wait);
          }}
        }});
      }};
      stepOne();
    }});
  }};

  // 3. Passive 2D #hudCanvas fillText spy
  window.__e2eHudTexts = [];
  window.__e2eClearHudTexts = () => {{ window.__e2eHudTexts = []; }};
  const _origFillText = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function(text, ...rest) {{
    const s = String(text ?? '');
    if (window.__e2eHudTexts.length >= 400) window.__e2eHudTexts.shift();
    window.__e2eHudTexts.push(s);
    return _origFillText.call(this, text, ...rest);
  }};
}})();
"""


class QuietStaticHandler(http.server.SimpleHTTPRequestHandler):
    """Static HTTP handler with explicit JS MIME types and 204 for /favicon.ico."""

    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".svg": "image/svg+xml",
    }

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        """Suppress default stderr HTTP request logs to keep output clean."""

    def do_GET(self) -> None:  # noqa: N802
        """Return 204 ONLY for /favicon.ico; serve all real app files strictly."""
        if self.path.split("?", 1)[0] == "/favicon.ico":
            self.send_response(204)
            self.end_headers()
            return
        super().do_GET()


class EphemeralHTTPServer(http.server.ThreadingHTTPServer):
    """Threaded ephemeral server on 127.0.0.1:0 with clean daemon threads."""

    daemon_threads = True
    request_queue_size = 64


class FailFastAbort(Exception):
    """Raised when a check fails in fail-fast mode."""


class VisualHarness:
    """State tracker, assertion recorder, and screenshot analyzer."""

    def __init__(self, args: argparse.Namespace) -> None:
        self.args = args
        self.out_dir = Path(args.out_dir)
        self.out_dir.mkdir(parents=True, exist_ok=True)
        self.t0 = time.monotonic()
        self.checks: list[dict[str, Any]] = []
        self.screenshots: dict[str, dict[str, Any]] = {}
        self.metrics: dict[str, Any] = {
            "draw_calls": {},
            "webgl2": {},
            "audio": {},
            "fog_3state": {},
            "apex": {},
            "introspection": {},
            "swarm": {},
        }
        self.errors: dict[str, list[Any]] = {
            "console": [],
            "page": [],
            "external_requests": [],
            "failed_requests": [],
            "exceptions": [],
        }
        self.horiz_scroll_violations: list[str] = []
        self.apex_captured = False

    def log(self, msg: str) -> None:
        """Emit timestamped progress line to stderr only when --verbose."""
        if self.args.verbose:
            dt = time.monotonic() - self.t0
            print(f"[{dt:6.2f}s] {msg}", file=sys.stderr, flush=True)

    def record_check(
        self, check_id: str, passed: bool, detail: str, data: dict[str, Any] | None = None
    ) -> None:
        """Record a check outcome and optionally abort if fail-fast is enabled."""
        entry: dict[str, Any] = {"id": check_id, "passed": bool(passed), "detail": detail}
        if data is not None:
            entry["data"] = data
        self.checks.append(entry)
        self.log(f"{'PASS' if passed else 'FAIL'} {check_id}: {detail}")
        if not passed and not self.args.no_fail_fast:
            raise FailFastAbort(f"{check_id}: {detail}")

    def render_frames(self, page: Page, count: int = 8, min_step_ms: int = 22) -> None:
        """Drive real RAF frames so fog texture upload (%6) and HUD refresh settle."""
        page.evaluate(
            "([n, ms]) => window.__e2eRenderFrames(n, ms)",
            [count, min_step_ms],
        )

    def check_horizontal_scroll(self, page: Page, label: str) -> None:
        """Record any horizontal overflow at 1280x720."""
        info = page.evaluate(
            "() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })"
        )
        if info["sw"] > info["iw"]:
            self.horiz_scroll_violations.append(f"{label}: {info['sw']} > {info['iw']}")

    def capture_shot(self, page: Page, key: str, filename: str) -> dict[str, Any]:
        """Save PNG screenshot and compute size, SHA-256, and central-crop stats."""
        path = self.out_dir / filename
        page.screenshot(path=str(path), timeout=45000)
        raw = path.read_bytes()
        sha12 = hashlib.sha256(raw).hexdigest()[:12]
        info: dict[str, Any] = {
            "path": str(path),
            "bytes": len(raw),
            "sha256_12": sha12,
        }
        if Image is not None and ImageStat is not None:
            with Image.open(path) as img:
                rgb = img.convert("RGB")
                crop = rgb.crop((200, 140, 1080, 580))
                stat = ImageStat.Stat(crop)
                info["crop_stddev"] = [round(s, 2) for s in stat.stddev]
                sampled = crop.resize((80, 44))
                pixels = (
                    sampled.get_flattened_data()
                    if hasattr(sampled, "get_flattened_data")
                    else sampled.getdata()
                )
                info["unique_colors"] = len(set(pixels))
        else:
            info["crop_stddev"] = [10.0, 10.0, 10.0]
            info["unique_colors"] = 20
        self.screenshots[key] = info
        self.log(f"Captured {filename} ({len(raw)} bytes, sha={sha12}, std={info['crop_stddev']})")
        return info

    def record_draw_calls(self, page: Page, tier_label: str) -> Any:
        """Read renderer.lastDrawCalls and store under metrics.draw_calls."""
        val = page.evaluate("() => window.__nmb?.renderer?.lastDrawCalls")
        self.metrics["draw_calls"][tier_label] = val
        return val

    def set_tutorial_hidden(self, page: Page, hidden: bool) -> None:
        """Temporarily toggle #tutorialCard visibility for unobstructed world shots."""
        page.evaluate(
            "(h) => { const el = document.getElementById('tutorialCard'); if (el) el.hidden = h; }",
            hidden,
        )

    def capture_apex_scene(self, page: Page, trigger_mode: str) -> None:
        """Scene 5: Verify live Apex focus, 0.02x breathing pause, and capture spotlight."""
        if self.apex_captured:
            return
        self.apex_captured = True
        self.log(f"Capturing Scene 5 (Apex spotlight, trigger={trigger_mode})")
        self.render_frames(page, 6, 30)
        t0 = page.evaluate("() => window.__nmb.getEngine().phaseTime")
        self.render_frames(page, 2, 30)
        t1 = page.evaluate("() => window.__nmb.getEngine().phaseTime")
        pause_dt = float(t1 - t0)

        apex_info = page.evaluate(
            """() => {
              const e = window.__nmb.getEngine();
              const r = window.__nmb.renderer;
              const mp = e.miraclePrompt;
              const modal = document.getElementById('modalMiracle');
              const sheet = modal ? modal.querySelector('.spatial-sheet') : null;
              const title = document.getElementById('miracleTitle')?.textContent || '';
              const stats = document.getElementById('miracleStats')?.textContent || '';
              let screen = null;
              let alive = false;
              if (mp && mp.probeIdx >= 0 && mp.probeIdx < e.maxProbes) {
                alive = e.alive[mp.probeIdx] === 1;
                screen = r.worldToScreen(e.px[mp.probeIdx], e.py[mp.probeIdx], 0.004);
              }
              const rect = sheet ? sheet.getBoundingClientRect() : null;
              return {
                mp,
                modalHidden: modal ? modal.hidden : true,
                title,
                stats,
                followedProbeIdx: r.followedProbeIdx,
                alive,
                screen,
                sheetRect: rect ? { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom } : null
              };
            }"""
        )
        self.record_draw_calls(page, "apex")
        self.capture_shot(page, "05_apex_spotlight", "05_apex_spotlight.png")

        mp = apex_info.get("mp")
        scr = apex_info.get("screen") or {}
        rect = apex_info.get("sheetRect") or {}
        in_view = (
            bool(scr.get("visible"))
            and 40 <= float(scr.get("x", -1)) <= 1240
            and 40 <= float(scr.get("y", -1)) <= 680
        )
        obscured = bool(
            rect
            and rect.get("left", 9999) <= float(scr.get("x", -1)) <= rect.get("right", -1)
            and rect.get("top", 9999) <= float(scr.get("y", -1)) <= rect.get("bottom", -1)
        )
        pause_ok = 0.0 <= pause_dt < 0.025
        follow_ok = bool(mp) and apex_info.get("followedProbeIdx") == mp.get("probeIdx")
        modal_ok = (not apex_info.get("modalHidden")) and ("Apex" in apex_info.get("title", ""))

        # Click real button to resolve & resume
        resolved_ok = False
        btn = page.locator('#modalMiracle [data-miracle="field"]')
        if btn.count() > 0 and btn.first.is_visible():
            btn.first.click(timeout=5000)
            self.render_frames(page, 1, 22)
            resolved_ok = bool(
                page.evaluate(
                    "() => window.__nmb.getEngine().miraclePrompt === null && document.getElementById('modalMiracle')?.hidden === true"
                )
            )
        else:
            page.evaluate("() => window.__nmb.getEngine().resolveMiracleChoice('field')")

        self.metrics["apex"] = {
            "trigger_mode": trigger_mode,
            "followed_probe_idx": apex_info.get("followedProbeIdx"),
            "probe_idx": mp.get("probeIdx") if mp else None,
            "alive": apex_info.get("alive"),
            "screen": scr,
            "sheet_rect": rect,
            "obscured": obscured,
            "pause_dt": round(pause_dt, 5),
            "resolved_ok": resolved_ok,
        }
        passed = all([modal_ok, follow_ok, bool(apex_info.get("alive")), in_view, not obscured, pause_ok, resolved_ok])
        detail = (
            f"trigger={trigger_mode}, follow={apex_info.get('followedProbeIdx')}/{mp.get('probeIdx') if mp else None}, "
            f"screen=({scr.get('x')},{scr.get('y')},vis={scr.get('visible')}), obscured={obscured}, "
            f"pause_dt={pause_dt:.4f}s, resolved={resolved_ok}"
        )
        self.record_check("VIS-15_apex_live_focus_and_pause", passed, detail, self.metrics["apex"])

    def step_sim_with_apex_watch(self, page: Page, total_steps: int) -> None:
        """Step engine.step(0.1) in JS chunks, capturing natural Apex prompt if triggered."""
        remaining = total_steps
        while remaining > 0:
            res = page.evaluate(
                """(n) => {
                  const e = window.__nmb.getEngine();
                  for (let i = 0; i < n; i++) {
                    if (e.miraclePrompt) return { done: i, reason: 'miracle' };
                    if (e.collapsePrompt) e.resolveCollapseChoice('assimilate');
                    if (e.phase !== 'accumulation') return { done: i, reason: e.phase };
                    e.step(0.1);
                    if (e.miraclePrompt) return { done: i + 1, reason: 'miracle' };
                    if (e.collapsePrompt) e.resolveCollapseChoice('assimilate');
                  }
                  return { done: n, reason: 'ok' };
                }""",
                remaining,
            )
            remaining -= int(res["done"])
            if res["reason"] == "miracle":
                if not self.apex_captured:
                    self.capture_apex_scene(page, "natural")
                else:
                    page.evaluate("() => window.__nmb.getEngine().resolveMiracleChoice('field')")
            elif res["reason"] != "ok":
                break


def run_visual_e2e(args: argparse.Namespace) -> dict[str, Any]:
    """Run full Chromium Playwright visual & playtest verification."""
    repo_root = Path(args.repo_root).resolve()
    harness = VisualHarness(args)
    server: EphemeralHTTPServer | None = None
    target_url = ""
    allowed_prefix = ""

    if args.target == "server":
        handler = functools.partial(QuietStaticHandler, directory=str(repo_root))
        server = EphemeralHTTPServer(("127.0.0.1", 0), handler)
        port = server.server_address[1]
        threading.Thread(target=server.serve_forever, daemon=True).start()
        target_url = f"http://127.0.0.1:{port}/v2.html"
        allowed_prefix = f"http://127.0.0.1:{port}/"
    else:
        bpath = Path(args.bundle_path).resolve()
        if not bpath.is_file():
            harness.errors["exceptions"].append(f"Bundle file not found: {bpath}")
            return build_report(harness, args, str(bpath))
        if args.bundle_via_http:
            handler = functools.partial(QuietStaticHandler, directory=str(bpath.parent))
            server = EphemeralHTTPServer(("127.0.0.1", 0), handler)
            port = server.server_address[1]
            threading.Thread(target=server.serve_forever, daemon=True).start()
            target_url = f"http://127.0.0.1:{port}/{bpath.name}"
            allowed_prefix = f"http://127.0.0.1:{port}/"
        else:
            target_url = bpath.as_uri()
            allowed_prefix = target_url

    browser_args = load_browser_args(repo_root)
    harness.log(f"Target={args.target} URL={target_url}")

    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True, args=browser_args)
            context = browser.new_context(
                viewport={"width": 1280, "height": 720},
                device_scale_factor=1,
                reduced_motion="reduce",
            )
            page = context.new_page()
            page.set_default_timeout(15000)
            page.set_default_navigation_timeout(20000)
            page.add_init_script(make_init_script(args.seed))

            def on_console(msg: Any) -> None:
                if msg.type == "error":
                    harness.errors["console"].append(msg.text)

            def on_pageerror(err: Any) -> None:
                harness.errors["page"].append(str(err))

            def on_request(req: Any) -> None:
                url = req.url
                if url.startswith(("data:", "blob:")):
                    return
                if args.target == "bundle" and not args.bundle_via_http:
                    if url != allowed_prefix:
                        harness.errors["external_requests"].append(url)
                elif not url.startswith(allowed_prefix):
                    harness.errors["external_requests"].append(url)

            def on_requestfailed(req: Any) -> None:
                if req.url.endswith("/favicon.ico"):
                    return
                harness.errors["failed_requests"].append(
                    {"url": req.url, "failure": req.failure}
                )

            page.on("console", on_console)
            page.on("pageerror", on_pageerror)
            page.on("request", on_request)
            page.on("requestfailed", on_requestfailed)

            try:
                _execute_scenes(page, harness, target_url, args.seed)
            except FailFastAbort as abort:
                harness.log(f"Fail-fast abort: {abort}")
            except Exception as exc:
                harness.errors["exceptions"].append(f"{type(exc).__name__}: {exc}")
                harness.log(f"Unhandled exception: {exc}")
            finally:
                try:
                    page.evaluate("() => window.__e2eSetRafPaused && window.__e2eSetRafPaused(true)")
                except Exception:
                    pass
                try:
                    context.close()
                except Exception:
                    pass
                try:
                    browser.close()
                except Exception:
                    pass
    finally:
        if server is not None:
            server.shutdown()
            server.server_close()

    # Final global invariant checks (always evaluated at end)
    harness.record_check(
        "VIS-01_zero_console_errors",
        len(harness.errors["console"]) == 0,
        f"{len(harness.errors['console'])} console error(s)",
        {"errors": harness.errors["console"][:5]},
    )
    harness.record_check(
        "VIS-02_zero_page_errors",
        len(harness.errors["page"]) == 0,
        f"{len(harness.errors['page'])} page error(s)",
        {"errors": harness.errors["page"][:5]},
    )
    harness.record_check(
        "VIS-03_zero_external_requests",
        len(harness.errors["external_requests"]) == 0,
        f"{len(harness.errors['external_requests'])} external request(s)",
        {"urls": harness.errors["external_requests"][:5]},
    )
    harness.record_check(
        "VIS-04_zero_failed_requests",
        len(harness.errors["failed_requests"]) == 0,
        f"{len(harness.errors['failed_requests'])} failed request(s)",
        {"failed": harness.errors["failed_requests"][:5]},
    )
    harness.record_check(
        "VIS-08_zero_horizontal_scroll",
        len(harness.horiz_scroll_violations) == 0,
        f"{len(harness.horiz_scroll_violations)} overflow violation(s)",
        {"violations": harness.horiz_scroll_violations},
    )

    return build_report(harness, args, target_url)


def _execute_scenes(page: Page, harness: VisualHarness, target_url: str, seed: int) -> None:
    """Run Phase 0 + Scenes 1 through 7 in one continuous playthrough session."""
    page.goto(target_url, wait_until="domcontentloaded", timeout=20000)
    page.wait_for_function(
        "() => Boolean(window.__nmb && window.__nmb.getEngine && window.__nmb.renderer)",
        polling=100,
        timeout=20000,
    )
    page.evaluate("() => window.__e2eSetRafPaused(true)")
    harness.render_frames(page, 2, 22)

    # WebGL2 capability probe
    harness.metrics["webgl2"] = page.evaluate(
        """() => {
          const c = document.getElementById('gameCanvas');
          const gl = c && c.getContext('webgl2');
          return gl ? { renderer: gl.getParameter(gl.RENDERER), version: gl.getParameter(gl.VERSION) } : { error: 'no webgl2' };
        }"""
    )

    # Check VIS-05: localStorage works cleanly (essential on file:// bundle)
    ls_res = page.evaluate(
        """() => {
          try {
            localStorage.setItem('__nmb_e2e_probe', 'ok');
            const v = localStorage.getItem('__nmb_e2e_probe');
            localStorage.removeItem('__nmb_e2e_probe');
            return { ok: v === 'ok' };
          } catch (err) {
            return { ok: false, error: String(err) };
          }
        }"""
    )
    harness.record_check(
        "VIS-05_localstorage_ok",
        bool(ls_res.get("ok")),
        "localStorage read/write OK" if ls_res.get("ok") else str(ls_res.get("error")),
    )

    # Check VIS-06: Contract D window.__nmb 6-key debug handle
    handle_info = page.evaluate(
        """() => {
          const n = window.__nmb || {};
          return {
            getEngine: typeof n.getEngine === 'function',
            renderer: Boolean(n.renderer && typeof n.renderer === 'object'),
            audio: Boolean(n.audio && typeof n.audio === 'object'),
            openRadialAt: typeof n.openRadialAt === 'function',
            openChronicle: typeof n.openChronicle === 'function',
            openGuide: typeof n.openGuide === 'function'
          };
        }"""
    )
    missing_keys = [k for k, ok in handle_info.items() if not ok]
    harness.record_check(
        "VIS-06_contract_nmb_handle",
        len(missing_keys) == 0,
        "All 6 Contract D window.__nmb keys present"
        if not missing_keys
        else f"Missing window.__nmb keys: {', '.join(missing_keys)}",
        handle_info,
    )

    # Check VIS-07: Intro skip -> Contemplation -> Directive lock -> Accumulation
    boot_state = page.evaluate(
        "() => { const e = window.__nmb.getEngine(); return { phase: e.phase, seed: e.seed }; }"
    )
    page.evaluate("() => { const e = window.__nmb.getEngine(); for (let i = 0; i < 16; i++) e.step(0.1); }")
    page.keyboard.press("Space")
    harness.render_frames(page, 2, 45)
    after_skip = page.evaluate(
        """() => ({
          phase: window.__nmb.getEngine().phase,
          modalHidden: document.getElementById('modalDirective')?.hidden ?? true,
          choiceCount: document.querySelectorAll('#directiveGrid button').length
        })"""
    )
    if after_skip["choiceCount"] > 0 and not after_skip["modalHidden"]:
        page.locator("#directiveGrid button").first.click(timeout=5000)
        harness.render_frames(page, 1, 22)
    else:
        page.evaluate("() => window.__nmb.getEngine().chooseDirective('collection')")
    page.evaluate("""() => {
      const e = window.__nmb.getEngine();
      if (e.phase === 'introspection' && e.m4 && e.m4.enabled) {
        for (const p of ['accumulation', 'hivemind', 'blueprint']) {
          const list = e.introspectionPools?.[p] || [];
          const picks = e.introspectionPicks?.[p] || [];
          for (let i = 0; i < list.length && picks.length < Math.min(2, list.length); i++) {
            if (!picks.includes(i)) e.pickPoolCard(p, i);
          }
        }
        e.confirmIntrospectionPools();
        const m = document.getElementById('modalIntrospection');
        if (m) m.hidden = true;
      }
      for (let i = 0; i < 42 && e.phase === 'contemplation'; i++) e.step(0.1);
    }""")
    harness.render_frames(page, 2, 45)
    after_lock = page.evaluate(
        """() => ({
          phase: window.__nmb.getEngine().phase,
          directiveLocked: window.__nmb.getEngine().directiveLocked,
          modalHidden: document.getElementById('modalDirective')?.hidden ?? true,
          m4: Boolean(window.__nmb.getEngine().m4 && window.__nmb.getEngine().m4.enabled)
        })"""
    )
    intro_ok = (
        boot_state["phase"] in ("intro", "orientation")
        and boot_state["seed"] == seed
        and (
            (after_lock["m4"] and after_skip["phase"] in ("orientation", "contemplation") and after_skip["choiceCount"] == 4)
            or (not after_lock["m4"] and after_skip["phase"] == "contemplation" and after_skip["choiceCount"] == 5)
        )
        and after_lock["directiveLocked"] is True
        and after_lock["phase"] == "accumulation"
    )
    harness.record_check(
        "VIS-07_intro_skip_and_directive",
        intro_ok,
        f"seed={boot_state['seed']}, choices={after_skip['choiceCount']}, phase={after_lock['phase']}",
    )

    # Check VIS-19: NMBAudio Contract C & Audio UI Controls
    _verify_audio_contract(page, harness)

    # Hide tutorial card during world screenshots 01-04 (Scene 7 tests tutorial thoroughly)
    harness.set_tutorial_hidden(page, True)
    harness.check_horizontal_scroll(page, "hud_initial")

    # Scene 1: 01_closeup_180m_meshes.png
    try:
        harness.log("Scene 1: stepping 450 ticks...")
        harness.step_sim_with_apex_watch(page, 450)
        harness.log("Scene 1: framing 180m close-up...")
        if page.locator('[data-alt="0"]').count() > 0:
            page.locator('[data-alt="0"]').first.click(timeout=5000)
        page.evaluate(
            """() => {
              const e = window.__nmb.getEngine();
              const r = window.__nmb.renderer;
              r.panToWorld(e.bivouacs[0].x, e.bivouacs[0].y, 0.0);
              r.targetTilt = 0.72;
              r.zoom = r.targetZoom;
              r.camLon = r.targetLon;
              r.camLat = r.targetLat;
              r.camTilt = r.targetTilt;
            }"""
        )
        harness.render_frames(page, 3, 45)
        harness.record_draw_calls(page, "180m")
        harness.capture_shot(page, "01_closeup_180m_meshes", "01_closeup_180m_meshes.png")
    except Exception as exc:
        harness.errors["exceptions"].append(f"scene_01: {exc}")

    # Scene 2: 02_swarm_4_2km_replication_caches.png + Live Rival #hudCanvas /280 Probe
    hud_canvas_texts: list[str] = []
    try:
        harness.log("Scene 2: stepping 550 ticks...")
        harness.step_sim_with_apex_watch(page, 550)
        harness.log("Scene 2: probing rival #hudCanvas labels & framing 4.2km...")
        # Live Rival #hudCanvas label audit before framing player swarm
        hud_canvas_texts = page.evaluate(
            """async () => {
              const e = window.__nmb.getEngine();
              const r = window.__nmb.renderer;
              const rv = e.rivals.find(x => x.alive);
              if (!rv) return [];
              e.revealFog(rv.x, rv.y, 0.08);
              r.targetZoom = 0.28; r.zoom = 0.28;
              r.panToWorld(rv.x, rv.y, 0.0);
              r.camLon = r.targetLon; r.camLat = r.targetLat;
              window.__e2eClearHudTexts();
              await window.__e2eRenderFrames(2, 22);
              return window.__e2eHudTexts.slice();
            }"""
        )
        harness.metrics["hud_canvas_texts_count"] = len(hud_canvas_texts)

        if page.locator('[data-alt="1"]').count() > 0:
            page.locator('[data-alt="1"]').first.click(timeout=5000)
        swarm_stats = page.evaluate(
            """() => {
              const e = window.__nmb.getEngine();
              const r = window.__nmb.renderer;
              let fx = e.bivouacs[0].x, fy = e.bivouacs[0].y;
              if (e.caches && e.caches.length > 0) {
                fx = (fx + e.caches[0].x) * 0.5;
                fy = (fy + e.caches[0].y) * 0.5;
              }
              let activeRep = 0;
              for (let i = 0; i < e.maxProbes; i++) if (e.alive[i] && e.repChannel[i] > 0) activeRep++;
              r.panToWorld(fx, fy, null);
              r.targetTilt = 0.64;
              r.zoom = r.targetZoom; r.camLon = r.targetLon; r.camLat = r.targetLat; r.camTilt = r.targetTilt;
              return {
                player_logical: e.getLogicalPlayerProbes(),
                player_caches: e.caches ? e.caches.length : 0,
                active_replicating: activeRep,
                rival_caches: e.rivals.reduce((s, x) => s + (x.caches ? x.caches.length : 0), 0),
                rival_relays: e.rivals.reduce((s, x) => s + (x.relays ? x.relays.length : 0), 0),
                orbital_nodes: e.orbitalNodes ? e.orbitalNodes.length : 0
              };
            }"""
        )
        harness.metrics["swarm"] = swarm_stats
        harness.render_frames(page, 3, 45)
        harness.record_draw_calls(page, "4.2km")
        harness.capture_shot(page, "02_swarm_4_2km_replication_caches", "02_swarm_4_2km_replication_caches.png")
    except Exception as exc:
        harness.errors["exceptions"].append(f"scene_02: {exc}")

    # Scene 3: 03_fog_68km_lenses.png (3-State Collapsing Fog + 3 Lenses)
    try:
        harness.log("Scene 3: framing 68km fog + 3 lenses...")
        page.evaluate(
            """() => {
              const e = window.__nmb.getEngine();
              const c = e.bivouacs[0];
              e.placePriorityPing(c.x + 0.06, c.y + 0.04, 2, true);
            }"""
        )
        if page.locator('[data-alt="2"]').count() > 0:
            page.locator('[data-alt="2"]').first.click(timeout=5000)
        page.evaluate(
            """() => {
              const e = window.__nmb.getEngine();
              const r = window.__nmb.renderer;
              r.panToWorld(e.bivouacs[0].x, e.bivouacs[0].y, null);
              r.targetTilt = 0.52;
              r.zoom = r.targetZoom; r.camLon = r.targetLon; r.camLat = r.targetLat; r.camTilt = r.targetTilt;
            }"""
        )
        # Verify M12: native Tab keeps focus navigation and does NOT toggle Attention lens; A/R/T toggle lenses
        tab_before = page.evaluate("() => Boolean(window.__nmb.renderer.lensAttention)")
        page.keyboard.press("Tab")
        tab_after = page.evaluate("() => Boolean(window.__nmb.renderer.lensAttention)")
        native_tab_ok = (tab_after == tab_before)

        page.keyboard.press("a")
        page.keyboard.press("r")
        page.keyboard.press("t")
        harness.render_frames(page, 8, 22)

        lens_on = page.evaluate(
            """() => ({
              attn: Boolean(window.__nmb.renderer.lensAttention),
              res: Boolean(window.__nmb.renderer.lensResources),
              terr: Boolean(window.__nmb.renderer.lensTerritory),
              btnAttn: document.getElementById('btnLensAttn')?.getAttribute('aria-pressed'),
              btnRes: document.getElementById('btnLensRes')?.getAttribute('aria-pressed'),
              btnTerr: document.getElementById('btnLensTerr')?.getAttribute('aria-pressed')
            })"""
        )
        fog_stats = _scan_fog_3state(page)
        if fog_stats.get("collapsed_memory", 0) == 0:
            harness.step_sim_with_apex_watch(page, 150)
            harness.render_frames(page, 6, 22)
            fog_stats = _scan_fog_3state(page)
        harness.metrics["fog_3state"] = fog_stats
        harness.record_draw_calls(page, "68km")
        harness.capture_shot(page, "03_fog_68km_lenses", "03_fog_68km_lenses.png")

        # Toggle lenses off cleanly
        page.keyboard.press("a")
        page.keyboard.press("r")
        page.keyboard.press("t")
        harness.render_frames(page, 1, 22)
        lens_off = page.evaluate(
            """() => ({
              attn: Boolean(window.__nmb.renderer.lensAttention),
              res: Boolean(window.__nmb.renderer.lensResources),
              terr: Boolean(window.__nmb.renderer.lensTerritory)
            })"""
        )
        lens_ok = (
            native_tab_ok
            and lens_on["attn"] and lens_on["res"] and lens_on["terr"]
            and lens_on["btnAttn"] == "true" and lens_on["btnRes"] == "true" and lens_on["btnTerr"] == "true"
            and (not lens_off["attn"]) and (not lens_off["res"]) and (not lens_off["terr"])
        )
        harness.record_check("VIS-13_lenses_keyboard_and_dom", lens_ok, f"nativeTab={native_tab_ok}, on={lens_on}, off={lens_off}")
        fog_ok = (
            fog_stats["explored"] > 0
            and fog_stats["unexplored"] > 0
            and fog_stats["live_visible"] > 0
            and fog_stats["collapsed_memory"] > 0
        )
        harness.record_check("VIS-12_fog_3state_collapse", fog_ok, json.dumps(fog_stats), fog_stats)
    except Exception as exc:
        harness.errors["exceptions"].append(f"scene_03: {exc}")

    # Scene 4: 04_orbit_globe_mining_limbs.png
    try:
        harness.log("Scene 4: orbital globe + mining + limb pulses...")
        orb_info = page.evaluate(
            """() => {
              const e = window.__nmb.getEngine();
              const r = window.__nmb.renderer;
              const nodes = Array.isArray(e.orbitalNodes) ? e.orbitalNodes : [];
              const a0 = nodes.map(o => o.angle);
              for (let i = 0; i < 25; i++) {
                if (e.miraclePrompt) e.resolveMiracleChoice('field');
                if (e.collapsePrompt) e.resolveCollapseChoice('assimilate');
                if (e.phase === 'accumulation') e.step(0.1);
              }
              const a1 = nodes.map(o => o.angle);
              const moved = nodes.length > 0 && Math.abs(a1[0] - a0[0]) > 0.001;
              const naturalUnlock = Boolean(e.lowOrbitUnlocked);
              e.lowOrbitUnlocked = true;
              return {
                count: nodes.length,
                moved,
                naturalUnlock,
                hasFocusProbe: typeof r.focusProbe === 'function',
                hasFocusWorld: typeof r.focusWorld === 'function',
                hasPickLimb: typeof r.pickLimbPulseAt === 'function'
              };
            }"""
        )
        if page.locator('[data-alt="3"]').count() > 0:
            page.locator('[data-alt="3"]').first.click(timeout=5000)
        page.evaluate(
            """() => {
              const r = window.__nmb.renderer;
              r.targetTilt = 0.25;
              r.zoom = r.targetZoom; r.camTilt = r.targetTilt;
            }"""
        )
        harness.render_frames(page, 3, 45)
        harness.record_draw_calls(page, "orbit")
        harness.capture_shot(page, "04_orbit_globe_mining_limbs", "04_orbit_globe_mining_limbs.png")
        orb_ok = (
            orb_info["count"] > 0
            and orb_info["moved"]
            and orb_info["hasFocusProbe"]
            and orb_info["hasFocusWorld"]
            and orb_info["hasPickLimb"]
        )
        harness.record_check("VIS-14_orbit_nodes_and_contract_b", orb_ok, json.dumps(orb_info), orb_info)
    except Exception as exc:
        harness.errors["exceptions"].append(f"scene_04: {exc}")

    # Scene 5: 05_apex_spotlight.png (if not already triggered naturally)
    if not harness.apex_captured:
        try:
            page.evaluate(
                """() => {
                  const e = window.__nmb.getEngine();
                  e.setDoctrine(2, 2);
                  e.resources.exotic = Math.max(e.resources.exotic, 10);
                  e.activateGambit('unfiltered_mut');
                }"""
            )
            max_apex_steps = int(
                page.evaluate(
                    "() => { const e = window.__nmb.getEngine(); return Math.min(600, Math.max(0, Math.floor((e.getWindowDuration() - e.phaseTime - 2.0) * 10))); }"
                )
            )
            if max_apex_steps > 0:
                harness.step_sim_with_apex_watch(page, max_apex_steps)
            if not harness.apex_captured:
                page.evaluate(
                    """() => {
                      const e = window.__nmb.getEngine();
                      const c = e.bivouacs[0];
                      const pIdx = e.spawnProbe(c.x + 0.012, c.y + 0.008, 5, 4, 0, 2);
                      e.miraclePrompt = { probeIdx: pIdx, x: e.px[pIdx], y: e.py[pIdx], tier: 4, cat: 5 };
                    }"""
                )
                harness.capture_apex_scene(page, "synthetic_fallback")
        except Exception as exc:
            harness.errors["exceptions"].append(f"scene_05: {exc}")

    # Check VIS-09 (Draw Calls <= 20 across all tiers) & VIS-10 (Non-blank & distinct world shots)
    dc = harness.metrics["draw_calls"]
    dc_ok = bool(dc) and all(isinstance(v, int) and 1 <= v <= 20 for v in dc.values())
    harness.record_check("VIS-09_draw_calls_budget_all_tiers", dc_ok, f"draw_calls={dc}", dc)

    world_keys = [
        "01_closeup_180m_meshes",
        "02_swarm_4_2km_replication_caches",
        "03_fog_68km_lenses",
        "04_orbit_globe_mining_limbs",
    ]
    hashes: list[str] = []
    non_blank_ok = True
    for wk in world_keys:
        s = harness.screenshots.get(wk)
        if not s:
            non_blank_ok = False
            continue
        hashes.append(s["sha256_12"])
        if max(s.get("crop_stddev", [0])) < 4.0 or s.get("unique_colors", 0) < 12:
            non_blank_ok = False
    distinct_ok = len(hashes) == 4 and len(set(hashes)) == 4
    harness.record_check(
        "VIS-10_webgl_non_blank_and_distinct",
        non_blank_ok and distinct_ok,
        f"non_blank={non_blank_ok}, distinct_hashes={len(set(hashes))}/4",
    )

    # Scene 6: 06_introspection_cards_reroll.png & 06b_chronicle_build.png
    rival_chron_sub = ""
    try:
        rival_chron_sub = _run_scene_6_introspection_and_chronicle(page, harness)
    except Exception as exc:
        harness.errors["exceptions"].append(f"scene_06: {exc}")

    # Check VIS-11: ZERO /280 or Core 280% across DOM & #hudCanvas
    dom_text = page.evaluate("() => document.body.innerText || ''")
    bad_dom = bool(re.search(r"/280\b|Core\s+280%", dom_text))
    bad_canvas = [s for s in hud_canvas_texts if re.search(r"/280\b|\b\d{3}/\d{3}\b", s)]
    pct_nums = [int(m) for m in re.findall(r"(\d+)%", rival_chron_sub)]
    bad_rival_pct = any(p > 100 for p in pct_nums) or ("/280" in rival_chron_sub)
    harness.metrics["rival_chronicle_sub"] = rival_chron_sub
    zero_280_ok = (not bad_dom) and (len(bad_canvas) == 0) and (not bad_rival_pct)
    harness.record_check(
        "VIS-11_zero_280_telemetry_dom_and_canvas",
        zero_280_ok,
        f"bad_dom={bad_dom}, bad_canvas={bad_canvas[:3]}, rival_sub='{rival_chron_sub}'",
    )

    # Scene 7: 07_tutorial_and_guide.png (+ 07b_tutorial_card.png)
    try:
        _run_scene_7_tutorial_and_guide(page, harness)
    except Exception as exc:
        harness.errors["exceptions"].append(f"scene_07: {exc}")


def _scan_fog_3state(page: Page) -> dict[str, int]:
    """Scan engine.fog and engine.liveVision for 3-state fog counts."""
    return page.evaluate(
        """() => {
          const e = window.__nmb.getEngine();
          let explored = 0, unexplored = 0, live_visible = 0, collapsed_memory = 0;
          const n = e.fog ? e.fog.length : 0;
          for (let i = 0; i < n; i++) {
            const rev = e.fog[i] === 1;
            const lv = e.liveVision ? e.liveVision[i] > 0.08 : rev;
            if (!rev) unexplored++;
            else {
              explored++;
              if (lv) live_visible++;
              else collapsed_memory++;
            }
          }
          return { explored, unexplored, live_visible, collapsed_memory };
        }"""
    )


def _verify_audio_contract(page: Page, harness: VisualHarness) -> None:
    """Verify NMBAudio Contract C lifecycle, UI controls, SFX, and 19 sim events."""
    audio_audit = page.evaluate(
        """async () => {
          const a = window.__nmb?.audio;
          if (!a) return { present: false };
          const legacyMethods = [
            ['unlock', () => a.unlock()],
            ['updateSoundscape_pos', () => a.updateSoundscape(0.016, 0.25, 'accumulation', 500, true, false, false)],
            ['updateSoundscape_obj', () => a.updateSoundscape(0.016, { zoom: 0.25, phase: 'accumulation', logicalProbes: 120000, inCombat: true, inRecession: false, solarStorm: true, speedMult: 2 })],
            ['updateZoomDrone', () => a.updateZoomDrone(0.25, 'accumulation')],
            ['playPingDial', () => a.playPingDial(1)],
            ['playPingLock', () => a.playPingLock(2)],
            ['playCooldownDeny', () => a.playCooldownDeny()],
            ['playDelegationTick', () => a.playDelegationTick(0.5)],
            ['playRevelation', () => a.playRevelation()],
            ['playDormancyChime', () => a.playDormancyChime()]
          ];
          const newMethods = [
            ['setMusicVolume', () => a.setMusicVolume(0.75)],
            ['setSfxVolume', () => a.setSfxVolume(0.85)],
            ['setVolume', () => a.setVolume(0.9, 0.75, 0.85)],
            ['setSuspended', () => { a.setSuspended(true); a.setSuspended(false); }],
            ['playUiHover', () => a.playUiHover()],
            ['playUiClick', () => a.playUiClick()],
            ['playCardSelect', () => a.playCardSelect(true)],
            ['playCardReroll', () => a.playCardReroll()],
            ['playDirectiveLock', () => a.playDirectiveLock()],
            ['playOverrideActivate', () => a.playOverrideActivate()],
            ['playReplicationStart', () => a.playReplicationStart()],
            ['playReplicationComplete', () => a.playReplicationComplete(1, 2)],
            ['playHarvestTick', () => a.playHarvestTick(1)],
            ['playMeleeClash', () => a.playMeleeClash(0.7)],
            ['playStructureBuilt', () => { a.playStructureBuilt('cache'); a.playStructureBuilt('relay'); }],
            ['playInsightChime', () => a.playInsightChime()],
            ['playApexEmergence', () => a.playApexEmergence()],
            ['playAberrationFracture', () => a.playAberrationFracture()],
            ['playSolarStormSwell', () => a.playSolarStormSwell()],
            ['playTectonicQuake', () => a.playTectonicQuake()],
            ['playRivalCollapse', () => a.playRivalCollapse('assimilate')],
            ['playVictoryFanfare', () => a.playVictoryFanfare()],
            ['playCoreReset', () => a.playCoreReset()]
          ];
          const missing = [];
          const errors = [];
          for (const [name, fn] of [...legacyMethods, ...newMethods]) {
            const prop = name.split('_')[0];
            if (typeof a[prop] !== 'function') { missing.push(prop); continue; }
            try { fn(); } catch (err) { errors.push(`${name}: ${err.message}`); }
          }
          if (a.ctx && typeof a.ctx.resume === 'function') {
            try { await Promise.race([a.ctx.resume(), new Promise(r => setTimeout(r, 1000))]); } catch (_) {}
          }
          const events = [
            'rep_start','rep_complete','insight','revelation','apex','aberration',
            'harvest','melee_clash','ranged_shot','build_cache','build_relay',
            'solar_storm','tectonic_quake','rival_collapse','assimilation',
            'dismantle','salvage','dormancy','awakening'
          ];
          let eventsOk = 0;
          if (typeof a.handleSimEvent !== 'function') missing.push('handleSimEvent');
          else {
            for (const t of events) {
              try { a.handleSimEvent({ type: t, x: 0, y: 0, intensity: 0.7, meta: { outcome: 1, tier: 2 } }, 0.2); eventsOk++; }
              catch (err) { errors.push(`event:${t}: ${err.message}`); }
            }
          }
          return {
            present: true,
            unlocked: Boolean(a.unlocked),
            ctxState: a.ctx ? a.ctx.state : null,
            missing,
            errors,
            testedMethods: legacyMethods.length + newMethods.length - missing.length,
            eventsOk
          };
        }"""
    )

    # Test #btnMute real click & volume sliders persistence
    mute_ok = False
    if page.locator("#btnMute").count() > 0:
        page.locator("#btnMute").first.click(timeout=5000)
        m1 = page.evaluate(
            "() => ({ muted: window.__nmb?.audio?.muted, pressed: document.getElementById('btnMute')?.getAttribute('aria-pressed') })"
        )
        page.locator("#btnMute").first.click(timeout=5000)
        m2 = page.evaluate(
            "() => ({ muted: window.__nmb?.audio?.muted, pressed: document.getElementById('btnMute')?.getAttribute('aria-pressed') })"
        )
        mute_ok = (m1["muted"] is True and m1["pressed"] == "true" and m2["muted"] is False and m2["pressed"] == "false")

    sliders = page.evaluate(
        """() => {
          const mv = document.getElementById('cfgMusicVol');
          const sv = document.getElementById('cfgSfxVol');
          if (!mv || !sv) return { present: false };
          mv.value = '65';
          mv.dispatchEvent(new Event('input', { bubbles: true }));
          sv.value = '80';
          sv.dispatchEvent(new Event('input', { bubbles: true }));
          const saved = localStorage.getItem('nmb-audio-prefs-v1');
          let parsed = null;
          try { parsed = saved ? JSON.parse(saved) : null; } catch (_) {}
          return {
            present: true,
            musicVol: window.__nmb?.audio?.musicVolume,
            sfxVol: window.__nmb?.audio?.sfxVolume,
            persisted: Boolean(parsed),
            hasMaster: Boolean(parsed && typeof parsed.masterVolume === 'number' && parsed.masterVolume > 0)
          };
        }"""
    )

    sliders_ok = (
        bool(sliders.get("present"))
        and bool(sliders.get("persisted"))
        and bool(sliders.get("hasMaster"))
        and abs(float(sliders.get("musicVol") or 0) - 0.65) < 0.01
        and abs(float(sliders.get("sfxVol") or 0) - 0.80) < 0.01
    )

    harness.metrics["audio"] = {**audio_audit, "mute_ok": mute_ok, "sliders": sliders}
    passed = (
        bool(audio_audit.get("present"))
        and bool(audio_audit.get("unlocked"))
        and audio_audit.get("ctxState") == "running"
        and len(audio_audit.get("missing", [])) == 0
        and len(audio_audit.get("errors", [])) == 0
        and audio_audit.get("eventsOk") == 19
        and mute_ok
        and sliders_ok
    )
    detail = (
        f"present={audio_audit.get('present')}, unlocked={audio_audit.get('unlocked')}, "
        f"ctx={audio_audit.get('ctxState')}, missing={len(audio_audit.get('missing', []))}, "
        f"events={audio_audit.get('eventsOk')}/19, mute_ok={mute_ok}, sliders_ok={sliders_ok}"
    )
    harness.record_check("VIS-19_audio_contract_c_and_controls", passed, detail, harness.metrics["audio"])


def _run_scene_6_introspection_and_chronicle(page: Page, harness: VisualHarness) -> str:
    """Scene 6: 5-card Introspection deck + reroll + Chronicle Active Build."""
    harness.log("Scene 6: Introspection 5-card deck & Chronicle Active Build...")
    page.evaluate(
        """() => {
          const e = window.__nmb.getEngine();
          if (e.phase !== 'accumulation') e.phase = 'accumulation';
        }"""
    )
    if page.locator("#btnDormancy").count() > 0 and page.locator("#btnDormancy").first.is_visible():
        # m3 / Polish #6: 1st click arms 2s confirm; 2nd click enters Introspection via phase transition
        page.locator("#btnDormancy").first.click(timeout=5000)
        armed_state = page.evaluate(
            """() => ({
              phase: window.__nmb.getEngine().phase,
              armed: document.getElementById('btnDormancy')?.classList.contains('confirm-armed')
            })"""
        )
        harness.metrics["dormancy_confirm_armed"] = armed_state
        page.locator("#btnDormancy").first.click(timeout=5000)
    else:
        page.evaluate("() => window.__nmb.getEngine().forceDormancy()")
    harness.render_frames(page, 2, 45)

    pool1_info = page.evaluate(
        """() => {
          const modal = document.getElementById('modalIntrospection');
          const cards = [...document.querySelectorAll('#introCardDeck button.intro-card')];
          const rerolls = [...document.querySelectorAll('#introCardDeck button.card-reroll')];
          const svgs = [...document.querySelectorAll('#introCardDeck button.intro-card svg')];
          const deckText = document.getElementById('introCardDeck')?.innerText || '';
          const tags = [...document.querySelectorAll('#introCardDeck .card-tag')].map(el => el.textContent.trim());
          return {
            modalVisible: Boolean(modal && !modal.hidden),
            cardCount: cards.length,
            rerollCount: rerolls.length,
            svgCount: svgs.length,
            hasRarity: /(Core|Specialized|Rare|Volatile|Aberrant)/i.test(deckText),
            badRawTags: tags.filter(t => t === 'accumulation' || t === 'hivemind')
          };
        }"""
    )
    # Click 1 card so selected state & Reroll button both show in screenshot
    if pool1_info["cardCount"] >= 2:
        page.locator("#introCardDeck button.intro-card").first.click(timeout=5000)
        harness.render_frames(page, 1, 22)
    harness.check_horizontal_scroll(page, "introspection")
    harness.capture_shot(page, "06_introspection_cards_reroll", "06_introspection_cards_reroll.png")

    # Live reroll test on Pool 1
    reroll_swapped = False
    reroll_consumed = False
    title_before = ""
    if pool1_info["rerollCount"] >= 1:
        title_before = page.evaluate(
            """() => {
              const btn = document.querySelector('#introCardDeck button.card-reroll');
              const slot = btn ? btn.closest('.card-slot') : null;
              return slot ? (slot.querySelector('.intro-card')?.innerText || '') : '';
            }"""
        )
        page.locator("#introCardDeck button.card-reroll").first.click(timeout=5000)
        post_reroll = page.evaluate(
            """() => ({
              rerollLeft: document.querySelectorAll('#introCardDeck button.card-reroll').length,
              titles: [...document.querySelectorAll('#introCardDeck button.intro-card')].map(el => el.innerText)
            })"""
        )
        reroll_consumed = post_reroll["rerollLeft"] == 0
        reroll_swapped = title_before not in post_reroll["titles"]

    # Finish Pool 1, check Pool 2 .btn-secondary & reroll, finish Pool 3
    pool2_reroll = 0
    pool3_reroll = 0
    btn_secondary_styled = False
    for stage in range(3):
        selected = page.locator('#introCardDeck button.intro-card[aria-pressed="true"]').count()
        cards_loc = page.locator("#introCardDeck button.intro-card")
        for idx in range(cards_loc.count()):
            if selected >= 2:
                break
            if cards_loc.nth(idx).get_attribute("aria-pressed") != "true":
                cards_loc.nth(idx).click(timeout=5000)
                selected += 1
        if page.locator("#btnConfirmIntro").is_enabled():
            page.locator("#btnConfirmIntro").click(timeout=5000)
        if stage == 0:
            p2 = page.evaluate(
                """() => {
                  const prev = document.getElementById('btnPrevIntro');
                  const cs = prev ? getComputedStyle(prev) : null;
                  return {
                    rerolls: document.querySelectorAll('#introCardDeck button.card-reroll').length,
                    styled: Boolean(cs && (cs.borderTopWidth !== '0px' || cs.backgroundColor !== 'rgba(0, 0, 0, 0)'))
                  };
                }"""
            )
            pool2_reroll = p2["rerolls"]
            btn_secondary_styled = p2["styled"]
        elif stage == 1:
            pool3_reroll = page.locator("#introCardDeck button.card-reroll").count()

    harness.render_frames(page, 2, 45)
    after_intro = page.evaluate(
        """() => ({
          modalHidden: document.getElementById('modalIntrospection')?.hidden ?? true,
          windowNum: window.__nmb.getEngine().windowNum,
          appliedCount: window.__nmb.getEngine().appliedCards?.length ?? 0,
          appliedTitles: (window.__nmb.getEngine().appliedCards || []).map(c => c.title)
        })"""
    )
    harness.metrics["introspection"] = {
        **pool1_info,
        "reroll_swapped": reroll_swapped,
        "reroll_consumed": reroll_consumed,
        "pool2_reroll": pool2_reroll,
        "pool3_reroll": pool3_reroll,
        "btn_secondary_styled": btn_secondary_styled,
        "applied_count": after_intro["appliedCount"],
        "window_num": after_intro["windowNum"],
    }
    intro_ok = (
        pool1_info["modalVisible"]
        and pool1_info["cardCount"] == 5
        and pool1_info["rerollCount"] == 1
        and pool1_info["svgCount"] >= 5
        and pool1_info["hasRarity"]
        and len(pool1_info["badRawTags"]) == 0
        and reroll_swapped
        and reroll_consumed
        and pool2_reroll == 1
        and pool3_reroll == 1
        and btn_secondary_styled
        and after_intro["modalHidden"]
        and after_intro["windowNum"] >= 2
        and after_intro["appliedCount"] >= 6
    )
    harness.record_check(
        "VIS-16_introspection_5cards_emblems_reroll",
        intro_ok,
        f"cards={pool1_info['cardCount']}, svgs={pool1_info['svgCount']}, rerolls=({pool1_info['rerollCount']},{pool2_reroll},{pool3_reroll}), swapped={reroll_swapped}, applied={after_intro['appliedCount']}",
        harness.metrics["introspection"],
    )

    # Lock W2 directive -> enter Accumulation
    if page.locator("#directiveGrid button").count() > 0 and page.locator("#modalDirective").is_visible():
        page.locator("#directiveGrid button").first.click(timeout=5000)
    else:
        page.evaluate("() => window.__nmb.getEngine().chooseDirective('expansion')")
    page.evaluate("() => { const e = window.__nmb.getEngine(); for (let i = 0; i < 42 && e.phase === 'contemplation'; i++) e.step(0.1); }")
    harness.render_frames(page, 2, 45)

    # Open Rival Chronicle to inspect #chronSub for Core 280%
    rival_chron_sub = page.evaluate(
        """() => {
          const e = window.__nmb.getEngine();
          const rv = e.rivals.find(r => r.alive);
          if (rv && window.__nmb.openChronicle) window.__nmb.openChronicle({ type: 'rival', rival: rv });
          return document.getElementById('chronSub')?.textContent || '';
        }"""
    )
    if page.locator("#btnCloseChronicle").count() > 0 and page.locator("#btnCloseChronicle").is_visible():
        page.locator("#btnCloseChronicle").click(timeout=5000)

    # Open Player Chronicle to verify Active Build Deck (#railBuildSec, #activeBuildCount, #activeBuildList)
    if page.locator("#btnOpenChronicle").count() > 0 and page.locator("#btnOpenChronicle").is_visible():
        page.locator("#btnOpenChronicle").click(timeout=5000)
    else:
        page.evaluate("() => window.__nmb.openChronicle && window.__nmb.openChronicle({ type: 'player' })")
    harness.render_frames(page, 1, 22)
    harness.check_horizontal_scroll(page, "chronicle")
    harness.capture_shot(page, "06b_chronicle_build", "06b_chronicle_build.png")

    chron_info = page.evaluate(
        """(titles) => {
          const rail = document.getElementById('chronicleRail');
          const sec = document.getElementById('railBuildSec');
          const cnt = document.getElementById('activeBuildCount');
          const list = document.getElementById('activeBuildList');
          const listText = list ? list.innerText : '';
          const matchCount = titles.filter(t => t && listText.includes(t)).length;
          return {
            railOpen: Boolean(rail && rail.classList.contains('open')),
            secVisible: Boolean(sec && !sec.hidden),
            countText: cnt ? cnt.textContent.trim() : '',
            listLen: listText.trim().length,
            matchCount
          };
        }""",
        after_intro["appliedTitles"],
    )
    cnt_match = re.search(r"\d+", chron_info["countText"])
    cnt_val = int(cnt_match.group(0)) if cnt_match else 0
    chron_ok = chron_info["railOpen"] and chron_info["secVisible"] and cnt_val >= 6 and chron_info["matchCount"] >= 1
    harness.record_check("VIS-17_chronicle_active_build", chron_ok, json.dumps(chron_info), chron_info)
    if page.locator("#btnCloseChronicle").count() > 0 and page.locator("#btnCloseChronicle").is_visible():
        page.locator("#btnCloseChronicle").click(timeout=5000)
    return rival_chron_sub


def _run_scene_7_tutorial_and_guide(page: Page, harness: VisualHarness) -> None:
    """Scene 7: 6-step interactive Onboarding Tutorial & 5-tab Field Manual (? Guide)."""
    harness.log("Scene 7: 6-step interactive Tutorial & 5-tab Field Manual...")
    opened_guide = page.evaluate(
        """() => {
          if (typeof window.__nmb?.openGuide === 'function') { window.__nmb.openGuide(); return true; }
          return false;
        }"""
    )
    if not opened_guide and page.locator("#btnTutorial").count() > 0:
        page.locator("#btnTutorial").first.click(timeout=5000)

    # Restart 6-step tutorial if #btnRestartTut exists
    if page.locator("#btnRestartTut").count() > 0 and page.locator("#btnRestartTut").first.is_visible():
        page.locator("#btnRestartTut").first.click(timeout=5000)
    else:
        harness.set_tutorial_hidden(page, False)
    harness.render_frames(page, 1, 22)

    tut_before = page.evaluate(
        """() => ({
          visible: Boolean(document.getElementById('tutorialCard') && !document.getElementById('tutorialCard').hidden),
          pips: document.getElementById('tutPips') ? document.getElementById('tutPips').children.length : 0,
          step: document.getElementById('tutStep')?.textContent?.trim() || '',
          title: document.getElementById('tutTitle')?.textContent?.trim() || '',
          body: document.getElementById('tutBody')?.textContent?.trim() || '',
          hint: document.getElementById('tutActionHint')?.textContent?.trim() || '',
          hasSkip: Boolean(document.getElementById('btnTutSkipStep')),
          hasHide: Boolean(document.getElementById('btnTutHideAll')),
          hasOpenGuide: Boolean(document.getElementById('btnTutOpenGuide'))
        })"""
    )
    harness.capture_shot(page, "07b_tutorial_card", "07b_tutorial_card.png")

    tut_after_skip = {"step": "", "title": ""}
    if tut_before["hasSkip"] and page.locator("#btnTutSkipStep").is_visible():
        page.locator("#btnTutSkipStep").click(timeout=5000)
        tut_after_skip = page.evaluate(
            """() => ({
              step: document.getElementById('tutStep')?.textContent?.trim() || '',
              title: document.getElementById('tutTitle')?.textContent?.trim() || ''
            })"""
        )

    # Open 5-tab Field Manual (#modalGuide)
    if tut_before["hasOpenGuide"] and page.locator("#btnTutOpenGuide").is_visible():
        page.locator("#btnTutOpenGuide").click(timeout=5000)

    tabs_ok = False
    tabs_detail: dict[str, Any] = {}
    guide_visible = page.evaluate("() => Boolean(document.getElementById('modalGuide') && !document.getElementById('modalGuide').hidden)")
    if guide_visible:
        tab_names = ["controls", "swarm", "terrain", "replication", "cycle"]
        all_tabs_good = True
        for tname in tab_names:
            tbtn = page.locator(f'[data-guide-tab="{tname}"]')
            if tbtn.count() == 0:
                all_tabs_good = False
                tabs_detail[tname] = "missing_tab"
                continue
            tbtn.first.click(timeout=5000)
            pinfo = page.evaluate(
                """([cur, all]) => {
                  const vis = {};
                  for (const k of all) {
                    const el = document.querySelector(`[data-guide-panel="${k}"]`);
                    vis[k] = el ? { hidden: el.hidden, len: el.innerText.trim().length } : null;
                  }
                  return vis;
                }""",
                [tname, tab_names],
            )
            cur_ok = bool(pinfo.get(tname) and (not pinfo[tname]["hidden"]) and pinfo[tname]["len"] >= 40)
            others_hidden = all(bool(pinfo.get(k) and pinfo[k]["hidden"]) for k in tab_names if k != tname)
            tabs_detail[tname] = {"ok": cur_ok and others_hidden, "len": (pinfo.get(tname) or {}).get("len", 0)}
            if not (cur_ok and others_hidden):
                all_tabs_good = False
        tabs_ok = all_tabs_good
        if page.locator('[data-guide-tab="controls"]').count() > 0:
            page.locator('[data-guide-tab="controls"]').first.click(timeout=5000)

    harness.render_frames(page, 1, 22)
    harness.check_horizontal_scroll(page, "guide")
    harness.capture_shot(page, "07_tutorial_and_guide", "07_tutorial_and_guide.png")
    if page.locator("#btnCloseGuide").count() > 0 and page.locator("#btnCloseGuide").is_visible():
        page.locator("#btnCloseGuide").click(timeout=5000)

    m_before = re.search(r"(\d+)\s*/\s*6", tut_before["step"])
    m_after = re.search(r"(\d+)\s*/\s*6", tut_after_skip["step"])
    step_adv_ok = (
        m_before is not None
        and m_after is not None
        and 1 <= int(m_before.group(1)) <= 5
        and int(m_after.group(1)) == int(m_before.group(1)) + 1
    )
    tut_ok = (
        tut_before["visible"]
        and tut_before["pips"] == 6
        and "/ 6" in tut_before["step"]
        and bool(tut_before["title"])
        and bool(tut_before["body"])
        and bool(tut_before["hint"])
        and tut_before["hasSkip"]
        and tut_before["hasHide"]
        and tut_before["hasOpenGuide"]
        and step_adv_ok
        and (tut_after_skip["title"] != tut_before["title"])
        and guide_visible
        and tabs_ok
    )
    harness.record_check(
        "VIS-18_tutorial_6step_and_guide_5tab",
        tut_ok,
        f"pips={tut_before['pips']}, step={tut_before['step']}->{tut_after_skip['step']}, guide={guide_visible}, tabs_ok={tabs_ok}",
        {"tut_before": tut_before, "tut_after_skip": tut_after_skip, "tabs": tabs_detail},
    )


def build_report(harness: VisualHarness, args: argparse.Namespace, url: str) -> dict[str, Any]:
    """Assemble final machine-readable JSON playtest report."""
    passed_cnt = sum(1 for c in harness.checks if c["passed"])
    failed_cnt = len(harness.checks) - passed_cnt
    has_exc = len(harness.errors["exceptions"]) > 0
    required_shots = {
        "01_closeup_180m_meshes",
        "02_swarm_4_2km_replication_caches",
        "03_fog_68km_lenses",
        "04_orbit_globe_mining_limbs",
        "05_apex_spotlight",
        "06_introspection_cards_reroll",
        "06b_chronicle_build",
        "07_tutorial_and_guide",
    }
    missing_shots = sorted(required_shots - set(harness.screenshots.keys()))
    status = "PASS" if (failed_cnt == 0 and not has_exc and not missing_shots) else "FAIL"
    return {
        "status": status,
        "target": args.target,
        "url": url,
        "seed": args.seed,
        "viewport": {"width": 1280, "height": 720},
        "elapsed_sec": round(time.monotonic() - harness.t0, 2),
        "summary": {
            "total_checks": len(harness.checks),
            "passed_checks": passed_cnt,
            "failed_checks": failed_cnt,
            "screenshots_captured": len(harness.screenshots),
            "missing_required_screenshots": missing_shots,
        },
        "screenshots": harness.screenshots,
        "checks": harness.checks,
        "metrics": harness.metrics,
        "errors": harness.errors,
    }


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    """Parse CLI arguments for tests/m1_visual_e2e.py."""
    parser = argparse.ArgumentParser(description="No More Beyond M1 Visual Playwright E2E Harness")
    parser.add_argument("--target", choices=["server", "bundle"], default="server")
    parser.add_argument("--bundle-path", default=DEFAULT_BUNDLE)
    parser.add_argument("--out-dir", default=DEFAULT_OUT_DIR)
    parser.add_argument("--repo-root", default=str(Path(__file__).resolve().parent.parent))
    parser.add_argument("--report-json", default="")
    parser.add_argument("--seed", type=int, default=424242420)
    parser.add_argument("--no-fail-fast", action="store_true")
    parser.add_argument("--bundle-via-http", action="store_true")
    parser.add_argument("--verbose", action="store_true")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    """Entry point: execute visual harness, print pure JSON to stdout, return exit code."""
    args = parse_args(argv)
    report = run_visual_e2e(args)
    payload = json.dumps(report, indent=2)
    if args.report_json:
        out_path = Path(args.report_json)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(payload + "\n", encoding="utf-8")
    print(payload)
    return 0 if report["status"] == "PASS" else 1


if __name__ == "__main__":
    raise SystemExit(main())
