/* Revision 34: truthful card deltas, sustained-DPS Numerals. The Skills screen is design.js (designRenderSkills, T25). */
const ASTRAL_ELITES=GAME.elites;
let astralEliteHold=0,astralEliteUnlocked=false;
function astralEliteChance(){if(!astralEliteUnlocked)return 0;const sustained=p?.numeralDps||0;return Math.min(ASTRAL_ELITES.maxChance,ASTRAL_ELITES.chance+ASTRAL_ELITES.chancePerDoubling*Math.max(0,Math.log2(Math.max(ASTRAL_ELITES.threshold,sustained)/ASTRAL_ELITES.threshold)));}
function astralRollElite(){return Math.random()<astralEliteChance();}
function astralUpdateElite(dt){if(!p)return;p.numeralDps=(p.numeralDps||0)+(dps-(p.numeralDps||0))*(1-Math.exp(-dt/ASTRAL_ELITES.smoothing));if(!astralEliteUnlocked){astralEliteHold=dps>=ASTRAL_ELITES.threshold?astralEliteHold+dt:0;if(astralEliteHold>=ASTRAL_ELITES.hold)astralEliteUnlocked=true;}}
function astralNumber(v){if(!Number.isFinite(v))return '—';if(Math.abs(v)>=10000)return formatDps(v);return Number(v.toFixed(Math.abs(v)<10?2:1)).toLocaleString();}
function astralMetricRows(u,t=u.tier||RARITIES[0]){
 const rows=[],q={...p,familyRanks:{...p.familyRanks},pathRanks:Object.fromEntries(Object.entries(p.pathRanks).map(([k,v])=>[k,{...v}]))},add=(label,a,b,fmt=astralNumber)=>rows.push({label,before:fmt(a),after:fmt(b)}),pct=v=>Number((v*100).toFixed(2))+'%',seconds=v=>Number(v.toFixed(3))+'s',times=v=>astralNumber(v)+'×',rank=cardCopyRank(u),k=u.weapon,scale=combatScale()*(p.over>0?2:1);
 if(u.family){compoundTo(q,u,t);if(k){add('WEAPON UPGRADE',rank,rank+1,v=>v+' / 10');if(u.family==='force'){
 if(k==='BLK'){add('ROUND DAMAGE',p.damage*scale,q.damage*scale);add('TRAVEL RANGE',p.blkReach*468,q.blkReach*468);add('ROUND WIDTH',p.blkWidth,q.blkWidth);}
 if(k==='SLC'){add('ROUTE DAMAGE',p.slicePower*GAME.abilities.slice.damage*scale,q.slicePower*GAME.abilities.slice.damage*scale);add('BLAST DAMAGE',p.slicePower*GAME.abilities.slice.blastDamage*scale,q.slicePower*GAME.abilities.slice.blastDamage*scale);add('TRAVEL RANGE',p.dashRange,q.dashRange);add('ROUTE WIDTH',p.dashWidth,q.dashWidth);add('BLAST RADIUS',p.blastRadius,q.blastRadius);}
 if(k==='SWP'){const base=GAME.abilities.sweep.damage*scale*(1+.3*(p.sweepWidth/GAME.abilities.sweep.width-1));add('MISSILE DAMAGE',p.swpAutoPower*base,q.swpAutoPower*base);add('MAX RANGE',p.sweepRange,q.sweepRange);}
 if(k==='NAM'){add('BASE COLLAPSE',p.nabDamage*scale,q.nabDamage*scale);add('MASS DAMAGE / UNIT',p.nabPerUnit*8*scale,q.nabPerUnit*8*scale);add('CAPTURE RADIUS',p.nabRadius,q.nabRadius);add('THROW RANGE',p.nabRange,q.nabRange);}
 if(k==='DRN'){add('SNIPER DAMAGE',p.drnDamage*5*scale*p.designSniperPower,q.drnDamage*5*scale*p.designSniperPower);add('MANUAL LASER / S',p.drnDamage*5*scale*p.designOrbitPower,q.drnDamage*5*scale*p.designOrbitPower);add('SOURCE RANGE',p.drnRange,q.drnRange);add('LASER WIDTH',p.drnWidth,q.drnWidth);}
 if(k==='CLR'){add('FULL FAN DAMAGE',p.pathDamage*scale,q.pathDamage*scale);add('FAN REACH',p.pathRange,q.pathRange);const degrees=s=>Math.min(170,40*s.pathWidth/65);add('FAN ANGLE',degrees(p),degrees(q),v=>astralNumber(v)+'°');}
 }else{const fields={BLK:['count','PROJECTILES'],NAM:['namCasts','CORES'],DRN:['drnCount','DRONES'],CLR:['clrAftershocks','FOLLOW-UP RUPTURES']};if(fields[k]){const [key,label]=fields[k];add(label,p[key]||0,q[key]||0);}else{const key=ringPower[k],base=k==='SLC'?GAME.abilities.slice.damage*scale:GAME.abilities.sweep.damage*scale;add(k==='SLC'?'ROUTE DAMAGE':'MISSILE DAMAGE',p[key]*base,q[key]*base);if(k==='SLC')add('BLAST DAMAGE',p.slicePower*GAME.abilities.slice.blastDamage*scale,q.slicePower*GAME.abilities.slice.blastDamage*scale);}add(k==='SLC'?'CHARGE RECOVERY':'CYCLE',p[ringTempo[k]],q[ringTempo[k]],seconds);}
 const next=rank+1;if([3,6,9].includes(next)){const step=next/3,old=step-1;if(k==='BLK')add('MILESTONE / PIERCE',p.pierce,p.pierce+1);if(k==='SLC')add('REFUND / ENEMY',old*.01,step*.01,pct);if(k==='SWP')add('SAME-PATH RECASTS',old,step);if(k==='NAM')add('PULL DURATION',2+old*.33+(p.designNamDuration||0),2+step*.33+(p.designNamDuration||0),seconds);if(k==='DRN')add('MANUAL ORBITS',2+old,2+step);if(k==='CLR')add('FULL CHARGE',[1.5,1.17,.84,.5][old],[1.5,1.17,.84,.5][step],seconds);}return rows;}
 const fields={precision:[['sharedCrit','CRIT CHANCE',pct],['sharedCritDamage','CRIT DAMAGE',times]],vitality:[['max','MAX VITALITY'],['regen','REGEN / S'],['hp','CURRENT VITALITY']],plating:[['armor','FLAT GUARD'],['armorPercent','DAMAGE REDUCTION',pct]],mobility:[['baseMoveSpeed','MOVE SPEED']],assimilation:[['xpBonus','XP GAIN',times]],accumulation:[['magnet','COLLECTION RADIUS']],fortune:[['luck','RARITY WEIGHT BASE',times]]};if(u.family==='overflow'){for(const w of RING_WEAPONS)add(w+' DAMAGE',p[ringPower[w]],q[ringPower[w]],times);}else for(const [field,label,fmt] of fields[u.family]||[])add(label,p[field],q[field],fmt);return rows;}
 if(u.unlock){rows.push({label:'WEAPON',before:'LOCKED',after:'EQUIPPED'});return rows;}
 if(u.weaponLegend){add('LEGENDARY RANK',rank,rank+1,v=>v+' / '+u.maxRanks);switch(u.id){
 case 'shortDivision':add('CHILD PROJECTILES',GAME.legends.shortDivision.children[rank],GAME.legends.shortDivision.children[rank+1]);add('PARENT DAMAGE',GAME.legends.shortDivision.parentDamage[rank],GAME.legends.shortDivision.parentDamage[rank+1],pct);add('EXTRA GENERATIONS',[0,0,1,2][rank],[0,0,1,2][rank+1]);break;
 case 'refraction':add('TOTAL PATHS',[1,3,5,7][rank],[1,3,5,7][rank+1]);add('SECONDARY DAMAGE',[0,.333,.666,1][rank],[0,.333,.666,1][rank+1],pct);break;
 case 'eventHorizon':add('CAPTURE RADIUS',p.nabRadius,p.nabRadius*(rank?1.5:2));break;
 case 'diffraction':rows.push({label:'ORBIT INTERIOR',before:rank?'NULLIFY':'UNPROTECTED',after:rank?'REFLECT':'NULLIFY'});break;
 case 'longGoodbye':add('SLC RANGE',p.dashRange,p.dashRange*2);add('CHARGES',p.sliceMaxCharges,2);break;
 case 'terminalBloom':add('BLAST BONUS / ENEMY',0,.05,pct);break;
 case 'tidalLock':add('GROWTH / PROJECTILE',0,.01,pct);break;
 case 'deltaP':add('TRANSFER PRESSURE',0,.45,pct);add('TRANSFER RANGE',0,130);break;
 }return rows;}
 if(u.automation){rows.push({label:'AUTOMATION',before:'LOCKED',after:'ENABLED'});add('SOURCE DAMAGE',0,u.weapon==='DRN'?.5:.25,pct);return rows;}
 if(['dysonSwarm','dysonSphere'].includes(u.id))add('LEVEL-UP CHOICES',p.cardChoices,p.cardChoices+1);
 else if(u.id==='accumulationLegend')add('COLLECTION RADIUS',p.magnet,p.magnet*2);
 else if(u.id==='arenaCollection')rows.push({label:'COLLECTION',before:'FINITE RADIUS',after:'ENTIRE ARENA'});
 else if(u.mythic){switch(u.weapon){case 'BLK':add('RIFLES',1,2);add('DAMAGE / RIFLE',1,1.5,times);break;case 'SLC':add('SHADOWS / CAST',0,12);break;case 'SWP':add('PATHS',7,12);add('MAX RANGE',p.sweepRange,p.sweepRange*2);add('DAMAGE',1,2,times);break;case 'NAM':add('COLLAPSES / CORE',1,3);add('DAMAGE',1,2,times);break;case 'DRN':add('FORMATIONS',1,3);add('DRONES',p.drnCount,Math.min(24,p.drnCount*3));add('DAMAGE',1,2,times);break;case 'CLR':add('EXECUTIONS',1,3);break;}}
 return rows;
}
function installAstral(){
 GAME.design.elites=ASTRAL_ELITES;
 $('start').onclick=start;$('again').onclick=start;
 
 
 ringCardDescription=cardFaceText;compoundRows=compactCardRows;convergenceCardRows=compactCardRows;
 
}

function compactCardRows(u,t=u.tier||RARITIES[0]){if(u.family==='overflow')return[{label:'ALL WEAPON DAMAGE',before:'100%',after:Number((100*(1+.08*t.power)).toFixed(2))+'%'}];const all=astralMetricRows(u,t),rankLabels=new Set(['WEAPON UPGRADE','LEGENDARY RANK']),effects=all.filter(r=>!rankLabels.has(r.label)&&r.before!==r.after),milestoneNames=new Set(['MILESTONE / PIERCE','REFUND / ENEMY','SAME-PATH RECASTS','PULL DURATION','MANUAL ORBITS','FULL CHARGE']),milestone=effects.find(r=>milestoneNames.has(r.label));let result;if(u.weapon&&u.family==='force'){const priorities={BLK:['ROUND DAMAGE','ROUND WIDTH','TRAVEL RANGE'],SLC:['ROUTE DAMAGE','BLAST DAMAGE','TRAVEL RANGE'],SWP:['PATH DAMAGE','MAX RANGE'],NAM:['BASE COLLAPSE','MASS DAMAGE / UNIT','CAPTURE RADIUS'],DRN:['SNIPER DAMAGE','MANUAL LASER / S','SOURCE RANGE'],CLR:['FULL FAN DAMAGE','FAN ANGLE','FAN REACH']};result=priorities[u.weapon].map(label=>effects.find(r=>r.label===label)).filter(Boolean);}else result=effects.filter(r=>r!==milestone).slice(0,3);if(milestone)result.push(milestone);return result;}

/* start() steps from this module (formerly a wrapper layer); called in order by start(). */
function startBeforeAstral(){astralEliteHold=0;astralEliteUnlocked=false;}
function startAfterAstral(){if(p)p.numeralDps=0;}

/* initPressureUI() steps from this module (formerly a wrapper layer); called in order by initPressureUI(). */
function initPressureUIAfterAstral(){const intro=document.querySelector?.('#skills-screen .memory-intro p');if(intro)intro.textContent='SIX WEAPON PYRAMIDS AND A UTILITY TREE. EACH WEAPON: AN NVN ROOT, THREE BRANCHES OF FOUR NODES (PWR / GEN / AUX) AND A CAPSTONE THAT NEEDS ALL THREE MASTERIES. THE UTILITY ROOT, OVERDRIVE, MAKES THE OVR CARD ELIGIBLE IN DRAFTS.';}

/* updatePressure() steps from this module (formerly a wrapper layer); called in order by updatePressure(). */
function updatePressureBeforeAstral(dt){if(state==='play'&&drop<=0)astralUpdateElite(dt);}

/* makeEnemy() step from this module: decorate the enemy just created. Called by makeEnemy() in index.html. */
function makeEnemyAfterAstral(e,boss,source){if(boss||spawningEscort||astralEliteUnlocked)return;if(e.bossKind<0&&e.elite){const index=auraSources.indexOf(e);if(index>=0)auraSources.splice(index,1);e.auraMask=0;configureProbe(e,e.type,false,false);e.rankName='STANDARD';}}
