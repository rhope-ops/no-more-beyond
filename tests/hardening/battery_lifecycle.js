// A volley keeps an owner/id pair. Recycling the owner object must not turn a
// later unrelated unit into that committed volley's visual source.
__equivReset();fresh();equip();p.inv=1e9;const battery=makeEnemy();configureProbe(battery,7,false);Object.assign(battery,{x:p.x+100,y:p.y+20,emerge:0});
RESPONSE.intelligence=0;fireArtilleryVolley();check(artilleryVolleys.length===1,'volley missing');const v=artilleryVolleys[0],id=battery.id,markers=artilleryShells.map(s=>[s.x,s.y,s.volley]);
const move=ctx.moveTo,lines=[];ctx.moveTo=function(x,y){lines.push([x,y]);return move.call(this,x,y);};
try{drawConvergenceArtillery();check(lines.some(q=>q[0]===battery.x&&q[1]===battery.y),'live battery threat line absent');lines.length=0;
 battery.hp=0;recycle(enemies,enemies.indexOf(battery),enemyPool);const replacement=makeEnemy();configureProbe(replacement,0,false);Object.assign(replacement,{x:p.x+400,y:p.y+400,emerge:0});check(replacement===battery&&replacement.id!==id,'factory did not reuse owner object');
 drawConvergenceArtillery();check(!lines.some(q=>q[0]===replacement.x&&q[1]===replacement.y),'recycled non-Battery inherited committed threat line');check(artilleryVolleys[0]===v&&JSON.stringify(artilleryShells.map(s=>[s.x,s.y,s.volley]))===JSON.stringify(markers),'visual guard changed committed volley');
 return {ownerId:id,replacementId:replacement.id,markers:markers.length,lines:lines.length};
}finally{ctx.moveTo=move;}
