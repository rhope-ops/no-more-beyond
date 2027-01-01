"""The sound of the firing solution test (previews/westerlund/lock.html) in a real browser. TEMPORARY, not a check: only a manual run. The pictures of aa_lock_visual_e2e.py come after it and stop the job on purpose. The sound files are not in git, so a short tone stands in for each of them."""
import base64
import functools
import http.server
import io
import math
import os
import re
import struct
import sys
import threading
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
sys.path.insert(0, str(ROOT / "tests"))
from aa_lock_visual_e2e import CLOCK, Quiet, show  # noqa: E402
from browser import launch  # noqa: E402

# one simple player: he keeps the cursor on the target, fires in the strip, holds R six seconds of nine through every kind of missile, also while they fire, presses the space bar when the spinal gun is ready, dodges late, and clicks each lock of a chain. The fight runs with the clock of the script, the sound with the real one
HAND = """
window.__hand ??= (n) => { const S = window.lock, f = S.f, st = S.stage, draw = st.C.render; st.C.render = () => {}; let i = 0; for (; i < n && !S.over; i++) { const m = st.see(f.mark(f.cur)); S.cur = { x: m.x, y: m.y }; const c = f.painting?.chain, B = f.band, K = S.take, th = f.threat; if (c) { if (c.done == null && c.clock >= c.at - .01) S.tapped(); } else if (K?.picks) { if (K.phase === 'pick' && K.t > .4) S.tapped(); } else if (!f.painting) { window.__h = (window.__h || 0) + .016; const hold = window.__h % 9 > 3; if (hold && !S.tube && f.s[f.cur].L > .5) { S.press('missiles'); f.pick(['salvo', 'pulse', 'gravity', 'torpedo'][Math.floor(window.__h / 9) % 4]); } if (!hold) S.tube = false; if (f.spun) S.press('great'); if (th && th.flare.hit - f.t < .04) S.press('dodge'); else if (f.line.length && Math.abs(f.u - f.pass.mid - (B?.on ? B.c : 0)) < .012 && (f.pass.all || f.s[f.cur].L > .5)) S.press('fire'); } __go(16); } st.C.render = draw; return i; };
"""
STATE = """() => { const S = window.lock, e = S.ears; return { state: e.c?.state, wall: !!e.wall, voices: e.voices.length, names: e.voices.map((v) => v.name).join(), files: e.bufs.size, mood: e.mood, tune: e.playing?.id, over: !!S.over, won: S.f?.over?.won, t: S.f && +S.f.t.toFixed(1), chains: S.tally?.chains, steel: !!e.steel, peak: window.__peak ? window.__peak() : null }; }"""


def tone(secs):
    out, rate = io.BytesIO(), 24000
    with wave.open(out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(b"".join(struct.pack("<h", int(9000 * math.sin(i * .11) * (1 - i / rate / secs))) for i in range(int(rate * secs))))
    return out.getvalue()


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] the sound of the firing solution: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    short, long, asked, wrong = tone(.5), tone(3), set(), []

    def give(r, request):
        asked.add(request.url.rsplit("/", 1)[1])
        r.fulfill(body=long if "music-" in request.url else short, content_type="audio/mpeg")

    def fail(what):
        wrong.append(what)
        print("ears FAULT", what, flush=True)

    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        p = b.new_page(viewport={"width": 1366, "height": 768})
        p.set_default_timeout(300_000)
        p.add_init_script(CLOCK)
        p.on("pageerror", lambda e: fail(f"page error {str(e)[:900]} {(getattr(e, 'stack', '') or '')[:600]}"))
        p.on("console", lambda e: fail(f"console {e.text[:600]}") if e.type == "error" else None)
        p.route(re.compile(r"/sounds/[^/]*\.mp3$"), give)
        p.route(re.compile(r"/sounds/sounds\.json$"), lambda r, _q: r.fulfill(body="{}", content_type="application/json"))
        p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/lock.html?fine&fight=1&seed=3&ship=own&nolesson")
        p.wait_for_selector("#start .sound button")
        if p.evaluate("() => !!window.lock.ears.c"):
            fail("sound before the first click")
        p.evaluate("() => document.querySelector('#start .sound').scrollIntoView({ block: 'end' })")
        show(p, "ears-setup")
        p.click('#start [data-act="go"]')
        p.wait_for_timeout(1500)
        print("ears after the click", p.evaluate(STATE), flush=True)
        p.wait_for_function("() => window.lock.f && window.lock.stage && !window.lock.over", polling=300)
        p.evaluate("() => { const e = window.lock.ears, a = e.c.createAnalyser(), d = new Float32Array(2048); e.vol.connect(a); let m = 0; setInterval(() => { a.getFloatTimeDomainData(d); for (const x of d) m = Math.max(m, Math.abs(x)); }, 30); window.__peak = () => { const q = m; m = 0; return +q.toFixed(3); }; }")
        q = p.evaluate(STATE)
        for what, ok in (("the first click did not start the sound", q["state"] == "running"), ("ears.wall is not set", q["wall"])):
            if not ok:
                fail(what)
        most, loud = 0, 0
        for i in range(400):
            p.evaluate(HAND + "window.__hand(20);")
            p.wait_for_timeout(60)
            q = p.evaluate(STATE)
            most, loud = max(most, q["voices"]), max(loud, q["peak"] or 0)
            if i % 25 == 0:
                print("ears fight", q, flush=True)
            if i == 30:  # the pause has the same row
                p.evaluate("() => { window.lock.f.painting || dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); __go(16); }")
                show(p, "ears-pause")
                p.evaluate("() => { if (window.lock.paused) dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); __go(16); }")
            if q["over"]:
                break
        if not q["over"]:
            fail("the fight did not end")
        if loud <= 0:
            fail("nothing came out")
        if loud > .9:
            fail(f"over the top: {loud}")
        p.wait_for_timeout(6000)
        end = p.evaluate(STATE)
        if end["voices"]:
            fail(f"{end['voices']} voices are left after the fight: {end['names']}")
        if end["steel"]:
            fail("the steel of a chain still sounds")
        print("ears end", end, "most voices at once", most, "loudest", loud, "missiles left", p.evaluate("() => window.lock.f.tubes.left"), "files asked for", len(asked), flush=True)
        b.close()
    srv.shutdown()
    print("ears FAULTS", wrong or "none", flush=True)
    return 0  # the pictures come next, and they stop the job


if __name__ == "__main__":
    sys.exit(main())
