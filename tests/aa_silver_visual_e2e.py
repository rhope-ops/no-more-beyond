"""Two ships of The Congress in their silver. TEMPORARY, not a check: only a manual run draws, and it stops the job on purpose."""
import base64
import functools
import http.server
import os
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from browser import launch  # noqa: E402

PAGE = """<!doctype html><meta charset=utf-8><style>html,body{margin:0;background:#000}canvas{display:block;width:960px;height:720px}</style><canvas id=c></canvas>
<script type=importmap>{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/"}}</script>
<script type=module>
import { THREE, V, film } from './duel-fx.js'; import { makeSky, newLight } from './stage.js'; import { ship } from './game-models.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'; import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'; import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'; import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
const q = new URLSearchParams(location.search), canvas = document.querySelector('#c'), R = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.setSize(960, 720, false);
const C = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })), pass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera()), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .55, .82); C.addPass(pass); C.addPass(bloom); C.addPass(new OutputPass()); newLight(R, bloom).set(true); C.setSize(960, 720);
const sky = (scene, o = {}) => { const tmp = new THREE.Scene(), { stars } = makeSky(R, tmp, { size: 768, ...o }); scene.background = tmp.background; scene.environment = tmp.environment; const st = new THREE.Points(stars.geometry, stars.material); st.frustumCulled = false; st.renderOrder = -1; scene.add(st); return { stars: st }; };
const views = [[-1.45, .22, 1.05], [-1.2, -.18, -1.35], [1.5, .3, 1.0]]; let n = 0;
const v = await film({ loop: 1e9, sky: { a: '#05070b', b: '#24364a', c: '#46301f', dust: .5 }, sun: 700, light: [1.15, .85, .8], near: 2, ships: [['A', q.get('m'), 0, 0, 0, Math.PI]], shots: [[0, { p: [0, 0, 0], l: [0, 0, 0], f: 34 }]] }, (api) => { api.cam.far = 9e4 + 9 * q.get('s'); return (t, from, at) => { from.set(...views[n].map((x) => x * +q.get('s'))); at.set(0, 0, 0); }; })({ THREE, R, small: false, calm: false, sky, undo() {}, purge() {}, ship });
pass.scene = v.scene; pass.camera = v.cam; window.draw = (i) => { n = i; v.cam.aspect = 960 / 720; v.step(0); C.render(); v.step(0); C.render(); return true; }; window.ready = true;
</script>"""

def show(p, name):
    data = base64.b64encode(p.screenshot(type="jpeg", quality=88)).decode()
    print(f"@@{name}.jpg")
    for j in range(0, len(data), 3000):
        print(data[j:j + 3000])
    print("@@END", flush=True)


def serve(body, route):
    route.fulfill(body=body, content_type="text/javascript")


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch" or int(os.environ["GITHUB_RUN_NUMBER"]) % 2:
        print("[SKIP] pictures of the silver ships: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/"
    fleet = (ROOT / "previews/westerlund/fleet-cng.js").read_text(encoding="utf-8")
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        for m, size, shots, name in [("cngOship2", 600, (0, 2), "diamond"), ("cngAship2", 500, (0, 2), "star"), ("cngOship4", 4200, (0,), "plenary"), ("cngOcarrier1", 1500, (0,), "carrier"), ("cngRrole8", 700, (0,), "last-word"), ("cngRrole2", 700, (0,), "filibuster"), ("cngOfighter1", 30, (0,), "fighter"), ("cngPstation2", 3000, (0,), "station")]:
            p = b.new_page(viewport={"width": 960, "height": 720})
            p.set_default_timeout(100_000)
            p.on("pageerror", lambda e: print("westerlund Error page", str(e)[:900], flush=True))
            p.on("console", lambda e: print("westerlund console", e.text[:900], flush=True) if e.type == "error" else None)
            p.route("**/aa-silver.html*", lambda r: r.fulfill(body=PAGE, content_type="text/html"))
            try:
                p.goto(f"{base}aa-silver.html?m={m}&s={size}")
                p.wait_for_function("window.ready")
                for i in shots:
                    p.evaluate("(i) => draw(i)", i)
                    show(p, f"{name}-{i}")
            except Exception as e:  # the other pictures still count
                print("westerlund Error", name, str(e)[:900], flush=True)
            p.close()
        for fine in (True, False):  # the fight itself, sharp, and as a slow computer shows it with the light hull
            p = b.new_page(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
            p.set_default_timeout(100_000)
            try:
                pace = (ROOT / "previews/westerlund/pace.js").read_text(encoding="utf-8")
                if fine:
                    p.route("**/pace.js", functools.partial(serve, pace.replace("FINE = 17.6", "FINE = 1e9")))
                p.goto(f"{base}duel.html")
                p.locator("[data-act=go]").first.wait_for()
                p.locator("[data-act=go]").first.dispatch_event("click")
                p.wait_for_timeout(9000)
                p.add_style_tag(content="#marks,header{visibility:hidden}")
                show(p, f"fight-{'sharp' if fine else 'light'}")
            except Exception as e:
                print("westerlund Error", str(e)[:900], flush=True)
            p.close()
        b.close()
    srv.shutdown()
    print("westerlund the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
