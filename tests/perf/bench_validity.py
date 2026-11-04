"""Run the real headless bench with one forced 500 ms stall; verify invalidity and one retry.

  python3 tests/perf/bench_validity.py

Uses the production 3 s warm-up / 15 s window. Device FPS is not measured here.
"""
import json
import pathlib
import sys
ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools'))
from equiv_scenarios import Server, BROWSER_ARGS
from playwright.sync_api import sync_playwright

with Server(ROOT) as url, sync_playwright() as pw:
    browser = pw.chromium.launch(args=BROWSER_ARGS)
    page = browser.new_page(viewport={'width': 640, 'height': 360})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url + '/index.html#bench=swarm-1500', timeout=120000)
    page.wait_for_function("document.querySelector('#bench-panel')?.textContent.includes('measuring')", timeout=120000)
    page.evaluate('''() => {
      const until = performance.now() + 500;
      while(performance.now() < until) {} // force a real main-thread stall, not a fabricated result
    }''')
    page.wait_for_function('window.NMB_BENCH', timeout=180000)
    data = page.evaluate('window.NMB_BENCH')
    browser.close()
assert not errors, errors
out = ROOT / 'docs/audit/T04-bench-validity.json'
out.write_text(json.dumps({'forcedStallMs': 500, 'pageErrors': errors, **data}, indent=2) + '\n')
rows = data['attempts']
assert len(rows) == 2, rows
assert rows[0]['attempt'] == 1 and not rows[0]['valid'], rows[0]
assert max(rows[0]['worstMs'], rows[0]['worstCallbackMs']) >= 500, rows[0]
assert rows[1]['attempt'] == 2, rows[1]
assert len(data['results']) == 1 and data['results'][0] == rows[1]
for row in rows:
    assert row['spikes']['clock'] == 'browser-rAF'
    assert row['spikes']['total'] <= row['rafOver20'], row
    assert abs(sum(row['refreshIntervalPct'].values()) - 100) < 1e-8
print('BENCH BROWSER PASS: real 500 ms stall INVALID, one retry, attempts retained, spike counts bounded by rAF >20 ms')
print('retry:', rows[1]['status'])
