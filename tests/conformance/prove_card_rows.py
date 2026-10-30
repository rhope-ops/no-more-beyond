#!/usr/bin/env python3
"""Prove row generation stability, preservation, formatting and mismatch sensitivity."""
import asyncio,copy,hashlib,json,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'tools'))
import card_rows as cr
import audit_cards as audit
from equiv_scenarios import Server, BROWSER_ARGS, evaluate
from playwright.async_api import async_playwright

async def main():
 cards=json.loads((cr.ROOT/'data/cards.json').read_text());rows=json.loads((cr.ROOT/'data/card-rows.json').read_text())
 previous=json.loads((cr.ROOT/'docs/audit/card-rows-measurements.json').read_text())
 repeated=await audit.observe(cr.prepare(cards));again,missing=cr.generate(cards,repeated)
 assert rows==again and previous['observations']==repeated and not missing
 assert set(rows)=={c['id'] for c in cards if c['active']}
 for c in (c for c in cards if c['active']):
  payload=rows[c['id']]
  assert [r['rank'] for r in payload['ranks']]==list(range(1,c['maxRank']+1))
  assert all(o['gameId']==payload['gameId'] for o in repeated if o['id']==c['id'] and 'gameId' in o)
  if c['kind']=='ordinary':assert all(set(r['tierRows'])==set(map(str,range(6))) for r in payload['ranks'])
 keep=cr.matching_ids();preserved=[]
 for c in cards:
  if c['active'] and c['id'] in keep:
   for rank in rows[c['id']]['ranks']:
    for t in range(6) if c['kind']=='ordinary' else [cr.spec(c,rank['rank'])['tier']]:
     assert (rank['tierRows'].get(str(t)) or rank['rows'])==cr.existing(c,rank['rank'],t)
   preserved.append(c['id'])
 merged=cr.merge(cards,rows)
 observations=await audit.observe([c for c in merged if c['active']])
 controls=[]
 for cid,label,bad in [('BMR_force','ROUND DAMAGE','999k'),('NAM_event_horizon','CAPTURE RADIUS','165'),('DRN_diffraction','ORBIT INTERIOR','NULLIFY')]:
  cases=copy.deepcopy(observations)
  target=next(o for o in cases if o['id']==cid and o['rank']==(1 if cid=='BMR_force' else 2) and o.get('tier') in (0,4))
  next(r for r in target['rows'] if r['label']==label)['after']=bad
  findings=audit.build([c for c in merged if c['active']],cases,rows_only=True)
  failures=[f for f in findings if f['status']=='MISMATCH'];assert any(f['id']==cid and f['metric']==label for f in failures)
  controls.append(dict(card=cid,metric=label,mutatedAfter=bad,detected=True,mismatchCount=len(failures)))
 values=[(106150,'ROUTE DAMAGE'),(4.7,'CYCLE'),(7227.2,'ROUND DAMAGE'),(0,'CRIT CHANCE'),(204.9625,'SOURCE RANGE'),(2.2,'CRIT DAMAGE'),(417.95,'THROW RANGE'),(1.265,'ROUND WIDTH')]
 script='() => '+json.dumps(values)+'.map(([v,l]) => [l,["CYCLE"].includes(l)?Number(v.toFixed(3))+"s":l==="CRIT CHANCE"?Number(v.toFixed(2))+"%":astralNumber(v)+(l==="CRIT DAMAGE"?"×":"")])'
 with Server(cr.ROOT) as url:
  async with async_playwright() as pw:
   browser=await pw.chromium.launch(args=BROWSER_ARGS)
   try:
    result=await evaluate(browser,url,script)
    probe=(cr.ROOT/'tests/conformance/card_probe.js').read_text()
    common=(cr.ROOT/'tests/scenarios/common.js').read_text()
    source_cards=[c for c in cr.prepare(cards) if c['id']=='BMR_force']
    mutation='async () => {\n'+common+'\n'+probe+'\nGAME.paths.force.power=.21;return await auditCards('+json.dumps(source_cards)+');}'
    source_result=await evaluate(browser,url,mutation)

   finally:await browser.close()
 assert not source_result['errors']
 source_observations=source_result['phases'];assert source_observations
 original=[c for c in merged if c['id']=='BMR_force']
 # The probe selects row labels; verification uses the actual generated contracts.
 for o in source_observations:
  o['rows']=cr.existing(original[0],o['rank'],o['tier'])
 source_findings=audit.build(original,source_observations,rows_only=True)
 failures=[f for f in source_findings if f['status']=='MISMATCH']
 assert len(failures)==60 and all(f['metric']=='ROUND DAMAGE' for f in failures)
 controls.append(dict(card='BMR_force',metric='runtime Force power',mutatedFrom=.20,mutatedTo=.21,detected=True,mismatchCount=len(failures)))
 assert not result['errors'];expected=[cr.format_value(v,l) for v,l in values]
 assert [v[1] for v in result['phases']]==expected,(result['phases'],expected)
 evidence=dict(stable=True,gameIdsCorrect=True,allActiveRanksAndTiersCovered=True,preservedMatchCards=preserved,mutationControls=controls,formatterExamples=[dict(value=v,label=l,formatted=out) for (v,l),out in zip(values,expected)],catalogUnchanged=hashlib.sha256((cr.ROOT/'data/cards.json').read_bytes()).hexdigest()==previous['catalogSha256'],observations=len(repeated),rowsSha256=hashlib.sha256((cr.ROOT/'data/card-rows.json').read_bytes()).hexdigest())
 cr.write_json(cr.ROOT/'docs/audit/card-rows-validation.json',evidence);print(json.dumps(evidence,indent=2))
asyncio.run(asyncio.wait_for(main(),570))
