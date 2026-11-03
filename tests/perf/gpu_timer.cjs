const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
let created=0,reads=0,extensionCalls=0,lost=false,disjoint=false;
const queries=[],ext={GPU_DISJOINT_EXT:1,TIME_ELAPSED_EXT:2};
const gl={QUERY_RESULT_AVAILABLE:3,QUERY_RESULT:4,isContextLost:()=>lost,getExtension:()=>{extensionCalls++;return ext},createQuery:()=>{const q={available:false,result:2e6};queries.push(q);created++;return q},getParameter:()=>disjoint,getQueryParameter:(q,k)=>{if(k===3)return q.available;assert.ok(q.available,'read only an available result');reads++;return q.result},beginQuery:(k,q)=>{assert.equal(k,2);q.available=false},endQuery:k=>assert.equal(k,2)};
const c={performance:{now:()=>0},addEventListener:()=>{},gpuSwarm:gl,setTimeout:()=>1};vm.createContext(c);vm.runInContext(fs.readFileSync('performance.js','utf8'),c);const run=s=>vm.runInContext(s,c);
assert.equal(run('beginSwarmGpuTimer()'),false);assert.equal(created,0);
run('swarmGpuTimer.enabled=true');
for(let i=0;i<4;i++){assert.equal(run('beginSwarmGpuTimer()'),true);assert.equal(run('beginSwarmGpuTimer()'),false,'no nested query');run('endSwarmGpuTimer(true)');}
assert.equal(created,4);assert.equal(reads,0);assert.equal(run('beginSwarmGpuTimer()'),false,'skip when all slots busy');
queries[0].available=true;assert.equal(run('beginSwarmGpuTimer()'),true);run('endSwarmGpuTimer(true)');assert.equal(run('swarmGpuSnapshot().ms'),2);
run('resetSwarmGpuSamples()');queries[1].available=true;run('beginSwarmGpuTimer();endSwarmGpuTimer(true)');assert.equal(run('swarmGpuSnapshot().samples'),0,'late warm-up result excluded');
disjoint=true;assert.equal(run('beginSwarmGpuTimer()'),false);assert.equal(run('swarmGpuSnapshot().ms'),null);run('beginSwarmGpuTimer()');assert.equal(run('swarmGpuSnapshot().disjointEvents'),1);
disjoint=false;for(const q of queries)q.available=true;run('beginSwarmGpuTimer();endSwarmGpuTimer(true)');assert.equal(run('swarmGpuSnapshot().samples'),0,'invalid results discarded');queries[0].available=true;queries[0].result=4e6;run('beginSwarmGpuTimer();endSwarmGpuTimer(true)');assert.equal(run('swarmGpuSnapshot().ms'),4);
lost=true;assert.equal(run('beginSwarmGpuTimer()'),false);assert.equal(run('swarmGpuSnapshot().ms'),null);lost=false;run('beginSwarmGpuTimer();endSwarmGpuTimer(true)');assert.equal(created,8,'four new objects after restoration');
run('forgetSwarmGpuTimer()');c.gpuSwarm={...gl,getExtension:()=>{extensionCalls++;return null}};const before=extensionCalls;for(let i=0;i<10;i++)assert.equal(run('beginSwarmGpuTimer()'),false);assert.equal(extensionCalls-before,1,'cache unsupported extension');assert.equal(run('swarmGpuSnapshot().ms'),null);
console.log('GPU TIMER PASS: nonblocking, bounded, epoch/disjoint invalidation, loss/restoration, unsupported');
