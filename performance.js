/* Bounded frame scheduling, resolution and on-device diagnostics. */
function recordFrame(sim,draw,rawDt){
 // Steps run in the order the former wrapper layers ran.
 recordFrameBase(sim,draw,rawDt);
 recordFrameAfterAdaptiveSwarm(sim,draw,rawDt);
}

let sceneDirty=true,drawState='',lastPerfPanelAt=-1,qualityScale=1,frameAccumulator=0,lastQualityChange=0,floorDirty=true,renderTileW=0,renderTileH=0,renderTileSize=8,renderTiles=new Uint8Array(0),gpuStatus='Canvas fallback: WebGL2 not initialized',showPerf=false;
const perf={simMs:0,drawMs:0,drawn:0,culled:0,frames:0,logicTicks:0,fillPixels:0,slowFrames:0};const floorPose={x:NaN,y:NaN,hives:-1};
function prepareRenderTiles(){renderTileSize=Math.max(2,Math.round(8*cameraZoom));let w=Math.ceil(W/renderTileSize)+2,h=Math.ceil(H/renderTileSize)+2;if(w!==renderTileW||h!==renderTileH){renderTileW=w;renderTileH=h;renderTiles=new Uint8Array(w*h)}else renderTiles.fill(0);perf.drawn=0;perf.culled=0}
function admitSprite(x,y,type){if(type===3||type===4)return true;let tx=(x/renderTileSize|0)+1,ty=(y/renderTileSize|0)+1;if(tx<0||tx>=renderTileW||ty<0||ty>=renderTileH)return true;let i=ty*renderTileW+tx;if(renderTiles[i]>=3){perf.culled++;return false}renderTiles[i]++;return true}
function redrawFloor(){let x=p?.x||0,y=p?.y||0,moving=floorDirty||Math.abs(x-floorPose.x)>.05||Math.abs(y-floorPose.y)>.05||(meta.settings.shake&&shake>.3)||floorPose.hives!==hives.size;if(!moving){for(const h of hives.values())if(!h.broken||time-h.brokenAt<2){moving=true;break}}if(moving){floorDirty=false;floorPose.x=x;floorPose.y=y;floorPose.hives=hives.size}return moving}
function cropFrame(source){const g=source.getContext('2d'),data=g.getImageData(0,0,source.width,source.height).data;let left=source.width,top=source.height,right=0,bottom=0;for(let y=0;y<source.height;y++)for(let x=0;x<source.width;x++)if(data[(y*source.width+x)*4+3]>0){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)}left=Math.max(0,left-1);top=Math.max(0,top-1);right=Math.min(source.width-1,right+1);bottom=Math.min(source.height-1,bottom+1);let c=document.createElement('canvas');c.width=right-left+1;c.height=bottom-top+1;c.getContext('2d').drawImage(source,left,top,c.width,c.height,0,0,c.width,c.height);c.anchorX=source.width/2-left;c.anchorY=source.height/2-top;c.fullW=source.width;c.fullH=source.height;return c}
/* HUD writes go through these: they touch the DOM only when the value changes. */
const hudTextCache=new Map();
function hudText(id,value){value=String(value);if(hudTextCache.get(id)===value)return;hudTextCache.set(id,value);const el=$(id);if(el)el.textContent=value;}
function hudSet(el,key,value,apply){const c=el.__hud||(el.__hud={});if(c[key]===value)return false;c[key]=value;apply(value);return true;}
function togglePerformance(){showPerf=!showPerf;$('performance').classList[showPerf?'remove':'add']('hidden');updatePerformancePanel(true)}

function adaptResolution(now){if(state!=='play'||perf.frames<120||now-lastQualityChange<4000)return;let next=qualityScale;if(fps<58)next=Math.max(.7,qualityScale-.1);else if(fps>=60&&qualityScale<1&&perf.simMs+perf.drawMs<9.5&&now-lastQualityChange>8000)next=Math.min(1,qualityScale+.05);if(Math.abs(next-qualityScale)>.01){qualityScale=next;lastQualityChange=now;resize();floorDirty=true}}
function recordFrameBase(sim,draw,rawDt){perf.simMs=perf.simMs*.92+sim*.08;perf.drawMs=perf.drawMs*.92+draw*.08;perf.frames++;if(rawDt>.025)perf.slowFrames++;perfHistory[perfHistoryAt]=rawDt*1000;perfHistoryAt=(perfHistoryAt+1)%perfHistory.length;if(perfHistoryCount<perfHistory.length)perfHistoryCount++;updatePerformancePanel()}

/* Performance snapshot (Shift+P or F4): profiles drawing for 2 s, then pauses the run and shows the last ~10 s of frame timing as
   text, already copied to the clipboard, for real-device reports. Fixed-size history, no allocation per frame. */
const perfHistory=new Float32Array(1440);let perfHistoryAt=0,perfHistoryCount=0;
function perfSnapshotText(){
 const n=perfHistoryCount,frames=Array.from(perfHistory.subarray(0,n)).sort((a,b)=>a-b),total=frames.reduce((a,b)=>a+b,0)||1;
 const q=v=>frames.length?frames[Math.min(frames.length-1,Math.floor(v*frames.length))].toFixed(2):'-';
 const owned=typeof RING_WEAPONS!=='undefined'&&typeof hasWeapon==='function'?RING_WEAPONS.filter(k=>hasWeapon(k)).join(' '):'?';
 const gpu=typeof gpuSwarm!=='undefined'&&gpuSwarm&&!gpuSwarm.isContextLost()?'WebGL2':'Canvas';
 return ['NMB PERF SNAPSHOT  v'+GAME.version+'  '+innerWidth+'x'+innerHeight+' @'+devicePixelRatio+'x  quality '+Math.round(qualityScale*100)+'%  '+gpu,
  'run '+(typeof roundElapsed==='function'?format(roundElapsed()):'-')+'  level '+(typeof level!=='undefined'?level:'-')+'  weapons '+owned,
  'last '+frames.length+' frames: '+(1000*frames.length/total).toFixed(1)+' fps  p50 '+q(.5)+' ms  p95 '+q(.95)+' ms  p99 '+q(.99)+' ms  worst '+q(1)+' ms  slow(>25ms) '+(100*frames.filter(f=>f>25).length/Math.max(1,frames.length)).toFixed(1)+'%',
  'sim '+perf.simMs.toFixed(2)+' ms  draw '+perf.drawMs.toFixed(2)+' ms  enemies '+enemies.length+'  shots '+bullets.length+'  hostile '+hostile.length+'  particles '+particles.length,
  'paths '+JSON.stringify(p&&p.pathRanks||{})+'  legends '+JSON.stringify(p&&p.legendRanks||{})].join('\n');
}
// Diagnostic only: for 2 s, time every global draw* function the frame calls, then restore them.
let perfProfile=null;
function startPerfProfile(){
 if(perfProfile)return;const names=Object.getOwnPropertyNames(window).filter(n=>/^draw[A-Z]/.test(n)&&typeof window[n]==='function'&&n!=='drawBase'),orig={},t={};
 for(const n of names){const f=window[n];orig[n]=f;t[n]=0;window[n]=function(){const s=performance.now();try{return f.apply(this,arguments);}finally{t[n]+=performance.now()-s;}};}
 perfProfile={orig,t,frames:perf.frames};hudText('notice','PROFILING 2 S · KEEP PLAYING');
 setTimeout(()=>{const {orig,t,frames}=perfProfile,n=Math.max(1,perf.frames-frames);for(const k in orig)window[k]=orig[k];perfProfile=null;
  const top=Object.entries(t).filter(([k])=>!/^draw(Before|After)/.test(k)).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k,v])=>k+' '+(v/n).toFixed(2));
  showPerfSnapshot('draw ms/frame over '+n+' frames (nested calls overlap): '+top.join(', '));},2000);
}
function showPerfSnapshot(extra=''){
 if(state==='play')togglePause();
 const text=perfSnapshotText()+(extra?'\n'+extra:'');let box=document.getElementById('perf-snapshot');
 if(!box){box=document.createElement('div');box.id='perf-snapshot';box.style.cssText='position:fixed;left:50%;top:12%;transform:translateX(-50%);z-index:10000;width:min(760px,92vw);padding:12px;background:#06131af2;border:1px solid #3c6b66;font:12px/1.45 monospace;color:#bfe9df';
  box.innerHTML='<div style="margin-bottom:6px">PERF SNAPSHOT · COPIED TO CLIPBOARD · ESC OR CLICK OUTSIDE TO CLOSE</div><textarea readonly style="width:100%;height:9.5em;background:#020a0e;color:#e4fff7;border:1px solid #2b4d4a;font:inherit;resize:none"></textarea>';
  document.body.append(box);addEventListener('pointerdown',e=>{if(!box.contains(e.target))box.remove();},{capture:true,once:true});}
 const area=box.querySelector('textarea');area.value=text;area.focus();area.select();
 try{navigator.clipboard?.writeText(text).catch(()=>document.execCommand('copy'));}catch{try{document.execCommand('copy');}catch{}}
}
addEventListener('keydown',e=>{
 if(e.code==='Escape'){const b=document.getElementById('perf-snapshot');if(b){b.remove();e.stopImmediatePropagation();}return;}
 if(e.code==='F4'||(e.shiftKey&&e.code==='KeyP')){e.preventDefault();e.stopImmediatePropagation();if(state==='play')startPerfProfile();else showPerfSnapshot();}
},true);
