/* Bounded, data-driven abilities and pickups. Sound effects live in system-sfx.js. */
function cancelAim(){
 // Steps run in the order the former wrapper layers ran.
 cancelAimBase();
 cancelAimAfterConvergence();
}

let nabAim=false,nab=null,nabFx=null,nabClock=0,lastRightDown=-10,lastRightX=0,lastRightY=0,pickupNotice='',pickupNoticeUntil=0;
let nextPowerupDropAt=0,nabCastId=0;const powerups=[],powerupPool=[],powerupSprites=[];let nabOrb=null;const pullMetrics={captured:0};


function resetArsenal(){for(const q of namIntake)q.life=0;nabAim=false;nab=null;nabFx=null;lastRightDown=-10;pickupNoticeUntil=0;while(powerups.length)powerupPool.push(powerups.pop());pullMetrics.captured=0;nextPowerupDropAt=GAME.powerupPacing.firstDropAfter;buildArsenalArt();if(audioCtx)sfxReset()}
function cancelAimBase(){cancelCLR();pathAim=false;dashAim=false;nabAim=false;laser=false}











function buildArsenalArt(){if(nabOrb)return;nabOrb=document.createElement('canvas');nabOrb.width=nabOrb.height=128;let g=nabOrb.getContext('2d'),v=g.createRadialGradient(64,64,0,64,64,64);v.addColorStop(0,'#f4ffff');v.addColorStop(.16,'#b9ffff');v.addColorStop(.3,'#32aaff');v.addColorStop(.6,'#155ad577');v.addColorStop(1,'#155ad500');g.fillStyle=v;g.fillRect(0,0,128,128);for(let i=0;i<GAME.powerups.length;i++){let c=document.createElement('canvas');c.width=c.height=40;g=c.getContext('2d');g.translate(20,20);g.fillStyle='#0c1a24';g.strokeStyle=GAME.powerups[i].color;g.lineWidth=2;g.beginPath();g.moveTo(0,-14);g.lineTo(14,0);g.lineTo(0,14);g.lineTo(-14,0);g.closePath();g.fill();g.stroke();g.fillStyle=GAME.powerups[i].color;if(i===0){g.beginPath();g.arc(0,0,6,0,Math.PI*2);g.stroke();g.fillRect(-1,-2,2,4)}else if(i===1){g.fillRect(-2,-8,4,16);g.fillRect(-8,-2,16,4)}else{g.beginPath();g.moveTo(2,-10);g.lineTo(-5,2);g.lineTo(0,2);g.lineTo(-2,10);g.lineTo(7,-3);g.lineTo(2,-3);g.closePath();g.fill()}powerupSprites.push(c)}}


