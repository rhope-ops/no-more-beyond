// Strict differential graph/physics trace, including all existing response fields and SFX attempts.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto');
const reference=process.argv[2]||'/tmp/response-reference.js';
const driver=`
const units=[];let audio=0,damage=0,fuel=0;RESPONSE.intelligence=.5;
for(let i=0;i<320;i++){
 const type=i<48?6:[0,1,2,4,5,7][i%6],e={id:i+1,type,hp:100,maxHp:100,x:(i%20)*24-240,y:Math.floor(i/20)*24-180,r:12,emerge:0,bossKind:-1,indivisible:false,elite:i>48&&i%37===0,prime:i>48&&i%73===0,reflector:type===2,shieldAngle:0,speed:30};
 responseInitEnemy(e);units.push(e);
}
function grid(){enemyGrid.clear();for(const e of units){const key=Math.floor(e.x/32)*65536+Math.floor(e.y/32);let b=enemyGrid.get(key);if(!b){b=[];enemyGrid.set(key,b);}b.push(e);}}
sfx=()=>audio++;damageEnemy=(e,v)=>{e.hp-=v;damage+=v;};
const trace=[];
for(let tick=0;tick<240;tick++){
 time=tick/30;RESPONSE.intelligence=tick%70<35?.75:0;
 if(tick===70||tick===150){const C=GAME.response.conclave;C.brainGrowth=tick===70?.8:1.1;C.growthExponent=tick===70?1.4:1.6;C.orbit+=7;C.range-=12;C.initial+=1;C.ageSeconds+=.5;}
 if(tick%19===0){const e=units[50+tick%200];responseUnlink(e);e.response.recoverAt=time+.2;}
 if(tick===110){const e=units[2];responseRecycle(e);e.id+=10000;e.hp=e.maxHp=100;e.type=6;responseInitEnemy(e);}
 grid();
 for(const e of units)if(e.hp>0)responseSteer(e,1/30);
 if(tick%17===0){const n={siphoned:0,stage:'vortex',t:.1};responseSiphon(units[tick%48],n,.1,true);fuel+=n.siphoned;}
 if(tick%13===0)responseProtectedDamage(units[(tick+1)%48],2,'BLK','block');
 if(tick%11===0)responseLink(units[tick%48],units[(tick+40)%units.length]);
 if(tick%8===0)trace.push({tick,audio,damage,fuel,units:units.map(e=>({id:e.id,type:e.type,x:e.x,y:e.y,hp:e.hp,maxHp:e.maxHp,shieldAngle:e.shieldAngle,response:Object.fromEntries(Object.entries(e.response).map(([k,v])=>[k,k==='head'||k==='link'||k==='next'?v&&v.id:v]))}))});
}
JSON.stringify(trace);
`;
function observe(source,measure=false){const c={time:0,p:{x:0,y:0},kills:0,enemyGrid:new Map(),hash:(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v)},sfx:()=>{},namPullDuration:()=>2};vm.createContext(c);vm.runInContext(fs.readFileSync('catalog.js','utf8'),c);vm.runInContext(source,c);const before=process.hrtime.bigint();const result=vm.runInContext(measure?driver.replace('if(tick%8===0)trace.push','if(tick===239)trace.push').replace('RESPONSE.intelligence=tick%70<35?.75:0','RESPONSE.intelligence=0'):driver,c);const elapsed=Number(process.hrtime.bigint()-before)/1e6;
if(!measure&&source.includes('const responseMathKey=')){
 const check=vm.runInContext(`(()=>{const e=units[3],m=e[responseMathKey];for(let i=0;i<1000;i++)if(responseMathFor(e)!==m)return false;responseRecycle(e);e.id+=100000;e.hp=e.maxHp=100;responseInitEnemy(e);if(e[responseMathKey]!==m||m.cos!==Math.cos(e.id*2.399)||m.sin!==Math.sin(e.id*2.399))return false;const C=GAME.response.conclave;for(const growth of [.3,1.7])for(const exponent of [1,2.2]){C.brainGrowth=growth;C.growthExponent=exponent;e.response.brains=3;if(responseGrowth(e)!==Math.pow(1+growth*2,exponent))return false;}return true;})()`,c);assert.ok(check,'cache storage reuse / recycled identity / live tuning invalidation');
}
return measure?{ms:elapsed,state:result}:result;}
const before=observe(fs.readFileSync(reference,'utf8'));const after=observe(fs.readFileSync('system-response.js','utf8'));if(after!==before){const a=JSON.parse(before),b=JSON.parse(after),i=a.findIndex((v,i)=>JSON.stringify(v)!==JSON.stringify(b[i]));throw Error('response graph/physics/SFX drift at trace '+i+' tick '+a[i]?.tick);}
console.log('RESPONSE ORACLE PASS',crypto.createHash('sha256').update(after).digest('hex').slice(0,16),'320 units / 48 brains / 240 ticks; takeover, unlink, siphon, recycle, live tuning');

if(process.argv.includes('--bench')){const referenceSource=fs.readFileSync(reference,'utf8'),workingSource=fs.readFileSync('system-response.js','utf8'),pairs=[];for(let pair=1;pair<=3;pair++){const a=observe(referenceSource,true),b=observe(workingSource,true);assert.equal(b.state,a.state);pairs.push({pair,beforeMs:a.ms,afterMs:b.ms,changePercent:(b.ms/a.ms-1)*100});}const result={reference,referenceCommit:'7e0d1b5',referenceSourceSha256:crypto.createHash('sha256').update(referenceSource).digest('hex'),workingSourceSha256:crypto.createHash('sha256').update(workingSource).digest('hex'),fixture:'320 units, 48 brains, 240 response-steering ticks; final graph strict match; I=0 performance variant; timings include final serialization and VM execution, exclude initialization; not canonical game timing',pairs};fs.writeFileSync('docs/audit/frame-spikes-response-micro.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));}
