import {MusicEngine} from '../../music/engine.mjs';
import {dbToGain} from '../../music/config.mjs';
const contentRoot=new URL('../../',location.href);
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const time=s=>`${Math.floor(Math.max(0,s)/60)}:${String(Math.floor(Math.max(0,s)%60)).padStart(2,'0')}`;
const presets={foundation:['drums','bass','harmony','space'],theme:['drums','bass','harmony','space','theme'],high:['drums','bass','harmony','space','theme','aggression'],full:['drums','bass','harmony','space','theme','aggression','drive']};
let catalog,song,version,track,engine,mix={},preset='full',generation=0,ready=false,scrubbing=false;
const actionable=['#play','#back','#forward','#loop','#seek','#reset','#mode'];
function setReady(value){ready=value;for(const id of actionable)$(id).disabled=!value;}
function audible(id){const hasSolo=Object.values(mix).some(m=>m.solo);return !mix[id].mute&&(!hasSolo||mix[id].solo);}
function updateRows(){
 for(const l of track.layers){const row=document.querySelector(`[data-layer="${l.id}"]`),m=mix[l.id];
  row.classList.toggle('is-muted',!audible(l.id));row.classList.toggle('is-solo',m.solo);
  row.querySelector('[data-solo]').setAttribute('aria-pressed',String(m.solo));row.querySelector('[data-mute]').setAttribute('aria-pressed',String(m.mute));
  row.querySelector('[data-level]').value=m.level;row.querySelector('output').textContent=Math.round(m.level*100)+'%';
 }
 for(const b of document.querySelectorAll('[data-preset]'))b.setAttribute('aria-pressed',String(b.dataset.preset===preset));
 for(const b of document.querySelectorAll('[data-compare]')){const id=b.dataset.target;const solo=Object.values(mix).some(m=>m.solo);b.setAttribute('aria-pressed',String(!solo&&b.dataset.compare===(mix[id].mute?'without':'with')));}
 $('#count').textContent=track.layers.filter(l=>audible(l.id)&&mix[l.id].level>0&&l.rules.modes[$('#mode').value]>0).length+' / 7 layers';
}
function apply(){if(!ready)return;const mode=$('#mode').value;
 engine.setTargets(Object.fromEntries(track.layers.map(l=>[l.id,audible(l.id)?mix[l.id].level*dbToGain(l.gainDb)*l.rules.modes[mode]:0])),{seconds:.06});updateRows();
}
function reset(){preset='full';mix=Object.fromEntries(track.layers.map(l=>[l.id,{mute:false,solo:false,level:1}]));$('#mode').value='running';apply();}
function draw(){if(!ready)return;const p=engine.position;if(!scrubbing)$('#seek').value=p;
 $('#position').textContent=time(scrubbing?Number($('#seek').value):p);$('#seek').setAttribute('aria-valuetext',`${time(p)} of ${time(engine.duration)}`);
 $('#play').textContent=engine.wantPlaying||engine.playing?'Pause':'Play';
}
function fail(e){$('#status').textContent=e.message||'Playback could not start. Try Play again.';draw();}
async function play(){if(!ready)return;const current=engine;try{await current.play();if(current===engine)draw();}catch(e){if(current===engine)fail(e);}}
async function seek(value){if(!ready)return;try{await engine.seek(Number(value));draw();}catch(e){fail(e);}}
function render(){
 document.body.dataset.song=song.id;document.title=`${song.title} — No More Beyond Sound Workshop`;
 for(const b of document.querySelectorAll('#songs [data-song]'))b.setAttribute('aria-pressed',String(b.dataset.song===song.id));
 $('#title').textContent=song.title;$('#summary').textContent=version.summary?song.summary+' '+version.summary:song.summary;$('#meta').textContent=`${track.bpm} BPM · ${track.bars} BARS · ${time(track.frames/track.sampleRate)} LOOP · 7 LAYERS`;
 $('#revision').innerHTML=song.versions.map(v=>`<option value="${v.id}" ${v.id===version.id?'selected':''}>${esc(v.label)}</option>`).join('');
 const changed=version.compareLayer||(song.id==='kaleidoscope'?'theme':song.id==='core-collapse'&&version.id==='reworked'?'aggression':null);
 $('#compare').hidden=!changed;$('#compare').innerHTML=changed?`<span>Compare the new ${changed==='theme'?'theme':'aggression'} in context</span><div><button data-compare="with" data-target="${changed}" aria-pressed="true">With new layer</button><button data-compare="without" data-target="${changed}" aria-pressed="false">Without it</button></div>`:'';
 $('#download-mix').href=new URL(version.download,contentRoot).href;$('#seek').max=engine.duration;$('#duration').textContent=time(engine.duration);$('#seek').value=0;
 $('#reference').hidden=!song.referenceDownload;if(song.referenceDownload)$('#reference').href=new URL(song.referenceDownload,contentRoot).href;
 $('#layers').innerHTML=track.layers.map((l,i)=>{const d=song.layers[l.id];return `<article class="layer" data-layer="${l.id}" aria-label="${String(i+1).padStart(2,'0')} · ${esc(d.label)}"><span class="number">${String(i+1).padStart(2,'0')}</span><div><h3>${esc(d.label)} <span class="role">${esc(l.role)}</span></h3><p>${esc(d.sound)}</p><div class="layer-links"><a href="${new URL(version.stems[l.id].download,contentRoot).href}" download>Download layer ↗</a><span>First sound ${time(version.stems[l.id].firstSound)}</span></div></div><div class="layer-buttons"><button data-solo="${l.id}" aria-label="Solo ${esc(d.label)}" aria-pressed="false">Solo</button><button data-mute="${l.id}" aria-label="Mute ${esc(d.label)}" aria-pressed="false">Mute</button><button data-alone="${l.id}" aria-label="Hear ${esc(d.label)} alone">Hear alone</button></div><label class="level">Level<output>100%</output><input type="range" min="0" max="1.2" step=".01" value="1" data-level="${l.id}" aria-label="${esc(d.label)} level"></label></article>`}).join('');
 $('#chapters').innerHTML=track.sections.map((s,i)=>`<button data-jump="${s.startFrame/track.sampleRate}"><span>${time(s.startFrame/track.sampleRate)}–${time(s.endFrame/track.sampleRate)}</span>${esc(song.chapters[i])}</button>`).join('');
 $('#loop').setAttribute('aria-pressed','true');updateRows();
}
async function choose(songId,revisionId){
 const g=++generation;setReady(false);$('#status').textContent='Loading song…';
 const previous=engine;engine=null;if(previous)await previous.dispose();if(g!==generation)return;
 const alias=songId==='isolation'?'kaleidoscope':songId;
 const selected=catalog.songs.find(s=>s.id===alias)||catalog.songs[0];const selectedVersion=selected.versions.find(v=>v.id===revisionId)||selected.versions[0];
 try{const url=new URL(selectedVersion.manifest,contentRoot);const r=await fetch(url);if(!r.ok)throw Error('Song unavailable. Reload to retry.');const nextTrack=await r.json();if(g!==generation)return;
  song=selected;version=selectedVersion;track=nextTrack;
  engine=new MusicEngine({onStatus:e=>{if(g!==generation)return;$('#status').textContent=({loading:'Loading synchronized layers…',playing:'Playing. Solo, mute and levels keep every layer in sync.',paused:'Paused. Seek or choose a layer to compare.',buffering:'Loading the next section; every layer will resume together.',resync:'Layers resynchronized after a delayed browser update.',ended:'End of song.'})[e.type]||e.message||e.type;draw();}});
  engine.configure(track,url.href,{publishedOnly:false});engine.setMaster(Number($('#volume').value));
  mix=Object.fromEntries(track.layers.map(l=>[l.id,{mute:false,solo:false,level:1}]));preset='full';$('#mode').value='running';render();setReady(true);apply();draw();
  $('#status').textContent='Ready. Play the mix, or choose Hear alone on a layer.';
  const params=new URLSearchParams({song:song.id});if(version.id!==song.versions[0].id)params.set('version',version.id);history.replaceState(null,'','?'+params);
 }catch(e){if(g===generation){setReady(false);$('#status').textContent=e.message;}}
}
$('#play').onclick=()=>{if(!ready)return;if(engine.wantPlaying||engine.playing){engine.pause();draw();}else play();};
$('#back').onclick=()=>ready&&seek(engine.position-10);$('#forward').onclick=()=>ready&&seek(engine.position+10);
$('#loop').onclick=()=>{if(!ready)return;engine.loop=!engine.loop;$('#loop').setAttribute('aria-pressed',String(engine.loop));};
$('#volume').oninput=e=>engine?.setMaster(Number(e.target.value));
$('#seek').oninput=()=>{scrubbing=true;draw();};$('#seek').onchange=e=>{scrubbing=false;seek(e.target.value);};$('#seek').onpointercancel=()=>{scrubbing=false;draw();};
$('#mode').onchange=apply;$('#reset').onclick=reset;$('#revision').onchange=e=>choose(song.id,e.target.value);
$('#compare').onclick=e=>{const b=e.target.closest('[data-compare]');if(!ready||!b)return;for(const m of Object.values(mix)){m.mute=false;m.solo=false;}mix[b.dataset.target].mute=b.dataset.compare==='without';preset=mix[b.dataset.target].mute?'custom':'full';$('#mode').value='running';apply();};
$('#songs').onclick=e=>{const b=e.target.closest('[data-song]');if(b)choose(b.dataset.song);};
$('.presets').onclick=e=>{const b=e.target.closest('[data-preset]');if(!ready||!b)return;preset=b.dataset.preset;for(const [id,m] of Object.entries(mix)){m.mute=!presets[preset].includes(id);m.solo=false;}apply();};
$('#chapters').onclick=e=>{const b=e.target.closest('[data-jump]');if(b)seek(b.dataset.jump);};
$('#layers').onclick=async e=>{
 if(!ready)return;const b=e.target.closest('button');if(!b)return;
 if(b.dataset.solo){const m=mix[b.dataset.solo];m.solo=!m.solo;if(m.solo)m.mute=false;preset='custom';apply();}
 if(b.dataset.mute){const m=mix[b.dataset.mute];m.mute=!m.mute;preset='custom';apply();}
 if(b.dataset.alone){const id=b.dataset.alone,current=engine;engine.pause();for(const [key,m] of Object.entries(mix)){m.solo=key===id;if(key===id)m.mute=false;}preset='custom';apply();await seek(Math.max(0,version.stems[id].firstSound-.08));if(current===engine)play();}
};
$('#layers').oninput=e=>{const id=e.target.dataset.level;if(ready&&id){mix[id].level=Number(e.target.value);apply();}};
window.addEventListener('pagehide',()=>{generation++;ready=false;engine?.dispose();});
async function init(){try{const r=await fetch(new URL('data/music/workshop.json',contentRoot));if(!r.ok)throw Error('Song library unavailable.');catalog=await r.json();
 $('#songs').innerHTML=catalog.songs.map((s,i)=>`<button data-song="${s.id}" aria-pressed="false"><span class="song-number">0${i+1}</span><strong>${esc(s.title)}</strong><small>${esc(s.tagline)}</small></button>`).join('');
 const p=new URLSearchParams(location.search);await choose(p.get('song'),p.get('version'));function tick(){draw();requestAnimationFrame(tick);}requestAnimationFrame(tick);
 }catch(e){$('#status').textContent=e.message;}}
init();
