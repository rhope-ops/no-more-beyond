/* v30 / Memory Circle. One event-driven wheel; no gameplay-frame DOM work. */
const MEMORY={schema:30,colors:{offense:'#dfae88',defense:'#96cfc3',utility:'#b4abd8'},roles:['Foundation','Specialization','Keystone']};
const MEMORY_CLUSTERS=[
 {id:'breach',name:'Breach',branch:'offense',angle:-130,theme:'Cut corridors. Follow through.',ids:['vector1','vector2','vector3','vector4','vector6','vector5'],codes:['RM','BW','PM','CP','VC','GC']},
 {id:'thermal',name:'Thermal',branch:'offense',angle:-90,theme:'Exchange heat between instruments.',ids:['thermal1','thermal4','thermal5','thermal2','thermal3','thermal6'],codes:['TC','DS','HX','WA','TF','SF']},
 {id:'resonance',name:'Resonance',branch:'offense',angle:-50,theme:'Exploit criticals, mass and repetition.',ids:['reson1','reson2','reson3','reson4','reson5','reson6'],codes:['CE','PB','SF','MS','HC','RC']},
 {id:'phase',name:'Phase',branch:'defense',angle:-10,theme:'Survive contact. Escape decisively.',ids:['phase1','phase2','phase3','phase4','phase5','phase6'],codes:['FS','PB','SS','RA','EM','SD']},
 {id:'recovery',name:'Recovery',branch:'defense',angle:30,theme:'Keep moving. Rebuild protection.',ids:['bastion1','bastion2','bastion3','bastion4','bastion5','bastion6'],codes:['RC','GI','MR','ER','OR','MF']},
 {id:'reprisal',name:'Reprisal',branch:'defense',angle:70,theme:'Turn pressure into a counterattack.',ids:['reprisal1','reprisal3','reprisal5','reprisal2','reprisal4','reprisal6'],codes:['RF','FR','RP','PC','BS','MU']},
 {id:'drafting',name:'Drafting',branch:'utility',angle:110,theme:'Shape a build without prescribing it.',ids:['draft1','draft2','draft3','draft4','draft5','draft6'],codes:['+1','RR','BN','GT','PE','MS']},
 {id:'salvage',name:'Salvage',branch:'utility',angle:150,theme:'Recovered energy becomes momentum.',ids:['assim1','assim2','assim3','assim4','assim5','assim6'],codes:['WC','TM','EV','DL','CC','AH']},
 {id:'command',name:'Command',branch:'utility',angle:190,theme:'Manual intent coordinates support.',ids:['command1','command2','command3','command4','command5','command6'],codes:['BR','HM','OA','DF','EO','SA']}
];
const memoryButtons=new Map(),memoryEdges=[];
let memorySelected='r_phase1';
function memoryNode(id){return SKILLS.find(n=>n.id===id);}
function memoryCostAt(n,r){return n.cost+r*2;}
function memoryInvested(nodes,skills){let total=0;for(const n of nodes)for(let r=0;r<Math.min(n.max,Math.max(0,Math.floor(Number(skills?.[n.id])||0)));r++)total+=memoryCostAt(n,r);return total;}
function makeMemoryNodes(previous){
 const nodes=[];
 for(const cluster of MEMORY_CLUSTERS)cluster.ids.forEach((key,i)=>{
  const old=previous.find(n=>n.id==='r_'+key),tier=i<3?0:i<5?1:2;
  const n={...old,cluster:cluster.id,slot:i,code:cluster.codes[i],ring:tier,requires:null,requiresAny:i>=3&&i<5?cluster.ids.slice(0,3).map(k=>'r_'+k):[],requiresAll:i===5?cluster.ids.slice(3,5).map(k=>'r_'+k):[],cost:tier===0?3:tier===1?12:30};
  nodes.push(n);
 });
 const amend=(id,values)=>Object.assign(nodes.find(n=>n.id==='r_'+id),values);
 amend('vector1',{description:'SLC cut and arrival explosion deal 20% more damage. Does not grant shadows.'});
 amend('vector3',{name:'Pressure Mark',description:'BLK marks a surviving target for two seconds. Its next SLC, SWP, NAM, DRN or CLR hit consumes the mark for 25% more damage. Does not grant pierce.'});
 amend('vector4',{description:'Each manual SWP volley adds one perpendicular crossing pass at 70% damage. Automatic sweeps do not gain this extra pass.'});
 amend('vector5',{condition:'Requires the Legion Mythic during a run.',description:'Legion shadows release a radial BLK volley on arrival. This node improves unlocked shadows; it never grants them.'});
 amend('thermal1',{name:'Thermal Coupler',description:'After manually firing SWP, CLR charges 35% faster for four seconds. Does not grant lingering fire.'});
 amend('thermal2',{condition:'Requires a source of lingering fire during a run.',description:'Fire scorches a victim for 1.2 seconds. Subsequent hits from any weapon deal 20% more damage while scorched.'});
 amend('thermal3',{condition:'Requires a source of lingering fire during a run.',description:'Burning kills restore 0.5 vitality, at most once every 0.1 seconds. Maximum five vitality per second.'});
 amend('thermal6',{description:'NAM detonations leave three burning seams. Each lasts four seconds and deals 40 base damage per second, scaled with the run. Automatic seams retain quarter strength and reduced size.'});
 amend('reson1',{description:'Critical hits build a two-second resonance chain, up to 20% bonus damage and four extra percentage points of critical chance.'});
 amend('reson3',{condition:'Requires DRN Automation during a run.',description:'DRN hunters prioritize ranged probes, then aura commanders, then the nearest remaining enemies. Never bypasses Automation acquisition.'});
 amend('reson4',{description:'NAM captured-mass scaling uses exponent 0.65 instead of 0.5. Manual and automatic cores both benefit.'});
 amend('reson5',{description:'CLR gains two aftershocks. Successive forward aftershocks deal 10% more damage per step, up to 2.2 times their base power. Automatic aftershocks retain quarter strength.'});
 amend('reson6',{condition:'Requires one or more Mythics during a run.',description:'Each acquired Mythic increases all weapon damage by 25%. Supports multiple Mythics without granting one.'});
 amend('phase5',{description:'Contact and SLC immunity last 0.25 seconds longer.'});
 amend('reprisal4',{description:'Each elite kill grants a shield worth 10% maximum vitality. Store up to 25% maximum vitality.'});
 amend('bastion5',{description:'At full vitality, half your regeneration builds a shield worth up to 20% maximum vitality. Recovery Cycle contributes only when unlocked.'});
 amend('bastion3',{description:'While manually charging CLR, gain 30 percentage points of damage reduction. Combined reduction is capped at 75%.'});
 amend('bastion6',{name:'Moving Fortress',condition:'Requires an active DRN deployment during a run.',description:'After moving continuously for 1.5 seconds, the manually deployed DRN wall deals double damage. Stopping resets the bonus. Automatic hunter shots are unaffected.'});
 amend('draft1',{cost:8,description:'Permanently add exactly one upgrade-card choice. One acquisition; cannot be ranked again.'});
 amend('draft2',{description:'Gain one reroll per run per rank, up to ten. Independent of Possibility and Erasure.'});
 amend('draft3',{description:'Gain one banish per run per rank, up to ten. Independent of Possibility and Revision.'});
 amend('draft5',{condition:'Both participating weapons still need a named Legendary.',description:'Qualified hybrids become eligible from seven minutes instead of eight. Does not bypass their weapon requirements.'});
 amend('draft6',{condition:'The weapon still needs both of its named Legendaries.',description:'Qualified Mythics receive protected offers from eight minutes instead of nine. Does not bypass their Legendary requirements.'});
 amend('command1',{description:'The opening draft displays all four weapon blueprints. Your first acquired weapon also receives one Common Force adaptation.'});
 amend('command2',{condition:'Requires DRN Automation during a run.'});
 amend('command3',{condition:'Requires SWP Automation during a run.'});
 amend('command4',{description:'Each acquired weapon adds 0.75 seconds to manual DRN deployment, including BLK and SLC. Automatic hunter shots keep their separate cycle.'});
 amend('command5',{condition:'Requires at least one Automation during a run.'});
 amend('command6',{description:'Every 250 elite kills add an activation to your least-invested owned weapon except SLC. DRN also gains a hunter shot. Existing weapon limits apply.'});
 return nodes;
}
// Enumerate the small dependency graph. Shared prerequisites are charged once.
// Alternative paths are deterministic: least total cost, then existing node order.
function memoryPlans(n,seed=new Set(),visiting=new Set()){
 if(!n||visiting.has(n.id))return [];
 if(seed.has(n.id))return [seed];
 const next=new Set(visiting);next.add(n.id);let plans=[new Set(seed)];
 for(const id of n.requiresAll||[]){if(rank(id))continue;plans=plans.flatMap(plan=>memoryPlans(memoryNode(id),plan,next));}
 const alternatives=n.requiresAny||[];
 if(alternatives.length&&!alternatives.some(id=>rank(id)))plans=plans.flatMap(plan=>alternatives.some(id=>plan.has(id))?[plan]:alternatives.flatMap(id=>memoryPlans(memoryNode(id),plan,next)));
 return plans.map(plan=>{const out=new Set(plan);out.add(n.id);return out;});
}
function memoryPath(n){
 if(!n||rank(n.id)>=n.max)return [];
 let best=null,cost=Infinity;
 for(const ids of memoryPlans(n)){const c=[...ids].reduce((s,id)=>s+skillCost(memoryNode(id)),0);if(c<cost){best=ids;cost=c;}}
 return best?[...best].map(memoryNode):[];
}
function memoryPoint(n){const c=MEMORY_CLUSTERS.find(q=>q.id===n.cluster),i=n.slot,offset=i<3?[-13,0,13][i]:i<5?[-8,8][i-3]:0,a=(c.angle+offset)*Math.PI/180,r=i<3?280:i<5?350:425;return{x:500+Math.cos(a)*r,y:500+Math.sin(a)*r};}
function memoryRequirement(n){if(n.requiresAll.length)return 'Requires both specializations in '+MEMORY_CLUSTERS.find(c=>c.id===n.cluster).name+'.';if(n.requiresAny.length)return 'Requires any one foundation in this cluster.';return 'Independent entry / no prerequisite.';}
function memoryRemaining(n){return memoryPath(n).reduce((s,q)=>s+skillCost(q),0);}
function memoryStatus(){const owned=SKILLS.filter(n=>rank(n.id)>0).length,total=memoryInvested(SKILLS,meta.skills);$('tree-refund').textContent=(meta.memoryNotice?meta.memoryNotice+' / ':'')+owned+' / 54 INTEGRATED · '+total.toLocaleString()+' ECHOES INVESTED';}
function renderMemorySkills(selected){
 memorySelected=memoryNode(selected)?selected:memoryNode(memorySelected)?memorySelected:'r_phase1';
 const root=$('skill-wheel');root.replaceChildren();memoryButtons.clear();memoryEdges.length=0;
 let svg=document.createElementNS?document.createElementNS('http://www.w3.org/2000/svg','svg'):document.createElement('svg');svg.setAttribute('viewBox','0 0 1000 1000');svg.setAttribute('aria-hidden','true');svg.className='memory-map';
 let markup='<defs><pattern id="memory-grid" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" fill="none" stroke="#173039" stroke-width="0.5"/></pattern></defs><rect width="1000" height="1000" fill="url(#memory-grid)"/>';
 for(const r of [145,280,350,425])markup+='<circle cx="500" cy="500" r="'+r+'" fill="none" stroke="#233c44" stroke-width="1"/>';
 for(const deg of [-150,-30,90]){const a=deg*Math.PI/180;markup+='<path d="M'+(500+Math.cos(a)*147)+' '+(500+Math.sin(a)*147)+'L'+(500+Math.cos(a)*474)+' '+(500+Math.sin(a)*474)+'" stroke="#3b5158" stroke-width="1"/>';}
 const svgText=[];
 for(const c of MEMORY_CLUSTERS){const a=c.angle*Math.PI/180;svgText.push('<text x="'+(500+Math.cos(a)*425)+'" y="'+(505+Math.sin(a)*425+(Math.sin(a)<0?-49:64))+'" fill="'+MEMORY.colors[c.branch]+'">'+c.name.toUpperCase()+'</text>');}
 markup+='<g text-anchor="middle" font-family="NMB" font-size="18" letter-spacing="1">'+svgText.join('')+'</g>';
 for(const n of SKILLS)for(const id of [...n.requiresAny,...n.requiresAll]){const a=memoryPoint(memoryNode(id)),b=memoryPoint(n),key=id+':'+n.id;markup+='<path data-memory-edge="'+key+'" d="M'+a.x+' '+a.y+'L'+b.x+' '+b.y+'" stroke="#30464e" fill="none" stroke-width="1.3"/>';memoryEdges.push({id,key,to:n.id});}
 svg.innerHTML=markup;root.append(svg);
 const center=document.createElement('div');center.className='wheel-core memory-core';center.innerHTML='<i aria-hidden="true"></i><small>ECHOES</small><strong>'+meta.echoes.toLocaleString()+'</strong><span>THE MEMORY CIRCLE</span>';root.append(center);
 for(const n of SKILLS){const q=memoryPoint(n),b=document.createElement('button');b.type='button';b.skillId=n.id;b.className='skill-node memory-node '+n.branch+(n.slot===5?' keystone':'');b.style.left=q.x/10+'%';b.style.top=q.y/10+'%';b.style.setProperty('--branch',MEMORY.colors[n.branch]);b.setAttribute('data-memory-node',n.id);b.setAttribute('aria-label',n.name+'. '+MEMORY.roles[n.ring]+'. '+rank(n.id)+' of '+n.max+'. '+n.description);b.title=n.name+' / '+rank(n.id)+' of '+n.max;b.innerHTML='<b>'+n.code+'</b><small>'+rank(n.id)+' / '+n.max+'</small><span class="memory-tooltip">'+n.name+'</span>';b.onclick=()=>showMemorySkill(n.id);b.onkeydown=e=>memoryNavigate(e,n);root.append(b);memoryButtons.set(n.id,b);}
 showMemorySkill(memorySelected);memoryStatus();updateMetaStatus();
}
function memoryNavigate(e,n){if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))return;e.preventDefault();const a=memoryPoint(n),axis=e.code==='ArrowLeft'?[-1,0]:e.code==='ArrowRight'?[1,0]:e.code==='ArrowUp'?[0,-1]:[0,1];let best=null,score=Infinity;for(const q of SKILLS){if(q===n)continue;const b=memoryPoint(q),dx=b.x-a.x,dy=b.y-a.y,dot=dx*axis[0]+dy*axis[1];if(dot<=1)continue;const s=Math.hypot(dx,dy)+Math.abs(dx*axis[1]-dy*axis[0])*2;if(s<score){score=s;best=q;}}if(best){showMemorySkill(best.id);memoryButtons.get(best.id)?.focus?.();}}
function showMemorySkill(id){
 const n=memoryNode(id);if(!n)return;memorySelected=id;const cluster=MEMORY_CLUSTERS.find(c=>c.id===n.cluster),path=memoryPath(n),pathIDs=new Set(path.map(q=>q.id)),cost=path.reduce((s,q)=>s+skillCost(q),0),maxed=rank(id)>=n.max;
 for(const q of SKILLS){const b=memoryButtons.get(q.id);if(!b)continue;b.className='skill-node memory-node '+q.branch+(q.slot===5?' keystone':'')+(rank(q.id)?' owned':'')+(q.id===id?' selected':'')+(pathIDs.has(q.id)&&q.id!==id?' on-path':'');b.setAttribute('aria-pressed',String(q.id===id));}
 const root=$('skill-wheel');for(const edge of memoryEdges){const el=root.querySelector?.('[data-memory-edge="'+edge.key+'"]');if(!el)continue;const active=pathIDs.has(edge.to)&&(pathIDs.has(edge.id)||rank(edge.id));el.setAttribute('stroke',active?MEMORY.colors[n.branch]:rank(edge.id)&&rank(edge.to)?'#6d9a92':'#30464e');el.setAttribute('stroke-width',active?'2.8':'1.3');el.setAttribute('opacity',active?'1':'.65');}
 $('skill-branch').textContent=n.branch.toUpperCase()+' / '+cluster.name.toUpperCase()+' / '+MEMORY.roles[n.ring].toUpperCase();$('skill-name').textContent=n.name;$('skill-desc').textContent=n.description;$('skill-condition').textContent=n.condition||cluster.theme;$('skill-condition').setAttribute('data-conditional',String(!!n.condition));
 $('skill-rank').textContent='RANK '+rank(id)+' / '+n.max;$('skill-cost').textContent=maxed?'FULLY INTEGRATED':(path.length>1?'PATH / ':'NEXT RANK / ')+cost.toLocaleString()+' ECHOES';
 $('skill-prereq').textContent=memoryRequirement(n);
 $('skill-path').innerHTML=path.length>1?'<span>AUTO-INTEGRATE / LOWEST-COST VALID PATH</span>'+path.map(q=>'<div><b>'+q.name+'</b><em>'+skillCost(q)+'</em></div>').join(''):'<span>'+(maxed?'This node is complete.':n.ring?'Prerequisites already integrated.':'Available from your first descent.')+'</span>';
 const b=$('buy-skill');b.disabled=state!=='menu'||maxed||!path.length||meta.echoes<cost;b.textContent=maxed?'FULLY INTEGRATED':meta.echoes<cost?'NEED '+(cost-meta.echoes).toLocaleString()+' MORE ECHOES':'INTEGRATE '+(path.length>1?'PATH':'NODE')+' / '+cost.toLocaleString()+' ECHOES';b.onclick=()=>buyMemorySkill(n.id);
 $('skill-cluster-title').textContent=cluster.name.toUpperCase()+' / '+SKILLS.filter(q=>q.cluster===n.cluster&&rank(q.id)>0).length+' OF 6';const list=$('skill-cluster-list');list.replaceChildren();for(const key of cluster.ids){const q=memoryNode('r_'+key),row=document.createElement('button');row.type='button';row.className='memory-cluster-row'+(q.id===id?' selected':'');row.setAttribute('aria-pressed',String(q.id===id));row.setAttribute('aria-label','Inspect '+q.name);row.innerHTML='<i>'+q.code+'</i><b>'+q.name+'</b><small>'+rank(q.id)+' / '+q.max+'</small>';row.onclick=()=>showMemorySkill(q.id);list.append(row);}
 $('skill-detail').style.setProperty('--cluster',MEMORY.colors[n.branch]);memoryStatus();
}
function buyMemorySkill(id){const n=memoryNode(id);if(!n||state!=='menu'||rank(id)>=n.max)return false;const path=memoryPath(n),cost=path.reduce((s,q)=>s+skillCost(q),0);if(!path.length||meta.echoes<cost)return false;meta.echoes-=cost;for(const q of path)meta.skills[q.id]=rank(q.id)+1;meta.memoryNotice='';saveMeta();renderMemorySkills(id);return true;}
function resetMemorySkills(){if(state!=='menu')return false;const refund=memoryInvested(SKILLS,meta.skills);meta.echoes+=refund;meta.skills={};meta.memoryNotice=refund?refund.toLocaleString()+' ECHOES RETURNED / TREE RESET':'';saveMeta();renderMemorySkills(memorySelected);return refund;}
function installMemoryCircle(){
 const previous=SKILLS.map(n=>({...n}));SKILLS.splice(0,SKILLS.length,...makeMemoryNodes(previous));GAME.progression.skillNodes=54;GAME.progression.treeSchema=30;GAME.progression.skillClusters=9;
 const load=loadMeta;loadMeta=function(){let raw=null;try{raw=JSON.parse(localStorage.getItem('nmb-progression-v1')||'null');}catch{}load();if(raw?.treeSchema===26){const refund=memoryInvested(previous,raw.skills);meta.echoes+=refund;meta.skills={};meta.memoryNotice='MEMORY RESTRUCTURED / '+refund.toLocaleString()+' ECHOES RETURNED';}else meta.memoryNotice=raw?.memoryNotice||'';meta.treeSchema=30;meta.version=30;saveMeta();};
 skillPath=memoryPath;skillPathCost=memoryRemaining;buySkill=buyMemorySkill;canBuy=n=>state==='menu'&&rank(n.id)<n.max&&memoryPath(n).length>0&&meta.echoes>=memoryRemaining(n);resetSiegeSkills=resetMemorySkills;
 
 // Changed mechanics reuse existing combat traversals and bounded cast jobs.
 $('start').onclick=start;$('again').onclick=start;
 
 const deal=damageEnemy;damageEnemy=function(e,amount,source=damageSource,x=p.x,y=p.y){if(!p.memoryPressureMark)return deal(e,amount,source,x,y);const key=ringSource(source),marked=key&&key!=='BLK'&&!ringDamageFire&&time<(e.memoryMarkedUntil??-1),result=deal(e,amount*(marked?1.25:1),source,x,y);if(result>0){if(key==='BLK')e.memoryMarkedUntil=time+2;else if(marked)e.memoryMarkedUntil=-1;}return result;};
 const manual=ringManualCast;ringManualCast=function(key){manual(key);if(key==='SWP'&&ringRank('thermal1'))p.thermalCouplerUntil=time+4;};
 const orbital=updateOrbital;updateOrbital=function(dt){orbital(dt);if(clrHolding&&ringRank('thermal1')&&time<p.thermalCouplerUntil)clrWindup=Math.min(GAME.swarmTuning.clrCharge,clrWindup+dt/timeScale()*.35);};
 
}

/* start() steps from this module (formerly a wrapper layer); called in order by start(). */
function startAfterMemory(){if(state!=='play')return;p.memoryMovingTime=0;p.thermalCouplerUntil=-1;p.memoryPressureMark=!!ringRank('vector3');}

/* initPressureUI() steps from this module (formerly a wrapper layer); called in order by initPressureUI(). */
function initPressureUIAfterMemory(){$('reset-skills').onclick=resetMemorySkills;memoryStatus();}

/* updatePressure() steps from this module (formerly a wrapper layer); called in order by updatePressure(). */
function updatePressureAfterMemory(dt){if(state!=='play'||drop>0)return;if(ringRank('bastion6'))p.memoryMovingTime=p.ringMoving?(p.memoryMovingTime||0)+dt:0;}

/* makeEnemy() step from this module: decorate the enemy just created. Called by makeEnemy() in index.html. */
function makeEnemyAfterMemory(e,boss,source){e.memoryMarkedUntil=-1;}
