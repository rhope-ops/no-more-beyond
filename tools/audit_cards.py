#!/usr/bin/env python3
"""Audit editor records against actual takeOffer transitions. Exit 1 on discrepancies.

python3 tools/audit_cards.py --json docs/audit/cards.json
No game files or generated editor text are changed. See generated report for scope.
"""
import argparse
import asyncio
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import time

from equiv_scenarios import Server, BROWSER_ARGS, evaluate
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
ADDITIVE = {'PROJECTILES','CORES','DRONES','FOLLOW-UP RUPTURES','MILESTONE / PIERCE',
 'REFUND / ENEMY','SAME-PATH RECASTS','MANUAL ORBITS','CRIT CHANCE','CRIT DAMAGE',
 'MAX VITALITY','REGEN / S','CURRENT VITALITY','FLAT GUARD','DAMAGE REDUCTION','XP GAIN','RARITY WEIGHT BASE','LEVEL-UP CHOICES'}
ABSOLUTE = {'CHILD PROJECTILES','EXTRA GENERATIONS','PARENT DAMAGE','TOTAL PATHS','SECONDARY DAMAGE','PATHS',
 'RIFLES','SHADOWS / CAST','CHARGES','EXECUTIONS','FORMATIONS','COLLAPSES / CORE','BLAST BONUS / ENEMY','GROWTH / PROJECTILE','SOURCE DAMAGE',
 'ARRIVAL ECHOES','NVN COST REDUCTION'}


def numeric(text):
    m = re.fullmatch(r'\s*([+-]?[\d,.]+)([kMGT]?)(?:[%×°s])?\s*', str(text))
    if not m: return None
    n = m[1].replace(',', ''); scale = {'':1,'k':1e3,'M':1e6,'G':1e9,'T':1e12}[m[2]]
    decimals = len(n.split('.')[1]) if '.' in n else 0
    return float(n)*scale, (.5*10**(-decimals)*scale if decimals else 0)


def classify(observation, row):
    label=row['label']; before=observation['before'].get(label); after=observation['after'].get(label)
    a,b=numeric(row['before']),numeric(row['after'])
    item={'metric':label,'statedBefore':row['before'],'statedAfter':row['after'],'runtimeBefore':before,'runtimeAfter':after}
    if after is None or before is None:
        return dict(item,status='NOT MEASURABLE',reason='No independent isolated cast metric implemented; preview text is not measurement.')
    if a is None or b is None:
        return dict(item,status='MATCH' if after==row['after'] else 'MISMATCH',normalizedMeasured=after,reason='Observed runtime mode/state.')
    if not isinstance(after,(float,int)) or not isinstance(before,(float,int)):
        return dict(item,status='NOT MEASURABLE',reason='Numeric editor claim has nonnumeric runtime state.')
    if observation['id'] in {'accumulation','NAM_event_horizon'} and label in {'COLLECTION RADIUS','CAPTURE RADIUS'}:
        initial=observation.get('initial',{}).get(label)
        if not initial:return dict(item,status='NOT MEASURABLE',reason='Missing initial baseline measurement.')
        measured=a[0]*after/initial;mode='cumulative result at original editor baseline'
    elif label in ABSOLUTE: measured=after; mode='absolute cast result'
    elif label in ADDITIVE: measured=a[0]+after-before;mode='additive change at editor baseline'
    elif before: measured=a[0]*after/before;mode='multiplicative change at editor baseline'
    else: measured=a[0]+after-before;mode='additive change from zero'
    # Propagate both printed endpoints' rounding; no broad percentage tolerance.
    tolerance=b[1]+a[1]*(abs(after/before) if before and mode.startswith('multiplicative') else 1)+1e-7
    continuous={'ROUND DAMAGE','ROUND WIDTH','TRAVEL RANGE','ROUTE DAMAGE','BLAST DAMAGE','ROUTE WIDTH',
                'BLAST RADIUS','PATH DAMAGE','MAX RANGE','BASE COLLAPSE','MASS DAMAGE / UNIT','CAPTURE RADIUS',
                'THROW RANGE','SNIPER DAMAGE','MANUAL LASER / S','SOURCE RANGE','LASER WIDTH','FULL FAN DAMAGE',
                'FAN ANGLE','FAN REACH','MOVE SPEED'}
    if label in continuous and b[1]==0:
        # astralNumber strips a rounded trailing zero (204.9625 -> "205").
        # Count/mode claims remain exact; this is one display digit, not a percentage tolerance.
        tolerance+=.05 if abs(b[0])>=10 else .005
    if after==before and b[0]!=a[0] and label in {'PROJECTILES','CORES','DRONES','FOLLOW-UP RUPTURES','ROUND WIDTH'}:
        mode+='; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade'
    return dict(item,status='MATCH' if abs(measured-b[0])<=tolerance else 'MISMATCH',normalizedMeasured=measured,
                tolerance=tolerance,reason=mode)


async def observe(cards):
    common=(ROOT/'tests/scenarios/common.js').read_text()
    probe=(ROOT/'tests/conformance/card_probe.js').read_text()
    semaphore=asyncio.Semaphore(2)
    with Server(ROOT) as url:
        async with async_playwright() as pw:
            browser=await pw.chromium.launch(args=BROWSER_ARGS)
            async def group(weapon):
                async with semaphore:
                    records=[c for c in cards if c['weapon']==weapon]
                    script='async () => {\n'+common+'\n'+probe+'\nreturn await auditCards('+json.dumps(records)+');\n}'
                    result=await evaluate(browser,url,script)
                    if result['errors']:raise RuntimeError(weapon+': '+str(result['errors']))
                    print(weapon,len(result['phases']),'transitions',flush=True)
                    return result['phases']
            try:return sum(await asyncio.gather(*(group(w) for w in dict.fromkeys(c['weapon'] for c in cards))),[])
            finally:await browser.close()


def build(cards, observations, *, rows_only=False):
    findings=[];byid={c['id']:c for c in cards}
    for obs in observations:
        c=byid[obs['id']];base={k:obs.get(k) for k in ['id','gameId','rank','tier','rarity','active']}
        add=lambda **kw:findings.append(dict(base,**kw))
        if obs.get('missing'):
            add(metric='implementation',status='NOT IMPLEMENTED',reason=('Catalog-only/inactive; intentionally unavailable. ' if not c['active'] else 'Active editor card missing from runtime roster. ')+c['goal']);continue
        if obs.get('continuation'):
            if rows_only:continue  # Eligibility metadata cannot be repaired by a rows-only payload.
            add(metric='unbounded continuation',status='MATCH' if obs['allowed'] else 'MISMATCH',statedAfter='eligible beyond '+str(c['maxRank']),runtimeAfter=obs['allowed'],reason='Finite probe at next rank; does not prove infinity.');continue
        if not obs['taken']:
            add(metric='rank reachable',status='NOT IMPLEMENTED',reason='takeOffer refused rank '+str(obs['rank']));continue
        if not rows_only and obs['rank']==1 and obs['tier'] in [0,4,5]:
            if not c['active']:add(metric='active flag',status='MISMATCH',statedAfter=False,runtimeAfter=True,reason='Inactive editor recurrence definition exists and is eligible in runtime.')
            if c.get('gameId') and c['gameId']!=obs['gameId']:add(metric='gameId',status='MISMATCH',statedAfter=c['gameId'],runtimeAfter=obs['gameId'],reason='Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.')
        for row in obs['rows']: findings.append(dict(base,**classify(obs,row)))
        if not obs['rows']:add(metric='per-rank numeric contract',status='NOT MEASURABLE',reason='No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.')
        if obs.get('replayDelay') is not None:add(metric='replay delay',status='MATCH' if abs(obs['replayDelay']-.33)<1e-8 else 'MISMATCH',statedAfter=.33,runtimeAfter=obs['replayDelay'],reason='Actual echo due time minus convergence clock.')
        if c['id']=='CLR_delta_p' and obs.get('transferEvidence'):
            job=obs['transferEvidence'].get('exposedJob') or {}
            add(metric='transfer-range scope',status='NOT MEASURABLE',statedAfter='TRANSFER RANGE 130 (unscoped)',runtimeAfter={'shield':obs['after'].get('TRANSFER RANGE'),'exposed':job.get('radius')},reason='Measured shield transfer is 130; the exposed-unit job reaches 100. The editor does not scope its range row. Clarify which recipients the row describes; do not silently choose a code change.')
        if c['id']=='NAM_event_horizon' and obs['rank']==2 and any(r['label']=='CAPTURE RADIUS' and numeric(r['after'])[0]!=330 for r in obs['rows']):
            add(metric='text versus stat-row conflict',status='MISMATCH',statedAfter='text: triple base 110 = 330; row: 110 → 165',runtimeAfter=obs['after'].get('CAPTURE RADIUS'),reason='Code triples original radius; row shows only the 1.5× transition applied to original 110. Requires editor resolution.')
        if not c.get('unbounded') and obs['rank']==c['maxRank'] and obs['stillEligible']:
            add(metric='max rank',status='MISMATCH',statedAfter=c['maxRank'],runtimeAfter='still eligible',reason='Runtime permits another take beyond editor cap.')
    return findings


def report(data,path):
    f=data['findings'];counts=Counter(x['status'] for x in f)
    lines=['# Card conformance audit','',f"Source commit: `{data['commit']}`. Editor SHA256: `{data['cardsSha256']}`.",'',
     ('Run: `python3 tools/audit_cards.py --cards /tmp/cards-with-rows.json --rows-only --json /tmp/card-rows-proof.json --report /tmp/card-rows-proof.md`.' if data.get('rowsOnly') else 'Run: `python3 tools/audit_cards.py --json docs/audit/cards.json`.')+' Exit 1 means discrepancies were found, not a harness crash.','',
     '## Method and limits','',
     f"All {len(data['cards'])} supplied {'active records (rows-only scope)' if data.get('rowsOnly') else 'records, including inactive catalog cards'} and every declared rank are inventoried. Ordinary ranks are exercised at all six numeric tiers. Tiers 4/5 are synthetic probes of editor tierRows: current ringRarity caps natural ordinary offers at tier 3. These extra probes do not establish natural reachability. For each tier, preceding ranks are actually taken in sequence. Special-card prerequisites are established before takeOffer. Each weapon group uses isolated seeded storage, fake time, disabled animation loop and sound. Numeric observations come from player state or actual cast products, never the card preview generator.",'',
     'The sync script transports text; it does not define the editor baseline generator. Rows are fixed-baseline transitions, not cumulative build values. Multipliers and additive increments are projected onto the printed baseline; runtime before/after are retained in JSON. Printed endpoint precision sets tolerance. Clamped cumulative values can therefore expose a row claiming a gain after a cap. Absolute mode/count claims use actual cast results. Blank or uninstrumented contracts are explicitly NOT MEASURABLE. Static prose and visual fidelity are not comprehensively machine-checked.','',
     ('The supplied merged catalog uses corrected Generation IDs. Inactive records and unbounded-eligibility findings are outside this active-row report.' if data.get('rowsOnly') else 'The runner explicitly maps legacy `_multi` IDs to `_generation` and separately flags stale IDs. Inactive Recurrence records are compared to live Recurrence definitions. Catalog-only cards are reported NOT IMPLEMENTED, not treated as shipped regressions. Unbounded cards receive a finite maxRank+1 eligibility probe; infinity is not asserted.'),'',
     'Design §5 separates Force geometry/damage, Generation counts and Recurrence tempo. SLC/SWP Generation placeholders remain open (O-07/O-13). This audit does not change the supplied catalog, game or editor.','',
     'Summary (individual claims, not cards): '+', '.join(f'{k}: {v}' for k,v in sorted(counts.items()))+'.','',
     'Card-level worst status: '+', '.join(f'{k}: {v}' for k,v in data['cardCounts'].items())+'.','',
     ('Rows-only scope excludes active flags, stale IDs and unbounded eligibility metadata; this is not full card conformance. Delta P transfer scope and text-versus-row conflicts remain reported. Accumulation and Event Horizon are cumulative results at the original baseline; other numeric rows use step deltas/ratios or absolute modes as specified. Terminal Bloom uses one isolated target and Diffraction uses a fully grown orbit.' if data.get('rowsOnly') else 'Accumulation and Event Horizon use cumulative results at the original baseline. Terminal Bloom uses one isolated target; Diffraction uses a fully grown orbit. Other claims retain step-delta/ratio comparison.'),'',
     '## Results','', 'Each row below is one rank/tier; details show every nonmatching claim first. Full matching measurements and tolerances are in cards.json.']
    for weapon in dict.fromkeys(c['weapon'] for c in data['cards']):
        ids={c['id'] for c in data['cards'] if c['weapon']==weapon};groups={}
        for x in f:
            if x['id'] in ids:groups.setdefault((x['id'],x['rank'],x.get('tier')),[]).append(x)
        lines+=['',f'### {weapon}','', '| Card | Rank / tier | Status | Evidence |','|---|---|---|---|']
        for key,items in sorted(groups.items(),key=lambda kv:(not any(x['status'] in ['MISMATCH','NOT IMPLEMENTED'] for x in kv[1]),str(kv[0]))):
            statuses=Counter(x['status'] for x in items);bad=[x for x in items if x['status']!='MATCH']
            def detail(x):
                return f"{x['metric']}: {x.get('statedAfter','—')} vs {x.get('normalizedMeasured',x.get('runtimeAfter','—'))} ({x['reason']})"
            evidence='; '.join(map(detail,bad)) or 'All measured claims match (see JSON).'
            lines.append('| '+key[0]+' | '+str(key[1])+' / '+str(key[2])+' | '+', '.join(f'{k} {v}' for k,v in statuses.items())+' | '+evidence.replace('|','/').replace('\n',' ')+' |')
    path.parent.mkdir(parents=True,exist_ok=True);path.write_text('\n'.join(lines)+'\n')


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--json',type=Path);p.add_argument('--report',type=Path,default=ROOT/'docs/audit/cards.md')
    p.add_argument('--cards',type=Path,default=ROOT/'data/cards.json',help='Alternate catalog for scratch row-merge verification')
    p.add_argument('--rows-only',action='store_true',help='Audit active card row contracts; exclude inactive catalog and eligibility metadata')
    args=p.parse_args()
    started=time.monotonic();raw=args.cards.read_bytes();cards=json.loads(raw)
    if args.rows_only:cards=[c for c in cards if c['active']]
    observations=asyncio.run(asyncio.wait_for(observe(cards),timeout=570));findings=build(cards,observations,rows_only=args.rows_only)
    priority={'MATCH':0,'NOT MEASURABLE':1,'NOT IMPLEMENTED':2,'MISMATCH':3};worst={c['id']:max((x['status'] for x in findings if x['id']==c['id']),key=priority.get) for c in cards}
    data={'commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT).decode().strip(),'cardsSha256':hashlib.sha256(raw).hexdigest(),'rowsOnly':args.rows_only,'cards':[{'id':c['id'],'weapon':c['weapon'],'active':c['active'],'maxRank':c['maxRank'],'kind':c['kind']} for c in cards], 'cardCounts':dict(Counter(worst.values())), 'claimCounts':dict(Counter(x['status'] for x in findings)), 'seconds':round(time.monotonic()-started,3),'findings':findings,'observations':observations}
    report(data,args.report)
    if args.json:args.json.parent.mkdir(parents=True,exist_ok=True);args.json.write_text(json.dumps(data,indent=2,allow_nan=False)+'\n')
    print(data['claimCounts'],data['cardCounts'],data['seconds'],'s');return int(any(x['status'] in ['MISMATCH','NOT IMPLEMENTED'] for x in findings))

if __name__=='__main__':sys.exit(main())
