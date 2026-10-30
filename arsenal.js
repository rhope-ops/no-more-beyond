/* Bounded, data-driven abilities, pickups and cached audio. */
function cancelAim(){
 // Steps run in the order the former wrapper layers ran.
 cancelAimBase();
 cancelAimAfterConvergence();
}

let nabAim=false,nab=null,nabFx=null,nabClock=0,lastRightDown=-10,lastRightX=0,lastRightY=0,pickupNotice='',pickupNoticeUntil=0;
let nextPowerupDropAt=0,nabCastId=0;const powerups=[],powerupPool=[],powerupSprites=[],soundBank=new Map();let audioMaster=null,nabOrb=null;const audioVoices=[],audioLast=new Map();const pullMetrics={captured:0};

function timeScale(){return dashAim||nabAim||pathAim?GAME.shared.chrono.scale:1}
function resetArsenal(){for(const q of namIntake)q.life=0;nabAim=false;nab=null;nabFx=null;lastRightDown=-10;pickupNoticeUntil=0;while(powerups.length)powerupPool.push(powerups.pop());pullMetrics.captured=0;nextPowerupDropAt=GAME.powerupPacing.firstDropAfter;buildArsenalArt();if(audioCtx){clearAudioVoices();warmSounds()}}
function cancelAimBase(){cancelCLR();pathAim=false;dashAim=false;nabAim=false;laser=false}











function buildArsenalArt(){if(nabOrb)return;nabOrb=document.createElement('canvas');nabOrb.width=nabOrb.height=128;let g=nabOrb.getContext('2d'),v=g.createRadialGradient(64,64,0,64,64,64);v.addColorStop(0,'#f4ffff');v.addColorStop(.16,'#b9ffff');v.addColorStop(.3,'#32aaff');v.addColorStop(.6,'#155ad577');v.addColorStop(1,'#155ad500');g.fillStyle=v;g.fillRect(0,0,128,128);for(let i=0;i<GAME.powerups.length;i++){let c=document.createElement('canvas');c.width=c.height=40;g=c.getContext('2d');g.translate(20,20);g.fillStyle='#0c1a24';g.strokeStyle=GAME.powerups[i].color;g.lineWidth=2;g.beginPath();g.moveTo(0,-14);g.lineTo(14,0);g.lineTo(0,14);g.lineTo(-14,0);g.closePath();g.fill();g.stroke();g.fillStyle=GAME.powerups[i].color;if(i===0){g.beginPath();g.arc(0,0,6,0,Math.PI*2);g.stroke();g.fillRect(-1,-2,2,4)}else if(i===1){g.fillRect(-2,-8,4,16);g.fillRect(-8,-2,16,4)}else{g.beginPath();g.moveTo(2,-10);g.lineTo(-5,2);g.lineTo(0,2);g.lineTo(-2,10);g.lineTo(7,-3);g.lineTo(2,-3);g.closePath();g.fill()}powerupSprites.push(c)}}

function warmSounds(){if(!audioMaster){audioMaster=audioCtx.createGain();audioMaster.gain.value=.6;let limiter=audioCtx.createDynamicsCompressor();limiter.threshold.value=-15;limiter.knee.value=18;limiter.ratio.value=8;limiter.attack.value=.002;limiter.release.value=.14;audioMaster.connect(limiter);limiter.connect(audioCtx.destination)}for(const n of ['block','sweep','slice','path','nabThrow','nabLand','nabBoom','pickup','impact','hurt','spire','drnLaunch','drnBeam','landing'])if(!soundBank.has(n))soundBank.set(n,synthesizeSound(n))}
function synthesizeSound(name){let duration={block:.17,sweep:1.25,slice:.7,nabThrow:.5,nabLand:.7,nabBoom:1.45,pickup:.22,path:.8,impact:1.1,hurt:.24,spire:.65,drnLaunch:.55,drnBeam:.12,landing:1.7}[name],rate=audioCtx.sampleRate,buffer=audioCtx.createBuffer(1,Math.ceil(rate*duration),rate),data=buffer.getChannelData(0),low=0,mid=0,seed=781;for(let i=0;i<data.length;i++){let t=i/rate,u=t/duration;seed=(seed*1664525+1013904223)>>>0;let n=seed/2147483648-1;low=low*.91+n*.09;let v=0;if(name==='block'){mid=mid*.58+n*.42;const body=Math.sin(2*Math.PI*(178*t-45*t*t))*.38+Math.sin(2*Math.PI*(356*t-90*t*t))*.09;v=body*Math.exp(-t*44)+(mid-low)*.8*Math.exp(-t*55)+Math.sin(2*Math.PI*106*t)*.15*Math.exp(-t*55)+n*.04*Math.exp(-t*250)}else if(name==='sweep'){v=Math.sin(2*Math.PI*(62*t-15*t*t))*.55*Math.exp(-t*2.9)+low*2*Math.exp(-t*3)+Math.sin(2*Math.PI*900*t/(1+t*12))*.12*Math.exp(-t*7)}else if(name==='slice'){v=Math.sin(2*Math.PI*(90*t-44*t*t))*.65*Math.exp(-t*6)+low*2.2*Math.exp(-t*7)+n*.15*Math.exp(-t*50)}else if(name==='drnBeam'){v=(Math.sin(2*Math.PI*(720*t-900*t*t))*.16+low*.35)*Math.exp(-t*40)}else if(name==='drnLaunch'){v=(Math.sin(2*Math.PI*(160*t+220*t*t))*.3+low*.5)*Math.sin(Math.PI*u)}else if(name==='landing'){v=(Math.sin(2*Math.PI*(38*t-5*t*t))*.8+low*3+n*.15*Math.exp(-t*35))*Math.exp(-t*2.8)}else if(name==='path'){v=(Math.sin(2*Math.PI*(72*t-18*t*t))*.55+low*1.3)*Math.exp(-t*4)+Math.sin(2*Math.PI*144*t)*.12*Math.exp(-t*7)}else if(name==='impact'||name==='spire'){v=(Math.sin(2*Math.PI*(name==='impact'?39:57)*t)*.65+low*2.1)*Math.exp(-t*(name==='impact'?4:7))}else if(name==='hurt'){v=(Math.sin(2*Math.PI*78*t)*.4+n*.25)*Math.exp(-t*16)}else if(name==='nabThrow'){v=Math.sin(2*Math.PI*(340*t+620*t*t))*.3*Math.sin(Math.PI*u)+Math.sin(2*Math.PI*82*t)*.35*Math.exp(-t*7)+low*.8*Math.exp(-t*8)}else if(name==='nabLand'){v=(Math.sin(2*Math.PI*47*t)*.48+Math.sin(2*Math.PI*94*t)*.2+low*.9)*Math.exp(-t*4)}else if(name==='nabBoom'){v=Math.sin(2*Math.PI*(51*t-10*t*t))*.7*Math.exp(-t*2.2)+low*2.7*Math.exp(-t*3)+n*.22*Math.exp(-t*28)}else{v=Math.sin(2*Math.PI*(500*t+800*t*t))*.25*Math.sin(Math.PI*u)}data[i]=Math.tanh(v)*Math.min(1,t*1200)*Math.min(1,(duration-t)*80)}return buffer}
function releaseAudioVoice(v,stop=false){if(v.done)return;v.done=true;if(stop){try{v.src.stop()}catch{}}v.src.disconnect();let i=audioVoices.indexOf(v);if(i>=0)audioVoices.splice(i,1)}
function clearAudioVoices(){while(audioVoices.length)releaseAudioVoice(audioVoices[audioVoices.length-1],true);audioLast.clear()}

