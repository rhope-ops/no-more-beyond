/* Tactical Neon HUD (docs/art-style.md §5a, §5b, §6, §9; approved preview previews/art-style.html, variant A).
   One canvas layer above the world and the OVR optics, redrawn on its own animation frame from live game state:
   - ground ring around the player (VIT + shield, SLC, NVN + cost flags, OVR, LVL/EXP, aim chevron), text curved in the ground plane
     with fixed-width digits; the ring keeps a fixed on-screen size at every camera zoom;
   - one-off notices running radially from the player: ready on the right, alerts on the left, newest level, older swing up, 3 s;
   - critical alerts centred between the phase line and the top of the ring, inside corner brackets, 3.6 s;
   - run clock + phase top centre, kills top left, DPS top right, skill bar at the bottom.
   Cost: cached text stamps (one per glyph/colour/size), ~60 drawImage + ~30 short strokes per frame. Nothing allocates per frame
   except notice objects on events. Layout numbers live in GAME.hud. */
const NMBHUD=(()=>{
'use strict';
const TAU=Math.PI*2,DEG=Math.PI/180,ISO_A=.866,ISO_B=.5;
const TXT={hi:'#e6edf2',mute:'#8495a1',dim:'#5d6c77'};
const SKILLS=[['BMR','BLK','LMB'],['SLC','SLC','SPACE'],['SWP','SWP','RMB'],['NAM','NAM','Q'],['DRN','DRN','R'],['CLR','CLR','2× LMB']];
const CAST=['SWP','SLC','NAM','DRN','CLR'];
let canvas=null,g=null,cw=0,ch=0,DPR=1,UI=1,last=0,clock=0;
const stamps=new Map();
const events=[];let crit=null;
const prev={usable:{},ovrReady:true,ovrActive:false,low:false,shield:0,level:1,notice:'',phase:'',discharge:false,drop:false,landed:false,run:-1};
const model={ms:0,dps:'0',tier:'BASE',kills:'0',clock:'00:00',phase:'',dock:[],ring:null,notices:[],critical:null};
const C=()=>GAME.palette,H_=()=>GAME.hud;
const pad3=n=>String(Math.max(0,Math.floor(n))).padStart(3,'0');

/* ---------- text stamps (cached; fixed-width digits via a per-size digit advance) ---------- */
function stamp(str,px,col,weight=600){const k=str+'|'+px+'|'+col+'|'+weight;let s=stamps.get(k);if(s)return s;if(stamps.size>900)stamps.clear();
  const m=document.createElement('canvas').getContext('2d');m.font=`${weight} ${px*DPR}px NMB,"Barlow Semi Condensed","Arial Narrow",sans-serif`;try{m.letterSpacing=(px*.1*DPR)+'px'}catch(e){}
  const w=Math.ceil(m.measureText(str).width+(10+str.length*px*.1)*DPR),h=Math.ceil(px*1.4*DPR),c=document.createElement('canvas');c.width=Math.max(1,w);c.height=Math.max(1,h);
  const q=c.getContext('2d');q.font=m.font;try{q.letterSpacing=(px*.1*DPR)+'px'}catch(e){}q.fillStyle=col;q.textBaseline='middle';q.fillText(str,4*DPR,h/2);
  s={c,w:w/DPR,h:h/DPR,tw:q.measureText(str).width/DPR};stamps.set(k,s);return s}
const digitW=new Map();
function digitAdvance(px){let v=digitW.get(px);if(v==null){v=0;for(const d of '0123456789'){const q=stamp(d,px,'#fff');v=Math.max(v,q.tw)}digitW.set(px,v)}return v}
function advance(ch,px){if(ch===' ')return px*.35;if(ch>='0'&&ch<='9')return digitAdvance(px);return stamp(ch,px,'#fff').tw}
// screen-space label; align l/c/r. Returns text width.
function tag(x,y,str,col,px,align){const s=stamp(str,px*UI,col);const tw=s.tw,ox=align==='r'?-4-tw:align==='c'?-4-tw/2:-4;g.drawImage(s.c,Math.round(x+ox),Math.round(y-s.h/2),s.w,s.h);return tw}

/* ---------- ground-plane drawing (caller sets the ground transform; units are ground units, Z = ground->screen scale) ---------- */
function gArc(R,a0,a1,col,w,alpha){g.strokeStyle=col;g.globalAlpha=alpha==null?1:alpha;g.lineWidth=w;g.beginPath();g.arc(0,0,R,a0*DEG,a1*DEG);g.stroke();g.globalAlpha=1}
function gTicks(R,a0,a1,n,len,col,alpha,w){g.strokeStyle=col;g.globalAlpha=alpha;g.lineWidth=w;g.beginPath();for(let i=0;i<=n;i++){const a=(a0+(a1-a0)*i/n)*DEG,c=Math.cos(a),s=Math.sin(a),l=i%5===0?len*2:len;g.moveTo(c*R,s*R);g.lineTo(c*(R+l),s*(R+l))}g.stroke();g.globalAlpha=1}
// text along a radius, always reading left to right on screen
function radialText(str,angDeg,r0,px,col,alpha,Z){px*=UI;const a=angDeg*DEG,s=stamp(str,px,col),w=s.w/Z,h=s.h/Z,tw=s.tw/Z,out=Math.cos(a)-Math.sin(a)>=0;
  g.save();g.globalAlpha=alpha==null?1:alpha;g.rotate(out?a:a+Math.PI);g.drawImage(s.c,out?r0-4/Z:-r0-tw-4/Z,-h/2,w,h);g.restore();g.globalAlpha=1}
// text along the ring: far half letters stand outward, near half inward, so it always reads left to right
function arcText(str,centerDeg,R,px,col,alpha,Z){px*=UI;const top=Math.cos(centerDeg*DEG)+Math.sin(centerDeg*DEG)<0,track=px*.14/Z;let total=-track;
  for(const ch of str)total+=advance(ch,px)/Z+track;const span=total/R;let a=centerDeg*DEG+(top?-span/2:span/2);g.globalAlpha=alpha==null?1:alpha;
  for(const ch of str){const adv=advance(ch,px)/Z+track,mid=a+(top?1:-1)*adv/2/R;
    if(ch!==' '){const s=stamp(ch,px,col);g.save();g.translate(Math.cos(mid)*R,Math.sin(mid)*R);g.rotate(mid+(top?Math.PI/2:-Math.PI/2));g.drawImage(s.c,-s.tw/Z/2-4/Z,top?-s.h/Z*.55:-s.h/Z*.45,s.w/Z,s.h/Z);g.restore()}
    a+=(top?1:-1)*adv/R}
  g.globalAlpha=1}
function groundAt(sx,sy,Z){g.setTransform(DPR*ISO_A*Z,DPR*ISO_B*Z,-DPR*ISO_A*Z,DPR*ISO_B*Z,DPR*sx,DPR*sy)}
function vitColor(f){return f>.5?C().vit:f>.25?'#e9d27a':C().danger}

/* ---------- live state ---------- */
function ringScale(){return H_().ring.zoom*neonUI()}
// On-screen horizontal radius of the ring (px); the OVR bubble is GAME.hud.bubbleRatio times this.
function ringRadiusPx(){return H_().ring.R*ringScale()*ISO_A*Math.SQRT2}
function readState(){
  const vMax=Math.max(1,p.max),shield=p.shellHP||0,shieldMax=vMax,// shield shares the VIT bar's units
   o=liveOVR,O=GAME.abilities.overdrive,
   charge=o.active?Math.max(0,1-o.elapsed/o.capacity):o.ready?1:Math.min(1,o.recharge/(o.capacity*O.rechargeRatio)),speed=liveWorldSpeed();
  const slcMax=Math.max(1,p.sliceMaxCharges||1),slc=Math.min(slcMax,p.sliceCharges||0),slcPart=slc<slcMax?Math.max(0,Math.min(1,1-(p.sliceRecharge||0)/Math.max(.01,p.dashCooldown||1))):0;
  return{vit:Math.max(0,p.hp),vMax,shield,shieldMax,nvn:p.nvn||0,nvnMax:NVN.capacity,level,xp:Math.min(1,xp/Math.max(1,need)),slc,slcMax,slcPart,slcLeft:Math.max(0,p.sliceRecharge||p.dashCooldown||0),slcSec:Math.max(0,p.dashCooldown||0),
   ovr:{owned:!!p.ovrOwned,active:o.active,ready:o.ready,charge,speed,cap:o.capacity,left:o.active?o.capacity-o.elapsed:0}}}
function phaseInfo(){const t=roundElapsed(),names=GAME.hud.phases;let i=0;while(i<names.length-1&&t>=names[i+1][0])i++;return{index:i,name:names[i][1]}}
const ROMAN=['I','II','III','IV','V','VI'];

/* ---------- events ---------- */
function notice(text,sub,kind){if(kind==='ready')sfx('ready');events.unshift({text,sub,kind,t:0,slot:null});if(events.length>6)events.length=6}
// one slot; a fresh danger alert is not replaced by a game-state alert until GAME.hud.critical.hold seconds have passed
function critical(text,sub,danger,col){if(crit&&crit.danger&&!danger&&crit.t<H_().critical.hold)return;sfx(/DISABLED/.test(text)?'disabled':danger?'alert':'uiTick');crit={text,sub,danger,col,t:0}}
function detect(st){
  if(prev.run!==runId()){prev.run=runId();events.length=0;crit=null;prev.usable={};prev.ovrReady=true;prev.ovrActive=false;prev.low=false;prev.shield=0;prev.level=level;prev.notice='';prev.phase=phaseInfo().name;prev.discharge=false;prev.drop=false;prev.landed=false;return}
  for(const k of CAST){if(!hasWeapon(k))continue;const u=nvnUsable(k);if(prev.usable[k]===false&&u){const c=nvnCost(k);notice(k+' RDY',SKILLS.find(s=>s[0]===k)[2]+(c?' · '+c+' NVN':''),'ready')}prev.usable[k]=u}
  if(st.ovr.owned&&!prev.ovrReady&&st.ovr.ready)notice('OVR RDY','O · '+st.ovr.cap.toFixed(2)+'S','ready');prev.ovrReady=st.ovr.ready;
  if(st.ovr.owned&&!prev.ovrActive&&st.ovr.active)notice('OVR ENGAGED','TIME DILATION · '+st.ovr.cap.toFixed(2)+'S','ovr');prev.ovrActive=st.ovr.active;
  const low=st.vit/st.vMax<=.25&&st.vit>0;if(low&&!prev.low)notice('VIT CRITICAL',pad3(st.vit),'danger');prev.low=low;
  if(st.shield>0&&prev.shield<=0)notice('ADAPTIVE SHIELD',pad3(st.shield)+' ABSORB','shield');prev.shield=st.shield;
  if(level>prev.level)notice('LVL '+pad3(level),'','level');prev.level=level;
  // pickups keep using the game's pickup notice (left side, system colour)
  const pick=elapsed<pickupNoticeUntil?pickupNotice:'';if(pick&&pick!==prev.notice)notice(pick,'','level');prev.notice=pick;
  // insertion and landing (formerly the centre notice line): game-state alerts
  if(drop>0&&!prev.drop){prev.drop=true;critical('KINETIC INSERTION','BRACE',false)}
  if(drop<=0&&prev.drop&&!prev.landed&&time>0&&time<7){prev.landed=true;critical('THE LANDING HAS AWAKENED SOMETHING','',false)}
  const ph=phaseInfo();if(ph.name!==prev.phase){prev.phase=ph.name;critical(ph.name,'PHASE '+ROMAN[ph.index],false)}
  if(!prev.discharge&&roundElapsed()>840){prev.discharge=true;critical('DISCHARGE IMMINENT',Math.max(0,Math.ceil(900-roundElapsed()))+' S',true)}
}
let runCounter=0,lastP=null;function runId(){if(p!==lastP){lastP=p;runCounter++}return runCounter}

/* ---------- ring ---------- */
// SLC label (restores the v37-v53 SVG HUD readout): one slot per charge, nearest charge first.
// A stored charge reads SLC (first slot) or RDY; a recharging one reads its seconds to ready, X.XX.
// Charges recover in series, so a queued charge adds one full recharge per charge ahead of it.
// 1 charge: SLC 1.84 -> SLC RDY. 2 charges: 1.84 3.84 -> SLC 1.84 -> SLC RDY.
function slcLabel(st){if(st.slc>=st.slcMax)return'SLC RDY';const out=[];
  for(let i=0;i<st.slcMax;i++)out.push(i<st.slc?(i?'RDY':'SLC'):(st.slcLeft+(i-st.slc)*st.slcSec).toFixed(2));
  if(st.slcMax===1)out.unshift('SLC');return out.join(' ')}
function drawRing(st,sx,sy){
  const Z=ringScale(),{R,w,V,N,O,L,S,slcGap,slcTextGap}=H_().ring,P=C(),th=1/Z,vf=st.vit/st.vMax,vc=vitColor(vf),pulse=vf<=.25?.65+.35*Math.sin(clock*TAU*2):1;
  groundAt(sx,sy,Z);
  // VIT fills from the near end (0°) back toward the far end; shield is a cyan overlay on the same bar
  gArc(R,V[0],V[1],vc,w,.16);gTicks(R+w/2+.6,V[0],V[1],20,1.4,vc,.45,th);gArc(R,V[1]-(V[1]-V[0])*vf,V[1],vc,w,pulse);
  if(st.shield>0){const sf=Math.min(1,st.shield/st.shieldMax),se=V[1]-(V[1]-V[0])*sf;gArc(R,se,V[1],P.sys,w*.55,.9);gArc(R,se,V[1],'#e9fbff',w*.18,.9)}
  // SLC segments outside VIT's near end, clear of VIT's ticks (which reach R+w/2+2)
  const n=st.slcMax,segW=(S[1]-S[0]-2*(n-1))/n,sr=R+slcGap;for(let i=0;i<n;i++){const a=S[1]-i*(segW+2),full=i<st.slc,part=i===st.slc?st.slcPart:0;gArc(sr,a-segW,a,P.sys,1.8,.2);if(full||part>0)gArc(sr,a-segW*(full?1:part),a,P.sys,1.8,full?1:.55)}
  // NVN fills from the near end (90°) toward the far end; half-triangle flags mark each owned weapon's cost
  const nf=Math.min(1,st.nvn/st.nvnMax);gArc(R,N[0],N[1],P.nvn,w,.16);gTicks(R+w/2+.6,N[0],N[1],20,1.4,P.nvn,.4,th);gArc(R,N[0],N[0]+(N[1]-N[0])*nf,P.nvn,w,1);
  const costs=[];for(const k of CAST){if(!hasWeapon(k))continue;const c=nvnCost(k);if(c>0)costs.push({k,c,a:N[0]+(N[1]-N[0])*Math.min(1,c/st.nvnMax),ok:st.nvn+1e-8>=c})}
  for(const c of costs){const a=c.a*DEG,rb=R+w/2-.4,fh=3.4,back=2.8/rb,fwd=.5/rb;g.fillStyle=P.nvn;g.globalAlpha=c.ok?1:.3;g.beginPath();g.moveTo(Math.cos(a-back)*rb,Math.sin(a-back)*rb);g.quadraticCurveTo(Math.cos(a-back*.25)*(rb+fh*.35),Math.sin(a-back*.25)*(rb+fh*.35),Math.cos(a)*(rb+fh),Math.sin(a)*(rb+fh));g.lineTo(Math.cos(a)*rb,Math.sin(a)*rb);g.lineTo(Math.cos(a+fwd)*rb,Math.sin(a+fwd)*rb);g.closePath();g.fill();g.globalAlpha=1}
  // OVR south arc: drains from both ends while active, refills symmetrically; a tick every 0.25 s of capacity
  if(st.ovr.owned){const oc=(O[0]+O[1])/2,ow=(O[1]-O[0])/2;gArc(R,O[0],O[1],P.ovr,w,.15);gTicks(R+w/2+.6,O[0],O[1],Math.max(1,Math.round(st.ovr.cap/.25)),1.2,P.ovr,.55,th);gArc(R,oc-ow*st.ovr.charge,oc+ow*st.ovr.charge,st.ovr.active?P.ovr:'#7d8fa3',w,st.ovr.active?1:.8);} // absent until the OVR card is drafted (D14/D15)
  // LVL / EXP far arc
  gArc(R,L[0],L[1],P.lvl,1.6,.2);gArc(R,L[0],L[0]+(L[1]-L[0])*st.xp,P.lvl,1.6,.9);
  // damage direction: vermilion arc outside the ring pointing at the last hit's source, fading out
  const DA=H_().damageArc,age=elapsed-(p.hitAt??-1e9);if(age>=0&&age<DA.life){const a=Math.atan2(p.hitFromY-p.y,p.hitFromX-p.x)/DEG,k=1-age/DA.life;gArc(R+DA.gap,a-DA.span,a+DA.span,P.danger,DA.width,k*k)}
  // aim chevron inside the ring (world angle; the ground transform maps it to screen)
  let aim=0;try{const q=mouseWorld(mouse.x,mouse.y);aim=Math.atan2(q.y-p.y,q.x-p.x)}catch(e){}
  const c=Math.cos(aim),s=Math.sin(aim),r0=R-17;g.strokeStyle=P.sys;g.lineWidth=1.4/Z*1.6;g.lineJoin='miter';g.beginPath();g.moveTo(c*(r0-3)-s*2.6,s*(r0-3)+c*2.6);g.lineTo(c*r0,s*r0);g.lineTo(c*(r0-3)+s*2.6,s*(r0-3)-c*2.6);g.stroke();
  // text in the ground plane
  const T1=R+9;
  arcText(pad3(st.vit)+' VIT',-58,R-7.5,9.5,vc,1,Z);
  if(st.shield>0)arcText(pad3(st.shield)+' SHD',-58,R+7.5,9.5,P.sys,1,Z);
  arcText(slcLabel(st),-15,R+slcTextGap,8,P.sys,1,Z);
  arcText(pad3(st.nvn)+' NVN',152,R-7.5,9.5,P.nvnText,1,Z);
  for(const q of costs)radialText(q.k+' '+q.c,q.a,R+w/2+5.2,7,P.nvnText,q.ok?.95:.3,Z);
  const ovrTxt=!st.ovr.owned?'':st.ovr.active?'−'+String(Math.round((1-st.ovr.speed)*100)).padStart(2,'0')+'%  '+st.ovr.left.toFixed(2)+'S':st.ovr.ready?'OVR RDY':'OVR '+String(Math.round(st.ovr.charge*100)).padStart(2,'0')+'%';
  if(st.ovr.owned)arcText(ovrTxt,45,T1,8,st.ovr.active?P.ovr:'#9fb0c4',1,Z); // absent until the OVR card is drafted
  // Clearance above the player's head at the current camera zoom (the Administrator, Nov 8): the label hugs the
  // LVL bar when zoomed out and moves out only as far as a zoomed-in player needs.
  const playerTop=GAME.art.playerSize*(2.4+.25+.08)*cameraZoom,
    levelR=Math.max(R+9,(playerTop+H_().ring.levelTextGap*UI)/(Z*.5*Math.SQRT2));
  arcText('LVL '+pad3(level),-136,levelR,9.5,P.lvl,1,Z);
  g.setTransform(DPR,0,0,DPR,0,0);
  model.ring={vit:pad3(st.vit),nvn:pad3(st.nvn),level:pad3(level),slc:st.slc+'/'+st.slcMax,slcText:slcLabel(st),ovr:ovrTxt,radiusPx:+ringRadiusPx().toFixed(1)};
}

/* ---------- radial notices ---------- */
function noteColor(e){const P=C();return e.kind==='danger'?[P.danger,'#ffd9cc']:e.kind==='ready'?[P.sys,'#a9eef8']:e.kind==='ovr'?[P.ovr,'#c9d8ff']:e.kind==='shield'?['#bdf6ff','#a9eef8']:[P.lvl,'#c3cbe0']}
function drawNotices(dt,sx,sy){
  const Z=ringScale(),R=H_().ring.R,N=H_().notices,side={ready:0,alert:0};
  for(let i=events.length-1;i>=0;i--){events[i].t+=dt;if(events[i].t>=N.life)events.splice(i,1)}
  for(const e of events){const ready=e.kind==='ready',j=side[ready?'ready':'alert']++;e.slot=e.slot==null?j:e.slot+(j-e.slot)*.18;
    const a=Math.min(1,e.t/.08)*Math.min(1,(N.life-e.t)/.7);if(a<=0)continue;
    const ang=ready?-45-N.step*e.slot:135+N.step*e.slot,[col,subCol]=noteColor(e),r0=R+(ready?N.rightStart:N.leftStart),px=11.5,flash=Math.max(0,1-e.t/.45),pulse=flash*(.55+.45*Math.cos(e.t*42));
    groundAt(sx,sy,Z);const rad=ang*DEG;g.strokeStyle=col;g.globalAlpha=a*(.55+.45*pulse);g.lineWidth=(1.2+pulse*1.2)/Z;g.beginPath();g.moveTo(Math.cos(rad)*(r0-9),Math.sin(rad)*(r0-9));g.lineTo(Math.cos(rad)*(r0-3),Math.sin(rad)*(r0-3));g.stroke();g.globalAlpha=1;
    const mainW=stamp(e.text,px*UI,col).tw/Z,r1=r0+(1-Math.min(1,e.t/.2))*5;
    radialText(e.text,ang,r1,px,col,a,Z);if(e.sub)radialText(e.sub,ang,r1+mainW+5,7.5,subCol,a*.9,Z);
    if(pulse>0){g.globalCompositeOperation='lighter';radialText(e.text,ang,r1,px,col,a*pulse*.9,Z);radialText(e.text,ang,r1,px,'#ffffff',a*pulse*.35,Z);g.globalCompositeOperation='source-over'}}
  g.setTransform(DPR,0,0,DPR,0,0);
  model.notices=events.map(e=>e.text);
}

/* ---------- screen readouts ---------- */
function drawTop(dt){
  const P=C(),cx=cw/2,t=roundElapsed(),m=Math.floor(t/60),sec=Math.floor(t%60),ph=phaseInfo(),clockTxt=String(m).padStart(2,'0')+':'+String(sec).padStart(2,'0');
  tag(cx,22*UI,clockTxt,TXT.hi,22,'c');tag(cx,44*UI,'PHASE '+ROMAN[ph.index]+' · '+ph.name,TXT.mute,8.5,'c');
  const ap=responseProgress();tag(16,61*UI,responseLabel(),C().danger,8);g.fillStyle='#364149';g.fillRect(16,70*UI,110*UI,2*UI);g.fillStyle=C().danger;g.fillRect(16,70*UI,110*UI*ap,2*UI);
  if(RESPONSE.frozen&&RESPONSE.average>=GAME.response.boss.highIntelligence)tag(cx,60*UI,'SELF-DESTRUCT '+Math.max(0,Math.ceil(GAME.response.boss.deadline-RESPONSE.bossAge))+' S',C().danger,9,'c');
  const killTxt=kills.toLocaleString('en-US');tag(16,22*UI,killTxt,TXT.hi,14);tag(16,40*UI,'KILLS',TXT.mute,8);
  // same smoothing and tier rule as before: smoothed value, tier word from the run's record DPS
  const val=formatDps(displayDps),tier=dpsTier(peakDps).name;
  const tw=tag(cw-16,22*UI,tier,P.sys,11,'r');tag(cw-22-tw,22*UI,val,TXT.hi,20,'r');tag(cw-16,42*UI,'DPS · ACTUAL DAMAGE',TXT.mute,8,'r');
  // critical alert: between the phase line and the top of the ring
  if(crit){crit.t+=dt;const life=H_().critical.life;if(crit.t>=life)crit=null;else{
    const ringTop=ch/2-ringRadiusPx()*.5-26*UI,y=Math.max(64*UI,Math.min(ringTop-26*UI,(44*UI+ringTop)/2)),a=Math.min(1,crit.t/.1)*Math.min(1,(life-crit.t)/.6),flash=Math.max(0,1-crit.t/.6),fl=flash*(.5+.5*Math.cos(crit.t*36));
    const col=crit.danger?P.danger:crit.col||P.lvl,size=15,half=stamp(crit.text,size*UI,col).tw/2+18*UI,k=8*UI,h=15*UI;
    g.globalAlpha=a;g.strokeStyle=col;g.lineWidth=1.2;
    for(const sd of [-1,1]){const x0=cx+sd*half;g.beginPath();g.moveTo(x0-sd*k,y-h);g.lineTo(x0,y-h);g.lineTo(x0,y+h);g.lineTo(x0-sd*k,y+h);g.stroke();g.beginPath();g.moveTo(x0+sd*4*UI,y);g.lineTo(x0+sd*(4+22*(1-flash*.5))*UI,y);g.stroke()}
    tag(cx,y-3*UI,crit.text,col,size,'c');if(crit.sub)tag(cx,y+10*UI,crit.sub,crit.danger?'#ffd9cc':'#c3cbe0',8,'c');
    if(fl>0){g.globalCompositeOperation='lighter';g.globalAlpha=a*fl*.8;tag(cx,y-3*UI,crit.text,col,size,'c');g.globalCompositeOperation='source-over'}
    g.globalAlpha=1}}
  model.dps=val;model.tier=tier;model.kills=killTxt;model.clock=clockTxt;model.phase=ph.name;model.critical=crit&&crit.text;
}
function cellPath(x,y,w,h){g.beginPath();g.moveTo(x,y);g.lineTo(x+w-7,y);g.lineTo(x+w,y+7);g.lineTo(x+w,y+h);g.lineTo(x,y+h);g.closePath()}
function icon(k,x,y,s,col){g.strokeStyle=col;g.lineWidth=1.4;g.lineCap='butt';g.beginPath();
  if(k==='BMR'){for(let i=-1;i<=1;i++){g.moveTo(x-s*.7,y+i*s*.35);g.lineTo(x+s*(.7-Math.abs(i)*.2),y+i*s*.35)}}
  else if(k==='SLC'){g.moveTo(x-s*.7,y+s*.6);g.lineTo(x+s*.5,y-s*.5);g.moveTo(x+s*.05,y-s*.6);g.lineTo(x+s*.6,y-s*.6);g.lineTo(x+s*.6,y-s*.05)}
  else if(k==='SWP'){g.moveTo(x-s*.8,y+s*.5);g.lineTo(x+s*.8,y-s*.5);for(let i=-2;i<=2;i++){const px=x+i*s*.3,py=y-i*s*.19;g.moveTo(px-s*.12,py-s*.19);g.lineTo(px+s*.12,py+s*.19)}}
  else if(k==='NAM'){g.arc(x,y,s*.62,0,TAU);g.moveTo(x+s*.22,y);g.arc(x,y,s*.22,0,TAU)}
  else if(k==='DRN'){g.moveTo(x,y-s*.6);g.lineTo(x+s*.38,y);g.lineTo(x,y+s*.6);g.lineTo(x-s*.38,y);g.closePath();g.moveTo(x+s*.85,y);g.ellipse(x,y,s*.85,s*.3,0,0,TAU)}
  else if(k==='CLR'){for(let i=-1;i<=1;i++){g.moveTo(x-s*.6,y);g.lineTo(x+s*.7,y+i*s*.55)}}
  g.stroke()}
const idle={};
function drawBar(dt,nvn){
  const P=C(),w=64,h=62,gp=8,n=SKILLS.length,total=n*w+(n-1)*gp,x0=Math.round(-total/2),y0=-h-22;g.save();g.translate(cw/2,ch);g.scale(UI,UI);const ui=UI;UI=1;const dock=[];
  for(let i=0;i<n;i++){const [k,id,key]=SKILLS[i],owned=k==='BMR'||hasWeapon(id),cost=k==='BMR'?0:nvnCost(id),cd=k==='BMR'?0:nvnCooldown(id),di=dockNames.indexOf(id),sec=di>=0?dockMaximum[di]:0,
      afford=nvn+1e-8>=cost,usable=owned&&(k==='BMR'||nvnUsable(id)),frac=sec>0?1-Math.min(1,cd/sec):1,auto=k!=='BMR'&&autoEnabled(id),x=x0+i*(w+gp),cx=x+w/2,cy=y0+25,Rr=14;
    idle[k]=usable?(idle[k]||0)+dt:0;
    cellPath(x,y0,w,h);g.fillStyle='rgba(8,12,16,.75)';g.fill();g.strokeStyle=usable?'rgba(65,230,255,.8)':'rgba(132,149,161,.45)';g.lineWidth=1;g.globalAlpha=owned?1:.45;g.stroke();
    g.strokeStyle='rgba(132,149,161,.3)';g.beginPath();for(let j=0;j<24;j++){const a=-Math.PI/2+j/24*TAU;g.moveTo(cx+Math.cos(a)*Rr,cy+Math.sin(a)*Rr);g.lineTo(cx+Math.cos(a)*(Rr+3),cy+Math.sin(a)*(Rr+3))}g.stroke();
    let status;
    if(!owned){icon(k,cx,cy,10,TXT.dim);status='LOCK'}
    else if(cd>.00001&&frac<1){g.strokeStyle=P.sys;g.beginPath();for(let j=0;j<Math.floor(24*frac);j++){const a=-Math.PI/2+j/24*TAU;g.moveTo(cx+Math.cos(a)*Rr,cy+Math.sin(a)*Rr);g.lineTo(cx+Math.cos(a)*(Rr+3),cy+Math.sin(a)*(Rr+3))}g.stroke();status=cd.toFixed(1);tag(cx,cy,status,TXT.hi,11,'c')}
    else{icon(k,cx,cy,10,usable?P.sys:TXT.mute);status=k==='BMR'?'MANUAL':!afford?'NVN '+cost:'RDY'}
    if(usable&&k!=='BMR'){const fl=Math.max(0,1-idle[k]/.6);if(fl>0){g.globalAlpha=fl;cellPath(x-2,y0-2,w+4,h+4);g.strokeStyle=P.sys;g.lineWidth=2;g.stroke();g.globalAlpha=1}}
    g.globalAlpha=owned?1:.45;tag(cx,y0+h-10,k,usable?TXT.hi:TXT.mute,10,'c');
    if(cost&&owned)tag(x+w-6,y0+9,String(cost),afford?P.nvn:'rgba(200,166,255,.4)',8,'r');
    if(auto)tag(x+6,y0+9,'AUTO',P.sys,7);
    tag(cx,y0+h+9,key,TXT.dim,7,'c');g.globalAlpha=1;
    dock.push(k+' '+status+' '+key)}
  UI=ui;g.restore();model.dock=dock;
}

/* ---------- frame ---------- */
function resize(){DPR=Math.min(2,devicePixelRatio||1);const w=innerWidth,h=innerHeight;if(w!==cw||h!==ch||canvas.width!==Math.round(w*DPR)){cw=w;ch=h;canvas.width=Math.round(w*DPR);canvas.height=Math.round(h*DPR);stamps.clear();digitW.clear()}UI=Math.max(.6,Math.min(1,cw/1100))}
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;clock+=dt;
  if(!canvas)return;resize();g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,canvas.width,canvas.height);
  const live=typeof p!=='undefined'&&p&&['play','upgrade','paused','pause','finale'].includes(state);canvas.hidden=!live;if(!live)return;
  g.setTransform(DPR,0,0,DPR,0,0);const st=readState(),sx=cw/2+(typeof viewShakeX==='number'?viewShakeX:0),sy=ch/2+(typeof viewShakeY==='number'?viewShakeY:0);
  const t0=performance.now();detect(st);drawRing(st,sx,sy);drawNotices(dt,sx,sy);drawTop(dt);drawBar(dt,st.nvn);
  model.ms=model.ms*.95+(performance.now()-t0)*.05; // smoothed CPU cost of the HUD layer per frame
}
function install(){if(canvas)return;canvas=document.createElement('canvas');canvas.id='hud-canvas';canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:3';document.body.append(canvas);g=canvas.getContext('2d');resize();requestAnimationFrame(frame)}
return{install,critical,notice,ringRadiusPx,model:()=>model};
})();
