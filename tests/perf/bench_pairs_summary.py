"""Regression: invalid or unmatched browser pairs must never contribute to means."""
import json, subprocess, sys, tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
def row(scene,pair,tree,sim,draw,valid):
 return {'scenario':scene,'pair':pair,'tree':tree,'result':{'simMs':sim,'drawMs':draw,'valid':valid,'status':'VALID' if valid else 'INVALID (frame stall >= 500 ms)'},'attempts':[{'retained':True}]}
rows=[row('bmr-4000',1,'base',10,4,True),row('bmr-4000',1,'current',12,6,True),row('bmr-4000',2,'base',1000,1000,False),row('bmr-4000',2,'current',9999,9999,True),row('bmr-4000',3,'base',20,8,True),row('bmr-4000',3,'current',18,10,True),row('mixed-4000',1,'base',1,1,False),row('mixed-4000',1,'current',1,1,True)]
with tempfile.TemporaryDirectory(prefix='nmb-pair-summary-') as tmp:
 source=Path(tmp)/'input.json';out=Path(tmp)/'out.json';payload={'complete':True,'reference':'fixture','sourceFingerprint':'fixture','runs':rows};source.write_text(json.dumps(payload))
 subprocess.run([sys.executable,str(ROOT/'tools/bench_pairs.py'),'--report-only',str(source),'--json',str(out)],check=True,stdout=subprocess.DEVNULL)
 data=json.loads(out.read_text());assert data['runs']==rows and json.loads(source.read_text())==payload,'raw evidence changed'
 b=data['means']['bmr-4000'];assert b['fullyValidPairs']==2 and b['base']=={'simMs':15,'drawMs':6} and b['current']=={'simMs':15,'drawMs':8},b
 assert b['simMsChangePercent']==0 and abs(b['drawMsChangePercent']-100/3)<1e-9,b
 m=data['means']['mixed-4000'];assert m['fullyValidPairs']==0 and m['base'] is None and m['current'] is None and m['simMsChangePercent'] is None,m
print('PAIR SUMMARY PASS: invalid counterpart excludes whole pair; no valid pairs gives null timings; raw evidence preserved.')
