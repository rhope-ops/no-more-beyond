"""Behavior contracts for the approved combat redesign. No reference-equivalence claim."""
import asyncio,json,mimetypes,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools'))
from equiv_scenarios import Server,BROWSER_ARGS,evaluate
from playwright.async_api import async_playwright
mimetypes.add_type('text/javascript','.mjs')
async def main():
    script='() => {\n'+(ROOT/'tests/scenarios/common.js').read_text(encoding='utf-8')+'\n'+(ROOT/'tests/response/checks.js').read_text(encoding='utf-8')+'\n}'
    with Server(ROOT) as url:
        async with async_playwright() as pw:
            browser=await pw.chromium.launch(args=BROWSER_ARGS)
            try:result=await evaluate(browser,url,script)
            finally:await browser.close()
    cases=result['phases'];failed=not isinstance(cases,dict) or bool(result['errors'])
    if isinstance(cases,dict):
        for name,case in cases.items():
            print(('PASS ' if case['pass'] else 'FAIL ')+name+(' '+case.get('error','') if not case['pass'] else ''))
            failed|=not case['pass']
    for error in result['errors']:print('ERROR',error)
    if '--json' in sys.argv:Path(sys.argv[sys.argv.index('--json')+1]).write_text(json.dumps(result,indent=2),encoding='utf-8')
    print('RESPONSE FAIL' if failed else 'RESPONSE PASS')
    return int(failed)
if __name__=='__main__':sys.exit(asyncio.run(main()))
