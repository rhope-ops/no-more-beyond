"""Pictures of films of the show room (previews/westerlund/index.html) at given seconds. TEMPORARY, not a check: only a manual run draws, and then it stops the job on purpose, so that the other tests do not run for a picture."""
import functools
import http.server
import os
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

STOP = time.time() + float(os.environ.get("FILM_MINUTES", "15")) * 60  # the job ends after 20 minutes
PICK = ["scales-c3"]  # the films of this run
GROUP = {"rocks-c1": "archive"}
# film: [(second, zoom, turn to the side, turn up)] at 1280 x 720
STILLS = {
    "surge-l1": [(1.5, 1, 0, 0), (3.2, 1, 0, 0), (4.0, 1, 0, 0), (4.9, 1, 0, 0), (5.7, 1, 0, 0), (6.6, 1, 0, 0), (8.0, 1, 0, 0), (9.4, 1, 0, 0), (11.0, 1, 0, 0), (3.2, .5, 0, 0), (4.4, .7, 0, 0), (11.0, .5, 0, 0), (13.0, .7, .15, 0)],
    "scales-c3": [(.3, 1, 0, 0), (1.1, 1, 0, 0), (1.25, 1, 0, 0), (1.98, 1, 0, 0), (2.6, 1, 0, 0), (4.7, 1, 0, 0), (6.0, 1, 0, 0), (9.2, 1, 0, 0), (12.6, 1, 0, 0), (3.6, 1, 0, 0), (2.6, .45, 0, 0), (4.7, .45, 0, 0), (9.2, .5, -.2, 0), (12.6, .5, 0, 0), (3.6, .35, 0, 0), (6.0, .4, 0, 0), (8.2, .5, -.35, 0), (12.6, .3, .1, 0)],
    "rocks-c1": [(.5, 1, 0, 0), (2.5, 1, 0, 0), (4.0, 1, 0, 0), (5.2, 1, 0, 0), (6.0, 1, 0, 0), (7.1, 1, 0, 0), (9.0, 1, 0, 0), (11.0, 1, 0, 0), (14.0, 1, 0, 0)],
}
# film: pictures in one second for a clip at 960 x 540
CLIPS = {"surge-l1": 15, "scales-c3": 15}
OPEN = """async ([name, group]) => { const s = wl.show; wl.go?.(group); s.pictures = false; const g = s.grid; s.grid = () => {}; await s.open(group); s.frame = () => {}; s.grid = g;
  const i = name.lastIndexOf('-'), e = s.list.find((x) => x.id === name.slice(0, i)); if (!e) throw new Error('no film: ' + s.list.map((x) => x.id)); s.e = e; s.play = true; s.id = null; s.build(); s.id = name.slice(i + 1); await s.one(); const v = s.view; v.step(0, 0); return [v.loop, v.still]; }"""
DRAW = """async ([t, W, H, zoom, yaw, pit, q]) => { const s = wl.show, v = s.view, a = performance.now(); v.zoom?.(zoom); v.drag?.(-yaw / 4, -pit / 3); for (let i = 6; i >= 0; i--) v.step(Math.max(0, t - i / 30), 1 / 30); s.draw(v, W, H, 1);
  const u = s.R.domElement.toDataURL('image/jpeg', q).split(',')[1]; v.drag?.(yaw / 4, pit / 3); v.zoom?.(1 / zoom); return [u, Math.round(performance.now() - a)]; }"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def show(name, data):
    print(f"@@{name}.jpg")
    for j in range(0, len(data), 3000):
        print(data[j:j + 3000])
    print("@@END", flush=True)


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] pictures of films: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        b = launch(pw.chromium, "--js-flags=--max-old-space-size=4096", headless=True)
        pages = {}
        for film in PICK:
            p = b.new_page(viewport={"width": 1280, "height": 720})
            p.set_default_timeout(400_000)
            p.on("pageerror", lambda e: print("film Error page", str(e)[:1500], flush=True))
            p.on("console", lambda e: print("film console", e.text[:1500], flush=True) if e.type == "error" else None)
            try:
                p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/index.html")
                p.wait_for_function("window.wl?.show")
                t0 = time.time()
                loop, still = p.evaluate(OPEN, [film, GROUP.get(film, "combat")])
                print(f"film {film} loop {loop} still {still} open {time.time() - t0:.0f} s", flush=True)
                for n, (t, zoom, yaw, pit) in enumerate(STILLS[film]):
                    data, ms = p.evaluate(DRAW, [t, 1280, 720, zoom, yaw, pit, .9])
                    print(f"film {film} second {t} zoom {zoom} {ms} ms", flush=True)
                    show(f"{film}-still{n:02d}-{t:05.2f}", data)
                pages[film] = (p, loop)
            except Exception as e:  # the other films still count
                print("film Error", film, str(e)[:1500], flush=True)
        # the clips: first one picture of each three, then the rest, so that a short time still gives a whole film
        for step in range(3):
            for film, (p, loop) in pages.items():
                fps = CLIPS.get(film, 0)
                for i in range(step, int(loop * fps), 3):
                    if time.time() > STOP:
                        print("film time is over", film, step, i, flush=True)
                        break
                    data, ms = p.evaluate(DRAW, [i / fps, 960, 540, 1, 0, 0, .86])
                    show(f"{film}-clip{i:04d}", data)
        b.close()
    srv.shutdown()
    print("the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
