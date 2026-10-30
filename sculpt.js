/* Fractured stone / ion optics. Cached assets, one scheduler, no per-kill effects. */
let autoBLKTarget=null,autoTargetClock=0,autoCLRMode=false,autoCLRDirection={x:1,y:0},autoCastWarmup=.5;
let spireShadow=null;
const spireArt=[],beamArt=new Map(),SPIRE_LEVELS=5;



function updateAutomaticArsenal(dt){if(!p.autoArsenal||state!=='play'||drop>0)return;autoCastWarmup=Math.max(0,autoCastWarmup-dt);if(autoCastWarmup>0||automaticBurstUsed||dashAim||nabAim||laser||pathAim||clrHolding)return;if(hasWeapon('DRN')&&p.drnCd<=0&&droneLife<=0&&deployDrone())automaticBurstUsed=true;}
function buildBeamArt(color){const c=document.createElement('canvas');c.width=192;c.height=48;const g=c.getContext('2d'),grad=g.createLinearGradient(0,0,0,48);grad.addColorStop(0,color+'00');grad.addColorStop(.28,color+'28');grad.addColorStop(.46,color+'b0');grad.addColorStop(.5,'#ffffffff');grad.addColorStop(.54,color+'b0');grad.addColorStop(.72,color+'28');grad.addColorStop(1,color+'00');g.fillStyle=grad;g.fillRect(0,0,192,48);g.globalCompositeOperation='destination-in';const ends=g.createLinearGradient(0,0,192,0);ends.addColorStop(0,'#0000');ends.addColorStop(.04,'#000');ends.addColorStop(.94,'#000');ends.addColorStop(1,'#0000');g.fillStyle=ends;g.fillRect(0,0,192,48);return c;}


function meshPolygon(g,points,color,edge){g.fillStyle=color;g.beginPath();for(const q of points)g.lineTo(q[0],q[1]);g.closePath();g.fill();if(edge){g.strokeStyle=edge;g.lineWidth=.65;g.stroke();}}
function bakeSpire(style,stage){const c=document.createElement('canvas');c.width=224;c.height=352;const g=c.getContext('2d'),open=stage/(SPIRE_LEVELS-1),r=48,h=240,levels=[0,.17,.4,.64,.84,1],widths=[1,.91,.72,.54,.36,.12],rings=[];for(let j=0;j<levels.length;j++){const points=[];for(let i=0;i<8;i++){const a=i*Math.PI/4,rad=r*widths[j]*(.84+.25*hash(i+style*9,j+14)),x=Math.cos(a)*rad,y=Math.sin(a)*rad,z=levels[j]*h+(j?hash(i+31,j+style)*13:0);points.push([112+.866*(x-y)+(i<4?1:-1)*open*(j>3?9:1),300+.5*(x+y)-z]);}rings.push(points);}const colors=['#33383c','#4d5050','#666660','#77756a','#535650','#3f4647','#282e34','#343c41'];for(let j=0;j<levels.length-1;j++){for(const i of [5,6,7,0,1,2,3,4]){const n=(i+1)%8;meshPolygon(g,[rings[j][i],rings[j][n],rings[j+1][n],rings[j+1][i]],colors[(i+style)%8],'#262e34');const a=rings[j][i],b=rings[j+1][n];g.strokeStyle='#b3ad9130';g.lineWidth=.7;g.beginPath();g.moveTo(a[0],a[1]);g.lineTo((a[0]+b[0])*.5+4,(a[1]+b[1])*.5);g.lineTo(b[0],b[1]);g.stroke();}}g.globalCompositeOperation='source-atop';for(let i=0;i<7;i++){const x=65+hash(i,style+1)*90,y=88+hash(style+9,i)*170;g.strokeStyle='#101b2580';g.lineWidth=1.3;g.beginPath();g.moveTo(x,y);g.lineTo(x-3,y+14);g.lineTo(x+4,y+22);g.lineTo(x+2,y+35);g.stroke();}g.globalCompositeOperation='source-over';/* Deep, uneven fissure recessed into the front face, with stone thickness. */const cx=112,cy=151,w=3+open*21;meshPolygon(g,[[cx-2,cy-54],[cx+w*.6,cy-43],[cx+w*.35,cy-28],[cx+w,cy-13],[cx+w*.55,cy+7],[cx+w*.7,cy+30],[cx-2,cy+46],[cx-w*.55,cy+26],[cx-w*.8,cy+13],[cx-w*.4,cy-8],[cx-w*.7,cy-31]],'#090e15');if(open>.1){meshPolygon(g,[[cx-w*.7,cy-31],[cx-w*.4,cy-8],[cx-w*.8,cy+13],[cx-w*.55,cy+26],[cx-2,cy+46],[cx-5,cy+23],[cx-w*.32,cy+5],[cx-w*.15,cy-22]],'#1e2a32');meshPolygon(g,[[cx+w*.6,cy-43],[cx+w*.35,cy-28],[cx+w,cy-13],[cx+w*.55,cy+7],[cx+w*.7,cy+30],[cx-2,cy+46],[cx+w*1.05,cy+35],[cx+w*1.3,cy+6],[cx+w*1.13,cy-20]],'#7b7a6e','#a4a08a');meshPolygon(g,[[cx-2,cy-54],[cx-19-open*6,cy-64],[cx-13-open*5,cy-22],[cx-w*.7,cy-31]],'#5e655e','#8f9689');const color=GAME.spireTypes[style].color;g.strokeStyle=color;g.lineWidth=1;g.beginPath();g.moveTo(cx-2,cy+35);g.lineTo(cx+4,cy+13);g.lineTo(cx+1,cy-8);g.stroke();}return c;}
function buildSculptAssets(){spireShadow=document.createElement('canvas');spireShadow.width=spireShadow.height=64;const shadow=spireShadow.getContext('2d'),falloff=shadow.createRadialGradient(32,32,4,32,32,32);falloff.addColorStop(0,'#0e162766');falloff.addColorStop(.6,'#10182722');falloff.addColorStop(1,'#10182700');shadow.fillStyle=falloff;shadow.fillRect(0,0,64,64);for(const color of ['#ffc187','#9cdbff','#92f2dd','#c6ecff'])beamArt.set(color,buildBeamArt(color));for(let s=0;s<5;s++){spireArt[s]=[];for(let f=0;f<SPIRE_LEVELS;f++)spireArt[s].push(bakeSpire(s,f));}/* Small singularity with an accretion rim instead of a diffuse colored ball. */const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),halo=g.createRadialGradient(64,64,4,64,64,60);halo.addColorStop(0,'#edfbff');halo.addColorStop(.08,'#c7ebff');halo.addColorStop(.14,'#3569df');halo.addColorStop(.28,'#142344dd');halo.addColorStop(.37,'#91c7ffb0');halo.addColorStop(.42,'#447fff44');halo.addColorStop(1,'#193eff00');g.fillStyle=halo;g.fillRect(0,0,128,128);g.strokeStyle='#b8dbff';g.lineWidth=1.2;for(let i=0;i<3;i++){g.beginPath();g.ellipse(64,64,22+i*5,8+i*2,i*Math.PI/3,0,Math.PI*1.65);g.stroke();}nabOrb=c;}

function drawNaturalSpires(front){const depth=p?p.x+p.y:0;for(const r of rocks){const z=spireHeight(r),h=hives.get(hiveKey(r));if(isSpentSpire(r)||h?.destroyed||(r.x+r.y>depth)!==front||!visible(r.x-z*.02,r.y-z, z+150))continue;const style=spireStyle(r).shape,age=h?.broken?time-h.brokenAt:0,phase=h?.broken?Math.min(4,Math.floor(age/.18)+1):0,art=spireArt[style]?.[phase]||spireArt[0][0],sx=r.r/48,sy=r.h/240;if(z>25)ctx.drawImage(spireShadow,r.x-r.r*1.45,r.y-r.r*1.45,r.r*2.9,r.r*2.9);ctx.save();ctx.translate(r.x,r.y);ctx.transform(.57735,-.57735,1,1,0,0);/* Ground clips the buried portion; height does not squash into an oval. */ctx.beginPath();ctx.rect(-r.r*2.3,-r.h-90,r.r*4.6,r.h+90+r.r*.35);ctx.clip();ctx.drawImage(art,-112*sx,-300*sy+(r.h-z),224*sx,352*sy);ctx.restore();if(h&&(!h.broken||age<1.1)){const f=h.broken?Math.min(1,age):Math.min(1,h.rise/3);ctx.strokeStyle='#3f4b4c';ctx.lineWidth=1;ctx.beginPath();for(let i=0;i<6;i++){const a=i*2.399,x=Math.cos(a)*r.r,y=Math.sin(a)*r.r;ctx.moveTo(r.x+x*.8,r.y+y*.8);ctx.lineTo(r.x+x*(1.3+f*.3),r.y+y*(1.3+f*.3));}ctx.stroke();}}}
function installSculpt(){
 buildSculptAssets();
 SKILLS.find(n=>n.id==='drnControl').description='Hunter damage +35% after DRN acquisition. Automatic hunter fire is already available by default.';for(const key of ['SWP','NAM','DRN'])WEAPON_INFO[key][2]='Autocasts immediately. '+WEAPON_INFO[key][2];
 $('start').onclick=start;$('again').onclick=start;
 
 for(const [id,key,label] of [['castSweep','swp','SWP Barrage'],['castNam','nam','NAM Salvo']]){const u=EXTRA_UPGRADES.find(q=>q.id===id);u.nick=label;u.name=key==='swp'?'Orbital multiplication':'Gravitic multiplication';u.description='Add simultaneous '+(key==='swp'?'sweeps':'cores')+' immediately: Common +1, Uncommon +2, Rare +3, Epic +4, Legendary +5, Mythic +6; maximum 8. Autocast is already active.';u.requires=()=>p[key==='swp'?'swpCasts':'namCasts']<8;u.apply=t=>addCasts(key,t);}
 const droneUnlock=EXTRA_UPGRADES.find(u=>u.id==='autoDrone');droneUnlock.once=false;droneUnlock.nick='DRN Hunter Count';droneUnlock.name='Hunter reinforcement';droneUnlock.description='Add one hunter target and one orbiting drone. Autocast is already active. Maximum 6 hunter targets and 8 orbiting drones.';droneUnlock.requires=()=>p.drnAutoLinks<6;droneUnlock.apply=()=>{p.drnAutoLinks=Math.min(6,p.drnAutoLinks+1);p.drnCount=Math.min(8,p.drnCount+1);};
 
 
 
 
 
 
 
 
 
 
 
 
}

/* start() steps from this module (formerly a wrapper layer); called in order by start(). */
function startAfterSculpt(){p.autoArsenal=true;autoBLKTarget=null;autoTargetClock=0;autoCLRMode=false;autoCastWarmup=.5;$('browser-fps').textContent='— FPS';}
