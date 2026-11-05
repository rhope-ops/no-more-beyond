/* CLR: the weapon's live behavior in one place (consolidated from layered legacy files).
   Path ranks and milestones come from drafting.js / GAME.paths. */
function applyPath(e){let f=pathField;if(!f||e.hp<=0||e.captured||e.emerge>0)return;let x=e.x-f.a.x,y=e.y-f.a.y,along=x*f.dx+y*f.dy,side=-x*f.dy+y*f.dx;if(along<0||along>Math.min(f.len,f.age/GAME.abilities.path.field.grow*f.len)||Math.abs(side)>f.width+e.r)return;if(e.pathHit!==f.id){e.pathHit=f.id;damageEnemy(e,f.damage,'clr',f.a.x,f.a.y);e.lastHit='path';e.hit=.12}if(e.type!==3){let sign=side===0?(e.id%2?1:-1):Math.sign(side),distance=sign*(f.width+e.r+GAME.abilities.path.field.push)-side;e.x-=f.dy*distance;e.y+=f.dx*distance;resolveRocks(e,e.r*.7)}}
function clrChargeTime(){return milestoneValue('CLR','recurrence','chargeTime',GAME.paths.baseChargeTime);}
function clrHalfAngle(){const T=GAME.swarmTuning;return Math.min(T.clrMaxAngle,T.clrAngle*p.pathWidth/GAME.abilities.path.width)*Math.PI/360;}

function designCLR(strength=1,auto=false,direction=null){
 if(auto||!hasWeapon('CLR')||state!=='play'||drop>0||p.pathCd>0)return false;
 const C=GAME.abilities.path,d=direction||clrDirection(),s=Math.max(C.minStrength,Math.min(1,strength)),range=p.pathRange*s,half=clrHalfAngle(),amount=p.pathDamage*combatScale()*(C.baseDamage+(1-C.baseDamage)*s)*castFactor(false),x=p.x,y=p.y;
 const hits=clrSnapshot(x,y,Math.atan2(d.y,d.x),range,half);if(nvnEnhanced('CLR'))clrDestroyNVN(x,y,Math.atan2(d.y,d.x),range,half);hitCone(x,y,d.x,d.y,range,half,amount,'clr');clrBeam={hits,a:{x,y},b:{x:x+d.x*range,y:y+d.y*range},ux:d.x,uy:d.y,range,half,width:p.pathWidth,life:C.beamLife,duration:C.beamLife};p.pathCd=p.pathCooldown;
 const A=C.aftershock,repeats=p.clrMythic?C.mythicRepeats:0;for(let i=0;i<Math.min(A.limit,p.clrAftershocks||0)+repeats;i++)scheduleCast({type:'cone',x,y,ux:d.x,uy:d.y,range,half,damage:amount*(i<repeats?1:A.damage),auto:false,delay:A.delay*(i+1)});
 const L=C.pressureLance;if(s>=L.fullCharge&&designNode('clrPressureLance'))hitSegment(x,y,x+d.x*range*L.length,y+d.y*range*L.length,L.width,amount*L.damage,'clr');sfx('clrRelease');return true;
}
// D24g: enhanced CLR destroys external NVN before its damage lands. Enemies in the sector are taken nearest first; the n-th
// (0-based) loses max(0, first - n*step) of its external reserve (100/75/50/25/0%), and regeneration waits regenDelay.
// Bounded: one reused array, at most roots.clrActivation.limit enemies per cast.
const clrNvnTargets=[];
function clrDestroyNVN(x,y,a,Rg,half){const R=GAME.permanentNodes.roots.clrActivation,C=GAME.response.nvn;clrNvnTargets.length=0;
 for(const e of ringList(x,y,Rg)){if(e.hp<=0||e.emerge>0)continue;const dx=e.x-x,dy=e.y-y,d=dx*dx+dy*dy;if(d>Rg*Rg)continue;let da=Math.atan2(dy,dx)-a;da=Math.atan2(Math.sin(da),Math.cos(da));if(Math.abs(da)<=half){e.clrNvnD=d;clrNvnTargets.push(e);}}
 clrNvnTargets.sort((p,q)=>p.clrNvnD-q.clrNvnD);const n=Math.min(clrNvnTargets.length,R.limit,Math.ceil(R.nvnFirst/Math.max(1e-6,R.nvnStep)));
 for(let i=0;i<n;i++){const e=clrNvnTargets[i],k=Math.max(0,R.nvnFirst-i*R.nvnStep);responseInitEnemy(e);responseRefreshNVN(e);if(e.response.externalNVN<=0)continue;e.response.externalNVN*=1-k;e.response.blockedUntil=Math.max(e.response.blockedUntil,time+C.regenDelay);}
 clrNvnTargets.length=0;}
// CLR presentation (design §6 CLR, GAME.fx.clr): one instant flash fills the whole sector; energy shading steps down at each obstructing enemy; NVN vapour off every target.
function clrCone(x,y,a,r0,r1,half){ctx.beginPath();ctx.arc(x,y,r1,a-half,a+half);ctx.arc(x,y,r0,a+half,a-half,true);ctx.closePath();}
// Targets inside the sector at release (before damage), nearest first, capped for drawing.
function clrSnapshot(x,y,a,Rg,half){const out=[];for(const e of ringList(x,y,Rg)){if(e.hp<=0||e.emerge>0)continue;const dx=e.x-x,dy=e.y-y,d=Math.hypot(dx,dy);if(d>Rg)continue;let da=Math.atan2(dy,dx)-a;da=Math.atan2(Math.sin(da),Math.cos(da));if(Math.abs(da)<=half)out.push({x:e.x,y:e.y,d});}out.sort((p,q)=>p.d-q.d);if(out.length>48)out.length=48;return out;}
function drawCLR(){
 if(!clrBeam)return;const b=clrBeam,F=GAME.fx.clr,P=GAME.palette,Z=cameraZoom,a=Math.atan2(b.uy,b.ux),Rg=b.range,half=b.half,x=b.a.x,y=b.a.y,u=1-b.life/b.duration,hold=u<.18?1:Math.pow(1-(u-.18)/.82,1.4);
 ctx.save();let I=1,d0=0;const segs=[];for(const h of b.hits.slice(0,8)){segs.push([d0,h.d,I]);I*=F.carry;d0=h.d;}segs.push([d0,Rg,I]);const fl=hold*F.flash,hot=NEON.mixHex(P.sys,'#ffffff',.6);
 for(const[r0,r1,ii]of segs){clrCone(x,y,a,r0,r1,half);ctx.fillStyle=NEON.rgba(hot,fl*(.5+.45*ii));ctx.fill();}
 if(u<.12){clrCone(x,y,a,0,Rg,half);ctx.fillStyle=NEON.rgba('#ffffff',(1-u/.12)*F.flash);ctx.fill();}
 ctx.strokeStyle=NEON.rgba('#ffffff',.95*hold);ctx.lineWidth=3.2/Z;ctx.beginPath();ctx.arc(x,y,Rg,a-half,a+half);ctx.stroke();for(let i=0;i<=8;i++){const an=a-half+2*half*i/8;NEON.glow(ctx,x+Math.cos(an)*Rg,y+Math.sin(an)*Rg,22,P.sys,.7*hold);}
 for(const h of b.hits){NEON.glow(ctx,h.x,h.y,22,'#ffffff',F.glow*hold);for(let j=0;j<F.vapor;j+=2){const an=((h.x*7.7+j*2.39)%6.283),sp=(14+((j*37+h.y)%28))*Math.pow(u,.6),px=h.x+Math.cos(an)*sp,py=h.y+Math.sin(an)*sp,ps=Math.max(.8,2.4*(1-u));ctx.fillStyle=NEON.rgba(j%3?P.nvn:P.nvnText,(1-u)*.95);ctx.fillRect(px-ps/2,py-ps/2,ps,ps);}}
 for(const s of[-1,1]){const an=a+s*half;ctx.strokeStyle=NEON.rgba(P.sys,.95*hold);ctx.lineWidth=1.8/Z;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(an)*Rg,y+Math.sin(an)*Rg);ctx.stroke();}NEON.glow(ctx,x,y,34,'#ffffff',F.glow*hold);ctx.restore();
}
// CLR aim: sector telegraph plus a charge line climbing one edge past minor ticks and HUD-style milestone flags at 1/2, 3/4 and MAX.
function drawCLRPreview(){
 if(!clrHolding||!p)return;const F=GAME.fx.clr,P=GAME.palette,Z=cameraZoom,d=clrDirection(),a=Math.atan2(d.y,d.x),Rg=p.pathRange,half=clrHalfAngle(),k=Math.min(1,clrWindup/clrChargeTime()),x=p.x,y=p.y;
 ctx.save();clrCone(x,y,a,0,Rg,half);ctx.fillStyle=NEON.rgba(P.sys,.04+.06*k);ctx.fill();for(const s of[-1,1]){const an=a+s*half;ctx.strokeStyle=NEON.rgba(P.sys,.45);ctx.lineWidth=1.2/Z;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(an)*Rg,y+Math.sin(an)*Rg);ctx.stroke();}
 const L=a-half,dir=[Math.cos(L),Math.sin(L)],nrm=[Math.cos(L-Math.PI/2),Math.sin(L-Math.PI/2)],at=f=>[x+dir[0]*Rg*f,y+dir[1]*Rg*f],tip=at(k);
 ctx.strokeStyle='#ffffffe6';ctx.lineWidth=F.ladder*1.3/Z;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tip[0],tip[1]);ctx.stroke();NEON.glow(ctx,tip[0],tip[1],10,P.sys,.7);
 ctx.strokeStyle=NEON.rgba(P.sys,.45);ctx.lineWidth=1/Z;ctx.beginPath();for(let i=1;i<F.minor;i++){const f=i/F.minor;if(Math.abs(f-.5)<1e-6||Math.abs(f-.75)<1e-6)continue;const m=at(f),l=F.markLen*.28*(k>=f?1.3:1);ctx.moveTo(m[0],m[1]);ctx.lineTo(m[0]+nrm[0]*l,m[1]+nrm[1]*l);}ctx.stroke();
 for(const f of[.5,.75,1]){const m=at(f),hit=k>=f,fh=F.markLen*(f===1?1.15:1),back=fh*.85,fwd=fh*.12;ctx.beginPath();ctx.moveTo(m[0]-dir[0]*back,m[1]-dir[1]*back);ctx.quadraticCurveTo(m[0]-dir[0]*back*.25+nrm[0]*fh*.35,m[1]-dir[1]*back*.25+nrm[1]*fh*.35,m[0]+nrm[0]*fh,m[1]+nrm[1]*fh);ctx.lineTo(m[0],m[1]);ctx.lineTo(m[0]+dir[0]*fwd,m[1]+dir[1]*fwd);ctx.closePath();ctx.fillStyle=hit?'#ffffff':NEON.rgba(P.sys,.35);ctx.fill();if(!hit){ctx.strokeStyle=NEON.rgba(P.sys,.8);ctx.lineWidth=1/Z;ctx.stroke();}else if(k-f<.06)NEON.glow(ctx,m[0]+nrm[0]*fh,m[1]+nrm[1]*fh,16,P.sys,.9);}
 NEON.glow(ctx,x,y,8+k*18,P.sys,F.glow*k);ctx.restore();
}
function drawCLRWindup(){if(!clrHolding)return;const s=screenPoint(p.x,p.y),z=1/cameraZoom,t=Math.min(1,clrWindup/clrChargeTime()),steps=Math.floor(t*12),width=132*z,left=s.x-width/2,y=s.y+30*z;ctx.save();ctx.fillStyle='#081923d9';ctx.fillRect(left-8*z,y-7*z,width+16*z,41*z);for(let i=0;i<12;i++){ctx.fillStyle=i<steps?'#c5e8dc':i===steps?'#77b4c1':'#263a43';ctx.fillRect(left+i*11*z,y,8*z,5*z);}ctx.font='600 '+11*z+'px NMB';ctx.fillStyle='#cfe4de';ctx.textAlign='left';ctx.fillText('CLR / '+String(steps).padStart(2,'0')+' : 12',left,y+22*z);ctx.textAlign='right';ctx.fillText(Math.round(p.pathRange*t)+' M',left+width,y+22*z);ctx.restore();}

function drawPathAim(){if(!pathAim)return;let a=screenPoint(p.x,p.y),q=pathTarget(),b=screenPoint(q.x,q.y);ctx.save();let dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy)||1,nx=-dy/len*p.pathWidth*overScale(),ny=dx/len*p.pathWidth*overScale(),a1=screenPoint(p.x+nx,p.y+ny),b1=screenPoint(q.x+nx,q.y+ny),a2=screenPoint(p.x-nx,p.y-ny),b2=screenPoint(q.x-nx,q.y-ny);polygon([[a1.x,a1.y],[b1.x,b1.y],[b2.x,b2.y],[a2.x,a2.y]],'#70e4d318','#a6ebd7');line(a.x,a.y,b.x,b.y,'#b8ecdc',1);ctx.fillStyle='#caf5e4';ctx.font='11px NMB';ctx.textAlign='center';ctx.fillText('RELEASE Q · CLR',b.x,b.y+24);ctx.restore()}




function hitCone(ax,ay,ux,uy,range,half,damage,kind){const c=Math.cos(half),c2=c*c,r2=range*range,list=enemies;let hits=0,removed=0;for(let j=0;j<list.length;j++){const e=list[j];if(e.hp<=0||e.captured||e.emerge>0)continue;const x=e.x-ax,y=e.y-ay,d2=x*x+y*y,dot=x*ux+y*uy;if(d2>r2||dot<0||dot*dot+1e-8<d2*c2)continue;damageEnemy(e,damage,kind,ax,ay);e.lastHit=kind;e.hit=.1;hits++;}for(const h of hives.values()){if(h.destroyed)continue;if(inCone(h.r.x,h.r.y,ax,ay,ux,uy,range+h.r.r,c2))hurtSpire(h,damage,kind);}return hits;}
function inCone(x,y,ax,ay,ux,uy,range,cos2){const dx=x-ax,dy=y-ay,d2=dx*dx+dy*dy,dot=dx*ux+dy*uy;return d2<=range*range&&dot>=0&&dot*dot+1e-8>=d2*cos2;}
function inPath(x,y){if(!pathField)return false;let f=pathField,x0=x-f.a.x,y0=y-f.a.y,along=x0*f.dx+y0*f.dy;return along>=0&&along<=f.len&&Math.abs(-x0*f.dy+y0*f.dx)<=f.width}
function pathTarget(){let q=mouseWorld(mouse.x,mouse.y),dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy),r=p.pathRange*overScale();if(d>r){q.x=p.x+dx/d*r;q.y=p.y+dy/d*r}return q}
function releaseCLR(){if(!clrHolding)return;const strength=Math.min(1,clrWindup/clrChargeTime());clrHolding=false;clrWindup=0;if(strength>=GAME.abilities.path.minStrength&&state==='play')fireCLR(strength);}

function cancelCLR(){autoCLRMode=false;clrWindup=0;clrHolding=false;lastClrClick=-10;}
// Cone direction: toward the mouse (or the current aim if the mouse is on the pilot); automation supplies its own.
function clrDirection(){if(autoCLRMode)return autoCLRDirection;const q=mouseWorld(mouse.x,mouse.y),dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);return d>.01?{x:dx/d,y:dy/d}:{x:Math.cos(aim),y:Math.sin(aim)};}
// LMB: a second click within the double-click window and distance starts charging CLR; otherwise it records the click.
function leftWeaponDown(e){if(laser){if(!developerPaused&&state==='play'&&drop<=0){mouse.x=e.clientX;mouse.y=e.clientY;convergenceSweepVolley(true);}return;}autoCLRMode=false;if(developerPaused||state!=='play'||drop>0)return;mouse.down=true;mouse.x=e.clientX;mouse.y=e.clientY;const now=Number.isFinite(e.timeStamp)?e.timeStamp/1000:elapsed,dx=e.clientX-lastClrX,dy=e.clientY-lastClrY;if(hasWeapon('CLR')&&p.pathCd<=0&&now-lastClrClick>=0&&now-lastClrClick<=GAME.abilities.path.doubleClick.window&&dx*dx+dy*dy<GAME.abilities.path.doubleClick.distance**2){clrHolding=true;clrWindup=0;lastClrClick=-10;sfx('clrCharge');}else{lastClrClick=now;lastClrX=e.clientX;lastClrY=e.clientY;}}
function fireCLR(...args){if(!p||!nvnCan('CLR')){nvnFailure=.6;return false;}const ok=designCLR(...args);if(ok)nvnPay('CLR');return ok;}
