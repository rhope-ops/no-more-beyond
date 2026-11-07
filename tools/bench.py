#!/usr/bin/env python3
"""Run the in-game benchmark headlessly and save the results.

  python3 tools/bench.py [scenario] [--off FLAG] [--label NAME]
  python3 tools/bench.py layers --label layers
  python3 tools/bench.py swp-4000 --nodes all --label t25b-nodes   (every permanent node owned)
  python3 tools/bench.py bmr-4000 --pickups 384 --label nvn-load

Serves the repo locally, opens index.html#bench in headless Chromium
(Playwright, software WebGL via SwiftShader), waits for window.NMB_BENCH and
writes bench/results/<label>.json.

Headless software rendering is far slower than a real GPU. Use these numbers
to compare code changes against each other on the same machine, never as
player-device FPS. For real-device numbers, open index.html#bench in Chrome.
"""
import argparse
import functools
import http.server
import json
import sys
import threading
from datetime import datetime
from pathlib import Path

from playwright.sync_api import sync_playwright
from equiv_scenarios import BROWSER_ARGS

ROOT = Path(__file__).resolve().parent.parent


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass
    handler = functools.partial(Quiet, directory=str(ROOT))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('scenario',nargs='?',default='')
    parser.add_argument('--label')
    parser.add_argument('--pickups',type=int,choices=range(1,385),metavar='1..384',help='Diagnostic sustained NVN field; ages frozen across shimmer stages, fuel full')
    parser.add_argument('--off', choices=['hudfx','hud','floor','c','chrono','artillery'], help='Hide one presentation layer; use scenario layers for the full pass')
    parser.add_argument('--jobs',type=int,choices=[1],default=1,help='Browser jobs; deliberately serial')
    parser.add_argument('--nodes',choices=['all'],help='Own every permanent node for the run (capstones and node effects active); diagnostic, compare only with another --nodes all run')
    options=parser.parse_args();scenario=options.scenario;label=options.label
    srv = serve()
    url = f"http://127.0.0.1:{srv.server_address[1]}/index.html#bench" + (f"={scenario}" if scenario else "")
    if options.off:
        url += '&off=' + options.off
    if options.nodes:
        url += '&nodes=' + options.nodes
    if options.pickups:
        url += '&pickups=' + str(options.pickups)
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=[*BROWSER_ARGS, "--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        page.wait_for_function("window.NMB_BENCH", timeout=600_000, polling=1000)
        data = page.evaluate("window.NMB_BENCH")
        browser.close()
    srv.shutdown()
    data["meta"]["harness"] = "headless Chromium + SwiftShader (relative comparisons only)"
    data["meta"]["pageErrors"] = errors
    out = ROOT / "bench" / "results" / f"{label or datetime.now().strftime('%Y%m%d-%H%M')}-v{data['meta']['version']}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(data, indent=1) + "\n")
    for r in data.get("attempts", data["results"]):
        print(f"{r['id']:<13} attempt {r.get('attempt', 1)} {r.get('status', 'UNASSESSED')} {r['avgFps']:>6} fps  p95 {r['p95Ms']:>7} ms  p99 {r['p99Ms']:>7} ms  "
              f"worst {r['worstMs']:>7} ms (callback {r.get('worstCallbackMs', 0):.2f} ms)  sim {r['simMs']:>6} ms  draw {r['drawMs']:>6} ms  {r['probes']} probes  {r['renderer']} {r['quality']}%  GPU {r.get('gpuMs')} ms")
        cadence = r.get("refreshIntervalPct")
        if cadence:
            print(f"  refresh ~{r['refreshHz']:.1f} Hz; 1/2/3+ intervals "
                  f"{cadence['one']:.1f}/{cadence['two']:.1f}/{cadence['threePlus']:.1f}%")
    if errors:
        print(f"{len(errors)} page error(s); first: {errors[0][:200]}")
    print("saved", out.relative_to(ROOT))


if __name__ == "__main__":
    main()
