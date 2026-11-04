/* Drafting and three-path weapon upgrades (design doc: Weapon rules, Upgrade paths).
   Owns: the card list, eligibility, offers, taking a card, stat gains, path ranks and milestones.
   Numbers live in GAME.paths (catalog.js). Installed from installDesignV33 via installDrafting(). */

// Earned-level curve belongs to progression, not a late installer assignment.
function levelCost(level){
 const curve=GAME.progression.levelCurve,lastLevel=curve.level-1;
 return Math.max(curve.minimum,Math.round(curve.finalXp*(Math.pow(level/lastLevel,curve.exponent)-Math.pow(Math.max(0,level-1)/lastLevel,curve.exponent))));
}

const PATH_NAMES={force:'PWR',generation:'GEN',recurrence:'AUX'};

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


// Weapon behaviors read these instead of rank arithmetic.











// ---- Stat gains ------------------------------------------------------------------------------
function compoundTo(s,u,t){
 const k=u.weapon,f=u.family,P=GAME.paths;
 const capstone=k&&pathRank(k,f,s)+1===P.ranks,m=t.power*(capstone?P.capstone:1),countGain=Math.round(t.power)*(capstone?P.capstone:1);
 if(k){
  if(f==='force'){const F=P.force;s[ringPower[k]]*=1+F.power*m;if(k==='NAM')s.nabPerUnit*=1+F.namPerUnit*m;s[ringReach[k]]*=1+F.reach*m;if(k!=='SWP')s[ringWidth[k]]*=1+F.width*m;if(k==='SLC')s.blastRadius*=1+F.slcBlast*m;}
  else if(f==='generation'){const g=P.generation[k];if(g&&g.stat)s[g.stat]=Math.min(g.max??Infinity,(s[g.stat]||0)+countGain);}
  else if(f==='recurrence'){const key=ringTempo[k];s[key]=Math.max(ringMinimum[k],s[key]*Math.pow(P.recurrence.tempo,m));}
 }
 else if(f==='precision'){const F=GAME.families.precision;s.sharedCrit=Math.min(F.critCap,(s.sharedCrit||F.baseCrit)+F.critPerPower*m);s.sharedCritDamage=(s.sharedCritDamage||F.baseCritDamage)+F.critDamagePerPower*m;for(const w of RING_WEAPONS){s[w+'Crit']=s.sharedCrit;s[w+'CritDamage']=s.sharedCritDamage;}}
 else if(f==='assimilation')s.xpBonus+=GAME.families.assimilation.xpPerPower*m;
 else if(f==='accumulation'){const A=GAME.families.accumulation,before=s.familyRanks?.accumulation||0;s.magnet=(s.collectionBase||A.baseMagnet)*(1+A.maxBonus*(1-Math.exp(-(before+1)*A.rate)));}
 else if(f==='fortune')s.luck+=GAME.families.fortune.luckPerPower*m;
 else if(f==='mobility')s.baseMoveSpeed*=1+GAME.families.mobility.speedPerPower*m;
 else if(f==='vitality'){const V=GAME.families.vitality;s.max+=V.maxPerPower*m;s.regen+=V.regenPerPower*m;s.hp=Math.min(s.max,s.hp+V.healPerPower*m);}
 else if(f==='plating'){const P=GAME.families.plating;s.armor+=P.armorPerPower*m;s.armorPercent=Math.min(P.percentCap,s.armorPercent+P.percentPerPower*m);}
 else if(f==='overflow'){const o=GAME.families.overflow.powerPerPower;for(const w of RING_WEAPONS){s[ringPower[w]]*=1+o*m;if(w==='NAM')s.nabPerUnit*=1+o*m;}}
}

// ---- Eligibility -------------------------------------------------------------------------------
function legendaryUnlocked(u){
 const gate=GAME.paths.legendaryUnlock[u.id];
 if(gate&&pathOffered(gate[0],gate[1]))return pathRank(gate[0],gate[1])>=GAME.paths.ranks;
 return roundElapsed()>=GAME.progression.firstLegendary; // no path names it, or its path is not offered yet
}
function draftAllowed(u){
 if(!p||!u||runBans.has(u.key)||u.once&&runTaken.has(u.key))return false;
 if(u.ovr)return designNode('utilityOverdrive')>0&&!p.ovrOwned; // D14/D15: the Overdrive utility root makes the OVR card eligible
 if(u.unlock)return !hasWeapon(u.weapon);
 // Retain definitions/IDs for saves and editor sync; hold obsolete beam offers.
 if(u.weapon==='SWP'||u.weapons?.includes('SWP'))return false;
 if(u.weapon&&!hasWeapon(u.weapon))return false;
 if(u.automation)return highestPathRank(u.weapon)>=GAME.paths.ranks&&!autoEnabled(u.weapon);
 if(u.weaponLegend)return legendaryUnlocked(u)&&legendRank(u.id)<u.maxRanks;
 if(u.id==='dysonSphere')return runTaken.has('dysonSwarm'); // no time gate (design doc: Mythics)
 if(u.mythic){const defs=LEGEND_DEFS.filter(d=>d[0]===u.weapon);return !p.mythics[u.weapon]&&defs.length>0&&defs.every(d=>legendRank(d[1])>=d[3]);}
 if(u.id==='accumulationLegend')return (p.familyRanks.accumulation||0)>=GAME.drafting.accumulationLegendRank&&!p.collectionDoubled;
 if(u.id==='arenaCollection')return p.collectionDoubled&&!p.arenaCollection;
 if(u.legendary)return !runTaken.has(u.key);
 if(u.weapon)return pathOffered(u.weapon,u.family)&&pathRank(u.weapon,u.family)<GAME.paths.ranks;
 if(u.family==='overflow')return !!p.masteredFamily;
 return (p.familyRanks[u.key]||0)<(GAME.families.rankCaps[u.family]??Infinity);
}
function eligibleUpgrades(){return RING_CARDS.filter(draftAllowed);}
function ringOfferWeight(u){const W=GAME.drafting.offerWeight;return u.weapon?Math.min(W.max,1+weaponRank(u.weapon)*(designNode('utilityGuidedThought')?W.guidedPerRank:W.perRank)):W.shared;}

// ---- Offers ------------------------------------------------------------------------------------
function buildOffers(){
 const available=eligibleUpgrades(),list=[],seen=new Set();const add=u=>{if(u&&!seen.has(u.key)){list.push(ringOffer(u));seen.add(u.key);}};
 if(!p.loadoutChosen){const pool=available.filter(u=>u.unlock);while(pool.length&&list.length<p.cardChoices)add(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);}
 else{const special=available.filter(u=>u.mythic||u.weaponLegend||u.automation||u.legendary||u.ovr);
  const prior=p.draftEligibleKeys,newlyUnlocked=prior?special.filter(u=>!prior.includes(u.key)):[];
  const draftIndex=level-pendingUpgrades; // banked levels are already counted in level; pace by selections consumed
  if(newlyUnlocked.length){add(weightedRingChoice(newlyUnlocked));p.lastSpecialDraft=draftIndex;}
  else if(special.length&&draftIndex-(p.lastSpecialDraft||0)>=GAME.drafting.specialEvery){add(weightedRingChoice(special));p.lastSpecialDraft=draftIndex;}
  while(list.length<p.cardChoices){const u=convergenceDraw(seen)||available.find(u=>!seen.has(u.key));if(!u)break;add(u);}}
 p.draftEligibleKeys=available.map(u=>u.key);
 for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
 currentOffers=list;if(p.draftLevel!==level){p.draftLevel=level;p.draftRedrawn=false;}renderOffers();
}

// ---- Taking a card -----------------------------------------------------------------------------
function takeOffer(u){
 if(!draftAllowed(u))return false;
 if(u.weaponLegend){const old=legendRank(u.id);p.legendRanks[u.id]=old+1;const L=GAME.legends;if(u.id==='longGoodbye'&&!old){p.dashRange*=L.longGoodbye.range;p.sliceCharges=L.longGoodbye.charges;p.sliceMaxCharges=L.longGoodbye.charges;}if(u.id==='eventHorizon')p.nabRadius*=L.eventHorizon.radiusGain[old?1:0];}
 else if(u.id==='dysonSwarm'||u.id==='dysonSphere')p.cardChoices++;
 else if(u.id==='accumulationLegend'){p.collectionDoubled=true;p.magnet*=GAME.drafting.accumulationLegendMagnet;}
 else if(u.id==='arenaCollection'){p.arenaCollection=true;p.magnet=RING.radius*GAME.drafting.arenaCollectionRadius;}
 else if(u.automation){p.automation[u.weapon]=true;p.autoTimers[u.weapon]=GAME.drafting.automationFirstDelay;}
 else if(u.mythic){p.mythics[u.weapon]=true;p.mythicCount++;const M=GAME.mythics;if(u.weapon==='BLK'){p.blkMythic=true;p.damage*=M.BLK.damage;}if(u.weapon==='SLC'){p.slcShadows=M.SLC.shadows;}if(u.weapon==='SWP'){p.swpMythic=true;p.swpAutoPower*=M.SWP.autoPower;p.sweepRange*=M.SWP.range;}if(u.weapon==='NAM'){p.namMythic=true;p.nabDamage*=M.NAM.damage;p.nabPerUnit*=M.NAM.perUnit;}if(u.weapon==='DRN'){p.drnMythic=true;p.drnCount=Math.min(M.DRN.countCap,p.drnCount*M.DRN.count);p.drnDamage*=M.DRN.damage;}if(u.weapon==='CLR')p.clrMythic=true;}
 else if(u.ovr){p.ovrOwned=true;liveOVR.ready=true;}
 else if(u.unlock){acquireWeapon(u.weapon);p.firstWeapon||=u.weapon;p.loadoutChosen=true;}
 else if(u.family){
  compoundTo(p,u,u.tier||RARITIES[0]);p.familyRanks[u.key]=(p.familyRanks[u.key]||0)+1;
  if(u.weapon){const r=pathRank(u.weapon,u.family)+1;p.pathRanks[u.weapon][u.family]=r;
   const pierce=milestoneTable(u.weapon,u.family,'pierce');if(pierce&&r%3===0&&r<10)p.pierce+=pierce[r/3-1];
   if(r>=GAME.paths.ranks)p.masteredFamily=true;}

 }
 p.rosterEpoch=(p.rosterEpoch||0)+1;if(u.once)runTaken.add(u.key);runMutations.push({upgrade:u.name,rarity:(u.tier||RARITIES[0]).name});updateBank();return true;
}

// ---- Card list -----------------------------------------------------------------------------------
function buildDraftCards(){
 LEGEND_DEFS.splice(0,LEGEND_DEFS.length,...[
 ['BLK','shortDivision','Short Division',3,'Split into 2 / 3 / 5 children at 25% / 50% / 75% of parent damage. Children split 0 / 1 / 2 additional generations.'],['SLC','longGoodbye','Long Goodbye',1,'Double SLC range and add a second charge.'],['SLC','terminalBloom','Terminal Bloom',1,'SLC destination damage +5% per enemy inside its explosion radius.'],['SWP','refraction','Refraction',3,'3 / 5 / 7 paths. Additional paths deal 33.3% / 66.6% / 100% damage. Preview all paths.'],['NAM','tidalLock','Tidal Lock',1,'Capture hostile projectiles. Each increases size and subsequent damage by 1%.'],['NAM','eventHorizon','Event Horizon',2,'Double radius at rank 1; triple base radius at rank 2.'],['DRN','diffraction','Diffraction',2,'Inside either active orbit or micro-drone orbit: nullify incoming projectiles at rank 1; reflect at rank 2.'],['CLR','deltaP','Delta P',1,'Shield fracture pressure spreads to nearby shields and exposed units.']]);
 for(const d of MYTHIC_DEFS){if(d[0]==='SWP')d[3]='12 total paths, double maximum range and double SWP damage.';if(d[0]==='CLR')d[3]='CLR executes two additional times.';}
 HYBRID_DEFS.length=0;convergenceAutos.splice(0,convergenceAutos.length,'SWP','DRN'); // NAM is never automated
 const acquireCards=RING_CARDS.filter(u=>u.unlock);RING_CARDS.length=0;RING_CARDS.push(...acquireCards);
 for(const k of RING_WEAPONS)for(const family of GAME.paths.order)RING_CARDS.push({id:k+'_'+family,key:k+'_'+family,weapon:k,family,name:k+' '+PATH_NAMES[family],description:'Improve '+k+' '+PATH_NAMES[family]+'. Ten ranks; milestones at 3/6/9 and ×3 capstone potency at 10.'});
 for(const [family,id,name] of [['precision','precision','Precision'],['vitality','vitality','Vitality'],['plating','plating','Plating'],['mobility','mobility','Mobility'],['assimilation','assimilation','Assimilation'],['accumulation','accumulation','Acquisition'],['fortune','precognition','Precognition'],['overflow','convergence','Convergence']])RING_CARDS.push({id,key:id,family,name,description:({precision:'Shared critical chance and damage for every weapon.',assimilation:'XP gain only.',accumulation:'Increase collection reach. Five upgrades unlock the range Legendary.',fortune:'Improve rarity weights. Ten ranks.',overflow:'Increase all weapon damage after mastering a weapon path.'})[family]||name+' compound adaptation.'});
 for(const [weapon,id,name,maxRanks,description] of LEGEND_DEFS)RING_CARDS.push({id,key:id,weapon,name,description,maxRanks,legendary:true,weaponLegend:true});
 for(const [weapon,id,name,description] of MYTHIC_DEFS)RING_CARDS.push({id,key:id,weapon,name,description,mythic:true,once:true});
 for(const k of convergenceAutos){const id=({SWP:'swpAutomation',DRN:'drnAutomation'})[k];RING_CARDS.push({id,key:id,weapon:k,name:k+' Automation',description:'One-rank Legendary after any '+k+' path reaches rank 10. '+(k==='DRN'?'Persistent micro-drone ring at 50% damage.':'Automatic enemy-position sweeps at 25% source damage.'),automation:true,legendary:true,once:true});}
 for(const [id,name,mythic,description] of [['dysonSwarm','Dyson Swarm',false,'Add one level-up choice.'],['dysonSphere','Dyson Sphere',true,'Requires Dyson Swarm. Add one further level-up choice.'],['accumulationLegend','Distant Acquisition',false,'Requires five Acquisition upgrades. Double pickup reach.'],['arenaCollection','Arena Acquisition',false,'Requires Distant Acquisition. Collect across the entire arena.']])RING_CARDS.push({id,key:id,name,mythic,legendary:!mythic,once:true,description});
 // OVR card (design.md §7, D14/D15). Placeholder text and base rarity until the Card Editor owns it (O-14); values are GAME.abilities.overdrive.
 RING_CARDS.push({id:'overdrive',key:'overdrive',name:'Overdrive',ovr:true,once:true,description:'Unlock OVR (O): time dilation for '+GAME.abilities.overdrive.capacity+' s. Costs '+GAME.nevenite.costs.OVR+' NVN.'});
 GAME.compoundDraft.families=['PWR','GEN','AUX','Precision','Vitality','Plating','Mobility','Assimilation','Acquisition','Precognition','Convergence','Automation'];GAME.compoundDraft.weaponVariants=18;GAME.compoundDraft.sharedVariants=8;GAME.compoundDraft.hybrids=0;GAME.compoundDraft.mythics=7;GAME.compoundDraft.legendaries=RING_CARDS.filter(u=>u.legendary).length;
}

function installDrafting(){
 buildDraftCards();
 // Card faces (rows and text) are owned by astral.js, which installs later.
  // NOTE: unlike draftAllowed, no cap for vitality/plating/mobility/assimilation
}
function ringRank(id){return ({draft1:'utilityPossibility',draft2:'utilityRevision',draft3:'utilityErasure'})[id]?designNode(({draft1:'utilityPossibility',draft2:'utilityRevision',draft3:'utilityErasure'})[id]):0;}
