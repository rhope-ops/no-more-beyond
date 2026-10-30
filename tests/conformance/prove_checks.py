#!/usr/bin/env python3
"""Mutation proof for new audits; edits only disposable worktrees.

python3 tests/conformance/prove_checks.py --json docs/audit/check-sensitivity.json
A real known-matching claim must turn into a mismatch/fail after the mutation.
Exit codes alone are insufficient because baseline audits intentionally find issues.
"""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT=Path(__file__).resolve().parents[2]


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--json',type=Path,required=True);a=p.parse_args();proof=[]
    with tempfile.TemporaryDirectory(prefix='nmb-audit-mutation-') as tmp:
        root=Path(tmp);subprocess.run(['git','-C',str(ROOT),'worktree','add','--detach','-q',tmp,'origin/main'],check=True)
        try:
            for path in ['tools/audit_cards.py','tools/equiv_scenarios.py']:
                shutil.copy2(ROOT/path,root/path)
            for path in ['tests/conformance','tests/scenarios']:
                shutil.copytree(ROOT/path,root/path,dirs_exist_ok=True,ignore=shutil.ignore_patterns('__pycache__','evidence'))
            def run(kind):
                out=root/(kind+'.json');report=root/(kind+'.md')
                command=[sys.executable,str(root/('tools/audit_cards.py' if kind=='cards' else 'tests/conformance/run.py')),'--json',str(out),'--report',str(report)]
                result=subprocess.run(command,capture_output=True,text=True,timeout=120)
                if result.returncode not in [0,1] or not out.exists():raise RuntimeError(result.stderr)
                return json.loads(out.read_text())
            cardbase=run('cards');rulebase=run('rules')
            def card_claim(data):
                return next(x for x in data['findings'] if x['id']=='BMR_force' and x['rank']==1 and x['tier']==0 and x['metric']=='ROUND DAMAGE')
            path=root/'catalog.js';original=path.read_text();anchor='force:{power:.20';assert original.count(anchor)==1
            path.write_text(original.replace(anchor,'force:{power:.21'))
            changed=run('cards');before=card_claim(cardbase);after=card_claim(changed)
            proof.append({'case':'card Force multiplier .20 → .21','before':before,'after':after,'detected':before['status']=='MATCH' and after['status']=='MISMATCH'})
            path.write_text(original)
            path=root/'catalog.js';original=path.read_text();anchor="nick:'BLK',damage:32";assert original.count(anchor)==1
            path.write_text(original.replace(anchor,"nick:'BLK',damage:33"));changed=run('rules')
            proof.append({'case':'base BLK damage 32 → 33','before':rulebase['checks']['base-BLK'],'after':changed['checks']['base-BLK'],'detected':rulebase['checks']['base-BLK']['status']=='PASS' and changed['checks']['base-BLK']['status']=='FAIL'})
            path.write_text(original)
            path=root/'system-world.js';original=path.read_text();assert original.count("'#ff536b'")==1
            path.write_text(original.replace("'#ff536b'","'#535bff'").replace("'#db18352b'","'#1835db2b'"));changed=run('rules')
            proof.append({'case':'artillery red → blue pixels','before':rulebase['checks']['artillery-red'],'after':changed['checks']['artillery-red'],'detected':rulebase['checks']['artillery-red']['status']=='PASS' and changed['checks']['artillery-red']['status']=='FAIL'})
            path.write_text(original)
        finally:subprocess.run(['git','-C',str(ROOT),'worktree','remove','--force',tmp],check=True)
    data={'ok':all(v['detected'] for v in proof),'mutations':proof};a.json.parent.mkdir(parents=True,exist_ok=True);a.json.write_text(json.dumps(data,indent=2)+'\n');print('SENSITIVITY PASS' if data['ok'] else 'SENSITIVITY FAIL');return int(not data['ok'])

if __name__=='__main__':sys.exit(main())
