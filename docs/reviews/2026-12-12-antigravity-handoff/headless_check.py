import sys, time
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    errs=[]; pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: m.type=="error" and errs.append(m.text))
    pg.goto("file://"+sys.argv[1]); pg.wait_for_function("() => window.__nmb && window.__nmb.getEngine()", timeout=60000)
    time.sleep(8)
    st = pg.evaluate("() => { const e = window.__nmb.getEngine(); return { m25: Boolean(e.m25 && e.m25.enabled), probes: e.probes ? e.probes.length : -1, phase: e.phase, win: e.window }; }")
    pg.keyboard.press("Escape"); time.sleep(0.5)
    menu = pg.evaluate("() => !document.getElementById('modalMenu').hidden")
    pg.screenshot(path="pub_check.png")
    print({"errors": errs[:5], "n_errors": len(errs), **st, "esc_menu": menu})
    b.close()
