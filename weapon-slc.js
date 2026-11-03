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
 if(designReturn&&time<designReturn.until&&designNode('slcReturnVector')){const q=ringStop(p.x,p.y,designReturn.a.x,designReturn.a.y,p.radius),a={x:p.x,y:p.y};p.x=q.x;p.y=q.y;hitSegment(a.x,a.y,p.x,p.y,p.dashWidth,GAME.abilities.slice.damage*p.slicePower*combatScale()*GAME.abilities.slice.returnVector.damage,'slice');designReturn=null;return true;}
 const charges=p.sliceCharges??1;if(charges<=0)return false;const a={x:p.x,y:p.y},q=dashTarget(),radius=p.blastRadius;let count=0;
 for(const e of ringList(q.x,q.y,radius+50))if(e.hp>0&&!e.captured&&e.emerge<=0&&(e.x-q.x)**2+(e.y-q.y)**2<radius**2)count++;
 p.x=q.x;p.y=q.y;resolveRocks(p,p.radius);const b={x:p.x,y:p.y};
 hitSegment(a.x,a.y,b.x,b.y,p.dashWidth,GAME.abilities.slice.damage*p.slicePower*combatScale()*p.designSliceRoute,'slice');
 hitCircle(b.x,b.y,radius,GAME.abilities.slice.blastDamage*p.slicePower*combatScale()*p.designSliceBlast*(1+(legendRank('terminalBloom')?count*GAME.legends.terminalBloom.blastPerEnemy:0)),'slice');
 for(let i=0;i<slcEchoes();i++)scheduleCast({type:'circle',x:b.x,y:b.y,radius,damage:GAME.abilities.slice.blastDamage*p.slicePower*combatScale()*p.designSliceBlast*GAME.paths.slcEcho.damage,source:'slice',delay:GAME.paths.slcEcho.delay*(i+1)});
 const S=GAME.abilities.slice;p.sliceCharges=charges-1;if(!p.sliceRecharge)p.sliceRecharge=p.dashCooldown;p.sliceRecharge=Math.max(S.minRecharge,p.sliceRecharge*(1-Math.min(S.maxRefund,count*slcRefundPerEnemy())));p.dash=p.sliceCharges>0?0:p.sliceRecharge;p.inv=S.invulnerable;sliceEffect={a,b,life:S.effectLife,scale:1,blastRadius:radius};
 for(let i=0;i<(p.slcShadows||0)&&ringShadows.length<S.shadows.limit;i++)addRingShadow(b.x,b.y);
 if(designNode('slcReturnVector'))designReturn={a,until:time+S.returnVector.window};refreshTerrain();ringManualCast('SLC');sfx('slcRelease');sfx('slcBlast',{size:Math.min(1,count/20)});return true;
}
function dashTarget(){const q=mouseWorld(mouse.x,mouse.y),dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)||1,r=Math.min(d,p.dashRange);return ringStop(p.x,p.y,p.x+dx/d*r,p.y+dy/d*r,p.radius);}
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
 if(!p)return;ctx.save();const z=1/cameraZoom;
 if(dashAim){const b=dashTarget(),s=screenPoint(p.x,p.y),e=screenPoint(b.x,b.y),goal=screenPoint(b.intendedX,b.intendedY);line(s.x,s.y,e.x,e.y,'#164f6860',5*z);line(s.x,s.y,e.x,e.y,'#a7edf1',1.8*z);
  if(b.blocked){line(e.x,e.y,goal.x,goal.y,'#c75a6744',2*z);line(e.x-8*z,e.y-8*z,e.x+8*z,e.y+8*z,'#f0a09e',2.4*z);line(e.x+8*z,e.y-8*z,e.x-8*z,e.y+8*z,'#f0a09e',2.4*z);}
  ctx.strokeStyle=b.blocked?'#dd939a':'#a4e8ec';ctx.lineWidth=1.8*z;ctx.beginPath();ctx.ellipse(e.x,e.y,p.blastRadius*1.225,p.blastRadius*.707,0,0,Math.PI*2);ctx.stroke();
  if(!b.blocked){const dir=(Math.round(Math.atan2(e.y-s.y,e.x-s.x)/(Math.PI/8))+16)%16;for(let i=0;i<4;i++){const t=(elapsed*.65+i/4)%1,c=phantomAtlas[dir*4+Math.floor(elapsed*15)%4];ctx.globalAlpha=.1+Math.sin(t*Math.PI)*.6;if(c)ctx.drawImage(c,s.x+(e.x-s.x)*t-5*z,s.y+(e.y-s.y)*t-17*z,10*z,18*z);}ctx.globalAlpha=1;}
  ctx.drawImage(relicGlow,s.x-14*z,s.y-22*z,28*z,28*z);ctx.font='600 '+11*z+'px NMB';ctx.fillStyle=b.blocked?'#f0a09e':'#c9efed';ctx.textAlign='center';ctx.fillText(b.blocked?'SLC / INTERDICTED':'SLC / RELEASE TO TRANSLATE',s.x,s.y+37*z);
 }
 if(sliceEffect){const q=sliceEffect,a=screenPoint(q.a.x,q.a.y),b=screenPoint(q.b.x,q.b.y),t=1-q.life/GAME.abilities.slice.effectLife;relicBeam(a.x,a.y,b.x,b.y,4*z,1-t);ctx.globalAlpha=1-t;ctx.strokeStyle='#d0fcf4';ctx.lineWidth=4*(1-t)*z;ctx.beginPath();ctx.ellipse(b.x,b.y,q.blastRadius*1.225*Math.sqrt(t),q.blastRadius*.707*Math.sqrt(t),0,0,Math.PI*2);ctx.stroke();}ctx.restore();
}
