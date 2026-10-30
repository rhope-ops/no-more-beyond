/* CLR: the weapon's live behavior in one place (consolidated from layered legacy files).
   Path ranks and milestones come from drafting.js / GAME.paths. */
function applyPath(e){let f=pathField;if(!f||e.hp<=0||e.captured||e.emerge>0)return;let x=e.x-f.a.x,y=e.y-f.a.y,along=x*f.dx+y*f.dy,side=-x*f.dy+y*f.dx;if(along<0||along>Math.min(f.len,f.age/.45*f.len)||Math.abs(side)>f.width+e.r)return;if(e.pathHit!==f.id){e.pathHit=f.id;damageEnemy(e,f.damage,'clr',f.a.x,f.a.y);e.lastHit='path';e.hit=.12}if(e.type!==3){let sign=side===0?(e.id%2?1:-1):Math.sign(side),distance=sign*(f.width+e.r+6)-side;e.x-=f.dy*distance;e.y+=f.dx*distance;resolveRocks(e,e.r*.7)}}
function clrChargeTime(){return milestoneValue('CLR','recurrence','chargeTime',GAME.paths.baseChargeTime);}
function clrHalfAngle(){return Math.min(170,40*p.pathWidth/65)*Math.PI/360;}
function clrScale(){return 1;}
function designCLR(strength=1,auto=false,direction=null){
 if(auto||!hasWeapon('CLR')||state!=='play'||drop>0||p.pathCd>0)return false;
 const d=direction||clrDirection(),s=Math.max(.08,Math.min(1,strength)),range=p.pathRange*s,half=clrHalfAngle(),amount=p.pathDamage*combatScale()*(.35+.65*s)*castFactor(false),x=p.x,y=p.y;
 hitCone(x,y,d.x,d.y,range,half,amount,'clr');clrBeam={a:{x,y},b:{x:x+d.x*range,y:y+d.y*range},ux:d.x,uy:d.y,range,half,width:p.pathWidth,life:.6,duration:.6};p.pathCd=p.pathCooldown;
 const repeats=p.clrMythic?2:0;for(let i=0;i<Math.min(12,p.clrAftershocks||0)+repeats;i++)scheduleCast({type:'cone',x,y,ux:d.x,uy:d.y,range,half,damage:amount*(i<repeats?1:.65),auto:false,delay:.17*(i+1)});
 if(s>=.99&&designNode('clrPressureLance'))hitSegment(x,y,x+d.x*range*1.25,y+d.y*range*1.25,3,amount*.25,'clr');ringManualCast('CLR');playWeaponSound('path');return true;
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
function drawCone(ax,ay,ux,uy,range,half,fill,stroke){const a=Math.atan2(uy,ux);ctx.fillStyle=fill;ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(ax,ay);ctx.arc(ax,ay,range,a-half,a+half);ctx.closePath();ctx.fill();ctx.stroke();}
function drawPathAim(){if(!pathAim)return;let a=screenPoint(p.x,p.y),q=pathTarget(),b=screenPoint(q.x,q.y);ctx.save();let dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy)||1,nx=-dy/len*p.pathWidth*overScale(),ny=dx/len*p.pathWidth*overScale(),a1=screenPoint(p.x+nx,p.y+ny),b1=screenPoint(q.x+nx,q.y+ny),a2=screenPoint(p.x-nx,p.y-ny),b2=screenPoint(q.x-nx,q.y-ny);polygon([[a1.x,a1.y],[b1.x,b1.y],[b2.x,b2.y],[a2.x,a2.y]],'#70e4d318','#a6ebd7');line(a.x,a.y,b.x,b.y,'#b8ecdc',1);ctx.fillStyle='#caf5e4';ctx.font='11px NMB';ctx.textAlign='center';ctx.fillText('RELEASE Q · CLR',b.x,b.y+24);ctx.restore()}
function drawRelicCLR(){
 if(!clrBeam)return;const b=clrBeam,t=1-b.life/b.duration,front=Math.min(1,.06+t*5.5),a=Math.atan2(b.uy,b.ux),z=1/cameraZoom,alpha=Math.min(1,b.life*4.5),r=b.range*front;
 ctx.save();ctx.globalAlpha=alpha;relicConePath(b.a.x,b.a.y,r,a,b.half);ctx.fillStyle='#07527180';ctx.fill();ctx.strokeStyle='#7bdded';ctx.lineWidth=4.2*z;ctx.stroke();ctx.strokeStyle='#e4fff8';ctx.lineWidth=1.4*z;ctx.stroke();
 ctx.globalAlpha=alpha*.45;ctx.strokeStyle='#6ebcd4';ctx.lineWidth=1.2*z;ctx.beginPath();ctx.arc(b.a.x,b.a.y,r*.96,a-b.half,a+b.half);ctx.stroke();
 const n=signalQuiet?4:9;ctx.globalAlpha=alpha*.8;ctx.strokeStyle='#9ce5eb';ctx.lineWidth=1.25*z;ctx.beginPath();for(let i=0;i<n;i++){const q=a-b.half+(i+.5)/n*b.half*2,c=Math.cos(q),s=Math.sin(q),lo=.14+(i%3)*.13;ctx.moveTo(b.a.x+c*r*lo,b.a.y+s*r*lo);ctx.lineTo(b.a.x+c*r,b.a.y+s*r);}ctx.stroke();
 if(t<.18){ctx.globalAlpha=(1-t/.18)*.8;ctx.drawImage(relicGlow,b.a.x-23,b.a.y-23,46,46);}ctx.restore();
}
function drawRelicCLRPreview(){
 if(!clrHolding||!p)return;const d=clrDirection(),a=Math.atan2(d.y,d.x),range=p.pathRange,half=clrHalfAngle(),t=Math.min(1,clrWindup/GAME.swarmTuning.clrCharge),z=1/cameraZoom;
 ctx.save();relicConePath(p.x,p.y,range,a,half);ctx.fillStyle='#064c6021';ctx.fill();ctx.strokeStyle='#123440c9';ctx.lineWidth=5*z;ctx.stroke();ctx.strokeStyle='#a4e2e6';ctx.lineWidth=2.1*z;ctx.stroke();
 if(t>0){relicConePath(p.x,p.y,range*t,a,half);ctx.fillStyle='#1385a64f';ctx.fill();ctx.strokeStyle='#e1fcf8';ctx.lineWidth=2.4*z;ctx.stroke();}
 ctx.strokeStyle='#c8f0ee';ctx.lineWidth=1.15*z;ctx.beginPath();for(let i=0;i<=12;i++){const b=a-half+i*half/6,c=Math.cos(b),s=Math.sin(b);ctx.moveTo(p.x+c*(range-6*z),p.y+s*(range-6*z));ctx.lineTo(p.x+c*(range+5*z),p.y+s*(range+5*z));}ctx.stroke();ctx.restore();
}
function drawSiegeCLR(){
 if(!clrBeam)return;const b=clrBeam,t=1-b.life/b.duration,a=Math.atan2(b.uy,b.ux),r=b.range*Math.min(1,.08+t*5),fade=Math.min(1,b.life*5),z=1/cameraZoom;
 ctx.save();ctx.globalAlpha=fade;relicConePath(b.a.x,b.a.y,r,a,b.half);ctx.fillStyle='#074052a6';ctx.fill();ctx.strokeStyle='#226980a8';ctx.lineWidth=15*z;ctx.stroke();ctx.strokeStyle='#72d3e1';ctx.lineWidth=5*z;ctx.stroke();ctx.strokeStyle='#e2fff3';ctx.lineWidth=1.6*z;ctx.stroke();
 // Faceted pressure wave, concentric shears and fragments use a fixed optical budget.
 ctx.beginPath();const n=signalQuiet?9:19;for(let j=0;j<n;j++){const q=a-b.half+(j+.5)/n*b.half*2,front=r*(.78+hash(j,45)*.22),tail=front*(.5+hash(j,19)*.25);ctx.moveTo(b.a.x+Math.cos(q)*tail,b.a.y+Math.sin(q)*tail);ctx.lineTo(b.a.x+Math.cos(q)*front,b.a.y+Math.sin(q)*front);}ctx.strokeStyle='#b3e6e0bb';ctx.lineWidth=2*z;ctx.stroke();ctx.globalAlpha=fade*.8;for(let j=1;j<4;j++){ctx.strokeStyle=j===1?'#a2d8dc':'#66a9b68a';ctx.lineWidth=(j===1?2:1)*z;ctx.beginPath();ctx.arc(b.a.x,b.a.y,r*(1-j*.09),a-b.half,a+b.half);ctx.stroke();}ctx.restore();
}
function fireRingCLR(strength=1){if(!hasWeapon('CLR')||state!=='play'||drop>0||p.pathCd>0)return false;const d=clrDirection(),s=Math.max(.08,Math.min(1,strength)),range=p.pathRange*s,half=clrHalfAngle(),damage=p.pathDamage*combatScale()*(.35+.65*s);hitCone(p.x,p.y,d.x,d.y,range,half,damage,'clr');clrBeam={a:{x:p.x,y:p.y},b:{x:p.x+d.x*range,y:p.y+d.y*range},ux:d.x,uy:d.y,range,half,width:p.pathWidth,life:.65,duration:.65};p.pathCd=p.pathCooldown;if(p.clrAftershocks>0)ringAftershocks.push({x:p.x,y:p.y,ux:d.x,uy:d.y,range,half,damage:damage*(p.clrMythic?.85:.65),remaining:p.clrAftershocks,t:.18,index:0});if(p.eventGate){for(const e of ringList(p.x,p.y,range)){if(e.emerge>0||e.giant||!inCone(e.x,e.y,p.x,p.y,d.x,d.y,range,Math.cos(half)**2))continue;const a=Math.atan2(e.y-p.y,e.x-p.x);markGridDirty(e);e.x=p.x+Math.cos(a)*range*.95;e.y=p.y+Math.sin(a)*range*.95;}}if(p.slagway){damageSource='clr';const a=Math.atan2(d.y,d.x);for(const side of [-1,0,1])addFire(p,{x:p.x+Math.cos(a+side*half*.7)*range,y:p.y+Math.sin(a+side*half*.7)*range},Math.max(18,range*.12),p.fireDuration,Math.max(40,p.sweepFire));damageSource='block';}if(s>=.99&&ringRank('thermal5'))p.heatUntil=time+4;addAftermath('blast',p.x+d.x*range*.5,p.y+d.y*range*.5,0,0,range*.25,'#92c7df',.5);shake=Math.max(shake,12);playWeaponSound('path');return true;}
function hitCone(ax,ay,ux,uy,range,half,damage,kind){const c=Math.cos(half),c2=c*c,r2=range*range,list=enemies;let hits=0,removed=0;for(let j=0;j<list.length;j++){const e=list[j];if(e.hp<=0||e.captured||e.emerge>0)continue;const x=e.x-ax,y=e.y-ay,d2=x*x+y*y,dot=x*ux+y*uy;if(d2>r2||dot<0||dot*dot+1e-8<d2*c2)continue;damageEnemy(e,damage,kind,ax,ay);e.lastHit=kind;e.hit=.1;hits++;}for(const h of hives.values()){if(h.destroyed)continue;if(inCone(h.r.x,h.r.y,ax,ay,ux,uy,range+h.r.r,c2))hurtSpire(h,damage,kind);}return hits;}
function inCone(x,y,ax,ay,ux,uy,range,cos2){const dx=x-ax,dy=y-ay,d2=dx*dx+dy*dy,dot=dx*ux+dy*uy;return d2<=range*range&&dot>=0&&dot*dot+1e-8>=d2*cos2;}
function inPath(x,y){if(!pathField)return false;let f=pathField,x0=x-f.a.x,y0=y-f.a.y,along=x0*f.dx+y0*f.dy;return along>=0&&along<=f.len&&Math.abs(-x0*f.dy+y0*f.dx)<=f.width}
function pathTarget(){let q=mouseWorld(mouse.x,mouse.y),dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy),r=p.pathRange*overScale();if(d>r){q.x=p.x+dx/d*r;q.y=p.y+dy/d*r}return q}
function releaseCLR(){if(!clrHolding)return;const strength=Math.min(1,clrWindup/GAME.swarmTuning.clrCharge);clrHolding=false;clrWindup=0;if(strength>=.08&&state==='play')fireCLR(strength);}
function relicConePath(x,y,range,angle,half){ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y,Math.max(.01,range),angle-half,angle+half);ctx.closePath();}
function cancelCLR__base(){clrWindup=0;}
function cancelCLR__Refinement(){cancelCLR__base();clrHolding=false;lastClrClick=-10;}
function cancelCLR(){autoCLRMode=false;cancelCLR__Refinement();}
function clrDirection__base(){const q=mouseWorld(mouse.x,mouse.y),dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);return d>.01?{x:dx/d,y:dy/d}:{x:Math.cos(aim),y:Math.sin(aim)};}
function clrDirection(){return autoCLRMode?autoCLRDirection:clrDirection__base();}
function leftWeaponDown__base(e){if(developerPaused||state!=='play'||drop>0)return;mouse.down=true;mouse.x=e.clientX;mouse.y=e.clientY;const now=Number.isFinite(e.timeStamp)?e.timeStamp/1000:elapsed,dx=e.clientX-lastClrX,dy=e.clientY-lastClrY;if(hasWeapon('CLR')&&p.pathCd<=0&&now-lastClrClick>=0&&now-lastClrClick<=.3&&dx*dx+dy*dy<1600){clrHolding=true;clrWindup=0;lastClrClick=-10;playWeaponSound('nabThrow');}else{lastClrClick=now;lastClrX=e.clientX;lastClrY=e.clientY;}}
function leftWeaponDown(e){autoCLRMode=false;leftWeaponDown__base(e);}
function fireCLR(...args){if(!p||!nvnCan('CLR')){nvnFailure=.6;return false;}const ok=designCLR(...args);if(ok)nvnPay('CLR');return ok;}
