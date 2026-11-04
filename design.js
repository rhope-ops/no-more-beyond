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



function designPyramidNodes(){
 const out=[];for(const w of PYRAMID_DATA.weapons){const ids=new Map(w.nodes.map(n=>[n[0],w.key+n[3][0].toUpperCase()+n[3].slice(1)]));for(const n of w.nodes){const code=n[0],i=+code.slice(1),pre=i===4?[code[0]+'1',code[0]+'2']:i===5?[code[0]+'2',code[0]+'3']:i===6?[code[0]+'4',code[0]+'5']:[];out.push({id:ids.get(code),name:n[2],description:n[4],group:w.name,code,branch:'offense',ring:code==='P'?3:i<=3?0:i<=5?1:2,max:1,cost:code==='P'?30:i<=3?3:i<=5?8:15,requiresAll:pre.map(c=>ids.get(c)),requiresAny:code==='P'?[ids.get('A6'),ids.get('B6')]:[]});}}
 const ids=new Map(PYRAMID_DATA.utility.map(n=>[n[0],'utility'+n[3][0].toUpperCase()+n[3].slice(1)]));for(const n of PYRAMID_DATA.utility){const i=+n[0].slice(1),a=n[0][0],pre=i===4?[a+'1',a+'2']:i===5?[a+'2',a+'3']:i===6?[a+'4',a+'5']:[];out.push({id:ids.get(n[0]),name:n[2],description:n[4],group:'UTILITY',code:n[0],branch:'utility',ring:i<=3?0:i<=5?1:2,max:n[3]==='revision'||n[3]==='erasure'?10:n[3]==='failsafeShell'?5:1,cost:n[3]==='possibility'?8:i<=3?3:i<=5?8:15,requiresAll:pre.map(c=>ids.get(c)),requiresAny:[]});}return out;
}
function designRenderSkills(selected){
 const root=$('skill-wheel');root.replaceChildren();root.className='pyramid-overview';
 for(const group of [...RING_WEAPONS,'UTILITY']){const section=document.createElement('section');section.className='pyramid-group';const h=document.createElement('h3');h.textContent=(GAME.weaponLabels[group]||group)+' / '+(group==='UTILITY'?'PLAYER SYSTEMS':'TWO ROUTES · ONE APEX');section.append(h);
 const routes=document.createElement('div');routes.className='pyramid-routes';for(const route of group==='UTILITY'?['D','S','C']:['A','B']){const column=document.createElement('div');column.className='pyramid-route';const label=document.createElement('h4');label.textContent=({D:'DRAFTING',S:'SURVIVAL',C:'COLLECTION'})[route]||'ROUTE '+route;column.append(label);for(const node of SKILLS.filter(n=>n.group===group&&n.code[0]===route)){const b=document.createElement('button');b.className='pyramid-node'+(rank(node.id)?' owned':'');b.setAttribute('data-node',node.id);b.setAttribute('aria-label',node.name+'. '+rank(node.id)+' of '+node.max+'. '+node.description);b.textContent=node.code+'  '+node.name+'  '+rank(node.id)+'/'+node.max;b.onclick=()=>designShowSkill(node.id);column.append(b);}routes.append(column);}section.append(routes);const apex=SKILLS.find(n=>n.group===group&&n.code==='P');if(apex){const b=document.createElement('button');b.className='pyramid-apex'+(rank(apex.id)?' owned':'');b.textContent='SHARED APEX / '+apex.name+' '+rank(apex.id)+'/1';b.onclick=()=>designShowSkill(apex.id);section.append(b);}root.append(section);}
 designShowSkill(selected||designNodeSelection||SKILLS[0].id);memoryStatus();updateMetaStatus();
}
function designShowSkill(id){
 const n=SKILLS.find(n=>n.id===id)||SKILLS[0];designNodeSelection=n.id;const path=memoryPath(n),cost=path.reduce((s,n)=>s+skillCost(n),0);
 $('skill-branch').textContent=(GAME.weaponLabels[n.group]||n.group)+' / '+(['FOUNDATION','SPECIALIZATION','MASTERY','SHARED APEX'][n.ring]);$('skill-name').textContent=n.name;$('skill-desc').textContent=n.description;$('skill-condition').textContent=n.group==='UTILITY'?'PLAYER SYSTEM / NO WEAPON PAIRING':'ONLY '+(GAME.weaponLabels[n.group]||n.group)+' / PERMANENT';$('skill-rank').textContent='RANK '+rank(n.id)+' / '+n.max;$('skill-cost').textContent=cost+' ECHOES';$('skill-prereq').textContent=n.requiresAny.length?'Complete route A OR route B. The apex is purchased once.':n.requiresAll.length?'Requires '+n.requiresAll.map(id=>memoryNode(id).name).join(' + '):'Independent foundation.';$('skill-path').textContent=path.map(q=>q.name+' ('+skillCost(q)+')').join(' → ');const b=$('buy-skill');b.textContent=rank(n.id)>=n.max?'INTEGRATED':'INTEGRATE '+(path.length>1?'PATH':'NODE')+' / '+cost;b.disabled=state!=='menu'||rank(n.id)>=n.max||meta.echoes<cost;b.onclick=()=>buyMemorySkill(n.id);$('skill-cluster-title').textContent=(GAME.weaponLabels[n.group]||n.group);$('skill-cluster-list').replaceChildren();
}
function designApplyNodes(){
 const G=GAME.permanentNodes.gains,n=designNode,sum=(...ids)=>designSum(ids);p.designSliceRoute=1+G.slcRouteDamage*n('slcRouteDamage')+G.slcTraversal*n('slcTraversal');p.designSliceBlast=1+G.slcBlastDamage*n('slcBlastDamage')+G.slcImpact*n('slcImpact')+G.slcTerminalForce*n('slcTerminalForce');
 p.damage*=1+G.blkDamage*n('blkDamage')+G.blkImpact*n('blkImpact');p.designSlugSpeed=1+G.blkSpeed*n('blkSpeed')+G.blkVelocity*n('blkVelocity');p.pierce+=G.blkPierce*n('blkPierce');p.blkReach*=1+G.blkRange*n('blkRange')+G.blkExtendedRange*n('blkExtendedRange');p.blkWidth*=1+G.blkWidth*n('blkWidth')+G.blkCoverage*n('blkCoverage');p.rate*=1-G.blkCycle*sum('blkCycle','blkRapidCycle');
 p.dashRange*=1+G.slcRange*n('slcRange')+G.slcReach*n('slcReach');p.dashWidth*=1+G.slcWidth*n('slcWidth');p.blastRadius*=1+G.slcBlastRadius*sum('slcBlastRadius','slcRadius');p.dashCooldown*=1-G.slcCooldown*sum('slcCooldown','slcRecovery');
 p.swpAutoPower*=1+G.swpDamage*n('swpDamage')+G.swpPower*n('swpPower')+G.swpIntensity*n('swpIntensity')+G.swpYield*sum('swpYield','swpAutoCooldown')+G.swpOutput*n('swpOutput');p.sweepRange*=1+G.swpRange*n('swpRange')+G.swpReach*sum('swpReach','swpExtendedRange');p.sweepCooldown*=1-G.swpCooldown*sum('swpCooldown','swpRecovery','swpAutoDamage');
 const mass=1+G.namMassDamage*sum('namMassDamage','namMassEfficiency')+G.namCaptureMastery*n('namCaptureMastery'),power=1+G.namDamage*sum('namDamage','namPressure')+G.namTerminalCollapse*n('namTerminalCollapse');p.nabDamage*=power;p.nabPerUnit*=power*mass;p.nabRadius*=1+G.namRadius*sum('namRadius','namCaptureRadius');p.nabRange*=1+G.namRange*n('namRange');p.nabCooldown*=1-G.namCooldown*sum('namCooldown','namAutoCooldown');p.designNamDuration=G.namDuration*n('namDuration');
 p.designSniperPower=1+G.drnSniperDamage*sum('drnSniperDamage','drnSniperPower')+G.drnSniperMastery*n('drnSniperMastery');p.designSniperCycle=1-G.drnSniperCycle*sum('drnSniperCycle','drnSniperRecovery');p.drnRange*=1+G.drnSniperRange*n('drnSniperRange');p.designOrbitPower=1+G.drnOrbitDamage*sum('drnOrbitDamage','drnWallDamage','drnMicroDamage')+G.drnOrbitMastery*n('drnOrbitMastery');p.designMicroPower=1+G.drnMicroDamage*n('drnMicroDamage');p.designOrbitRadius=1+G.drnOrbitRadius*n('drnOrbitRadius');p.drnCooldown*=1-G.drnCooldown*n('drnCooldown');
 p.pathDamage*=1+G.clrDamage*sum('clrDamage','clrPressureGain')+G.clrPeakPressure*sum('clrPeakPressure','clrProjection')+G.clrReleaseDamage*n('clrReleaseDamage');p.designShieldPressure=1+G.clrShieldPressure*sum('clrShieldPressure','clrFractureGain');p.pathRange*=1+G.clrRange*sum('clrRange','clrReach');p.pathWidth*=1+G.clrArc*sum('clrArc','clrFront');p.pathCooldown*=1-G.clrCooldown*n('clrCooldown');
 p.cardChoices=3+G.utilityPossibility*n('utilityPossibility');p.rerolls=G.utilityRevision*n('utilityRevision');p.banishes=G.utilityErasure*n('utilityErasure');p.max*=1+G.utilityVitalFrame*sum('utilityVitalFrame','utilityReinforcedFrame');p.regen+=G.utilityRecoveryCycle*n('utilityRecoveryCycle');p.armor+=G.utilityPlatedFrame*n('utilityPlatedFrame');p.xpBonus*=1+G.utilityAssimilationReserve*sum('utilityAssimilationReserve','utilityExperienceReserve');p.magnet*=1+G.utilityCollectionReach*n('utilityCollectionReach');p.collectionBase=p.magnet;p.baseMoveSpeed*=1+G.utilityLightFrame*n('utilityLightFrame');p.luck*=1+G.utilityForesight*n('utilityForesight');p.hp=p.max;

}




function installDesignV33(){
 hudText('dps-tier','BASE');
 design_originalNodes=SKILLS.map(n=>({...n}));SKILLS.splice(0,SKILLS.length,...designPyramidNodes());MEMORY.schema=33;
 
 
 renderMemorySkills=designRenderSkills;showSkill=showMemorySkill=designShowSkill;memorySelected=SKILLS[0].id;
 
 installDrafting();GAME.design={version:33,pyramids:6,weaponNodes:78,utilityNodes:18,shortDivision:{children:[2,3,5],parentDamage:[.25,.5,.75],extraGenerations:[0,1,2]},sunshard:{paths:12,range:2,damage:2},diffraction:{area:'inside orbit',modes:['manual','micro']}};

 
 $('start').onclick=start;$('again').onclick=start;
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
}

/* start() steps from this module (formerly a wrapper layer); called in order by start(). */
function startAfterDesign(){if(state!=='play')return;Object.assign(p,{pathRanks:newPathRanks(),blkShots:0,sharedCrit:.05,sharedCritDamage:2,baseMoveSpeed:245,collectionBase:120,magnet:120,sliceCharges:1,sliceMaxCharges:1,sliceRecharge:0,designSliceRoute:1,designSliceBlast:1,designOrbitPower:1,designMicroPower:1,designSniperPower:1,designSniperCycle:1,designOrbitRadius:1,rosterEpoch:0,hunterTimer:.15,collectionTimer:0});designApplyNodes();designFinalBoss=null;designFinalDefeated=false;designReturn=null;designWorldClock=0;resetDroneProjectiles();designFragments.length=designTraces.length=designDeaths.length=0;need=levelCost(1);for(const k of RING_WEAPONS){p[k+'Crit']=p.sharedCrit;p[k+'CritDamage']=p.sharedCritDamage;}}

/* initPressureUI() steps from this module (formerly a wrapper layer); called in order by initPressureUI(). */
function initPressureUIAfterDesign(){const legend=document.querySelector?.('.memory-legend');if(legend)legend.textContent='3 FOUNDATIONS → 2 SPECIALIZATIONS → 1 MASTERY → SHARED APEX';$('reset-skills').onclick=resetMemorySkills;$('upgrade-bank').disabled=false;}

/* updatePressure() steps from this module (formerly a wrapper layer); called in order by updatePressure(). */
function updatePressureBeforeDesign(dt){if(state==='play'&&drop<=0){p.designClosingLife=Math.max(0,(p.designClosingLife||0)-dt);designIntercept();if(p.sliceCharges<p.sliceMaxCharges){p.sliceRecharge=Math.max(0,(p.sliceRecharge||p.dashCooldown)-liveCooldownDt(dt));if(!p.sliceRecharge){p.sliceCharges++;p.sliceRecharge=p.sliceCharges<p.sliceMaxCharges?p.dashCooldown:0;}}p.dash=p.sliceCharges>0?0:p.sliceRecharge;p.hunterTimer-=dt;if(hasWeapon('DRN')&&p.hunterTimer<=0){convergenceHunter();p.hunterTimer=Math.max(.35,p.drnCooldown*.18*p.designSniperCycle);}designFlushFragments();designProjectileStep(designSnipers,dt);designProjectileStep(designReflections,dt);
  for(let i=designDeaths.length-1;i>=0;i--)if((designDeaths[i].life-=dt)<=0)designDeaths.splice(i,1);
  for(let i=designTraces.length-1;i>=0;i--){const z=designTraces[i];z.life-=dt;z.tick+=dt;if(z.tick>=.1){hitSegment(z.a.x,z.a.y,z.b.x,z.b.y,p.sweepWidth,sweepDamage()*castFactor(z.auto)*z.power*z.tick,'sweep');z.tick=0;}if(z.life<=0)designTraces.splice(i,1);}
  const C=GAME.permanentNodes.utility.collection;
  if(designNode('utilityCollectionPulse')&&(p.collectionTimer+=dt)>=C.pulsePeriod){p.collectionTimer%=C.pulsePeriod;collectConvergencePowerup(2);if(p.arenaCollection)for(const g of gems)g.flySpeed=Math.max(g.flySpeed||0,C.xpPulseSpeed);}if(p.arenaCollection){const speed=C.xpArenaSpeed*(designNode('utilityCrystalTransit')?C.transitMultiplier:1)*(designNode('utilityCollectionReach')?C.xpArenaReach:1);for(const g of gems){g.attract=true;g.flySpeed=Math.max(g.flySpeed||0,speed);}}
 }}

/* resolveRocks() steps from this module (formerly a wrapper layer); called in order by resolveRocks(). */
function resolveRocksBeforeDesign(o,r){if(o!==p&&o.breach&&o.x*o.x+o.y*o.y>RING.radius**2)return false;return true;}

/* updateCastJobs() steps from this module (formerly a wrapper layer); called in order by updateCastJobs(). */
function updateCastJobsBeforeDesign(dt){for(let i=castJobs.length-1;i>=0;i--){const j=castJobs[i];if(j.type!=='designSweep')continue;j.delay-=dt;if(j.delay<=0){castJobs.splice(i,1);designSWPPaths(j.a,j.b,j.auto,j.power,false);}else j.delay+=dt;}}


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
