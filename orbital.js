/* One shared clock, bounded targeting (12 SWP / 6 DRN), one CLR burst. */
let clrWindup=0,clrBeam=null,clrClickAt=-10,clrClickX=0,clrClickY=0,swpAutoTimer=0,drnAutoTimer=0,swpAutoFx=0,drnAutoFx=0,swpAutoCount=0,drnAutoCount=0;
const weaponReachSteps=[1,1.15,1.4,1.8,2.5,3.5,5],clrScaleSteps=[1,1.3,1.8,2.6,3.8,5.5,8];
const autoTargets=[],swpAutoPoints=new Float64Array(24),drnAutoPoints=new Float64Array(12);
const AUTO_NODES=[
 ['swpControl','offense','SWP Control',5,0,'Unlock periodic SWP auto-fire in every run. Manual sweep remains available.',null,1,14],
 ['swpCycle','offense','SWP Cycle',5,1,'Automatic SWP cooldown −10% per rank.','swpControl',3,7],
 ['swpCore','offense','SWP Core',5,2,'Automatic SWP damage +25% per rank.','swpControl',3,7],
 ['swpLinks','utility','SWP Links',4,1,'Automatic SWP hits one more high-HP target per rank. Shared damage is divided equally.',null,3,6],
 ['drnControl','utility','DRN Control',5,0,'Unlock periodic DRN ranged-hunter shots in every run. Manual R orbit remains available.',null,1,12],
 ['drnAutoCycle','utility','Hunter Cycle',5,1,'Automatic DRN cooldown −10% per rank.','drnControl',3,6],
 ['drnAutoCore','utility','Hunter Core',5,2,'Automatic DRN damage +25% per rank.','drnControl',3,6],
 ['drnAutoLinks','utility','Hunter Links',4,2,'Automatic DRN targets one more ranged probe per rank; if none, nearest probes.',null,3,6]
];
for(const [id,branch,name,ring,lane,description,requires,max,cost] of AUTO_NODES)SKILLS.push({id,branch,name,ring,lane,description,requires,max,cost});
EXTRA_UPGRADES.push(
 {id:'autoSweep',name:'Orbital adjudication',nick:'SWP Auto',once:true,requires:()=>!p.autoSweep,description:'Unlock periodic automatic SWP strikes on the highest-HP visible probes. Damage splits equally. Keeps manual sweep.',apply:()=>{p.autoSweep=true;swpAutoTimer=.35}},
 {id:'swpAutoTempo',name:'Autonomous relay',nick:'SWP Auto Tempo',requires:()=>p.autoSweep&&p.swpAutoCooldown>3,description:'SWP auto cooldown −15% × strength; minimum base 3 seconds.',apply:t=>p.swpAutoCooldown=Math.max(3,p.swpAutoCooldown*(1-.15*t.power))},
 {id:'swpAutoPower',name:'Orbital capacitor',nick:'SWP Auto Power',requires:()=>p.autoSweep,description:'SWP auto damage budget +35% × strength.',apply:t=>p.swpAutoPower*=1+.35*t.power},
 {id:'swpAutoLinks',name:'Distributed verdict',nick:'SWP Auto Links',requires:()=>p.autoSweep&&p.swpAutoLinks<12,description:'SWP auto targets one additional high-HP probe. The same damage splits equally; 12 targets maximum.',apply:()=>p.swpAutoLinks++},
 {id:'autoDrone',name:'Hunter protocol',nick:'DRN Auto',once:true,requires:()=>!p.autoDrone,description:'Unlock fast periodic DRN hunter shots. Prioritizes visible ranged probes, or nearest probes if none. Keeps manual R orbit.',apply:()=>{p.autoDrone=true;drnAutoTimer=.2}},
 {id:'drnAutoTempo',name:'Hunter relay',nick:'DRN Auto Tempo',requires:()=>p.autoDrone&&p.drnAutoCooldown>.5,description:'DRN auto cooldown −15% × strength; minimum base 0.5 seconds.',apply:t=>p.drnAutoCooldown=Math.max(.5,p.drnAutoCooldown*(1-.15*t.power))},
 {id:'drnAutoPower',name:'Hunter capacitor',nick:'DRN Auto Power',requires:()=>p.autoDrone,description:'DRN hunter-shot damage +35% × strength.',apply:t=>p.drnAutoPower*=1+.35*t.power},
 {id:'drnAutoLinks',name:'Hunter network',nick:'DRN Auto Links',requires:()=>p.autoDrone&&p.drnAutoLinks<6,description:'DRN auto targets one additional probe per burst; maximum 6.',apply:()=>p.drnAutoLinks++}
);
function weaponStage(){const v=peakDps;return v>=1e12?6:v>=1e10?5:v>=1e8?4:v>=1e6?3:v>=1e5?2:v>=1e4?1:0}
function weaponReach(){return weaponReachSteps[weaponStage()]}
function clrScale(){return clrScaleSteps[weaponStage()]}
function resetOrbital(){clrWindup=0;clrBeam=null;clrClickAt=-10;swpAutoFx=drnAutoFx=swpAutoCount=drnAutoCount=0;autoTargets.length=0;p.autoSweep=!!rank('swpControl');p.autoDrone=!!rank('drnControl');p.swpAutoCooldown=18*(1-.1*rank('swpCycle'));p.swpAutoPower=1+.25*rank('swpCore');p.swpAutoLinks=4+rank('swpLinks');p.drnAutoCooldown=3*(1-.1*rank('drnAutoCycle'));p.drnAutoPower=1+.25*rank('drnAutoCore');p.drnAutoLinks=1+rank('drnAutoLinks');swpAutoTimer=p.autoSweep?.35:0;drnAutoTimer=p.autoDrone?.2:0}


function fireCLR(){if(state!=='play'||drop>0)return false;const q=mouseWorld(mouse.x,mouse.y),dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)||1,range=p.pathRange*overScale()*clrScale(),a={x:p.x,y:p.y},b={x:p.x+dx/d*range,y:p.y+dy/d*range},width=p.pathWidth*overScale()*clrScale();if(p.eventGate){for(const e of enemies){if(e.hp<=0||e.captured||e.emerge>0||e.type===3)continue;const x=e.x-b.x,y=e.y-b.y;if(x*x+y*y<220*220){e.x=b.x+x*.2;e.y=b.y+y*.2}}rebuildEnemyGrid()}hitSegment(a.x,a.y,b.x,b.y,width,p.pathDamage*combatScale()*overScale()*(1+weaponStage()*.5),'clr');clrBeam={a,b,width,life:.24,duration:.24};p.pathCd=p.pathCooldown;if(p.slagway)addFire(a,b,width,p.fireDuration,Math.max(32,p.sweepFire));playWeaponSound('path');return true}
function autoCooldown(kind){return kind==='swp'?Math.max(2,p.swpAutoCooldown*p.sweepCooldown/GAME.abilities.sweep.cooldown):Math.max(.25,p.drnAutoCooldown*p.drnCooldown/GAME.abilities.drone.cooldown)}
function autoVisible(e){const dx=e.x-p.x,dy=e.y-p.y,x=W/2+.866*(dx-dy)*cameraZoom,y=H/2+.5*(dx+dy)*cameraZoom;return x>=0&&x<=W&&y>=0&&y<=H}

function sweepBudget(){return GAME.abilities.sweep.autoDamage*combatScale()*overScale()*p.swpAutoPower*(rank('overclock')?1.5:1)*(p.sweepRange/GAME.abilities.sweep.range)*(p.sweepWidth/GAME.abilities.sweep.width)*weaponReach()}



function orbitalOrigin(){return{x:W/2+(W*.52-W/2)/cameraZoom,y:H/2+(18-H/2)/cameraZoom}}





function autoUpgradeDescription(u){const m=u.tier.power;if(u.id==='swpAutoTempo')return 'SWP auto cooldown −'+Math.round(15*m)+'% (minimum base 3 seconds).';if(u.id==='drnAutoTempo')return 'DRN auto cooldown −'+Math.round(15*m)+'% (minimum base 0.5 seconds).';if(u.id==='swpAutoPower'||u.id==='drnAutoPower')return (u.id==='swpAutoPower'?'SWP auto total budget':'DRN hunter-shot damage')+' +'+Math.round(35*m)+'%.';return u.description+(u.once?' SINGLE ACQUISITION.':'')}
