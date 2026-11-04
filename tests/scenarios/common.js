// Injected only by equiv_scenarios.py; never loaded by the game.
const phases=[];
const check=(value,message)=>{if(!value)throw Error('Coverage prerequisite: '+message);};
const num=value=>Number.isFinite(value)?Math.round(value*1e6)/1e6:String(value);
function plain(value,seen=new WeakSet(),depth=0){
  if(typeof value==='number')return num(value);
  if(value===null||typeof value==='string'||typeof value==='boolean')return value;
  if(typeof value!=='object'||depth>8)return undefined;
  if(seen.has(value))return '[cycle]';seen.add(value);
  let out;
  if(value instanceof Set)out=[...value].map(v=>plain(v,seen,depth+1));
  else if(value instanceof Map)out=[...value].map(([k,v])=>[k,plain(v,seen,depth+1)]);
  else if(Array.isArray(value)||ArrayBuffer.isView(value))out=Array.from(value,v=>plain(v,seen,depth+1));
  else {out={};for(const key of Object.keys(value).sort()){const v=plain(value[key],seen,depth+1);if(v!==undefined)out[key]=v;}}
  seen.delete(value);return out;
}
function fresh(){
  aiTick=0;enemyId=0;sound=false;meta.settings.sound=false;start();sound=false;
  check(state==='play','start() enters play');drop=0;need=Infinity;mouse.down=false;
  for(const key of Object.keys(keys))keys[key]=false;
  return p;
}
function equip(){for(const key of RING_WEAPONS)acquireWeapon(key);p.loadoutChosen=true;}
function step(count,after){
  for(let i=0;i<count;i++){
    __equivAdvance(1000/60);sound=false;
    if(state==='finale')updateFinale(1/60);
    else if(state==='play')update((1/60)*liveWorldSpeed());
    if(after)after(i);
  }
}
function entities(list){
  return list.map(e=>{
    const out={};for(const k of ['id','sourceId','type','bossKind','x','y','hp','maxHp','shieldHP','shieldMax','emerge','fire','life','age','vx','vy','damage','bossState','bossTimer','bossAttackId','bossAngle','bossHit','captured','indivisible'])
      if(e[k]!==undefined)out[k]=plain(e[k]);return out;
  });
}
function snapshot(label,extra={}){
  // Draw at every phase: thrown drawing errors also fail the enclosing evaluate().
  draw();
  phases.push({label,state,time:num(time),clock:num(runClock),kills,level,xp:num(xp),
    player:plain(p),meta:plain(meta),enemies:entities(enemies),hostile:entities(hostile),
    bullets:entities(bullets),damage:plain(weaponTotals),
    ovr:plain(liveOVR),finale:{time:num(finaleTime),stage:finaleStage,complete:finaleComplete,defeated:designFinalDefeated},
    ...plain(extra)});
}
function metaStorage(){return JSON.parse(localStorage.getItem('nmb-progression-v1'));}
function beginMenu(){state='menu';meta.echoes=100000;meta.skills={};meta.runs=[];meta.settings.sound=false;saveMeta();}
function skillDOM(){
  const ids=['skill-name','skill-branch','skill-rank','skill-cost','skill-prereq','skill-path','buy-skill','tree-refund','echo-balance'];
  return {selected:designNodeSelection,screen:$('skills-screen').className,
    labels:Object.fromEntries(ids.map(id=>[id,$(id).textContent])),disabled:$('buy-skill').disabled,
    nodes:[...document.querySelectorAll('#skill-wheel [data-node]')].map(e=>({id:e.dataset.node,label:e.getAttribute('aria-label'),class:e.className,pressed:e.getAttribute('aria-pressed')}))};
}
function targetRing(count=24){
  for(let i=0;i<count;i++){
    const e=makeEnemy(true);check(e,'target factory');
    // Use ordinary, unshielded targets from the real factory, not bespoke entities.
    Object.assign(e,{bossKind:-1,type:0,reflector:false,auraMask:0,r:12,x:p.x+90+(i%6)*20,y:p.y+(Math.floor(i/6)-2)*22,emerge:0,hp:1e8,maxHp:1e8,speed:0,baseSpeed:0});
    markGridDirty(e);
  }
  rebuildEnemyGrid();
}
function cast(weapon){
  p.nvn=1e6;p.nabCd=p.drnCd=p.pathCd=p.dash=0;p.sliceCharges=Math.max(1,p.sliceMaxCharges);laserEnergy=swpCapacity();
  mouse.x=W/2+160;mouse.y=H/2+80;
  if(weapon==='BLK'){fireRingRifle();}
  else if(weapon==='SLC'){dashAim=true;releaseSlice();}
  else if(weapon==='SWP'){rightDown({clientX:W/2+160,clientY:H/2+80});leftWeaponDown({clientX:W/2+160,clientY:H/2+80});}
  else if(weapon==='NAM'){nabAim=true;throwNab();}
  else if(weapon==='DRN'){deployDrone(true);}
  else if(weapon==='CLR'){clrHolding=true;clrWindup=10;releaseCLR();}
}
