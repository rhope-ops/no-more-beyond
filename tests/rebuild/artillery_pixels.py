"""Exact Canvas pixel comparison for committed artillery warnings and impacts."""
import asyncio,hashlib,json,mimetypes,subprocess,sys,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from equiv_scenarios import Server,BROWSER_ARGS,evaluate
from playwright.async_api import async_playwright
mimetypes.add_type('text/javascript','.mjs')
SCRIPT='''() => {COMMON
 fresh();equip();p.inv=1e9;const e=makeEnemy();configureProbe(e,7,false);Object.assign(e,{x:p.x+200,y:p.y+100,emerge:0});RESPONSE.intelligence=1;fireArtilleryVolley();updateArtillery(.4);
 const frames=[];for(const progress of [0,.3,.8,1,1.12,1.3]){for(const s of artilleryShells){s.age=s.duration*progress;s.hit=s.age>=s.duration;}draw();frames.push({label:String(progress),cells:artilleryShells.length,pixels:canvas.toDataURL()});}return frames;
}'''.replace('COMMON',(ROOT/'tests/scenarios/common.js').read_text(encoding='utf-8'))
async def observe(root):
    with Server(root) as url:
        async with async_playwright() as pw:
            b=await pw.chromium.launch(args=BROWSER_ARGS)
            try:r=await evaluate(b,url,SCRIPT)
            finally:await b.close()
    assert not r['errors'],r['errors']
    assert all(x['cells']>1 for x in r['phases']), 'field was not exercised'
    return [{'label':x['label'],'cells':x['cells'],'pixels':hashlib.sha256(x['pixels'].encode()).hexdigest()} for x in r['phases']]
async def main():
    working=await observe(ROOT);r={'working':working}
    if '--ref' in sys.argv:
        with tempfile.TemporaryDirectory(prefix='nmb-artillery-pixels-') as tmp:
            subprocess.run(['git','worktree','add','-q','--detach',tmp,sys.argv[sys.argv.index('--ref')+1]],check=True)
            try:r['reference']=await observe(Path(tmp))
            finally:subprocess.run(['git','worktree','remove','--force',tmp],check=True)
        assert working==r['reference'],'artillery pixels changed'
    if '--json' in sys.argv:Path(sys.argv[sys.argv.index('--json')+1]).write_text(json.dumps(r,indent=2)+'\n',encoding='utf-8')
    print('ARTILLERY PIXELS PASS',len(working),'warning/impact phases')
if __name__=='__main__':asyncio.run(main())
