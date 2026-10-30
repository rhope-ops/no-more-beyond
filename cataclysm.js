/* One cached aura, one cached planet, fixed-size finale: no mass particle allocation. */
function absorbExperience(value){
 // Steps run in the order the former wrapper layers ran.
 absorbExperienceBase(value);
 absorbExperienceAfterRing(value);
}

let runClock=0,storedExperience=0,watcherDefeated=false,finaleTime=0,finaleKills=0,finaleXP=0,finaleStage=0,finaleComplete=false,energyHalo=null,planetArt=null,swarmPlanetArt=null,starArt=null;const radiantFrames=[];
function roundElapsed(){return Math.max(runClock,time)}
function resetRound(){signalPulse=0;runClock=storedExperience=finaleTime=finaleKills=finaleXP=finaleStage=giantCount=0;finaleComplete=false;watcherDefeated=false;buildEnergyArt();$('energy-label').textContent='STORED ENERGY / 0';hudText('dps-tier','BASE');$('hud').classList.remove('hidden');$('foot').classList.remove('hidden')}
function absorbExperienceBase(value){if(Number.isFinite(value)&&value>0){storedExperience+=value;pulseSignal()}}

function dpsTier(value){let result=GAME.dpsTiers[0];for(const tier of GAME.dpsTiers)if(value>=tier.at)result=tier;return result}
const DPS_UNITS=['','k','M','G','T','P','E'],DPS_FORMAT=[new Intl.NumberFormat(undefined,{maximumFractionDigits:0}),new Intl.NumberFormat(undefined,{maximumFractionDigits:2})];
function formatDps(value){let tier=0;while(value>=1000&&tier<DPS_UNITS.length-1){value/=1000;tier++}return DPS_FORMAT[tier?1:0].format(value)+DPS_UNITS[tier]}



function buildEnergyArt(){if(energyHalo)return;energyHalo=document.createElement('canvas');energyHalo.width=energyHalo.height=192;let g=energyHalo.getContext('2d'),v=g.createRadialGradient(96,96,0,96,96,96);v.addColorStop(0,'#f3ffff');v.addColorStop(.07,'#ceffffee');v.addColorStop(.25,'#56cbff88');v.addColorStop(.6,'#317ad92a');v.addColorStop(1,'#2068ce00');g.fillStyle=v;g.fillRect(0,0,192,192);swarmPlanetArt=document.createElement('canvas');swarmPlanetArt.width=swarmPlanetArt.height=512;planetArt=document.createElement('canvas');planetArt.width=planetArt.height=512;g=planetArt.getContext('2d');g.save();g.beginPath();g.arc(256,256,245,0,Math.PI*2);g.clip();v=g.createRadialGradient(165,130,0,280,280,320);v.addColorStop(0,'#3b3f4d');v.addColorStop(.5,'#22242f');v.addColorStop(1,'#03050b');g.fillStyle=v;g.fillRect(0,0,512,512);for(let i=0;i<100;i++){let x=hash(i,2)*512,y=hash(i,7)*512,r=8+hash(i,5)*30;g.fillStyle=i%2?'#161925':'#30313a';g.beginPath();for(let k=0;k<5;k++)g.lineTo(x+Math.cos(k*1.256)*r,y+Math.sin(k*1.256)*r);g.closePath();g.fill()}for(let i=0;i<20;i++){let x=hash(i,11)*512,y=hash(i,12)*512;g.beginPath();g.moveTo(x,y);for(let k=0;k<6;k++){x+=hash(i,k)*45-12;y+=hash(k,i)*30-8;g.lineTo(x,y)}g.strokeStyle='#7a3527';g.lineWidth=5;g.stroke();g.strokeStyle='#f08e42';g.lineWidth=1;g.stroke()}g.restore();g.strokeStyle='#6e9aab66';g.lineWidth=4;g.beginPath();g.arc(256,256,246,0,Math.PI*2);g.stroke();starArt=document.createElement('canvas');starArt.width=1280;starArt.height=800;g=starArt.getContext('2d');g.fillStyle='#02050c';g.fillRect(0,0,1280,800);for(let i=0;i<140;i++){g.globalAlpha=.2+hash(i,18)*.7;g.fillStyle=i%7?'#c1d7df':'#719cde';g.fillRect(hash(i,9)*1280,hash(i,10)*800,i%9?1:2,i%9?1:2)}g.globalAlpha=1;buildPlanetShards()}
function buildRadiantFrames(){if(radiantFrames.length||!machineFrames.length)return;for(const source of machineFrames){let c=document.createElement('canvas');c.width=source.width;c.height=source.height;let g=c.getContext('2d');g.drawImage(source,0,0);g.globalCompositeOperation='source-atop';g.fillStyle='#b7faff';g.fillRect(0,0,c.width,c.height);radiantFrames.push(c)}}
function drawEnergyAura(){let strength=energyStrength();if(strength<=0)return;const radius=(12+strength*40+Math.min(50,Math.log10(1+peakDps/GAME.camera.peakDps)*25))/cameraZoom;ctx.save();ctx.globalAlpha=Math.min(.95,strength*.85);ctx.drawImage(energyHalo,-radius,-5-radius,radius*2,radius*2);ctx.restore()}
function drawRadiantBody(index){let strength=energyStrength();if(strength<=0)return;ctx.save();ctx.globalAlpha=strength*.65;ctx.drawImage(radiantFrames[index],-38,-64);ctx.restore()}


function cachePlanetSwarm(){let g=swarmPlanetArt.getContext('2d'),reach=700;g.clearRect(0,0,512,512);for(const e of enemies){let x=.866*((e.x-p.x)-(e.y-p.y)),y=.5*((e.x-p.x)+(e.y-p.y));reach=Math.max(reach,Math.hypot(x,y))}let scale=225/reach;g.save();g.beginPath();g.arc(256,256,240,0,Math.PI*2);g.clip();g.fillStyle='#c1e2df';for(const e of enemies)if(e.hp>0){let x=.866*((e.x-p.x)-(e.y-p.y)),y=.5*((e.x-p.x)+(e.y-p.y));g.fillRect(256+x*scale,256+y*scale,1,1)}g.restore()}
function drawBrokenPlanet(cx,cy,size,burst){ctx.save();ctx.globalAlpha=Math.max(0,1-burst/6);const push=Math.pow(burst,1.15)*100,scale=size/512;for(let i=0;i<12;i++){let a=i*Math.PI/6,mid=a+Math.PI/12,c=planetShards[i];ctx.save();ctx.translate(cx+Math.cos(mid)*push,cy+Math.sin(mid)*push*.8+burst*burst*8);ctx.rotate((i%2?1:-1)*burst*.09);ctx.drawImage(c,-c.anchorX*scale,-c.anchorY*scale,c.width*scale,c.height*scale);ctx.restore()}ctx.restore()}
