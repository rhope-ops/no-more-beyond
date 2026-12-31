"""Opens the shipyard from its sources in this repository (previews/westerlund/index.html) once in a real browser, with the real three.js. TEMPORARY: only a manual run, and it stops the job on purpose.
The marks in it are invented, and the database is a small stand-in in the page. The music and the sounds are not in the repository, so nothing tests them here."""
import base64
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

SOURCE = ROOT / "previews" / "westerlund"
OLD = 1798600000000  # a time before the new films
MARKS = {
    "el-scales-c3": {"r": "m", "rt": OLD, "n": "Test note about the rock", "nt": OLD, "q": "2", "qt": OLD},
    "el-scales-l2": {"r": "y", "rt": OLD, "n": "", "nt": 0, "q": "3", "qt": OLD},
    "el-surge-l1": {"r": "m", "rt": OLD, "n": "Test note about the cannon", "nt": OLD, "q": "", "qt": 0},
    "el-surge-a2": {"r": "n", "rt": OLD, "n": "", "nt": 0, "q": "", "qt": 0},
}
DB = """(() => { const M = new Map(Object.entries(%s)); window.testDb = M; const one = (id) => ({ id, exists: M.has(id), data: () => structuredClone(M.get(id)) });
  const doc = (p) => { const id = p.split('/').pop(); return { id, get: async () => one(id), set: async (d) => { M.set(id, structuredClone(d)); } }; };
  const list = { get: async () => ({ docs: [...M.keys()].map(one), metadata: {} }) }; list.limit = list.where = list.orderBy = () => list; list.doc = (id) => doc(id);
  const api = { collection: () => list, doc }; window.claude = { use: async (n) => (n === 'db' ? api : null) }; })();""" % json.dumps(MARKS)
FILM = """async ([name, group]) => { const s = wl.show; await s.open(group); const i = name.lastIndexOf('-'); s.e = s.list.find((x) => x.id === name.slice(0, i)); if (!s.e) throw new Error('no film ' + s.list.map((x) => x.id)); s.id = null; s.build(); return [...document.querySelectorAll('#show .cell')].map((c) => c.dataset.key); }"""
PLAY = """async ([id]) => { const s = wl.show, frame = s.frame; s.frame = () => {}; s.play = true; s.id = id; await s.one(); const v = s.view; if (!v) throw new Error('the film did not start'); const n = Math.ceil(v.loop * 2); let lit = 0; const pics = [], k = document.createElement('canvas'); k.width = 480; k.height = 270; const g = k.getContext('2d');
  for (let i = 0; i < n; i++) { v.step(i / 2, 1 / 30); s.draw(v, 480, 270, 1); g.drawImage(s.R.domElement, 0, 0, 480, 270); const d = g.getImageData(0, 0, 480, 270).data; let sum = 0; for (let j = 0; j < d.length; j += 64) sum += d[j] + d[j + 1] + d[j + 2]; if (sum > 2000) lit++; if (i % 6 === 2) pics.push(k.toDataURL('image/jpeg', .85).split(',')[1]); }
  s.frame = frame; return [v.loop, n, lit, pics]; }"""


class Page(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        p = path.split("?")[0].lstrip("/") or "index.html"
        return str(SOURCE / p)

    def log_message(self, *args):
        pass


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] the shipyard from its sources: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Page)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    faults = []

    def pic(name, data):
        print(f"@@{name}.jpg")
        for j in range(0, len(data), 3000):
            print(data[j:j + 3000])
        print("@@END", flush=True)

    with sync_playwright() as pw:
        b = launch(pw.chromium, "--js-flags=--max-old-space-size=4096", "--autoplay-policy=no-user-gesture-required", headless=True)
        p = b.new_page(viewport={"width": 1366, "height": 768})
        p.set_default_timeout(120_000)
        p.on("pageerror", lambda e: (faults.append(str(e)), print("page FAULT error", str(e)[:1200], flush=True)))
        p.on("console", lambda e: (faults.append(e.text), print("page FAULT console", e.text[:1200], flush=True)) if e.type == "error" and "Failed to load resource" not in e.text else None)
        p.on("response", lambda r: (faults.append(r.url), print("page FAULT", r.status, r.url, flush=True)) if r.status >= 400 and "favicon" not in r.url and "/audio/" not in r.url else None)
        p.add_init_script(DB)

        def check(name, run):
            t = time.time()
            try:
                r = run()
                ok = r is not False and (not isinstance(r, tuple) or bool(r[0]))
                print(f"page {'PASS' if ok else 'FAULT'} {name}: {r if not isinstance(r, tuple) else r[1:]} ({time.time() - t:.0f} s)", flush=True)
                if not ok:
                    faults.append(name)
            except Exception as e:  # the other checks still count
                faults.append(name)
                print(f"page FAULT {name}: {str(e)[:900]}", flush=True)

        def shot(name):
            pic(name, base64.b64encode(p.screenshot(type="jpeg", quality=80, timeout=120_000)).decode())

        def load():
            p.goto(f"http://127.0.0.1:{srv.server_address[1]}/")
            p.wait_for_function("window.wl?.show && document.querySelectorAll('#fleets button').length > 5")
            p.wait_for_function("wl.shown?.length > 0", timeout=240_000)
            p.wait_for_timeout(4000)
            shot("page-1-ships")
            return p.evaluate("[document.querySelectorAll('#fleets button').length, wl.shown.length, document.querySelector('#saved').textContent]")
        check("the page loads and shows ships", load)

        def fleets():
            out = []
            for f in ("f2-nmb", "f2-gfd", "f2-jsn"):
                p.click(f"#fleets button[data-f='{f}']")
                p.wait_for_timeout(1500)
                p.wait_for_function("wl.shown?.length > 0 && !document.querySelector('#load')?.offsetParent", timeout=240_000)
                out.append(p.evaluate("[wl.S.f, wl.shown.length, document.querySelectorAll('#grid .cell').length]"))
            shot("page-2-fleet")
            return (len({o[0] for o in out}) == 3 and all(o[1] > 0 for o in out), out)
        check("the list of the factions works", fleets)

        def pending():
            p.click("#tabs button[data-tab='pending']")
            p.wait_for_timeout(3000)
            text = p.inner_text("#pending")
            shot("page-3-pending")
            return (len(text) > 200, len(text), text[:160].replace("\n", " | "))
        check("Pending Approval opens", pending)

        for tab in ("now", "hulls", "structures", "world", "interface"):
            def one(tab=tab):
                p.click(f"#tabs button[data-tab='{tab}']")
                p.wait_for_timeout(2500)
                n = p.evaluate("document.querySelector('main').innerText.length")
                return (n > 100, n)
            check(f"tab {tab}", one)

        def old_mark():
            keys = p.evaluate(FILM, ["rocks-c1", "archive"])
            p.wait_for_timeout(2500)
            t = p.inner_text("#show .cell[data-key='el-rocks-c1']")
            shot("page-4-archive")
            return ("Your old answer: Maybe, finish 2" in t, keys, t.replace("\n", " | "))
        check("the rock film is in the archive with the old mark", old_mark)

        def new_film():
            keys = p.evaluate(FILM, ["scales-c3", "combat"])
            p.wait_for_timeout(3000)
            q = "#show .cell[data-key='el-scales-c3'] .rate button[data-r]"
            down = lambda k: p.evaluate("(k) => [...document.querySelectorAll(`#show .rate[data-key='${k}'] button`)].filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent)", k)
            before, other = down("el-scales-c3"), down("el-scales-l2")
            p.click(q + "[data-r='y']")
            p.wait_for_timeout(4000)
            shot("page-5-scales")
            db = p.evaluate("[testDb.get('el-scales-c3')?.r, testDb.get('el-rocks-c1')?.r, testDb.get('el-rocks-c1')?.n, testDb.size]")
            return (before == [] and db[:3] == ["y", "m", "Test note about the rock"] and "3" in other, keys, before, other, down("el-scales-c3"), db)
        check("the new film has no old mark, a new Yes is kept, the old mark goes to the rock film", new_film)

        for film, tab in (("surge-l1", "combat"), ("scales-c3", "combat"), ("rocks-c1", "archive")):
            def play(film=film, tab=tab):
                p.evaluate(FILM, [film, tab])
                loop, n, lit, pics = p.evaluate(PLAY, [film.split("-")[1]])
                for i, d in enumerate(pics):
                    pic(f"page-film-{film}-{i:02d}", d)
                return (lit > n * .8, f"{loop} s, {n} pictures, {lit} with light in them")
            p.set_default_timeout(400_000)
            check(f"film {film} plays through", play)

        def button():
            p.evaluate(FILM, ["surge-l1", "combat"])
            p.wait_for_timeout(1500)
            p.click("#show .cell[data-key='el-surge-l1'] button.pic")
            p.wait_for_selector("#show .showcard h3")
            p.wait_for_function("wl.show.view && wl.show.t > .3", timeout=240_000)
            shot("page-7-film")
            return p.evaluate("[document.querySelector('#show .showcard h3').textContent, wl.show.t]")
        check("a click on the picture opens the film and it runs", button)
        b.close()
    srv.shutdown()
    print(f"page {'ALL GOOD' if not faults else 'FAULTS'} {len(faults)}")
    print("the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
