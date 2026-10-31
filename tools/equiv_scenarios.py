#!/usr/bin/env python3
"""Deterministic consolidation coverage, reusing equiv.py's seeded clock and RNG setup.

python3 tools/equiv_scenarios.py [--ref REF] [--scenario NAME] [--json PATH] [--fast] [--jobs 4]
Each scenario runs twice in fresh isolated contexts by default. Errors, instability or reference drift fail.
The same injected scenarios run against both trees, even if REF predates this file.
"""
import argparse
import asyncio
import hashlib
import http.server
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import time

from equiv import INIT

ROOT = Path(__file__).resolve().parent.parent
FIXTURES = ROOT / "tests/scenarios"
SCENARIOS = ("saves", "skills", "bosses", "finale", "cards", "ovr", "draw")
# Native new Date() ignores a replaced Date.now(). RecordRun uses the constructor.
FROZEN_DATE = """(() => {
  const NativeDate = Date;
  window.Date = class extends NativeDate {
    constructor(...args) { super(...(args.length ? args : [NativeDate.now()])); }
  };
})()"""


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, allow_nan=False).encode()).hexdigest()[:16]


def first_difference(before, after):
    for i in range(max(len(before), len(after))):
        a = before[i] if i < len(before) else None
        b = after[i] if i < len(after) else None
        if a != b:
            return {"phase": (b or a)["label"], "before": a, "after": b}
    return None


class Server:
    """One server per tree, shared by all isolated browser contexts."""
    def __init__(self, root):
        import functools
        import threading
        class Quiet(http.server.SimpleHTTPRequestHandler):
            def log_message(self, *args): pass
        class QuietServer(http.server.ThreadingHTTPServer):
            request_queue_size = 64
            def handle_error(self, request, client_address):
                if not isinstance(sys.exception(), (BrokenPipeError, ConnectionResetError)):
                    super().handle_error(request, client_address)
        self.server = QuietServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(root)))
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
    def __enter__(self):
        self.thread.start()
        return f"http://127.0.0.1:{self.server.server_address[1]}"
    def __exit__(self, *args):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join()


BROWSER_ARGS = ["--mute-audio", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]


async def evaluate(browser, url, script, *, init=None, viewport=None):
    """A fresh context per observation: storage, RNG and module state never leak."""
    context = await browser.new_context(viewport=viewport or {"width": 640, "height": 360})
    errors = []
    try:
        page = await context.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        await page.add_init_script(init or INIT + ";\n" + FROZEN_DATE + ";")
        await page.goto(url + "/index.html", wait_until="load", timeout=120_000)
        await page.wait_for_function("typeof start==='function' && document.readyState==='complete'", timeout=120_000)
        await page.wait_for_function("(typeof relicReady==='undefined'||relicReady)&&(typeof siegeArtReady==='undefined'||siegeArtReady)", timeout=120_000)
        await page.wait_for_timeout(500)
        phases = await page.evaluate(script)
        # Let queued asynchronous errors arrive before recording success.
        await page.wait_for_timeout(20)
        return {"phases": phases, "errors": errors, "digest": digest(phases)}
    except Exception as error:
        return {"phases": [], "errors": errors + [str(error)], "digest": None}
    finally:
        await context.close()


def scenario_script(name):
    return "() => {\n" + (FIXTURES / "common.js").read_text() + "\n" + (FIXTURES / (name + ".js")).read_text() + "\nreturn phases;\n}"


async def observation(root, name):
    from playwright.async_api import async_playwright
    with Server(root) as url:
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(args=BROWSER_ARGS)
            try:
                return await evaluate(browser, url, scenario_script(name))
            finally:
                await browser.close()


def run_scenario(root, name):
    """Compatibility entry point for the existing scratch-copy mutation proof."""
    return asyncio.run(observation(root, name))


def stable_run(root, name):
    first, repeat = run_scenario(root, name), run_scenario(root, name)
    return combine(first, repeat)


def combine(first, repeat):
    return {"digest": first["digest"], "repeatDigest": repeat["digest"] if repeat else None,
            "stable": first == repeat and not first["errors"] if repeat else None,
            "ok": not first["errors"] and (repeat is None or first == repeat),
            "errors": first["errors"] + (repeat["errors"] if repeat else []), "phases": first["phases"],
            "instability": first_difference(first["phases"], repeat["phases"]) if repeat else None}


async def parallel_suite(trees, names, jobs=4, fast=False):
    from contextlib import ExitStack
    from playwright.async_api import async_playwright
    semaphore = asyncio.Semaphore(jobs)
    evidence = {label: {} for label in trees}
    with ExitStack() as stack:
        urls = {label: stack.enter_context(Server(root)) for label, root in trees.items()}
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(args=BROWSER_ARGS)
            async def one(label, name):
                async with semaphore:
                    started = time.monotonic()
                    first = await evaluate(browser, urls[label], scenario_script(name))
                    repeat = None if fast else await evaluate(browser, urls[label], scenario_script(name))
                    result = combine(first, repeat)
                    result["seconds"] = round(time.monotonic() - started, 3)
                    evidence[label][name] = result
                    status = "STABLE" if result["stable"] else "OK (stability skipped)" if result["ok"] else "FAIL"
                    print(f"{label} {name}: {result['digest']} / {result['repeatDigest']} {status} ({result['seconds']:.2f}s)", flush=True)
                    for error in result["errors"]: print(f"  ERROR: {error}", file=sys.stderr)
            try:
                await asyncio.gather(*(one(label, name) for name in names for label in trees))
            finally:
                await browser.close()
    return evidence


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ref")
    parser.add_argument("--scenario", choices=SCENARIOS)
    parser.add_argument("--json", type=Path)
    parser.add_argument("--fast", action="store_true", help="One observation per tree; skips stability proof")
    parser.add_argument("--jobs", type=int, default=4, choices=range(1, 17))
    args = parser.parse_args()
    names = (args.scenario,) if args.scenario else SCENARIOS
    started = time.monotonic()
    from contextlib import ExitStack
    with ExitStack() as stack:
        trees = {"working": ROOT}
        if args.ref:
            tmp = stack.enter_context(tempfile.TemporaryDirectory(prefix="nmb-scenarios-"))
            subprocess.run(["git", "-C", str(ROOT), "worktree", "add", "-q", "--detach", tmp, args.ref], check=True)
            stack.callback(subprocess.run, ["git", "-C", str(ROOT), "worktree", "remove", "--force", tmp], check=True)
            trees["reference"] = Path(tmp)
        evidence = asyncio.run(asyncio.wait_for(parallel_suite(trees, names, args.jobs, args.fast), 570))
    failed = any(not r["ok"] for label in evidence.values() for r in label.values())
    if args.ref:
        for name in names:
            a, b = evidence["reference"][name], evidence["working"][name]
            diff = first_difference(a["phases"], b["phases"])
            if not a["ok"] or diff or a["digest"] != b["digest"]:
                failed = True
                print(f"DIFFERENT {name}: first phase {(diff or {}).get('phase', 'error')}", file=sys.stderr)
    evidence["fast"] = args.fast
    evidence["jobs"] = args.jobs
    evidence["seconds"] = round(time.monotonic() - started, 3)
    evidence["ok"] = not failed
    if args.json:
        args.json.parent.mkdir(parents=True, exist_ok=True)
        args.json.write_text(json.dumps(evidence, indent=2, allow_nan=False) + "\n")
    print(f"{'FAIL' if failed else 'EQUIVALENT' if args.ref else 'STABLE'} ({evidence['seconds']:.2f}s)")
    return int(failed)


if __name__ == "__main__":
    sys.exit(main())
