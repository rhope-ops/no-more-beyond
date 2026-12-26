"""Draws the throwaway fight films (previews/westerlund/fight-films) in a headless browser. Not a check of the game.

Usage: python3 tests/aa_fight_films_visual_e2e.py [--target server|bundle] [--out-dir DIR]

Only a manual run (workflow_dispatch) draws: it takes one row of fight-films/plan.json (run number modulo the number of
rows) and prints the pictures or the video as base64 lines. Then it stops the job on purpose with exit code 3, because
the other browser tests are not part of a film run. Every other run prints SKIP and exits 0.
"""
import argparse
import functools
import http.server
import json
import os
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def dump(name, data):
    print(f"@@{name}")
    for i in range(0, len(data), 3000):
        print(data[i:i + 3000])
    print("@@END", flush=True)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", choices=["server", "bundle"], default="server")
    ap.add_argument("--out-dir", default="")
    ap.parse_args(argv)
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] fight films: only a manual run draws them")
        return 0
    from playwright.sync_api import sync_playwright

    plan = json.loads((ROOT / "previews/westerlund/fight-films/plan.json").read_text())
    row = plan["rows"][int(os.environ["GITHUB_RUN_NUMBER"]) % len(plan["rows"])]
    print("westerlund film row", json.dumps(row), flush=True)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        b = launch(pw.chromium, "--js-flags=--max-old-space-size=6144")
        p = b.new_page(viewport={"width": 1280, "height": 720})
        p.set_default_timeout(1100000)
        p.on("pageerror", lambda e: print("westerlund Error page", str(e)[:600], flush=True))
        p.on("console", lambda m: print("westerlund Error console", m.text[:600], flush=True) if m.type == "error" else None)
        p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/fight-films/page.html?w={row.get('w', 1280)}")
        p.wait_for_function("() => window.films")
        for name, at in row["films"].items():
            t0 = time.monotonic()
            try:
                info = p.evaluate("(n) => films.open(n)", name)
                print("westerlund film", name, "opened in", round(time.monotonic() - t0), "s", info["length"], flush=True)
                if info["note"]:
                    print("westerlund note", info["note"][:2900], flush=True)
                if "stills" in at:
                    for t in at["stills"]:
                        t1 = time.monotonic()
                        data = p.evaluate("(t) => films.still(t)", t)
                        print("westerlund still", name, t, round(time.monotonic() - t1, 1), "s", flush=True)
                        dump(f"{name}-{t}.jpg", data)
                if "video" in at:
                    a, e, step = at["video"][0], at["video"][1], 24
                    for i in range(a, e, step):
                        t1 = time.monotonic()
                        got = p.evaluate("([a, b, f, r]) => films.video(a, b, f, r)", [i, min(e, i + step), plan["fps"], plan["rate"]])
                        print("westerlund video", name, i, round(time.monotonic() - t1, 1), "s", flush=True)
                        for j, data in enumerate(got):
                            dump(f"{name}-v{i + j:04d}", data)
            except Exception as x:  # a film that fails must not stop the next one
                print("westerlund Error film", name, str(x)[:900], flush=True)
        b.close()
    print("westerlund film run: the job stops here on purpose, the other tests did not run")
    return 3


if __name__ == "__main__":
    sys.exit(main())
