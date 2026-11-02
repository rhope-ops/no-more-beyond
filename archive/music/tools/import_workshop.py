"""Import a reviewed local Site checkout into the repository's music package.

No network, publication, credentials or game-hook changes. Existing historical
Core fixtures remain available for regression tests; current catalog is separate.
"""
from pathlib import Path
import argparse,ast,copy,hashlib,json,shutil,zipfile
ROOT=Path(__file__).resolve().parents[2]

def main():
 p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);a=p.parse_args();site=a.source.resolve();dist=site/'dist'
 catalog=json.loads((dist/'songs.json').read_text());ids={s['id'] for s in catalog['songs']};assert {'core-collapse','kaleidoscope','tidal-dominion'}.issubset(ids) and len(ids)==len(catalog['songs'])
 for directory in ['audio/music/audition','data/music','previews/sound-workshop/fonts','docs/music/workshop','tools/music']:(ROOT/directory).mkdir(parents=True,exist_ok=True)
 def transfer(src,target):
  target.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(src,target)
  assert hashlib.sha256(src.read_bytes()).digest()==hashlib.sha256(target.read_bytes()).digest()
 copied={}
 for song in catalog['songs']:
  if song.get('referenceDownload'):
   src=dist/song['referenceDownload'];target='audio/music/audition/'+src.name;transfer(src,ROOT/target);song['referenceDownload']=target;copied[target]=hashlib.sha256(src.read_bytes()).hexdigest()
  for version in song['versions']:
   transfer(dist/version['manifest'],ROOT/version['manifest']);m=json.loads((dist/version['manifest']).read_text())
   for sec in m['sections']:
    for asset in sec['assets'].values():
     rel='audio/music/'+m['id']+'/'+asset['file'];src=dist/rel
     assert hashlib.sha256(src.read_bytes()).hexdigest()==asset['sha256']
     transfer(src,ROOT/rel);copied[rel]=asset['sha256']
   for entry in [version,*version['stems'].values()]:
    key='download';src=dist/entry[key];target='audio/music/audition/'+src.name
    transfer(src,ROOT/target);entry[key]=target;copied[target]=hashlib.sha256(src.read_bytes()).hexdigest()
 (ROOT/'data/music/workshop.json').write_text(json.dumps(catalog,indent=2)+'\n')
 entries=[]
 for song in catalog['songs']:
  entries.append({'id':song['id'],'title':song['title'],'draft':Path(song['versions'][0]['manifest']).name,'listeningStatus':'approved' if song['id']=='tidal-dominion' else 'positively-received' if song['id']=='core-collapse' else 'audition','approvedForGameRelease':False})
 registry={'schemaVersion':1,'defaultTrack':'tidal-dominion','reviewCatalog':'workshop.json','tracks':entries,'historicalCoreFixtures':['core-collapse.published.json','core-collapse.draft.json'],'note':'Tidal Dominion has listening approval. No game hook or release publication is activated by this registry. Historical Core fixtures are not current listening recommendations.'}
 (ROOT/'data/music/index.json').write_text(json.dumps(registry,indent=2)+'\n')
 preview=ROOT/'previews/sound-workshop'
 transfer(dist/'index.html',preview/'index.html');transfer(dist/'workshop.css',preview/'workshop.css');transfer(dist/'fonts/BarlowSemiCondensed-Medium.ttf',preview/'fonts/BarlowSemiCondensed-Medium.ttf')
 script=(dist/'workshop.mjs').read_text().replace("from './music/","from '../../music/")
 script=script.replace("const $=", "const contentRoot=new URL('../../',location.href);\nconst $=")
 script=script.replace('new URL(selectedVersion.manifest,location.href)','new URL(selectedVersion.manifest,contentRoot)')
 script=script.replace("$('#download-mix').href=version.download","$('#download-mix').href=new URL(version.download,contentRoot).href")
 script=script.replace("$('#reference').href=song.referenceDownload","$('#reference').href=new URL(song.referenceDownload,contentRoot).href")
 script=script.replace('${version.stems[l.id].download}','${new URL(version.stems[l.id].download,contentRoot).href}')
 script=script.replace("fetch('songs.json')","fetch(new URL('data/music/workshop.json',contentRoot))")
 (preview/'workshop.mjs').write_text(script)
 for path in (site/'checks').glob('*.json'):
  if path.name in ['workshop-browser.json','workshop-assets.json','collapse-surge.json','final-layer-retry.json','music-revisions-nov1.json','core-theme-smoothing.json','jovian-heavens.json','red-descent.json','indivisible.json']:transfer(path,ROOT/'docs/music/workshop'/path.name)
 # A compact source-only snapshot retains the historical Site composition recipes.
 # It deliberately excludes Git, tokens, environments, uploads and source audio.
 snapshot=ROOT/'docs/music/workshop/composition-source.zip'
 with zipfile.ZipFile(snapshot,'w',zipfile.ZIP_DEFLATED) as z:
  for path in sorted((site/'scripts').rglob('*.py')):z.write(path,path.relative_to(site))
  z.writestr('README.txt','Original synthesis sources from the Music Review Site. Historical derivative scripts refer to Site Git baselines; use tools/music/rebuild_current_parts.py in the game repository for portable current-part reproduction. No reference samples or external audio model.\n')
 # Extract pure synthesis functions into a portable module with no Site Git or
 # path assumptions. The arithmetic and authored note plans remain unchanged.
 definitions=[]
 selections=[('revise_music_nov1.py',{'filt','note_hz','envelope','string_voice','rounded_voice','Mix','set_rms','tidal_dominion'}),('final_layer_retry.py',{'bass_locked_aggression','root_fifth_theme'}),('replace_core_theme.py',{'collapse_surge'}),('new_songs.py',{'legacy_piano','layered_song'}),('red_descent.py',{'despair_song'}),('indivisible.py',{'boss_proposal'})]
 for name,names in selections:
  tree=ast.parse((site/'scripts'/name).read_text())
  for node in tree.body:
   if name=='new_songs.py' and isinstance(node,ast.Assign) and any(isinstance(t,ast.Name) and t.id in {'JOVIAN_H','JOVIAN_THEME','RED_H','RED_THEME','MAJOR_H','IDS'} for t in node.targets):definitions.append(ast.unparse(node))
   if isinstance(node,(ast.FunctionDef,ast.ClassDef)) and node.name in names:definitions.append(ast.unparse(node).replace('V.',''))
 module='"""Portable original synthesis; extracted without arithmetic changes from the reviewed Site sources."""\nimport numpy as np\nfrom scipy import signal\nSR=44100\nLAYER_IDS='+repr(['drums','bass','harmony','theme','aggression','drive','space'])+'\nEVENTS=[]\n\n'+'\n\n'.join(definitions)+'\n'
 (ROOT/'tools/music/composition.py').write_text(module)
 # Browser QA exercises the repository preview, not a separately downloaded Site.
 qa=(site/'checks/workshop-browser.py').read_text().replace('parents[1]','parents[2]').replace("directory=str(ROOT/'dist')","directory=str(ROOT)")
 qa=qa.replace("page.goto(url+'/?song=isolation')","page.goto(url+'/previews/sound-workshop/?song=isolation')")
 qa=qa.replace("(ROOT/'dist/songs.json')","(ROOT/'data/music/workshop.json')")
 qa=qa.replace("ROOT/'checks/","ROOT/'docs/music/workshop/")
 (ROOT/'tests/music/workshop.py').write_text(qa)
 report={'result':'PASS','songs':len(catalog['songs']),'currentSectionAssets':sum('/audition/' not in p for p in copied),'currentDownloads':sum('/audition/' in p for p in copied),'files':copied,'approval':{'core-collapse':'Collapse surge positively received; preserved','kaleidoscope':'latest root-fifth theme pending listening','tidal-dominion':'Tyler approved immediately; preserved exactly','newAdditions':'Jovian developments and Celestial Ascendant are auditions'},'scope':'All assets local; no external hosting dependency or game hook changes.'}
 (ROOT/'docs/music/workshop/import-validation.json').write_text(json.dumps(report,indent=2)+'\n');print('WORKSHOP IMPORT PASS',report['currentSectionAssets'],'section assets;',report['currentDownloads'],'downloads')
if __name__=='__main__':main()
