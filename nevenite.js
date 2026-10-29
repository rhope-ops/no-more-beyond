/* v36: presentation pass; legacy card stat effects remain authoritative. */
const NVN={capacity:100,start:100,costs:{SLC:20,NAM:35,CLR:40},limit:384,duration:2.25};
const nvnLoot=[],nvnCells=new Map(),nvnPool=[],nvnReady=new Uint8Array(5),nvnNotices=[];
let nvnPulse=0,nvnFailure=0,nvnCatalog=null;
function nvnCost(key){return NVN.costs[key]||0;}
function nvnCan(key){return !!p&&(p.nvn||0)+1e-8>=nvnCost(key);}
function nvnPay(key){if(!nvnCan(key)){nvnFailure=.6;return false;}p.nvn=Math.max(0,p.nvn-nvnCost(key));return true;}
function nvnDrop(e){
 const value=(e.indivisible||e.bossKind>=0?25:e.elite||e.prime?5:1)*(.75+Math.random()*.5),key=Math.floor(e.x/48)*65536+Math.floor(e.y/48);let g=nvnCells.get(key);
 if(!g&&nvnLoot.length>=NVN.limit)g=nvnLoot[(Math.abs(key)|0)%nvnLoot.length];
 if(g){g.value+=value;return;}g=nvnPool.pop()||{};Object.assign(g,{x:e.x,y:e.y,value,key,attract:false});nvnLoot.push(g);nvnCells.set(key,g);
}
function nvnCooldown(key){return key==='SWP'?(100-laserEnergy)/100*p.sweepCooldown:key==='SLC'?((p.sliceCharges||0)>0?0:p.sliceRecharge||p.dash):key==='NAM'?p.nabCd:key==='DRN'?p.drnCd:p.pathCd;}
function nvnUsable(key){return hasWeapon(key)&&nvnCooldown(key)<=.00001&&nvnCan(key)&&(key!=='NAM'||namCores.length<SIEGE.coreLimit);}
function nvnUpdate(dt){
 if(!p||state!=='play'||drop>0)return;const ui=dt/Math.max(.001,timeScale());nvnFailure=Math.max(0,nvnFailure-ui);
 nvnPulse+=dt;const pulse=designNode('utilityCollectionPulse')&&nvnPulse>=30;if(pulse)nvnPulse%=30;
 for(let i=nvnLoot.length-1;i>=0;i--){const g=nvnLoot[i],dx=p.x-g.x,dy=p.y-g.y,d=Math.hypot(dx,dy);if(pulse||p.arenaCollection||p.vacuum>0||d<p.magnet)g.attract=true;
  if(g.attract&&p.nvn<NVN.capacity){const speed=(620+(p.arenaCollection?400:0))*(designNode('utilityCrystalTransit')?1.2:1),step=Math.min(d,speed*dt);if(d){g.x+=dx/d*step;g.y+=dy/d*step;}
   if(d-step<16){const gained=Math.min(g.value,NVN.capacity-p.nvn);p.nvn+=gained;g.value-=gained;if(g.value<1e-8){nvnCells.delete(g.key);nvnLoot[i]=nvnLoot[nvnLoot.length-1];nvnLoot.pop();nvnPool.push(g);}}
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
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#b99cf2';ctx.beginPath();let budget=160;for(const g of nvnLoot){if(!budget)break;const q=ringProject(g.x,g.y);if(q.x<-8||q.x>W+8||q.y<-8||q.y>H+8)continue;budget--;const z=Math.max(.7,cameraZoom);ctx.moveTo(q.x,q.y-3*z);ctx.lineTo(q.x+2*z,q.y);ctx.lineTo(q.x,q.y+3*z);ctx.lineTo(q.x-2*z,q.y);ctx.closePath();}ctx.fill();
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
function nvnCopy(u){const weapon=u.weapon==='BLK'?'BMR':u.weapon,names={shortDivision:'BMR_short_division',postcognition:'BMR_postcognition',longGoodbye:'SLC_long_goodbye',terminalBloom:'SLC_terminal_bloom',legion:'SLC_legion',refraction:'SWP_refraction',sunshard:'SWP_sunshard',eventHorizon:'NAM_event_horizon',tidalLock:'NAM_tidal_lock',singularity:'NAM_singularity',diffraction:'DRN_diffraction',lightcrown:'DRN_lightcrown',deltaP:'CLR_delta_p',culmination:'CLR_culmination',fortune:'precognition',overflow:'convergence'};const id=u.unlock?'acquire_'+weapon:u.weapon&&u.family?weapon+'_'+(u.family==='force'?'force':'generation'):names[u.id]||names[u.family]||u.id;return EDITOR_COPY.find(c=>c.id===id);}
function nvnCopyLevel(c,rank){return c?.levels.find(l=>l.rank===Math.min(c.maxRank||1,rank))||c?.levels[0];}
function nvnCopyText(c,l){return (l?.text||c.text||'').replaceAll('{rank}',l?.rank||1).replaceAll('{next}',l?.rank||1).replaceAll('{maxRank}',c.maxRank||'∞').replace(/([.!?]) +(?=[A-Z])/g,'$1\n');}
function nvnApplyCopy(){if(!document.querySelectorAll)return;const slots=document.querySelectorAll('#cards .card');slots.forEach((slot,i)=>{const u=currentOffers[i],c=nvnCopy(u||{});if(!c)return;const l=nvnCopyLevel(c,cardCopyRank(u)+1),name=slot.querySelector('h3'),body=slot.querySelector('p'),family=slot.querySelector('.card-family');slot.setAttribute('aria-label',(i+1)+'. '+c.name+'. '+nvnCopyText(c,l));slot.setAttribute('aria-description',nvnCopyText(c,l)+'\n'+(slot.querySelector('.card-values')?.textContent||''));if(name)name.textContent=c.name;if(body){body.textContent=nvnCopyText(c,l);body.style.whiteSpace='pre-line';const flavor=l?.flavor||c.flavor;if(flavor){const f=document.createElement('p');f.className='editor-flavor';f.textContent=flavor;body.after(f);}}if(family)family.textContent=(cardCopyRank(u))+' → '+(cardCopyRank(u)+1);});}
function nvnInitCatalog(){if(!document.querySelector)return;const nav=document.querySelector('#menu .menu-nav');if(!nav)return;const button=document.createElement('button');button.textContent='05 / CARD TEXTS';nav.append(button);nvnCatalog=document.createElement('div');nvnCatalog.className='overlay hidden';nvnCatalog.id='card-text-catalog';nvnCatalog.innerHTML='<section class="panel"><button class="catalog-close">CLOSE</button><h2>Card texts</h2><p>Review the new names and wording. This build retains the current game’s card stat effects and unlock rules.</p><label>Card <select id="copy-card"></select></label><label>Rank <input id="copy-rank" type="number" min="1" max="10" value="1"></label><article class="copy-review"><small id="copy-rarity"></small><h3 id="copy-title"></h3><p id="copy-text"></p><p class="editor-flavor" id="copy-flavor"></p></article></section>';document.body.append(nvnCatalog);const sel=$('copy-card');for(const c of EDITOR_COPY.filter(c=>c.id!=='namAutomation')){const o=document.createElement('option');o.value=c.id;o.textContent=c.name;sel.append(o);}const render=()=>{const c=EDITOR_COPY.find(c=>c.id===sel.value),l=nvnCopyLevel(c,Math.max(1,Number($('copy-rank').value)||1));$('copy-rank').max=c.maxRank||999;$('copy-title').textContent=c.name;$('copy-rarity').textContent=l.rarity+' / '+l.rank;$('copy-text').textContent=nvnCopyText(c,l);$('copy-flavor').textContent=l.flavor||c.flavor;};sel.onchange=$('copy-rank').oninput=render;button.onclick=()=>{render();nvnCatalog.classList.remove('hidden');};nvnCatalog.querySelector('.catalog-close').onclick=()=>nvnCatalog.classList.add('hidden');}
function installNevenite(){
 GAME.version=36;
 const reset=start;start=function(){reset();if(!p)return;p.nvn=NVN.start;p.automation.NAM=false;p.castNam=false;p.autoArsenal=false;nvnLoot.length=0;nvnCells.clear();nvnNotices.length=0;nvnPulse=nvnFailure=0;for(let i=0;i<5;i++)nvnReady[i]=nvnUsable(dockNames[i])?1:0;};$('start').onclick=start;$('again').onclick=start;
 const slice=releaseSlice;releaseSlice=function(){dashAim=false;if(state!=='play'||drop>0||!p)return false;const returning=designReturn&&time<designReturn.until&&designNode('slcReturnVector');if(!returning&&(!(p.sliceCharges>0)||!nvnCan('SLC'))){if(p.sliceCharges>0)nvnFailure=.6;return false;}const ok=slice();if(ok&&!returning)nvnPay('SLC');return ok;};
 const nam=castConvergenceNAM;castConvergenceNAM=function(manual=false){if(!manual||state!=='play'||drop>0||!p||p.nabCd>0||!nvnCan('NAM')){if(manual&&p&&p.nabCd<=0&&!nvnCan('NAM'))nvnFailure=.6;return 0;}const fired=nam(true);if(fired)nvnPay('NAM');return fired;};siegeNamVolley=castConvergenceNAM;
 const clr=fireCLR;fireCLR=fireConvergenceCLR=function(...args){if(!p||!nvnCan('CLR')){nvnFailure=.6;return false;}const ok=clr(...args);if(ok)nvnPay('CLR');return ok;};
 const auto=autoEnabled;autoEnabled=function(k){return k==='NAM'?false:auto(k);};const allowed=designCardAllowed;designCardAllowed=function(u){return !(u?.automation&&u.weapon==='NAM')&&allowed(u);};const at=convergenceAutos.indexOf('NAM');if(at>=0)convergenceAutos.splice(at,1);for(let i=RING_CARDS.length-1;i>=0;i--)if(RING_CARDS[i].automation&&RING_CARDS[i].weapon==='NAM')RING_CARDS.splice(i,1);
 const collect=collectConvergencePowerup;collectConvergencePowerup=function(type){const result=collect(type);if(type===2)for(const g of nvnLoot)g.attract=true;return result;};
 const tick=update;update=function(dt){tick(dt);nvnUpdate(dt);};const paint=draw;draw=function(){paint();nvnDraw();};
 const offers=renderOffers;renderOffers=function(){offers();nvnApplyCopy();};nvnInitCatalog();nvnInitQA();
}

function nvnInitQA(){
 if(typeof location==='undefined'||location.hostname!=='terminal.local'||location.hash!=='#qa')return;
 const nav=document.createElement('nav');nav.style.cssText='position:fixed;bottom:8px;left:8px;z-index:100;display:flex;gap:6px';
 for(const [name,ratio,shield] of [['HUD healthy',1,0],['HUD low',.16,0],['HUD shield',.85,40]]){const b=document.createElement('button');b.textContent=name;b.onclick=()=>{start();drop=0;openingDraftPending=false;need=Infinity;p.inv=1e6;for(const k of RING_WEAPONS)acquireWeapon(k);p.hp=p.max*ratio;p.shellHP=shield;p.nvn=68;p.pathCd=0;p.nabCd=0;p.sliceCharges=0;p.sliceRecharge=2.4;p.dash=2.4;level=12;xp=40;need=100;cameraZoom=cameraTarget=1;nvnReady.fill(0);nvnUpdate(.001);draw();if(!developerPaused)toggleDeveloperPause();};nav.append(b);}document.body.append(nav);
}
