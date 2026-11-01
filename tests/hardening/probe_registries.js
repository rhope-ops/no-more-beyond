__equivReset();fresh();equip();time=runClock=200;astralEliteUnlocked=true;p.numeralDps=GAME.elites.threshold;
const random=Math.random;let e;try{Math.random=()=>0;e=makeEnemy();}finally{Math.random=random;}
check(e&&e.prime,'real factory did not produce prime fixture');const count=primeUnits.filter(q=>q===e).length;check(count===1,'prime registered more than once in real factory: '+count);
configureProbe(e,0,false,false);check(!primeUnits.includes(e),'demoted prime retained role registration');
configureProbe(e,2,false,false);check(shieldEnemies.filter(q=>q===e).length===1,'shield registration missing/duplicate');configureProbe(e,0,false,false);check(!shieldEnemies.includes(e),'non-shield retained shield registration');
return {id:e.id,primeOccurrences:count,primeRegistry:primeUnits.length,shieldRegistry:shieldEnemies.length};
