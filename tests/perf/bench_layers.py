"""Check real layer-pass rows and CSS isolation, including late HUD/Chrono writes.

  python3 tests/perf/bench_layers.py

Runs production measurement windows serially; saves raw observations. This is
functional evidence under SwiftShader, not a device compositor diagnosis.
"""
import json
import pathlib
import sys
ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools'))
from equiv_scenarios import Server, BROWSER_ARGS
from playwright.sync_api import sync_playwright

FLAGS = ['hudfx', 'hud', 'floor', 'c', 'chrono', 'artillery']
with Server(ROOT) as url, sync_playwright() as pw:
    browser = pw.chromium.launch(args=BROWSER_ARGS)
    page = browser.new_page(viewport={'width': 640, 'height': 360})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url + '/index.html#bench=layers', timeout=120000)
    page.wait_for_function('window.NMB_BENCH', timeout=600000)
    data = page.evaluate('window.NMB_BENCH')
    (ROOT / 'docs/audit/T05-layers.json').write_text(json.dumps({'pageErrors': errors, **data}, indent=2) + '\n')
    assert not errors, errors
    assert [r['off'] for r in data['results']] == [None, *FLAGS]
    assert [r['id'] for r in data['results']] == ['layers-' + f for f in ['baseline', *FLAGS]]
    for row in data['results']:
        assert row['probes'] == 1500, row
        assert row['spikes']['total'] <= row['rafOver20'], row
        assert row['attempt'] in (1, 2)
    assert 'layers-baseline off=none' in page.locator('#bench-panel').inner_text()
    assert 'layers-artillery off=artillery' in page.locator('#bench-panel').inner_text()
    # Each URL flag independently; inspect computed styles while game is running.
    for flag in FLAGS:
        page.goto(url + '/index.html#bench=swarm-1500&off=' + flag, timeout=120000)
        page.wait_for_function("document.querySelector('#bench-panel')?.textContent.includes('warming')", timeout=120000)
        observed = page.evaluate('''flag => {
          const css = id => getComputedStyle(document.getElementById(id));
          if (flag === 'hudfx') {
            const node = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            node.setAttribute('filter', 'url(#bar-glow)');
            document.querySelector('#native-hud').append(node);
            return getComputedStyle(node).filter === 'none';
          }
          if (flag === 'hud') return css('native-hud').display === 'none' && css('hud').display === 'none';
          if (flag === 'chrono') {
            for (const id of ['floor', 'swarm']) document.getElementById(id).style.filter = 'brightness(0.4)';
            return css('floor').filter === 'none' && css('swarm').filter === 'none';
          }
          return css(flag).visibility === 'hidden';
        }''', flag)
        assert observed, flag
    # Ordinary play has neither styles nor seeded bench setup. Keyboard exposes layers.
    page.goto(url + '/index.html', timeout=120000)
    assert page.locator('#bench-layer-style').count() == 0
    page.keyboard.press('Shift+B')
    assert page.locator('#bench-chooser').get_by_text('LAYERS', exact=True).count() == 1
    page.get_by_text('CANCEL', exact=True).click()
    assert page.locator('#bench-chooser').count() == 0
    browser.close()
print('LAYERS PASS: baseline + six rows; individual URL flags; late SVG/inline filters; no-flag isolation; Shift+B chooser')
print('row validity:', [(r['id'], r['status']) for r in data['results']])
