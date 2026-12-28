"""Pictures of new ships beside the fleet (previews/westerlund/own-ships.html). TEMPORARY, not a check: only a manual run draws, and then it stops the job on purpose, so that the other tests do not run for a picture."""
import base64
import functools
import http.server
import json
import os
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

# the length of each ship of today in metres (lean() in new-*.js and roles-exu.js): the frame must show the same
LONG = {"Communion of Equals": 2822, "Second Wind": 432, "Lamplighter": 18, "Zero Hours": 19, "Eukelade": 406, "Monitor 31": 159, "Jackal": 160,
        "First Mother (Antigravity)": 2758, "Peer Guard (Antigravity)": 19, "Blind Eye (Antigravity)": 479, "Monitor 31 (Antigravity)": 165}
# the rows of the frame, and how many new ships stand at the top of each: every one of them gets a picture from near
ROWS = {"mother": 1, "fighter": 1, "jammer": 1, "minds": 2, "union": 2, "works": 2, "heavy": 3, "reach": 2, "small": 5, "feeder": 1, "middle": 3,
        "mother2": 1, "fighter2": 1, "jammer2": 2, "gun2": 2, "tall2": 2, "small2": 3, "small3": 3}
DRAW = """async ([r, v, n]) => { window.row ??= {}; const o = row[r] ??= await own.open(r); o.size(1440, 810); o.place(v, n); await o.sharp(n); o.draw(); o.draw();
  return [document.getElementById('gl').toDataURL('image/jpeg', .88).split(',')[1], JSON.stringify(o.tags(1440, 810))]; }"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] pictures of new ships: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        for r, new in ROWS.items():
            p = b.new_page(viewport={"width": 640, "height": 360})
            p.set_default_timeout(240_000)
            p.on("pageerror", lambda e: print("own Error page", str(e)[:900], flush=True))
            p.on("console", lambda e: print("own console", e.text[:900], flush=True) if e.type == "error" else None)
            try:
                p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/own-ships.html?hold")
                p.wait_for_function("window.own")
                for v, n in [("side", 0), ("front", 0)] + [("near", i) for i in range(new)]:
                    data, tags = p.evaluate(DRAW, [r, v, n])
                    for t in json.loads(tags):
                        if v == "side" and abs(t["len"] - LONG.get(t["name"], t["len"])) > max(1, t["len"] * .01):
                            print("own Error length", t["name"], t["len"], flush=True)
                    print(f"@@{r}-{v}{n}.jpg {tags}")
                    for j in range(0, len(data), 3000):
                        print(data[j:j + 3000])
                    print("@@END", flush=True)
            except Exception as e:  # the other rows still count
                print("own Error", str(e)[:900], flush=True)
            p.close()
        b.close()
    srv.shutdown()
    print("the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
