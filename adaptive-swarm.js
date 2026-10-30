/* v31 / Adaptive Swarm. Observe real combat, never inject a hidden test population. */
const SWARM_DENSITY={capacity:60000,standard:45000,minimum:10000,step:2500,windowSeconds:5,growSeconds:20,recoverySeconds:30};
const swarmFrameBins=new Uint32Array(129),swarmNormalBins=new Uint32Array(129);
const swarmGovernor={mode:'auto',ceiling:60000,clock:0,window:0,frames:0,cpu:0,cpuMax:0,slow:0,good:0,bad:0,lastLower:-Infinity,warmup:2,cosmeticsTried:false,p95:0,meanCPU:0,status:'LEARNING FROM COMBAT',peakPopulation:0,low:45000,high:45000,modes:1};
function swarmModeName(mode=swarmGovernor.mode){return mode==='extended'?'Extended':mode==='standard'?'Standard':'Auto';}
function clearSwarmWindow(){swarmFrameBins.fill(0);swarmNormalBins.fill(0);swarmGovernor.normalFrames=swarmGovernor.normalSeconds=swarmGovernor.normalCPU=swarmGovernor.normalMax=swarmGovernor.normalSlow=0;swarmGovernor.window=swarmGovernor.frames=swarmGovernor.cpu=swarmGovernor.cpuMax=swarmGovernor.slow=0;}
function pauseSwarmSampling(){clearSwarmWindow();swarmGovernor.good=swarmGovernor.bad=0;swarmGovernor.warmup=2;}
function setSwarmLimit(value){const limit=Math.max(SWARM_DENSITY.minimum,Math.min(swarmGovernor.ceiling,Math.floor(value/SWARM_DENSITY.step)*SWARM_DENSITY.step));SWARM_LIMIT=limit;swarmGovernor.low=Math.min(swarmGovernor.low,limit);swarmGovernor.high=Math.max(swarmGovernor.high,limit);return limit;}
function applySwarmMode(mode,persist=true){
 mode=['auto','standard','extended'].includes(mode)?mode:'auto';meta.settings.swarmDensity=mode;swarmGovernor.mode=mode;swarmGovernor.ceiling=mode==='standard'?45000:60000;
 // Changing preference never replaces the player, world, cooldowns or run clock.
 setSwarmLimit(mode==='extended'?60000:mode==='auto'&&state!=='menu'&&p&&(!gpuSwarm||gpuSwarm.isContextLost())?30000:45000);swarmGovernor.cosmeticsTried=false;swarmGovernor.status='LEARNING FROM COMBAT';swarmGovernor.modes|=mode==='auto'?1:mode==='standard'?2:4;pauseSwarmSampling();
 $('setting-swarm-density').value=mode;updateSwarmSetting();if(persist)saveMeta();
}
function resetAdaptiveSwarm(){swarmGovernor.clock=0;swarmGovernor.lastLower=-Infinity;swarmGovernor.peakPopulation=0;swarmGovernor.modes=0;swarmGovernor.low=60000;swarmGovernor.high=0;applySwarmMode(meta.settings.swarmDensity||'auto',false);}
function updateSwarmSetting(){
 const value=swarmModeName()+' / '+SWARM_LIMIT.toLocaleString()+' current ceiling / '+swarmGovernor.ceiling.toLocaleString()+' maximum';
 $('swarm-density-status').textContent=value;$('swarm-density-status').setAttribute('data-state',swarmGovernor.status);
}
function swarmPercentile(p,bins=swarmFrameBins,count=swarmGovernor.frames){let remaining=Math.ceil(count*p);for(let i=0;i<bins.length;i++){remaining-=bins[i];if(remaining<=0)return i;}return 128;}
function protectSwarmCosmetics(){
 signalQuiet=true;signalRecovery=0;
 if(qualityScale>.7){qualityScale=Math.max(.7,Math.round((qualityScale-.1)*100)/100);lastQualityChange=performance.now();resize();floorDirty=true;}
 swarmGovernor.cosmeticsTried=true;swarmGovernor.status='REDUCING DECORATIVE LOAD';
}
function evaluateSwarmWindow(){
 const g=swarmGovernor;g.p95=swarmPercentile(.95);g.meanCPU=g.cpu/Math.max(1,g.frames);
 const bad=g.p95>21||g.slow/g.frames>.08||g.meanCPU>18;
 const normal=g.normalFrames>=30,good=normal&&swarmPercentile(.95,swarmNormalBins,g.normalFrames)<=19&&g.normalSlow/g.normalFrames<.01&&g.normalCPU/g.normalFrames<11.5&&g.normalMax<28;
 if(bad){g.good=0;g.bad+=g.window;if(!g.cosmeticsTried){protectSwarmCosmetics();g.bad=0;}else if(g.bad>=10||g.p95>40){const old=SWARM_LIMIT;setSwarmLimit(SWARM_LIMIT-Math.max(SWARM_DENSITY.step,Math.ceil(SWARM_LIMIT*.15/SWARM_DENSITY.step)*SWARM_DENSITY.step));g.lastLower=g.clock;g.bad=0;g.status=old===SWARM_LIMIT?'MINIMUM POPULATION BUDGET':'PROTECTING FRAME RATE';}}
 else{g.bad=0;const nearBudget=enemies.length>=SWARM_LIMIT*.65&&perf.drawn>=Math.min(8000,enemies.length*.2);if(normal)g.good=good&&nearBudget?g.good+g.normalSeconds:0;
  if(good&&g.good>=SWARM_DENSITY.growSeconds&&g.clock-g.lastLower>=SWARM_DENSITY.recoverySeconds&&SWARM_LIMIT<g.ceiling){setSwarmLimit(SWARM_LIMIT+SWARM_DENSITY.step);g.good=0;g.status='EXPANDING THE SWARM';}
  else g.status=SWARM_LIMIT===g.ceiling?'AT SELECTED CEILING':g.clock-g.lastLower<30?'RECOVERING FRAME HEADROOM':good?'MEASURING HEADROOM':'HOLDING POPULATION BUDGET';
 }
 clearSwarmWindow();updateSwarmSetting();
}
function observeSwarmFrame(sim,draw,rawDt){
 const g=swarmGovernor;g.peakPopulation=Math.max(g.peakPopulation,enemies.length);
 if(state!=='play'||drop>0||developerPaused||document.hidden||!Number.isFinite(rawDt)||rawDt<=0){pauseSwarmSampling();return;}
 const span=Math.min(.5,rawDt);g.clock+=span;if(g.warmup>0){g.warmup-=span;return;}
 const cpu=sim+draw;g.frames++;g.window+=span;g.cpu+=cpu;g.cpuMax=Math.max(g.cpuMax,cpu);if(rawDt>.025)g.slow++;const bin=Math.min(128,Math.max(0,Math.ceil(rawDt*1000)));swarmFrameBins[bin]++;if(timeScale()>=.99){g.normalFrames++;g.normalSeconds+=span;g.normalCPU+=cpu;g.normalMax=Math.max(g.normalMax,cpu);if(rawDt>.025)g.normalSlow++;swarmNormalBins[bin]++;}
 if(g.window>=SWARM_DENSITY.windowSeconds)evaluateSwarmWindow();
}
function installAdaptiveSwarm(){
 GAME.swarmDensity={...SWARM_DENSITY,default:'auto',modes:['auto','standard','extended']};
 const load=loadMeta;loadMeta=function(){let raw=null;try{raw=JSON.parse(localStorage.getItem('nmb-progression-v1')||'null');}catch{}load();meta.settings.swarmDensity=['auto','standard','extended'].includes(raw?.settings?.swarmDensity)?raw.settings.swarmDensity:'auto';meta.version=31;saveMeta();};
 $('start').onclick=start;$('again').onclick=start;
 
 
 
 const panel=updatePerformancePanel;updatePerformancePanel=function(force=false){const due=force||elapsed-lastPerfPanelAt>=.25;panel(force);if(showPerf&&due)$('performance').textContent+='\nSwarm '+swarmModeName()+' / '+SWARM_LIMIT.toLocaleString()+' ceiling / '+swarmGovernor.ceiling.toLocaleString()+' maximum\n'+swarmGovernor.status+' / p95 '+swarmGovernor.p95+'ms frame time';};
 const history=recordRun;recordRun=function(...args){const already=runRecorded,earned=history(...args);if(!already&&runRecorded){const run=meta.runs.at(-1);if(run){run.swarmMode=swarmGovernor.mode;run.swarmModes=swarmGovernor.modes;run.swarmPeak=swarmGovernor.peakPopulation;run.swarmBudgetLow=swarmGovernor.low;run.swarmBudgetHigh=swarmGovernor.high;saveMeta();}}return earned;};
 document.addEventListener?.('visibilitychange',pauseSwarmSampling);addEventListener('blur',pauseSwarmSampling);addEventListener('focus',pauseSwarmSampling);
}

/* start() steps from this module (formerly a wrapper layer); called in order by start(). */
function startAfterAdaptiveSwarm(){if(state==='play')resetAdaptiveSwarm();}

/* initPressureUI() steps from this module (formerly a wrapper layer); called in order by initPressureUI(). */
function initPressureUIAfterAdaptiveSwarm(){$('open-settings').onclick=openRunSettings;$('pause-settings').onclick=openRunSettings;$('setting-swarm-density').onchange=e=>applySwarmMode(e.target.value);resetAdaptiveSwarm();}

/* recordFrame() steps from this module (formerly a wrapper layer); called in order by recordFrame(). */
function recordFrameAfterAdaptiveSwarm(sim,draw,rawDt){observeSwarmFrame(sim,draw,rawDt);}

/* openRunSettings() steps from this module (formerly a wrapper layer); called in order by openRunSettings(). */
function openRunSettingsAfterAdaptiveSwarm(){updateSwarmSetting();pauseSwarmSampling();}
