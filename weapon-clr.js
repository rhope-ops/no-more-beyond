/* CLR: the weapon's live behavior in one place (consolidated from layered legacy files).
   Path ranks and milestones come from drafting.js / GAME.paths. */
function applyPath(e){let f=pathField;if(!f||e.hp<=0||e.captured||e.emerge>0)return;let x=e.x-f.a.x,y=e.y-f.a.y,along=x*f.dx+y*f.dy,side=-x*f.dy+y*f.dx;if(along<0||along>Math.min(f.len,f.age/GAME.abilities.path.field.grow*f.len)||Math.abs(side)>f.width+e.r)return;if(e.pathHit!==f.id){e.pathHit=f.id;damageEnemy(e,f.damage,'clr',f.a.x,f.a.y);e.lastHit='path';e.hit=.12}if(e.type!==3){let sign=side===0?(e.id%2?1:-1):Math.sign(side),distance=sign*(f.width+e.r+GAME.abilities.path.field.push)-side;e.x-=f.dy*distance;e.y+=f.dx*distance;resolveRocks(e,e.r*.7)}}
function clrChargeTime(){return milestoneValue('CLR','recurrence','chargeTime',GAME.paths.baseChargeTime);}
function clrHalfAngle(){const T=GAME.swarmTuning;return Math.min(T.clrMaxAngle,T.clrAngle*p.pathWidth/GAME.abilities.path.width)*Math.PI/360;}

function designCLR(strength=1,auto=false,direction=null){
 if(auto||!hasWeapon('CLR')||state!=='play'||drop>0||p.pathCd>0)return false;
 const C=GAME.abilities.path,d=direction||clrDirection(),s=Math.max(C.minStrength,Math.min(1,strength)),range=p.pathRange*s,half=clrHalfAngle(),amount=p.pathDamage*combatScale()*(C.baseDamage+(1-C.baseDamage)*s)*castFactor(false),x=p.x,y=p.y;
 hitCone(x,y,d.x,d.y,range,half,amount,'clr');clrBeam={a:{x,y},b:{x:x+d.x*range,y:y+d.y*range},ux:d.x,uy:d.y,range,half,width:p.pathWidth,life:C.beamLife,duration:C.beamLife};p.pathCd=p.pathCooldown;
 const A=C.aftershock,repeats=p.clrMythic?C.mythicRepeats:0;for(let i=0;i<Math.min(A.limit,p.clrAftershocks||0)+repeats;i++)scheduleCast({type:'cone',x,y,ux:d.x,uy:d.y,range,half,damage:amount*(i<repeats?1:A.damage),auto:false,delay:A.delay*(i+1)});
 const L=C.pressureLance;if(s>=L.fullCharge&&designNode('clrPressureLance'))hitSegment(x,y,x+d.x*range*L.length,y+d.y*range*L.length,L.width,amount*L.damage,'clr');ringManualCast('CLR');playWeaponSound('path');return true;
}
function drawCLR(){
 if(!clrBeam)return;const b=clrBeam,t=1-b.life/b.duration,a=Math.atan2(b.uy,b.ux),r=b.range*Math.min(1,.08+t*6),z=1/cameraZoom;
 ctx.save();ctx.globalAlpha=Math.min(1,b.life*5);relicConePath(b.a.x,b.a.y,r,a,b.half);ctx.fillStyle='#127a9e22';ctx.fill();vectorStroke(()=>relicConePath(b.a.x,b.a.y,r,a,b.half),3.2,OPTICS.edge);
 ctx.beginPath();ctx.arc(b.a.x,b.a.y,r*.975,a-b.half,a+b.half);ctx.strokeStyle=OPTICS.hot;ctx.lineWidth=1.1*z;ctx.stroke();vectorTicks(b.a.x,b.a.y,r,a,b.half,6);
 // The advancing pressure front carries the energy; only three fracture traces.
 ctx.strokeStyle='#b2e6e79a';ctx.lineWidth=1.3*z;ctx.beginPath();for(let i=0;i<3;i++){const q=a+(i-1)*b.half*.58,c=Math.cos(q),s=Math.sin(q);ctx.moveTo(b.a.x+c*r*.83,b.a.y+s*r*.83);ctx.lineTo(b.a.x+c*r,b.a.y+s*r);}ctx.stroke();if(t<.17){const size=32*(1-t/.17);ctx.drawImage(relicGlow,b.a.x-size,b.a.y-size,size*2,size*2);}ctx.restore();
}
function drawCLRPreview(){
 if(!clrHolding||!p)return;const d=clrDirection(),a=Math.atan2(d.y,d.x),r=p.pathRange,half=clrHalfAngle(),t=Math.min(1,clrWindup/GAME.swarmTuning.clrCharge),z=1/cameraZoom;
 ctx.save();relicConePath(p.x,p.y,r,a,half);ctx.fillStyle='#0b526a0e';ctx.fill();vectorStroke(()=>relicConePath(p.x,p.y,r,a,half),1.5,'#80b7c0');
 if(t>0){relicConePath(p.x,p.y,r*t,a,half);ctx.fillStyle=OPTICS.fill;ctx.fill();vectorStroke(()=>relicConePath(p.x,p.y,r*t,a,half),2.3,OPTICS.hot);}
 vectorTicks(p.x,p.y,r,a,half,6);
 // Sparse square cut endpoints keep the sector readable without radial clutter.
 for(const side of [-1,1]){const q=a+side*half,x=p.x+Math.cos(q)*r,y=p.y+Math.sin(q)*r;ctx.strokeStyle=OPTICS.edge;ctx.lineWidth=z;ctx.strokeRect(x-3*z,y-3*z,6*z,6*z);}ctx.restore();
}
function drawCLRWindup(){if(!clrHolding)return;const s=screenPoint(p.x,p.y),z=1/cameraZoom,t=Math.min(1,clrWindup/GAME.swarmTuning.clrCharge),steps=Math.floor(t*12),width=132*z,left=s.x-width/2,y=s.y+30*z;ctx.save();ctx.fillStyle='#081923d9';ctx.fillRect(left-8*z,y-7*z,width+16*z,41*z);for(let i=0;i<12;i++){ctx.fillStyle=i<steps?'#c5e8dc':i===steps?'#77b4c1':'#263a43';ctx.fillRect(left+i*11*z,y,8*z,5*z);}ctx.font='600 '+11*z+'px NMB';ctx.fillStyle='#cfe4de';ctx.textAlign='left';ctx.fillText('CLR / '+String(steps).padStart(2,'0')+' : 12',left,y+22*z);ctx.textAlign='right';ctx.fillText(Math.round(p.pathRange*t)+' M',left+width,y+22*z);ctx.restore();}

function drawPathAim(){if(!pathAim)return;let a=screenPoint(p.x,p.y),q=pathTarget(),b=screenPoint(q.x,q.y);ctx.save();let dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy)||1,nx=-dy/len*p.pathWidth*overScale(),ny=dx/len*p.pathWidth*overScale(),a1=screenPoint(p.x+nx,p.y+ny),b1=screenPoint(q.x+nx,q.y+ny),a2=screenPoint(p.x-nx,p.y-ny),b2=screenPoint(q.x-nx,q.y-ny);polygon([[a1.x,a1.y],[b1.x,b1.y],[b2.x,b2.y],[a2.x,a2.y]],'#70e4d318','#a6ebd7');line(a.x,a.y,b.x,b.y,'#b8ecdc',1);ctx.fillStyle='#caf5e4';ctx.font='11px NMB';ctx.textAlign='center';ctx.fillText('RELEASE Q · CLR',b.x,b.y+24);ctx.restore()}




function hitCone(ax,ay,ux,uy,range,half,damage,kind){const c=Math.cos(half),c2=c*c,r2=range*range,list=enemies;let hits=0,removed=0;for(let j=0;j<list.length;j++){const e=list[j];if(e.hp<=0||e.captured||e.emerge>0)continue;const x=e.x-ax,y=e.y-ay,d2=x*x+y*y,dot=x*ux+y*uy;if(d2>r2||dot<0||dot*dot+1e-8<d2*c2)continue;damageEnemy(e,damage,kind,ax,ay);e.lastHit=kind;e.hit=.1;hits++;}for(const h of hives.values()){if(h.destroyed)continue;if(inCone(h.r.x,h.r.y,ax,ay,ux,uy,range+h.r.r,c2))hurtSpire(h,damage,kind);}return hits;}
function inCone(x,y,ax,ay,ux,uy,range,cos2){const dx=x-ax,dy=y-ay,d2=dx*dx+dy*dy,dot=dx*ux+dy*uy;return d2<=range*range&&dot>=0&&dot*dot+1e-8>=d2*cos2;}
function inPath(x,y){if(!pathField)return false;let f=pathField,x0=x-f.a.x,y0=y-f.a.y,along=x0*f.dx+y0*f.dy;return along>=0&&along<=f.len&&Math.abs(-x0*f.dy+y0*f.dx)<=f.width}
function pathTarget(){let q=mouseWorld(mouse.x,mouse.y),dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy),r=p.pathRange*overScale();if(d>r){q.x=p.x+dx/d*r;q.y=p.y+dy/d*r}return q}
function releaseCLR(){if(!clrHolding)return;const strength=Math.min(1,clrWindup/GAME.swarmTuning.clrCharge);clrHolding=false;clrWindup=0;if(strength>=GAME.abilities.path.minStrength&&state==='play')fireCLR(strength);}
function relicConePath(x,y,range,angle,half){ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y,Math.max(.01,range),angle-half,angle+half);ctx.closePath();}
function cancelCLR(){autoCLRMode=false;clrWindup=0;clrHolding=false;lastClrClick=-10;}
// Cone direction: toward the mouse (or the current aim if the mouse is on the pilot); automation supplies its own.
function clrDirection(){if(autoCLRMode)return autoCLRDirection;const q=mouseWorld(mouse.x,mouse.y),dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);return d>.01?{x:dx/d,y:dy/d}:{x:Math.cos(aim),y:Math.sin(aim)};}
// LMB: a second click within the double-click window and distance starts charging CLR; otherwise it records the click.
function leftWeaponDown(e){autoCLRMode=false;if(developerPaused||state!=='play'||drop>0)return;mouse.down=true;mouse.x=e.clientX;mouse.y=e.clientY;const now=Number.isFinite(e.timeStamp)?e.timeStamp/1000:elapsed,dx=e.clientX-lastClrX,dy=e.clientY-lastClrY;if(hasWeapon('CLR')&&p.pathCd<=0&&now-lastClrClick>=0&&now-lastClrClick<=GAME.abilities.path.doubleClick.window&&dx*dx+dy*dy<GAME.abilities.path.doubleClick.distance**2){clrHolding=true;clrWindup=0;lastClrClick=-10;playWeaponSound('nabThrow');}else{lastClrClick=now;lastClrX=e.clientX;lastClrY=e.clientY;}}
function fireCLR(...args){if(!p||!nvnCan('CLR')){nvnFailure=.6;return false;}const ok=designCLR(...args);if(ok)nvnPay('CLR');return ok;}
