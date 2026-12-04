/* SAVES system: live behavior consolidated from layered legacy files.
   Functions named X__Module are former wrapper layers, called in their original nesting order by X. */
function recordRun(win,retired=false){if(runRecorded)return 0;runRecorded=true;const base=Math.min(GAME.progression.echoKillCap??Infinity,Math.floor(kills/GAME.progression.killsPerEcho))+Math.floor(roundElapsed()/GAME.progression.secondsPerEcho)+(win?GAME.progression.victoryBonus:0),earned=Math.floor(base*(1+GAME.progression.legacyEchoBonus.memory*(runSkillRanks.memory||0)+GAME.progression.legacyEchoBonus.salvage*(runSkillRanks.salvage||0)));meta.echoes+=earned;meta.lifetimeKills=lifetimeKills()+kills;meta.runs.push({date:new Date().toISOString(),kills,seconds:Math.floor(roundElapsed()),level,win:!!win,retired,earned,skills:{...runSkillRanks},mutations:runMutations.slice(-GAME.progression.mutationHistoryLimit)});if(meta.runs.length>GAME.progression.historyLimit)meta.runs.shift();saveMeta();
 if(runRecorded){const run=meta.runs.at(-1);if(run){run.swarmMode=swarmGovernor.mode;run.swarmModes=swarmGovernor.modes;run.swarmPeak=swarmGovernor.peakPopulation;run.swarmBudgetLow=swarmGovernor.low;run.swarmBudgetHigh=swarmGovernor.high;saveMeta();}}return earned;}

let ringLegacySkills=[]; // the pre-v26 skill list, captured at install so old saves can be refunded
// Keep the compatibility snapshots and writes in their historical order. In
// particular, schema-26 investment must be refunded by Memory, never twice.
function readProgressionSnapshot(){try{return JSON.parse(localStorage.getItem('nmb-progression-v1')||'null');}catch{return null;}}
function loadMeta(){
 // One read before any write; each migration step below reads the same snapshot, in the order kept above.
 const previous=readProgressionSnapshot(),designSnapshot=previous,swarmSnapshot=previous,memorySnapshot=previous,audioSnapshot=previous;
 // The innermost load alone marks read/parse failures as unavailable.
 try{let v=JSON.parse(localStorage.getItem('nmb-progression-v1')||'null');if(v&&typeof v==='object'){meta.echoes=Math.max(0,Math.min(1e9,Math.floor(Number(v.echoes)||0)));for(const n of SKILLS)meta.skills[n.id]=Math.max(0,Math.min(n.max,Math.floor(Number(v.skills?.[n.id])||0)));meta.runs=Array.isArray(v.runs)?v.runs.filter(r=>r&&Number.isFinite(r.kills)&&Number.isFinite(r.seconds)&&Number.isFinite(r.level)).slice(-GAME.progression.historyLimit):[];if(Number.isFinite(v.lifetimeKills))meta.lifetimeKills=Math.max(0,Math.floor(v.lifetimeKills));meta.settings.deferUpgrades=v.settings?.deferUpgrades===true;meta.settings.sound=v.settings?.sound!==false;meta.settings.shake=v.settings?.shake!==false;meta.settings.flourishes=v.settings?.flourishes!==false}}catch{saveAvailable=false}
 // Legacy pre-Ring refund precedes audio and Memory migration.
 if(previous&&previous.treeSchema!==26&&previous.treeSchema!==30&&previous.treeSchema!==33&&previous.treeSchema!==34){let refund=0;for(const n of ringLegacySkills){const ranks=Math.min(n.max,Math.max(0,previous.skills?.[n.id]||0));for(let i=0;i<ranks;i++)refund+=(n.cost??3+n.ring*3)+i*2;}meta.echoes+=refund;meta.skills={};meta.treeSchema=26;meta.version=28;meta.refundNotice=refund;saveMeta();}else{meta.treeSchema=26;meta.version=28;}meta.settings.musicVolume=previous?.settings?.musicVolume??.65;meta.settings.effectsVolume=previous?.settings?.effectsVolume??.8;meta.settings.shadows=previous?.settings?.shadows!==false;
 meta.settings.swpHoldRelease=audioSnapshot?.settings?.swpHoldRelease===true;
 meta.settings.upgradeKey=audioSnapshot?.settings?.upgradeKey||'KeyC';
 if(!audioSnapshot?.settings?.v28Audio){if(audioSnapshot?.settings?.musicVolume===undefined||audioSnapshot.settings.musicVolume===.65)meta.settings.musicVolume=.8;if(audioSnapshot?.settings?.effectsVolume===undefined||audioSnapshot.settings.effectsVolume===.8)meta.settings.effectsVolume=.55;meta.settings.v28Audio=true;}
 meta.version=28;
 if(memorySnapshot?.treeSchema===26){const refund=memoryInvested(memory_previous,memorySnapshot.skills);meta.echoes+=refund;meta.skills={};meta.memoryNotice='MEMORY RESTRUCTURED / '+refund.toLocaleString()+' ECHOES RETURNED';}else meta.memoryNotice=memorySnapshot?.memoryNotice||'';
 meta.treeSchema=30;meta.version=30;saveMeta();
 meta.settings.swarmDensity=['auto','standard','extended'].includes(swarmSnapshot?.settings?.swarmDensity)?swarmSnapshot.settings.swarmDensity:'auto';meta.version=31;saveMeta();
 if(designSnapshot?.designSchema!==33&&designSnapshot?.designSchema!==34){if(designSnapshot?.treeSchema!==26)meta.echoes+=memoryInvested(design_originalNodes,designSnapshot?.skills||{});meta.skills={};meta.memoryNotice=designSnapshot?'PYRAMIDS REBUILT / OLD NODE INVESTMENT REFUNDED':'';}
 meta.designSchema=33;meta.treeSchema=33;meta.version=33;
 // T25 (design.md §9 T24, D19): every v33 node, weapon and utility, is refunded in full and the tree starts empty.
 if(designSnapshot?.designSchema===33){const refund=memoryInvested(PYRAMID_V33.map(([id,cost,max])=>({id,cost,max})),designSnapshot.skills||{});meta.echoes+=refund;meta.skills={};meta.memoryNotice='TREES REBUILT / '+refund.toLocaleString()+' ECHOES RETURNED';}
 meta.designSchema=34;meta.treeSchema=34;meta.version=34;saveMeta();
}
function memoryStatus(){$('tree-refund').textContent=(meta.memoryNotice?meta.memoryNotice+' / ':'')+SKILLS.filter(n=>rank(n.id)>0).length+' / '+SKILLS.length+' INTEGRATED · '+memoryInvested(SKILLS,meta.skills)+' ECHOES INVESTED';}

function levelUp(){bankLevels();if(!meta.settings.deferUpgrades)openBank();}
function finish(win){
 if(state==='end')return;settleSiegeDeaths(Infinity);finishRelic(win);$('endtitle').innerHTML='NO MORE<br><span>BEYOND.</span>';const last=meta.runs.at(-1);if(last){last.bosses=siegeBossKills;last.breaches=siegeBreachBirths;saveMeta();}
 const seconds=Math.max(1,roundElapsed()),order=[0,1,2,3,4,5,7].sort((a,b)=>weaponTotals[b]-weaponTotals[a]);
 $('summary').innerHTML+='<div class="result-extra"><span>'+siegeBossKills+' BOSSES ELIMINATED</span><span>'+siegeBreachBirths.toLocaleString()+' WALL BREACHES</span></div><section class="result-ledger"><header><b>ARSENAL / DAMAGE</b><span>AVG DPS</span><span>TOTAL</span></header>'+order.filter(i=>weaponTotals[i]>0||hasWeapon(ledgerNames[i])).map((i,n)=>'<div><b><small>'+String(n+1).padStart(2,'0')+'</small> '+ledgerNames[i]+'</b><span>'+formatDps(weaponTotals[i]/seconds)+'</span><strong>'+formatDps(weaponTotals[i])+'</strong></div>').join('')+'</section>';
 $('weapon-ledger').classList.add('hidden');ledgerVisible=false;
}

function saveMeta(){try{localStorage.setItem('nmb-progression-v1',JSON.stringify(meta));saveAvailable=true}catch{saveAvailable=false}updateMetaStatus()}

// Kills across every run. History keeps only the last GAME.progression.historyLimit runs, so the total is stored on
// its own (meta.lifetimeKills, from v62); older saves start from the sum of the runs they still hold.
function lifetimeKills(){return Number.isFinite(meta.lifetimeKills)?meta.lifetimeKills:meta.runs.reduce((s,r)=>s+(r.kills||0),0)}
// Start screen readouts: Echo balance, schema nodes affordable now (lowest-cost valid path, as the Schemas screen
// integrates it), and lifetime kills.
function nodesWithinGrasp(){if(typeof memoryPath!=='function'||typeof SKILLS==='undefined')return 0;let n=0;
 for(const q of SKILLS){if(rank(q.id)>=q.max)continue;const path=memoryPath(q);if(path.length&&path.reduce((s,x)=>s+skillCost(x),0)<=meta.echoes)n++;}return n}
function updateMetaStatus(){if(typeof $!=='function')return;const echo=$('echo-balance');if(echo)echo.textContent=meta.echoes.toLocaleString('en-US');
 const grasp=$('menu-grasp');if(grasp)grasp.textContent=nodesWithinGrasp().toLocaleString('en-US');
 const gone=$('menu-eliminated');if(gone)gone.textContent=lifetimeKills().toLocaleString('en-US');}
