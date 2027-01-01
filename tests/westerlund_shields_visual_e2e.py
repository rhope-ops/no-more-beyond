"""The shield of each people (previews/westerlund/fx-veil.js) on the graphics card: every kind has to show.

Usage: python3 tests/westerlund_shields_visual_e2e.py [--target server|bundle] [--out-dir DIR]

Draws the six kinds of shield round a dark ball, each also with four sides (one of them red, one gone), each in a picture of its own, in a headless browser on a local server. A kind passes
when the card takes its program and its picture is brighter than the ball alone. Two kinds failed this for days and nobody saw it.
The names in the text of the programs, without a browser: previews/westerlund/fx-veil.test.mjs.
Exit 0 only when every check passes. With --out-dir it writes the pictures there.
"""
import argparse
import base64
import functools
import http.server
import re
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

DRAW = """async () => {
  const { THREE } = await import('./fx-core.js'), { Veil, KINDS, OF } = await import('./fx-veil.js'), R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(320, 200, false);
  const sky = new THREE.WebGLCubeRenderTarget(16).texture, out = []; for (const [kind, sides] of [[null], ...KINDS.map((k) => [k]), ...KINDS.map((k) => [k, true])]) {
    const S = new THREE.Scene(), C = new THREE.PerspectiveCamera(40, 1.6, 1, 2000), g = new THREE.Group(), ball = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 20), new THREE.MeshBasicMaterial({ color: '#10141a' })); g.add(ball); S.add(g); C.position.set(60, 60, 260); C.lookAt(0, 0, 0);
    if (kind) { const veil = new Veil({ g, box: new THREE.Box3().setFromObject(ball) }, { kind, sky, sides }); for (let i = 0; i < 90; i++) veil.step(i / 30, 1 / 30, { load: .3, four: { load: [0, .9, .3, 1], up: [1, 1, 1, i < 40 ? 1 : 0] }, hits: [[new THREE.Vector3(.2, .3, .93).normalize(), (i % 30) / 30, 1]] }); }
    R.render(S, C); const c = Object.assign(document.createElement('canvas'), { width: 320, height: 200 }), x = c.getContext('2d'); x.drawImage(R.domElement, 0, 0); const d = x.getImageData(0, 0, 320, 200).data; let sum = 0; for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2]; out.push({ kind: kind && kind + (sides ? '-four' : ''), who: Object.keys(OF).filter((k) => OF[k] === kind).join(' '), sum: sum / (320 * 200), jpg: c.toDataURL('image/jpeg', .8) });
  } return out; }"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", choices=["server", "bundle"], default="server")
    ap.add_argument("--out-dir", default="")
    args = ap.parse_args(argv)
    if args.target != "server":
        print("[SKIP] westerlund shields: runs on the server target")
        return 0
    from playwright.sync_api import sync_playwright

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    folder, fails, errors = ROOT / "previews/westerlund", [], []

    def check(name, ok, detail=""):
        print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" ({detail})" if detail else ""), flush=True)
        if not ok:
            fails.append(name)

    with sync_playwright() as pw:
        browser = launch(pw.chromium, headless=True)
        try:
            p = browser.new_page()
            p.set_default_timeout(120_000)
            p.on("pageerror", lambda e: errors.append(str(e)))
            p.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            where = re.search(r'<script type="importmap">.*?</script>', (folder / "duel.html").read_text(encoding="utf-8"), re.S).group(0)
            url = f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/shields-test.html"
            p.route(url, lambda r: r.fulfill(body=f"<!doctype html><link rel=icon href=data:,>{where}", content_type="text/html"))
            p.goto(url)
            seen = p.evaluate(DRAW)
            if args.out_dir:
                Path(args.out_dir).mkdir(parents=True, exist_ok=True)
                for q in seen:
                    (Path(args.out_dir) / f"shield-{q['kind'] or 'none'}.jpg").write_bytes(base64.b64decode(q["jpg"].split(",")[1]))
            check("six kinds, with one side and with four", len(seen) == 13, " ".join(str(q["kind"]) for q in seen))
            for q in seen[1:]:
                check(f"the shield {q['kind']} shows ({q['who'] or 'all others'})", q["sum"] > seen[0]["sum"] + 1.5, f"{q['sum']:.1f}, the ball alone {seen[0]['sum']:.1f}")
            check("no error on the page", errors == [], "; ".join(errors)[:600])
        finally:
            browser.close()
            srv.shutdown()
    print(f"{'FAIL' if fails else 'PASS'}: westerlund shields, {len(fails)} failed")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
