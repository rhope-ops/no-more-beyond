"""Check approved runtime labels, event copy, and compatibility-sensitive ids.

Generated Card Editor copy is a separate Claude-owned migration; this checks
runtime registry labels and the code-owned card fallbacks before that provider.
"""
import argparse
import asyncio
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools'))
from equiv_scenarios import BROWSER_ARGS, Server, evaluate
from playwright.async_api import async_playwright

SCRIPT = """() => {
  const paths={...PATH_NAMES}, families=[...GAME.compoundDraft.families];
  const probes=Object.fromEntries(GAME.probes.map(d=>[d.id,d.nick]));
  buildDraftCards();
  const cards=Object.fromEntries(RING_CARDS.filter(c=>GAME.paths.order.includes(c.family)).map(c=>[c.id,c.name]));
  const acquisition=RING_CARDS.find(c=>c.id==='accumulation');
  meta.settings.sound=false;meta.settings.musicVolume=0;start();sound=false;
  const critical=[],notices=[],oldCritical=NMBHUD.critical,oldNotice=NMBHUD.notice,random=Math.random;
  try {
    NMBHUD.critical=(text,...args)=>{critical.push(text);return oldCritical(text,...args);};
    NMBHUD.notice=(text,...args)=>{notices.push(text);return oldNotice(text,...args);};
    const r={x:777,y:777,r:110,h:460,seed:.8711,mega:true};rocks.push(r);awakenSpire(r);
    const h=hives.get(hiveKey(r));h.broken=true;h.brokenAt=time-spireDoorDelay(r)-1;
    time=runClock=120;spawnBudget=GAME.shared.limits.birthsPerFrame;
    const index=GAME.response.eventTypes.indexOf(4);
    if(index<0)throw Error('Lancer swarm fixture unavailable');
    Math.random=()=>(index+.25)/GAME.response.eventTypes.length;
    responseSwarmEvent();
  } finally {NMBHUD.critical=oldCritical;NMBHUD.notice=oldNotice;Math.random=random;}
  return {paths,families,probes,cards,acquisition:{id:acquisition.id,family:acquisition.family,name:acquisition.name},
    pathKeys:[...GAME.paths.order],needle:GAME.spires.nick,critical,notices};
}"""

async def main(args):
    with Server(args.root) as url:
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(args=BROWSER_ARGS)
            try:
                result = await evaluate(browser, url, SCRIPT)
            finally:
                await browser.close()
    if args.json:
        args.json.write_text(json.dumps(result, indent=2) + '\n')
    assert not result['errors'], result['errors']
    data = result['phases']
    expected_paths = {'force': 'PWR', 'generation': 'GEN', 'recurrence': 'AUX'}
    assert data['paths'] == expected_paths, ('path labels', data['paths'])
    assert data['pathKeys'] == ['force', 'generation', 'recurrence'], data['pathKeys']
    expected_cards = {f'{weapon}_{key}': f'{weapon} {label}'
                      for weapon in ('BLK', 'SLC', 'SWP', 'NAM', 'DRN', 'CLR')
                      for key, label in expected_paths.items()}
    assert data['cards'] == expected_cards, data['cards']
    expected_probes = {str(i): name for i, name in enumerate(
        ['Shiver', 'Scythe', 'Monolith', 'The Watcher', 'Lancer', 'Vector', 'Hierarch', 'Torrent'])}
    assert data['probes'] == expected_probes, data['probes']
    assert data['acquisition'] == {'id': 'accumulation', 'family': 'accumulation', 'name': 'Acquisition'}, data['acquisition']
    assert all(label in data['families'] for label in ('PWR', 'GEN', 'AUX', 'Acquisition')), data['families']
    assert not any(label in data['families'] for label in ('Force', 'Generation', 'Recurrence', 'Accumulation')), data['families']
    assert data['needle'] == 'Needle', data['needle']
    assert 'MEGA NEEDLE AWAKENED' in data['critical'], data['critical']
    assert 'LANCER SWARM' in data['notices'], data['notices']
    print('RUNTIME LABELS PASS (18 path labels, 8 existing type labels, acquisition and event copy)')

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--root', type=Path, default=ROOT)
    parser.add_argument('--json', type=Path)
    asyncio.run(main(parser.parse_args()))
