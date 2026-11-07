/* Design Integration v33. Selected 24 October design; independent, bounded effects. */
let designFinalBoss=null,designFinalDefeated=false,designSpawningFinal=false,designWorldClock=0,designNodeSelection='',designReturn=null;
const designFragments=[],designTraces=[],designDeaths=[],designSnipers=[],designReflections=[];
function designNode(id){return rank(id)||0;}
function designSum(ids){return ids.reduce((n,id)=>n+designNode(id),0);}




function designInsideHex(dx,dy,r){dx=Math.abs(dx);dy=Math.abs(dy);return dx<=r&&dy<=Math.sqrt(3)*r/2&&Math.sqrt(3)*dx+dy<=Math.sqrt(3)*r;}
function designShieldRank(){return legendRank('diffraction');}








function designRoster(r){
 if(r.mega)return [0,1,2,4,5,6,7];if(r.designRosterEpoch===p.rosterEpoch&&r.roster)return r.roster;
 const counters={1:'DRN',2:'CLR',4:'SWP',5:'DRN',6:'NAM',7:'SWP'},types=[1,2,4,5,6,7];
 types.sort((a,b)=>{const score=k=>(hasWeapon(counters[k])?0:15)+10-weaponRank(counters[k])+hash(k,r.seed||0);return score(b)-score(a);});
 r.designRosterEpoch=p.rosterEpoch;r.roster=[0,types[0],types[1]];return r.roster;
}
function designSource(){let source=null,d=Infinity;for(const h of hives.values()){if(h.r.finalSpire||h.r.spawnRole==='boss')continue;const x=(h.r.x-p.x)**2+(h.r.y-p.y)**2;if(h.broken&&x<d){source=h.r;d=x;}}if(!source){let r=rocks.find(r=>r.opening)||rocks.find(r=>!r.ringRidge);if(!r){r={x:700,y:0,r:35,h:220,seed:.4,opening:true};rocks.push(r);}if(r){awakenSpire(r);source=r;}}return source;}
function designSpawnFinal(){
 const r={x:0,y:0,r:150,h:560,seed:.999,finalSpire:true,mega:true,designBorn:time};rocks.push(r);awakenSpire(r);designSpawningFinal=true;
 const e=spawnSiegeBoss(1,r);designSpawningFinal=false;if(!e)return false;
 designFinalBoss=e;sfx('indivisibleEmerge');Object.assign(e,{indivisible:true,rankName:'INDIVISIBLE',r:80,bodyScale:2.3,x:0,y:0,emerge:1,crawlDuration:3,speed:34,baseSpeed:34,designBorn:time});
 responseFreezeBoss(e);const expected=expectedDps()*(1+RESPONSE.average*GAME.response.boss.healthIntelligence);e.hp=e.maxHp=Math.max(100000,expected*35);e.shieldHP=e.shieldMax=e.maxHp*.55;e.shieldBrokenUntil=-1;e.auraRadius=240;
 const extra=[AURA.ANCHOR,AURA.FRENZY,AURA.SANCTUM,AURA.NULL];for(let i=extra.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[extra[i],extra[j]]=[extra[j],extra[i]];}let mask=AURA.INTERDICT;for(let i=0,n=Math.floor(Math.random()*4);i<n;i++)mask|=extra[i];e.auraMask=mask;e.auraKey=RING_WEAPONS[Math.floor(Math.random()*6)];rebuildAuras();floorDirty=true;pickupNotice='INDIVISIBLE / BREAK THE SHIELD';pickupNoticeUntil=elapsed+4;return true;
}



// ---- T25 permanent tree (design.md §9 "T24 tree overhaul"): six weapon pyramids + a utility tree ----
// Node positions are in a 600 x 520 board; the screen scales the board to its column.
function designCamel(name){return name.replace(/[^A-Za-z0-9 ]/g,'').split(' ').map(w=>w[0].toUpperCase()+w.slice(1)).join('');}
function designPyramidNodes(){
 const D=PYRAMID_DATA,C=D.cost,out=[],dx=[236,186,138,92],ys=[398,318,238,158],tierName=['FOUNDATION','SPECIALIZATION','SPECIALIZATION','MASTERY'];
 for(const w of D.weapons){
  const rootId=w.key+'Activation';out.push({id:rootId,name:'NVN '+w.root[0],description:w.root[1],live:!!w.root[2],group:w.group,code:'ROOT',kind:'root',branch:'offense',ring:0,max:1,cost:C.root,from:'',status:'NEW',requiresAll:[],requiresAny:[],px:300,py:478});
  ['PWR','GEN','AUX'].forEach((b,bi)=>w[b].forEach((q,i)=>out.push({id:w.key+designCamel(q[0]),name:q[0],description:q[1],from:q[2],status:q[3],live:!!q[4],group:w.group,code:b+(i+1),route:b,kind:i===3?'mastery':'node',tierName:tierName[i],branch:'offense',ring:Math.min(2,i),max:1,cost:C.tiers[i],requiresAll:[i?w.key+designCamel(w[b][i-1][0]):rootId],requiresAny:[],px:300+(bi-1)*dx[i],py:ys[i]})));
  out.push({id:w.key+designCamel(w.cap[0]),name:w.cap[0],description:w.cap[1],live:!!w.cap[2],group:w.group,code:'CAP',kind:'cap',branch:'offense',ring:3,max:1,cost:C.cap,from:'',status:'NEW',requiresAll:['PWR','GEN','AUX'].map(b=>w.key+designCamel(w[b][3][0])),requiresAny:[],px:300,py:66});
 }
 const U=D.utility,uid=name=>'utility'+designCamel(name),root=uid(U.root[0]);
 out.push({id:root,name:U.root[0],description:U.root[2],live:true,group:'UTILITY',code:'ROOT',kind:'ovr',branch:'utility',ring:0,max:1,cost:U.root[1],from:'',status:'NEW',requiresAll:[],requiresAny:[],px:300,py:478});
 const X={D:80,S:222,C:364};
 for(const [a,label,nodes] of U.branches){const ids=Object.fromEntries(nodes.map(q=>[q[0],uid(q[1])]));for(const q of nodes){const i=+q[0].slice(1),pre=i===4?[a+'1',a+'2']:i===5?[a+'2',a+'3']:i===6?[a+'4',a+'5']:[];
  out.push({id:ids[q[0]],name:q[1],description:q[2],live:true,group:'UTILITY',code:q[0],route:label.toUpperCase(),kind:i===6?'mastery':'node',tierName:i<=3?'FOUNDATION':i<=5?'SPECIALIZATION':'CAP',branch:'utility',ring:i<=3?0:i<=5?1:2,max:q[4],cost:q[3],from:q[0],status:'KEPT',requiresAll:pre.length?pre.map(c=>ids[c]):[root],requiresAny:[],px:i<=3?X[a]+(i-2)*44:i<=5?X[a]+(i-4.5)*44:X[a],py:i<=3?398:i<=5?318:238});}}
 const [n1,n2,n3]=U.reserve.map(q=>uid(q[1]));
 U.reserve.forEach((q,i)=>out.push({id:uid(q[1]),name:q[1],description:q[2],live:true,group:'UTILITY',code:q[0],route:'RESERVE',kind:'nvn',tierName:i<2?'FOUNDATION':'SPECIALIZATION',branch:'utility',ring:i<2?0:1,max:q[4],cost:q[3],from:'',status:'NEW',requiresAll:i<2?[root]:[],requiresAny:i<2?[]:[n1,n2],px:i<2?488+i*56:516,py:i<2?398:318}));
 out.push({id:uid(U.cap[0]),name:U.cap[0],description:U.cap[1],live:true,group:'UTILITY',code:'CAP',kind:'cap',branch:'utility',ring:3,max:1,cost:U.cap[2],from:'',status:'NEW',requiresAll:['D6','S6','C6'].map(c=>out.find(n=>n.group==='UTILITY'&&n.code===c).id),requiresAny:[],px:222,py:96});
 return out;
}
let designTreeTab='BLK';
// Built nodes whose effect has nothing to act on yet in this build (T25b). Shown in the inspector instead of PERMANENT.
const DESIGN_NODE_WAITS={swpSupportYield:'BUILT / ACTS ONCE SWP COSTS NVN (NVN ROOT, O-41)',utilityStartingReserve:'BUILT / ACTS ONCE RUNS START BELOW FULL NVN (ZERO START, O-42)'};
function designGain(id){return (GAME.permanentNodes.gains[id]||0)*designNode(id);}
function designNodeState(n){if(rank(n.id)>=n.max)return 'owned';if(rank(n.id))return 'ranked';const open=n.requiresAll.every(id=>rank(id))&&(!n.requiresAny.length||n.requiresAny.some(id=>rank(id)));return open?(meta.echoes>=skillCost(n)?'ready':'poor'):'locked';}
function designRenderSkills(selected){
 const pick=memoryNode(selected||designNodeSelection);if(pick){designTreeTab=pick.group;designNodeSelection=pick.id;}
 const root=$('skill-wheel');root.replaceChildren();root.className='tree-board';root.setAttribute('aria-label','Permanent node trees. Choose a tree, then a node.');
 const tabs=document.createElement('nav');tabs.className='tree-tabs';tabs.setAttribute('aria-label','Trees');
 for(const g of [...RING_WEAPONS,'UTILITY']){const b=document.createElement('button');b.type='button';b.className='tree-tab'+(g==='UTILITY'?' utility':'');b.textContent=(GAME.weaponLabels[g]||g);const owned=SKILLS.filter(n=>n.group===g&&rank(n.id)).length,total=SKILLS.filter(n=>n.group===g).length;b.setAttribute('data-tab',g);b.setAttribute('aria-pressed',String(g===designTreeTab));b.title=owned+' / '+total;b.onclick=()=>{designTreeTab=g;designRenderSkills(SKILLS.find(n=>n.group===g&&n.code==='ROOT').id);};tabs.append(b);}
 root.append(tabs);
 const nodes=SKILLS.filter(n=>n.group===designTreeTab),util=designTreeTab==='UTILITY',sel=memoryNode(designNodeSelection),pathIds=new Set(sel?memoryPath(sel).map(n=>n.id):[]);
 const board=document.createElement('div');board.className='tree-stage'+(util?' utility':'');
 let svg='<svg viewBox="0 0 600 520" aria-hidden="true"><text class="tree-watermark" x="300" y="330" text-anchor="middle">'+(util?'UTILITY':(GAME.weaponLabels[designTreeTab]||designTreeTab))+'</text>';
 if(!util)svg+='<polygon class="tree-frame" points="300,40 40,430 560,430"/>';
 for(const n of nodes)for(const id of [...n.requiresAll,...n.requiresAny]){const a=memoryNode(id);if(!a)continue;const cls=rank(id)&&rank(n.id)?'owned':pathIds.has(n.id)&&(pathIds.has(id)||rank(id))?'planned':rank(id)?'open':'';svg+='<line class="tree-link '+cls+'"'+(n.requiresAny.length?' stroke-dasharray="5 5"':'')+' x1="'+a.px+'" y1="'+a.py+'" x2="'+n.px+'" y2="'+n.py+'"/>';}
 for(const [label,x,y] of util?[['DRAFTING',80,446],['SURVIVAL',222,446],['COLLECTION',364,446],['RESERVE',516,446]]:[['PWR',48,452],['GEN',300,452],['AUX',552,452]])svg+='<text class="tree-branch" x="'+x+'" y="'+y+'" text-anchor="middle">'+label+'</text>';
 svg+='</svg>';board.innerHTML=svg;
 for(const n of nodes){const s=designNodeState(n),b=document.createElement('button');b.type='button';b.className='tree-node '+n.kind+' '+s+(n.id===designNodeSelection?' selected':'')+(pathIds.has(n.id)&&n.id!==designNodeSelection?' on-path':'')+(n.live?'':' pending');b.style.left=(n.px/6)+'%';b.style.top=(n.py/5.2)+'%';b.setAttribute('data-node',n.id);b.setAttribute('aria-pressed',String(n.id===designNodeSelection));b.setAttribute('aria-label',n.name+'. '+rank(n.id)+' of '+n.max+'. '+s+'. '+n.description);
  const label=util&&n.kind!=='cap'&&n.kind!=='ovr'?n.code:n.name;/* utility shows codes, as in the approved preview */b.innerHTML='<i></i><b>'+(n.max>1?rank(n.id)+'/'+n.max:n.cost)+'</b><span class="tree-label'+(n.route==='PWR'&&n.code>'PWR2'?' left':n.route==='AUX'&&n.code>'AUX2'?' right':'')+'">'+label.toUpperCase()+'</span>';
  b.onclick=()=>designRenderSkills(n.id);board.append(b);}
 root.append(board);
 const help=document.createElement('p');help.className='tree-help';help.textContent=util?'OVERDRIVE ROOT · DRAFTING, SURVIVAL, COLLECTION, RESERVE · SECOND WIND NEEDS D6, S6, C6':'NVN ROOT · PWR / GEN / AUX · 4 NODES EACH · CAPSTONE NEEDS ALL THREE MASTERIES';root.append(help);
 designShowSkill(pick?pick.id:nodes[0].id);memoryStatus();updateMetaStatus();
}
function designShowSkill(id){
 const n=SKILLS.find(n=>n.id===id)||SKILLS[0];designNodeSelection=n.id;const path=memoryPath(n),cost=path.reduce((s,n)=>s+skillCost(n),0),maxed=rank(n.id)>=n.max,label=GAME.weaponLabels[n.group]||n.group;
 for(const b of $('skill-wheel').querySelectorAll?.('[data-node]')||[]){const on=b.getAttribute('data-node')===n.id;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on));}
 const slot=n.kind==='root'?'ROOT / NVN ACTIVATION':n.kind==='ovr'?'ROOT / OVERDRIVE':n.kind==='cap'?'CAPSTONE':(n.route||'')+' '+(n.code.match(/\d/)?.[0]||'')+' / '+(n.tierName||'');
 $('skill-branch').textContent=label+' / '+slot.replace(/\s+/g,' ').trim();$('skill-name').textContent=n.name.toUpperCase();$('skill-desc').textContent=n.description.toUpperCase();
 $('skill-condition').textContent=!n.live?'EFFECT PENDING / NOT ACTIVE IN THIS BUILD':DESIGN_NODE_WAITS[n.id]?DESIGN_NODE_WAITS[n.id]:n.kind==='ovr'?'UNLOCKS THE OVR CARD IN DRAFTS / DOES NOT GRANT OVR':n.group==='UTILITY'?'PLAYER SYSTEM / NEEDS OVERDRIVE':'ONLY '+label+' / PERMANENT';$('skill-condition').setAttribute('data-conditional',String(!n.live||!!DESIGN_NODE_WAITS[n.id]));
 $('skill-rank').textContent='RANK '+rank(n.id)+' / '+n.max;$('skill-cost').textContent=maxed?'FULLY INTEGRATED':cost+' ECHOES';
 $('skill-prereq').textContent=n.requiresAll.length||n.requiresAny.length?'NEEDS '+[n.requiresAll.map(id=>memoryNode(id).name).join(' + '),n.requiresAny.length?'ANY OF '+n.requiresAny.map(id=>memoryNode(id).name).join(' OR '):''].filter(Boolean).join(' + ').toUpperCase():'TREE ROOT / NO PREREQUISITE';
 $('skill-path').textContent=path.length>5?'PATH: '+path.length+' NODES / '+cost+' ECHOES':path.length>1?'PATH: '+path.map(q=>q.name.toUpperCase()+' ('+skillCost(q)+')').join(' → '):'';
 const b=$('buy-skill');b.textContent=maxed?'INTEGRATED':meta.echoes<cost?'NEED '+(cost-meta.echoes)+' MORE ECHOES':'INTEGRATE '+(path.length>1?'PATH':'NODE')+' / '+cost;b.disabled=state!=='menu'||maxed||!path.length||meta.echoes<cost;b.onclick=()=>buyMemorySkill(n.id);
 const group=SKILLS.filter(q=>q.group===n.group);$('skill-cluster-title').textContent=label+' / '+group.filter(q=>rank(q.id)).length+' OF '+group.length+' INTEGRATED';$('skill-cluster-list').replaceChildren();
}
function designApplyNodes(){
 const G=GAME.permanentNodes.gains,n=designNode,g=id=>(G[id]||0)*n(id),s=(...ids)=>ids.reduce((a,id)=>a+g(id),0);
 p.damage*=1+s('blkDenseRounds','blkImpactMass');p.designSlugSpeed=1+s('blkMuzzleEnergy','blkThroughput');p.pierce+=g('blkPiercingThought');p.blkReach*=1+s('blkLongBarrel','blkExtendedBallistics');p.blkWidth*=1+g('blkBroadRounds');p.rate*=1-s('blkCycleRate','blkRapidCycling');
 p.designSliceRoute=1+g('slcCuttingEdge');p.designSliceBlast=1+s('slcArrivalForce','slcTerminalForce');p.dashRange*=1+s('slcLongVector','slcFarReach');p.dashWidth*=1+g('slcWiderCut');p.blastRadius*=1+g('slcBlastEnvelope');p.dashCooldown*=1-s('slcQuickRecovery','slcRecoveryRate');
 p.swpAutoPower*=1+s('swpWarhead','swpFocusedWarhead');p.sweepCooldown*=1-s('swpFastAlignment','swpRapidRetargeting');
 const power=1+s('namCollapseForce','namCorePressure');p.nabDamage*=power;p.nabPerUnit*=power;p.nabRadius*=1+s('namPullField','namExpandedHorizon');p.nabRange*=1+g('namLongThrow');p.nabCooldown*=1-s('namQuickDeployment','namSupportRecovery');p.designNamDuration=g('namPersistentPull');
 const both=s('drnHeavyPayload','drnLongshotArray');p.designSniperPower=1+g('drnSniperEnergy')+both;p.designSniperCycle=1-s('drnQuickShot','drnRapidAcquisition');p.drnRange*=1+g('drnLongSight');p.designOrbitPower=1+g('drnWallEnergy')+both;p.designMicroPower=1;p.designOrbitRadius=1+g('drnOrbitRadius');p.drnCooldown*=1-g('drnDeployAgain');
 p.pathDamage*=1+s('clrRuptureEnergy','clrReleaseEnergy','clrPressureGain');p.designShieldPressure=1+s('clrShieldPressure','clrFractureGain');p.pathRange*=1+s('clrLongRupture','clrFarRupture','clrBroadFront');p.pathWidth*=1+s('clrWideRupture','clrBroadFront');p.pathCooldown*=1-g('clrReadyRupture');
 p.cardChoices=3+g('utilityPossibility');p.rerolls=g('utilityRevision');p.banishes=g('utilityErasure');p.max*=1+s('utilityVitalFrame','utilityReinforcedFrame');p.regen+=g('utilityRecoveryCycle');p.armor+=g('utilityPlatedFrame');p.xpBonus*=1+s('utilityAssimilationReserve','utilityExperienceReserve');p.magnet*=1+g('utilityCollectionReach');p.collectionBase=p.magnet;p.baseMoveSpeed*=1+g('utilityLightFrame');p.luck*=1+g('utilityForesight');p.hp=p.max;
 p.secondWindUsed=false;slcSeams.length=0;swpScorch.length=0; // T25b once-per-run and per-run effect state
}





function installDesignV33(){
 hudText('dps-tier','BASE');
 design_originalNodes=SKILLS.map(n=>({...n}));SKILLS.splice(0,SKILLS.length,...designPyramidNodes());MEMORY.schema=34;
 
 
 renderSkills=renderMemorySkills=designRenderSkills;showSkill=showMemorySkill=designShowSkill;memorySelected=SKILLS[0].id;
 
 installDrafting();GAME.design={version:34,pyramids:6,weaponNodes:84,utilityNodes:23,shortDivision:{children:[2,3,5],parentDamage:[.25,.5,.75],extraGenerations:[0,1,2]},sunshard:{paths:12,range:2,damage:2},diffraction:{area:'inside orbit',modes:['manual','micro']}};

 
 $('start').onclick=start;$('again').onclick=start;
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
}

/* start() steps from this module (formerly a wrapper layer); called in order by start(). */
function startAfterDesign(){if(state!=='play')return;Object.assign(p,{pathRanks:newPathRanks(),blkShots:0,sharedCrit:.05,sharedCritDamage:2,baseMoveSpeed:245,collectionBase:120,magnet:120,sliceCharges:1,sliceMaxCharges:1,sliceRecharge:0,designSliceRoute:1,designSliceBlast:1,designOrbitPower:1,designMicroPower:1,designSniperPower:1,designSniperCycle:1,designOrbitRadius:1,rosterEpoch:0,hunterTimer:.15,collectionTimer:0});designApplyNodes();designFinalBoss=null;designFinalDefeated=false;designReturn=null;designWorldClock=0;resetDroneProjectiles();designFragments.length=designTraces.length=designDeaths.length=0;need=levelCost(1);for(const k of RING_WEAPONS){p[k+'Crit']=p.sharedCrit;p[k+'CritDamage']=p.sharedCritDamage;}}

/* initPressureUI() steps from this module (formerly a wrapper layer); called in order by initPressureUI(). */
function initPressureUIAfterDesign(){const legend=document.querySelector?.('.memory-legend');if(legend)legend.textContent='NVN ROOT → PWR / GEN / AUX → CAPSTONE';$('reset-skills').onclick=resetMemorySkills;$('upgrade-bank').disabled=false;}

/* updatePressure() steps from this module (formerly a wrapper layer); called in order by updatePressure(). */
function updatePressureBeforeDesign(dt){if(state==='play'&&drop<=0){p.designClosingLife=Math.max(0,(p.designClosingLife||0)-dt);designIntercept();if(p.sliceCharges<p.sliceMaxCharges){p.sliceRecharge=Math.max(0,(p.sliceRecharge||p.dashCooldown)-liveCooldownDt(dt));if(!p.sliceRecharge){p.sliceCharges++;p.sliceRecharge=p.sliceCharges<p.sliceMaxCharges?p.dashCooldown:0;}}p.dash=p.sliceCharges>0?0:p.sliceRecharge;p.hunterTimer-=dt;if(hasWeapon('DRN')&&p.hunterTimer<=0&&!liveOVR.active){convergenceHunter();p.hunterTimer=Math.max(.35,GAME.abilities.drone.sniper.interval*(p.drnCooldown/GAME.abilities.drone.cooldown)*.18*p.designSniperCycle);}designFlushFragments();designProjectileStep(designSnipers,dt);designProjectileStep(designReflections,dt);
  for(let i=designDeaths.length-1;i>=0;i--)if((designDeaths[i].life-=dt)<=0)designDeaths.splice(i,1);

  const C=GAME.permanentNodes.utility.collection;
  if(designNode('utilityCollectionPulse')&&(p.collectionTimer+=dt)>=C.pulsePeriod){p.collectionTimer%=C.pulsePeriod;collectConvergencePowerup(2);if(p.arenaCollection)for(const g of gems)g.flySpeed=Math.max(g.flySpeed||0,C.xpPulseSpeed);}if(p.arenaCollection){const speed=C.xpArenaSpeed*(designNode('utilityCrystalTransit')?C.transitMultiplier:1)*(designNode('utilityCollectionReach')?C.xpArenaReach:1);for(const g of gems){g.attract=true;g.flySpeed=Math.max(g.flySpeed||0,speed);}}
 }}

/* resolveRocks() steps from this module (formerly a wrapper layer); called in order by resolveRocks(). */
function resolveRocksBeforeDesign(o,r){if(o!==p&&o.breach&&o.x*o.x+o.y*o.y>RING.radius**2)return false;return true;}

/* makeEnemy() step from this module: decorate the enemy just created. Called by makeEnemy() in index.html. */
function makeEnemyAfterDesign(e,boss,source,spawnType=null){
 if(boss||e.bossKind>=0){e.rankName='PRIME';return;}
 const roster=designRoster(source),scheduled=spawnScheduleClock();
 let type=spawnType??(scheduled<60&&Math.random()<.75?0:roster[Math.floor(Math.random()*roster.length)]);
 if(scheduled<GAME.probes[type].unlock||type===7&&roundElapsed()<GAME.spires.earlyTorrents.until&&spawnType!==7)type=0;
 configureProbe(e,type,e.elite||source.mega&&Math.random()<.2,e.prime);if(type===6)e.fire=3.4-time%3.4;
 e.rankName=e.prime?'INNUMERAL':e.elite?'NUMERAL':'STANDARD';if(source.mega)e.breach=true;
}
let design_originalNodes=null; // captured by installDesignV33() for save migration
