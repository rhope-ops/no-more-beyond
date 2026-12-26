"""Two ships of The Congress in today's skin and in gleaming silver. TEMPORARY, not a check: only a manual run draws, and it stops the job on purpose."""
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
const v = await film({ loop: 1e9, sky: { a: '#05070b', b: '#24364a', c: '#46301f', dust: .5 }, sun: 700, light: [1.15, .85, .8], near: 4, ships: [['A', q.get('m'), 0, 0, 0, Math.PI]], shots: [[0, { p: [0, 0, 0], l: [0, 0, 0], f: 34 }]] }, (api) => { api.cam.far = 9e4; return (t, from, at) => { from.set(...views[n].map((x) => x * 600)); at.set(0, 0, 0); }; })({ THREE, R, small: false, calm: false, sky, undo() {}, purge() {}, ship });
pass.scene = v.scene; pass.camera = v.cam; window.draw = (i) => { n = i; v.cam.aspect = 960 / 720; v.step(0); C.render(); v.step(0); C.render(); return true; }; window.ready = true;
</script>"""

# the silver of the proposal: only the surface changes. bend: how much a face mirrors like a slightly round one, dark: light of the empty sky, rough: of the metal, brush: fine lines along the face
SILVER = {
    "dull": ("3.4", ".02", ".14", ".06", ".56", ".45", ".16", "vec3(.97,1.,1.04)"),
    "twinge": ("3.4", ".016", ".14", ".07", ".47", ".42", ".135", "vec3(.97,1.,1.04)"),
    "twinge-cool": ("3.4", ".016", ".14", ".07", ".47", ".42", ".135", "vec3(.86,.99,1.14)"),
}


def silver(src, name):
    bend, dark, rough, brush, gain, cap, base, tint = SILVER[name]
    sky = f"""vec3 K=normalize(W+(T*q0.x+B*(q0.y-(uLo.y+m*.5)*B.y))/m*{bend}+T*tilt.x*1.6+B*tilt.y*1.6);float hh=K.y,gs=max(dot(K,normalize(vec3(-.50,.74,.45))),0.),br=(texture(uN,vec3(q0.x*.9/m*12.,q0.y*.02/m*12.,.3)).r-.5)*{brush};
 vec3 sky=vec3(.93,.97,1.)*({dark}+.80*exp(-pow((hh-.12)*5.,2.))+.55*smoothstep(.25,.95,hh)*smoothstep(-.6,.9,K.z*.5-K.x*.6)+.5*pow(gs,8.))+vec3(.96,.97,1.)*.26*exp(-pow((hh+.45)*4.,2.));sky*=1.+br*2.;sky=sky/(vec3(1.)+sky*{cap})*{gain}*{tint};"""
    for old, new in [
        ("gA=mix(vec3(.010,.013,.0155),vec3(.052,.060,.064),f*f)*(1.+tone*.5)", f"gA=vec3(.97,1.,1.04)*{base}*(1.+tone*.2)"),
        ("gR=clamp(${o.rough}+", f"gR=clamp({rough}+"),
        ("gM=.12;", "gM=1.;"),
        ("float fr=.10+.90*pow(1.-c,4.)", "float fr=.62+.38*pow(1.-c,3.)"),
        ("+vec3(.075,.115,.125)*v*${o.threads}+vec3(.020,.031,.036)*ri", ""),
        ("gE+=sky*fr*(1.-.8*jo)", "gE+=sky*fr*(1.-.55*jo)"),
        ("if(cell>2.5){gA=vec3(.62,.67,.70)", "if(cell>2.5){gA=vec3(.40,.42,.44)"),
    ]:
        assert src.count(old) == 1, (src.count(old), old)
        src = src.replace(old, new)
    i = src.index(" vec3 sky=vec3(.40,.57,.66)")
    j = src.index("\n", src.index("+vec3(.012,.02,.025);", i))
    return src[:i] + " " + sky + src[j:]


def serve(body, route):
    route.fulfill(body=body, content_type="text/javascript")


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] pictures of the silver ships: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/"
    fleet = (ROOT / "previews/westerlund/fleet-cng.js").read_text(encoding="utf-8")
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        for skin in SILVER:
            for m, name in [("cngOship2", "diamond"), ("cngAship2", "star")]:
                p = b.new_page(viewport={"width": 960, "height": 720})
                p.set_default_timeout(100_000)
                p.on("pageerror", lambda e: print("westerlund Error page", str(e)[:900], flush=True))
                p.on("console", lambda e: print("westerlund console", e.text[:900], flush=True) if e.type == "error" else None)
                p.route("**/aa-silver.html*", lambda r: r.fulfill(body=PAGE, content_type="text/html"))
                if skin != "today":
                    body = silver(fleet, skin)
                    p.route("**/fleet-cng.js", functools.partial(serve, body))
                try:
                    p.goto(f"{base}aa-silver.html?m={m}")
                    p.wait_for_function("window.ready")
                    for i in (0, 2):
                        p.evaluate("(i) => draw(i)", i)
                        data = base64.b64encode(p.screenshot(type="jpeg", quality=88)).decode()
                        print(f"@@{skin}-{name}-{i}.jpg")
                        for j in range(0, len(data), 3000):
                            print(data[j:j + 3000])
                        print("@@END", flush=True)
                except Exception as e:  # the other pictures still count
                    print("westerlund Error", str(e)[:900], flush=True)
                p.close()
        for skin in SILVER:  # the fight itself, as the orders show it
            p = b.new_page(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
            p.set_default_timeout(100_000)
            if skin != "today":
                p.route("**/fleet-cng.js", functools.partial(serve, silver(fleet, skin)))
            try:
                pace = (ROOT / "previews/westerlund/pace.js").read_text(encoding="utf-8")
                p.route("**/pace.js", functools.partial(serve, pace.replace("FINE = 17.6", "FINE = 1e9")))  # a sharp picture on a slow computer
                p.goto(f"{base}duel.html")
                p.locator("[data-act=go]").first.wait_for()
                p.locator("[data-act=go]").first.dispatch_event("click")
                p.wait_for_timeout(6000)
                p.add_style_tag(content="#marks,header{visibility:hidden}")
                data = base64.b64encode(p.screenshot(type="jpeg", quality=90)).decode()
                print(f"@@{skin}-fight.jpg")
                for j in range(0, len(data), 3000):
                    print(data[j:j + 3000])
                print("@@END", flush=True)
            except Exception as e:
                print("westerlund Error", str(e)[:900], flush=True)
            p.close()
        b.close()
    srv.shutdown()
    print("westerlund the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
