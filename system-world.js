/* WORLD system: live behavior consolidated from layered legacy files.
   Functions named X__Module are former wrapper layers, called in their original nesting order by X. */
function spireHeight(r){return r.ringRidge?r.h:spireHeight__base(r);}
function updateHives__Ring(dt){const cap=Math.min(24,1+Math.floor(roundElapsed()/45)),live=[...hives.values()].filter(h=>!h.destroyed).length,threshold=nextKillEruption;if(live>=cap)nextKillEruption=Infinity;updateHives__base(dt);if(live>=cap)nextKillEruption=threshold;}
function updateHives(dt){if(!designFinalBoss)return updateHives__Ring(dt);}
function wallRadius__base(){return Math.min(210,p.drnRange*.62)*Math.min(1,droneAge/.4);}
function wallRadius(){return wallRadius__base()*(p?.designOrbitRadius||1);}
function closestRelicLoot__base(x,y){
 const cx=Math.floor(x/64),cy=Math.floor(y/64);let best=null,bestD=Infinity;
 for(let xx=cx-1;xx<=cx+1;xx++)for(let yy=cy-1;yy<=cy+1;yy++){
  const b=relicLootGrid.get(xx*65536+yy);if(!b)continue;
  for(const g of b){const d=(g.x-x)**2+(g.y-y)**2;if(d<bestD){bestD=d;best=g;}}
 }
 if(best)return best;
 // Rare capacity fallback; only 768 entries, no repeated growing allocation.
 for(const g of gems){const d=(g.x-x)**2+(g.y-y)**2;if(d<bestD){bestD=d;best=g;}}
 return best;
}
function closestRelicLoot(x,y){const cx=Math.floor(x/64),cy=Math.floor(y/64),slot=(cx&63)*64+(cy&63),key=cx*65536+cy,old=siegeLootNear[slot];if(siegeLootNearKeys[slot]===key&&old?.siegeGemAlive)return old;const q=closestRelicLoot__base(x,y);siegeLootNearKeys[slot]=key;siegeLootNear[slot]=q;return q;}
function addGem(...args){const n=gems.length;addRelicGem(...args);if(gems.length>n)gems.at(-1).siegeGemAlive=true;}
function relicRadius__base(s,r,label){
 const z=1/cameraZoom;ctx.fillStyle='#0c58721a';ctx.strokeStyle='#a5e4e9';ctx.lineWidth=2*z;ctx.beginPath();ctx.ellipse(s.x,s.y,r*1.225,r*.707,0,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.strokeStyle='#a8e8e9';ctx.lineWidth=1.2*z;ctx.beginPath();for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.moveTo(s.x+Math.cos(a)*r*1.225,s.y+Math.sin(a)*r*.707);ctx.lineTo(s.x+Math.cos(a)*(r*1.225+5*z),s.y+Math.sin(a)*(r*.707+5*z));}ctx.stroke();
 if(label){ctx.fillStyle='#d5f3ef';ctx.font='500 '+11*z+'px NMB';ctx.textAlign='center';ctx.fillText(label,s.x,s.y+r*.707+19*z);}
}
function relicRadius(s,r,label){ctx.save();relicRadius__base(s,r,'');ctx.restore();}
function buildProjected(){if(!projectedAtlas.length&&!buildRelicProbes())buildProjected__base();}
function buildMachineArt__base(){buildPilotFrames()}
function buildMachineArt(){if(!machineFrames.length&&!buildRelicPilot())buildMachineArt__base();}
function buildRelicProbes__base(){
 if(!relicArt.probes)return false;
 projectedAtlas.length=giantAtlas.length=0;
 for(let type=0;type<GAME.probes.length;type++){
  projectedAtlas[type]=[];giantAtlas[type]=[];
  for(const giant of [false,true])for(let mirror=0;mirror<2;mirror++)for(let frame=0;frame<4;frame++){
   const h=giant?128:type===2?124:112,w=giant?124:type===2?112:104,c=relicCanvas(w,h),g=c.getContext('2d'),scale=(h-8)/256,dx=(w-256*scale)/2,dy=3+(frame===1?-.7:frame===3?.7:0);
   g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.save();if(mirror){g.translate(w,0);g.scale(-1,1);}
   g.drawImage(relicArt.probes,((type%6)%3)*256,Math.floor((type%6)/3)*256,256,256,dx,dy,256*scale,256*scale);g.restore();
   c.anchorX=w/2;c.anchorY=dy+220*scale;c.fullW=giant?128:type===2?114:88;c.fullH=giant?128:type===2?72:56;c.renderScale=giant?.7:.40;
   // The source has two mirrored facings, not twelve independent paintings. Share identical cells.
   for(let dir=mirror*6;dir<(mirror+1)*6;dir++)(giant?giantAtlas:projectedAtlas)[type][dir*4+frame]=c;
  }
 }
 return true;
}
function buildRelicProbes(){const ok=buildRelicProbes__base();buildConvergenceProbeAtlas();return ok;}
function terrain__base(){return makeRingTerrain();}
function terrain__SiegeArt(){return terrain__base().filter(r=>!r.ringRidge);}
function terrain(...args){const base=terrain__SiegeArt(...args),keys=new Set(base.map(hiveKey));for(const h of hives.values())if(!h.r.designTransformed&&!keys.has(hiveKey(h.r))){base.push(h.r);keys.add(hiveKey(h.r));}return base;}
function spireStyle__base(r){if(r.style&&r.styleSeed===r.seed)return r.style;let v=Math.floor(hash(r.seed*31,17)*5);r.styleSeed=r.seed;return r.style=GAME.spireTypes[v]}
function spireStyle(r){const style=spireStyle__base(r);if(r.mega)return {...style,color:'#ffffff'};const roster=r.roster;if(roster)return {...style,color:GAME.probes[roster[1]]?.color||style.color};return style;}
function awakenSpire__Ring(r,...args){if(r.ringRidge)return;return awakenSpire__base(r,...args);}
function awakenSpire__Siege(r,...args){const out=awakenSpire__Ring(r,...args),h=hives.get(hiveKey(r));if(h&&r.spawnRole==='boss'&&!h.siegeHull){h.hp=h.maxHp*=2;h.siegeHull=true;}return out;}
function awakenSpire(r,...args){if(designFinalBoss)return;if(!r.mega&&!r.finalSpire&&!r.designSized){r.designSized=true;r.r*=.78;r.h*=.86;}return awakenSpire__Siege(r,...args);}
