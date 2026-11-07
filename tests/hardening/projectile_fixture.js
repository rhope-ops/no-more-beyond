// Controlled DRN subsystem fixture. Production admission, interception, collision
// and hit methods are unchanged. Nominal cadence represents twelve normal brains;
// stress deliberately forces clustered pulses and must not be called natural play.
function setupProjectileFixture(stress=false){
 __equivReset();fresh();equip();p.inv=1e9;p.sharedCrit=0;p.DRNCrit=0;
 for(let i=0;i<10;i++)check(takeOffer({...RING_CARDS.find(c=>c.id==='DRN_generation'),tier:RARITIES[0]}),'DRN Generation admission');
 for(let i=0;i<2;i++)check(takeOffer({...RING_CARDS.find(c=>c.id==='diffraction'),tier:RARITIES[4]}),'Diffraction admission');
 const targets=[];for(let i=0;i<600;i++){const e=makeEnemy();check(e,'enemy admission');configureProbe(e,0,false);const a=i*2.399,r=130+Math.sqrt(i/600)*420;Object.assign(e,{x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r,emerge:0,hp:1e9,maxHp:1e9});markGridDirty(e);targets.push(e);}
 const brains=[];for(let i=0;i<12;i++){const e=makeEnemy();configureProbe(e,6,false);const a=i*Math.PI/6;Object.assign(e,{x:p.x+Math.cos(a)*700,y:p.y+Math.sin(a)*700,emerge:0,hp:1e9,maxHp:1e9});markGridDirty(e);brains.push(e);}
 rebuildEnemyGrid();droneLife=1000;droneAge=2;drnEnhanced=true;p.projectileNullUntil=0;
 let tick=0,emitted=0,peak=0,sniperPeak=0,checksums=[],times=[];
 function pulse(){const count=stress?120:12;for(let i=0;i<count;i++){const before=hostile.length;fireConclave(brains[i%brains.length]);emitted+=hostile.length-before;}}
 function step(count,measured=false){for(let i=0;i<count;i++,tick++){
  __equivAdvance(1000/60);time+=1/60;const before=typeof __hardNow==='function'?__hardNow():0;
  if(tick%(stress?30:204)===0)pulse();
  designIntercept();peak=Math.max(peak,designReflections.length);
  for(let j=hostile.length-1;j>=0;j--){const b=hostile[j];b.x+=b.vx/60;b.y+=b.vy/60;b.life-=1/60;if(b.life<=0)recycle(hostile,j);}
  if(tick%Math.max(1,Math.round(Math.max(.35,GAME.abilities.drone.sniper.interval*(p.drnCooldown/GAME.abilities.drone.cooldown)*.18*p.designSniperCycle)*60))===0)convergenceHunter();
  designProjectileStep(designSnipers,1/60);designProjectileStep(designReflections,1/60);
  if(measured)times.push(__hardNow()-before);
  peak=Math.max(peak,designReflections.length);sniperPeak=Math.max(sniperPeak,designSnipers.length);
  if(tick%120===0)checksums.push([tick,emitted,designReflections.length,designSnipers.length,targets.reduce((sum,e)=>sum+e.hp,0),weaponTotals[4]]);
 }return tick;}
 function result(){const shots=list=>list.map(b=>[b.x,b.y,b.vx,b.vy,b.life,b.damage,[...b.hits]]);return {tick,emitted,peak,sniperPeak,checksums,damage:Array.from(weaponTotals),targets:targets.map(e=>[e.id,e.hp]),reflections:shots(designReflections),snipers:shots(designSnipers),times};}
 return {step,result};
}
