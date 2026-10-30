#!/usr/bin/env python3
"""Exercise real draft rendering; synthetic subtitles/tiers stay in browser memory.

Run from the repo root: python3 tests/card-faces/check.py
Screenshots are written alongside this harness. Requires Playwright Chromium.
"""
import contextlib
import functools
import http.server
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SHOTS = Path(__file__).resolve().parent / "screenshots"


def check_sync():
    spec = importlib.util.spec_from_file_location("sync_cards", ROOT / "tools/sync_cards.py")
    sync = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(sync)
    before = json.loads((ROOT / "data/cards.json").read_text())
    with tempfile.TemporaryDirectory() as folder:
        for card in before:
            (Path(folder) / (card["id"] + ".json")).write_text(json.dumps(card))
        target = Path(folder) / (before[0]["id"] + ".json")
        edited = json.loads(target.read_text())
        edited["subtitle"] = "TEST SUBTITLE <NO MARKUP>"
        edited["innate"] = True
        target.write_text(json.dumps(edited))
        exported = sync.load_export(folder)
        card = next(c for c in exported if c["id"] == edited["id"])
        assert sync.to_game(card)["subtitle"] == edited["subtitle"]
        assert sync.to_game(card)["innate"] is True
        assert sync.to_game({"id": "missing"})["subtitle"] == ""
        assert "subtitle" in sync.describe(before[0], card)
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            sync.report(before, exported)
        assert "subtitle" in out.getvalue() and "DESIGN NOTES" in out.getvalue()
        for tier, label in enumerate(sync.RARITIES):
            assert sync.to_game({"id": "tier", "ranks": [{"tier": tier}]})["levels"][0]["rarity"] == label
    assert json.loads((ROOT / "data/cards.json").read_text()) == before


SETUP = """() => {
  sound=false; start(); sound=false; drop=0; need=Infinity;
  for(const key of RING_WEAPONS) acquireWeapon(key);
  p.loadoutChosen=true; state='upgrade';
  document.getElementById('menu').classList.add('hidden');
  document.getElementById('up').classList.remove('hidden');
  const card=EDITOR_COPY.find(c=>c.id==='BMR_force');
  card.subtitle='KINETIC PRECISION';
  window.__faceOriginalPower=RARITIES.slice(0,6).map(r=>[r.weight,r.power]);
}"""

RENDER = """({count,first=0,innate=false}) => {
  p.cardChoices=count;
  const ids=['BLK_force','SWP_force','SLC_force','NAM_force','DRN_force','CLR_force'];
  currentOffers=Array.from({length:count},(_,i)=>({
    ...RING_CARDS.find(u=>u.id===ids[i]),tier:RARITIES[(first+i)%7],
    innate:innate&&i===0
  }));
  renderOffers();
  // Exercise the fixed stat slot with 1, 3, 4 and 5 meaningful rows.
  document.querySelectorAll('#cards .card-values').forEach((block,i)=>{
    const n=[1,3,4,5,3,5][i];
    block.innerHTML=Array.from({length:n},(_,j)=>
      '<div><span>'+['DAMAGE','PIERCE','WIDTH','ECHOES','RANGE'][j]+
      '</span><b>'+((j+1)*100)+'</b><em>→ '+((j+1)*125)+'</em></div>').join('');
    block.dataset.count=n;
  });
}"""

MEASURE = """() => [...document.querySelectorAll('#cards .card')].map(card=>{
  const r=e=>e.getBoundingClientRect(),rect=r(card),stats=card.querySelector('.card-values');
  const subtitle=card.querySelector('.card-subtitle'),rows=[...stats.children];
  return {
    tier:card.dataset.relicTier,innate:card.dataset.innate,
    subtitle:subtitle.textContent,subtitleHeight:r(subtitle).height,
    subtitleGap:r(subtitle).top-r(card.querySelector('h3')).bottom,
    divider:(r(stats).top-rect.top)/rect.height,
    statHeight:r(stats).height/rect.height,
    rowsFit:rows.every(e=>r(e).top>=r(stats).top&&r(e).bottom<=r(stats).bottom),
    margins:[r(rows[0]).top-r(stats).top,r(stats).bottom-r(rows.at(-1)).bottom],
    fits:r(card.querySelector('.card-bottom')).bottom<=rect.bottom+1,
    width:card.clientWidth,height:card.clientHeight,
    label:card.querySelector('.rarity-label').textContent,
    titleFits:card.querySelector('h3').scrollHeight<=card.querySelector('h3').clientHeight+1
  };
})"""


def main():
    check_sync()
    SHOTS.mkdir(exist_ok=True)

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    errors = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
            page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.add_init_script("window.requestAnimationFrame=()=>0")
            page.goto(f"http://127.0.0.1:{server.server_address[1]}/index.html")
            page.wait_for_function("typeof start==='function' && document.readyState==='complete'")
            page.evaluate(SETUP)
            page.evaluate("document.fonts.ready")
            for width, height in [(1920, 1080), (1280, 720)]:
                page.set_viewport_size({"width": width, "height": height})
                for count in [3, 4, 5, 6]:
                    page.evaluate(RENDER, {"count": count, "first": 2 if count==5 else 0, "innate": count==6})
                    page.wait_for_timeout(900)
                    data = page.evaluate(MEASURE)
                    assert len(data) == count
                    assert max(c["divider"] for c in data)-min(c["divider"] for c in data) < .001, data
                    for card in data:
                        assert card["rowsFit"] and card["fits"] and card["titleFits"], card
                        assert abs(card["margins"][0]-card["margins"][1]) < 1.1, card
                        assert card["subtitleHeight"] > 0, card
                        assert -1 <= card["subtitleGap"] <= 4, card
                    assert any(c["subtitle"] for c in data) and any(not c["subtitle"] for c in data)
                    if width==1920 and count in [3,5,6]:
                        page.screenshot(path=str(SHOTS / f"draft-{count}.jpg"), type="jpeg", quality=90)
            # Innate uses the card's own rank rarity without changing the offered tier.
            result = page.evaluate("""() => {
              const u=currentOffers[0],copy=nvnCopy(u),own=nvnCopyLevel(copy,cardCopyRank(u)+1);
              const prior=u.tier; u.innate=true; u.tier=RARITIES[5];
              const style=xenoOfferStyle(u);
              const ok=RARITIES[style.tier].name===own.rarity&&u.tier===RARITIES[5];
              u.tier=prior; return ok;
            }""")
            assert result
            assert page.locator('.relic-spectrum').count() == 1
            assert 'paint' not in page.locator('[data-innate=true]').evaluate('e=>getComputedStyle(e).contain')
            assert page.evaluate("RARITIES.slice(0,6).map(r=>[r.weight,r.power])") == [[55,1],[27,1.3],[12,1.75],[4.5,2.4],[1.3,3.2],[.2,4.5]]
            # Long two-line titles fit, and long descriptions remain scrollable.
            page.evaluate("""() => {
              const card=document.querySelector('#cards .card');
              card.querySelector('h3').textContent='DISTANT ACCUMULATION';
              card.querySelector('.card-copy p').textContent='COMPLETE DESCRIPTION.\\n'.repeat(60);
            }""")
            assert page.evaluate(MEASURE)[0]['titleFits']
            scroll = page.evaluate("""() => {
              const copy=document.querySelector('#cards .card-copy');
              copy.scrollTop=copy.scrollHeight;
              return {overflow:getComputedStyle(copy).overflowY,top:copy.scrollTop,height:copy.clientHeight,full:copy.scrollHeight,
                grid:getComputedStyle(copy.parentElement).gridTemplateRows,
                children:[...copy.parentElement.children].map(e=>[e.className,getComputedStyle(e).display,e.clientHeight,getComputedStyle(e).position])};
            }""")
            assert scroll['overflow']=='auto' and scroll['top']>0, scroll
            page.evaluate(RENDER, {"count": 5, "first": 2})
            halo = page.locator('.relic-halo')
            assert halo.count() == 1
            assert 'paint' not in halo.evaluate('e=>getComputedStyle(e.parentElement).contain')
            assert halo.evaluate("e=>getComputedStyle(e).animationName") == 'relic-transcendent-light'
            page.emulate_media(reduced_motion="reduce")
            assert halo.evaluate("e=>getComputedStyle(e).animationName") == 'none'
            assert float(halo.evaluate("e=>getComputedStyle(e).opacity")) > 0
            # Weight-zero tier is unreachable via the live rarity roll and draft generator.
            assert page.evaluate("""() => {
              if(RARITIES[6].weight!==0)return false;
              for(let i=0;i<10000;i++)if(rollRarity()===RARITIES[6])return false;
              for(const lvl of [1,12,25,38,100]){level=lvl;for(let i=0;i<100;i++){
                buildOffers();if(currentOffers.some(u=>u.tier===RARITIES[6]))return false;
              }}
              return true;
            }""")
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
    print("CARD FACES PASS: sync round-trip, 3–6 offers at 1920/1280, 1/3/4/5 rows, seven tiers, Innate, reduced motion, offer exclusion")


if __name__ == '__main__':
    main()
