/* v37: cached player instruments, retained ability dock, detailed source atlases.
   Only the local #qa surface exposes the A/B renderer benchmark. */
const FIDELITY={version:37,hudWidth:720,hudHeight:470,hudHz:15,atlasCell:128,atlasColumns:24};
const fidelityHud={canvas:null,key:'',builtAt:-Infinity,builds:0,draws:0};
let fidelityLegacyHud=null;
function fidelityHudMetrics(){const scale=Math.min(1,Math.max(.64,W/1400),Math.max(.64,(H-155)/720));return{scale,r:172,outer:192,extent:.78,gap:.14};}
function fidelityArc(g,r,a,b,color,width,alpha=1){g.globalAlpha=alpha;g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.arc(0,0,r,a,b,b<a);g.stroke();}
function fidelityCurveText(g,text,r,mid,reverse,color,size=17){
 g.font='500 '+size+'px NMB';const sign=reverse?-1:1,widths=Array.from(text,c=>g.measureText(c).width+1.7),total=widths.reduce((a,b)=>a+b,0);let offset=-total/2;g.fillStyle=color;g.textAlign='center';g.textBaseline='alphabetic';
 for(let i=0;i<text.length;i++){const a=mid+sign*(offset+widths[i]/2)/r;g.save();g.translate(Math.cos(a)*r,Math.sin(a)*r);g.rotate(a+sign*Math.PI/2);g.fillText(text[i],0,0);g.restore();offset+=widths[i];}
}
function fidelityHudKey(){return [Math.ceil(p.hp),p.max,Math.floor(p.nvn),Math.ceil(p.shellHP||0),level,Math.floor(100*xp/Math.max(1,need)),Math.ceil(nvnCooldown('SLC')*10),p.dashCooldown,nvnNotices.map(n=>n.key+Math.ceil(n.life*4)).join(','),Math.ceil(nvnFailure*5)].join('|');}
function fidelityBakeHud(){
 const h=fidelityHud;h.canvas??=relicCanvas(FIDELITY.hudWidth,FIDELITY.hudHeight);const g=h.canvas.getContext('2d'),{r,outer,extent,gap}=fidelityHudMetrics(),top=r*Math.sin(extent),o=Math.asin(top/outer),health=Math.max(0,Math.min(1,p.hp/p.max)),reserve=Math.max(0,Math.min(1,p.nvn/NVN.capacity)),color=health>.5?'#adf5bd':health>.25?'#edc283':'#ff6378';
 g.clearRect(0,0,h.canvas.width,h.canvas.height);g.save();g.translate(h.canvas.width/2,h.canvas.height/2);g.lineCap='butt';g.lineJoin='miter';
 // A dark keyline and translucent inset give the reference's thin instruments contrast on pale terrain.
 for(const [rad,a,b,width,tint] of [[r,Math.PI-extent,Math.PI+extent,11,'#b49bdc'],[r,extent,-extent,11,'#a4b9b1'],[outer,-o,-gap,6,'#e4cfaa'],[outer,o,gap,6,'#9bd8ee']]){fidelityArc(g,rad,a,b,'#08141de0',width+4,.88);fidelityArc(g,rad,a,b,tint,width,.15);fidelityArc(g,rad-width/2-1,a,b,tint,.7,.38);fidelityArc(g,rad+width/2+1,a,b,tint,.7,.38);}
 const energyEnd=Math.PI-extent+2*extent*reserve,healthEnd=extent-2*extent*health;
 for(const [a,b,tint] of [[Math.PI-extent,energyEnd,'#bea3ff'],[extent,healthEnd,color]]){fidelityArc(g,r,a,b,tint,16,.10);fidelityArc(g,r,a,b,tint,10,.92);fidelityArc(g,r-3.3,a,b,'#eafff1',1.1,.72);}
 const progress=Math.max(0,Math.min(1,xp/Math.max(1,need))),recovery=Math.max(0,nvnCooldown('SLC')),slc=hasWeapon('SLC')?Math.max(0,Math.min(1,1-recovery/p.dashCooldown)):0;
 fidelityArc(g,outer,-o,-o+(o-gap)*progress,'#ffe2b1',6,.95);fidelityArc(g,outer,o,o-(o-gap)*slc,'#83dbff',6,.95);
 if(p.shellHP>0){fidelityArc(g,r+6,extent,-extent,'#67caff',3.2,.95);fidelityArc(g,r+8.8,extent,-extent,'#d3f2ff',.9,.82);fidelityArc(g,r-6,extent,-extent,'#81dfff',1.2,.7);}
 g.globalAlpha=1;g.textBaseline='middle';g.font='500 22px NMB';g.textAlign='right';g.fillStyle='#0b1626';g.fillText('NVN '+String(Math.floor(p.nvn||0)).padStart(3,'0'),-r-51,2);g.fillStyle='#dfcaff';g.fillText('NVN '+String(Math.floor(p.nvn||0)).padStart(3,'0'),-r-52,0);
 g.textAlign='left';g.fillStyle='#0b1626';g.fillText(String(Math.ceil(Math.max(0,p.hp))).padStart(3,'0')+' VIT',r+53,2);g.fillStyle=color;g.fillText(String(Math.ceil(Math.max(0,p.hp))).padStart(3,'0')+' VIT',r+52,0);
 g.lineWidth=1.1;g.strokeStyle='#bfa3eb';g.beginPath();g.moveTo(-r-164,16);g.lineTo(-r-52,16);g.stroke();g.strokeStyle=color;g.beginPath();g.moveTo(r+52,16);g.lineTo(r+161,16);g.stroke();
 fidelityCurveText(g,'LVL '+String(level).padStart(3,'0'),outer+17,-(o+gap)/2,false,'#ffe3b9');fidelityCurveText(g,'SLC '+(recovery>0?recovery.toFixed(1)+'S':'RDY'),outer+17,(o+gap)/2,true,'#9ee7ff');
 g.font='500 12px NMB';g.textAlign='left';g.textBaseline='middle';let labelBottom=Infinity;
 for(const key of ['SLC','NAM','CLR']){const a=Math.PI-extent+2*extent*nvnCost(key)/NVN.capacity,x=Math.cos(a)*r,y=Math.sin(a)*r,labelY=Math.min(y,labelBottom-19);labelBottom=labelY;g.globalAlpha=.95;g.strokeStyle='#d5c1ff';g.lineWidth=1;g.beginPath();g.moveTo(x-8,y);g.lineTo(x+9,y);g.lineTo(x+18,labelY);g.stroke();g.fillStyle='#e0cdff';g.fillText(key,x+22,labelY);}
 for(let i=0;i<nvnNotices.length;i++){const n=nvnNotices[i],a=Math.PI+.96-i*.19,rad=r+24;g.save();g.translate(Math.cos(a)*rad,Math.sin(a)*rad);g.rotate(a-Math.PI);g.font='500 17px NMB';g.textAlign='right';g.textBaseline='middle';g.globalAlpha=Math.min(1,n.life/.45)*(1-i*.16);g.fillStyle=i?'#bda6df':'#f3e6ff';g.fillText(n.key+' RDY',-8,0);g.strokeStyle=i?'#80699b':'#ceb6f8';g.lineWidth=1;g.beginPath();g.moveTo(1,0);g.lineTo(13,0);g.stroke();g.restore();}
 g.restore();h.builds++;h.key=fidelityHudKey();h.builtAt=elapsed;
}
function fidelityDrawHud(){
 if(!p||!['play','upgrade','pause','settings'].includes(state)){if(fidelityHud.canvas?.style)fidelityHud.canvas.style.display='none';return;}
 // Loot remains a single bounded batch. Glyphs/glow are baked only when quantized values change.
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#b99cf2';ctx.beginPath();let budget=160;for(const g of nvnLoot){if(!budget)break;const q=ringProject(g.x,g.y);if(q.x<-8||q.x>W+8||q.y<-8||q.y>H+8)continue;budget--;const z=Math.max(.7,cameraZoom);ctx.moveTo(q.x,q.y-3*z);ctx.lineTo(q.x+2*z,q.y);ctx.lineTo(q.x,q.y+3*z);ctx.lineTo(q.x-2*z,q.y);ctx.closePath();}ctx.fill();
 const key=fidelityHudKey();if(!fidelityHud.canvas||key!==fidelityHud.key&&(state!=='play'||elapsed-fidelityHud.builtAt>=1/FIDELITY.hudHz))fidelityBakeHud();const s=fidelityHudMetrics().scale,opacity=.88+.10*Math.max(0,Math.min(1,(2.35-cameraZoom)/1.93));ctx.restore();
 if(document.body?.append&&fidelityHud.canvas.style){
  const c=fidelityHud.canvas;if(!c.parentNode){c.id='radial-hud';c.setAttribute('aria-hidden','true');c.style.cssText='position:absolute;z-index:3;pointer-events:none;left:50%;top:calc(50% - 12px);right:auto;bottom:auto;width:720px;height:470px;contain:strict;transform-origin:50% 50%;';document.body.append(c);}
  const transform='translate(-50%,-50%) scale('+s.toFixed(3)+')',alpha=opacity.toFixed(2);if(c.style.transform!==transform)c.style.transform=transform;if(c.style.opacity!==alpha)c.style.opacity=alpha;c.style.display='block';
 }else{ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalAlpha=opacity;ctx.drawImage(fidelityHud.canvas,W/2-FIDELITY.hudWidth*s/2,H/2-12-FIDELITY.hudHeight*s/2,FIDELITY.hudWidth*s,FIDELITY.hudHeight*s);ctx.restore();}
 fidelityHud.draws++;
}
let gpuAtlasTexture=null,gpuAtlasContext=null,gpuAtlasUploads=0;
function uploadSwarmAtlas(gl,program){
 const unique=[],seen=new Map();for(const bank of [projectedAtlas,giantAtlas])for(const family of bank)for(const c of family||[])if(c&&!seen.has(c)){seen.set(c,unique.length);unique.push(c);}
 if(!unique.length)return;
 const queried=gl.getParameter(gl.MAX_TEXTURE_SIZE),limit=Number.isFinite(queried)?Math.min(4096,queried):4096;
 const cell=Math.min(144,Math.floor(limit/Math.ceil(Math.sqrt(unique.length)))),columns=Math.min(Math.ceil(Math.sqrt(unique.length)),Math.floor(limit/cell)),rows=Math.ceil(unique.length/columns),atlas=relicCanvas(columns*cell,rows*cell),g=atlas.getContext('2d'),rects=[];
 g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
 for(let i=0;i<unique.length;i++){const c=unique[i],scale=Math.min(1,(cell-4)/Math.max(c.width,c.height)),w=Math.max(1,Math.ceil(c.width*scale)),h=Math.max(1,Math.ceil(c.height*scale)),x=i%columns*cell+2,y=Math.floor(i/columns)*cell+2;g.drawImage(c,x,y,w,h);rects.push([x/atlas.width,y/atlas.height,w/atlas.width,h/atlas.height]);}
 for(let type=0;type<GAME.probes.length*2;type++){const family=(type<GAME.probes.length?projectedAtlas:giantAtlas)[type%GAME.probes.length];atlasUV[type]=family.map(c=>rects[seen.get(c)]);}
 if(gpuAtlasTexture&&gpuAtlasContext===gl)gl.deleteTexture(gpuAtlasTexture);gpuAtlasTexture=gl.createTexture();gpuAtlasContext=gl;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,gpuAtlasTexture);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gpuAtlasUploads++;GAME.art.atlasUnique=unique.length;GAME.art.atlasWidth=atlas.width;GAME.art.atlasHeight=atlas.height;
}
function installFidelity(){
 GAME.version=37;GAME.presentation.hud='Reference curved instruments + bottom ability dock';fidelityLegacyHud=nvnDraw;nvnDraw=fidelityDrawHud;
 const begin=start;start=function(){begin();fidelityHud.key='';fidelityHud.builtAt=-Infinity;};$('start').onclick=start;$('again').onclick=start;
 const dock=updateAbilityDock;let dockAt=-Infinity,dockKey='';updateAbilityDock=function(dt){dock(dt);if(!p)return;const key=dockNames.map(k=>[hasWeapon(k),nvnUsable(k),Math.ceil(nvnCooldown(k)*10)]).join('|');if(elapsed-dockAt<.08&&key===dockKey)return;dockAt=elapsed;dockKey=key;for(let i=0;i<dockRefs.length;i++){const k=dockNames[i],r=dockRefs[i],owned=hasWeapon(k),ready=owned&&nvnUsable(k),cost=nvnCost(k);r.root.setAttribute('data-ready',String(ready));r.root.setAttribute('data-resource-low',String(owned&&cost>0&&!nvnCan(k)));r.root.setAttribute('aria-label',k+' / '+(!owned?'locked':nvnCooldown(k)>0?nvnCooldown(k).toFixed(1)+' seconds':ready?'ready':'insufficient NVN'));if(owned&&cost&&!nvnCan(k)&&nvnCooldown(k)<=0)r.time.textContent='NVN '+cost;}};
 const panel=updatePerformancePanel;updatePerformancePanel=function(force=false){const due=force||elapsed-lastPerfPanelAt>=.25;panel(force);if(showPerf&&due)$('performance').textContent+='\nHUD: separate cached layer / '+fidelityHud.builds+' builds / '+fidelityHud.draws+' presentations\nSprite atlas: '+(GAME.art.atlasUnique||0)+' unique frames / '+gpuAtlasUploads+' load-time uploads';};
 if(typeof location!=='undefined'&&location.hostname==='terminal.local'&&location.hash==='#qa'){
  const stage=document.createElement('button');stage.textContent='Fidelity field';stage.id='fidelity-field';stage.style.cssText='position:fixed;bottom:8px;left:360px;z-index:101';stage.onclick=()=>{start();drop=0;need=100;p.inv=1e6;xp=40;level=24;p.nvn=68;for(const key of RING_WEAPONS)acquireWeapon(key);cameraZoom=cameraTarget=1.45;for(let i=0;i<80;i++){makeEnemy();const e=enemies.at(-1),a=i*2.399,r=240+Math.sqrt(i/80)*240;configureProbe(e,[0,1,2,4,5,6,7][i%7],false);Object.assign(e,{x:Math.cos(a)*r,y:Math.sin(a)*r,emerge:0,hp:1e6,maxHp:1e6,speed:0,baseSpeed:0});}rebuildEnemyGrid();nvnReady.fill(0);nvnNotices.length=0;p.sliceCharges=0;p.sliceRecharge=p.dash=2.4;p.nabCd=p.pathCd=0;nvnUpdate(.01);nvnReady.fill(1);nvnNotices.length=0;nvnNotices.push({key:'NAM',life:2.25},{key:'CLR',life:1.6});fidelityHud.key='';updateAbilityDock(1);draw();if(!developerPaused)toggleDeveloperPause();};document.body.append(stage);
  const b=document.createElement('button');b.textContent='Profile HUD A/B';b.id='fidelity-profile';b.style.cssText='position:fixed;bottom:8px;right:8px;z-index:101';b.onclick=()=>{if(!p)return;const result={},wasPaused=developerPaused;developerPaused=true;for(const [label,fn] of [['legacy direct / shadowed glyphs',fidelityLegacyHud],['cached HUD',fidelityDrawHud]]){const times=[];for(let i=0;i<40;i++){const t=performance.now();fn();times.push(performance.now()-t);}times.sort((a,b)=>a-b);result[label]={medianMs:times[20],p95Ms:times[38]};}let out=$('fidelity-profile-result');if(!out?.parentNode){out=document.createElement('pre');out.id='fidelity-profile-result';out.style.cssText='position:fixed;bottom:120px;left:16px;z-index:110;background:#07151fee;color:#e2eede;padding:15px;font:13px monospace';document.body.append(out);}out.textContent=JSON.stringify(result,null,2);developerPaused=wasPaused;sceneDirty=true;};document.body.append(b);
 }
}
