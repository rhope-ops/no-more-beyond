__equivReset();beginMenu();$('open-skills').click();
snapshot('skills/open',{ui:skillDOM()});
const apex=SKILLS.find(n=>n.group==='BLK'&&(n.code==='P'||n.code==='CAP')); // v33 apex or T25 capstonecheck(apex,'BLK apex');
const route=memoryPath(apex).map(n=>n.id);check(route.length>1,'prerequisite route');
for(const id of route){
  const node=document.querySelector('#skill-wheel [data-node="'+id+'"]');check(node,'UI node '+id);node.click();
  snapshot('skills/selected/'+id,{ui:skillDOM()});
  check(!$('buy-skill').disabled,'affordable route node');$('buy-skill').click();
  check(rank(id)>0,'purchase via UI '+id);
  snapshot('skills/bought/'+id,{ui:skillDOM(),stored:metaStorage()});
}
check(rank(apex.id)===1,'apex owned');fresh();snapshot('skills/apex-start');
// Exercise every current node independently, including utility ranks above one.
// The same fixture is injected into the reference tree by equiv_scenarios.py.
beginMenu();fresh();
const nodeBaseline=structuredClone(p);
for(const node of SKILLS){
  meta.skills={[node.id]:node.max};
  p=structuredClone(nodeBaseline);
  designApplyNodes();
  snapshot('skills/node-gain/'+node.id);
}
