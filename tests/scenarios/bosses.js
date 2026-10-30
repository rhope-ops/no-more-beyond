__equivReset();
for(const [name,kind] of [['breaker',0],['crown',1],['weaver',2],['watcher',-1]]){
  fresh();p.hp=p.max=100000;p.regen=0;p.inv=0;
  const boss=kind<0?makeEnemy(true):spawnSiegeBoss(kind);check(boss,'spawn '+name);
  Object.assign(boss,{x:p.x+180,y:p.y,emerge:0});boss.fire=0;markGridDirty(boss);
  snapshot('bosses/'+name+'/spawn',{boss:entities([boss])});
  let peakShots=hostile.length,damageTaken=0,lastHp=p.hp;
  for(let phase=0;phase<3;phase++){
    step(180,()=>{peakShots=Math.max(peakShots,hostile.length);damageTaken+=Math.max(0,lastHp-p.hp);lastHp=p.hp;});
    snapshot('bosses/'+name+'/attack-'+phase,{boss:entities([boss]),peakShots,damageTaken});
  }
  if(kind>=0)check(boss.bossAttackId>0,'boss attack state reached '+name);
}
