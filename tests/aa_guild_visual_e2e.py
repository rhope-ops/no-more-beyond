"""The pictures of the Guild station, and its page with them. TEMPORARY, not a check: only a manual run draws, and it stops the job on purpose.

It draws previews/westerlund/guild-scenes.js in a browser, stores the pictures and guild-shots.js in the working copy, plays the page and prints all pictures into the log as base64.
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
SHOTS = [("berth", [], True), ("yard", ["slip"], False), ("office", ["own"], False)]
HURT = ["guns", "cells", "sensor", "rads"]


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


def open_bake(p, base, begin):
    page = f"{base}guild-bake-page.html"
    where = re.search(r'<script type="importmap">.*?</script>', (HERE / "duel.html").read_text(encoding="utf-8"), re.S).group(0)
    p.route(page, lambda r: r.fulfill(body=f"<!doctype html><link rel=icon href=data:,>{where}<body>", content_type="text/html"))
    p.goto(page)
    p.evaluate("async (f) => { const m = await import('./guild-bake.js'); window.B = await m[f](); }", begin)


def bake_hold(p, base, begun):
    """The hold of the ship: the empty picture, one layer after the other, and two other lights as small pictures."""
    open_bake(p, base, "beginHold")
    print("READY hold", round(time.time() - begun), "s", flush=True)
    s = p.evaluate("(o) => B.hold(o)", {"W": 2560, "H": 1440})
    for name, data in [("hold.jpg", s["src"]), *((f"hold-{j + 1}.webp", c["src"]) for j, c in enumerate(s["layers"]))]:
        (HERE / "stills/guild" / name).write_bytes(raw(data))
        send(name, raw(data))
    s["src"] = "stills/guild/hold.jpg"
    for j, c in enumerate(s["layers"]):
        c["src"] = f"stills/guild/hold-{j + 1}.webp"
    text = "".join((HERE / "hold-shots.js").read_text(encoding="utf-8").splitlines(True)[:1])
    (HERE / "hold-shots.js").write_text(f"{text}export const HOLD = {json.dumps(s, separators=(',', ':'))};\n", encoding="utf-8")
    send("hold-shots.js", (HERE / "hold-shots.js").read_bytes())
    print("DREW hold", round(time.time() - begun), "s", p.evaluate("() => JSON.stringify(B.info())"), flush=True)
    for n in (0, 1, 2):
        send(f"other-hold-{n}.jpg", raw(p.evaluate("(o) => B.hold(o)", {"light": n, "bare": True, "W": 1600, "H": 900, "q": .8})["src"]))


def bake(p, base, begun):
    """Draws and stores each picture; other cameras only as small pictures for the choice."""
    open_bake(p, base, "begin")
    ids = p.evaluate("() => B.ids")
    print("READY", round(time.time() - begun), "s", ids, p.evaluate("() => B.parts"), flush=True)
    folder, out = HERE / "stills/guild", {}
    folder.mkdir(parents=True, exist_ok=True)
    for name, own, cuts in SHOTS:
        s = p.evaluate("([name, o]) => B.shot(name, o)", [name, {"W": 2560, "H": 1440, "ids": own, "cuts": ids if cuts else [], "hurt": HURT if name == "yard" else []}])
        (folder / f"{name}.jpg").write_bytes(raw(s["src"]))
        send(f"{name}.jpg", raw(s["src"]))
        for who, c in s["cuts"].items():
            (folder / f"{name}-{who}.webp").write_bytes(raw(c["src"]))
            send(f"{name}-{who}.webp", raw(c["src"]))
            c["src"] = f"stills/guild/{name}-{who}.webp"
        s["src"] = f"stills/guild/{name}.jpg"
        s["at"] = {k: v for k, v in s["at"].items() if ".box" not in k or name == "yard"}
        out[name] = s
        (HERE / "guild-shots.js").write_text(HEAD + json.dumps(out, separators=(",", ":")).replace('},"', '},\n"') + ";\n", encoding="utf-8")
        print("DREW", name, round(time.time() - begun), "s", p.evaluate("() => JSON.stringify(B.info())"), flush=True)
    send("guild-shots.js", (HERE / "guild-shots.js").read_bytes())
    others = [("yard", 1), ("yard", 2)]
    for name, n in others:
        if time.time() - begun > 660:
            print("SKIP the other cameras: the job has 20 minutes")
            break
        s = p.evaluate("([name, o]) => B.shot(name, o)", [name, {"n": n, "W": 1280, "H": 720, "q": .7, "ids": ["slip"]}])
        send(f"other-{name}-{n}.jpg", raw(s["src"]))


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] the pictures of the Guild station: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    begun = time.time()
    jobs = [bake] if not (HERE / "guild-shots.js").exists() or os.environ.get("GUILD_BAKE") else []
    if '"layers"' not in (HERE / "hold-shots.js").read_text(encoding="utf-8"):
        jobs.append(bake_hold)
    for job in jobs:
        with sync_playwright() as pw:
            b = launch(pw.chromium, headless=True)
            p = b.new_page(viewport={"width": 1280, "height": 720})
            p.set_default_timeout(600_000)
            p.on("pageerror", lambda e: print("Error page", str(e)[:900], flush=True))
            p.on("console", lambda m: print("Error console", m.text[:900], flush=True) if m.type == "error" else None)
            try:
                job(p, f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/", begun)
            except Exception as e:
                print("Error bake", str(e)[:1500], flush=True)
            b.close()
    srv.shutdown()
    subprocess.run([sys.executable, str(ROOT / "tests/westerlund_guild_visual_e2e.py"), "--out-dir", "/tmp/guild"], check=False)
    for f in sorted(Path("/tmp/guild").glob("*.jpg"), key=lambda f: f.stat().st_mtime):
        send(f.name, f.read_bytes())
    print(f"all: {round(time.time() - begun)} s")
    return 1


if __name__ == "__main__":
    sys.exit(main())
