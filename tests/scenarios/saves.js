__equivReset();beginMenu();
const foundation=SKILLS.find(n=>n.group==='BLK'&&n.code==='A1');
check(foundation&&buySkill(foundation.id),'buy permanent foundation');
snapshot('saves/bought',{stored:metaStorage()});
const refund=resetSiegeSkills();check(refund>0,'reset refunds investment');
snapshot('saves/reset',{refund,stored:metaStorage()});
check(buySkill(foundation.id),'re-buy foundation for new-run stats');
$('setting-shake').checked=false;$('setting-shake').dispatchEvent(new Event('change'));
$('setting-flourishes').checked=false;$('setting-flourishes').dispatchEvent(new Event('change'));
saveMeta();
for(const [win,seconds,eliminated] of [[false,95,80],[true,901,300]]){
  fresh();kills=eliminated;runClock=seconds;level=7;__equivAdvance(1000);
  finish(win);snapshot('saves/'+(win?'win':'loss'),{stored:metaStorage(),result:$('summary').textContent});
}
const expected=metaStorage();meta.echoes=0;meta.skills={};meta.runs=[];meta.settings={};loadMeta();
check(meta.runs.length===2,'loadMeta restores both run records');
snapshot('saves/reloaded',{stored:metaStorage(),expected});
fresh();snapshot('saves/new-run');
