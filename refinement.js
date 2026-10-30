/* Acquisition, tactile effects and seamless regolith. No extra animation loop. */
const WEAPON_KEYS=['SWP','SLC','NAM','DRN','CLR'];
const WEAPON_INFO={SWP:['Orbital sweep','RMB drag / release','An orbital lance sweeps a 660-unit path. Instantly destroys touched probes.'],SLC:['Phase incision','Hold SPACE / release','Slice 360 units through the swarm, then detonate a 155-radius arrival blast.'],NAM:['Gravitic core','Hold Q / release','Throw a core that instantly captures nearby probes, charges for 2 seconds and detonates.'],DRN:['Satellite array','Press R','Detach your drones. They orbit and spin, cutting through the surrounding swarm.'],CLR:['Channel rupture','Double LMB + hold','Charge a 40° cone up to 650 units. Release early for a shorter blast, or hold for maximum reach.']};
let clrHolding=false,clrChargeRatio=1,lastClrClick=-10,lastClrX=0,lastClrY=0,regolithArt=null;
let aftermathCursor=0;const aftermath=Array.from({length:16},()=>({life:0}));
function hasWeapon(key){return !!p?.unlocked?.[key];}

for(const key of WEAPON_KEYS)EXTRA_UPGRADES.push({id:'unlock'+key,name:WEAPON_INFO[key][0],nick:key+' / ACQUIRE',weapon:key,unlock:true,once:true,requires:()=>!hasWeapon(key),description:WEAPON_INFO[key][2],apply:()=>acquireWeapon(key)});





function addAftermath(kind,x,y,bx,by,size,color,life=.85){const q=aftermath[aftermathCursor++%16];q.kind=kind;q.x=x;q.y=y;q.bx=bx;q.by=by;q.size=size;q.color=color;q.life=q.duration=life;}

function buildRegolith(){if(regolithArt)return regolithArt;const floor=Math.floor,abs=Math.abs,min=Math.min,exp=Math.exp,n=256,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),im=g.createImageData(n,n),pixels=im.data,layers=[];for(let size=2;size<=64;size*=2){const grid=new Float32Array(size*size);for(let i=0;i<grid.length;i++)grid[i]=hash(i+size*13,size*7);layers.push({size,grid});}const craters=[];for(let i=0;i<13;i++)craters.push({x:hash(i,78)*256,y:hash(i,48)*256,r:9+hash(i,91)*25});for(let y=0;y<n;y++)for(let x=0;x<n;x++){const xx=x/(n-1)*256,yy=y/(n-1)*256;let v=0,amp=1,total=0;for(const layer of layers){const size=layer.size,grid=layer.grid,gx=xx/256*size,gy=yy/256*size,ix=floor(gx),iy=floor(gy),fx=gx-ix,fy=gy-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy),a=grid[(iy%size)*size+ix%size],b=grid[(iy%size)*size+(ix+1)%size],d=grid[((iy+1)%size)*size+ix%size],e=grid[((iy+1)%size)*size+(ix+1)%size];v+=((a+(b-a)*sx)*(1-sy)+(d+(e-d)*sx)*sy)*amp;total+=amp;amp*=.52;}let height=0;for(const crater of craters){let dx=abs(xx-crater.x),dy=abs(yy-crater.y);dx=min(dx,256-dx);dy=min(dy,256-dy);const r2=(dx*dx+dy*dy)/(crater.r*crater.r);if(r2<2.1)height+=-14*exp(-r2*2.6)+6*exp(-((r2-.85)**2)*12);}const grain=(((x%(n-1))*73856093)^((y%(n-1))*19349663))>>>0,dust=(grain&255)/255*2.5,base=101+v/total*44+height+dust,offset=(y*n+x)*4;pixels[offset]=base+5;pixels[offset+1]=base+5;pixels[offset+2]=base+1;pixels[offset+3]=255;}g.putImageData(im,0,0);regolithArt=document.createElement('canvas');regolithArt.width=regolithArt.height=768;const out=regolithArt.getContext('2d');out.imageSmoothingEnabled=true;out.drawImage(c,0,0,768,768);return regolithArt;}



function cardGlyph(key){return {BLK:'▰',SWP:'╱',SLC:'↗',NAM:'◉',DRN:'◇',CLR:'◁'}[key]||'✧';}

function installRefinement(){
 buildRegolith();
 SKILLS.find(n=>n.id==='swpControl').description='After acquiring SWP, enable periodic high-HP auto-target strikes in every run. Manual sweep remains available.';SKILLS.find(n=>n.id==='drnControl').description='After acquiring DRN, enable periodic ranged-hunter shots in every run. Manual R orbit remains available.';
 $('start').onclick=start;$('again').onclick=start;
 
 
 
 
 const arcCard=EXTRA_UPGRADES.find(u=>u.id==='pathWidth');arcCard.nick='CLR Arc';arcCard.requires=()=>clrHalfAngle()<170*Math.PI/360-1e-8;
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
}

/* start() steps from this module (formerly a wrapper layer); called in order by start(). */
function startAfterRefinement(){p.unlocked={BLK:true};p.loadoutChosen=false;p.autoSweep=p.autoDrone=p.castSweep=p.castNam=false;clrHolding=false;clrWindup=0;lastClrClick=-10;for(const q of aftermath)q.life=0;aftermathCursor=0;updateAbilityDock(.1);}

