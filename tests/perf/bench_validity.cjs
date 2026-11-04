// Synthetic rAF cadence: regress the accepted-game-frame / browser-rAF mismatch.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c={performance:{now:()=>0},addEventListener:()=>{},setTimeout:()=>1};
vm.createContext(c);
vm.runInContext(fs.readFileSync('performance.js','utf8'),c);
const bench=fs.readFileSync('bench.js','utf8');
vm.runInContext(bench.slice(bench.indexOf('  function percentile('),bench.indexOf('  function setup(s) {')),c);
const run=s=>vm.runInContext(s,c);
run(`resetFrameSpikes();perfSpikes.externalClock=true;
 for(let i=0;i<144;i++){
   if(i%2===0){perfFrameBegin(2/72);perfFrameEnd(1,1);}
   perfSpikeInterval(1000/72);
 }`);
assert.equal(run('frameSpikeSnapshot().total'),0,'72 Hz rAF must not report accepted 36 Hz game frames as spikes');
run('perfSpikeInterval(500);perfFrameBegin(.5);perfFrameEnd(1,1)');
assert.equal(run('frameSpikeSnapshot().total'),1,'stall counted once, never counted again by accepted clock');
assert.equal(run('frameSpikeSnapshot().clock'),'browser-rAF');
run('perfSpikeInterval(40,{ready:true,previousSim:25,previousDraw:1,previousTop:-1,previousTopMs:1})');
assert.equal(run('frameSpikeSnapshot().records.at(-1).phase'),'sim','bench attributes the preceding callback CPU sample');
const stats=(frames,q=false,focus=false,bakes=0)=>run(`frameStats(${JSON.stringify(frames)},${q},${focus},${bakes})`);
const stable=Array(100).fill(7);
assert.equal(run('frameStats(Array(100).fill(7),false,false,0,500).valid'),false,'queued rAF timestamps must not mask wall-clock stalls');
assert.equal(stats(stable).valid,true);
assert.equal(stats([...stable,500]).valid,false);
assert.equal(stats([7,7,500]).valid,false);
assert.equal(stats([...stable,100,100,100,100,100]).valid,false,'mean/p95 gate');
assert.equal(stats(stable,true).invalidReasons[0],'quality changed');
assert.equal(stats(stable,false,true).invalidReasons[0],'hidden or blur');
assert.equal(stats(stable,false,false,1).invalidReasons[0],'terrain bakes in window');
const bins=stats([7,7,7,7,7,14,14,21,28,35]);
assert.equal(bins.refreshMs,14); // upper median, as used by the other bench percentiles
const cadence=stats([...Array(60).fill(7),...Array(30).fill(14),...Array(10).fill(21)]);
assert.equal(JSON.stringify(cadence.refreshIntervalPct),JSON.stringify({one:60,two:30,threePlus:10}));
console.log('BENCH VALIDITY PASS: cadence, 500 ms stall, mean/p95, quality, focus, bakes, rAF spikes');
