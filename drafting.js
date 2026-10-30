/* Drafting and three-path weapon upgrades (design doc Section 8).
   Owns: the card list, eligibility, offers, taking a card, stat gains, path ranks and milestones.
   Numbers live in GAME.paths (catalog.js). Installed from installDesignV33 via installDrafting(). */

const PATH_NAMES={force:'Force',generation:'Generation',recurrence:'Recurrence'};

// ---- Path ranks and milestones ---------------------------------------------------------------
function newPathRanks(){return Object.fromEntries(RING_WEAPONS.map(k=>[k,{force:0,generation:0,recurrence:0}]));}
function pathRank(k,path,s=p){return s?.pathRanks?.[k]?.[path]||0;}
/** Total investment in a weapon across all three paths (0-30). Drives affinity and counters. */
function weaponRank(k,s=p){const r=s?.pathRanks?.[k];return r?r.force+r.generation+r.recurrence:0;}
function weaponInvestment(k){return weaponRank(k);}
function highestPathRank(k){const r=p?.pathRanks?.[k];return r?Math.max(r.force,r.generation,r.recurrence):0;}
function pathSteps(k,path){return Math.min(3,Math.floor(pathRank(k,path)/3));}
function pathOffered(k,path){return path!=='generation'||!!GAME.paths.generation[k];}
function milestoneTable(k,path,key){return GAME.paths.milestones[k]?.[path]?.[key];}
/** Value of a stepped milestone (e.g. 3 / 4 / 5 orbits), or the fallback before the first one. */
function milestoneValue(k,path,key,fallback){const m=milestoneTable(k,path,key),s=pathSteps(k,path);return m&&s?m[s-1]:fallback;}
/** Sum of an additive milestone (e.g. +0.33 s pull per milestone). */
function milestoneSum(k,path,key){const m=milestoneTable(k,path,key),s=pathSteps(k,path);let n=0;if(m)for(let i=0;i<s;i++)n+=m[i];return n;}
function hasMilestone(k,path){return !!GAME.paths.milestones[k]?.[path];}

// Weapon behaviors read these instead of rank arithmetic.
function clrChargeTime(){return milestoneValue('CLR','recurrence','chargeTime',GAME.paths.baseChargeTime);}
function namPullDuration(){return 2+milestoneSum('NAM','recurrence','pull')+(p?.designNamDuration||0);}
function drnOrbits(){return milestoneValue('DRN','recurrence','orbits',2);}
function swpRecasts(){return milestoneValue('SWP','generation','recasts',0);}
function swpCharges(){return milestoneValue('SWP','recurrence','charges',1);}
function swpCapacity(){return 100*swpCharges();}
function slcRefundPerEnemy(){return milestoneValue('SLC','recurrence','refundPerEnemy',0);}
function slcCostFactor(){return 1-milestoneSum('SLC','force','nvnCostCut');}
function blkExtraRoundEvery(){return milestoneValue('BLK','recurrence','extraRoundEvery',0);}

// ---- Stat gains ------------------------------------------------------------------------------
function draftCompound(s,u,t){
 const k=u.weapon,f=u.family,P=GAME.paths;
 const capstone=k&&pathRank(k,f,s)+1===P.ranks,m=t.power*(capstone?P.capstone:1),countGain=Math.round(t.power)*(capstone?P.capstone:1);
 if(k){
  if(f==='force'){const F=P.force;s[ringPower[k]]*=1+F.power*m;if(k==='NAM')s.nabPerUnit*=1+F.namPerUnit*m;s[ringReach[k]]*=1+F.reach*m;if(k!=='SWP')s[ringWidth[k]]*=1+F.width*m;if(k==='SLC')s.blastRadius*=1+F.slcBlast*m;}
  else if(f==='generation'){const g=P.generation[k];if(g)s[g.stat]=Math.min(g.max,(s[g.stat]||0)+countGain);}
  else if(f==='recurrence'){const key=ringTempo[k];s[key]=Math.max(ringMinimum[k],s[key]*Math.pow(P.recurrence.tempo,m));}
 }
 else if(f==='precision'){s.sharedCrit=Math.min(1,(s.sharedCrit||.05)+.02*m);s.sharedCritDamage=(s.sharedCritDamage||2)+.20*m;for(const w of RING_WEAPONS){s[w+'Crit']=s.sharedCrit;s[w+'CritDamage']=s.sharedCritDamage;}}
 else if(f==='assimilation')s.xpBonus+=.07*m;
 else if(f==='accumulation'){const before=s.familyRanks?.accumulation||0;s.magnet=(s.collectionBase||120)*(1+2.4*(1-Math.exp(-(before+1)*.32)));}
 else if(f==='fortune')s.luck+=.12*m;
 else if(f==='mobility')s.baseMoveSpeed*=1+.065*m;
 else if(f==='vitality'){s.max+=25*m;s.regen+=.45*m;s.hp=Math.min(s.max,s.hp+40*m);}
 else if(f==='plating'){s.armor+=.9*m;s.armorPercent=Math.min(.55,s.armorPercent+.035*m);}
 else if(f==='overflow')for(const w of RING_WEAPONS){s[ringPower[w]]*=1+.08*m;if(w==='NAM')s.nabPerUnit*=1+.08*m;}
}

// ---- Eligibility -------------------------------------------------------------------------------
function legendaryUnlocked(u){
 const gate=GAME.paths.legendaryUnlock[u.id];
 if(gate&&pathOffered(gate[0],gate[1]))return pathRank(gate[0],gate[1])>=GAME.paths.ranks;
 return roundElapsed()>=CONVERGENCE.legendAt; // no path names it, or its path is not offered yet
}
function draftAllowed(u){
 if(!p||!u||runBans.has(u.key)||u.once&&runTaken.has(u.key))return false;
 if(u.unlock)return !hasWeapon(u.weapon);
 if(u.weapon&&!hasWeapon(u.weapon))return false;
 if(u.automation)return highestPathRank(u.weapon)>=GAME.paths.ranks&&!autoEnabled(u.weapon);
 if(u.weaponLegend)return legendaryUnlocked(u)&&legendRank(u.id)<u.maxRanks;
 if(u.id==='dysonSphere')return runTaken.has('dysonSwarm')&&roundElapsed()>=CONVERGENCE.mythicAt;
 if(u.mythic){const defs=LEGEND_DEFS.filter(d=>d[0]===u.weapon);return roundElapsed()>=CONVERGENCE.mythicAt&&!p.mythics[u.weapon]&&defs.length>0&&defs.every(d=>legendRank(d[1])>=d[3]);}
 if(u.id==='accumulationLegend')return (p.familyRanks.accumulation||0)>=5&&!p.collectionDoubled;
 if(u.id==='arenaCollection')return p.collectionDoubled&&!p.arenaCollection;
 if(u.legendary)return !runTaken.has(u.key);
 if(u.weapon)return pathOffered(u.weapon,u.family)&&pathRank(u.weapon,u.family)<GAME.paths.ranks;
 if(u.family==='overflow')return !!p.masteredFamily;
 return (p.familyRanks[u.key]||0)<({precision:10,accumulation:5,fortune:10,vitality:6,plating:5,mobility:4,assimilation:10}[u.family]??Infinity);
}
function draftEligible(){return RING_CARDS.filter(draftAllowed);}
function draftWeight(u){return u.weapon?Math.min(3,1+weaponRank(u.weapon)*(designNode('utilityGuidedThought')?.35:.2)):1.15;}

// ---- Offers ------------------------------------------------------------------------------------
function draftOffers(){
 const available=draftEligible(),list=[],seen=new Set();const add=u=>{if(u&&!seen.has(u.key)){list.push(ringOffer(u));seen.add(u.key);}};
 if(!p.loadoutChosen){const pool=available.filter(u=>u.unlock);while(pool.length&&list.length<p.cardChoices)add(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);}
 else{const special=available.filter(u=>u.mythic||u.weaponLegend||u.automation||u.legendary);
  const prior=p.draftEligibleKeys,newlyUnlocked=prior?special.filter(u=>!prior.includes(u.key)):[];
  const draftIndex=level-pendingUpgrades; // banked levels are already counted in level; pace by selections consumed
  if(newlyUnlocked.length){add(weightedRingChoice(newlyUnlocked));p.lastSpecialDraft=draftIndex;}
  else if(special.length&&draftIndex-(p.lastSpecialDraft||0)>=3){add(weightedRingChoice(special));p.lastSpecialDraft=draftIndex;}
  while(list.length<p.cardChoices){const u=convergenceDraw(seen)||available.find(u=>!seen.has(u.key));if(!u)break;add(u);}}
 p.draftEligibleKeys=available.map(u=>u.key);
 for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
 currentOffers=list;if(p.draftLevel!==level){p.draftLevel=level;p.draftRedrawn=false;}renderOffers();
}

// ---- Taking a card -----------------------------------------------------------------------------
function draftTake(u){
 if(!draftAllowed(u))return false;
 if(u.weaponLegend){const old=legendRank(u.id);p.legendRanks[u.id]=old+1;if(u.id==='longGoodbye'&&!old){p.dashRange*=2;p.sliceCharges=2;p.sliceMaxCharges=2;}if(u.id==='eventHorizon')p.nabRadius*=old?1.5:2;}
 else if(u.id==='dysonSwarm'||u.id==='dysonSphere')p.cardChoices++;
 else if(u.id==='accumulationLegend'){p.collectionDoubled=true;p.magnet*=2;}
 else if(u.id==='arenaCollection'){p.arenaCollection=true;p.magnet=RING.radius*3;}
 else if(u.automation){p.automation[u.weapon]=true;p.autoTimers[u.weapon]=.1;}
 else if(u.mythic){p.mythics[u.weapon]=true;p.mythicCount++;if(u.weapon==='BLK'){p.blkMythic=true;p.damage*=1.5;}if(u.weapon==='SLC'){p.slcShadows=12;}if(u.weapon==='SWP'){p.swpMythic=true;p.swpAutoPower*=2;p.sweepRange*=2;}if(u.weapon==='NAM'){p.namMythic=true;p.nabDamage*=2;p.nabPerUnit*=2;}if(u.weapon==='DRN'){p.drnMythic=true;p.drnCount=Math.min(24,p.drnCount*3);p.drnDamage*=2;}if(u.weapon==='CLR')p.clrMythic=true;}
 else if(u.unlock){acquireWeapon(u.weapon);p.firstWeapon||=u.weapon;p.loadoutChosen=true;}
 else if(u.family){
  compoundTo(p,u,u.tier||RARITIES[0]);p.familyRanks[u.key]=(p.familyRanks[u.key]||0)+1;
  if(u.weapon){const r=pathRank(u.weapon,u.family)+1;p.pathRanks[u.weapon][u.family]=r;
   const pierce=milestoneTable(u.weapon,u.family,'pierce');if(pierce&&r%3===0&&r<10)p.pierce+=pierce[r/3-1];
   if(r>=GAME.paths.ranks)p.masteredFamily=true;}
  GAME.swarmTuning.clrCharge=clrChargeTime();
 }
 p.rosterEpoch=(p.rosterEpoch||0)+1;if(u.once)runTaken.add(u.key);runMutations.push({upgrade:u.name,rarity:(u.tier||RARITIES[0]).name});updateBank();return true;
}

// ---- Card rows and description -----------------------------------------------------------------
function draftRankRows(u,t){
 if(!u.family)return [];
 if(u.weapon){const r=pathRank(u.weapon,u.family),label=PATH_NAMES[u.family].toUpperCase()+' RANK',milestone=[2,5,8].includes(r)&&hasMilestone(u.weapon,u.family);
  return[{key:'rank',label,before:r+' / 10',after:(r+1)+' / 10'},{key:'potency',label:'UPGRADE POTENCY',before:'STANDARD',after:r===9?'CAPSTONE ×3':milestone?'STAT + MILESTONE':'STAT INCREASE'}];}
 return[{key:'shared',label:'SHARED RANK',before:String(p.familyRanks[u.key]||0),after:String((p.familyRanks[u.key]||0)+1)}];
}
function draftDescription(u){return u.description+(u.weaponLegend?' RANK '+legendRank(u.id)+' / '+u.maxRanks:u.weapon&&u.family?' '+pathRank(u.weapon,u.family)+' / 10':'');}

// ---- Card list -----------------------------------------------------------------------------------
function buildDraftCards(){
 LEGEND_DEFS.splice(0,LEGEND_DEFS.length,...[
 ['BLK','shortDivision','Short Division',3,'Split into 2 / 3 / 5 children at 25% / 50% / 75% of parent damage. Children split 0 / 1 / 2 additional generations.'],['SLC','longGoodbye','Long Goodbye',1,'Double SLC range and add a second charge.'],['SLC','terminalBloom','Terminal Bloom',1,'SLC destination damage +5% per enemy inside its explosion radius.'],['SWP','refraction','Refraction',3,'3 / 5 / 7 paths. Additional paths deal 33.3% / 66.6% / 100% damage. Preview all paths.'],['NAM','tidalLock','Tidal Lock',1,'Capture hostile projectiles. Each increases size and subsequent damage by 1%.'],['NAM','eventHorizon','Event Horizon',2,'Double radius at rank 1; triple base radius at rank 2.'],['DRN','diffraction','Diffraction',2,'Inside either active orbit or micro-drone orbit: nullify incoming projectiles at rank 1; reflect at rank 2.'],['CLR','deltaP','Delta P',1,'Shield fracture pressure spreads to nearby shields and exposed units.']]);
 for(const d of MYTHIC_DEFS){if(d[0]==='SWP')d[3]='12 total paths, double maximum range and double SWP damage.';if(d[0]==='CLR')d[3]='CLR executes two additional times.';}
 HYBRID_DEFS.length=0;convergenceAutos.splice(0,convergenceAutos.length,'SWP','DRN'); // NAM is never automated
 const acquireCards=RING_CARDS.filter(u=>u.unlock);RING_CARDS.length=0;RING_CARDS.push(...acquireCards);
 for(const k of RING_WEAPONS)for(const family of GAME.paths.order)RING_CARDS.push({id:k+'_'+family,key:k+'_'+family,weapon:k,family,name:k+' '+PATH_NAMES[family],description:'Improve '+k+' '+PATH_NAMES[family]+'. Ten ranks; milestones at 3/6/9 and ×3 capstone potency at 10.'});
 for(const [family,id,name] of [['precision','precision','Precision'],['vitality','vitality','Vitality'],['plating','plating','Plating'],['mobility','mobility','Mobility'],['assimilation','assimilation','Assimilation'],['accumulation','accumulation','Accumulation'],['fortune','precognition','Precognition'],['overflow','convergence','Convergence']])RING_CARDS.push({id,key:id,family,name,description:({precision:'Shared critical chance and damage for every weapon.',assimilation:'XP gain only.',accumulation:'Increase collection reach. Five upgrades unlock the range Legendary.',fortune:'Improve rarity weights. Ten ranks.',overflow:'Increase all weapon damage after mastering a weapon path.'})[family]||name+' compound adaptation.'});
 for(const [weapon,id,name,maxRanks,description] of LEGEND_DEFS)RING_CARDS.push({id,key:id,weapon,name,description,maxRanks,legendary:true,weaponLegend:true});
 for(const [weapon,id,name,description] of MYTHIC_DEFS)RING_CARDS.push({id,key:id,weapon,name,description,mythic:true,once:true});
 for(const k of convergenceAutos){const id=({SWP:'swpAutomation',DRN:'drnAutomation'})[k];RING_CARDS.push({id,key:id,weapon:k,name:k+' Automation',description:'One-rank Legendary after any '+k+' path reaches rank 10. '+(k==='DRN'?'Persistent micro-drone ring at 50% damage.':'Automatic enemy-position sweeps at 25% source damage.'),automation:true,legendary:true,once:true});}
 for(const [id,name,mythic,description] of [['dysonSwarm','Dyson Swarm',false,'Add one level-up choice.'],['dysonSphere','Dyson Sphere',true,'Requires Dyson Swarm. Add one further level-up choice.'],['accumulationLegend','Distant Accumulation',false,'Requires five Accumulation upgrades. Double pickup reach.'],['arenaCollection','Arena Accumulation',false,'Requires Distant Accumulation. Collect across the entire arena.']])RING_CARDS.push({id,key:id,name,mythic,legendary:!mythic,once:true,description});
 GAME.compoundDraft.families=['Force','Generation','Recurrence','Precision','Vitality','Plating','Mobility','Assimilation','Accumulation','Precognition','Convergence','Automation'];GAME.compoundDraft.weaponVariants=18;GAME.compoundDraft.sharedVariants=8;GAME.compoundDraft.hybrids=0;GAME.compoundDraft.mythics=7;GAME.compoundDraft.legendaries=RING_CARDS.filter(u=>u.legendary).length;
}

function installDrafting(){
 buildDraftCards();
 compoundTo=draftCompound;compoundRows=draftRankRows;
 convergenceEligible=ringEligible=eligibleUpgrades=draftEligible;
 buildOffers=buildConvergenceOffers=buildRingOffers=draftOffers;
 takeOffer=takeRingOffer=takeConvergenceOffer=draftTake;
 ringCardDescription=draftDescription;
 convergenceCardRows=u=>[{label:u.mythic?'TRANSFORMATION':u.automation?'AUTOMATION':'UPGRADE',before:u.weaponLegend?String(legendRank(u.id)):'NOT INTEGRATED',after:u.weaponLegend?String(legendRank(u.id)+1):'INTEGRATE'}];
 siegeRankLimit=u=>u.weapon?10:({precision:10,fortune:10,accumulation:5}[u.family]??Infinity);
 convergenceWeight=ringOfferWeight=draftWeight;
}
