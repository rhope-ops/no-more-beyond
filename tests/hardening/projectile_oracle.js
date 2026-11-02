// The oracle keeps the original candidate snapshot and first-hit rule.
__equivReset();fresh();equip();p.inv=1e9;
for(let i=0;i<350;i++){const e=makeEnemy();configureProbe(e,0,false);Object.assign(e,{x:(Math.random()-.5)*1600,y:(Math.random()-.5)*1600,r:6+Math.random()*80,emerge:0,hp:1000});markGridDirty(e);}
rebuildEnemyGrid();
// Cover stale pre-maintenance states as well as fully indexed live entities.
for(let i=0;i<enemies.length;i++){if(i%11===0)enemies[i].captured=true;if(i%13===0)enemies[i].emerge=.5;if(i%17===0)enemies[i].hp=0;if(i%29===0)enemies[i].hp=NaN;}
const out=[],hits=new Set();
for(let i=0;i<6000;i++){
 const ox=(Math.random()-.5)*2000,oy=(Math.random()-.5)*2000,b={x:ox+(Math.random()-.5)*900,y:oy+(Math.random()-.5)*900,hits};
 hits.clear();for(let j=i%7;j<enemies.length;j+=23)hits.add(enemies[j].id);
 const list=ringList((ox+b.x)/2,(oy+b.y)/2,Math.hypot(b.x-ox,b.y-oy)+60),expected=list.find(e=>!(e.hp<=0||e.captured||e.emerge>0||hits.has(e.id))&&segmentDistSq(e.x,e.y,ox,oy,b.x,b.y)<(e.r+3)**2)||null;
 const actual=droneProjectileTarget(b,ox,oy);check(actual===expected,'first collision/order differs at segment '+i);out.push(actual?.id||0);
}
return {queries:out.length,matched:out.filter(Boolean).length,checksum:out.reduce((s,id,i)=>(s+id*(i+1))%2147483647,0)};
