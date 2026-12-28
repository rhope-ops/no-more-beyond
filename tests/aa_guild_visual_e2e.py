"""The pictures of the Guild station, and its page with them. TEMPORARY, not a check: only a manual run draws, and it stops the job on purpose.

It draws previews/westerlund/guild-scenes.js in a browser, stores the files in the working copy, plays the page and prints all of them into the log as base64.
Only what is still missing is drawn. All of it takes longer than one job may, so each run starts at another part (by its number) and stops in time.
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
HURT = ["guns", "cells", "sensor", "rads"]
# name, the ships in the picture itself, is each ship cut out too, are its points stored with their depth. work: what lies behind the repair of one place, without your ship
SHOTS = [("berth", [], True, True), ("yard", ["own"], False, False), ("office", ["own"], False, False), *((f"work.{w}", [], False, True) for w in HURT)]
DOCK = "// Made by tests/aa_guild_visual_e2e.py from guild-scenes.js: the drydock (guild-dock.js). near: the picture near each place, with every fit that has a look of its own. wide: the same fits over the picture of the yard. shelf: each module of the stock alone. Do not change it by hand\nexport const DOCK = "
PLACES = ["top", "lasers", "beam", "guns", "cells", "guard", "sensor"]
LAST = 780  # s: no new part starts later than this
GEAR = 2  # the pictures of ships and berths are drawn again when the gear or the hulls change: then this number goes up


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


def bake(names, bare=False):
    """Draws and stores these pictures of the station. bare: without the ships and only for this run, because the page needs the pier"""
    def job(p, base, begun):
        open_bake(p, base, "begin")
        ids = p.evaluate("() => B.ids")
        folder, out = HERE / "stills/guild", stored("guild-shots.js")
        folder.mkdir(parents=True, exist_ok=True)
        for name, own, cuts, deep in SHOTS:
            if name not in names:
                continue
            s = p.evaluate("([name, o]) => B.shot(name, o)", [name, {"W": 2560, "H": 1440, "ids": own, "cuts": ids if cuts and not bare else [], "hurt": HURT if name in ("berth", "yard") and not bare else [], "own": name == "berth", "depth": deep}])
            file = name.replace(".", "-")
            for kind, end in [("src", ".jpg"), ("depth", "-depth.png")]:
                if kind not in s:
                    continue
                data = raw(s[kind])
                (folder / f"{file}{end}").write_bytes(data)
                s[kind] = f"stills/guild/{file}{end}"
                if not bare:
                    send(f"{file}{end}", data)
            if bare:
                s["cuts"] = out.get(name, {}).get("cuts", {})
            for who, c in [] if bare else s["cuts"].items():
                one = f"{file}-{who.replace('.', '-')}.webp"
                (folder / one).write_bytes(raw(c["src"]))
                send(one, raw(c["src"]))
                c["src"] = f"stills/guild/{one}"
            s["at"] = {k: v for k, v in (s.get("at") or {}).items() if ".box" not in k or name == "yard"}
            print("DEEP", name, s.pop("deep", None), flush=True)
            s["gear"] = GEAR
            out[name] = s
            store("guild-shots.js", HEAD, out)
            print("DREW", name, round(time.time() - begun), "s", flush=True)
        if not bare:
            send(f"part-{names[0].replace('.', '-')}.json", json.dumps({n: out[n] for n in names}, separators=(",", ":")).encode())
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
    shots, have = stored("guild-shots.js"), stored("dock-shots.js")
    pier = [("berth", bake(["berth"]))] if shots.get("berth", {}).get("gear") != GEAR else []
    yard = [*[(f"work {w}", bake([f"work.{w}"])) for w in HURT if f"work.{w}" not in shots], *([("yard", bake(["yard"]))] if shots.get("yard", {}).get("gear") != GEAR else [])]
    dock = [(f"dock {w}", near(w)) for w in PLACES if w not in have.get("near", {})]
    # what is drawn, and what is played after it
    groups = [(g, t) for g, t in [(pier, "rest,dock"), (yard, "leave,work"), (dock, "")] if g] or [([], "guest"), ([], "visit"), ([], "work")]
    # one more start, or one more try of the same start, takes the next one
    n = int(os.environ.get("GITHUB_RUN_NUMBER", "0")) + int(os.environ.get("GITHUB_RUN_ATTEMPT", "1"))
    return groups[n % len(groups)]


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] the pictures of the Guild station: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    begun = time.time()
    jobs, play = parts()
    print("missing:", [name for name, _ in jobs], "plays:", play, flush=True)
    for name, job in jobs:
        if time.time() - begun > LAST:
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
    if play:
        for test, more in [("westerlund_guild_visual_e2e.py", [])] if play == "visit" else [("westerlund_guild_live_visual_e2e.py", ["--size", "1920x1080", "--part", play])]:
            try:
                subprocess.run([sys.executable, str(ROOT / "tests" / test), "--out-dir", "/tmp/guild", *more], check=False, timeout=1080 - (time.time() - begun))
            except subprocess.TimeoutExpired:
                print("Error: no time left for", test, flush=True)
            print("PLAYED", test, round(time.time() - begun), "s", flush=True)
        for f in sorted(Path("/tmp/guild").glob("*.jpg"), key=lambda f: f.stat().st_mtime):
            send(f.name, f.read_bytes())
    print(f"all: {round(time.time() - begun)} s")
    return 1


if __name__ == "__main__":
    sys.exit(main())
