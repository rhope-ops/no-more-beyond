// Compare unaffected weapons and existing progression IDs with T27's main base.
// SWP's intentionally changed gameplay/preview is covered by swp_contracts.js.
__equivReset();fresh();equip();p.inv=1e9;targetRing(32);
const nodes=SKILLS.filter(n=>n.group==='SWP'),saved={};
for(const n of nodes)saved[n.id]=1;
meta.skills={...saved};saveMeta();meta.skills={};loadMeta();
check(nodes.length>0,'SWP save-node fixture');
check(nodes.every(n=>meta.skills[n.id]===1),'saved SWP ownership lost');
const saveEvidence={ids:nodes.map(n=>n.id),skills:meta.skills,echoes:meta.echoes,schema:meta.designSchema};
// Restart with no permanent bonuses to compare the active weapon systems.
meta.skills={};saveMeta();fresh();equip();p.inv=1e9;p.nvn=1e6;targetRing(32);
for(const weapon of ['BLK','SLC','NAM','DRN','CLR']){cast(weapon);step(150);}
return {saveEvidence,damage:Array.from(weaponTotals),enemies:entities(enemies),
 player:Object.fromEntries(['x','y','hp','max','nvn','damage','rate','count','dashRange','dashWidth','dashCooldown','slicePower','sliceCharges','sliceRecharge','nabRange','nabRadius','nabCooldown','nabDamage','nabCd','pathRange','pathWidth','pathCooldown','pathDamage','pathCd','drnRange','drnCooldown','drnDamage','drnCd','drnCount'].map(k=>[k,num(p[k])])),
 drone:{life:num(droneLife),age:num(droneAge)},clr:{holding:clrHolding,windup:num(clrWindup)},settings:{sound:meta.settings.sound,shake:meta.settings.shake,upgradeKey:meta.settings.upgradeKey}};
