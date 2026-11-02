"""Validate a completed capacity run without assuming a particular performance result."""
import json,sys
from pathlib import Path
r=json.loads(Path(sys.argv[1]).read_text());assert not r.get('error'),r.get('error');assert not r.get('pageErrors'),r.get('pageErrors')
assert r['rows'],'No measurements'
for row in r['rows']:
 assert row['actual']==row['enemies'],('Population changed',row)
 assert row['spritesCulled']==0,('Raw sprite test was culled',row)
 assert (row['enemies']==0 and row['spritesDrawn']==0) or .95*row['enemies']<=row['spritesDrawn']<=row['enemies'],('Too much off-screen submission loss',row)
 assert all(value==10 for paths in row['build']['paths'].values() for value in paths.values()),row['build']
 assert all(row['build']['mythics'].values()) and len(row['build']['mythics'])==6,row['build']
 assert row['build']['automation']['SWP'] and row['build']['automation']['DRN'],row['build']
 assert row['build']['rarity']=='Cosmic',row['build']
 assert all(row['casts'].get(k,0)>0 for k in ['BMR','SLC','SWP','NAM','DRN','CLR']),row['casts']
 assert row['samples']>0,row
print('CAPACITY VALIDATION PASS:',len(r['rows']),'measurements; actual population, zero density culling and >=95% on-screen sprite submission, max paths/mythics/automation, and all six manual triggers')
