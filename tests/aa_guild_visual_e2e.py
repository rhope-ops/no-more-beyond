"""The pictures of the Guild station, and its page with them. TEMPORARY, not a check: only a manual run draws, and it stops the job on purpose.

It draws previews/westerlund/guild-scenes.js in a browser, stores the files in the working copy, plays the page and prints all of them into the log as base64.
Only what is still missing is drawn: the pictures, the deck, a sheet for each ship that comes and goes, a film for each repair. All of it takes longer than one job may, so each run starts at another part (by its number) and stops in time.
"""
import base64
import functools
import http.server
import json
import os
import re
import subprocess
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

HERE = ROOT / "previews/westerlund"
HEAD = "// Made by tests/aa_guild_visual_e2e.py from guild-scenes.js: each stored picture, its camera, the points of its marks and the ships that come and go on it. Do not change it by hand\nexport const SHOTS = "
SHOTS = [("berth", [], True), ("yard", ["own"], False), ("office", ["own"], False)]
HURT = ["guns", "cells", "sensor", "rads"]
SHIPS = ["own", "aunt-sela", "pay-dirt", "late-again", "clear-method", "warm-kettle", "caloris", "rust-bucket"]
MOVES = "// Made by tests/aa_guild_visual_e2e.py: the way of each ship at the pier (guild-ways.js), as cut-outs on one sheet, and the film of each repair (yard-crew.js). Do not change it by hand\n// steps: [s after it cast off, x, y of its middle and its size (px of 1920 x 1080, 10,000 / m), place and size on the sheet, its corner beside the middle]\nexport const MOVES = "
DOCK = "// Made by tests/aa_guild_visual_e2e.py from guild-scenes.js: the drydock (guild-dock.js). near: the picture near each place, with every fit that has a look of its own. wide: the same fits over the picture of the yard. shelf: each module of the stock alone. Do not change it by hand\nexport const DOCK = "
PLACES = ["top", "lasers", "beam", "guns", "cells", "guard", "sensor"]
STEPS = {"own": 80}  # pictures of the way of a ship: more for your own, which everybody watches
LAST, FILM = 780, 90  # s: no new part starts later than this, and no film, which takes up to 11 minutes: a run draws one film


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def send(name, data):
    """One file into the log."""
    text = base64.b64encode(data).decode()
    print(f"@@{name}")
    for i in range(0, len(text), 3000):
        print(text[i:i + 3000])
    print("@@END", flush=True)


def raw(url):
    return base64.b64decode(url.split(",", 1)[1])


def open_bake(p, base, begin, *what):
    page = f"{base}guild-bake-page.html"
    where = re.search(r'<script type="importmap">.*?</script>', (HERE / "duel.html").read_text(encoding="utf-8"), re.S).group(0)
    p.route(page, lambda r: r.fulfill(body=f"<!doctype html><link rel=icon href=data:,>{where}<body>", content_type="text/html"))
    p.goto(page)
    p.evaluate("async ([f, ...a]) => { const m = await import('./guild-bake.js'); window.B = await m[f](...a); }", [begin, *what])


def bake_layers(name, lights):
    """The hold of the ship, or the deck in open space: the empty picture, one layer of containers after the other, and small pictures with all goods."""
    def job(p, base, begun):
        open_bake(p, base, "beginLayers", name)
        print("READY", name, round(time.time() - begun), "s", flush=True)
        s = p.evaluate("(o) => B.layers(o)", {"W": 2560, "H": 1440})
        for file, data in [(f"{name}.jpg", s["src"]), *((f"{name}-{j + 1}.webp", c["src"]) for j, c in enumerate(s["layers"]))]:
            (HERE / "stills/guild" / file).write_bytes(raw(data))
            send(file, raw(data))
        s["src"] = f"stills/guild/{name}.jpg"
        for j, c in enumerate(s["layers"]):
            c["src"] = f"stills/guild/{name}-{j + 1}.webp"
        out = HERE / f"{name}-shots.js"
        text = out.read_text(encoding="utf-8").splitlines(True)[0]
        out.write_text(f"{text}export const {name.upper()} = {json.dumps(s, separators=(',', ':'))};\n", encoding="utf-8")
        send(out.name, out.read_bytes())
        print("DREW", name, round(time.time() - begun), "s", p.evaluate("() => JSON.stringify(B.info())"), flush=True)
        for n in range(lights):
            send(f"other-{name}-{n}.jpg", raw(p.evaluate("(o) => B.layers(o)", {"light": n, "bare": True, "W": 1600, "H": 900, "q": .8})["src"]))
    return job


def stored(name):
    """The object in one of the made files. An empty one, when there is none yet."""
    f = HERE / name
    return json.loads(f.read_text(encoding="utf-8").split(" = ", 1)[1].rstrip().rstrip(";")) if f.exists() else {}


def store(name, head, data):
    (HERE / name).write_text(head + json.dumps(data, separators=(",", ":")).replace('},"', '},\n"') + ";\n", encoding="utf-8")


def bake(names):
    """Draws and stores these pictures of the station."""
    def job(p, base, begun):
        open_bake(p, base, "begin")
        ids = p.evaluate("() => B.ids")
        folder, out = HERE / "stills/guild", stored("guild-shots.js")
        folder.mkdir(parents=True, exist_ok=True)
        for name, own, cuts in SHOTS:
            if name not in names:
                continue
            s = p.evaluate("([name, o]) => B.shot(name, o)", [name, {"W": 2560, "H": 1440, "ids": own, "cuts": ids if cuts else [], "hurt": HURT if name != "office" else [], "own": name == "berth"}])
            (folder / f"{name}.jpg").write_bytes(raw(s["src"]))
            send(f"{name}.jpg", raw(s["src"]))
            for who, c in s["cuts"].items():
                file = f"{name}-{who.replace('.', '-')}.webp"
                (folder / file).write_bytes(raw(c["src"]))
                send(file, raw(c["src"]))
                c["src"] = f"stills/guild/{file}"
            s["src"] = f"stills/guild/{name}.jpg"
            s["at"] = {k: v for k, v in s["at"].items() if ".box" not in k or name == "yard"}
            out[name] = s
            store("guild-shots.js", HEAD, out)
            print("DREW", name, round(time.time() - begun), "s", flush=True)
        send("guild-shots.js", (HERE / "guild-shots.js").read_bytes())
    return job


def move(kind, who):
    """The way of one ship, or the film of one repair."""
    def job(p, base, begun):
        open_bake(p, base, "beginMoves")
        print("READY", kind, who, round(time.time() - begun), "s", flush=True)
        folder, start = HERE / "stills/guild", time.time()
        if kind == "ways":
            s = p.evaluate("([id, o]) => B.way(id, o)", [who, {"N": STEPS.get(who, 44), "hurt": HURT if who == "own" else []}])
            file = f"way-{who}.webp"
        else:
            s = p.evaluate("([id, o]) => B.film(id, o)", [who, {"W": 1440, "H": 810, "least": 12, "most": 24, "secs": 12, "rate": 2_000_000, "end": 620}])
            file = f"work-{who}.webm"
            for i, img in enumerate(s.pop("still")):
                send(f"see-{who}-{i}.jpg", raw(img))
        data = raw(s["src"])
        (folder / file).write_bytes(data)
        send(file, data)
        s["src"] = f"stills/guild/{file}"
        out = {"ways": {}, "films": {}, **stored("guild-moves.js")}
        out[kind][who] = s
        store("guild-moves.js", MOVES, out)
        send(f"part-{kind}-{who}.json", json.dumps(s, separators=(",", ":")).encode())
        print("DREW", kind, who, f"{len(data)} bytes in {round(time.time() - start)} s,", round(time.time() - begun), "s", {k: v for k, v in s.items() if k != "steps"}, flush=True)
    return job


def near(who):
    """One place of the drydock with all that fits there, or the modules of the stock alone."""
    def job(p, base, begun):
        open_bake(p, base, "beginDock")
        print("READY dock", who, round(time.time() - begun), "s", flush=True)
        folder, out = HERE / "stills/guild", {"near": {}, "wide": {}, "shelf": [], **stored("dock-shots.js")}

        def keep(o, file):
            data = raw(o["src"])
            (folder / file).write_bytes(data)
            send(file, data)
            o["src"] = f"stills/guild/{file}"

        if who == "shelf":
            s = p.evaluate("(o) => B.shelf(o)", {"W": 640, "H": 360})
            for i, o in enumerate(s):
                if o:
                    keep(o, f"part-{i}.webp")
            out["shelf"] = s
        else:
            s = p.evaluate("([id, o]) => B.near(id, o)", [who, {"W": 2560, "H": 1440, "hurt": who in HURT}])
            wide = s.pop("wide")
            keep(s, f"near-{who}.jpg")
            for kind, cuts in [("near", s["cuts"]), ("wide", wide)]:
                for fit, o in cuts.items():
                    keep(o, f"{kind}-{who}-{fit}.webp")
            out["near"][who], out["wide"][who] = s, wide
            s = {"near": s, "wide": wide}
        store("dock-shots.js", DOCK, out)
        send(f"part-dock-{who}.json", json.dumps(s, separators=(",", ":")).encode())
        print("DREW dock", who, round(time.time() - begun), "s", p.evaluate("() => JSON.stringify(B.info())"), flush=True)
    return job


def parts():
    """What is still missing, in groups that fit into one run. Each run begins with another group."""
    shots, moves = stored("guild-shots.js"), {"ways": {}, "films": {}, **stored("guild-moves.js")}
    way = [(f"way {w}", move("ways", w)) for w in SHIPS if len(moves["ways"].get(w, {}).get("steps", [])) < STEPS.get(w, 44)]
    film = {w: (f"film {w}", move("films", w)) for w in HURT if w not in moves["films"]}
    first = [("berth and yard", bake(["berth", "yard"]))] if "own.guns" not in shots.get("berth", {}).get("cuts", {}) else []
    deck = [("deck", bake_layers("deck", 1))] if '"layers"' not in (HERE / "deck-shots.js").read_text(encoding="utf-8") else []
    have = stored("dock-shots.js")
    dock = [(f"dock {w}", near(w)) for w in PLACES if w not in have.get("near", {})]
    shelf = [] if have.get("shelf") else [("dock shelf", near("shelf"))]
    groups = [g for g in [*([film[w]] for w in HURT if w in film), first + way[:3], deck + way[3:], shelf + dock[:3], dock[3:]] if g]
    n = int(os.environ.get("GITHUB_RUN_NUMBER", "0")) % max(1, len(groups))
    return [q for g in groups[n:] + groups[:n] for q in g]


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] the pictures of the Guild station: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    begun = time.time()
    jobs = parts()
    print("missing:", [name for name, _ in jobs], flush=True)
    for name, job in jobs:
        if time.time() - begun > (FILM if name.startswith("film") else LAST):
            print("LEFT for another run:", name, flush=True)
            continue
        with sync_playwright() as pw:
            b = launch(pw.chromium, headless=True)
            p = b.new_page(viewport={"width": 1280, "height": 720})
            p.set_default_timeout(600_000)
            p.on("pageerror", lambda e: print("Error page", str(e)[:900], flush=True))
            p.on("console", lambda m: print("Error console" if m.type == "error" else "note", m.text[:900], flush=True) if m.type in ("error", "info") else None)
            try:
                job(p, f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/", begun)
            except Exception as e:
                print("Error bake", name, str(e)[:1500], flush=True)
            b.close()
    srv.shutdown()
    if time.time() - begun < 840:
        subprocess.run([sys.executable, str(ROOT / "tests/westerlund_guild_visual_e2e.py"), "--out-dir", "/tmp/guild"], check=False)
        for f in sorted(Path("/tmp/guild").glob("*.jpg"), key=lambda f: f.stat().st_mtime):
            send(f.name, f.read_bytes())
    print(f"all: {round(time.time() - begun)} s")
    return 1


if __name__ == "__main__":
    sys.exit(main())
