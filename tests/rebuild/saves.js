const ranks=s=>JSON.stringify(Object.entries(s).filter(([,v])=>v>0).sort());
const key='nmb-progression-v1',out=[],proto=Storage.prototype,get=proto.getItem,set=proto.setItem;
const invested=nodes=>Object.fromEntries(nodes.slice(0,4).map(n=>[n.id,Math.min(2,n.max)]));
const fixtures=[['missing',null],['malformed','{'],['primitive','7'],['partial',{}],
 ['legacy',{echoes:17,skills:invested(ringLegacySkills)}],
 ['ring',{treeSchema:26,echoes:17,skills:invested(memory_previous)}],
 ['memory',{treeSchema:30,echoes:17,skills:invested(design_originalNodes)}],
 ['current',{treeSchema:33,designSchema:33,echoes:17,skills:invested(SKILLS),settings:{musicVolume:.25,effectsVolume:.35,v28Audio:true,swarmDensity:'extended',upgradeKey:'KeyV'}}],
 ['invalid-fields',{treeSchema:33,designSchema:33,echoes:'-7',skills:Object.fromEntries(SKILLS.map(n=>[n.id,999])),runs:[null,{}, {kills:2,seconds:4,level:1}],settings:{swarmDensity:'bad',sound:false}}],
 ['old-audio',{treeSchema:30,echoes:20,settings:{musicVolume:.65,effectsVolume:.8}}],
 ['read-failure',null],['write-failure',{treeSchema:26,echoes:5,skills:{}}]];
try {for(const [name,value] of fixtures){
 meta={version:1,echoes:3,skills:{},runs:[],settings:{sound:true,shake:true,flourishes:true}};saveAvailable=true;
 if(value===null) localStorage.removeItem(key);else set.call(localStorage,key,typeof value==='string'?value:JSON.stringify(value));
 const trace=[];let fail=name==='read-failure'||name==='write-failure';
 proto.getItem=function(k){if(k!==key)return get.call(this,k);trace.push(['read']);if(fail&&name==='read-failure')throw Error('fixture read');return get.call(this,k);};
 proto.setItem=function(k,v){if(k!==key)return set.call(this,k,v);trace.push(['write',JSON.parse(v)]);if(fail&&name==='write-failure')throw Error('fixture write');return set.call(this,k,v);};
 loadMeta();const first=JSON.parse(JSON.stringify(meta)),available=saveAvailable;
 // A successful write is required before persisted migration idempotency can apply.
 fail=false;if(name==='write-failure')saveMeta();
 loadMeta();const second=JSON.parse(JSON.stringify(meta));
 out.push({label:name,first,second,available,trace,idempotent:first.echoes===second.echoes&&ranks(first.skills)===ranks(second.skills)});
 proto.getItem=get;proto.setItem=set;
}}finally{proto.getItem=get;proto.setItem=set;}
return out;
