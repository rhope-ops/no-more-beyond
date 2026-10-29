export const SKILLS = ['SLC', 'CLR', 'NAM'];
export const DEFAULT_COSTS = Object.freeze({SLC:30, CLR:50, NAM:75});
export const CONFIG = Object.freeze({nvnMax:100, vitMax:200, shieldMax:200, nvnRegen:25, vitRegen:30, slcCooldown:2, levelSeconds:2, levelMax:10});
export class HUDSequence {
  constructor(seed=0x4e4d42,{slcCharges=2}={}){this.initialSeed=seed;this.initialSLCCharges=slcCharges===1?1:2;this.reset();}
  reset(){this.seed=this.initialSeed;this.time=0;this.nvn=0;this.vit=1;this.shield=0;this.shieldAt=6;this.slcMaxCharges=this.initialSLCCharges;this.slcCharges=this.slcMaxCharges;this.slcCooldown=0;this.level=1;this.xp=0;this.costs={...DEFAULT_COSTS};this.affordability=Object.fromEntries(SKILLS.map(k=>[k,false]));this.events=[];this.fullAt=null;this.damageAt=8.4;this.castBag=[];this.castCount=0;this.damageCount=0;}
  random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
  affordable(key){return SKILLS.includes(key)&&this.nvn+1e-8>=this.costs[key];}
  cooldownReady(key){return SKILLS.includes(key)&&(key!=='SLC'||this.slcCharges>0);}
  slcChargeFill(index){return index<this.slcCharges?1:index===this.slcCharges&&this.slcCooldown>0?1-this.slcCooldown/CONFIG.slcCooldown:0;}
  setSLCCharges(capacity){this.slcMaxCharges=capacity===1?1:2;this.slcCharges=Math.min(this.slcCharges,this.slcMaxCharges);if(this.slcCharges===this.slcMaxCharges)this.slcCooldown=0;else if(this.slcCooldown<=1e-8)this.slcCooldown=CONFIG.slcCooldown;this.events.push({type:'charges',capacity:this.slcMaxCharges});}
  refillSLC(){this.slcCharges=this.slcMaxCharges;this.slcCooldown=0;this.events.push({type:'charge-restored',charges:this.slcCharges});}
  canUse(key){return this.affordable(key)&&this.cooldownReady(key);}
  syncReadiness(){for(const key of [...SKILLS].sort((a,b)=>this.costs[a]-this.costs[b])){const next=this.affordable(key);if(next!==this.affordability[key]){this.affordability[key]=next;this.events.push({type:next?'ready':'unready',key});}}}
  setCost(key,cost){if(!SKILLS.includes(key))return;const before=this.costs[key];this.costs[key]=Math.min(100,Math.max(1,Math.round(cost)));this.events.push({type:'cost',key,before,cost:this.costs[key]});this.syncReadiness();}
  fillNVN(){this.nvn=100;this.fullAt=this.time+.42;this.syncReadiness();}
  heal(){this.vit=200;this.events.push({type:'heal'});}
  use(key){if(!this.canUse(key))return false;const cost=this.costs[key];this.nvn=Math.max(0,this.nvn-cost);if(key==='SLC'){this.slcCharges--;if(this.slcCooldown<=1e-8)this.slcCooldown=CONFIG.slcCooldown;}this.fullAt=null;this.castCount++;this.events.push({type:'cast',key,cost,charges:this.slcCharges});this.syncReadiness();return true;}
  setShield(amount){const before=this.shield;this.shield=Math.min(CONFIG.shieldMax,Math.max(0,Math.round(amount)));if(before!==this.shield)this.events.push({type:'shield',before,shield:this.shield});}
  damage(amount){const hit=Math.max(0,amount),absorbed=Math.min(this.shield,hit);this.shield-=absorbed;const applied=Math.min(hit-absorbed,Math.max(0,this.vit-1));this.vit=Math.max(1,this.vit-applied);this.damageCount++;this.events.push({type:'damage',amount:hit,applied,absorbed,shield:this.shield,vit:this.vit});}
  chooseSkill(){if(!this.castBag.length){this.castBag=[...SKILLS];for(let i=this.castBag.length-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[this.castBag[i],this.castBag[j]]=[this.castBag[j],this.castBag[i]];}}const index=this.castBag.findIndex(k=>this.canUse(k));return index<0?SKILLS.find(k=>this.canUse(k)):this.castBag.splice(index,1)[0];}
  advance(dt){if(!(dt>0))return;let remaining=dt;while(remaining>1e-8){const d=Math.min(.05,remaining);remaining-=d;this.step(d);}}
  rechargeSLC(dt){
    if(this.slcCharges>=this.slcMaxCharges)return;
    this.slcCooldown-=dt;
    while(this.slcCooldown<=1e-8&&this.slcCharges<this.slcMaxCharges){
      const wasEmpty=this.slcCharges===0;this.slcCharges++;
      this.events.push({type:'charge-restored',charges:this.slcCharges});
      if(wasEmpty)this.events.push({type:'cooldown-ready',key:'SLC'});
      this.slcCooldown=this.slcCharges<this.slcMaxCharges?this.slcCooldown+CONFIG.slcCooldown:0;
    }
  }
  step(dt){this.time+=dt;this.rechargeSLC(dt);this.nvn=Math.min(100,this.nvn+CONFIG.nvnRegen*dt);this.vit=Math.min(200,this.vit+CONFIG.vitRegen*dt);const cycle=Math.floor((this.time+1e-8)/CONFIG.levelSeconds),newLevel=cycle%CONFIG.levelMax+1;this.xp=(this.time%CONFIG.levelSeconds)/CONFIG.levelSeconds;if(newLevel!==this.level){this.level=newLevel;this.events.push({type:'level',level:this.level});}this.syncReadiness();if(this.nvn>=100-1e-8){this.nvn=100;if(this.fullAt===null)this.fullAt=this.time+.42;if(this.time+1e-8>=this.fullAt){const key=this.chooseSkill();if(key)this.use(key);}}if(this.time+1e-8>=this.shieldAt){this.setShield(this.shield+65);this.shieldAt=this.time+9+this.random()*4;}if(this.time+1e-8>=this.damageAt){this.damage(10+Math.floor(this.random()*81));this.damageAt=this.time+3.4+this.random()*2.4;}}
  drainEvents(){const events=this.events;this.events=[];return events;}
}
// Critical VIT is a saturated neon red; the ramp rejoins NVN's lightness/chroma at amber.
export function palette(h,L=.79,C=.135){const a=C*Math.cos(h*Math.PI/180),b=C*Math.sin(h*Math.PI/180),l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;const rgb=[4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s].map(c=>Math.max(0,Math.min(1,c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055)));return '#'+rgb.map(c=>Math.round(c*255).toString(16).padStart(2,'0')).join('');}
export function vitHue(vit){const t=Math.max(0,Math.min(1,vit/200));return t<=.1?18:t<.4?18+60*(t-.1)/.3:78+67*(t-.4)/.6;}
export function vitColor(vit){const ramp=Math.max(0,Math.min(1,(vit/200-.1)/.3));return palette(vitHue(vit),.70+.09*ramp,.22-.085*ramp);}
export function damageEnvelope(amount,age){const strength=Math.min(1,Math.max(0,amount)/90),duration=.25+.4*strength;if(age<0||age>=duration)return 0;return strength*(1-age/duration)**1.35*(.3+.7*Math.abs(Math.cos(age/duration*Math.PI*3)));}
