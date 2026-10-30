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






function drawLandingGround(){if(drop<=0&&impact<=0)return;ctx.save();if(drop>0){if(drop<.65){ctx.globalAlpha=Math.min(.5,(.65-drop)*2);ctx.strokeStyle='#9ae8ff';ctx.lineWidth=1;ctx.beginPath();ctx.arc(p.x,p.y,28+drop*90,0,Math.PI*2);ctx.stroke()}}else{const t=1-impact;ctx.globalAlpha=impact*.7;ctx.drawImage(landingScorch,p.x-100,p.y-100,200,200);ctx.strokeStyle='#c8f7ff';ctx.lineWidth=4*impact;ctx.beginPath();ctx.arc(p.x,p.y,24+t*290,0,Math.PI*2);ctx.stroke();for(let i=0;i<(signalQuiet?3:8);i++){let a=i*Math.PI/4,r=35+t*150;ctx.globalAlpha=impact*.25;ctx.drawImage(dustSprite,p.x+Math.cos(a)*r-40,p.y+Math.sin(a)*r-40,80,80)}}ctx.restore()}




