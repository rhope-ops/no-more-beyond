// Run with tests/hardening/run.py; exercises production drops, lifetime and bounded rendering.
const results={};
function resetEconomy(){meta.skills={};fresh();Object.assign(p,{x:0,y:0,nvn:NVN.capacity,magnet:0,arenaCollection:false,vacuum:0});RESPONSE.intelligence=0;}
function testEconomy(name,fn){resetEconomy();results[name]={pass:true,value:fn()};}
function nearValue(a,b,label){check(Math.abs(a-b)<1e-7,label+': '+a+' != '+b);}
function dropUnit(id,type=0,extra={}){return {id,type,bossKind:-1,x:900,y:0,hp:0,maxHp:100,...extra};}
testEconomy('ordinary-probability-and-conserved-rolled-value',()=>{
 const N=GAME.response.nvn;nearValue(N.internal,.5,'ordinary value');let count=0,total=0;
 const random=Math.random;Math.random=()=>{throw Error('drop consumed combat RNG');};
 try{for(let id=1;id<=4000;id++){
  const e=dropUnit(id);responseInitEnemy(e);const reserve=e.response.internalNVN;
  check(reserve>=.375&&reserve<=.625,'roll lost +/-25%');const before=nvnLoot[0]?.value||0;nvnDrop(e);
  check(e.response.internalNVN===0,'death reserve not retired');const after=nvnLoot[0]?.value||0;
  if(after>before){count++;total+=reserve;nearValue(after-before,reserve,'drop value');}
  nvnDrop(e);nearValue(nvnLoot[0]?.value||0,after,'duplicate death credit');
 }}finally{Math.random=random;}
 const want=4000*GAME.nevenite.dropProbability;check(Math.abs(count-want)<=Math.max(150,want*.04),'drop count not approximately GAME.nevenite.dropProbability of ordinary deaths');nearValue(nvnLoot[0].value,total,'merged sum');return {count,total};
});
testEconomy('guaranteed-reserves-and-unchanged-costs',()=>{
 const N=GAME.response.nvn;for(const [key,value] of Object.entries({eliteInternal:2.5,bossInternal:12.5,conclave:15,eliteExternal:6,primeExternal:17.5,bossExternal:40,link:3}))nearValue(N[key],value,key);
 let total=0;for(const flags of [{elite:true},{prime:true},{bossKind:0},{indivisible:true},{type:3},{type:6},{linked:true}]){
  const e=dropUnit(123,0,flags);responseInitEnemy(e);if(flags.linked)e.response.link={};const value=e.response.internalNVN+e.response.externalNVN+e.response.linkNVN;total+=value;nvnDrop(e);
 }nearValue(nvnLoot[0].value,total,'guaranteed reserve');
 check(JSON.stringify(NVN.costs)===JSON.stringify({SLC:30,CLR:50,NAM:75,SWP:25,DRN:20,OVR:100}),'cost changed');return total;
});
testEconomy('remaining-external-and-link-fuel-drops-once-after-siphoning',()=>{
 const e=dropUnit(123,0,{elite:true});responseInitEnemy(e);e.response.link={};e.response.internalNVN=.2;e.response.externalNVN=1.25;e.response.linkNVN=.75;
 nvnDrop(e);nearValue(nvnLoot[0].value,2.2,'remaining fuel');nvnDrop(e);nearValue(nvnLoot[0].value,2.2,'duplicate reserves');
 check(e.response.internalNVN===0&&e.response.externalNVN===0&&e.response.linkNVN===0,'death did not debit reserves');
});
testEconomy('same-moment-merge-has-one-timer-no-later-merge',()=>{
 nvnDeposit(900,0,2,true);nvnDeposit(910,10,3,true);check(nvnLoot.length===1&&nvnLoot[0].value===5,'multikill merge');
 const old=nvnLoot[0];nvnUpdate(4);time+=4;nvnDeposit(900,0,7,true);check(nvnLoot.length===2&&old.age===4&&old.value===5,'later drop extended/merged timer');
 nvnUpdate(6);check(nvnLoot.length===1&&nvnLoot[0].value===7&&nvnLoot[0].age===6,'merged lifetime');nvnUpdate(4);check(!nvnLoot.length,'new timer did not expire');
});
testEconomy('no-cross-cell-or-nam-merging',()=>{
 nvnDeposit(900,0,1,true);nvnDeposit(960,0,2,true);nvnDeposit(900,0,3);nvnDeposit(900,0,4);check(nvnLoot.length===4,'merged separate cells or NAM returns');
 nvnUpdate(0);nvnDeposit(900,0,5,true);check(nvnLoot.length===5,'merge batch survived update');
});
testEconomy('expiry-full-pool-pause-and-world-clock',()=>{
 nvnDeposit(900,0,4);const g=nvnLoot[0];nvnUpdate(9.9);check(nvnLoot.length===1,'early expiry');
 state='pause';nvnUpdate(100);nearValue(g.age,9.9,'pause advanced decay');state='play';nvnUpdate(.11);check(!nvnLoot.length&&nvnPool.includes(g),'full pool prevented expiry/recycling');
 nvnDeposit(900,0,2);dashAim=true;nvnUpdate(.005);nearValue(nvnLoot[0].age,.005,'decay not on world clock');dashAim=false;
});
testEconomy('partial-collection-retains-timer-and-value',()=>{
 p.nvn=NVN.capacity-3;p.magnet=200;nvnDeposit(80,0,10);const g=nvnLoot[0];g.age=4;nvnUpdate(.2);
 check(p.nvn===NVN.capacity&&g.value===7&&g.age===4.2,'partial credit or timer changed');p.nvn-=7;nvnUpdate(.2);check(!nvnLoot.length&&p.nvn===NVN.capacity,'surplus not conserved');
 nvnDeposit(900,0,1);check(nvnLoot[0]===g&&g.age===0&&!g.attract&&g.flySpeed===0,'recycled state leaked');
});
testEconomy('saturation-replaces-oldest-including-after-swap-removal',()=>{
 for(let i=0;i<NVN.limit;i++)nvnDeposit(900+i,0,i+1);const first=nvnLoot[0],second=nvnLoot[1];
 // Simulate collection of a middle slot: retirement swaps the newest into it.
 nvnRetire(2);nvnDeposit(3000,0,1000);nvnDeposit(3001,0,1001);
 check(nvnLoot.length===NVN.limit&&first.serial!==1&&nvnLoot.includes(second),'oldest replacement chose array position');
 // The retired object is reused for the new drop: serial/value distinguish identity reuse.
 check(nvnLoot.every(g=>g.serial!==1)&&nvnLoot.some(g=>g.value===1001&&g.age===0),'replacement timer/value');
 for(let i=0;i<1000;i++)nvnDeposit(4000+i,0,1,true);check(nvnLoot.length===NVN.limit&&nvnCells.size<=NVN.limit,'bounded admission');
});
testEconomy('shimmer-fades-and-keeps-draw-budget',()=>{
 nvnDeposit(0,0,1);const g=nvnLoot[0];g.age=4;nearValue(nvnLootAlpha(g),1,'first 40%');g.age=10;nearValue(nvnLootAlpha(g),0,'end fade');
 for(let i=0;i<NVN.limit;i++)nvnDeposit((i%10)*2,(i%9)*2,1);for(let i=0;i<nvnLoot.length;i++)nvnLoot[i].age=4+6*i/nvnLoot.length;
 const fill=ctx.fill;let fills=0;ctx.fill=function(...args){fills++;return fill.apply(this,args);};
 try{nvnDrawLoot();check(fills<=8&&fills>0,'unbounded draw calls');nearValue(ctx.globalAlpha,1,'alpha leaked');}finally{ctx.fill=fill;}
 return {fills};
});
testEconomy('t25-reserve-effects-survive-t12-expiry-and-partial-collection',()=>{
 const starting=NVN.start;try{NVN.start=0;meta.skills={utilityStartingReserve:3,utilityPassiveRecovery:3,utilityActiveRecovery:3};fresh();
 nearValue(p.nvn,3*GAME.permanentNodes.gains.utilityStartingReserve*NVN.capacity,'starting reserve');
 Object.assign(p,{x:0,y:0,nvn:0,magnet:200,arenaCollection:false,vacuum:0});
 nvnUpdate(2);nearValue(p.nvn,6*GAME.permanentNodes.gains.utilityPassiveRecovery,'passive recovery');
 const passive=designGain('utilityPassiveRecovery'),active=1+designGain('utilityActiveRecovery');
 p.nvn=NVN.capacity-3;nvnDeposit(80,0,10);const g=nvnLoot[0];nvnUpdate(.2);
 nearValue(p.nvn,NVN.capacity,'active recovery capacity');nearValue(g.value,10-(3-passive*.2)/active,'active recovery remaining drop');
 nvnUpdate(10);check(!nvnLoot.length,'Reserve prevented expiry');
 return {active,passive};
 }finally{NVN.start=starting;meta.skills={};}
});
testEconomy('t25c-root-costs-and-t25b-cost-cuts-preserved',()=>{
 for(const key of ['SWP','NAM','CLR'])nearValue(nvnCost(key),0,'base free '+key);
 meta.skills={swpActivation:1,namActivation:1,clrActivation:1,slcLeanVector:3,namCleanBurn:3,swpSupportYield:3};
 for(const [key,node] of Object.entries(NVN_NODE_CUTS))nearValue(nvnCost(key),NVN.costs[key]*(1-designGain(node)),'node cut '+key);
 nearValue(nvnCost('CLR'),NVN.costs.CLR,'enhanced CLR');meta.skills={};
});
return results;
