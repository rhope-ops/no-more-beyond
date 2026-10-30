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
function recordFrameBase(sim,draw,rawDt){perf.simMs=perf.simMs*.92+sim*.08;perf.drawMs=perf.drawMs*.92+draw*.08;perf.frames++;if(rawDt>.025)perf.slowFrames++;updatePerformancePanel()}
