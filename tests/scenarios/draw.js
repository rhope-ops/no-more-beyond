__equivReset();
const counts={};
for(const name of ['drawImage','fill','stroke','fillRect','clearRect','fillText','arc','lineTo']){
  const original=CanvasRenderingContext2D.prototype[name];
  CanvasRenderingContext2D.prototype[name]=function(...args){counts[name]=(counts[name]||0)+1;return original.apply(this,args);};
}
function renderPhase(label){for(const key of Object.keys(counts))counts[key]=0;snapshot(label,{drawCalls:counts});}
renderPhase('draw/menu');beginMenu();$('open-skills').click();renderPhase('draw/skills');
fresh();equip();p.inv=1e9;targetRing(12);step(10);renderPhase('draw/combat');
buildOffers();state='upgrade';$('up').classList.remove('hidden');renderPhase('draw/draft');
state='play';$('up').classList.add('hidden');const visibleBoss=spawnSiegeBoss(1);
check(visibleBoss,'draw boss');Object.assign(visibleBoss,{x:p.x+50,y:p.y+50,emerge:0});markGridDirty(visibleBoss);
step(150);check(visible(visibleBoss.x,visibleBoss.y,200),'boss stays in draw view');renderPhase('draw/boss');
designFinalDefeated=true;beginCataclysm();step(220);renderPhase('draw/discharge');
step(Math.ceil((GAME.round.finaleSeconds-finaleTime+.1)*60));renderPhase('draw/results');
