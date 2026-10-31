/* UI system: live behavior consolidated from layered legacy files.
   Functions named X__Module are former wrapper layers, called in their original nesting order by X. */
function renderOffers__Design(){renderRingOffers();if(!p||!designNode('utilityConsideration')||p.draftRedrawn)return;for(let i=0;i<currentOffers.length;i++){const slot=$('cards').children[i],b=document.createElement('button');b.className='banish-card';b.textContent='REDRAW THIS CARD / FREE';b.onclick=()=>{if(state!=='upgrade'||p.draftRedrawn)return;const pool=eligibleUpgrades().filter(u=>!currentOffers.some(o=>o.key===u.key));if(!pool.length)return;currentOffers[i]=ringOffer(weightedRingChoice(pool));p.draftRedrawn=true;renderOffers();};slot.append(b);}}
function renderOffers__Nevenite(){renderOffers__Design();nvnApplyCopy();}
function renderOffers(...args){const result=renderOffers__Nevenite.apply(this,args);applyXenoOfferCards();return result;}
function bankLevels__base(){let n=0;while(xp>=need&&Number.isFinite(need)&&n++<100){xp-=need;level++;pendingUpgrades++;need=levelCost(level)*(p.learning||1);}updateBank();}
function bankLevels(){const before=level;bankLevels__base();if(level>before&&ringRank('assim3'))p.hp=Math.min(p.max,p.hp+p.max*.05*(level-before));}
function togglePause(){if(state==='settings'){closeRunSettings();return;}if(!developerPaused)togglePause__base();}
function updatePerformancePanel__base(force=false){if(!showPerf||(!force&&elapsed-lastPerfPanelAt<.25))return;lastPerfPanelAt=elapsed;const engine=gpuSwarm&&!gpuSwarm.isContextLost()?'WebGL2 batch':'Canvas fallback';$('performance').textContent=`${engine}\n${gpuStatus}\n${state==='play'?fps+' displayed FPS':state.toUpperCase()+' PAUSE'} · simulation capped at 60 Hz\nCPU simulation ${perf.simMs.toFixed(2)} ms · drawing/submission ${perf.drawMs.toFixed(2)} ms\n${enemies.length} probes · ${bullets.length+hostile.length} projectiles\n${perf.drawn} sprites drawn · ${perf.culled} fully overlapping sprites skipped\n${canvas.width} × ${canvas.height} internal · quality ${Math.round(qualityScale*100)}% · cosmetics ${signalQuiet?'reduced':'adaptive'}\nNAM XP retained: 100% / shared crystal merging · F3 closes this panel`}
function updatePerformancePanel__AdaptiveSwarm(force=false){const due=force||elapsed-lastPerfPanelAt>=.25;updatePerformancePanel__base(force);if(showPerf&&due)$('performance').textContent+='\nSwarm '+swarmModeName()+' / '+SWARM_LIMIT.toLocaleString()+' ceiling / '+swarmGovernor.ceiling.toLocaleString()+' maximum\n'+swarmGovernor.status+' / p95 '+swarmGovernor.p95+'ms frame time';}
function updatePerformancePanel(force=false){const due=force||elapsed-lastPerfPanelAt>=.25;updatePerformancePanel__AdaptiveSwarm(force);if(showPerf&&due)$('performance').textContent+='\nHUD: separate cached layer / '+fidelityHud.builds+' builds / '+fidelityHud.draws+' presentations\nSprite atlas: '+(GAME.art.atlasUnique||0)+' unique frames / '+gpuAtlasUploads+' load-time uploads';}


function rarityRoll(){const R=GAME.drafting.rarity,cap=level<R.earlyLevel?R.earlyCap:level<R.midLevel?R.midCap:R.lateCap,luck=p?.luck||1;let total=0;for(let i=0;i<=cap;i++)total+=RARITIES[i].weight*Math.pow(luck,i);let r=Math.random()*total;for(let i=0;i<=cap;i++){r-=RARITIES[i].weight*Math.pow(luck,i);if(r<=0)return RARITIES[i];}return RARITIES[0];}
function ringRarity(){return RARITIES[Math.min(GAME.drafting.rarity.ordinaryCap,RARITIES.indexOf(rarityRoll()))];} // ordinary draws stop at the fourth tier

function drawReadyNotices(){
 if(!p)return;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);
 for(const list of [designSnipers,designReflections])for(const b of list){const q=ringProject(b.x,b.y),d=Math.hypot(b.vx,b.vy)||1,dx=.866*(b.vx-b.vy)/d,dy=.5*(b.vx+b.vy)/d;line(q.x-dx*22,q.y-dy*22,q.x,q.y,list===designSnipers?'#d3fdff':'#f8b0a5',2);}
 const late=Math.max(0,Math.min(1,(roundElapsed()-780)/90));if(late>0&&state==='play'){const radius=30+late*110;ctx.globalAlpha=late*.9;ctx.drawImage(energyHalo,W/2-radius,H/2-radius-8,radius*2,radius*2);if(late>=.66){ctx.globalAlpha=Math.min(1,(late-.6)*2.5);ctx.drawImage(energyHalo,W/2-65,H/2-73,130,130);}}
 if(designFinalBoss&&designFinalBoss.hp>0){const e=designFinalBoss;ctx.fillStyle='#130e1ee8';ctx.fillRect(W*.25,94,W*.5,44);ctx.font='600 14px NMB';ctx.textAlign='center';ctx.fillStyle='#ff8ca6';ctx.fillText('INDIVISIBLE / '+(e.shieldHP>0?'ADAPTIVE SHIELD':'VULNERABLE ×3'),W/2,112);ctx.fillStyle=e.shieldHP>0?'#df5f91':'#a9eee3';ctx.fillRect(W*.25+8,123,(W*.5-16)*Math.max(0,e.shieldHP>0?e.shieldHP/e.shieldMax:e.hp/e.maxHp),5);}
 for(const d of designDeaths){const q=ringProject(d.x,d.y);ctx.globalAlpha=Math.max(0,d.life/.8);for(let i=0;i<8;i++){const a=i*Math.PI/4,t=1-d.life/.8,x=q.x+Math.cos(a)*t*d.radius,y=q.y+Math.sin(a)*t*d.radius*.6;ctx.fillStyle=i%2?'#ff617b':'#943447';ctx.fillRect(x,y,5,8);}}
 ctx.restore();if(state==='play'){if(roundElapsed()>=840){hudText('notice',designFinalBoss?'INDIVISIBLE / DISCHARGE LOCKED':'DISCHARGE IMMINENT');$('notice').style.opacity=String(.45+.55*(.5+.5*Math.sin((roundElapsed()-840)*(3+Math.min(60,roundElapsed()-840)*.22))));}}
}


function drawPilotLocator(){
 if(!p||drop>0)return;const s=screenPoint(p.x,p.y),z=1/cameraZoom;
 ctx.save();ctx.beginPath();ctx.moveTo(s.x-5*z,s.y+8*z);ctx.lineTo(s.x,s.y+11*z);ctx.lineTo(s.x+5*z,s.y+8*z);ctx.strokeStyle='#152f38';ctx.lineWidth=3.5*z;ctx.stroke();ctx.strokeStyle='#b5e9e9';ctx.lineWidth=1.15*z;ctx.stroke();ctx.restore();
}
function drawConvergenceClone(){if(!p?.blkMythic||drop>0||!relicArt.pilot)return;const a=p.echoAim??aim,dir=relicPilotDirection(),scale=GAME.presentation.pilotScale*.24,q=screenPoint(p.x-Math.sin(a)*13,p.y+Math.cos(a)*13);ctx.save();ctx.translate(q.x,q.y);ctx.globalAlpha=.68;ctx.drawImage(relicArt.pilot,(dir%4)*256+76,Math.floor(dir/4)*384+168,100,58,-52*scale,-192*scale,100*scale,58*scale);ctx.restore();}
/* Developer shortcuts for testing late builds. Shift+L: bank 50 levels (pick them from the level bank as usual).
   Shift+K: gain 50 levels and auto-pick a random offered card for each. */
function devAddLevels(n,autoPick){
 if(!p||!['play','pause','upgrade'].includes(state))return;if(state==='pause')togglePause();
 for(let i=0;i<n;i++){xp+=need;bankLevels();}
 if(autoPick){let guard=n*3;while((pendingUpgrades>0||state==='upgrade')&&guard-->0){if(state!=='upgrade')openBank();if(state!=='upgrade')break;const b=currentOfferButtons[Math.floor(Math.random()*currentOfferButtons.length)];if(!b)break;b.click();}}
 hudText('notice','DEVELOPER · +'+n+' LEVELS'+(autoPick?' (AUTO-PICKED)':' BANKED'));
}
addEventListener('keydown',e=>{if(!e.shiftKey||e.repeat)return;if(e.code==='KeyL'||e.code==='KeyK'){e.preventDefault();e.stopImmediatePropagation();devAddLevels(50,e.code==='KeyK');}},true);
