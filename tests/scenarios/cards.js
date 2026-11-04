__equivReset();
const advanced=RING_CARDS.filter(u=>(u.legendary||u.mythic||u.automation)&&u.weapon!=='SWP'&&!u.weapons?.includes('SWP'));
check(advanced.length>0,'advanced roster');
for(const card of advanced){
  fresh();equip();p.inv=1e9;targetRing();
  // Establish legitimate prerequisite ranks; the card itself goes through takeOffer.
  for(const w of RING_WEAPONS)for(const family of GAME.paths.order)p.pathRanks[w][family]=10;
  runClock=GAME.progression.firstLegendary+1;p.familyRanks.accumulation=5;
  const take=id=>takeOffer({...RING_CARDS.find(u=>u.id===id),tier:RARITIES[4]});
  if(card.mythic&&card.weapon)for(const [w,id,name,maxRank] of LEGEND_DEFS.filter(d=>d[0]===card.weapon))
    for(let rank=0;rank<maxRank;rank++)check(take(id),'prerequisite '+id);
  if(card.id==='arenaCollection')check(take('accumulationLegend'),'collection prerequisite');
  if(card.id==='dysonSphere')check(take('dysonSwarm'),'Dyson prerequisite');
  const offer={...card,tier:RARITIES[4]};check(takeOffer(offer),'take '+card.id);
  const weapon=card.weapon||'BLK';
  if(card.id==='deltaP')for(const e of enemies.slice(0,2)){
    configureProbe(e,2,false);e.shieldHP=1;e.hp=e.maxHp=1e8;
  }
  cast(weapon);
  if(card.id==='tidalLock'){
    const core=namCores.at(-1);check(core,'NAM core for projectile capture');
    hostile.push({x:core.b.x+10,y:core.b.y+5,vx:0,vy:0,life:8,age:0,sourceId:-900});
  }
  if(card.id==='diffraction')hostile.push({x:p.x+8,y:p.y+8,vx:20,vy:0,life:8,age:0,sourceId:-901});
  const details=()=>({id:card.id,weapon,legendRanks:plain(p.legendRanks),mythics:plain(p.mythics),
    mutations:plain(runMutations),jobs:plain(castJobs),cores:plain(namCores),snipers:plain(designSnipers),reflections:plain(designReflections)});
  step(60);snapshot('cards/'+card.id+'/active',details());
  step(240);snapshot('cards/'+card.id+'/settled',details());
  check(weaponTotals[ledgerNames.indexOf(weapon)]>0,'cast deals '+weapon+' damage for '+card.id);
}
