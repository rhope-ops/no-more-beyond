/* Bounded frame scheduling, resolution and on-device diagnostics. */
function recordFrame(sim,draw,rawDt){
 // Steps run in the order the former wrapper layers ran.
 perfFrameEnd(sim,draw);
 recordFrameBase(sim,draw,rawDt);
 recordFrameAfterAdaptiveSwarm(sim,draw,rawDt);
}

let sceneDirty=true,drawState='',lastPerfPanelAt=-1,qualityScale=1,frameAccumulator=0,lastQualityChange=0,floorDirty=true,renderTileW=0,renderTileH=0,renderTileSize=8,renderTiles=new Uint8Array(0),gpuStatus='Canvas fallback: WebGL2 not initialized',showPerf=false;
const perf={simMs:0,drawMs:0,drawn:0,culled:0,frames:0,logicTicks:0,fillPixels:0,slowFrames:0};const floorPose={x:NaN,y:NaN,hives:-1};
/* Spike intervals describe the PRECEDING frame. Preallocated storage only on the frame path.
   "none" means unexplained by measured CPU work, not proof of GC or a GPU stall. */
const perfDrawNames=["drawCataclysm", "drawGround", "drawRocks", "drawExpansionGround", "drawWeaponAftermath", "drawRubbleField", "drawCLR", "drawLandingGround", "drawSignalPulse", "drawRelicLoot", "drawSwarm", "drawSiegeBosses", "drawBossWarnings", "drawConvergenceArtillery", "drawConvergenceSweepPreview", "drawSiegeSlugs", "drawConvergenceHostiles", "drawMachine", "drawShields", "drawCrawlers", "drawCLRPreview", "drawDashVision", "drawPathAim", "drawOrbitalSweep", "drawArsenal", "drawNabIntake", "drawPilotAboveNAM", "drawCLRWindup", "drawDrone", "drawLandingSky", "drawPilotLocator", "drawConvergenceClone", "drawChronoOverlay", "drawReadyNotices", "drawBeforeSiegeArt", "drawBeforeRelic", "drawAfterRing", "drawAfterNevenite"];
const perfSpikeCapacity=128,perfSpikeThreshold=20;
const perfPhaseMs=new Float64Array(perfDrawNames.length),perfPhaseMean=new Float64Array(perfDrawNames.length);
const perfSpikeRaw=new Float64Array(perfSpikeCapacity),perfSpikeSim=new Float64Array(perfSpikeCapacity),perfSpikeDraw=new Float64Array(perfSpikeCapacity),perfSpikeTopMs=new Float64Array(perfSpikeCapacity),perfSpikeTop=new Int16Array(perfSpikeCapacity),perfSpikeKind=new Uint8Array(perfSpikeCapacity);
const perfSpikes={at:0,count:0,total:0,sim:0,draw:0,none:0,ready:false,active:false,frames:0,previousSim:0,previousDraw:0,previousTop:-1,previousTopMs:0,phase:-1,started:0,externalClock:false};
function resetFrameSpikes(){const s=perfSpikes;s.at=s.count=s.total=s.sim=s.draw=s.none=s.frames=0;s.ready=s.active=false;s.phase=-1;perfPhaseMs.fill(0);perfPhaseMean.fill(0);}
function perfFrameBegin(rawDt,enabled=true){
 const s=perfSpikes;if(!enabled){s.ready=s.active=false;return;}
 if(!s.externalClock)perfSpikeInterval(rawDt*1000);
 s.active=true;s.phase=-1;perfPhaseMs.fill(0);
}
// Bench supplies every rAF interval, including callbacks skipped by the game's 90 Hz cap.
function perfSpikeInterval(ms,work=perfSpikes){
 const s=perfSpikes;
 if(work.ready&&Number.isFinite(ms)&&ms>perfSpikeThreshold){
  const i=s.at,sim=work.previousSim,draw=work.previousDraw;
  // Several sub-budget phases can jointly overrun; name the dominant measured phase.
  const kind=sim>=perfSpikeThreshold?1:draw>=perfSpikeThreshold?2:sim+draw>=perfSpikeThreshold?(sim>=draw?1:2):0;
  perfSpikeRaw[i]=ms;perfSpikeSim[i]=sim;perfSpikeDraw[i]=draw;perfSpikeTop[i]=work.previousTop;perfSpikeTopMs[i]=work.previousTopMs;perfSpikeKind[i]=kind;
  if(kind===1)s.sim++;else if(kind===2)s.draw++;else s.none++;
  s.at=(i+1)%perfSpikeCapacity;s.count=Math.min(perfSpikeCapacity,s.count+1);s.total++;
 }
}
function perfDrawEnter(phase){if(!perfSpikes.active)return;perfSpikes.phase=phase;perfSpikes.started=performance.now();}
function perfDrawLeave(){const s=perfSpikes;if(!s.active||s.phase<0)return;perfPhaseMs[s.phase]+=performance.now()-s.started;s.phase=-1;}
function perfFrameEnd(sim,draw){
 const s=perfSpikes;if(!s.active)return;let top=-1,ms=0,total=0;
 for(let i=0;i<perfPhaseMs.length;i++){const v=perfPhaseMs[i];total+=v;perfPhaseMean[i]=s.frames?perfPhaseMean[i]*.92+v*.08:v;if(v>ms){top=i;ms=v;}}
 const other=Math.max(0,draw-total);if(other>ms){top=-1;ms=other;}
 s.previousSim=sim;s.previousDraw=draw;s.previousTop=top;s.previousTopMs=ms;s.ready=true;s.active=false;s.frames++;
}
function frameSpikeSnapshot(limit=32){
 const s=perfSpikes,records=[],n=Math.max(0,Math.min(s.count,limit));
 for(let j=s.count-n;j<s.count;j++){const i=(s.at-s.count+j+perfSpikeCapacity)%perfSpikeCapacity,kind=perfSpikeKind[i],top=perfSpikeTop[i];records.push({frameMs:perfSpikeRaw[i],simMs:perfSpikeSim[i],drawMs:perfSpikeDraw[i],unexplainedMs:Math.max(0,perfSpikeRaw[i]-perfSpikeSim[i]-perfSpikeDraw[i]),phase:kind===1?'sim':kind===2?(top<0?'draw':perfDrawNames[top]):'none',phaseMs:kind===1?perfSpikeSim[i]:kind===2?perfSpikeTopMs[i]:0});}
 const phases={};for(let i=0;i<perfDrawNames.length;i++)if(perfPhaseMean[i]>0)phases[perfDrawNames[i]]=perfPhaseMean[i];
 return {clock:s.externalClock?'browser-rAF':'accepted-game-frame',thresholdMs:perfSpikeThreshold,capacity:perfSpikeCapacity,total:s.total,retained:s.count,overwritten:s.total-s.count,counts:{sim:s.sim,draw:s.draw,none:s.none},phasesMs:phases,records,note:'Intervals paired with preceding CPU work; draw phase is the dominant timed call. None = unmeasured work / GC / compositor / GPU / scheduling; cause unproven.'};
}
function frameSpikeText(){const s=frameSpikeSnapshot(8),top=Object.entries(s.phasesMs).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([k,v])=>k+' '+v.toFixed(2)).join(', ');return 'SPIKES >20 MS: '+s.total+' (SIM '+s.counts.sim+', DRAW '+s.counts.draw+', NONE '+s.counts.none+'); retained '+s.retained+'/'+s.capacity+'\nDRAW PHASE MS: '+top+'\n'+s.records.map(r=>r.frameMs.toFixed(2)+' ms: '+r.phase+' '+r.phaseMs.toFixed(2)+' ms; unmeasured '+r.unexplainedMs.toFixed(2)+' ms').join('\n')+'\nNONE: GC / COMPOSITOR / GPU / UNMEASURED WORK (NOT PROVEN)';}

/* Opt-in timer queries for the swarm GPU pass. Four reusable query objects; never wait for a result. */
const swarmGpuTimer={enabled:false,gl:null,ext:null,status:'disabled',queries:[null,null,null,null],pending:new Uint8Array(4),epochs:new Float64Array(4),epoch:0,active:-1,count:0,sumMs:0,disjoint:0,wasDisjoint:false};
function resetSwarmGpuSamples(){const t=swarmGpuTimer;t.epoch++;t.count=0;t.sumMs=0;t.disjoint=0;}
function forgetSwarmGpuTimer(){const t=swarmGpuTimer;t.gl=t.ext=null;t.queries.fill(null);t.pending.fill(0);t.active=-1;t.status='context lost';t.wasDisjoint=false;resetSwarmGpuSamples();}
function beginSwarmGpuTimer(){
 const t=swarmGpuTimer;if(!t.enabled)return false;const gl=gpuSwarm;
 if(!gl||gl.isContextLost()){if(t.gl)forgetSwarmGpuTimer();return false;}
 if(t.gl!==gl){t.gl=gl;t.ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');t.status=t.ext?'available':'unsupported';t.active=-1;t.pending.fill(0);resetSwarmGpuSamples();if(t.ext){for(let i=0;i<4;i++)t.queries[i]=gl.createQuery();if(t.queries.some(q=>!q)){for(const q of t.queries)if(q)gl.deleteQuery(q);t.queries.fill(null);t.ext=null;t.status='query allocation unavailable';}}}
 if(!t.ext||t.active>=0)return false;
 const disjoint=gl.getParameter(t.ext.GPU_DISJOINT_EXT);
 if(disjoint){if(!t.wasDisjoint){t.epoch++;t.count=0;t.sumMs=0;t.disjoint++;}t.wasDisjoint=true;t.status='disjoint';return false;}
 t.wasDisjoint=false;t.status='available';
 for(let i=0;i<4;i++)if(t.pending[i]&&gl.getQueryParameter(t.queries[i],gl.QUERY_RESULT_AVAILABLE)){
  const ns=gl.getQueryParameter(t.queries[i],gl.QUERY_RESULT);t.pending[i]=0;
  if(t.epochs[i]===t.epoch&&Number.isFinite(ns)&&ns>=0){t.count++;t.sumMs+=ns/1e6;}
 }
 // A busy driver can leave all four results pending. Skip timing; never stall rendering.
 for(let i=0;i<4;i++)if(!t.pending[i]){t.active=i;t.epochs[i]=t.epoch;gl.beginQuery(t.ext.TIME_ELAPSED_EXT,t.queries[i]);return true;}
 return false;
}
function endSwarmGpuTimer(started){const t=swarmGpuTimer;if(!started||t.active<0)return;if(t.gl.isContextLost()){forgetSwarmGpuTimer();return;}t.gl.endQuery(t.ext.TIME_ELAPSED_EXT);t.pending[t.active]=1;t.active=-1;}
function swarmGpuSnapshot(){const t=swarmGpuTimer;let pending=0;for(let i=0;i<4;i++)pending+=t.pending[i];return {status:t.status,supported:t.ext!==null,samples:t.count,ms:t.count?t.sumMs/t.count:null,disjointEvents:t.disjoint,pending,queryLimit:4,note:'Swarm pass only; asynchronous, valid non-disjoint results. No GPU timer support does not mean zero GPU cost.'};}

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
  frameSpikeText(),
  'SWARM GPU '+JSON.stringify(swarmGpuSnapshot())+'; HUD CPU (separate RAF) '+(typeof NMBHUD!=='undefined'&&NMBHUD.model?NMBHUD.model().ms.toFixed(2):'?')+' MS',
  'paths '+JSON.stringify(p&&p.pathRanks||{})+'  legends '+JSON.stringify(p&&p.legendRanks||{})].join('\n');
}
// Sample the existing bounded recorder; no temporary draw wrappers or per-call closures.
let perfProfile=null;
function startPerfProfile(){if(perfProfile)return;swarmGpuTimer.enabled=true;resetSwarmGpuSamples();perfProfile=setTimeout(()=>{perfProfile=null;swarmGpuTimer.enabled=false;showPerfSnapshot();},2000);hudText('notice','PROFILING 2 S · KEEP PLAYING');}

function showPerfSnapshot(extra=''){
 if(state==='play')togglePause();
 const text=perfSnapshotText()+(extra?'\n'+extra:'');let box=document.getElementById('perf-snapshot');
 if(!box){box=document.createElement('div');box.id='perf-snapshot';box.style.cssText='position:fixed;left:50%;top:12%;transform:translateX(-50%);z-index:10000;width:min(760px,92vw);padding:12px;background:#06131af2;border:1px solid #3c6b66;font:12px/1.45 monospace;color:#bfe9df';
  box.innerHTML='<div style="margin-bottom:6px">PERF SNAPSHOT · <span class="perf-copy"></span> · ESC OR CLICK OUTSIDE TO CLOSE</div><textarea readonly style="width:100%;height:9.5em;background:#020a0e;color:#e4fff7;border:1px solid #2b4d4a;font:inherit;resize:none"></textarea>';
  document.body.append(box);
  // Stays until the panel closes: a click inside (e.g. in the textarea) keeps it open and keeps click-outside working.
  const close=e=>{if(box.isConnected&&box.contains(e.target))return;box.remove();removeEventListener('pointerdown',close,true);};
  addEventListener('pointerdown',close,true);}
 const area=box.querySelector('textarea'),label=box.querySelector('.perf-copy');area.value=text;area.focus();area.select();label.textContent='COPYING';
 const copied=ok=>{label.textContent=ok?'COPIED TO CLIPBOARD':'SELECT AND COPY BY HAND';};
 const execCopy=()=>{try{return document.execCommand('copy');}catch{return false;}};
 try{if(navigator.clipboard?.writeText)navigator.clipboard.writeText(text).then(()=>copied(true),()=>copied(execCopy()));else copied(execCopy());}catch{copied(execCopy());}
}
addEventListener('keydown',e=>{
 if(e.code==='Escape'){const b=document.getElementById('perf-snapshot');if(b){b.remove();e.stopImmediatePropagation();}return;}
 if(e.code==='F4'||(e.shiftKey&&e.code==='KeyP')){e.preventDefault();e.stopImmediatePropagation();if(state==='play')startPerfProfile();else showPerfSnapshot();}
},true);
