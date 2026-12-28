"""Pictures of the firing solution test (previews/westerlund/lock.html), played by a simple hand. TEMPORARY, not a check: only a manual run draws, and then it stops the job on purpose, so that the other tests do not run for a picture."""
import base64
import functools
import http.server
import os
import re
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

CLOCK = """(() => { let T = 1000, list = []; performance.now = () => T; window.requestAnimationFrame = (f) => list.push(f); window.cancelAnimationFrame = () => {};
  window.__go = (dt = 33) => { T += dt; const l = list; list = []; for (const f of l) f(T); }; })();"""
# each run: the address, the size, and its pictures: [name, what is set before, when to draw]. Between them nothing is drawn. OLD: the same scene with the picture as it was before lock-clear.js
HAND = """
const S = window.lock, st = S.stage, draw = st.C.render, blind = () => { st.C.render = () => {}; }, sight = () => { st.C.render = draw; };
const aim = (f, k = f.cur) => { const m = st.see(f.mark(k)); S.cur = { x: S.cur.x + (m.x - S.cur.x) * .3, y: S.cur.y + (m.y - S.cur.y) * .3 }; }, calm = (f) => { for (const x of f.foes) { x.T = Math.min(x.T, .7); x.rest = Math.max(x.rest, 1); x.jink = 9; x.flare = null; } };
const perfect = (f) => { const s = f.s[f.cur], B = f.band; s.L = 1; s.solid = 9; if (!f.painting && B?.on && Math.abs(f.u - f.pass.mid - B.c) < B.h * .5) S.press('fire'); }, pickAt = (px, py) => { const K = S.take, f = S.f; if (!K?.picks) return; const c = st.see(f.at(st.run1.k)); S.cur = { x: c.x + px, y: c.y + py }; if (K.phase === 'pick' && K.t > .5) S.tapped(); };
const chain = (f) => { const c = f.painting?.chain; if (c && c.done == null && c.clock >= c.at - .01) S.tapped(); }, wait = (secs) => { let n = 0; return () => (n += .016) > secs; }, step = (id, more = () => {}) => () => { const l = S.lesson; if (!l) return true; if (l.now.id !== id && !S.f.painting) { l.ask(); return false; } aim(S.f); return l.now.id === id && more(l, S.f); };
const foes = (hull, sh) => (f) => { f.foes.forEach((s, i) => { s.hull = s.full * hull[i % hull.length]; s.sh = s.top * sh[i % sh.length]; s.down = sh[i % sh.length] ? 0 : f.t + 99; }); f.me.hull = f.me.full * hull[0]; }, lit = (f) => { const s = f.foes[0]; if (!s.flare) s.flare = { from: f.t, hit: f.t + .85 }; f.foes.slice(1).forEach((x) => { x.T = .75; }); };
const RUNS = {
  s: ['fight=1&seed=5&ship=own&nolesson', [['still', null, () => { aim(S.f); calm(S.f); return S.f.t > 3; }], ['move', null, wait(.09)]]],
  l: ['fight=1&seed=5&ship=own', [['solve', null, step('solve', (l) => l.t > 1.6)], ['lock', null, step('lock', (l, f) => Math.abs(f.u - f.pass.mid + .12) < .03)], ['reach', null, step('reach', (l, f) => f.idle.length && Math.abs(f.u - f.pass.mid + .1) < .03)], ['perfect', null, step('perfect', (l, f) => f.band?.on && Math.abs(f.u - f.pass.mid + .15) < .03)], ['own', null, step('own', (l) => l.t > .6)], ['theirs', null, step('theirs', (l, f) => f.s[1].T > .6)], ['dodge', null, step('dodge', (l, f) => f.threat && f.threat.flare.hit - f.t < .25)], ['others', null, step('others', (l) => l.t > .5)], ['chain', null, step('chain', (l) => l.t > .5)]]],
  h: ['fight=1&seed=5&ship=own&nolesson', [['states', (f) => foes([.95, .5, .12], [1, .5, .12])(f), () => { aim(S.f); calm(S.f); foes([.95, .5, .12], [1, .5, .12])(S.f); return S.f.t > 4; }], ['bare', null, (() => { const w = wait(2.5); return () => { aim(S.f); calm(S.f); foes([.95, .5, .12], [0])(S.f); return w(); }; })()], ['charge', null, () => { aim(S.f); lit(S.f); const s = S.f.foes[0]; return S.f.t - s.flare.from > .5; }], ['own-hurt', null, (() => { const w = wait(2.5); return () => { aim(S.f); calm(S.f); foes([.15], [.3])(S.f); S.f.me.sh = S.f.me.top * .2; return w(); }; })()], ['broken', (f) => { f.strikes(f.foes[1]); f.wreck(f.me, 'guns'); f.wreck(f.me, 'engines'); f.me.heat = 80; }, wait(1)]]],
  c: ['fight=1&seed=5&ship=own&nolesson', [['pick', (f) => { const s = f.s[1]; s.hurt = ['engines']; s.hull = s.full * .39; s.sh = 0; s.down = 99; st.lose(1, 'engines'); }, () => { const f = S.f; if (S.take?.phase === 'pick' && S.take.t > .4) return true; aim(f); calm(f); perfect(f); return false; }], ['link', null, () => { pickAt(0, -120); const c = S.f.painting?.chain; return !!c && c.clock > c.at - .12; }], ['strike', null, () => { chain(S.f); const c = S.f.painting?.chain; return !!c && c.hits > 1 && c.clock - c.last > .2; }], ['dies1', null, () => { chain(S.f); return S.take?.phase === 'hit' && S.take.t > .45; }], ['dies2', null, () => S.take?.phase === 'hit' && S.take.t > 1.35], ['dies3', null, () => S.take?.phase === 'home' && S.take.t > .1], ['after', null, wait(1.6)]]],
  d: ['fight=2&seed=8&ship=own&nolesson', [['part', (f) => { f.wreck(f.s[1], 'guns'); f.wreck(f.s[2], 'engines'); }, () => { aim(S.f); calm(S.f); return S.f.t > 1.6; }], ['far1', (f) => { f.dragged = f.hand; f.hurt(3, 999, 'slug'); }, wait(1.1)], ['far2', null, wait(2.4)], ['watch1', (f) => { f.dragged = -99; f.painting = null; const s = f.foes.find((x) => !f.s[x.k].gone); f.threat || f.hurt(s.k, 999, 'slug'); if (!f.painting) { f.painting = { k: s.k, death: true, age: 0 }; f.say('dying', { k: s.k }); } }, () => S.take?.phase === 'watch' && S.take.t > .6], ['watch2', null, () => S.take?.phase === 'watch' && S.take.t > 1.9]]],
  m: ['fight=1&seed=5&ship=own&nolesson', [['calm', null, () => { aim(S.f); calm(S.f); return S.f.t > 2; }], ['hits', (f) => { f.me.sh = 0; f.me.down = 99; }, (() => { let n = 0, w = 0; return () => { const f = S.f; aim(f); const s = f.foes[n % 2]; f.me.hull = f.me.full * .55; f.me.sh = 0; if (!f.threat && n < 4 && (w += .016) > .5) { w = 0; n++; f.strikes(s); } return n > 3 && (w += .016) > 2; }; })()]]],
  e: ['fight=0&seed=3&ship=own&nolesson', [['last', (f) => { const s = f.foes[0]; s.hull = 1; s.sh = 0; f.hurt(s.k, 999, 'slug'); }, () => S.take?.phase === 'watch' && S.take.t > 1.2], ['burns', null, wait(1.6)], ['end', null, () => S.over]]],
  x: ['fight=3&seed=4&ship=capital&nolesson&sharp', [['sharp', (f) => { f.me.has.sensors = 'sharp'; }, () => { aim(S.f); calm(S.f); foes([.8, .4, .15], [1, .5, 0])(S.f); return S.f.t > 4; }]]] };
const go = (run, i) => { const [name, set, when] = RUNS[run][1][i]; if (!window.__left) { S.f.prefer = 'guns'; window.__left = 1; } blind(); set?.(S.f); let n = 0, came = false; while (n++ < 5000) { if (S.f && !S.over && when()) { came = true; break; } if (S.over && run !== 'e') break; if (S.over) { came = when(); if (came) break; } __go(16); } if (S.lesson) S.hud.at && S.f; sight(); if (run === 's') { __go(1); } else __go(8); return [name, S.f?.t || 0, n, came, JSON.stringify({ over: S.over, cur: [S.cur.x | 0, S.cur.y | 0].join(), L: S.f?.s[1]?.L, chain: S.f?.painting?.chain?.hits, tally: S.tally })]; };
"""
# loose points: a point of the screen that is much brighter than all eight around it, on and round the ships. The same number for the picture before and after
LOOSE = """async ([a, b, boxes]) => { const get = async (d) => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height); };
  const A = await get(a), B = await get(b), W = A.width, L = (D, x, y) => { const i = (y * W + x) * 4; return .3 * D.data[i] + .59 * D.data[i + 1] + .11 * D.data[i + 2]; }, lone = (D, x, y, t) => { const v = L(D, x, y); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if ((i || j) && v - L(D, x + i, y + j) < t) return false; return true; };
  return boxes.map(([x0, y0, w, h]) => { let n = 0, m = 0, jump = 0, all = 0; for (let y = Math.max(1, y0 | 0); y < Math.min(A.height - 1, y0 + h); y++) for (let x = Math.max(1, x0 | 0); x < Math.min(W - 1, x0 + w); x++) { if (L(A, x, y) > 12) all++; if (lone(A, x, y, 24)) n++; if (lone(B, x, y, 24)) m++; let q = 1e9; const v = L(A, x, y); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) q = Math.min(q, Math.abs(v - L(B, x + i, y + j))); if (q > 40) jump++; } return { still: n, move: m, jump, lit: all }; }); }"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def show(p, name, cut=None):
    data = base64.b64encode(p.screenshot(type="jpeg", quality=86, **({"clip": cut} if cut else {}))).decode()
    print(f"@@{name}.jpg")
    for j in range(0, len(data), 3000):
        print(data[j:j + 3000])
    print("@@END", flush=True)


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] pictures of the firing solution: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    faults = []
    want = [("s", False, (1920, 1080)), ("l", False, (1366, 768)), ("h", False, (1920, 1080)), ("c", False, (1366, 768)), ("d", False, (1366, 768)), ("x", False, (1366, 768)), ("m", False, (1920, 1080)), ("e", False, (1366, 768)), ("s", True, (1920, 1080))]
    here = ROOT / "previews" / "westerlund"
    old = {"lock-clear.js": "export const clear = (g, n) => n;", "lock-stage.js": (here / "lock-stage.js").read_text(encoding="utf-8").replace("userData.pane.both = true", "userData.pane.both = false")}
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        for run, was, (wide, high) in want:
            p = b.new_page(viewport={"width": wide, "height": high})
            p.set_default_timeout(300_000)
            p.set_default_navigation_timeout(120_000)
            p.add_init_script(CLOCK)
            p.on("pageerror", lambda e: print("lock Error page", str(e)[:900], (getattr(e, "stack", "") or "")[:900], flush=True))
            p.on("console", lambda e: print("lock console", e.text[:900], flush=True) if e.type == "error" else None)
            if was:
                for name, text in old.items():
                    p.route(re.compile(re.escape(name)), lambda r, _request, text=text: r.fulfill(body=text, content_type="text/javascript"))
            t0, tag = time.time(), f"{run}{'-old' if was else ''}"
            try:
                p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/lock.html")
                query, names = p.evaluate(f"(run) => {{ window.lock ??= {{}}; window.lock.stage ??= {{ C: {{}} }}; {HAND} return [RUNS[run][0], RUNS[run][1].map((x) => x[0])]; }}", run)
                if run == "l":
                    show(p, "setup")
                p.goto(f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/lock.html?go&fine&{query}")
                p.wait_for_function("() => window.lock?.f && window.lock.stage && !window.lock.over", polling=300)
                p.evaluate("() => { const st = window.lock.stage; if (!st.pace) st.tune(16); st.pace.hold = true; st.pace.step = 0; st.apply(); }")
                if run == "m":  # the two looks of the small ship side by side: left its lines, right its real plates
                    p.evaluate("() => { const st = window.lock.stage, m = st.mini; st.over = () => { const show = m.draw.bind(m); st.small1(); const q = { ...m.rect }, o = { show: 1, fires: st.burns[0], dead: Object.values(st.parts0).flat().map((d) => [d.p.x, d.p.y, d.p.z, d.r]), time: 1 }; for (const [k, y, big] of [[0, 0, 1], [1, 0, 1], [0, 1, 2.6], [1, 1, 2.6]]) { m.u.uPlates.value = k; show({ x: st.W / 2 + (k ? 24 : -24 - q.w * big), y: st.H - (y ? 330 : 110), w: q.w * big, h: q.h * big }, st.H, o); } m.u.uPlates.value = 1; m.rect = q; }; }")
                shots = []
                for i, name in enumerate(names):
                    _, t, n, came, how = p.evaluate(f"([run, i]) => {{ {HAND} return go(run, i); }}", [run, i])
                    if not came:  # a scene that did not come is a fault, and the pictures after it would lie
                        print(f"lock FAULT {tag} {name}: this scene did not come. {how}", flush=True)
                        faults.append(f"{tag} {name}")
                        break
                    print(f"lock run {tag} {name} at {t:.1f} s after {n} steps, real {time.time() - t0:.0f} s", flush=True)
                    if run == "s":
                        shots.append(base64.b64encode(p.screenshot(type="png")).decode())
                    show(p, f"{tag}-{name}")
                    if name in ("own-hurt", "broken", "own"):
                        at = p.evaluate("() => { const w = innerWidth, h = innerHeight; return { x: w / 2 - 200, y: h - 170, width: 400, height: 160 }; }")
                        show(p, f"{tag}-{name}-ship", at)
                if run == "s":
                    boxes = p.evaluate("() => { const { f, stage: st } = window.lock; return f.s.map((s) => { const m = st.see(f.at(s.k)), r = Math.max(30, st.px(s.len * .6, f.at(s.k))); return [m.x - r, m.y - r, r * 2, r * 2]; }); }")
                    print("lock loose", tag, p.evaluate(LOOSE, [*shots, boxes]), flush=True)
                    print("lock cost", tag, p.evaluate("() => { const st = window.lock.stage, gl = st.R.getContext(), px = new Uint8Array(4), l = []; for (let i = 0; i < 7; i++) { const t = Date.now(); st.C.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); l.push(Date.now() - t); } return l; }"), "ms for each picture (no graphics chip here)", flush=True)
                if run == "s" and not was:  # what the small ship costs: the way that is used, and the whole model drawn a second time
                    print("lock small", p.evaluate("() => { const st = window.lock.stage, R = st.R, gl = R.getContext(), px = new Uint8Array(4), A = st.reel.ships[0], ms = (go) => { const l = []; for (let i = 0; i < 6; i++) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t = Date.now(); for (let j = 0; j < 20; j++) go(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); l.push((Date.now() - t) / 20); } return l; }; const strip = ms(() => st.small1()), n0 = R.info.render.triangles, cam = st.cam.clone(), auto = R.autoClear, at = A.g.position; cam.position.set(at.x, at.y + A.len * 1.2, at.z); cam.up.set(0, 0, -1); cam.lookAt(at); cam.updateMatrixWorld(); R.autoClear = false; const model = ms(() => { R.setViewport(0, 0, 330, 92); R.render(A.g, cam); }); const n1 = R.info.render.triangles; R.autoClear = auto; return { strip, model, tris: [n0, n1] }; }"), "ms, mean of 20 each", flush=True)
            except Exception as e:  # the other runs still count
                print("lock Error", tag, str(e)[:900], flush=True)
            try:
                p.close()
            except Exception as e:  # a page that cannot close does not end the other runs
                print("lock Error close", tag, str(e)[:300], flush=True)
        b.close()
    srv.shutdown()
    print("lock FAULTS", faults or "none", flush=True)
    print("the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
