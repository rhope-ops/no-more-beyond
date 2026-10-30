#!/usr/bin/env python3
"""Inventory every current design rule; deterministic checks plus explicit manual work.

python3 tests/conformance/run.py [--json docs/audit/design-rules.json]
Exit 1 on BUILT/hard-constraint failures. Approved-but-not-built failures are separate.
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

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools'))
from equiv_scenarios import Server,BROWSER_ARGS,evaluate
from playwright.async_api import async_playwright


def inventory(text):
    """Headings set inherited status; inline/table status takes precedence.

    Every prose paragraph, bullet and data-table row in sections 1–15 is retained.
    OPEN lines are inventoried separately. The brief's old 40/12 totals are not a
    hardcoded whitelist: a rewritten design document must not silently lose rules.
    """
    headings=[];rows=[];section=0;paragraph=[]
    def flush():
        if not paragraph:return
        line,parts=paragraph[0][0],[x[1] for x in paragraph];paragraph.clear();add(line,' '.join(parts))
    def add(line,rule):
        if not 1<=section<=15:return
        inherited=next((x[2] for x in reversed(headings) if x[2]),'UNSPECIFIED')
        inline=re.search(r'\[(BUILT|APPROVED|OPEN)(?:[^\]]*)\]',rule)
        status=inline[1] if inline else inherited
        if rule.startswith('|'):
            cells=[v.strip() for v in rule.strip('|').split('|')]
            if any(re.fullmatch(r':?-+:?',v) for v in cells):return
            if any(v in ['Base','Path','Action','Budget','Mode','When','Family','Pickup','Card','Boss','Aura'] for v in cells):return
            if cells[-1] in ['BUILT','APPROVED'] or cells[-1].startswith('OPEN'):status=cells[-1].split()[0]
        rows.append({'id':f'D-{line:03}','line':line,'section':' / '.join(x[1] for x in headings),'sourceStatus':status,'rule':rule})
    for no,line in enumerate(text.splitlines(),1):
        h=re.match(r'^(#{1,6})\s+(.*)',line)
        if h:
            flush();depth=len(h[1]);title=h[2]
            if depth==2:
                n=re.match(r'(\d+)\.',title);section=int(n[1]) if n else section
            if depth==1 and no>1:section=99
            while headings and headings[-1][0]>=depth:headings.pop()
            tag=re.search(r'\[(BUILT|APPROVED|OPEN)[^\]]*\]',title)
            headings.append((depth,title,tag[1] if tag else None));continue
        if not line.strip():flush();continue
        if line.startswith('|') or re.match(r'^>?\s*(?:\* |\d+\. )',line):flush();add(no,line.strip());continue
        if line.startswith('> '):line=line[2:]
        paragraph.append((no,line.strip()))
    flush();return rows


# Whole-rule mappings are deliberately small. Larger visual/behavioral paragraphs
# remain MANUAL even if a sampled subcheck passes. A failed subcheck proves a rule
# violation without pretending that its other clauses were exhaustively checked.
MAPPINGS=[
 ('| Move |','input-move',True),('| BMR |','input-blk',True),('| SLC |','input-slc',False),('| NAM |','input-nam',False),('| DRN |','input-drn',True),('| OVR |','input-ovr',True),
 ('| Upgrade bank |','input-bank',True),('| Damage ledger |','input-ledger',False),('| Pause / settings |','input-pause',False),('| Developer pause |','input-developer',True),('| Diagnostics |','input-diagnostics',True),
 ('Skills, Echoes, settings','save-history',False),('including a retired run','retired-echoes',False),
 ('| Precision |','universal-precision',True),('| Accumulation |','universal-collection',False),('| Assimilation |','universal-assimilation',True),('| Vitality |','universal-vitality',True),('| Plating |','universal-plating',True),('| Mobility |','universal-mobility',True),('| Precognition |','universal-fortune',True),('| Convergence |','universal-convergence',True),
 ('| Distant Accumulation |','collection-legendaries',True),('| Arena Accumulation |','collection-legendaries',True),('| Dyson Swarm |','choices',True),('| Dyson Sphere |','choices',True),
 ('Links: A4 needs','tree-links',True),('two routes (A and B)','tree-links',True),('No cross-weapon dependencies','tree-links',False),('Same-kind percentages','tree-refund-buckets',False),
 ('Breaking the shield opens','final-vulnerability',True),('| Mending |','powerup-effects',True),('| Overcharge |','powerup-effects',True),('| Magnet |','magnet-both',True),('| Reactor Surge |','surge',False),
 ('| Standard |','density-settings',False),('| Extended |','density-settings',False),('Auto (default)','density-settings',False),
 ('| Enemy capacity |','budget-capacities',True),('| EXP sprites after merging |','budget-capacities',True),('| Particles |','budget-capacities',True),('| Concurrent NAM cores |','budget-capacities',True),('| Short Division fracture','fragment-budget',True),

 ('Opening |','opening',True),('All times are simulated','clock',False),('### impossible','clock',False),
 ('SLC, SWP, NAM and CLR slow','chrono',False),('When it is spent:','nvn-gates',False),
 ('A full NVN pool','nvn-full',True),('conserved when pickups merge','nvn-merge',False),
 ('Each weapon has three independent','paths',True),('| Force |','path-separation',True),('| Generation |','path-separation',True),('| Recurrence |','path-separation',True),
 ('Reaching rank 10 on a path','legendary-gates',False),('Owning all three','mythic-gates',False),
 ('Automation is a one-rank','automation',True),('Only SWP and DRN','no-nam-auto',True),
 ('full available path length','swp-preview',False),('one charge at base','slc-charge',False),
 ('Base full-charge time','clr-charge',False),('Weapon affinity:','affinity',True),
 ('Enemy projectiles [APPROVED]','hostiles-red',False),('Rarity ladder:','rarities',False),('96 permanent nodes','permanent-count',False),
 ('Costs: foundation','permanent-costs',True),('Each normal Spire spawns exactly three','spire-roster',False),
 ('Spires are indestructible','spire-indestructible',False),('Numeral:','numerals',False),
 ('Up to four boss entities','boss-limit',True),('Its shield resists','final-boss',True),
 ('| Enemy capacity |','budgets',False),('Concurrent NAM cores','budgets',False),
 ('| Overcharge |','powerups',False),('| Mending |','powerups',False),('| Reactor Surge |','powerups',False),
]
HARD=[('Runs start at LVL 1 with BLK + SLC; first weapon draft only after earned level-up','opening'),
 ('Interdict is boss-only','interdict'),('Artillery warnings are distinctly red','artillery-red'),
 ('All-caps in-game text','all-caps'),('SWP full-range directional preview','swp-preview'),
 ('NAM requires NVN','nvn-gates'),('NAM is never automated','no-nam-auto')]


async def observe():
    script='() => {\n'+(ROOT/'tests/scenarios/common.js').read_text()+'\n'+(ROOT/'tests/conformance/checks.js').read_text().replace('return outcomes;','')+'\n'+(ROOT/'tests/conformance/additional.js').read_text()+'\n}'
    with Server(ROOT) as url:
        async with async_playwright() as pw:
            b=await pw.chromium.launch(args=BROWSER_ARGS)
            try:return await evaluate(b,url,script)
            finally:await b.close()


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--json',type=Path,default=ROOT/'docs/audit/design-rules.json');p.add_argument('--report',type=Path,default=ROOT/'docs/audit/design-rules.md');a=p.parse_args();started=time.monotonic()
    source=(ROOT/'docs/design.md').read_text();rules=inventory(source);result=asyncio.run(asyncio.wait_for(observe(),570));checks=result['phases']
    if result['errors'] or not isinstance(checks,dict):raise RuntimeError(result['errors'])
    for rule in rules:
        mapped=[(key,whole) for phrase,key,whole in MAPPINGS if phrase.lower() in rule['rule'].lower()]
        if '6. Weapons' in rule['section']:
            mapped=[(key,False) for key,whole in mapped]
        # Baseline tables are specific enough to check directly; ignore unresolved DRN sniper value.
        if rule['rule'].startswith('|') and any(rule['rule'].startswith('| '+s+' |') for s in ['Damage','Geometry','Cycle']):
            for section,k in [('BMR,','BLK'),('SLC,','SLC'),('SWP,','SWP'),('NAM,','NAM'),('DRN,','DRN'),('CLR,','CLR')]:
                if section in rule['section']:mapped.append(('base-'+k,'sniper' not in rule['rule']))
        if rule['rule'].startswith('| Force |'):
            for k in ['SLC','SWP','NAM','CLR']:
                if k+',' in rule['section']:mapped.append(('force-limits-'+k,False))
        bad=[key for key,_ in mapped if checks[key]['status']=='FAIL']
        whole=any(full for key,full in mapped)
        rule['checks']=[key for key,_ in mapped]
        rule['status']='FAIL' if bad else 'PASS' if whole else 'MANUAL'
        rule['evidence']={key:checks[key] for key,_ in mapped}
        if 'SLC, SWP, NAM and CLR slow' in rule['rule'] and (m:=re.search(r'to ([\d.]+)%',rule['rule'])) and abs(float(m[1])-.1)>1e-8:
            rule['status']='FAIL'
            rule['disposition']='STALE DOCUMENT: user confirmed aiming should be 0.1% in this audit session (2026-10-30); the expected runtime value is 0.001 (see the check result). Update the document, not gameplay.'
            rule['evidence']['resolution']=rule['disposition']
        if any(key.startswith('force-limits-') for key in bad):
            rule['disposition']='DESIGN REVIEW: user says stated gameplay limits are likely outdated; do not clamp gameplay based on this finding.'
            rule['evidence']['resolution']=rule['disposition']
        if rule['status']=='MANUAL':rule['manual']='Full claim needs manual review (visual/audio quality, compound behavior or no independent check implemented). In a real browser, reproduce and inspect: '+rule['rule']+'; any automated evidence below covers only its stated subcheck.'
    for label,key in HARD:
        v=checks[key];status=v['status']
        if key=='all-caps' and status=='PASS':status='MANUAL'
        rules.append({'id':'H-'+key,'section':'CLAUDE.md / Hard constraints','sourceStatus':'HARD','rule':label,'status':status,'checks':[key],'evidence':{key:v},'manual':'Review all menu, skill, draft, combat, pause and result text (sampled menu passes). CSS uppercase counts as rendered uppercase.' if status=='MANUAL' else None})
    # Additional checks are separately visible, including failures whose compound
    # source paragraph remains manual. They must still fail the runner.
    blocking=[k for k,v in checks.items() if v['status']=='FAIL' and k!='hostiles-red']
    data={'commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT).decode().strip(),'designSha256':hashlib.sha256(source.encode()).hexdigest(),'seconds':round(time.monotonic()-started,3),'sourceCounts':dict(Counter(r['sourceStatus'] for r in rules)), 'counts':dict(Counter(r['status'] for r in rules if r['sourceStatus'] in ['BUILT','HARD'])), 'approvedCounts':dict(Counter(r['status'] for r in rules if r['sourceStatus']=='APPROVED')), 'checks':checks,'rules':rules,'blockingChecks':blocking,'pageErrors':result['errors']}
    lines=['# Design-rule conformance audit','',f"Source commit: `{data['commit']}`. Design SHA256: `{data['designSha256']}`.",'',
     'Run `python3 tests/conformance/run.py`. Exit 1 indicates a demonstrated BUILT/hard-constraint violation. Approved-but-unbuilt rules are listed separately; MANUAL is not a pass.','',
     'The design document was restructured after the brief: status tags are now inherited from headings, and tables carry some individual statuses. This runner inventories every prose paragraph, bullet and data row in sections 1–15, including UNSPECIFIED and OPEN rows, instead of relying on the obsolete 40/12 count. Source line IDs and a hash make coverage reviewable. Appendix A is explicitly OPEN O-15, not a built roster contract.','',
     'State tests use seeded random, fake time, sound off and disabled RAF. The artillery test samples Canvas pixels after invoking the actual telegraph renderer. Measurements do not establish real-device visual fidelity. Compound rules remain manual unless wholly covered; one failing subclaim suffices to demonstrate a failure. The tests do not rewrite design or gameplay.','',
     'User clarification (2026-10-30): aiming should slow the world to 0.1%. The runtime assertion checks that accepted value; the 12% source paragraph is separately flagged as stale documentation. The user also says gameplay limits are likely outdated: over-limit findings require design review and are not confirmed requests to clamp mechanics.','',
     'Built/hard counts: '+json.dumps(data['counts'])+'. Approved counts: '+json.dumps(data['approvedCounts'])+'.','',
     '## Deterministic evidence','', '| Check | Result | Observed |','|---|---|---|']
    for k,v in checks.items():lines.append(f"| {k} | {v['status']} | {json.dumps(v['evidence'],ensure_ascii=False).replace('|','/')} |")
    for title,statuses in [('Built rules and hard constraints',{'BUILT','HARD'}),('Approved, including expected not-built work',{'APPROVED'}),('Unspecified status and open decisions',{'UNSPECIFIED','OPEN'})]:
        lines+=['',f'## {title}','', '| Rule / source line | Section | Result | Evidence or manual procedure |','|---|---|---|---|']
        for r in sorted((r for r in rules if r['sourceStatus'] in statuses),key=lambda r:(r['status']!='FAIL',r['id'])):
            evidence=r.get('manual') if r['status']=='MANUAL' else json.dumps(r['evidence'],ensure_ascii=False)
            lines.append('| '+r['id']+' | '+r['section'].replace('|','/')+' | '+r['status']+' | '+(r['rule']+' — '+str(evidence)).replace('|','/').replace('\n',' ')+' |')
    a.report.parent.mkdir(parents=True,exist_ok=True);a.report.write_text('\n'.join(lines)+'\n');a.json.parent.mkdir(parents=True,exist_ok=True);a.json.write_text(json.dumps(data,indent=2,allow_nan=False)+'\n')
    print('BUILT/HARD',data['counts'],'APPROVED',data['approvedCounts'],'checks',Counter(v['status'] for v in checks.values()),'blocking',blocking, data['seconds'],'s')
    return int(bool(blocking) or any(r['status']=='FAIL' and r['sourceStatus'] in ['BUILT','HARD'] for r in rules))

if __name__=='__main__':sys.exit(main())
