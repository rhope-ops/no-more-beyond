/* Permanent progression and menus: event-driven, no per-frame DOM/storage work. */
const RARITIES=[
 {name:'Planetary',color:'#a8b8b2',weight:55,power:1},
 {name:'Stellar',color:'#8ed5a0',weight:27,power:1.3},
 {name:'Cluster',color:'#78bbff',weight:12,power:1.75},
 {name:'Intergalactic',color:'#c099f4',weight:4.5,power:2.4},
 {name:'Supercluster',color:'#efbf6c',weight:1.3,power:3.2},
 {name:'Cosmic',color:'#ff7e9a',weight:.2,power:4.5},
 // Display only until O-29 is decided. Zero power is an inert sentinel, not a power budget.
 {name:'Omniversal',color:'#fff5df',weight:0,power:0}
];
const SKILLS=[
 ['force','offense','Force',0,0,'BLK damage +5% per rank.'],['reactor','offense','Reactor',0,1,'NAM base and mass damage +5% per rank.'],
 ['incision','offense','Incision',1,0,'SLC damage +8% per rank.','force'],['precision','offense','Precision',1,1,'Critical chance +2 points per rank.','reactor'],
 ['barrage','offense','Barrage',2,0,'One extra BLK projectile per rank.','incision'],['convergence','offense','Convergence',2,1,'All ability cooldowns −4% per rank.','precision'],
 ['vessel','defense','Vessel',0,0,'Maximum vitality +10 per rank.'],['shell','defense','Shell',0,1,'Armor +1 per rank.'],
 ['mending','defense','Mending',1,0,'Regeneration +0.2 per second per rank.','vessel'],['plating','defense','Plating',1,1,'Maximum vitality +15 per rank.','shell'],
 ['renewal','defense','Renewal',2,0,'Regeneration +0.4 per second per rank.','mending'],['bulwark','defense','Bulwark',2,1,'Armor +2 per rank.','plating'],
 ['stride','utility','Stride',0,0,'Movement speed +3% per rank.'],['collector','utility','Collector',0,1,'XP pickup radius +20 per rank.'],
 ['horizon','utility','Horizon',1,0,'All ability ranges and radii +4% per rank.','stride'],['learning','utility','Learning',1,1,'Level-up XP requirement −3% per rank.','collector'],
 ['fortune','utility','Precognition',2,0,'Rarity rolls favor higher tiers +12% per rank.','horizon'],['memory','utility','Memory',2,1,'Echo earnings +10% per rank.','learning']
].map(([id,branch,name,ring,lane,description,requires])=>({id,branch,name,ring,lane,description,requires,max:3}));
let meta={version:1,echoes:3,skills:{},runs:[],settings:{sound:true,shake:true,flourishes:true}},saveAvailable=true,runRecorded=true,runSkillRanks={},runMutations=[],historyMode='recent';
function loadMeta(){try{let v=JSON.parse(localStorage.getItem('nmb-progression-v1')||'null');if(v&&typeof v==='object'){meta.echoes=Math.max(0,Math.min(1e9,Math.floor(Number(v.echoes)||0)));for(const n of SKILLS)meta.skills[n.id]=Math.max(0,Math.min(n.max,Math.floor(Number(v.skills?.[n.id])||0)));meta.runs=Array.isArray(v.runs)?v.runs.filter(r=>r&&Number.isFinite(r.kills)&&Number.isFinite(r.seconds)&&Number.isFinite(r.level)).slice(-50):[];meta.settings.deferUpgrades=v.settings?.deferUpgrades===true;meta.settings.sound=v.settings?.sound!==false;meta.settings.shake=v.settings?.shake!==false;meta.settings.flourishes=v.settings?.flourishes!==false}}catch{saveAvailable=false}}
function saveMeta(){try{localStorage.setItem('nmb-progression-v1',JSON.stringify(meta));saveAvailable=true}catch{saveAvailable=false}updateMetaStatus()}
function updateMetaStatus(){if(typeof $!=='function')return;$('echo-balance').textContent=meta.echoes+' ECHOES';$('save-state').textContent=saveAvailable?'Progress saved in this browser':'Saving unavailable · progress lasts for this session';}
function rank(id){return meta.skills[id]||0}
function skillCost(n){return (n.cost??(3+n.ring*3))+rank(n.id)*2}


function applyPermanent(){runRecorded=false;runSkillRanks={...meta.skills};runMutations=[];p.damage*=1+.05*rank('force');let mass=1+.05*rank('reactor');p.nabDamage*=mass;p.nabPerUnit*=mass;p.slicePower=1+.08*rank('incision');p.crit+=.02*rank('precision');p.count+=rank('barrage');let tempo=1-.04*rank('convergence');p.dashCooldown*=tempo;p.sweepCooldown*=tempo;p.nabCooldown*=tempo;p.max+=10*rank('vessel')+15*rank('plating');p.hp=p.max;p.armor+=rank('shell')+2*rank('bulwark');p.regen+=.2*rank('mending')+.4*rank('renewal');p.speed*=1+.03*rank('stride');p.magnet+=20*rank('collector');let reach=1+.04*rank('horizon');for(const k of ['dashRange','sweepRange','nabRange','nabRadius'])p[k]*=reach;p.blastRadius=GAME.abilities.slice.blastRadius*reach;p.learning=1-.03*rank('learning');need=Math.max(2,Math.floor(need*p.learning));sound=meta.settings.sound;resetExpansion();}

function openScreen(id){for(const key of ['menu','skills-screen','history-screen','settings-screen'])$(key).classList.add('hidden');$(id).classList.remove('hidden');sceneDirty=true;updateMetaStatus()}
function goHome(){if(state==='play'||state==='pause'||state==='upgrade')return;state='menu';$('weapon-ledger').classList.add('hidden');$('upgrade-bank').classList.add('hidden');ledgerVisible=false;for(const id of ['end','up','paused','pause'])$(id).classList.add('hidden');openScreen('menu')}


function renderHistory(){let items=[...meta.runs];if(historyMode==='best')items=items.sort((a,b)=>b.kills-a.kills||b.seconds-a.seconds).slice(0,10);else items.reverse();$('history-list').replaceChildren();$('history-empty').classList[items.length?'add':'remove']('hidden');items.forEach((r,i)=>{let row=document.createElement('div');row.className='history-row';const d=new Date(r.date);row.textContent=String(i+1).padStart(2,'0')+'   '+(Number.isNaN(d.getTime())?'Previous run':d.toLocaleDateString())+'   '+(r.retired?'RETIRED':r.win?'VICTORY':'LOST')+'   '+r.kills+' kills   '+format(r.seconds)+'   Lv '+r.level+'   +'+r.earned+' Echoes';$('history-list').append(row)})}
function rollRarity(){let luck=1+.12*(runSkillRanks.fortune||0),total=0;for(let i=0;i<RARITIES.length;i++)total+=RARITIES[i].weight*Math.pow(luck,i);let r=Math.random()*total;for(let i=0;i<RARITIES.length;i++){r-=RARITIES[i].weight*Math.pow(luck,i);if(r<=0)return RARITIES[i]}return RARITIES[0]}
const UPGRADE_STATS=[['nabRange',.25],['nabRadius',.2],['nabCooldown',-.18,3],['nabDamage',.3,'nabPerUnit'],['sweepRange',.25],['sweepWidth',.35],['sweepCooldown',-.18,1],['dashRange',.25],['dashWidth',.5],['dashCooldown',-.18,.8],['damage',.3],['rate',-.2,.018],['count',1,'add'],['pierce',1,'add'],['speed',.15],['max',25,'health'],['magnet',70,'add'],['regen',1.2,'add'],['armor',3,'add'],['crit',.15,'add']];


function initProgression(){loadMeta();sound=meta.settings.sound;updateMetaStatus();$('open-skills').onclick=()=>{openScreen('skills-screen');renderSkills()};$('open-history').onclick=()=>{openScreen('history-screen');renderHistory()};$('open-settings').onclick=()=>{openScreen('settings-screen');$('setting-sound').checked=meta.settings.sound;$('setting-shake').checked=meta.settings.shake;$('setting-flourishes').checked=meta.settings.flourishes};for(const id of ['skills-back','history-back','settings-back','end-home'])$(id).onclick=goHome;$('history-recent').onclick=()=>{historyMode='recent';renderHistory()};$('history-best').onclick=()=>{historyMode='best';renderHistory()};$('setting-sound').onchange=e=>{meta.settings.sound=e.target.checked;sound=meta.settings.sound;saveMeta()};$('setting-shake').onchange=e=>{meta.settings.shake=e.target.checked;saveMeta()};$('setting-flourishes').onchange=e=>{meta.settings.flourishes=e.target.checked;saveMeta();updateFlourishes(0,0)};$('retire').onclick=()=>{if(state!=='pause')return;let earned=recordRun(false,true);state='end';$('paused').classList.add('hidden');$('end').classList.remove('hidden');$('summary').textContent='Run retired. '+kills+' eliminated · +'+earned+' Echoes banked.';$('endtitle').textContent='Signal recalled.';};}
