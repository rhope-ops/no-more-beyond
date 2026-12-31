"""The difficulty test (previews/westerlund/ladder.html) in a real browser. TEMPORARY, not a check: only a manual run, and it stops the job on purpose so that the log can be read. It takes the page as page.cjs builds it, jumps to some of its battles, runs each on to the moments that matter, answers the questions, and reads the results of a run with made up numbers."""
import functools
import http.server
import json
import os
import re
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
sys.path.insert(0, str(ROOT / "tests"))
from aa_lock_visual_e2e import BLACK, CLOCK, Quiet, heard, show  # noqa: E402
from browser import launch  # noqa: E402

STORE = "window.claude = { use: async (n) => (n === 'db' ? { doc: (p) => ({ set: async (d) => { (window.__docs ??= {})[p] = JSON.parse(JSON.stringify(d)); } }) } : null) };"


def rules():
    """The version of the fight, from the page itself: it offers no run that was stored under other rules."""
    return re.search(r"RULES = '([^']+)'", (ROOT / "previews" / "westerlund" / "ladder-page.js").read_text(encoding="utf-8")).group(1)


# a chase (lock-wings.js): on until the moment what. far: a ship that runs is out of range, and the prompt. burn, catch: W held for one second and for four. behind: a ship on his tail at the start. dodge: they get out of the way of his shots. edge: ships out of the picture. shake: one on his tail, and the prompt. brake, past: S held, and the ship from behind is before him. repair: his engines are broken, and the prompt. salvo, aimed: missiles or a great gun while ships are out of the picture
CHASE = """([what]) => { const S = window.lock, f = S.f, st = S.stage, draw = st.C.render, W = f.wings, Z = (window.__chase = window.__chase || {}); st.C.render = () => {}; let i = 0, held = 0, keys = null; const away = () => S.hud.awayAt || [], calm = () => !f.painting && !st.take && f.rate > .5, trapped = () => { const s = W.trap; return s && s.post.pilot <= 5 && W.sees(s, f.me).l < 1500 ? s : null; }, along = (s) => { const n = s.past ? s.past.n : f.me.helm.n; return s.way.p.reduce((a, x, j) => a + (x - f.me.p[j]) * n[j], 0); };
  if (what === 'burn') { Z.at = null; f.steers(null); f.me.heat = 0; } 
  const good = () => { const t = f.hand; if (!calm()) return false; switch (what) { case 'far': return f.tip && f.tip.id === 'chase' && held > .5; case 'behind': return f.t > 1.2 && f.foes.some((s) => W.behind(s, f.me) > .3); case 'begins': return f.t > 1; case 'burn': return Z.at != null && t - Z.at > 1; case 'catch': return Z.at != null && t - Z.at > 4; case 'dodge': return f.foes.some((s) => f.t - (s.evaded ?? -9) > .8 && f.t - s.evaded < 1.3 && s.k === f.cur); case 'edge': return f.t > 6 && (away().length >= 2 || away().some((a) => a.locks || a.cur || a.back)); case 'shake': return f.tip && f.tip.id === 'shake' && held > .35; case 'brake': return Z.s && t - Z.b > .9; case 'past': return Z.s && along(Z.s) > 350 && t - Z.b > 1.5; case 'repair': return f.tip && f.tip.id === 'repair' && held > .3; case 'salvo': return !!f.mix.holds && away().length > 0 && f.mix.air.hit - f.t < 3; case 'aimed': return !!f.mix.aimed && away().length > 0 && f.mix.siege.hit - f.t < 1; } return true; };
  while (i++ < 12000 && !S.over && !f.over && !good()) { f.me.hull = f.me.full; if (what !== 'repair') f.me.hurt.length = 0; if (what !== 'burn' && what !== 'catch') f.me.heat = Math.min(f.me.heat, 50); for (const s of f.foes) { s.hull = s.full; s.hurt.length = 0; } if (what === 'burn' && Z.at == null && calm() && W.sees(f.me, f.s[f.cur]).on > .9 && W.sees(f.me, f.s[f.cur]).l > 2200) { f.steers('push'); Z.at = f.hand; Z.d0 = W.sees(f.me, f.s[f.cur]).l; } if (what === 'brake' && !Z.s && calm() && !f.mix?.air) { const s = trapped(); if (s) { f.steers('away'); Z.s = s; Z.b = f.hand; if (!s.past) { f.steers(null); Z.s = null; } } } if (what === 'dodge' && calm() && f.line.length && !(f.band && f.band.in) && f.into == null && Math.abs(f.pass.mid - f.u) < f.half * .8) S.press('fire'); const h = f.threat; if (h && h.flare.hit - f.t < .02) S.press('dodge'); if (f.mix) { S.weave = !!f.mix.holds && !h && f.mix.air.hit - f.t < 1.6; if (f.mix.aimed && f.mix.siege.hit - f.t < .2 && what !== 'aimed') f.burn(); } const id = f.tip && f.tip.id; held = id && id === keys ? held + .016 : 0; keys = id; const c = st.see(f.mark(f.cur)); S.cur = { x: c.x, y: c.y }; window.__go(16); }
  const ok = !!good(); st.C.render = draw; window.__go(1); if (what === 'past') { f.steers(null); Z.s = null; } if (what === 'catch') f.steers(null); return { what, ok, t: +f.t.toFixed(2), tip: f.tip && [f.tip.key, f.tip.why], away: away().map((a) => [f.s[a.k].name, a.x | 0, a.y | 0, a.cur ? 'target' : '', a.locks ? 'lock' : '', a.back ? 'behind' : '']), km: +f.s[f.cur].far.toFixed(2), closing: Math.round(W.closing), won: Z.d0 ? Math.round(Z.d0 - W.sees(f.me, f.s[f.cur]).l) : undefined, fire: +W.fire.toFixed(2), fov: +st.api.cam.fov.toFixed(1), me: Math.round(st.px(f.me.len, f.at(0))), words: S.hud.words.map((w) => w.text), drawn: st.reel.ships.filter((A) => A.g.visible).length - 1, ships: f.foes.length, over: !!S.over }; }"""
HAND = """() => { const S = window.lock, c = S.stage.see(S.f.mark(S.f.cur)); return { cur: [S.cur.x, S.cur.y], ship: [c.x, c.y], held: S.hand.held, lock: !!document.pointerLockElement, hot: S.menu ? S.menu.hot : undefined, kind: S.f.kind.id, now: S.f.crew.now && S.f.crew.now.id, rate: +S.f.rate.toFixed(3), paused: S.paused }; }"""
# straight on to one battle: he reads what is new in it, as before every battle
JUMP = """async (id) => { const { ORDER, battle } = await import('./ladder-run.js'), S = window.lock, T = window.ladder; if (S.f) S.over = true; document.exitPointerLock(); /* the page lets go of the mouse at the end of a battle, and this jumps over that end */ window.__chase = {}; T.run.now = { i: ORDER.indexOf(id), ...battle(id) }; T.read = null; T.next(); }"""
# the battle is over in this moment, and the page asks
ENDS = """([won]) => { const S = window.lock, f = S.f; if (f.painting) f.resume(); f.over = { won, t: f.t - 20, at: f.t, why: 'struck' }; for (let i = 0; i < 600 && !S.over; i++) window.__go(16); }"""
# what stands round the ring of his target, in one moment: quiet. weak: one weak ship among healthy ones. kill: both windows are open, and the line is in the first. space: the railgun fires at a press. busy: the most of all. away: no target in sight. The target stays near the middle of the picture, or the marks would be at the edge
RING = """([what]) => { const S = window.lock, f = S.f, st = S.stage, draw = st.C.render, d = window.__ring ??= { best: 0 }; st.C.render = () => {}; const at = () => st.see(f.mark(f.cur)), seen = () => { const m = at(); return m && m.front && m.x > innerWidth * .24 && m.x < innerWidth * .76 && m.y > innerHeight * .27 && m.y < innerHeight * .68; }, calm = () => !f.painting && !st.take && f.rate > .5 && !f.choosing;
  const score = () => f.incoming.filter((q) => q.way > .3 && q.way < .9).length * 3 + (f.duo ? 4 : 0) + (S.hud.notes?.l.length || 0) * 2 + (S.hud.alerts?.now ? 2 : 0) + (f.mix?.comes ? 2 : 0); if (what === 'space' && f.spine) { const Q = f.spine; Q.n = f.needs; Q.k = f.cur; Q.g.ready = 0; f.faces?.('bow'); }
  const good = () => { const s = f.s[f.cur], m = at(); if (!calm()) return false; switch (what) { case 'quiet': return f.t > 3 && seen() && !f.incoming.length && !S.hud.alerts?.now; case 'weak': return seen() && f.foes.filter((q) => { const v = st.see(f.mark(q.k)); return v.front && v.x > 60 && v.x < innerWidth - 60 && v.y > 60 && v.y < innerHeight - 60; }).length >= 3; case 'kill': return m && m.front && m.x > innerWidth * .14 && m.x < innerWidth * .86 && m.y > innerHeight * .12 && m.y < innerHeight * .8 && f.into === 'kill'; case 'space': return seen() && f.rail === 'space'; case 'busy': return seen() && score() >= (d.want ?? 12); case 'away': return !m.front || m.x < -40 || m.x > innerWidth + 40 || m.y < -40 || m.y > innerHeight + 40; } };
  let i = 0; while (i++ < 9000 && !S.over && !f.over && !good()) { if (what === 'busy') { d.want = i < 3000 ? 12 : i < 6000 ? 9 : 6; if (i % 240 === 0) f.me.sh = 0, f.me.walls && Object.keys(f.me.walls).forEach((q) => { f.me.walls[q] = 0; }); } f.me.hull = f.me.full * (what === 'quiet' ? 1 : .62); f.me.hurt.length = 0; if (what === 'busy') f.me.hurt.push('engines'); f.me.heat = Math.min(f.me.heat, 50); f.foes.forEach((s, n) => { const low = what === 'kill' || what === 'busy' ? s.k === f.cur : what === 'weak' && n === 1; s.hull = low ? s.full * .3 : s.full; if (low) s.sh = 0; if (what === 'quiet' || what === 'kill' || what === 'space') { s.flare = null; s.T = Math.min(s.T, .5); } }); if (f.threat && f.threat.flare.hit - f.t < .03) S.press('dodge', performance.now()); const m = at(); if (m?.front && what !== 'away') { S.hand.at.x = m.x; S.hand.at.y = m.y; } else if (what === 'away' && i === 1) { S.hand.at.x = innerWidth * .52; S.hand.at.y = innerHeight * .7; f.fix?.(f.foes.map((s) => [s.k, st.see(f.mark(s.k))]).sort((a, b) => (a[1].front ? Math.hypot(a[1].x - innerWidth / 2, a[1].y - innerHeight / 2) : 1e6) - (b[1].front ? Math.hypot(b[1].x - innerWidth / 2, b[1].y - innerHeight / 2) : 1e6)).at(-1)[0]); } window.__go(what === 'kill' ? 8 : 16); }
  const ok = !!good(); if (what === 'away') for (let n = 40; n--;) window.__go(1); /* pictures that nobody waits for pile up without a graphics chip, and the screenshot stands behind all of them */ st.C.render = draw; window.__go(1); return { what, ok, t: +f.t.toFixed(2), score: score(), into: f.into, rail: f.rail, cur: S.hand.at, notes: S.hud.notes?.l.map((n) => n.id), weak: f.foes.filter((s) => f.weak(s.k)).length }; }"""
# the same moment with the marks as they stood before: his numbers at his own ship, and no notes
OLD = "([old]) => { const H = window.lock.hud; if (old) { window.__notes = H.notes; H.notes = false; } else H.notes = window.__notes; window.__go(1); window.__go(1); }"
# the same moment with the names of the gun and the missiles at the ring
FULL = "async ([full]) => { (await import('./lock-alerts.js')).GAUGE.lean = !full; window.__go(1); window.__go(1); }"
CHAIN = "() => { const f = window.lock.f; return { into: f.into, chain: !!f.painting?.chain, painting: !!f.painting, u: f.u, kill: f.duo?.kill, words: window.lock.hud.words.map((w) => w.text) }; }"
# a run of all battles with numbers that this test makes up
MADE = """async () => { const { Run, LENGTH } = await import('./ladder-run.js'), c = new Run(), one = { theirs: .1, shooters: 4, volleys: { n: 8, shots: 20, hits: 9, slipped: 2 }, harm: [{ name: 'Lictor', ship: 'escort', hits: 2, hull: .1, shield: .5 }], off: [12, -20, 31, 8], best: 6, gun: 0, mostLocks: 2, told: { shake: [3, 2], chase: [1, 1] }, unused: ['burn'], kills: [['Ultimatum', 31]], end: null, view: { fps: 118 } };
  for (let n = 0; n < LENGTH; n++) { const i = n % 5, q = c.done({ ...one, salvos: n === 2 || n === 8 ? [[4, .5], [3, .9]] : [], sent: 2, spinal: n === 3 || n === 8 ? [['evaded', .7], ['hit', null]] : [], warned: 2, won: i !== 3, hull: [.9, .7, .5, 0, .3][i], left: [.9, .7, .5, 0, .3][i], secs: [31, 42, 57, 63, 48][i], perMin: [12, 18, 24, 30, 26][i], took: { full: [1, 2, 3, 6, 4][i], grazes: 1 }, dodges: { perfect: [4, 6, 8, 7, 9][i], close: 1, early: 0, missed: 1 }, shots: { all: [7, 9, 11, 8, 10][i], perfect: 4 }, flight: { behind: .3, breaks: i + 2, jinks: 3, driven: 1, repairs: [0, 1, 0], spoiled: 1, torn: 2, burn: 6, brakes: 1, past: 1, saw: 0, evades: 2, clean: 1, chase: { held: 11, closes: 172, without: 40, far: 14 }, tails: [[6.2, 'A'], [3.1, 'S'], [2, 'escort'], [4, 'none']] }, windows: { shown: 2, clicked: 1, kill: 1, spare: 0, beside: 0, passed: 1, ended: {} } }); q.word = 'yes'; q.fair = 'partly'; if (q.id === 'elite') c.picks('Gunboat'); if (q.id === 'captain') c.picks('Not sure'); }
  localStorage.setItem('nmb-battles', JSON.stringify({ v: 1, rules: '@RULES@', kind: 'battles', id: 'battles-e2e', when: new Date().toISOString(), level: 'normal', seed: 1, done: true, stopped: false, fps: 118, fights: c.fights })); }"""
FITS = """() => { const l = []; for (const e of document.querySelectorAll('#start h1,#start p,#start button,#start span,#end p,#end button,#end dt,#end dd')) { if (!e.textContent || !e.checkVisibility()) continue; const q = e.getBoundingClientRect(); if (q.left < -1 || q.right > innerWidth + 1 || e.closest('#start') && (q.top < -1 || q.bottom > innerHeight + 1)) l.push(e.textContent.slice(0, 40)); } return l; }"""


ONLY = os.environ.get("LADDER_RUNS", "").split()  # a short part: start (only the start and the table), battles (the briefs, the moments and the questions), hand (the menu on E with the real mouse, a repair, a repair that is lost, a pause). Empty: all of it


GONE = set()


def missing(e, wrong):
    """A file that the page asks for and does not get: its address once. The sounds are not in the repository, only on the served page."""
    name = e.url.split("?")[0]
    if e.status < 400 or name in GONE:
        return
    GONE.add(name)
    if "/sounds/" in name or name.endswith("/favicon.ico"):
        return
    print("ladder MISSING", e.status, name, flush=True)
    wrong.append(f"missing {name}")


def play(b, home, size, wrong):
    tag, t0 = f"ladder-{size[0]}", time.time()
    p = b.new_page(viewport={"width": size[0], "height": size[1]})
    p.set_default_timeout(150_000)
    p.add_init_script(CLOCK)
    p.add_init_script(STORE)
    p.on("pageerror", lambda e: wrong.append(f"{tag} page error {str(e)[:600]}"))
    p.on("console", lambda e: None if "404" in e.text else heard(e, "ladder", wrong))  # that line names no file: missing() does
    p.on("response", lambda e: missing(e, wrong))
    p.goto(home)
    p.wait_for_selector("#start h1")
    p.wait_for_timeout(700)

    def look(name):
        show(p, f"{tag}-{name}")
        bad = p.evaluate(FITS)
        if bad:
            wrong.append(f"{name} {size[0]} does not fit: {bad}")
        print(f"ladder {tag} {name}, real {time.time() - t0:.0f} s", flush=True)

    def begin(name):
        p.evaluate(JUMP, name)
        p.wait_for_selector("#end .ships")
        p.wait_for_timeout(200)
        if name != "elite":
            look(f"brief-{name}")
        p.click("text=Start the battle")
        p.wait_for_function("() => window.lock?.f?.wings && window.lock.stage && !window.lock.over && !window.lock.busy", polling=300)
        p.evaluate("() => { const st = window.lock.stage; if (!st.pace) st.tune(16); st.pace.hold = true; st.pace.step = 0; st.apply(); }")

    look("start")
    if "hand" not in ONLY:  # the table first: it costs nothing, and a runner that dies later does not take it along
        p.evaluate(MADE.replace("@RULES@", rules()))
        p.goto(home)
        p.wait_for_selector("#start h1")
        p.click("text=Show your last results")
        p.wait_for_timeout(400)
        look("table")
        if p.locator("#end .battles tbody tr").count() != 12:
            wrong.append(f"the table has {p.locator('#end .battles tbody tr').count()} rows")
        p.evaluate("() => localStorage.removeItem('nmb-battles')")
        p.goto(home)
        p.wait_for_selector("#start h1")
        p.wait_for_timeout(700)
    p.evaluate("() => { const h = window.lock.hand, go = h.move.bind(h); window.__moves = []; h.move = (e, W, H) => { const was = { ...h.at }; go(e, W, H); if (window.__moves.length < 40) window.__moves.push([e.isTrusted ? 'browser' : 'test', h.held ? 'held' : 'free', e.clientX | 0, e.clientY | 0, e.movementX | 0, e.movementY | 0, was.x | 0, was.y | 0, h.at.x | 0, h.at.y | 0]); }; }")
    battles = not ONLY or "battles" in ONLY
    if battles or "hand" in ONLY:
        p.click("#start button.main")
        p.wait_for_selector("#end .ships")
    if battles:
        for name, moments in (("runner", ("far", "burn", "catch")), ("tail", ("behind", "brake", "past")), ("pack", ("repair",)), ("elite", ("dodge",)), ("all", ("salvo", "aimed")), ("six", ("edge",))):
            begin(name)
            for what in moments:
                s = p.evaluate(CHASE, [what])
                print("ladder battle", name, json.dumps(s), flush=True)
                look(f"{name}-{what}")
                if not s["ok"] or s["drawn"] < s["ships"]:
                    wrong.append(f"{name} {what}: {s}")
            if name != "elite":
                continue
            p.evaluate(ENDS, [True])  # the questions and the comment on one screen, and here the one for the best pilot too, with the shape of each ship
            p.evaluate("() => window.__go(600)")
            p.wait_for_timeout(500)
            look("asks")
            if p.locator("#end .words button.craft svg").count() != 2:
                wrong.append("the question does not show the two ships")
            p.keyboard.press("1")
            p.keyboard.press("2")
            p.click("#comment")
            p.keyboard.type("Wave 3 of 4")  # the numbers belong to the comment now
            answers = p.locator("#end .questions button[aria-pressed=true]").count()
            if answers != 2 or p.input_value("#comment") != "Wave 3 of 4" or p.locator("#end .questions button.main").is_enabled():
                wrong.append(f"a key in the comment changed the answers: {answers}")
            p.click("#end h1, #end .big")
            p.keyboard.press("3")
            p.keyboard.press("1")
            p.wait_for_timeout(200)
            look("asks-done")
            if not p.locator("#end .questions button.main").is_enabled():
                wrong.append("Next stays shut after all answers")
            kept = p.evaluate("() => (JSON.parse(localStorage.getItem('nmb-battles'))?.fights || []).map((q) => [q.word, q.hard, q.fair, q.note])")
            print("ladder answers", json.dumps(kept), flush=True)
            p.click("#end .questions button.main")
    if "hand" in ONLY or not ONLY:  # what stands round the ring of his target, before and after, and one real click in the kill window
        begin("pack")
        for what in ("quiet", "busy", "weak", "kill", "space", "away"):
            s = p.evaluate(RING, [what])
            print("ladder ring", json.dumps(s), flush=True)
            if not s["ok"]:
                wrong.append(f"ring {what}: {s}")
            look(f"ring-{what}")
            if what in ("quiet", "busy"):
                p.evaluate(OLD, [True])
                look(f"ring-{what}-before")
                p.evaluate(OLD, [False])
                p.evaluate(FULL, [True])
                look(f"ring-{what}-names")
                p.evaluate(FULL, [False])
            if what == "kill" and s["ok"]:
                p.mouse.move(s["cur"]["x"], s["cur"]["y"])
                was = p.evaluate(CHAIN)
                p.mouse.click(s["cur"]["x"], s["cur"]["y"])
                p.evaluate("() => window.__go(16)")
                now = p.evaluate(CHAIN)
                print("ladder ring click", json.dumps([was, now]), flush=True)
                if not now["chain"]:
                    wrong.append(f"a click of the browser in the kill window opens no chain: {was} {now}")
                look("ring-chain")
                p.evaluate("() => { const f = window.lock.f, C = window.lock.stage.C, draw = C.render; C.render = () => {}; for (let i = 0; i < 900 && f.painting; i++) { if (i === 60) f.resume?.(); window.__go(16); } C.render = draw; }")
        begin("tail")
        if size[0] > 1366:
            p.close()
            return
        p.evaluate(CHASE, ["begins"])
        # the menu with the real mouse: does the browser hold it, and does the cursor come back to its place?
        p.evaluate("() => { const S = window.lock; S.right = S.weave = false; S.f.crew.rests = 0; window.__go(16); /* the cross stands where the hand is, not where the test before had put it */ }")  # FLOWN presses the dodge and never lets it go. She wove on, the crew waited (run 1140: 5 of 5 s left after a second), and the ring was drawn in its faint state
        h = p.evaluate(HAND)
        print("ladder hand before", json.dumps(h), flush=True)
        print("ladder hand moved by [who, mouse, client x, y, movement x, y, cursor before, after]", json.dumps(p.evaluate("() => window.__moves")), flush=True)
        x, y = h["cur"]

        def hand(dx, dy):  # a held mouse gives the page only its way (movementX), and a mouse move of Playwright has none while it is held: seen in run 1138, 20 moves and the cross stood still
            nonlocal x, y
            x, y = x + dx, y + dy
            p.evaluate("([x, y, dx, dy]) => { document.getElementById('marks').dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x, clientY: y, movementX: dx, movementY: dy })); window.__go(16); }", [x, y, dx, dy])

        hand(h["ship"][0] - x, h["ship"][1] - y)
        p.keyboard.down("e")
        for want, dx, dy in (("pulse", 5, -14), (None, -5, 14), ("shield", 15, 8)):
            for _ in range(5):
                hand(dx, dy)
            h = p.evaluate(HAND)
            print("ladder hand in the menu", want, json.dumps(h), flush=True)
            if h["hot"] != want:
                wrong.append(f"the menu shows {h['hot']}, not {want}")
            if want:
                look(f"menu-{want}")
        p.evaluate("() => { const f = window.lock.f; f.me.sh = 0; if (f.me.walls) for (const q in f.me.walls) f.me.walls[q] = 0; window.__go(16); }")
        p.keyboard.up("e")
        p.evaluate("() => window.__go(16)")
        h = p.evaluate(HAND)
        print("ladder hand after", json.dumps(h), flush=True)
        look("repair-begins")
        if h["now"] != "shield" or max(abs(h["cur"][i] - h["ship"][i]) for i in (0, 1)) > 60:
            wrong.append(f"after the menu: {h}")
        for _ in range(4):
            hand(-6, -3)
        print("ladder hand moves on", json.dumps(p.evaluate(HAND)), flush=True)
        p.evaluate("() => { const f = window.lock.f; f.strikes = () => {}; /* nothing hits him for this second, or the work is lost */ const C = window.lock.stage.C, draw = C.render; C.render = () => {}; for (let i = 0; i < 60; i++) { if (i === 59) C.render = draw;  for (const s of f.foes) { s.flare = null; s.T = Math.min(s.T, .5); } window.__go(16); } delete f.strikes; }")
        print("ladder hand repair", json.dumps(p.evaluate("() => { const c = window.lock.f.crew; return { now: c.now, waits: c.waits, did: c.did }; }")), flush=True)
        look("repair")
        if not p.evaluate("() => { const N = window.lock.f.crew.now; return !!N && N.left < N.secs - .3 && !window.lock.f.crew.waits; }"):
            wrong.append("the work does not go on")
        print("ladder hand lost", json.dumps(p.evaluate("() => { const S = window.lock, f = S.f; f.strikes(f.foes[0], 1); const C = S.stage.C, draw = C.render; C.render = () => {}; for (let i = 0; i < 24; i++) { if (i === 23) C.render = draw;  for (const s of f.foes) { s.flare = null; s.T = Math.min(s.T, .5); } window.__go(16); } return { now: f.crew.now, did: f.crew.did, words: S.hud.words.map((w) => w.text) }; }")), flush=True)
        look("repair-lost")
        # a pause gives the mouse back, and he takes it again: the cursor belongs where it was, not in the corner
        was = p.evaluate(HAND)["cur"]
        p.evaluate("() => { window.__moves.length = 0; }")
        p.keyboard.press("Escape")
        p.wait_for_selector("#wait button", state="visible")
        p.click("#wait button >> nth=0")
        p.wait_for_function("() => !window.lock.paused && document.pointerLockElement", timeout=20000)
        p.wait_for_timeout(500)
        h = p.evaluate(HAND)
        print("ladder hand after a pause: before", json.dumps(was), "after", json.dumps(h), "moved by", json.dumps(p.evaluate("() => window.__moves.splice(0)")), flush=True)
        if h["cur"][0] < 5 and h["cur"][1] < 5:
            wrong.append(f"after a pause the cursor stands at {h['cur']}, before it at {was}")
    p.close()


SIZES = [s for s in ((1366, 768), (2560, 1263)) if str(s[0]) in os.environ.get("LADDER_SIZES", "1366 2560").split()]


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] the difficulty test: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    out = Path(tempfile.mkdtemp()) / "page"
    made = subprocess.run(["node", "--expose-internals", str(ROOT / "previews" / "westerlund" / "page.cjs"), str(out), "ladder"], capture_output=True, text=True, timeout=120, check=False)
    print("ladder", (made.stdout + made.stderr).strip()[:900], flush=True)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(out)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    wrong = []
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        for size in SIZES if "hand" not in ONLY else [(1366, 768), (2560, 1263)]:
            try:
                play(b, f"http://127.0.0.1:{srv.server_address[1]}/index.html?fine", size, wrong)  # fine: the full picture without a graphics chip; without it there is no st.pace
            except Exception as e:  # the other size still counts
                wrong.append(f"{size[0]} {str(e)[:900]}")
        b.close()
    srv.shutdown()
    print("ladder sounds that only the served page has:", sum("/sounds/" in n for n in GONE), flush=True)
    print("ladder FAULTS", (wrong + [f"black: {n}" for n in BLACK]) or "none", flush=True)
    print("the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
