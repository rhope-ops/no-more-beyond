/* SLC: the weapon's live behavior in one place (consolidated from layered legacy files).
   Path ranks and milestones come from drafting.js / GAME.paths. */
function releaseSlice(){
 // Gate on charges and NVN (a Return Vector recast is free), cast, then pay.
 dashAim=false;if(state!=='play'||drop>0||!p)return false;const returning=designReturn&&time<designReturn.until&&designNode('slcReturnVector');
 if(!returning&&(!(p.sliceCharges>0)||!nvnCan('SLC'))){if(p.sliceCharges>0)nvnFailure=.6;return false;}
 const ok=sliceCast();if(ok&&!returning)nvnPay('SLC');return ok;
}
function sliceCast(){
 dashAim=false;if(state!=='play'||!p||drop>0)return false;
 if(designReturn&&time<designReturn.until&&designNode('slcReturnVector')){const q=ringStop(p.x,p.y,designReturn.a.x,designReturn.a.y,p.radius),a={x:p.x,y:p.y};p.x=q.x;p.y=q.y;const route=GAME.abilities.slice.damage*p.slicePower*combatScale();hitSegment(a.x,a.y,p.x,p.y,p.dashWidth,route*GAME.abilities.slice.returnVector.damage,'slice');designReturn=null;slcArrive(a.x,a.y,p.x,p.y,route*p.designSliceRoute);return true;}
 const charges=p.sliceCharges??1;if(charges<=0)return false;const a={x:p.x,y:p.y},q=dashTarget(),radius=p.blastRadius;let count=0;
 for(const e of ringList(q.x,q.y,radius+50))if(e.hp>0&&!e.captured&&e.emerge<=0&&(e.x-q.x)**2+(e.y-q.y)**2<radius**2)count++;
 p.x=q.x;p.y=q.y;resolveRocks(p,p.radius);const b={x:p.x,y:p.y};
 hitSegment(a.x,a.y,b.x,b.y,p.dashWidth,GAME.abilities.slice.damage*p.slicePower*combatScale()*p.designSliceRoute,'slice');slcArrive(a.x,a.y,b.x,b.y,GAME.abilities.slice.damage*p.slicePower*combatScale()*p.designSliceRoute);
 hitCircle(b.x,b.y,radius,GAME.abilities.slice.blastDamage*p.slicePower*combatScale()*p.designSliceBlast*(1+(legendRank('terminalBloom')?count*GAME.legends.terminalBloom.blastPerEnemy:0)),'slice');
 for(let i=0;i<slcEchoes();i++)scheduleCast({type:'circle',x:b.x,y:b.y,radius,damage:GAME.abilities.slice.blastDamage*p.slicePower*combatScale()*p.designSliceBlast*GAME.paths.slcEcho.damage,source:'slice',delay:GAME.paths.slcEcho.delay*(i+1)});
 const S=GAME.abilities.slice;p.sliceCharges=charges-1;if(!p.sliceRecharge)p.sliceRecharge=p.dashCooldown;p.sliceRecharge=Math.max(S.minRecharge,p.sliceRecharge*(1-Math.min(S.maxRefund,count*slcRefundPerEnemy())));p.dash=p.sliceCharges>0?0:p.sliceRecharge;p.inv=S.invulnerable;sliceEffect={a,b,life:S.effectLife,scale:1,blastRadius:radius};
 for(let i=0;i<(p.slcShadows||0)&&ringShadows.length<S.shadows.limit;i++)addRingShadow(b.x,b.y);
 if(designNode('slcReturnVector'))designReturn={a,until:time+S.returnVector.window};refreshTerrain();sfx('slcRelease');sfx('slcBlast',{size:Math.min(1,count/20)});return true;
}

// T25b arrival nodes. Phase Arrival: damage immunity after each arrival (the cast and a Return Vector recast).
// Vector Seam capstone: the route stays as a seam; an enemy that later touches it takes a share of route damage once.
// Enemies inside the route when it is cut already took route damage, so they are marked as hit, not damaged again.
const slcSeams=[],slcSeamPool=[],slcSeamScratch=[];
function slcArrive(ax,ay,bx,by,route){
 const phase=designGain('slcPhaseArrival');if(phase)p.designImmuneUntil=Math.max(p.designImmuneUntil||-1,time+phase);
 if(!designNode('slcVectorSeam'))return;const V=GAME.permanentNodes.effects.slcVectorSeam;
 if(slcSeams.length>=V.limit)slcSeamPool.push(slcSeams.shift());
 const q=slcSeamPool.pop()||{hit:new Set()};q.hit.clear();Object.assign(q,{ax,ay,bx,by,width:p.dashWidth,damage:route*V.damage,life:V.life});
 slcSeamEnemies(q,e=>q.hit.add(e.id));slcSeams.push(q);
}
function slcSeamEnemies(q,fn){
 const x=(q.ax+q.bx)/2,y=(q.ay+q.by)/2,r=Math.hypot(q.bx-q.ax,q.by-q.ay)/2+q.width+64;ringListInto(slcSeamScratch,x,y,r);
 for(const e of slcSeamScratch)if(e.emerge<=0&&!q.hit.has(e.id)&&segmentDistSq(e.x,e.y,q.ax,q.ay,q.bx,q.by)<(e.r+q.width)**2)fn(e);slcSeamScratch.length=0;
}
function updateSlcSeams(dt){
 for(let i=slcSeams.length-1;i>=0;i--){const q=slcSeams[i];q.life-=dt;if(q.life<=0){slcSeamPool.push(q);slcSeams.splice(i,1);continue;}
  slcSeamEnemies(q,e=>{q.hit.add(e.id);damageEnemy(e,q.damage,'slice',e.x,e.y);e.lastHit='slice';e.hit=.08;});}
}
function drawSlcSeams(){
 if(!slcSeams.length)return;const L=GAME.permanentNodes.effects.slcVectorSeam.life,z=1/cameraZoom;ctx.save();ctx.lineCap='round';
 for(const q of slcSeams){const a=screenPoint(q.ax,q.ay),b=screenPoint(q.bx,q.by),k=Math.min(1,q.life/L);
  ctx.globalAlpha=.35*k;ctx.strokeStyle=GAME.palette.sys;ctx.lineWidth=q.width*1.4*z;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
  ctx.globalAlpha=.8*k;ctx.strokeStyle='#ffffff';ctx.lineWidth=1.2*z;ctx.setLineDash([6*z,5*z]);ctx.lineDashOffset=-elapsed*20*z;ctx.stroke();ctx.setLineDash([]);}
 ctx.restore();
}
function addRingShadow(x,y,damage=1){
 // Steps run in the order the former wrapper layers ran.
 if(addRingShadowBeforeSiege(x,y,damage)===false)return;
 addRingShadowBase(x,y,damage);
}
function addRingShadowBase(x,y,damage=1){const S=GAME.abilities.slice.shadows,a=Math.random()*Math.PI*2,range=p.dashRange*(S.minRange+Math.random()*S.rangeSpread),end=ringStop(x,y,x+Math.cos(a)*range,y+Math.sin(a)*range,p.radius);ringShadows.push({a:{x,y},b:{x:end.x,y:end.y},x,y,t:0,duration:S.duration+Math.random()*S.durationSpread,damage});}
function addRingShadowBeforeSiege(args){if(ringShadows.length>=GAME.abilities.slice.shadows.limit)return false;return true;}




function drawRingShadows(){if(!meta.settings.shadows||!p||qualityScale<.75||perf.simMs+perf.drawMs>14||(perf.frames>120&&fps<45))return;const strength=energyStrength();if(strength<.12)return;ctx.save();let budget=signalQuiet?8:RING.shadowBudget,hiveBudget=Math.ceil(budget*.6);const reach=400+strength*700;for(const h of hives.values()){if(budget<=0||hiveBudget<=0)break;if(h.destroyed)continue;const r=h.r,dx=r.x-p.x,dy=r.y-p.y,d=Math.hypot(dx,dy);if(d>reach||!visible(r.x,r.y,250))continue;const len=Math.min(300,spireHeight(r)*(.7+strength)),width=r.r*1.6;ctx.save();ctx.translate(r.x,r.y);ctx.rotate(Math.atan2(dy,dx)-Math.PI/2);ctx.globalAlpha=Math.min(.6,strength*.7)*(1-d/reach);ctx.drawImage(ringShadowArt,-width/2,0,width,len);ctx.restore();budget--;hiveBudget--;}if(time-ringShadowRefresh>.4){ringShadowRefresh=time;for(let i=ringEliteCasters.length-1;i>=0;i--){const e=ringEliteCasters[i];if(e.hp<=0||!e.elite){e.ringTracked=false;ringEliteCasters.splice(i,1);}}ringShadowElites.length=0;for(const e of ringEliteCasters)if((e.x-p.x)**2+(e.y-p.y)**2<reach*reach)ringShadowElites.push(e);ringShadowElites.sort((a,b)=>(a.x-p.x)**2+(a.y-p.y)**2-((b.x-p.x)**2+(b.y-p.y)**2));ringShadowElites.length=Math.min(RING.shadowBudget,ringShadowElites.length);}for(const e of ringShadowElites){if(budget<=0)break;const dx=e.x-p.x,dy=e.y-p.y,d=Math.hypot(dx,dy);if(e.hp<=0||d>reach||!visible(e.x,e.y,100))continue;ctx.save();ctx.translate(e.x,e.y);ctx.rotate(Math.atan2(dy,dx)-Math.PI/2);ctx.globalAlpha=strength*.5*(1-d/reach);ctx.drawImage(ringShadowArt,-e.r,0,e.r*2,70+strength*60);ctx.restore();budget--;}ctx.restore();}
function slcCostFactor(){return 1-milestoneSum('SLC','force','nvnCostCut');}
function slcEchoes(){return milestoneValue('SLC','generation','echoes',0);}
function slcRefundPerEnemy(){return milestoneValue('SLC','recurrence','refundPerEnemy',0);}
function drawDashVision(){
 if(!p)return;drawSlcSeams();ctx.save();const z=1/cameraZoom;
 if(dashAim){const b=dashTarget(),s=screenPoint(p.x,p.y),e=screenPoint(b.x,b.y),goal=screenPoint(b.intendedX,b.intendedY);line(s.x,s.y,e.x,e.y,'#164f6860',5*z);line(s.x,s.y,e.x,e.y,'#a7edf1',1.8*z);
  if(b.blocked){line(e.x,e.y,goal.x,goal.y,'#c75a6744',2*z);line(e.x-8*z,e.y-8*z,e.x+8*z,e.y+8*z,'#f0a09e',2.4*z);line(e.x+8*z,e.y-8*z,e.x-8*z,e.y+8*z,'#f0a09e',2.4*z);}
  ctx.strokeStyle=b.blocked?'#dd939a':'#a4e8ec';ctx.lineWidth=1.8*z;ctx.globalAlpha=b.blocked?1:.45;ctx.beginPath();ctx.ellipse(e.x,e.y,p.blastRadius*1.225,p.blastRadius*.707,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;
  // Visual Tuner fx-slc: shimmering destination telegraph, three counter-dashed diamonds (only on a valid destination)
  if(!b.blocked){const F=GAME.fx.slc,sh=F.shimmer,ph=elapsed*3;ctx.save();ctx.translate(e.x,e.y);ctx.lineWidth=1.2*z;ctx.setLineDash([4*z,3*z]);for(let k=0;k<3;k++){const r=12+k*5+Math.sin(ph+k)*2*sh;ctx.strokeStyle=GAME.palette.sys;ctx.globalAlpha=(.7-k*.2)*(.6+.4*Math.sin(ph*2+k*2)*sh);ctx.lineDashOffset=ph*8*(k%2?1:-1);ctx.beginPath();ctx.moveTo(0,-r);ctx.lineTo(r*1.4,0);ctx.lineTo(0,r);ctx.lineTo(-r*1.4,0);ctx.closePath();ctx.stroke()}ctx.setLineDash([]);ctx.restore();ctx.globalAlpha=1}
  if(!b.blocked){const dir=(Math.round(Math.atan2(e.y-s.y,e.x-s.x)/(Math.PI/8))+16)%16;for(let i=0;i<4;i++){const t=(elapsed*.65+i/4)%1,c=phantomAtlas[dir*4+Math.floor(elapsed*15)%4];ctx.globalAlpha=.1+Math.sin(t*Math.PI)*.6;if(c)ctx.drawImage(c,s.x+(e.x-s.x)*t-5*z,s.y+(e.y-s.y)*t-17*z,10*z,18*z);}ctx.globalAlpha=1;}
  ctx.drawImage(relicGlow,s.x-14*z,s.y-22*z,28*z,28*z);ctx.font='600 '+11*z+'px NMB';ctx.fillStyle=b.blocked?'#f0a09e':'#c9efed';ctx.textAlign='center';ctx.fillText(b.blocked?'SLC / INTERDICTED':'SLC / RELEASE TO TRANSLATE',s.x,s.y+37*z);
 }
 if(sliceEffect){const q=sliceEffect,a=screenPoint(q.a.x,q.a.y),b=screenPoint(q.b.x,q.b.y),t=1-q.life/GAME.abilities.slice.effectLife,F=GAME.fx.slc,C=GAME.palette.sys,k=1-t;
  // Visual Tuner fx-slc: afterimages along the route, a streak fading in toward the arrival with a white core, then the arrival ring, flash and glow
  const dir=(Math.round(Math.atan2(b.y-a.y,b.x-a.x)/(Math.PI/8))+16)%16,im=phantomAtlas[dir*4];if(im)for(let i=0;i<F.after;i++){const s=(i+1)/(F.after+1);ctx.globalAlpha=.35*k*(.4+s*.6);ctx.drawImage(im,a.x+(b.x-a.x)*s-5*z,a.y+(b.y-a.y)*s-17*z,10*z,18*z)}
  const g=ctx.createLinearGradient(a.x,a.y,b.x,b.y);g.addColorStop(0,C+'00');g.addColorStop(1,C);ctx.globalAlpha=.85*k;ctx.strokeStyle=g;ctx.lineCap='round';ctx.lineWidth=F.width*z;line(a.x,a.y-8*z,b.x,b.y-8*z,g,F.width*z);ctx.globalAlpha=.9*k;line(a.x+(b.x-a.x)*.3,a.y+(b.y-a.y)*.3-8*z,b.x,b.y-8*z,'#ffffff',F.width*.3*z);
  const r=Math.sqrt(.3+.7*t);ctx.globalAlpha=k;ctx.strokeStyle=C;ctx.lineWidth=(3-t*2)*1.4*z;ctx.beginPath();ctx.ellipse(b.x,b.y,q.blastRadius*1.225*r,q.blastRadius*.707*r,0,0,Math.PI*2);ctx.stroke();
  if(t<.3){ctx.globalAlpha=.7*(1-t/.3);ctx.fillStyle='#ffffff';ctx.beginPath();ctx.ellipse(b.x,b.y,q.blastRadius*.49,q.blastRadius*.28,0,0,Math.PI*2);ctx.fill()}
  if(F.glow>0){const R=q.blastRadius*1.2;ctx.globalCompositeOperation='lighter';ctx.globalAlpha=F.glow*k;ctx.drawImage(relicGlow,b.x-R,b.y-R*.6,R*2,R*1.2);ctx.globalCompositeOperation='source-over'}ctx.globalAlpha=1}ctx.restore();
}
