/* One DRN, two laser rays, 20 Hz damage, shared six-lane fire pool. */
SKILLS.push(
 {id:'drnCore',branch:'offense',name:'DRN Core',ring:4,lane:0,description:'DRN damage +20% per rank.',max:3,cost:5},
 {id:'drnOptics',branch:'offense',name:'DRN Optics',ring:4,lane:1,description:'DRN reach +12% per rank.',requires:'drnCore',max:3,cost:7},
 {id:'drnPyre',branch:'offense',name:'DRN Pyre',ring:4,lane:2,description:'DRN permanently leaves damaging fire trails. One rank.',requires:'drnOptics',max:1,cost:14},
 {id:'drnCycle',branch:'utility',name:'DRN Cycle',ring:4,lane:0,description:'DRN cooldown −8% per rank.',max:3,cost:5}
);
EXTRA_UPGRADES.push(
 {id:'drnDamage',name:'Coherent lattice',nick:'DRN Power',description:'DRN laser damage +30% × strength.',apply:t=>p.drnDamage*=1+.3*t.power},
 {id:'drnRange',name:'Satellite horizon',nick:'DRN Reach',description:'DRN laser reach +20% × strength.',requires:()=>p.drnRange<1200,apply:t=>p.drnRange=Math.min(1200,p.drnRange*(1+.2*t.power))},
 {id:'drnWidth',name:'Broad spectrum',nick:'DRN Width',description:'DRN laser width +35% × strength.',requires:()=>p.drnWidth<100,apply:t=>p.drnWidth=Math.min(100,p.drnWidth*(1+.35*t.power))},
 {id:'drnTempo',name:'Satellite relay',nick:'DRN Tempo',description:'DRN cooldown −15% × strength. Minimum 6 seconds.',requires:()=>p.drnCooldown>6,apply:t=>p.drnCooldown=Math.max(6,p.drnCooldown*(1-.15*t.power))},
 {id:'drnDuration',name:'Persistent orbit',nick:'DRN Duration',description:'DRN duration +1 second × strength. Maximum 12 seconds.',requires:()=>p.drnDuration<12,apply:t=>p.drnDuration=Math.min(12,p.drnDuration+t.power)},
 {id:'drnFire',name:'Solar tracing',nick:'DRN Fire',description:'DRN leaves burning laser trails. Further cards strengthen fire.',apply:t=>p.drnFire+=16*t.power},
 {id:'drnFireTime',name:'Solar memory',nick:'DRN Burn',description:'DRN fire lasts +1 second × strength. Maximum 10 seconds.',requires:()=>p.drnFire>0&&p.drnFireDuration<10,apply:t=>p.drnFireDuration=Math.min(10,p.drnFireDuration+t.power)}
);
let droneLife=0,droneAge=0,droneAngle=0,droneTick=0,droneFireTick=0,droneSprite=null,landingScorch=null,entryHeard=false;
const droneRays=new Float64Array(64);
function resetDrone(){entryHeard=false;const d=GAME.abilities.drone;droneLife=droneAge=droneAngle=droneTick=droneFireTick=0;p.drnDamage=d.damage*(1+.2*rank('drnCore'))*(rank('overclock')?1.5:1);p.drnRange=d.range*(1+.12*rank('drnOptics'))*(1+.04*rank('horizon'))*(rank('autonomy')?1.5:1);p.drnWidth=d.width;p.drnCooldown=d.cooldown*(1-.08*rank('drnCycle'))*(1-.04*rank('convergence'));p.drnCd=0;p.drnDuration=d.duration;p.drnFire=rank('drnPyre')?16:0;p.drnFireDuration=3;buildDroneArt()}
function deployDrone(){if(state!=='play'||drop>0||p.drnCd>0||droneLife>0)return false;droneLife=p.drnDuration;droneAge=droneAngle=droneTick=droneFireTick=0;p.drnCd=p.drnCooldown;playWeaponSound('drnLaunch');return true}




function drawLandingGround(){if(drop<=0&&impact<=0)return;ctx.save();if(drop>0){if(drop<.65){ctx.globalAlpha=Math.min(.5,(.65-drop)*2);ctx.strokeStyle='#9ae8ff';ctx.lineWidth=1;ctx.beginPath();ctx.arc(p.x,p.y,28+drop*90,0,Math.PI*2);ctx.stroke()}}else{const t=1-impact;ctx.globalAlpha=impact*.7;ctx.drawImage(landingScorch,p.x-100,p.y-100,200,200);ctx.strokeStyle='#c8f7ff';ctx.lineWidth=4*impact;ctx.beginPath();ctx.arc(p.x,p.y,24+t*290,0,Math.PI*2);ctx.stroke();for(let i=0;i<(signalQuiet?3:8);i++){let a=i*Math.PI/4,r=35+t*150;ctx.globalAlpha=impact*.25;ctx.drawImage(dustSprite,p.x+Math.cos(a)*r-40,p.y+Math.sin(a)*r-40,80,80)}}ctx.restore()}

function buildDroneArt(){if(droneSprite)return;droneSprite=document.createElement('canvas');droneSprite.width=droneSprite.height=80;let g=droneSprite.getContext('2d');g.translate(40,40);for(let i=0;i<4;i++){g.save();g.rotate(i*Math.PI/2);g.fillStyle='#516e78';g.fillRect(10,-4,21,8);g.fillStyle='#bcddd6';g.fillRect(24,-7,7,14);g.fillStyle='#75f8df';g.fillRect(30,-3,4,6);g.restore()}g.fillStyle='#152c36';g.strokeStyle='#a8ded7';g.lineWidth=2;g.beginPath();g.moveTo(0,-15);g.lineTo(15,0);g.lineTo(0,15);g.lineTo(-15,0);g.closePath();g.fill();g.stroke();g.fillStyle='#b9fff4';g.fillRect(-4,-4,8,8);landingScorch=document.createElement('canvas');landingScorch.width=landingScorch.height=200;g=landingScorch.getContext('2d');g.translate(100,100);g.fillStyle='#07070ae0';g.beginPath();for(let i=0;i<16;i++){let a=i*Math.PI/8,r=35+hash(i,91)*12;g.lineTo(Math.cos(a)*r,Math.sin(a)*r)}g.closePath();g.fill();for(let i=0;i<12;i++){let a=i*2.399;g.strokeStyle=i%3?'#492b26':'#b46738';g.lineWidth=i%3?2:1;g.beginPath();g.moveTo(Math.cos(a)*24,Math.sin(a)*24);g.lineTo(Math.cos(a+.1)*55,Math.sin(a+.1)*55);g.lineTo(Math.cos(a)*90,Math.sin(a)*90);g.stroke()}}

function droneDescription(u){const m=u.tier.power;if(u.id==='drnDamage')return 'DRN laser damage +'+Math.round(30*m)+'%.';if(u.id==='drnRange')return 'DRN reach +'+Math.round(20*m)+'% (maximum 350). ';if(u.id==='drnWidth')return 'DRN hunter beam +1° per side (maximum 12°); laser wall thickness +1.';if(u.id==='drnTempo')return 'DRN cooldown −'+Math.round(15*m)+'% (minimum 6 seconds).';if(u.id==='drnDuration')return 'DRN uptime +'+m.toFixed(1)+' seconds (maximum 12 seconds).';if(u.id==='drnFireTime')return 'DRN fire duration +'+m.toFixed(1)+' seconds (maximum 10 seconds).';return p.drnFire?'DRN fire +'+formatDps(16*m*combatScale())+' damage/second at current power.':'DRN lasers leave '+p.drnFireDuration+' seconds of fire, dealing '+formatDps(16*m*combatScale())+' damage/second at current power.'}
