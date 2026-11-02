import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {validateTrack} from '../../music/config.mjs';
const root=new URL('../../',import.meta.url);
test('current review catalog is self-contained and every revision resolves to intact local media',async()=>{
 const catalog=JSON.parse(await readFile(new URL('data/music/workshop.json',root),'utf8'));
 const registry=JSON.parse(await readFile(new URL('data/music/index.json',root),'utf8'));
 assert.equal(new Set(catalog.songs.map(s=>s.id)).size,catalog.songs.length);
 const seen=new Set();
 const local=path=>{assert(!/^[a-z]+:|^\/|\.\./i.test(path),path);return new URL(path,root)};
 for(const song of catalog.songs){
  const entry=registry.tracks.find(t=>t.id===song.id);assert(entry,song.id);
  assert(['approved','positively-received','audition'].includes(entry.listeningStatus));
  if(song.referenceDownload)assert((await readFile(local(song.referenceDownload))).length>128);
  for(const version of song.versions){
   const track=validateTrack(JSON.parse(await readFile(local(version.manifest),'utf8')));
   assert.equal(track.id,song.id);assert.equal(track.title,song.title);
   assert((await readFile(local(version.download))).length>128);
   for(const layer of track.layers){
    assert((await readFile(local(version.stems[layer.id].download))).length>128);
    for(const section of track.sections){
     const a=section.assets[layer.id],path='audio/music/'+track.id+'/'+a.file;
     if(seen.has(path))continue;seen.add(path);
     const bytes=await readFile(local(path));assert.equal(bytes.length,a.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),a.sha256);
    }
   }
  }
 }
 assert(seen.size>0);
});
