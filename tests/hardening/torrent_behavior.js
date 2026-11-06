// T14 owner contracts and seeded controlled positioning diagnostics.
const results={},savedTerrain=terrain;terrain=()=>[]; // Flat arena isolates the authored movement rates.
function resetTorrent(){
 __equivReset();fresh();equip();p.x=p.y=0;p.inv=1e9;p.speed=215;
 enemies.length=0;clearSpatialGrid();rocks.length=0;hives.clear();resetResponseArtillery();
 RESPONSE.intelligence=0;RESPONSE.learning=0;liveOVR.active=false;
}
function spawnTorrent(x,y,type=7){const e=makeEnemy();check(e,'admission');configureProbe(e,type,false);Object.assign(e,{x,y,emerge:0,hp:1e9,maxHp:1e9,fire:1e9,knockTime:0});markGridDirty(e);return e;}
function cover(x,y){for(let i=0;i<3;i++)spawnTorrent(x+(i-1)*15,y+(i%2)*15,0);}
function testTorrent(name,fn){resetTorrent();const value=fn();results[name]={pass:true,...value};}
function think(n=1){for(let i=0;i<n;i++){time+=1/60;aiTick++;updateSiegeSwarm(1/60);updateDirtyGrid();}}
function median(values){const v=[...values].sort((a,b)=>a-b);return v[Math.floor(v.length/2)];}
testTorrent('range-admits-only-live-emerged-unheld-torrents',()=>{
 const inside=spawnTorrent(880,0),far=spawnTorrent(880.01,0),dead=spawnTorrent(100,0),emerging=spawnTorrent(200,0),captured=spawnTorrent(300,0);
 dead.hp=0;emerging.emerge=.5;captured.captured=true;spawnTorrent(400,0,4);
 fireArtilleryVolley();check(artilleryVolleys.length===1,'missing volley');const v=artilleryVolleys[0];
 check(v.count===1&&v.bats.length===1&&v.bats[0]===inside,'range/state admission wrong');
 const positions=JSON.stringify(artilleryShells.map(s=>[s.x,s.y]));far.x=100;inside.x=1500;
 updateArtillery(.01);check(v.count===1&&JSON.stringify(artilleryShells.map(s=>[s.x,s.y]))===positions,'committed field moved');return {count:v.count};
});
testTorrent('out-of-range-only-does-not-fire',()=>{spawnTorrent(881,0);fireArtilleryVolley();check(!artilleryVolleys.length&&!artilleryShells.length,'remote volley');});
for(const [intelligence,expected] of [[-1,10],[0,10],[.5,9],[1,8],[2,8]])testTorrent('beat-'+intelligence,()=>{
 RESPONSE.intelligence=intelligence;resetResponseArtillery();check(artilleryClock===expected,'reset interval');spawnTorrent(800,0);p.inv=1e9;
 const volleys=[];let id=artilleryVolleyId;
 for(let tick=1;tick<=expected*60*3+3;tick++){updateArtillery(1/60);if(artilleryVolleyId!==id){volleys.push(tick/60);id=artilleryVolleyId;}}
 check(volleys.length===3,'beat count');const intervals=volleys.slice(1).map((t,i)=>t-volleys[i]);check(intervals.every(t=>Math.abs(t-expected)<=1/60+1e-9),'intelligence divided twice');return {seconds:volleys,intervals};
});
testTorrent('radial-approach-and-band-hold',()=>{
 cover(850,0);const e=spawnTorrent(1000,0);rebuildTorrentField();steerTorrent(e,1);check(torrentMove.x<e.x&&Math.abs(torrentMove.x-e.x)<=e.speed,'family approach speed');
 e.x=800;rebuildTorrentField();steerTorrent(e,1);check(torrentMove.x===e.x&&torrentMove.y===e.y,'supported solo Torrent did not hold band');
});
for(const playerSpeed of [215,430])for(const mode of ['running','firing'])testTorrent('chase-'+playerSpeed+'-'+mode,()=>{
 p.speed=playerSpeed;cover(800,0);const e=spawnTorrent(650,0);rebuildTorrentField();const before=e.x-p.x;steerTorrent(e,.1);e.x=torrentMove.x;e.y=torrentMove.y;
 check(Math.abs(e.x-650-playerSpeed*.9*.1)<1e-8,'retreat rate');p.x+=playerSpeed*(mode==='running'?1.45:.82)*.1;
 check(mode==='running'?e.x-p.x<before:e.x-p.x>before,'chase outcome');return {before,after:e.x-p.x};
});
testTorrent('swarm-membership-exact-across-cells-and-states',()=>{
 const group=[spawnTorrent(299,0,0),spawnTorrent(301,0,0),spawnTorrent(300,1,0)];spawnTorrent(300,0);rebuildTorrentField();check(torrentInSwarm(300,0),'boundary group missed');
 group[0].captured=true;rebuildTorrentField();check(!torrentInSwarm(300,0),'captured counts');group[0].captured=false;group[1].emerge=.1;rebuildTorrentField();check(!torrentInSwarm(300,0),'emerging counts');group[1].emerge=0;group[2].hp=0;rebuildTorrentField();check(!torrentInSwarm(300,0),'dead counts');
});
testTorrent('isolated-in-band-torrent-seeks-nearest-group',()=>{
 cover(-700,0);const e=spawnTorrent(800,0);rebuildTorrentField();steerTorrent(e,.1);check(torrentMove.x<800,'unsupported band held');
});
testTorrent('empty-swarm-is-finite-and-still-retreats',()=>{
 const e=spawnTorrent(0,0);rebuildTorrentField();steerTorrent(e,.1);check(Number.isFinite(torrentMove.x)&&Number.isFinite(torrentMove.y)&&Math.hypot(torrentMove.x,torrentMove.y)>0,'overlap degenerate');
});
testTorrent('soft-spacing-separates-coincident-torrents',()=>{
 cover(800,0);const a=spawnTorrent(800,0),b=spawnTorrent(800,0);rebuildTorrentField();steerTorrent(a,.1);const ax=torrentMove.x,ay=torrentMove.y;steerTorrent(b,.1);
 check(Math.hypot(ax-torrentMove.x,ay-torrentMove.y)>0,'coincident pair did not separate');check(Math.hypot(ax-a.x,ay-a.y)<=a.speed*.1+1e-8,'spacing exceeded speed');
});
testTorrent('actual-owner-retreat-ignores-linked-orbit-and-stutter',()=>{
 cover(700,0);const e=spawnTorrent(650,0);const brain=spawnTorrent(500,0,6);check(responseLink(brain,e),"link admission");brain.response.recruitAt=Infinity;rebuildEnemyGrid();const x=e.x;think(4);check(Math.abs(e.x-x-215*.9*4/60)<1e-7,'linked orbit/stutter changed retreat '+JSON.stringify({x,eX:e.x,y:e.y,speed:p.speed,id:e.id,aiTick,knock:e.knockTime}));
});
testTorrent('stasis-and-knockback-preserved',()=>{
 cover(750,0);const e=spawnTorrent(650,0);e.stasisUntil=time+10;e.stasisFactor=.5;rebuildEnemyGrid();think(4);check(Math.abs(e.x-650-215*.9*4/120)<1e-7,'stasis');e.knockTime=1;e.knockX=-100;e.knockY=0;const x=e.x;think(4);check(e.x<x,'knockback replaced');
});
testTorrent('seeded-band-spacing-swarm-acceptance',()=>{
 // Controlled reachable crowd, real staggered movement. This is positioning
 // acceptance, not a natural survival/curve or a claim about arbitrary crowds.
 for(let i=0;i<120;i++){const a=i*Math.PI*2/120;const r=800+(Math.random()-.5)*80;const e=spawnTorrent(Math.cos(a)*r,Math.sin(a)*r,0);e.speed=e.baseSpeed=0;}
 const torrents=[];for(let i=0;i<12;i++){const a=i*Math.PI/6+.05;const e=spawnTorrent(Math.cos(a)*(680+i*20),Math.sin(a)*(680+i*20));torrents.push(e);}
 rebuildEnemyGrid();let inBand=0,inSwarm=0,total=0;const distances=[],nearest=[];
 for(let tick=0;tick<60*60;tick++){
  think();if(tick<600)continue;rebuildTorrentField();
  for(const e of torrents){const d=Math.hypot(e.x,e.y);distances.push(d);let near=Infinity;for(const q of torrents)if(q!==e)near=Math.min(near,Math.hypot(e.x-q.x,e.y-q.y));nearest.push(near);total++;if(d>=704-1e-8&&d<=880+1e-8)inBand++;if(torrentInSwarm(e.x,e.y))inSwarm++;}
 }
 const summary={medianDistance:median(distances),bandFraction:inBand/total,swarmFraction:inSwarm/total,medianNearest:median(nearest)};
 check(summary.medianDistance>=704&&summary.medianDistance<=880&&summary.bandFraction>=.8,'distance acceptance');check(summary.swarmFraction>=.8,'swarm acceptance');check(summary.medianNearest>=220,'spacing acceptance');return summary;
});
testTorrent('rebuild-reuses-buckets-and-does-not-retain-retired-owners',()=>{
 cover(800,0);spawnTorrent(800,0);rebuildTorrentField();const first=torrentCellPool[0],units=first.units,anchors=torrentAnchors[0];enemies.length=0;rebuildTorrentField();check(torrentAnchorCount===0&&torrentCellUsed===0&&torrentCellPool.every(b=>!b.units.length&&!b.torrents.length),'stale references');cover(800,0);rebuildTorrentField();check(torrentCellPool[0]===first&&first.units===units&&torrentAnchors[0]===anchors,'pool reuse');
});
terrain=savedTerrain;return results;
