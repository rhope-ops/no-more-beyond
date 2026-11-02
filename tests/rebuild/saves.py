"""Compare exact save read/write traces across isolated current/reference builds."""
import asyncio, json, mimetypes, subprocess, sys, tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools'))
from equiv_scenarios import Server,BROWSER_ARGS,evaluate
from playwright.async_api import async_playwright
mimetypes.add_type('text/javascript','.mjs')
async def observe(root):
    with Server(root) as url:
        async with async_playwright() as pw:
            browser=await pw.chromium.launch(args=BROWSER_ARGS)
            try: return await evaluate(browser,url,'() => {'+(ROOT/'tests/rebuild/saves.js').read_text(encoding='utf-8')+'}')
            finally: await browser.close()
async def main():
    current=await observe(ROOT)
    result={'working':current}
    if '--ref' in sys.argv:
        ref=sys.argv[sys.argv.index('--ref')+1]
        with tempfile.TemporaryDirectory(prefix='nmb-save-trace-') as tmp:
            subprocess.run(['git','worktree','add','-q','--detach',tmp,ref],check=True)
            try: result['reference']=await observe(Path(tmp))
            finally: subprocess.run(['git','worktree','remove','--force',tmp],check=True)
        assert current==result['reference'], 'save trace differs from reference'
    assert not current['errors'], current['errors']
    assert all(c['idempotent'] for c in current['phases']), 'repeat load changed echoes/skills'
    if '--json' in sys.argv: Path(sys.argv[sys.argv.index('--json')+1]).write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
    print('SAVE TRACES PASS',len(current['phases']),'fixtures',current['digest'])
    return 0
if __name__=='__main__': sys.exit(asyncio.run(main()))
