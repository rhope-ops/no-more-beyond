#!/usr/bin/env python3
"""Print which definition of each global function is live after all layers install.

  python3 tools/live_fn.py name [name ...] [--full]

For each name, prints the first 300 characters (or all, with --full) of the
function the game actually calls at runtime. Used during consolidation to see
through wrapper chains.
"""
import functools
import http.server
import json
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def main():
    names = [a for a in sys.argv[1:] if not a.startswith("--")]
    full = "--full" in sys.argv

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = b.new_page(viewport={"width": 400, "height": 225})
        pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html")
        pg.wait_for_function("typeof start==='function' && document.readyState==='complete'", timeout=120_000)
        out = pg.evaluate("names => names.map(n => { try { const f = (0, eval)(n); return [n, typeof f === 'function' ? f.toString() : JSON.stringify(f)]; } catch (e) { return [n, 'ERROR ' + e.message]; } })", names)
        b.close()
    srv.shutdown()
    for n, src in out:
        print("=====", n, f"({len(src or '')} chars)")
        print(src if full else (src or "")[:300])


if __name__ == "__main__":
    main()
