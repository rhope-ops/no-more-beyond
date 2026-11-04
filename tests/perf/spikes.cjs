const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let clock=0;
const c={performance:{now:()=>clock},addEventListener:()=>{},setTimeout:()=>1};
vm.createContext(c);vm.runInContext(fs.readFileSync('performance.js','utf8'),c);
const run=s=>vm.runInContext(s,c);
run('resetFrameSpikes();perfFrameBegin(.01);perfDrawEnter(0)');clock=24;run('perfDrawLeave();perfFrameEnd(1,25)');
// A spike belongs to the work just completed, never the following frame's cheap work.
run('perfFrameBegin(.042);perfFrameEnd(1,1)');
let r=run('frameSpikeSnapshot()');assert.equal(r.records[0].phase,'drawCataclysm');assert.equal(r.records[0].phaseMs,24);assert.equal(r.records[0].drawMs,25);
run('perfFrameBegin(.042);perfFrameEnd(25,1)');r=run('frameSpikeSnapshot()');assert.equal(r.records[1].phase,'none');
run('perfFrameBegin(.042);perfFrameEnd(1,1)');r=run('frameSpikeSnapshot()');assert.equal(r.records[2].phase,'sim');
run('for(let i=0;i<400;i++){perfFrameBegin(.042);perfFrameEnd(1,1);}');r=run('frameSpikeSnapshot(128)');assert.equal(r.retained,128);assert.equal(r.records.length,128);assert.equal(r.overwritten,r.total-128);
const arrays=run('[perfSpikeRaw,perfSpikeSim,perfSpikeDraw,perfSpikeTopMs,perfSpikeTop,perfSpikeKind,perfPhaseMs,perfPhaseMean]');
run('for(let i=0;i<400;i++){perfFrameBegin(.042);perfFrameEnd(1,1);}');const again=run('[perfSpikeRaw,perfSpikeSim,perfSpikeDraw,perfSpikeTopMs,perfSpikeTop,perfSpikeKind,perfPhaseMs,perfPhaseMean]');arrays.forEach((a,i)=>assert.equal(a,again[i]));
run('resetFrameSpikes();perfFrameBegin(.5);perfFrameEnd(1,1)');assert.equal(run('frameSpikeSnapshot().total'),0);
run('perfFrameBegin(.5,false);perfFrameEnd(30,30);perfFrameBegin(.5);perfFrameEnd(1,1)');assert.equal(run('frameSpikeSnapshot().total'),0);
run('resetFrameSpikes();perfFrameBegin(.01);perfFrameEnd(1,35);perfFrameBegin(.04)');r=run('frameSpikeSnapshot()');assert.equal(r.records[0].phase,'draw');assert.equal(r.records[0].phaseMs,35);
console.log('SPIKES PASS: preceding-frame attribution, sim/draw/none, wrap, stable storage, reset/pause');
