/* v36: presentation pass; legacy card stat effects remain authoritative. */
const NVN={capacity:GAME.nevenite.capacity,start:GAME.nevenite.starting,costs:GAME.nevenite.costs,limit:GAME.nevenite.lootLimit,duration:2.25};
const nvnLoot=[],nvnCells=new Map(),nvnPool=[],nvnReady=new Uint8Array(5),nvnNotices=[];
let nvnPulse=0,nvnFailure=0,nvnCatalog=null,nvnBatchStamp=-1,nvnDropSerial=0;
// Permanent cost cuts (T25b): SLC Lean Vector, NAM Clean Burn, SWP Support Yield.
const NVN_NODE_CUTS={SLC:'slcLeanVector',NAM:'namCleanBurn',SWP:'swpSupportYield'};
// D24a: SWP, NAM and CLR cost NVN only in their enhanced form, i.e. once their root is bought; the base form is free.
const NVN_ROOTS={SWP:'swpActivation',NAM:'namActivation',CLR:'clrActivation',DRN:'drnActivation'};
function nvnEnhanced(key){const r=NVN_ROOTS[key];return !r||designNode(r)>0;}
function nvnCost(key){if(!nvnEnhanced(key))return 0;let c=NVN.costs[key]||0;if(key==='SLC'&&p?.pathRanks)c*=slcCostFactor();const cut=NVN_NODE_CUTS[key];return cut&&c?c*(1-designGain(cut)):c;}
function nvnCosts(){const out={};for(const k in NVN.costs)out[k]=nvnCost(k);return out;}
function nvnCan(key){return !!p&&(p.nvn||0)+1e-8>=nvnCost(key);}
function nvnPay(key){if(!nvnCan(key)){nvnFailure=.6;return false;}p.nvn=Math.max(0,p.nvn-nvnCost(key));return true;}
function nvnDrop(e){
 responseInitEnemy(e);const R=e.response,value=(R.internalNVN+R.externalNVN+R.linkNVN)*responseReward();
 R.internalNVN=R.externalNVN=R.linkNVN=0;
 // Independent deterministic roll: changing the drop rate must not reroll spawn/combat RNG.
 const guaranteed=e.elite||e.prime||e.bossKind>=0||e.indivisible||e.type===3||e.type===6||e.response.link||e.response.externalMax>0;
 if(guaranteed||hash(Number.isFinite(e.id)?e.id:0,917)<GAME.nevenite.dropProbability)nvnDeposit(e.x,e.y,value,true);
}
function nvnRetire(i){const g=nvnLoot[i];if(nvnCells.get(g.key)===g)nvnCells.delete(g.key);nvnLoot[i]=nvnLoot[nvnLoot.length-1];nvnLoot.pop();nvnPool.push(g);}
function nvnDeposit(x,y,value,multikill=false){
 if(value<=0)return;
 // Only death drops created together in this simulation tick can share a pickup.
 if(nvnBatchStamp!==time){nvnCells.clear();nvnBatchStamp=time;}
 const cell=GAME.nevenite.mergeCell,key=Math.floor(x/cell)*65536+Math.floor(y/cell);let g=multikill?nvnCells.get(key):null;
 if(g){g.value+=value;return;}
 // the Administrator, Nov 4: at saturation replace the oldest, never merge into an older timer.
 if(nvnLoot.length>=NVN.limit){let oldest=0;for(let i=1;i<nvnLoot.length;i++)if(nvnLoot[i].serial<nvnLoot[oldest].serial)oldest=i;nvnRetire(oldest);}
 g=nvnPool.pop()||{};Object.assign(g,{x,y,value,key,attract:false,flySpeed:0,dropX:x,dropY:y,age:0,serial:++nvnDropSerial});nvnLoot.push(g);if(multikill)nvnCells.set(key,g);
}
function nvnLootAlpha(g){
 const C=GAME.nevenite,span=C.lifetime*(1-C.shimmerStart),t=Math.max(0,g.age-C.lifetime*C.shimmerStart);
 if(!t)return 1;const progress=Math.min(1,t/span),phase=C.shimmerHz*t+(C.shimmerEndHz-C.shimmerHz)*t*t/(2*span);
 return (1-progress)*(.5+.5*Math.cos(phase*Math.PI*2));
}
// Eight opacity batches retain bounded drawing rather than one fill call per crystal.
const nvnDrawBuffer=new Float32Array(NVN.limit*2),nvnDrawBuckets=new Uint8Array(NVN.limit);
function nvnDrawLoot(){
 let count=0;const z=Math.max(.7,cameraZoom);
 for(const g of nvnLoot){if(count>=160)break;const q=ringProject(g.x,g.y);if(q.x<-8||q.x>W+8||q.y<-8||q.y>H+8)continue;nvnDrawBuffer[count*2]=q.x;nvnDrawBuffer[count*2+1]=q.y;nvnDrawBuckets[count]=Math.min(7,Math.floor(nvnLootAlpha(g)*8));count++;}
 if(!count)return;ctx.fillStyle='#b99cf2';for(let bucket=0;bucket<8;bucket++){let any=false;ctx.beginPath();for(let i=0;i<count;i++)if(nvnDrawBuckets[i]===bucket){any=true;const x=nvnDrawBuffer[i*2],y=nvnDrawBuffer[i*2+1];ctx.moveTo(x,y-3*z);ctx.lineTo(x+2*z,y);ctx.lineTo(x,y+3*z);ctx.lineTo(x-2*z,y);ctx.closePath();}if(any){ctx.globalAlpha=bucket/7;ctx.fill();}}ctx.globalAlpha=1;
}
function nvnCooldown(key){return key==='SWP'?Math.max(0,100-laserEnergy)/100*p.sweepCooldown:key==='SLC'?((p.sliceCharges||0)>0?0:p.sliceRecharge||p.dash):key==='NAM'?p.nabCd:key==='DRN'?p.drnCd:p.pathCd;}
function nvnUsable(key){return hasWeapon(key)&&nvnCooldown(key)<=.00001&&nvnCan(key)&&(key!=='SWP'&&key!=='DRN'||!liveOVR.active)&&(key!=='NAM'||namCores.length<SIEGE.coreLimit);}
function nvnUpdate(dt){
 if(!p||state!=='play'||drop>0)return;nvnCells.clear();const ui=dt/Math.max(.001,timeScale());nvnFailure=Math.max(0,nvnFailure-ui);
 // Passive Recovery (N2): NVN per simulation second, never past capacity.
 const passive=designGain('utilityPassiveRecovery');if(passive)p.nvn=Math.min(NVN.capacity,(p.nvn||0)+passive*dt);
 const C=GAME.permanentNodes.utility.collection,active=1+designGain('utilityActiveRecovery'),speed=(C.nvnBaseSpeed+(p.arenaCollection?C.nvnArenaBonus:0))*(designNode('utilityCrystalTransit')?C.transitMultiplier:1);
 nvnPulse+=dt;const pulse=designNode('utilityCollectionPulse')&&nvnPulse>=C.pulsePeriod;if(pulse)nvnPulse%=C.pulsePeriod;
 for(let i=nvnLoot.length-1;i>=0;i--){const g=nvnLoot[i];g.age+=dt;if(g.age>=GAME.nevenite.lifetime){nvnRetire(i);continue;}
  // Do not start a flight into a full pool. Return any surplus to its drop site.
  if(p.nvn>=NVN.capacity){if(g.attract){g.x=g.dropX;g.y=g.dropY;g.attract=false;g.flySpeed=0;}continue;}
  const dx=p.x-g.x,dy=p.y-g.y,d=Math.hypot(dx,dy);if(pulse||p.arenaCollection||p.vacuum>0||d<p.magnet)g.attract=true;
  if(g.attract){g.flySpeed=Math.max(g.flySpeed||0,speed,p.speed*C.playerSpeedFactor)+C.acceleration*ui;
   const step=Math.min(d,g.flySpeed*ui);if(d){g.x+=dx/d*step;g.y+=dy/d*step;}
   if(d-step<16){const gained=Math.min(g.value,(NVN.capacity-p.nvn)/active);p.nvn=Math.min(NVN.capacity,p.nvn+gained*active);g.value-=gained;if(g.value<1e-8){nvnRetire(i);}
    else {g.x=g.dropX;g.y=g.dropY;g.attract=false;g.flySpeed=0;}
   }
  }
 }
 for(let i=nvnNotices.length-1;i>=0;i--){const n=nvnNotices[i];n.life-=ui;if(n.life<=0||!nvnUsable(n.key))nvnNotices.splice(i,1);}
 for(let i=0;i<dockNames.length;i++){const key=dockNames[i],ready=nvnUsable(key);if(ready&&!nvnReady[i]){if(nvnNotices.length>=5)nvnNotices.pop();nvnNotices.unshift({key,life:NVN.duration});}nvnReady[i]=ready?1:0;}
}
function nvnArc(r,a,b,color,width=6,alpha=1){ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.arc(0,0,r,a,b,b<a);ctx.stroke();}
const nvnGlyphCache=new Map();
function nvnCurveText(text,r,mid,reverse,color){
 ctx.font='500 13px NMB';let widths=nvnGlyphCache.get(text);if(!widths){widths=Array.from(text,c=>ctx.measureText(c).width);if(nvnGlyphCache.size>150)nvnGlyphCache.clear();nvnGlyphCache.set(text,widths);}
 const sign=reverse?-1:1,total=widths.reduce((a,b)=>a+b,0);let offset=-total/2;ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='alphabetic';
 for(let i=0;i<text.length;i++){const angle=mid+sign*(offset+widths[i]/2)/r;ctx.save();ctx.translate(Math.cos(angle)*r,Math.sin(angle)*r);ctx.rotate(angle+sign*Math.PI/2);ctx.fillText(text[i],0,0);ctx.restore();offset+=widths[i];}
}
function nvnDraw(){
 if(!p||!['play','upgrade','paused','pause','finale'].includes(state))return;
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);nvnDrawLoot();
 const size=Math.min(1,Math.max(.72,W/1000),Math.max(.72,H/650)),r=120,extent=.92,outer=140,top=r*Math.sin(extent),o=Math.asin(top/outer),gap=.23,health=Math.max(0,Math.min(1,p.hp/p.max)),reserve=Math.max(0,Math.min(1,p.nvn/NVN.capacity)),opacity=.57+.36*Math.max(0,Math.min(1,(2.35-cameraZoom)/1.93));
 ctx.translate(W/2,H/2-10);ctx.scale(size,size);ctx.lineCap='butt';ctx.shadowColor='#101824';ctx.shadowBlur=3;
 const green=health>.5?'#b5efa4':health>.25?'#e5bc78':'#c63b48',pulse=health<.25?.55+.35*(.5+.5*Math.sin(elapsed*6)):1;
 nvnArc(r,Math.PI-extent,Math.PI+extent,'#9984b3',7,.18);nvnArc(r,Math.PI-extent,Math.PI-extent+2*extent*reserve,'#baa0f1',7,Math.max(opacity,nvnFailure>0?.95:0));
 nvnArc(r,extent,-extent,'#78907a',7,.16);nvnArc(r,extent,extent-2*extent*health,green,7,opacity*pulse);
 if(p.shellHP>0){nvnArc(r-4.6,extent,-extent,'#94d5ff',1.3,opacity*.8);nvnArc(r+4.6,extent,-extent,'#94d5ff',1.3,opacity*(.6+.2*Math.sin(elapsed*2)));}
 nvnArc(outer,-o,-gap,'#b6ad98',4,.16);nvnArc(outer,-o,-o+(o-gap)*Math.min(1,xp/need),'#ead9b3',4,opacity);
 const recovery=Math.max(0,nvnCooldown('SLC')),fill=hasWeapon('SLC')?Math.max(0,Math.min(1,1-recovery/p.dashCooldown)):0;
 nvnArc(outer,o,gap,'#8bb4ce',4,.16);nvnArc(outer,o,o-(o-gap)*fill,'#91d6ef',4,opacity);
 ctx.globalAlpha=opacity;ctx.font='500 16px NMB';ctx.textBaseline='middle';ctx.textAlign='right';ctx.fillStyle='#c3a9f2';ctx.fillText('NVN '+String(Math.floor(p.nvn||0)).padStart(3,'0'),-r-35,0);ctx.textAlign='left';ctx.fillStyle=green;ctx.fillText(String(Math.ceil(Math.max(0,p.hp))).padStart(3,'0')+' VIT',r+35,0);
 nvnCurveText('LVL '+String(level).padStart(3,'0'),outer+14,-(o+gap)/2,false,'#e8d5ac');
 nvnCurveText('SLC '+(recovery>0?recovery.toFixed(1)+'S':'RDY'),outer+14,(o+gap)/2,true,'#91d6ef');
 ctx.font='500 11px NMB';ctx.textAlign='left';for(const key of ['SLC','NAM','CLR']){const a=Math.PI-extent+2*extent*nvnCost(key)/NVN.capacity,x=Math.cos(a)*r,y=Math.sin(a)*r;ctx.globalAlpha=opacity*.65;ctx.strokeStyle='#dac8f5';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-3,y);ctx.lineTo(x+4,y);ctx.stroke();ctx.fillStyle='#c9b2ed';ctx.fillText(key,x+11,y);}
 for(let i=0;i<nvnNotices.length;i++){const n=nvnNotices[i],angle=Math.PI+.80-i*.18,x=Math.cos(angle)*(r+15),y=Math.sin(angle)*(r+15);ctx.save();ctx.translate(x,y);ctx.rotate(angle-Math.PI);ctx.textAlign='right';ctx.font='500 13px NMB';ctx.fillStyle='#dec9ff';ctx.globalAlpha=opacity*Math.min(1,n.life/.5)*(1-i*.12);ctx.fillText(n.key+' RDY',0,0);ctx.restore();}
 ctx.restore();
}
function nvnCopy(u){const weapon=u.weapon==='BLK'?'BMR':u.weapon,names={shortDivision:'BMR_short_division',postcognition:'BMR_postcognition',longGoodbye:'SLC_long_goodbye',terminalBloom:'SLC_terminal_bloom',legion:'SLC_legion',refraction:'SWP_refraction',sunshard:'SWP_sunshard',eventHorizon:'NAM_event_horizon',tidalLock:'NAM_tidal_lock',singularity:'NAM_singularity',diffraction:'DRN_diffraction',lightcrown:'DRN_lightcrown',deltaP:'CLR_delta_p',culmination:'CLR_culmination',fortune:'precognition',overflow:'convergence'};const id=u.unlock?'acquire_'+weapon:u.weapon&&u.family?weapon+'_'+u.family:names[u.id]||names[u.family]||u.id;return EDITOR_COPY.find(c=>c.id===id);}
function nvnCopyLevel(c,rank){return c?.levels.find(l=>l.rank===Math.min(c.maxRank||1,rank))||c?.levels[0];}
function nvnCopyText(c,l){return (l?.text||c.text||'').replaceAll('{rank}',l?.rank||1).replaceAll('{next}',l?.rank||1).replaceAll('{maxRank}',c.maxRank||'∞').replace(/([.!?]) +(?=[A-Z])/g,'$1\n');}
function nvnApplyCopy(){if(!document.querySelectorAll)return;const slots=document.querySelectorAll('#cards .card');slots.forEach((slot,i)=>{const u=currentOffers[i],c=nvnCopy(u||{});if(!c)return;const l=nvnCopyLevel(c,cardCopyRank(u)+1),name=slot.querySelector('h3'),body=slot.querySelector('p'),family=slot.querySelector('.card-family');slot.setAttribute('aria-label',(i+1)+'. '+c.name+'. '+nvnCopyText(c,l));slot.setAttribute('aria-description',nvnCopyText(c,l)+'\n'+(slot.querySelector('.card-values')?.textContent||''));if(name)name.textContent=c.name;if(body){body.textContent=nvnCopyText(c,l);body.style.whiteSpace='pre-line';const flavor=l?.flavor||c.flavor;if(flavor){const f=document.createElement('p');f.className='editor-flavor';f.textContent=flavor;body.after(f);}}if(family)family.textContent=(cardCopyRank(u))+' → '+(cardCopyRank(u)+1);});}
function nvnInitCatalog(){if(!document.querySelector)return;const nav=document.querySelector('#menu .menu-nav');if(!nav)return;const button=document.createElement('button');button.textContent='05 / CARD TEXTS';nav.append(button);nvnCatalog=document.createElement('div');nvnCatalog.className='overlay hidden';nvnCatalog.id='card-text-catalog';nvnCatalog.innerHTML='<section class="panel"><button class="catalog-close">CLOSE</button><h2>Card texts</h2><p>Review the new names and wording. This build retains the current game’s card stat effects and unlock rules.</p><label>Card <select id="copy-card"></select></label><label>Rank <input id="copy-rank" type="number" min="1" max="10" value="1"></label><article class="copy-review"><small id="copy-rarity"></small><h3 id="copy-title"></h3><p id="copy-text"></p><p class="editor-flavor" id="copy-flavor"></p></article></section>';document.body.append(nvnCatalog);const sel=$('copy-card');for(const c of EDITOR_COPY){const o=document.createElement('option');o.value=c.id;o.textContent=c.name;sel.append(o);}const render=()=>{const c=EDITOR_COPY.find(c=>c.id===sel.value),l=nvnCopyLevel(c,Math.max(1,Number($('copy-rank').value)||1));$('copy-rank').max=c.maxRank||999;$('copy-title').textContent=c.name;$('copy-rarity').textContent=l.rarity+' / '+l.rank;$('copy-text').textContent=nvnCopyText(c,l);$('copy-flavor').textContent=l.flavor||c.flavor;};sel.onchange=$('copy-rank').oninput=render;button.onclick=()=>{render();nvnCatalog.classList.remove('hidden');};nvnCatalog.querySelector('.catalog-close').onclick=()=>nvnCatalog.classList.add('hidden');}
function installNevenite(){
 
 $('start').onclick=start;$('again').onclick=start;
 
 siegeNamVolley=castConvergenceNAM;
 
 
 
 nvnInitCatalog();
}

/* start() steps from this module (formerly a wrapper layer); called in order by start(). */
function startAfterNevenite(){if(!p)return;p.nvn=Math.min(NVN.capacity,NVN.start+designGain('utilityStartingReserve')*NVN.capacity);p.automation.NAM=false;p.castNam=false;p.autoArsenal=false;nvnLoot.length=0;nvnCells.clear();nvnBatchStamp=-1;nvnDropSerial=0;nvnNotices.length=0;nvnPulse=nvnFailure=0;for(let i=0;i<5;i++)nvnReady[i]=nvnUsable(dockNames[i])?1:0;}

/* draw() steps from this module (formerly a wrapper layer); called in order by draw(). */
function drawAfterNevenite(){nvnDraw();}
