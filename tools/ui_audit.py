#!/usr/bin/env python3
"""Measure phone/desktop readability and touch-target rules on a static HTML page (previews, tools, studio pages).

  python3 tools/ui_audit.py PAGE.html|URL [...] [--widths 390,1280] [--themes dark,light] [--shots DIR] [--setup JS] [--init JS] [--wait MS]

For each page x width x theme it loads the page in headless Chromium (tools/browser.py launch), sets
<html data-theme=...> when the page supports themes, and reports:
  targets<44  visible controls (button, a, input, select, summary, [role=button|tab|switch]) whose box is under
              44x44 CSS px. Range inputs count their box height. 44 px is WCAG 2.5.5 / Apple HIG; 24 px is the AA floor.
  targets<24  same, under 24 px (WCAG 2.2 AA 2.5.8 minimum).
  text<12 / text<16   visible text nodes whose computed font size is under 12 px / 16 px.
  contrast<4.5  visible text whose colour against the blended background behind it is under 4.5:1 (large text
              >=24 px or >=18.66 px bold uses 3:1). Backgrounds are alpha-blended up the ancestor chain; background
              images and gradients are ignored, so treat this as a token check, not a full WCAG audit.
  overflowX   page wider than the viewport (horizontal scroll).
--init runs JS before the page's own scripts (for example a stand-in window.claude db); --setup runs JS after load
(for example to open a panel); --wait sets the pause before measuring. Pages that fetch data need an http URL. --shots saves a full-page PNG per run.
Numbers are layout facts at one moment; they do not cover screen readers, focus order or zoom.
"""
import argparse, json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).parent))
from browser import launch

MEASURE = r"""() => {
const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e);
  return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0 && !e.closest('[hidden],.sr-only'); };
const rgba = c => { const m = c.match(/[\d.]+/g) || [0,0,0,0]; return [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]]; };
const blend = (top, bot) => { const a = top[3]; return [0,1,2].map(i => top[i]*a + bot[i]*(1-a)).concat(1); };
const bgOf = e => { const stack = []; for (let n = e; n; n = n.parentElement) { const c = rgba(getComputedStyle(n).backgroundColor); if (c[3] > 0) stack.push(c); if (c[3] >= 1) break; }
  let b = rgba(getComputedStyle(document.documentElement).backgroundColor); if (b[3] < 1) b = [255,255,255,1];
  for (let i = stack.length - 1; i >= 0; i--) b = blend(stack[i], b); return b; };
const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v/12.92 : ((v+.055)/1.055)**2.4; }; return .2126*f(c[0]) + .7152*f(c[1]) + .0722*f(c[2]); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); };
const ctrls = [...document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=switch]')].filter(vis);
const small = ctrls.map(e => { const r = e.getBoundingClientRect(); return {e, w: Math.round(r.width), h: Math.round(r.height)}; });
const lbl = e => (e.getAttribute('aria-label') || e.textContent || e.type || e.tagName).trim().slice(0, 24);
const t44 = small.filter(x => x.w < 44 || x.h < 44), t24 = small.filter(x => x.w < 24 || x.h < 24);
const texts = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
for (let n; (n = w.nextNode());) { if (!n.textContent.trim()) continue; const p = n.parentElement; if (p && vis(p)) texts.push(p); }
const uniq = [...new Set(texts)];
let lo12 = 0, lo16 = 0, lowC = [], minC = 99;
for (const p of uniq) { const s = getComputedStyle(p), fs = parseFloat(s.fontSize); if (fs < 12) lo12++; if (fs < 16) lo16++;
  const c = rgba(s.color); const bg = bgOf(p); const fg = blend(c, bg); const r = ratio(fg, bg);
  const large = fs >= 24 || (fs >= 18.66 && +s.fontWeight >= 700); const need = large ? 3 : 4.5;
  minC = Math.min(minC, r); if (r < need) lowC.push(`${p.textContent.trim().slice(0,20)}=${r.toFixed(2)}`); }
return { controls: ctrls.length, 'targets<44': t44.length, 'targets<24': t24.length, 'text nodes': uniq.length, 'text<12': lo12, 'text<16': lo16,
  'contrast<4.5': lowC.length, 'min contrast': +minC.toFixed(2), overflowX: document.documentElement.scrollWidth > innerWidth,
  examples44: t44.slice(0, 6).map(x => `${lbl(x.e)} ${x.w}x${x.h}`), examplesContrast: lowC.slice(0, 4) };
}"""


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('pages', nargs='+')
    ap.add_argument('--widths', default='390,1280')
    ap.add_argument('--themes', default='dark,light')
    ap.add_argument('--shots', default='')
    ap.add_argument('--setup', default='')
    ap.add_argument('--init', default='')
    ap.add_argument('--wait', type=int, default=250)
    ap.add_argument('--json', action='store_true', help='print one JSON object per run')
    a = ap.parse_args()
    out = Path(a.shots) if a.shots else None
    if out:
        out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        b = launch(pw.chromium)
        for page_path in a.pages:
            url = page_path if page_path.startswith('http') else Path(page_path).resolve().as_uri()
            for w in map(int, a.widths.split(',')):
                for th in a.themes.split(','):
                    pg = b.new_page(viewport={'width': w, 'height': 844 if w < 700 else 900}, device_scale_factor=1)
                    pg.add_init_script(f"try{{localStorage.setItem('ui-audit-theme','{th}')}}catch(e){{}}")
                    if a.init:
                        pg.add_init_script(a.init)
                    pg.goto(url)
                    pg.evaluate(f"document.documentElement.dataset.theme='{th}'")
                    if a.setup:
                        pg.evaluate(a.setup)
                    pg.wait_for_timeout(a.wait)
                    r = pg.evaluate(MEASURE)
                    tag = f'{Path(page_path.split('?')[0]).stem} {w}px {th}'
                    if out:
                        pg.screenshot(path=str(out / f"{Path(page_path.split('?')[0]).stem}-{w}-{th}.png"), full_page=True)
                    if a.json:
                        print(json.dumps({'run': tag, **r}))
                    else:
                        ex = '; '.join(r.pop('examples44') + r.pop('examplesContrast'))
                        print(tag.ljust(28), ' '.join(f'{k}={v}' for k, v in r.items()), ('| ' + ex) if ex else '')
                    pg.close()
        b.close()


if __name__ == '__main__':
    main()
