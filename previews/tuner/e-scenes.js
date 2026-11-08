/* ================= scenes ================= */
const glowCache=new Map();
function glowStamp(col){let c=glowCache.get(col);if(c)return c;c=mk(64,64);const g=c.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,rgba(col,.9));q.addColorStop(.35,rgba(col,.35));q.addColorStop(1,rgba(col,0));g.fillStyle=q;g.fillRect(0,0,64,64);glowCache.set(col,c);return c}
function glow(g,x,y,r,col,a){if(a<=0||r<=0)return;const o=g.globalCompositeOperation,al=g.globalAlpha;g.globalCompositeOperation='lighter';g.globalAlpha=al*a;g.drawImage(glowStamp(col),x-r,y-r,r*2,r*2);g.globalCompositeOperation=o;g.globalAlpha=al}
const hash=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};
/* player: the game's Innate diamond (shared gamePlayer in c2-modules.js, ported from neon-art.js) */
function drawPlayer(g,x,y,s,alpha){gamePlayer(g,x,y,s,performance.now()/1000,alpha==null?1:alpha)}
function enemyVals(fam){return state.vals['enemy-'+fam]}
function needle(g,x,y,dx,dy,len,lw){const c=P();g.lineCap='round';g.strokeStyle=c.danger;g.lineWidth=lw*1.6;g.beginPath();g.moveTo(x-dx*len,y-dy*len);g.lineTo(x,y);g.stroke();g.strokeStyle=c.dangerCore;g.lineWidth=lw*.6;g.beginPath();g.moveTo(x-dx*len*.6,y-dy*len*.6);g.lineTo(x,y);g.stroke();glow(g,x,y,len*.9,c.danger,.35)}
function hexPath(g,x,y,r){g.beginPath();for(let i=0;i<6;i++){const a=i/6*TAU;i?g.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r):g.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r)}g.closePath()}
function label(g,text,x,y,col,size,align){g.font=`600 ${size||11}px "Barlow Semi Condensed",Arial,sans-serif`;g.letterSpacing='1.5px';g.fillStyle=col||'#9aa6b3';g.textAlign=align||'left';g.textBaseline='alphabetic';g.fillText(text.toUpperCase(),x,y);g.letterSpacing='0px'}
const FAMS=['shiver','scythe','vector','stalker','lancer','hierarch','monolith','rampart','torrent'];
function worldBegin(g,W,H,z,cx,cy){g.save();g.translate(W/2,H/2);g.scale(z,z);g.translate(-cx,-cy)}

/* ---------- enemy scene: four ranks large, then three zoom tiles with a crowd ---------- */
const vst=()=>({tier:view.tier,nvn:view.nvn,shield:view.shield,links:view.links});
function sceneEnemy(g,W,H,t,it){const p=state.vals[it.key],tk=view.terrain,tp=state.vals['terrain-'+tk],st=Object.assign(vst(),{t});
  drawGround(g,W,H,tk,tp,1.4,view.time,0,0,{edge:false,dim:.35});
  const topH=H*.58,s3=state.vals['enemy-states'].s3,r=Math.min(W/4/(5.8*p.size*s3),topH/(5.4*p.size*s3*Math.max(1,p.height*.45)))*.9;
  for(let k=0;k<4;k++){const x=W*(k+.5)/4,y=topH*.6+Math.sin(t*1.6+k)*r*.08,rs=r*p.size*rankScale(k);
    g.fillStyle='rgba(0,0,0,.45)';g.beginPath();g.ellipse(x,topH*.6+rs*1.4,rs*1.2,rs*.32,0,0,TAU);g.fill();
    if(it.fam==='hierarch')hierLinks(g,x,y-rs*p.height*.62,rs,p,t,view.links);
    drawEnemy(g,it.fam,p,k,x,y,r,Math.max(1,r*.16),t,st);label(g,RANKS[k]+(k?' · ×'+rankScale(k).toFixed(2):''),x,topH-12,'#8d99a6',11,'center')}
  const tiles=[['Close',2.2,9],['Mid',1.2,5.5],['Wide',.5,3]],tw=W/3,th=H-topH-8;
  tiles.forEach(([name,z,pr],i)=>{const x0=i*tw,y0=topH+8;g.save();g.beginPath();g.rect(x0+4,y0,tw-8,th-4);g.clip();g.translate(x0+4,y0);
    drawGround(g,tw-8,th-4,tk,tp,z,view.time,i*300-300,i*170-200,{edge:false});
    const n=Math.round(10+i*14);for(let k=0;k<n;k++){const fam=k%3===0?'shiver':it.fam,rank=hash(k+i*31)<.7?0:hash(k*7)<.5?1:hash(k*3)<.6?2:3,
      sx=(hash(k*3.1+i)*.84+.08)*(tw-8),sy=(hash(k*5.7+i*2)*.7+.2)*(th-4)+Math.sin(t*2+k)*pr*.3;drawCrowd(g,fam,rank,sx,sy,pr,t,st)}
    g.restore();label(g,name+' · '+z.toFixed(1)+'×',x0+12,y0+18,'#c4ced8',11)})}
function hierLinks(g,x,y,r,p,t,n){if(!n)return;const nv=P().nvn;for(let i=0;i<n;i++){const a=i/n*TAU+.4,d=r*(3+hash(i)*1.6),tx=x+Math.cos(a)*d,ty=y+r*1.2+Math.sin(a)*d*.5;
  g.strokeStyle=rgba(nv,p.linkAlpha*.55);g.lineWidth=Math.max(.8,r*.05);g.setLineDash([r*.18,r*.12]);g.lineDashOffset=-t*r*.8;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo((x+tx)/2,Math.min(y,ty)-r*.6,tx,ty);g.stroke();g.setLineDash([]);
  g.fillStyle=rgba(nv,p.linkAlpha);g.beginPath();g.arc(tx,ty,Math.max(1.2,r*.08),0,TAU);g.fill()}}
/* ---------- ranks & states scene: rank row, aggression row, NVN/shield row, Hierarch link row ---------- */
function sceneStates(g,W,H,t){drawGround(g,W,H,view.terrain,state.vals['terrain-'+view.terrain],1.4,view.time,0,0,{edge:false,dim:.4});
  const rows=[['Rank (Shiver)',k=>['shiver',k,{tier:0}],k=>RANKS[k]],['Aggression tier (Lancer)',k=>['lancer',0,{tier:k}],k=>'Tier '+k],['External NVN and shield (Torrent)',k=>['torrent',1,{nvn:[0,.5,1,0][k],shield:k===3?1:0}],k=>['None','50% NVN','100% NVN','NVN shield only'][k]],['Hierarch links',k=>['hierarch',1,{links:[0,3,6,12][k]}],k=>[0,3,6,12][k]+' links']];
  const rh=H/4,r=Math.min(W/4/11,rh/9.5);
  rows.forEach(([name,f,lab],j)=>{const y0=j*rh;label(g,name,14,y0+18,'#c4ced8',11);for(let k=0;k<4;k++){const[fam,rank,st]=f(k),p=state.vals['enemy-'+fam],x=W*(k+.5)/4,y=y0+rh*.64;
    if(fam==='hierarch')hierLinks(g,x,y-r*p.size*p.height*.62,r*p.size*rankScale(rank),p,t,st.links);drawEnemy(g,fam,p,rank,x,y,r,Math.max(1,r*.16),t,Object.assign({t},st));label(g,String(lab(k)),x,y0+rh-8,'#8d99a6',10,'center')}})}
/* ---------- FX scene ---------- */
const fxTargets=[[210,-60],[250,20],[300,-20],[340,55],[280,80],[230,-110],[360,-70],[320,120]];
/* LAST VERSION scenes (current game effects that have a new pick): same stage as the picks so the two compare 1:1 —
   the proposal book's neutral iso grid, the player at the centre and a slow swarm pathing toward the player. */
const lastSwarm=new Map();
function lastStage(G,W,H,t,key){const o={w:W,h:H,dpr:1};PB.ground(G,o);let s=lastSwarm.get(key);if(!s){s={sw:new PB.Swarm(1100,{radius:300,inner:60,speed:9,seed:11}),t};lastSwarm.set(key,s)}
  const dt=Math.min(.05,Math.max(0,t-s.t));s.t=t;s.sw.update(dt,0,0);if(s.sw.count<300)s.sw.reset();s.sw.draw(G,PB.cam(o,H/700),{cap:1100})}
function sceneFX(g,W,H,t,it){const p=state.vals[it.key],last=!!PICK_OF[it.key],z=last?H/700*1.25:view.zoom*1.25,cx=last?0:150,cy=0;
  const buf=it.fx==='ovr'?offscreen(W,H):null,G=buf?buf.getContext('2d'):g;if(buf){G.setTransform(1,0,0,1,0,0);G.clearRect(0,0,W,H)}
  if(last)lastStage(G,W,H,t,it.key);else drawGround(G,W,H,view.terrain,state.vals['terrain-'+view.terrain],z,view.time,cx,cy,{edge:false,dim:.25});
  worldBegin(G,W,H,z,cx,cy);
  const FX=FXDRAW[it.fx];const mods=FX.targets?FX.targets(t,p):null;const sp=enemyVals('shiver');
  fxTargets.forEach((q,i)=>{const m=mods&&mods[i];if(m&&m.hide)return;const x=m?m.x:q[0],y=m?m.y:q[1];G.save();G.translate(x,y);G.scale(1/z,1/z);if(last){const r=Math.max(5,10*z*.8);G.drawImage(PB.probe('shiver',0,14),-r,-r*1.2,r*2,r*2)}else drawCrowd(G,'shiver',0,0,0,5.5*z,t,{});G.restore()});
  const pl=FX.player?FX.player(t,p):[0,0];if(!FX.noPlayer)drawPlayer(G,pl[0],pl[1],9);
  if(it.fx==='chrono'){G.restore();chronoComposite(G,W,H,t,p);worldBegin(G,W,H,z,cx,cy)}if(!buf)FX.draw(G,t,p,z);G.restore();
  if(buf){ovrComposite(g,buf,W,H,t,p,z,cx,cy)}}
const offs={c:null};function offscreen(W,H){if(!offs.c||offs.c.width!==W||offs.c.height!==H){offs.c=mk(W,H)}return offs.c}
const cyc=(t,P)=>((t%P)+P)%P;
const FXDRAW={
 bmr:{draw(g,t,p,z){const c=P(),life=.65,speed=720,muzzle=[6,-12];for(let k=Math.floor((t-life)*p.rate);k<=Math.floor(t*p.rate);k++){const ts=k/p.rate,age=t-ts;if(age<0||age>life)continue;
   const tg=fxTargets[((k%8)+8)%8],ang=Math.atan2(tg[1]-muzzle[1],tg[0]-muzzle[0])+(hash(k)-.5)*p.spread*Math.PI/180,dx=Math.cos(ang),dy=Math.sin(ang),dist=Math.hypot(tg[0]-muzzle[0],tg[1]-muzzle[1]),tr=speed*age;
   if(tr>dist){if(tr-dist<speed*.08){const ix=muzzle[0]+dx*dist,iy=muzzle[1]+dy*dist;glow(g,ix,iy,10,c.sys,.6);g.strokeStyle='#fff';g.lineWidth=1/z*1.2;g.beginPath();for(let j=0;j<4;j++){const a=ang+Math.PI+(j-1.5)*.5;g.moveTo(ix,iy);g.lineTo(ix+Math.cos(a)*6,iy+Math.sin(a)*6)}g.stroke()}continue}
   const x=muzzle[0]+dx*tr,y=muzzle[1]+dy*tr;
   if(p.trail>0){const tl=Math.min(p.trail,tr),q=g.createLinearGradient(x-dx*tl,y-dy*tl,x,y);q.addColorStop(0,rgba(c.sys,0));q.addColorStop(1,rgba(c.sys,.55));g.strokeStyle=q;g.lineWidth=p.width*.7;g.beginPath();g.moveTo(x-dx*tl,y-dy*tl);g.lineTo(x,y);g.stroke()}
   g.save();g.translate(x,y);g.rotate(ang);g.fillStyle=c.sys;g.fillRect(-p.len,-p.width/2,p.len,p.width);if(p.core>0){g.fillStyle=rgba('#ffffff',p.core);g.fillRect(-p.len*.8,-p.width*.18,p.len*.75,p.width*.36)}g.restore();
   glow(g,x,y,p.len*1.2,c.sys,p.glow);
   if(age<.045&&p.flash>0){g.fillStyle=rgba('#ffffff',p.flash);const f=7*p.flash;g.beginPath();g.moveTo(muzzle[0]+dx*f*1.6,muzzle[1]+dy*f*1.6);g.lineTo(muzzle[0]-dy*f*.4,muzzle[1]+dx*f*.4);g.lineTo(muzzle[0],muzzle[1]);g.lineTo(muzzle[0]+dy*f*.4,muzzle[1]-dx*f*.4);g.closePath();g.fill();glow(g,muzzle[0],muzzle[1],f*2,c.sys,p.flash*.8)}}}},
 clr:{draw(g,t,p,z){const c=P(),T=p.charge+.5+p.life+.7,u=cyc(t,T),half=p.angle/2*Math.PI/180,Rg=360,o=[0,-10];
   const ray=a=>[o[0]+Math.cos(a)*Rg,o[1]+Math.sin(a)*Rg],edge=(a,al,lw)=>{const e=ray(a);g.strokeStyle=rgba(c.sys,al);g.lineWidth=lw/z;g.beginPath();g.moveTo(o[0],o[1]);g.lineTo(e[0],e[1]);g.stroke()};
   const wedge=(r0,r1)=>{g.beginPath();g.arc(o[0],o[1],r1,-half,half);g.arc(o[0],o[1],r0,half,-half,true);g.closePath()};
   const k=clamp(u/p.charge,0,1),charging=u<p.charge+.5;
   if(charging){wedge(0,Rg);g.fillStyle=rgba(c.sys,.04+.06*k);g.fill();edge(-half,.45,1.2);edge(half,.45,1.2);
     if(p.ticks){g.strokeStyle=rgba(c.sys,.4);g.lineWidth=1/z;g.beginPath();for(let d=30;d<=Rg;d+=30){const q=ray(half),x=o[0]+(q[0]-o[0])*d/Rg,y=o[1]+(q[1]-o[1])*d/Rg,n=half+Math.PI/2;g.moveTo(x,y);g.lineTo(x+Math.cos(n)*3.5,y+Math.sin(n)*3.5)}g.stroke()}
     // charge ladder on the left edge: a line climbs outward; the ½ and ¾ marks light up as it passes them
     const L=-half,dir=[Math.cos(L),Math.sin(L)],nrm=[Math.cos(L-Math.PI/2),Math.sin(L-Math.PI/2)],at=f=>[o[0]+dir[0]*Rg*f,o[1]+dir[1]*Rg*f];
     const tip=at(k);g.lineCap='butt';g.strokeStyle=rgba('#ffffff',.9);g.lineWidth=p.ladder/z*1.3;g.beginPath();g.moveTo(o[0],o[1]);g.lineTo(tip[0],tip[1]);g.stroke();glow(g,tip[0],tip[1],10,c.sys,.7);
     g.strokeStyle=rgba(c.sys,.45);g.lineWidth=1/z;g.beginPath();for(let i=1;i<p.minor;i++){const f=i/p.minor;if([.5,.75].some(m=>Math.abs(f-m)<1e-6))continue;const m=at(f),l=p.markLen*.28*(k>=f?1.3:1);g.moveTo(m[0],m[1]);g.lineTo(m[0]+nrm[0]*l,m[1]+nrm[1]*l)}g.stroke();
     // milestone flags shaped like the HUD's cost flags: base on the edge, upright side at the mark, curved back toward the apex
     for(const[f,lab]of[[.5,'½'],[.75,'¾'],[1,'MAX']]){const m=at(f),hit=k>=f,fh=p.markLen*(f===1?1.15:1),back=fh*.85,fwd=fh*.12,B=[m[0]-dir[0]*back,m[1]-dir[1]*back],Fw=[m[0]+dir[0]*fwd,m[1]+dir[1]*fwd],Tp=[m[0]+nrm[0]*fh,m[1]+nrm[1]*fh],Cq=[m[0]-dir[0]*back*.25+nrm[0]*fh*.35,m[1]-dir[1]*back*.25+nrm[1]*fh*.35];
       g.beginPath();g.moveTo(B[0],B[1]);g.quadraticCurveTo(Cq[0],Cq[1],Tp[0],Tp[1]);g.lineTo(m[0],m[1]);g.lineTo(Fw[0],Fw[1]);g.closePath();g.fillStyle=hit?'#ffffff':rgba(c.sys,.35);g.fill();if(!hit){g.strokeStyle=rgba(c.sys,.8);g.lineWidth=1/z;g.stroke()}
       if(hit&&k-f<.06)glow(g,Tp[0],Tp[1],16,c.sys,.9);g.save();g.translate(m[0]+nrm[0]*(fh+8),m[1]+nrm[1]*(fh+8));g.scale(1/z,1/z);label(g,lab,0,4,hit?'#ffffff':'#7fb9c4',10,'center');g.restore()}
     glow(g,o[0],o[1],8+k*18,c.sys,p.glow*k)}
   else{const a=clamp((u-p.charge-.5)/p.life,0,1),f=1-a;if(f<=0)return;const hits=fxTargets.map(q=>({q,d:Math.hypot(q[0]-o[0],q[1]-o[1]),ang:Math.atan2(q[1]-o[1],q[0]-o[0])})).filter(h=>Math.abs(h.ang)<=half&&h.d<Rg).sort((a,b)=>a.d-b.d);
     // one instant flash fills the whole telegraph; shading steps down after each obstructing enemy
     let I=1,d0=0;const segs=[];for(const h of hits){segs.push([d0,h.d,I]);I*=p.carry;d0=h.d}segs.push([d0,Rg,I]);const hold=a<.18?1:Math.pow(1-(a-.18)/.82,1.4),fl=hold*p.flash;
     for(const[a0,a1,ii]of segs){const q=g.createRadialGradient(o[0],o[1],a0,o[0],o[1],a1);q.addColorStop(0,rgba(mixHex(c.sys,'#ffffff',.7),fl*(.55+.45*ii)));q.addColorStop(1,rgba(mixHex(c.sys,'#ffffff',.5),fl*(.45+.45*ii)));wedge(a0,a1);g.fillStyle=q;g.fill()}
     if(a<.12){wedge(0,Rg);g.fillStyle=rgba('#ffffff',(1-a/.12)*p.flash);g.fill()}
     // far edge burns brightest: the flash reaches the full length
     g.strokeStyle=rgba('#ffffff',.95*hold);g.lineWidth=3.2/z;g.beginPath();g.arc(o[0],o[1],Rg,-half,half);g.stroke();for(let i=0;i<=8;i++){const an=-half+2*half*i/8;glow(g,o[0]+Math.cos(an)*Rg,o[1]+Math.sin(an)*Rg,22,c.sys,.7*hold)}
     // vaporised NVN: every target in the sector throws off NVN vapour and a white-hot core flash
     for(const h of hits){const[x,y]=h.q;glow(g,x,y-4,24,'#ffffff',p.glow*hold*1.2);for(let j=0;j<p.vapor;j++){const an=hash(j*7.7+x)*TAU,sp=(18+hash(j*3.1+y)*34)*Math.pow(a,.6),px=x+Math.cos(an)*sp,py=y-4+Math.sin(an)*sp*.7-a*22*hash(j);g.fillStyle=rgba(j%3?c.nvn:c.nvnText,(1-a)*.95);const ps=Math.max(.8,2.4*(1-a));g.beginPath();g.moveTo(px,py-ps);g.lineTo(px+ps*.7,py);g.lineTo(px,py+ps);g.lineTo(px-ps*.7,py);g.closePath();g.fill()}
       g.strokeStyle=rgba(c.nvn,(1-a)*.8);g.lineWidth=1.4/z;g.beginPath();g.ellipse(x,y-4,8+a*26,(8+a*26)*.6,0,0,TAU);g.stroke()}
     edge(-half,.95*hold,1.8);edge(half,.95*hold,1.8);glow(g,o[0],o[1],34,'#ffffff',p.glow*hold)}}},
 swp:{draw(g,t,p,z){const c=P(),T=3.6,u=cyc(t,T),cyc0=Math.floor(t/T),C0=[270,10],launch=[-3,-18];
   const footAl=u<.9?p.overlay:u<.9+p.flight+.4?p.overlay*.6:0;if(footAl>0){g.setLineDash([6/z,5/z]);g.strokeStyle=rgba(c.sys,footAl);g.lineWidth=1.3/z;g.beginPath();g.arc(C0[0],C0[1],p.foot,0,TAU);g.stroke();g.setLineDash([]);
     g.fillStyle=rgba(c.sys,footAl*.12);g.fill();g.strokeStyle=rgba(c.sys,footAl*.5);g.beginPath();g.arc(C0[0],C0[1],40,0,TAU);g.stroke();g.beginPath();g.moveTo(C0[0]-5,C0[1]);g.lineTo(C0[0]+5,C0[1]);g.moveTo(C0[0],C0[1]-5);g.lineTo(C0[0],C0[1]+5);g.stroke()}
   for(let i=0;i<p.missiles;i++){const st=.9+i/p.missiles*.25,a=u-st;if(a<0)continue;const rr=Math.sqrt(hash(i+cyc0*61))*p.foot,th=hash(i*3+cyc0*17)*TAU,tx=C0[0]+Math.cos(th)*rr,ty=C0[1]+Math.sin(th)*rr,k=a/p.flight;
     const B=(s)=>{const mx=(launch[0]+tx)/2,my=Math.min(launch[1],ty)-p.arc;return[(1-s)*(1-s)*launch[0]+2*(1-s)*s*mx+s*s*tx,(1-s)*(1-s)*launch[1]+2*(1-s)*s*my+s*s*ty]};
     if(k<1){const P0=B(k);if(p.trail>0){g.strokeStyle=rgba(c.sys,.45);g.lineWidth=1/z*1.3;g.beginPath();for(let j=0;j<=6;j++){const s=Math.max(0,k-p.trail*.25*j/6),q=B(s);j?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])}g.stroke()}
       g.fillStyle='#ffffff';g.beginPath();g.arc(P0[0],P0[1],1.6,0,TAU);g.fill();glow(g,P0[0],P0[1],6,c.sys,p.glow)}
     else{const b=(a-p.flight)/.28;if(b<1){g.strokeStyle=rgba(c.sys,.9*(1-b));g.lineWidth=(2-b)/z*1.5;g.beginPath();g.arc(tx,ty,p.blast*(.4+b*.6),0,TAU);g.stroke();if(b<.35){g.fillStyle=rgba('#ffffff',.8*(1-b/.35));g.beginPath();g.arc(tx,ty,p.blast*.45,0,TAU);g.fill()}glow(g,tx,ty,p.blast*1.4,c.sys,p.glow*(1-b))}}}}},
 swpm:{player(t){return swpmPlayer(t)},draw(g,t,p,z){swpMissileScene(g,t,p,z)}},
 drn:{draw(g,t,p,z){const c=P(),n=p.drones,R0=p.radius,lc=mixHex(c.sys,c.nvn,p.linkHue),pts=[];for(let i=0;i<n;i++){const a=i/n*TAU+t*p.spin;pts.push([Math.cos(a)*R0,Math.sin(a)*R0*.62-6])}
   // enemy round crossing the perimeter: destroyed at the link
   const rc=cyc(t,1.3),ang=.35+Math.floor(t/1.3)*1.7,sx=Math.cos(ang)*260,sy=Math.sin(ang)*170,ex=Math.cos(ang)*R0,ey=Math.sin(ang)*R0*.62-6,k=clamp(rc/.8,0,1);
   if(k<1){const x=lerp(sx,ex,k),y=lerp(sy,ey,k),dd=Math.hypot(ex-sx,ey-sy);needle(g,x,y,(ex-sx)/dd,(ey-sy)/dd,9,1.4/z)}else if(rc<1.05){glow(g,ex,ey,14,lc,.9);g.strokeStyle='#fff';g.lineWidth=1/z;g.beginPath();for(let j=0;j<5;j++){const a=j/5*TAU;g.moveTo(ex,ey);g.lineTo(ex+Math.cos(a)*6,ey+Math.sin(a)*6)}g.stroke()}
   for(const q of pts){g.fillStyle='rgba(0,0,0,.35)';g.beginPath();g.ellipse(q[0],q[1]+p.hover,4,1.6,0,0,TAU);g.fill()}
   g.lineCap='round';for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n];const ax=a[0],ay=a[1]-p.hover,bx=b[0],by=b[1]-p.hover;g.strokeStyle=rgba(lc,.5);g.lineWidth=p.linkW*1.8;g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke();
     g.strokeStyle=rgba(mixHex(lc,'#ffffff',.5),.9);g.lineWidth=p.linkW*.6;if(p.shimmer>0){g.setLineDash([6,4+8*(1-p.shimmer)]);g.lineDashOffset=-t*30}g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke();g.setLineDash([]);glow(g,(ax+bx)/2,(ay+by)/2,R0*.35,lc,p.glow*.35)}
   for(const q of pts){const x=q[0],y=q[1]-p.hover;facet(g,[[x,y-6],[x-3.5,y],[x,y+4],[x+3.5,y]],'#0b1418',c.sys,1/z*1.2);g.fillStyle='#fff';g.fillRect(x-.8,y-1.6,1.6,1.6);glow(g,x,y,8,c.sys,p.glow)}
   // passive sniper: a thin shot from one drone to the farthest target
   const sc=cyc(t,1.9);if(sc<.18){const d=pts[0],tg=fxTargets[6];g.strokeStyle=rgba('#ffffff',1-sc/.18);g.lineWidth=1/z*1.2;g.beginPath();g.moveTo(d[0],d[1]-p.hover);g.lineTo(tg[0],tg[1]);g.stroke();glow(g,tg[0],tg[1],10,c.sys,.6*(1-sc/.18))}}},
 nam:{T:3.8,targets(t,p){const u=cyc(t,3.8),C0=[270,10];return fxTargets.map((q,i)=>{const d=Math.hypot(q[0]-C0[0],q[1]-C0[1]);if(d>p.radius||u<.35)return{x:q[0],y:q[1]};const k=clamp((Math.min(u,2.7)-.35)/2.35,0,1)*(.55+hash(i)*.4),sh=u<2.7?Math.sin(t*60+i)*1.5:0;
   if(u>2.7&&u<3.25){const b=(u-2.7)/.55,o=1+b*.5;return{x:C0[0]+(q[0]-C0[0])*(1-k)*o,y:C0[1]+(q[1]-C0[1])*(1-k)*o}}return{x:lerp(q[0],C0[0],k*.8)+sh,y:lerp(q[1],C0[1],k*.8)}})},
  draw(g,t,p,z){const c=P(),u=cyc(t,3.8),C0=[270,10],nv=c.nvn,hot=c.nvnText;
   const bolt=(x0,y0,x1,y1,seg,amp,al,lw)=>{g.strokeStyle=rgba(hot,al);g.lineWidth=lw/z;g.beginPath();g.moveTo(x0,y0);const dx=x1-x0,dy=y1-y0,L=Math.hypot(dx,dy),nx=-dy/L,ny=dx/L;for(let i=1;i<seg;i++){const f=i/seg,j=(hash(i*7.3+Math.floor(t*24)*1.7+x0)-.5)*amp*Math.sin(f*Math.PI);g.lineTo(x0+dx*f+nx*j,y0+dy*f+ny*j)}g.lineTo(x1,y1);g.stroke()};
   const jagRing=(R,rot,al,lw)=>{g.beginPath();const n=Math.round(p.teeth);for(let i=0;i<=n*2;i++){const a=i/(n*2)*TAU+rot,r=R*(i%2?1-p.jag*.18:1+p.jag*.06*(hash(i+Math.floor(t*10))));i?g.lineTo(C0[0]+Math.cos(a)*r,C0[1]+Math.sin(a)*r*.8):g.moveTo(C0[0]+Math.cos(a)*r,C0[1]+Math.sin(a)*r*.8)}g.closePath();g.strokeStyle=rgba(nv,al);g.lineWidth=lw/z;g.stroke()};
   if(u<.35){const k=u/.35,x=lerp(0,C0[0],k),y=lerp(-12,C0[1],k)-Math.sin(k*Math.PI)*70;g.fillStyle='#fff';g.beginPath();g.arc(x,y,2.6,0,TAU);g.fill();glow(g,x,y,12,nv,.9);return}
   if(u<2.7){const k=(u-.35)/2.35,fl=.75+.25*Math.sin(t*37);g.fillStyle=rgba(nv,.06+.08*k);g.beginPath();g.ellipse(C0[0],C0[1],p.radius,p.radius*.8,0,0,TAU);g.fill();
     namEdge(g,C0,p,t,z,k);
     for(let i=0;i<p.motes;i++){const life=.7,ph=cyc(t+hash(i)*life,life)/life,a=hash(i*9)*TAU+ph*p.swirl*4,r=p.radius*(1-ph*ph)*(.55+hash(i*4)*.45),x=C0[0]+Math.cos(a)*r,y=C0[1]+Math.sin(a)*r*.8,tx=C0[0]+Math.cos(a-.35)*r*1.15,ty=C0[1]+Math.sin(a-.35)*r*.92;g.strokeStyle=rgba(nv,.25+.65*ph);g.lineWidth=1.3/z;g.beginPath();g.moveTo(tx,ty);g.lineTo(x,y);g.stroke()}
     if(p.arcs>0)fxTargets.forEach((q,i)=>{const d=Math.hypot(q[0]-C0[0],q[1]-C0[1]);if(d>p.radius||hash(i+Math.floor(t*14))>.35+p.arcs*.6)return;const m=FXDRAW.nam.targets(t,p)[i];bolt(m.x,m.y-6,C0[0],C0[1],7,14,.85*p.arcs,1.4);glow(g,m.x,m.y-6,8,nv,.6)});
     const cr=3+Math.sin(t*30)*.8;g.fillStyle='#fff';g.beginPath();for(let i=0;i<8;i++){const a=i/8*TAU+t*6,r=i%2?cr*.5:cr*1.8;i?g.lineTo(C0[0]+Math.cos(a)*r,C0[1]+Math.sin(a)*r):g.moveTo(C0[0]+Math.cos(a)*r,C0[1]+Math.sin(a)*r)}g.closePath();g.fill();glow(g,C0[0],C0[1],16+k*20,nv,(.6+k*.4)*p.glow*1.6);return}
   if(u<3.25){const b=(u-2.7)/.55,R1=p.blast*(.2+Math.pow(b,.6)*.8);if(b<.2){g.fillStyle=rgba('#ffffff',p.flash*(1-b/.2));g.beginPath();g.arc(C0[0],C0[1],R1*.8,0,TAU);g.fill()}
     g.fillStyle=rgba(nv,.28*(1-b)*p.flash);g.beginPath();g.arc(C0[0],C0[1],R1,0,TAU);g.fill();
     g.beginPath();const n=Math.round(p.teeth);for(let i=0;i<=n*2;i++){const a=i/(n*2)*TAU,r=R1*(i%2?.88:1.04+hash(i)*.08);i?g.lineTo(C0[0]+Math.cos(a)*r,C0[1]+Math.sin(a)*r):g.moveTo(C0[0]+Math.cos(a)*r,C0[1]+Math.sin(a)*r)}g.closePath();g.strokeStyle=rgba(hot,1-b);g.lineWidth=(3-b*2)/z*1.4;g.stroke();
     for(let i=0;i<p.shards;i++){const a=hash(i*3.7)*TAU,r0=R1*(.6+hash(i)*.3),r1=r0+p.blast*.18*(1-b);g.strokeStyle=rgba(i%3?nv:'#ffffff',(1-b)*.9);g.lineWidth=1.6/z;g.beginPath();g.moveTo(C0[0]+Math.cos(a)*r0,C0[1]+Math.sin(a)*r0);g.lineTo(C0[0]+Math.cos(a)*r1,C0[1]+Math.sin(a)*r1);g.stroke()}
     glow(g,C0[0],C0[1],R1*1.1,nv,p.glow*(1-b));return}
   const b=(u-3.25)/.55;for(let i=0;i<10;i++){const a=hash(i*5)*TAU,d=20+hash(i)*30,sx=C0[0]+Math.cos(a)*d,sy=C0[1]+Math.sin(a)*d,k=clamp((b-hash(i*2)*.3)/.7,0,1),x=lerp(sx,0,k*k),y=lerp(sy,-6,k*k);
     g.fillStyle=nv;g.beginPath();g.moveTo(x,y-3);g.lineTo(x+2,y);g.lineTo(x,y+3);g.lineTo(x-2,y);g.closePath();g.fill();if(k>0){g.strokeStyle=rgba(nv,.5);g.lineWidth=1/z;g.beginPath();g.moveTo(x,y);g.lineTo(lerp(sx,0,Math.max(0,k-.15)**2),lerp(sy,-6,Math.max(0,k-.15)**2));g.stroke()}}}},
 chrono:{T:4.2,targets(t,p){const T=4.2,u=cyc(t,T),n=Math.floor(t/T);const wt=chronoWorld(u,p);return fxTargets.map((q,i)=>{const a=(n*T*.0+wt)*(.5+hash(i)*.6)+i;return{x:q[0]+Math.cos(a)*28,y:q[1]+Math.sin(a*1.3)*20}})},
  draw(g,t,p,z){const c=P(),u=cyc(t,4.2),s=chronoAmt(u,p);if(s<=0)return;
   // slowed clock ring: hand advances with world time (visibly creeping at 0.5%)
   const R=p.ringR,al=p.ringAlpha*s,wt=chronoWorld(u,p);g.strokeStyle=rgba(c.sys,al*.5);g.lineWidth=1/z;g.beginPath();g.arc(0,-8,R,0,TAU);g.stroke();
   g.beginPath();for(let i=0;i<p.ringTicks;i++){const a=i/p.ringTicks*TAU-Math.PI/2,l=i%(p.ringTicks/12)===0?6:2.5;g.moveTo(Math.cos(a)*R,-8+Math.sin(a)*R);g.lineTo(Math.cos(a)*(R-l),-8+Math.sin(a)*(R-l))}g.strokeStyle=rgba(c.sys,al);g.stroke();
   const ha=wt*1.5-Math.PI/2;g.strokeStyle=rgba('#ffffff',al);g.lineWidth=1.6/z;g.beginPath();g.moveTo(0,-8);g.lineTo(Math.cos(ha)*(R-4),-8+Math.sin(ha)*(R-4));g.stroke();
   // frozen trails behind moving enemies
   if(p.trail>0){const now=FXDRAW.chrono.targets(t,p),was=FXDRAW.chrono.targets(t-.6,p);now.forEach((q,i)=>{const w=was[i];g.strokeStyle=rgba(c.sys,p.trail*.35*s);g.lineWidth=3/z;g.lineCap='round';g.beginPath();g.moveTo(w.x,w.y-4);g.lineTo(q.x,q.y-4);g.stroke()})}
   // aim preview stand-in: a dashed reticle line
   g.setLineDash([5/z,4/z]);g.strokeStyle=rgba(c.sys,.6*s);g.lineWidth=1.2/z;g.beginPath();g.moveTo(8,-10);g.lineTo(260,-30);g.stroke();g.setLineDash([])}},
 ovr:{draw(){}},
 slc:{T:2.6,player(t,p){const u=cyc(t,2.6);return u<1.1?[0,0]:[p.range,0]},targets(t,p){const u=cyc(t,2.6);return fxTargets.map(q=>{if(u<1.1)return{x:q[0],y:q[1]};const dx=q[0]-p.range,dy=q[1],d=Math.hypot(dx,dy);if(d>p.blast*1.4)return{x:q[0],y:q[1]};const k=clamp((u-1.1)/.25,0,1),push=(p.blast*1.5-d)*k;return{x:q[0]+dx/d*push,y:q[1]+dy/d*push}})},
  draw(g,t,p,z){const c=P(),u=cyc(t,2.6),D=[p.range,0];
   if(u<1.1){const sh=p.shimmer,ph=t*3;g.save();g.translate(D[0],D[1]);for(let k=0;k<3;k++){const s=12+k*5+Math.sin(ph+k)*2*sh;g.strokeStyle=rgba(c.sys,(.7-k*.2)*(.6+.4*Math.sin(ph*2+k*2)*sh));g.lineWidth=1.2/z;g.setLineDash([4/z,3/z]);g.lineDashOffset=ph*8*(k%2?1:-1);g.beginPath();g.moveTo(0,-s);g.lineTo(s*1.4,0);g.lineTo(0,s);g.lineTo(-s*1.4,0);g.closePath();g.stroke()}g.setLineDash([]);g.restore();
     g.strokeStyle=rgba(c.sys,.3);g.lineWidth=1/z;g.setLineDash([2/z,6/z]);g.beginPath();g.moveTo(10,-6);g.lineTo(D[0]-16,0);g.stroke();g.setLineDash([]);drawPlayer(g,D[0],D[1],9,.25+.15*Math.sin(ph*3)*sh);return}
   const a=(u-1.1)/.45;if(a<1){for(let k=0;k<p.after;k++){const s=(k+1)/(p.after+1),x=lerp(0,D[0],s);drawPlayer(g,x,0,9,.35*(1-a)*(.4+s*.6))}
     const q=g.createLinearGradient(0,0,D[0],0);q.addColorStop(0,rgba(c.sys,0));q.addColorStop(1,rgba(c.sys,.85*(1-a)));g.strokeStyle=q;g.lineWidth=p.width;g.beginPath();g.moveTo(0,-8);g.lineTo(D[0],-8);g.stroke();g.strokeStyle=rgba('#ffffff',.9*(1-a));g.lineWidth=p.width*.3;g.beginPath();g.moveTo(D[0]*.3,-8);g.lineTo(D[0],-8);g.stroke()}
   const b=(u-1.1)/.35;if(b<1){g.strokeStyle=rgba(c.sys,1-b);g.lineWidth=(3-b*2)/z*1.4;g.beginPath();g.arc(D[0],D[1],p.blast*(.3+.7*b),0,TAU);g.stroke();if(b<.3){g.fillStyle=rgba('#ffffff',.7*(1-b/.3));g.beginPath();g.arc(D[0],D[1],p.blast*.4,0,TAU);g.fill()}glow(g,D[0],D[1],p.blast*1.2,c.sys,p.glow*(1-b))}}},
 dsh:{T:1.8,player(t,p){const u=cyc(t,1.8),k=clamp((u-.5)/.12,0,1);return[lerp(0,p.dist,1-(1-k)*(1-k)),0]},
  draw(g,t,p,z){const c=P(),u=cyc(t,1.8),k=clamp((u-.5)/.12,0,1);if(u<.5)return;const age=u-.5;
   for(let i=0;i<p.after;i++){const s=(i+1)/(p.after+1),ta=s*.12,al=clamp(1-(age-ta)/p.fade,0,1);if(age<ta||al<=0)continue;drawPlayer(g,p.dist*s,0,9,.3*al)}
   if(p.dust>0){for(let i=0;i<9;i++){const a=Math.PI+(hash(i)-.5)*1.4,d=age*40*(.5+hash(i*3)),al=clamp(1-age/.6,0,1)*p.dust;g.fillStyle=`rgba(150,150,145,${al*.5})`;g.beginPath();g.arc(Math.cos(a)*d,2+Math.sin(a)*d*.4,1.4+hash(i)*1.5,0,TAU);g.fill()}}
   if(k<1){g.strokeStyle=rgba(c.sys,.6*(1-k));g.lineWidth=2;g.beginPath();g.moveTo(0,-8);g.lineTo(p.dist*k,-8);g.stroke()}}},
 needle:{targets(){return fxTargets.map(()=>({hide:true}))},player(){return[-20,20]},draw(g,t,p,z){needleScene(g,t,p,z)}}
};
/* ---------- Needle emergence (T17 proposal) ----------
   Everything is a pure function of the Needle's age (no per-frame allocation, no particle state):
   smoke puffs and debris chips are fixed slots drawn from two baked stamps, emitted only while rising,
   so the port can run per Needle with a hard cap (smoke ≤ 40, chips ≤ 24 draws). */
const NDL={smoke:null,chip:null,key:''};
function needleStamps(){const c=P(),k=c.bone+c.obsidian+c.obsidianLit;if(NDL.key===k)return NDL;NDL.key=k;
  let s=mk(64,64),g=s.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32),col=mixHex('#6f6b63',c.bone,.18);q.addColorStop(0,rgba(col,.8));q.addColorStop(.5,rgba(col,.38));q.addColorStop(1,rgba(col,0));g.fillStyle=q;g.fillRect(0,0,64,64);NDL.smoke=s;
  s=mk(16,16);g=s.getContext('2d');facet(g,[[3,9],[8,2],[13,7],[10,14]],c.obsidianLit);facet(g,[[3,9],[8,2],[13,7]],mixHex(c.obsidianLit,c.bone,.35));g.strokeStyle=rgba(c.bone,.55);g.lineWidth=1;g.beginPath();g.moveTo(3,9);g.lineTo(8,2);g.lineTo(13,7);g.stroke();NDL.chip=s;return NDL}
function needleTimes(p){const settle=.15,open=p.rise+settle,spawn=open+p.seam+p.hold+p.retract;return{lead:.6,settle,open,spawn,T:.6+spawn+3.2}}
// Same geometry as neon-art.js drawSpire; o.seam 0..1 = slice progress, o.slide 0..1 = door retract.
function needleTower(g,s,H,o){const c=P(),HI=c.obsidianHi||mixHex(c.obsidianLit,'#ffffff',.06),rim=c.bone,lw=Math.max(1,s*.075),Hb=Math.min(H*.32,s*2.6);
  const BL=[-s*2.15,-s*.45],FL=[-s*1.55,s*.35],FR=[s*1.55,s*.35],BR=[s*2.15,-s*.45],BL2=[-s*.62,-Hb-s*.12],FL2=[-s*.44,-Hb+s*.14],FR2=[s*.44,-Hb+s*.14],BR2=[s*.62,-Hb-s*.12],T=[0,-H];
  facet(g,[BL,FL,FL2,BL2],HI);facet(g,[FL,FR,FR2,FL2],c.obsidianLit);facet(g,[FR,BR,BR2,FR2],c.obsidian);
  g.lineJoin='miter';g.miterLimit=20;g.strokeStyle=rim;g.lineWidth=lw;g.beginPath();g.moveTo(BL[0],BL[1]);g.lineTo(FL[0],FL[1]);g.lineTo(FR[0],FR[1]);g.lineTo(BR[0],BR[1]);g.lineTo(BR2[0],BR2[1]);g.moveTo(BL[0],BL[1]);g.lineTo(BL2[0],BL2[1]);g.moveTo(FL[0],FL[1]);g.lineTo(FL2[0],FL2[1]);g.moveTo(FR[0],FR[1]);g.lineTo(FR2[0],FR2[1]);g.stroke();
  facet(g,[BL2,FL2,T],HI);facet(g,[FL2,FR2,T],c.obsidianLit);facet(g,[FR2,BR2,T],c.obsidian);
  g.beginPath();g.moveTo(BL2[0],BL2[1]);g.lineTo(T[0],T[1]);g.lineTo(BR2[0],BR2[1]);g.moveTo(FL2[0],FL2[1]);g.lineTo(T[0],T[1]);g.lineTo(FR2[0],FR2[1]);g.moveTo(FL2[0],FL2[1]);g.lineTo(FR2[0],FR2[1]);g.stroke();
  const aw=s*.62,ah=Math.min(s*1.75,Hb*.75),ab=s*.35,arch=()=>{g.beginPath();g.moveTo(-aw,ab);g.lineTo(-aw,ab-ah*.5);g.lineTo(-aw*.55,ab-ah*.8);g.lineTo(0,ab-ah);g.lineTo(aw*.55,ab-ah*.8);g.lineTo(aw,ab-ah*.5);g.lineTo(aw,ab);g.closePath()};
  arch();g.fillStyle='#030405';g.fill();
  g.save();arch();g.clip();
  if(o.slide>0){const gr=g.createLinearGradient(0,ab,0,ab-ah);gr.addColorStop(0,rgba(c.violet,.5*Math.max(.35,o.slide)));gr.addColorStop(1,rgba(c.violet,0));g.fillStyle=gr;g.fillRect(-aw,ab-ah,aw*2,ah)}
  const sl=o.slide;g.fillStyle=HI;g.fillRect(-aw-aw*sl,ab-ah,aw,ah);g.fillStyle=c.obsidianLit;g.fillRect(aw*sl,ab-ah,aw,ah);
  if(sl>0&&sl<1){g.strokeStyle=rgba(rim,.75);g.lineWidth=lw*.6;g.beginPath();g.moveTo(-aw*sl,ab-ah);g.lineTo(-aw*sl,ab);g.moveTo(aw*sl,ab-ah);g.lineTo(aw*sl,ab);g.stroke()}
  if(o.seam>0&&sl<1){const y0=ab-ah,y1=y0+ah*o.seam,fade=1-sl,pulse=o.seam<1?1:.75+.25*Math.sin(o.t*18);
    g.strokeStyle=rgba(c.danger,fade*pulse);g.lineWidth=lw*.9;g.beginPath();g.moveTo(0,y0);g.lineTo(0,y1);g.stroke();
    g.strokeStyle=rgba(c.dangerCore,fade*pulse*.9);g.lineWidth=lw*.32;g.beginPath();g.moveTo(0,y0);g.lineTo(0,y1);g.stroke()}
  g.restore();
  if(o.seam>0&&o.slide<1){const y0=ab-ah,y1=y0+ah*o.seam;if(o.seam<1)glow(g,0,y1,s*.55,c.danger,o.glow);glow(g,0,(y0+y1)/2,ah*.5*o.seam,c.danger,o.glow*.45*(1-o.slide))}
  arch();g.strokeStyle=c.violet;g.lineWidth=lw;g.stroke();
  (o.roster||[]).forEach((col,i)=>{const yy=-Hb-s*(1.1+i*.62),hw=s*.12*(1-i*.15);g.fillStyle=col;g.beginPath();g.moveTo(0,yy-hw*1.6);g.lineTo(hw,yy);g.lineTo(0,yy+hw*1.6);g.lineTo(-hw,yy);g.closePath();g.fill()});
  eyes(g,0,-H*.84,s*.5,1,1)}
function needleScene(g,t,p,z){const c=P(),S=needleStamps(),N=needleTimes(p),u=cyc(t,N.T),a=u-N.lead,s=22,Hn=150,bx=230,by=10;
  const k=clamp(a/p.rise,0,1),e=k*k*(3-2*k),zH=Hn*e,rising=a>0&&a<p.rise,d=a-N.open,seam=clamp(d/p.seam,0,1),slide=clamp((d-p.seam-p.hold)/p.retract,0,1);
  // the scene restarts with the Needle sunk again: fade the last 0.4 s
  const fadeOut=clamp((N.T-u)/.4,0,1);g.save();g.globalAlpha=fadeOut;g.translate(bx,by);
  // ground breach: dark mouth and radial cracks while rising, fading 1 s after
  if(a>0){const m=clamp(a/.3,0,1);g.fillStyle=`rgba(0,0,0,${.38*m})`;g.beginPath();g.ellipse(0,-s*.05,s*2.4*(.55+.45*e),s*.85*(.55+.45*e),0,0,TAU);g.fill();
    const ca=clamp(1-(a-p.rise)/1,0,1)*m;if(ca>0){g.strokeStyle=rgba(c.bone,.32*ca);g.lineWidth=1.2/z;g.beginPath();for(let j=0;j<7;j++){const an=j*2.399+.4,r0=s*2.1*(.6+.4*e),r1=r0*(1.35+hash(j)*.5);g.moveTo(Math.cos(an)*r0,Math.sin(an)*r0*.38);g.lineTo(Math.cos(an+.12)*r1,Math.sin(an+.12)*r1*.38)}g.stroke()}}
  // smoke slots: births spread evenly over the rise, so emission stops when the Needle is fully up
  const L=p.smokeLife,n=Math.round(p.smoke),puff=back=>{for(let i=0;i<n;i++){const an=hash(i*7.31+1)*TAU,sn=Math.sin(an);if((sn<0)!==back)continue;const b=(i+hash(i)*.8)/n*p.rise,pa=a-b;if(pa<0||pa>L)continue;const q=pa/L,
      x=Math.cos(an)*s*(1.8+1.1*q),y=-s*.05+sn*s*(.62+.35*q)-s*1.1*Math.sqrt(q)*(.5+hash(i*3.3)*.6),r=s*.55*p.smokeSize*(.6+.9*q),al=p.smokeAlpha*(q<.1?q/.1:Math.pow(1-(q-.1)/.9,1.5));
      g.globalAlpha=fadeOut*al;g.drawImage(S.smoke,x-r,y-r,r*2,r*2)}g.globalAlpha=fadeOut};
  if(a>0)puff(true);
  // tower, clipped at the ground line and shaken while it rises
  if(zH>2){g.save();const sh=rising?Math.sin(t*63)*s*.05*p.shake:0;g.beginPath();g.rect(-s*3.2,-Hn-70,s*6.4,Hn+70+s*.35+1);g.clip();g.translate(sh,Hn-zH);needleTower(g,s,Hn,{seam,slide,glow:p.seamGlow,t,roster:[c.bone,c.violet,c.violet]});g.restore()}
  if(a>0)puff(false);
  // debris chips kicked out of the base: ballistic, land, fade; launched only while rising
  const gr=s*22;for(let j=0;j<Math.round(p.debris);j++){const b=hash(j*3.71+5)*p.rise*.85,pa=a-b;if(pa<0)continue;const an=hash(j*1.93)*TAU,x0=Math.cos(an)*s*1.7,y0=-s*.05+Math.sin(an)*s*.6,vx=Math.cos(an)*s*(1.2+hash(j*5.1)*1.8),vy=-s*(3.2+hash(j*2.7)*2.6)*p.debrisKick,tf=-2*vy/gr,
      fl=Math.min(pa,tf),x=x0+vx*fl,y=y0+vy*fl+.5*gr*fl*fl,al=pa<tf?1:clamp(1-(pa-tf)/.7,0,1);if(al<=0)continue;const sz=s*(.22+hash(j*9.7)*.22);
    g.save();g.globalAlpha=fadeOut*al;g.translate(x,y);g.rotate(fl*9*(hash(j)-.5));g.drawImage(S.chip,-sz/2,-sz/2,sz,sz);g.restore()}
  g.globalAlpha=fadeOut;
  // spawns: start only once the doors are fully retracted; walk out of the arch at the base, then toward the player
  const sa=a-N.spawn;if(sa>=0){const cap=16;for(let i=0;i<cap;i++){const eb=i/p.rate,ea=sa-eb;if(ea<0)break;const fan=(hash(i*4.3)-.5)*1.3,ox=0,oy=s*.3,ex=-s*.9+Math.sin(fan)*s*1.6,ey=s*1.9+Math.cos(fan)*s*.4;let x,y;
      if(ea<p.exit){const q=ea/p.exit;x=lerp(ox,ex,q);y=lerp(oy,ey,q)}else{const w=ea-p.exit,dx=-20-bx-ex,dy=20-by-ey,dd=Math.hypot(dx,dy),go=Math.min(dd-30-hash(i)*40,w*55);x=ex+dx/dd*go+Math.sin(w*3+i)*4;y=ey+dy/dd*go}
      g.save();g.globalAlpha=fadeOut*clamp(ea/.18,0,1);g.translate(x,y);g.scale(1/z,1/z);drawCrowd(g,'shiver',0,0,0,5.5*z,t,{});g.restore()}}
  g.restore();
  const ph=a<0?'Buried':a<p.rise?'Rising · base smoke + debris':d<p.seam?'Seam slices the arch':d<p.seam+p.hold?'Hold':d<p.seam+p.hold+p.retract?'Doors retract':'Spawning from the base';
  label(g,ph,bx-90,by+90,'#c4ced8',11/z);label(g,'t '+Math.max(0,a).toFixed(2)+' s · first spawn '+N.spawn.toFixed(2)+' s',bx-90,by+90+15/z,'#8d99a6',10/z)}
/* OVR composite: clear inside, echoes + grade outside */
function chronoAmt(u,p){const a0=1.2,a1=3.2,e=p.ease;if(u<a0||u>a1+e)return 0;if(u<a0+e)return(u-a0)/e;if(u>a1)return 1-(u-a1)/e;return 1}
function chronoWorld(u,p){const a0=1.2,a1=3.2,sc=.005;if(u<=a0)return u;if(u<=a1)return a0+(u-a0)*sc;return a0+(a1-a0)*sc+(u-a1)}
function chronoComposite(g,W,H,t,p){const s=chronoAmt(cyc(t,4.2),p);if(s<=0)return;g.save();g.globalAlpha=p.desat*s;g.globalCompositeOperation='saturation';g.fillStyle='#808080';g.fillRect(0,0,W,H);
  g.globalCompositeOperation='source-over';g.globalAlpha=p.cool*s;g.fillStyle='#0b2a3a';g.fillRect(0,0,W,H);g.globalAlpha=1;const q=g.createRadialGradient(W/2,H/2,Math.min(W,H)*.35,W/2,H/2,Math.max(W,H)*.75);q.addColorStop(0,'rgba(2,10,14,0)');q.addColorStop(1,rgba('#02141c',p.vignette*s));g.fillStyle=q;g.fillRect(0,0,W,H);g.restore()}
function namEdge(g,C0,p,t,z,k){const c=P(),R=p.radius,ry=.8;g.save();g.translate(C0[0],C0[1]);g.scale(1,ry);
  const band=g.createRadialGradient(0,0,R*(1-p.edgeW),0,0,R*(1+p.edgeW*.35));band.addColorStop(0,rgba(c.nvn,0));band.addColorStop(.72,rgba(c.nvn,.42*p.edgeGlow));band.addColorStop(.86,rgba(c.nvnText,.75*p.edgeGlow));band.addColorStop(1,rgba(c.nvn,0));g.fillStyle=band;g.beginPath();g.arc(0,0,R*(1+p.edgeW*.35),0,TAU);g.fill();
  g.strokeStyle=rgba(c.nvnText,.85*p.edgeGlow);g.lineWidth=1.6/z;g.beginPath();g.arc(0,0,R,0,TAU);g.stroke();
  // suction ripples: thin rings sliding inward from the border and fading
  for(let i=0;i<p.ripples;i++){const ph=cyc(t*p.rippleSpeed+i/p.ripples,1),r=R*(1-ph*.42);g.strokeStyle=rgba(c.nvn,(1-ph)*.55*p.edgeGlow);g.lineWidth=(1.4-ph)/z;g.beginPath();g.arc(0,0,r,0,TAU);g.stroke()}
  g.restore()}
const ovrTmp={c:null};
function ovrComposite(g,buf,W,H,t,p,z,cx,cy){const c=P(),T=3.6,u=cyc(t,T);let s=0;if(u<.25)s=u/.25;else if(u<2.25)s=1;else if(u<3.1){const k=(u-2.25)/.85;s=1-k*k*(3-2*k)}
  g.drawImage(buf,0,0);if(s<=0)return;const px=W/2+(0-cx)*z,py=H/2+(-6)*z,R0=p.radius*z*(u<.25?.6+.4*s:1);
  g.save();g.beginPath();g.rect(0,0,W,H);g.arc(px,py,R0,0,TAU,true);g.clip();
  for(let k=1;k<=p.echoes;k++){const sc=1+k*p.spread*s*3,ph=Math.sin(t*14+k)*.5+.5;g.save();g.globalAlpha=.45*s/k*(.6+.4*ph);g.filter=`hue-rotate(${(k%2?1:-1)*p.hue*k}deg)`;g.translate(px,py);g.scale(sc,sc);g.translate(-px,-py);g.drawImage(buf,0,0);g.restore()}
  g.filter='none';g.globalAlpha=p.desat*s;g.globalCompositeOperation='saturation';g.fillStyle='#808080';g.fillRect(0,0,W,H);
  g.globalCompositeOperation='multiply';g.globalAlpha=p.freeze*s;const q=g.createRadialGradient(px,py,R0,px,py,Math.max(W,H));q.addColorStop(0,'#b9cdf2');q.addColorStop(1,'#3d4f73');g.fillStyle=q;g.fillRect(0,0,W,H);g.restore();
  g.globalAlpha=1;g.globalCompositeOperation='source-over';
  if(u<.5){const w=u/.5;g.strokeStyle=rgba(c.ovr,.6*(1-w));g.lineWidth=3;g.beginPath();g.arc(px,py,R0+w*Math.max(W,H),0,TAU);g.stroke()}
  g.strokeStyle=rgba(c.ovr,p.edge*s);g.lineWidth=1.5;g.beginPath();g.arc(px,py,R0,0,TAU);g.stroke();glow(g,px,py,R0*1.15,c.ovr,p.edge*.18*s);
  if(u>2.25&&u<3.1){const k=(u-2.25)/.85;g.strokeStyle=rgba('#ffffff',.5*(1-k));g.lineWidth=1.2;g.beginPath();g.arc(px,py,R0*(1-k*.6),0,TAU);g.stroke()}}

/* ---------- terrain scene (drag to pan) ---------- */
function sceneTerrain(g,W,H,t,it){const p=state.vals[it.key];const r=drawGround(g,W,H,it.biome,p,view.zoom,view.time,view.camX,view.camY);
  worldBegin(g,W,H,view.zoom,view.camX,view.camY);g.save();g.translate(view.camX+40,view.camY);g.scale(1/view.zoom,1/view.zoom);drawCrowd(g,'shiver',0,0,0,5.5*view.zoom,t,{});g.restore();drawPlayer(g,view.camX,view.camY,9);g.restore();
  miniMap(g,W,H,r.bake);state.lastBake=r.bake;state.lastMach=r.mach;return r}
function miniMap(g,W,H,w){const s=Math.min(130,W*.18),x0=W-s-12,y0=12,k=s/(RA*2);g.save();g.globalAlpha=.9;g.fillStyle='#05070a';g.fillRect(x0-4,y0-4,s+8,s+8);g.beginPath();g.arc(x0+s/2,y0+s/2,s/2,0,TAU);g.clip();
  for(const c of w.lod1)g.drawImage(c.b,x0+s/2+c.x0*k,y0+s/2+c.y0*k,c.span*k,c.span*k);g.restore();const vw=W/view.zoom*k,vh=H/view.zoom*k;g.strokeStyle=LOCKED.sys;g.lineWidth=1;g.strokeRect(x0+s/2+view.camX*k-vw/2,y0+s/2+view.camY*k-vh/2,vw,vh);
  g.strokeStyle='#ffffff55';g.beginPath();g.arc(x0+s/2,y0+s/2,s/2,0,TAU);g.stroke()}
/* ---------- combat check ---------- */
const sim={ents:[],shots:[],n:0,t:0};
function simReset(n){sim.ents=[];sim.shots=[];sim.n=n;const wts=[['shiver',30],['scythe',14],['vector',12],['stalker',8],['lancer',10],['hierarch',2],['monolith',2],['rampart',6],['torrent',6]],tot=wts.reduce((a,b)=>a+b[1],0);
  for(let i=0;i<n;i++){let r=hash(i*1.37)*tot,fam='shiver';for(const[f,w]of wts){if(r<w){fam=f;break}r-=w}const rk=hash(i*7.1),rank=rk<.7?0:rk<.9?1:rk<.98?2:3,ag=view.time/900*3,tier=Math.floor(clamp(ag+(hash(i*4.4)-.5)*1.6,0,3)),nvn=Math.max(tier/3*(.5+hash(i*8.8)*.5),rank>=1?.5:0),shield=['lancer','torrent','stalker','hierarch'].includes(fam)&&tier>=2&&hash(i*9.9)<.5?nvn:0;sim.ents.push({fam,rank,st:{tier,nvn,shield,links:0},a:hash(i*3.3)*TAU,d:90+hash(i*5.9)*420,sp:.4+hash(i)*.8,cd:hash(i*2)*3})}}
function sceneCombat(g,W,H,t,dt){const z=view.zoom,tk=view.terrain,tp=state.vals['terrain-'+tk];if(sim.n!==view.count||sim.time!==view.time){simReset(view.count);sim.time=view.time}
  const r=drawGround(g,W,H,tk,tp,z,view.time,0,0,{edge:false});state.lastBake=r.bake;state.lastMach=r.mach;worldBegin(g,W,H,z,0,0);const c=P();
  // artillery volley: telegraph 1.5 s, impact .35 s; ~25% of cells intercepted by SWP (amber .2 s, bright green .2 s, faint green until impact)
  const AT=4.2,au=cyc(t,AT),vol=Math.floor(t/AT),hr=19,cells=[];for(let q=-3;q<=3;q++)for(let rr=-3;rr<=3;rr++){if(Math.abs(q+rr)>3)continue;if(hash(q*13+rr*7+vol*3)<.45)continue;cells.push([hr*1.5*q+40,hr*Math.sqrt(3)*(rr+q/2)+10,hash(q*5+rr*11+vol)<.25])}
  if(au<1.85){for(const[x,y,ic]of cells){const k=clamp(au/1.5,0,1);if(ic&&au>.35){const s=au-.35;const col=s<.2?c.amber:c.safe,al=s<.4?.9:.25;hexPath(g,x,y,hr-.6);g.strokeStyle=rgba(col,al);g.lineWidth=1.4/z;g.stroke();g.fillStyle=rgba(col,al*.18);g.fill();continue}
      if(au<1.5){hexPath(g,x,y,hr-.6);g.fillStyle=rgba(c.danger,.1+.18*k);g.fill();g.strokeStyle=rgba(c.danger,.85);g.lineWidth=1.3/z;g.stroke();g.fillStyle=rgba(c.danger,.55);g.beginPath();g.arc(x,y,Math.max(1.5,(hr-3)*k),0,TAU);g.fill();g.fillStyle=c.dangerCore;g.beginPath();g.arc(x,y,1.4,0,TAU);g.fill()}
      else{const b=(au-1.5)/.35;hexPath(g,x,y,hr-.6);g.strokeStyle=rgba(c.danger,1-b);g.lineWidth=(2.5-b)/z*1.5;g.stroke();g.strokeStyle=rgba(c.dangerCore,(1-b)*.8);g.lineWidth=.8/z;g.stroke()}}}
  // enemies (sprites), sorted by depth
  const list=[];for(const e of sim.ents){e.a+=dt*.05*e.sp;e.d-=dt*14*e.sp;if(e.d<36)e.d=380+hash(e.a)*160;const x=Math.cos(e.a)*e.d,y=Math.sin(e.a)*e.d*.7;e.x=x;e.y=y;list.push(e);
    e.cd-=dt;const pv=enemyVals(e.fam);if(pv.role==='violet'&&e.cd<0&&e.d<330){e.cd=2.2+hash(e.d)*2;sim.shots.push({x,y,vx:-x/e.d*170,vy:-y/e.d*170,l:e.d/170})}}
  list.sort((a,b)=>a.y-b.y);const pr=5*z,hp=enemyVals('hierarch');for(const h of list){if(h.fam!=='hierarch')continue;const subs=list.filter(e=>e!==h&&e.fam!=='hierarch'&&Math.hypot(e.x-h.x,e.y-h.y)<240).slice(0,3+(h.a*10|0)%8);h.st.links=subs.length;g.strokeStyle=rgba(c.nvn,hp.linkAlpha*.5);g.lineWidth=1.1/z;g.setLineDash([4/z,3/z]);g.lineDashOffset=-t*8;g.beginPath();for(const e of subs){g.moveTo(h.x,h.y-8);g.lineTo(e.x,e.y-3)}g.stroke();g.setLineDash([])}
  for(const e of list){g.save();g.translate(e.x,e.y);g.scale(1/z,1/z);e.st.t=t;drawCrowd(g,e.fam,e.rank,0,0,pr,t,e.st);g.restore()}
  drawPlayer(g,0,0,9);
  // player BMR fire at the nearest few
  const bp=state.vals['fx-bmr'],near=list.slice().sort((a,b)=>a.d-b.d).slice(0,4);near.forEach((e,i)=>{const k=cyc(t*bp.rate/4+i*.25,1),x=e.x*k,y=-10+(e.y+10)*k,ang=Math.atan2(e.y+10,e.x);g.save();g.translate(x,y);g.rotate(ang);g.fillStyle=c.sys;g.fillRect(-bp.len,-bp.width/2,bp.len,bp.width);g.restore();glow(g,x,y,bp.len,c.sys,bp.glow)});
  // enemy rounds
  for(let i=sim.shots.length-1;i>=0;i--){const s=sim.shots[i];s.x+=s.vx*dt;s.y+=s.vy*dt;s.l-=dt;if(s.l<=0){sim.shots.splice(i,1);continue}const v=Math.hypot(s.vx,s.vy);needle(g,s.x,s.y,s.vx/v,s.vy/v,8,1.3/z)}
  g.restore();return r}

/* ---------- T16 SWP missiles: pre-baked body and trail stamps ---------- */
const swpmCache={key:'',body:null,trail:null,puff:null,S:4};
function swpmStamps(p){const c=P(),S=swpmCache.S,key=[p.len,p.width,p.nose,p.fins,p.band,p.outline,p.trail,p.trailW,p.flame,c.sys].join();if(swpmCache.key===key)return swpmCache;
  // body: nose DOWN (descending). Ascent draws it flipped. Fins at the tail (top), cyan band behind the nose.
  const span=p.width*(1+p.fins),bw=(span+2)*S,bh=(p.len+2)*S,b=mk(bw,bh),g=b.getContext('2d'),cx=bw/2,top=S,L=p.len*S,w=p.width*S/2,nl=L*p.nose,fin=L*.32,fs=span*S/2;
  const hull=()=>{g.beginPath();g.moveTo(cx-w,top);g.lineTo(cx+w,top);g.lineTo(cx+w,top+L-nl);g.lineTo(cx,top+L);g.lineTo(cx-w,top+L-nl);g.closePath()};
  const finsP=()=>{g.beginPath();g.moveTo(cx-w,top+fin);g.lineTo(cx-fs,top-S*.2);g.lineTo(cx-w,top);g.closePath();g.moveTo(cx+w,top+fin);g.lineTo(cx+fs,top-S*.2);g.lineTo(cx+w,top);g.closePath()};
  if(p.outline>0){g.lineJoin='round';g.strokeStyle=rgba('#05070a',p.outline);g.lineWidth=S*.9;hull();g.stroke();if(p.fins>0){finsP();g.stroke()}}
  if(p.fins>0){finsP();g.fillStyle=mixHex('#9fb3bf',c.sys,.25);g.fill()}
  hull();const q=g.createLinearGradient(cx-w,0,cx+w,0);q.addColorStop(0,'#c9d6de');q.addColorStop(.45,'#ffffff');q.addColorStop(1,'#8ea3b0');g.fillStyle=q;g.fill();
  if(p.band>0){g.save();hull();g.clip();g.fillStyle=rgba(c.sys,p.band);g.fillRect(cx-w,top+L-nl-L*.16,w*2,L*.11);g.restore()}
  g.beginPath();g.moveTo(cx-w,top+L-nl);g.lineTo(cx,top+L);g.lineTo(cx+w,top+L-nl);g.closePath();g.fillStyle=mixHex(c.sys,'#ffffff',.35);g.fill();
  g.fillStyle='#ffffff';g.beginPath();g.arc(cx,top+L-S*.5,S*.45,0,TAU);g.fill();
  // trail: flame at the bottom (meets the tail), exhaust fading upward. One stamp, height stretched by flicker.
  const tw=Math.max(2,p.trailW*3)*S,th=Math.max(1,p.trail+p.flame)*S,tr=mk(tw,th),h=tr.getContext('2d'),fy=th-p.flame*S;
  if(p.trail>0){const e=h.createLinearGradient(0,0,0,fy);e.addColorStop(0,rgba(c.sys,0));e.addColorStop(1,rgba(mixHex(c.sys,'#ffffff',.3),.6));h.fillStyle=e;h.beginPath();h.moveTo(tw/2-p.trailW*S*.15,0);h.lineTo(tw/2+p.trailW*S*.15,0);h.lineTo(tw/2+p.trailW*S/2,fy);h.lineTo(tw/2-p.trailW*S/2,fy);h.closePath();h.fill()}
  if(p.flame>0){const f=h.createLinearGradient(0,fy,0,th);f.addColorStop(0,rgba('#ffffff',.95));f.addColorStop(.5,rgba(mixHex('#ffffff',c.sys,.4),.9));f.addColorStop(1,rgba(c.sys,.2));h.fillStyle=f;h.beginPath();h.moveTo(tw/2-p.width*S*.42,th);h.quadraticCurveTo(tw/2,th-p.flame*S*.15,tw/2+p.width*S*.42,th);h.lineTo(tw/2,fy-S*.2);h.closePath();h.fill()}
  // puff: soft smoke disc (source-over, not additive)
  if(!swpmCache.puff){const u=mk(64,64),k=u.getContext('2d'),r=k.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(214,224,230,.85)');r.addColorStop(.6,'rgba(170,184,194,.4)');r.addColorStop(1,'rgba(150,164,174,0)');k.fillStyle=r;k.fillRect(0,0,64,64);swpmCache.puff=u}
  Object.assign(swpmCache,{key,body:b,trail:tr,bw:bw/S,bh:bh/S,tw:tw/S,th:th/S,tail:1,nose:1+p.len});return swpmCache}
// draw one descending missile with its nose at (x,y); up=true draws the climb (nose up, flame below)
function swpmDraw(g,M,p,x,y,flick,up,rot){const fl=1+(flick-.5)*p.flicker*.6,th=M.th*fl;g.save();g.translate(x,y);if(rot)g.rotate(rot);if(up)g.scale(1,-1);
  // body top-left so that the nose tip lands on (0,0)
  const by=-M.nose;if(p.trail+p.flame>0){const o=g.globalCompositeOperation;g.globalCompositeOperation='lighter';g.drawImage(M.trail,-M.tw/2,by+M.tail-th+p.flame*.35,M.tw,th);g.globalCompositeOperation=o}
  g.drawImage(M.body,-M.bw/2,by,M.bw,M.bh);g.restore()}
// the character stands somewhere new around the footprint each cycle, so the approach angle visibly follows them
const SWPM_T=4.6,SWPM_POS=[[0,0],[150,175],[450,130],[220,-175]];
function swpmPlayer(t){return SWPM_POS[Math.floor(t/SWPM_T)%SWPM_POS.length]}
// ballistic arc from L (backpack) to T: ground position lerps (constant horizontal speed), height is a parabola
function swpmArc(L,T,H,s,o){o[0]=L[0]+(T[0]-L[0])*s;o[1]=L[1]+(T[1]-L[1])*s-4*H*s*(1-s);return o}
function swpMissileScene(g,t,p,z){const c=P(),sw=state.vals['fx-swp'],M=swpmStamps(p),T=SWPM_T,u=cyc(t,T),cyc0=Math.floor(t/T),C0=[270,10],pl=swpmPlayer(t),pack=[pl[0]-3,pl[1]-18],L0=1.9,ret=1,n=sw.missiles;
  // footprint while aiming, then faint until impact (as in the game)
  const footAl=u<L0?sw.overlay:u<L0+ret+.3?sw.overlay*.5:0;if(footAl>0){g.strokeStyle=rgba(c.sys,footAl);g.lineWidth=1.3/z;g.setLineDash([6/z,5/z]);g.beginPath();g.ellipse(C0[0],C0[1],sw.foot*1.225,sw.foot*.707,0,0,TAU);g.stroke();g.setLineDash([])}
  if(u<L0)swpmPreview(g,u,p,z,M,pack,C0,sw);
  const a=u-L0;if(a<0){swpmInset(g,t,p,z,M);return}
  // launch: flash and puff at the backpack
  if(p.flash>0&&a<.12)glow(g,pack[0],pack[1],14,'#ffffff',p.flash*(1-a/.12));
  for(let i=0;i<p.puffs;i++){const life=p.puffLife*(.7+.6*hash(i*5.3+cyc0)),k=a/life;if(k>=1)continue;const an=hash(i*2.1+cyc0*3)*TAU,d=p.puffSize*(.6+k*1.4),x=pack[0]+Math.cos(an)*d*.9,y=pack[1]+4+Math.sin(an)*d*.45+k*3,r=p.puffSize*(.5+k*.9);g.globalAlpha=(1-k)*.9;g.drawImage(swpmCache.puff,x-r,y-r,r*2,r*2)}g.globalAlpha=1;
  const H=p.apex,A=[0,0],B=[0,0],sIn=p.enter,sOut=1-sIn;
  // ascent: the bundle leaves pitched toward the footprint along the shared arc, s 0 → sOut in `ascent` seconds
  for(let i=0;i<n;i++){const k=(a-i*.004)/p.ascent;if(k<0||k>=1)continue;const s=sOut*k,j=(hash(i*9.1+cyc0)-.5)*p.cone;swpmArc(pack,C0,H,s,A);swpmArc(pack,C0,H,s+.002,B);
    const dx=B[0]-A[0],dy=B[1]-A[1],dl=Math.hypot(dx,dy)||1;swpmDraw(g,M,p,A[0]-dy/dl*j,A[1]+dx/dl*j,hash(i+t*30),false,Math.atan2(dy,dx)-Math.PI/2)}
  // return: the remaining arc from the re-entry point R (s = sIn, origin = where the character stands as the salvo
  // re-enters) to the centre is exactly a quadratic Bezier R→Qc→C0. Each missile flies its own parabola R_i→Q_i→T_i:
  // R_i is R plus a small across-track offset (tight bundle), Q_i = Qc + fan·(T_i − C0) so headings start almost
  // together and spread fast. Linear time in q = constant acceleration = ballistic. All land together after `ret`.
  const k=a/ret;let glows=0;swpmArc(pack,C0,H,sIn,A);const R=[A[0],A[1]],d=1-sIn,vx=(C0[0]-pack[0]),vy=(C0[1]-pack[1])-4*H*(1-2*sIn),Qc=[R[0]+vx*d/2,R[1]+vy*d/2],vl=Math.hypot(vx,vy)||1;
  for(let i=0;i<n;i++){const rr=Math.sqrt(hash(i+cyc0*61))*sw.foot,th=hash(i*3+cyc0*17)*TAU,tx=C0[0]+Math.cos(th)*rr*1.225,ty=C0[1]+Math.sin(th)*rr*.707;
    if(k<1){const j=(hash(i*9.1+cyc0)-.5)*p.cone,r0x=R[0]-vy/vl*j,r0y=R[1]+vx/vl*j,qx=Qc[0]+p.fan*(tx-C0[0]),qy=Qc[1]+p.fan*(ty-C0[1]),q=k,w=1-q;
      const x=w*w*r0x+2*w*q*qx+q*q*tx,y=w*w*r0y+2*w*q*qy+q*q*ty,dx=2*w*(qx-r0x)+2*q*(tx-qx),dy=2*w*(qy-r0y)+2*q*(ty-qy),dl=Math.hypot(dx,dy)||1;
      swpmDraw(g,M,p,x,y,hash(i*1.7+Math.floor(t*24)),false,Math.atan2(dy,dx)-Math.PI/2);if(p.glow>0&&glows<120){glow(g,x-dx/dl*(M.nose-1),y-dy/dl*(M.nose-1),5,c.sys,p.glow);glows++}
      g.fillStyle=rgba('#000000',.25*k);g.beginPath();g.ellipse(tx,ty,2+k*1.5,1+k*.7,0,0,TAU);g.fill()}
    else{const b=(a-ret)/.28;if(b<1){g.strokeStyle=rgba(c.sys,.9*(1-b));g.lineWidth=(2-b)/z*1.5;g.beginPath();g.ellipse(tx,ty,sw.blast*(.4+b*.6)*1.225,sw.blast*(.4+b*.6)*.707,0,0,TAU);g.stroke();if(b<.35){g.fillStyle=rgba('#ffffff',.8*(1-b/.35));g.beginPath();g.ellipse(tx,ty,sw.blast*.55,sw.blast*.32,0,0,TAU);g.fill()}glow(g,tx,ty,sw.blast*1.4,c.sys,sw.glow*(1-b))}}}
  swpmInset(g,t,p,z,M)}
// aim preview: ghost missiles loop along the arc onto random spots in the telegraph, each ending in a hollow mock blast.
// Real time in the game (the world is under Chrono while aiming). Shows the trajectory only, never impact sites.
function swpmPreview(g,u,p,z,M,pack,C0,sw){if(p.pvAlpha<=0)return;const c=P(),H=p.apex,L=p.pvLoop,fl=L*.78,ph=cyc(u,L),A=[0,0],B=[0,0];
  if(p.pvArc>0){g.strokeStyle=rgba(c.sys,p.pvArc*p.pvAlpha);g.lineWidth=1/z;g.setLineDash([3/z,5/z]);g.lineDashOffset=-u*30/z;g.beginPath();for(let i=0;i<=40;i++){swpmArc(pack,C0,H,i/40,A);i?g.lineTo(A[0],A[1]):g.moveTo(A[0],A[1])}g.stroke();g.setLineDash([]);g.lineDashOffset=0}
  // ghosts: each flies its own arc to a random spot in the footprint (re-rolled every loop, not the real sites)
  const lp=Math.floor(u/L);g.save();g.globalAlpha=p.pvAlpha;
  for(let i=0;i<p.pvCount;i++){const rr=Math.sqrt(hash(i*13+lp*7.3))*sw.foot,th=hash(i*5+lp*3.1)*TAU,T=[C0[0]+Math.cos(th)*rr*1.225,C0[1]+Math.sin(th)*rr*.707],st=i*.03,f=fl-.03*(p.pvCount-1),q=ph-st;
    if(q<0)continue;if(q<f){const s=q/f;swpmArc(pack,T,H,s,A);swpmArc(pack,T,H,Math.min(1,s+.002),B);swpmDraw(g,M,p,A[0],A[1],.5,false,Math.atan2(B[1]-A[1],B[0]-A[0])-Math.PI/2)}
    else{const b=Math.min(1,(q-f)/(L-fl)),r=sw.blast*(.4+b*.8);if(b>=1)continue;g.strokeStyle=rgba(c.sys,1-b);g.lineWidth=1.4/z;g.setLineDash([4/z,3/z]);g.beginPath();g.ellipse(T[0],T[1],r*1.225,r*.707,0,0,TAU);g.stroke();g.setLineDash([]);
      g.strokeStyle=rgba('#ffffff',.8*(1-b));g.beginPath();for(let k=0;k<6;k++){const an=k/6*TAU;g.moveTo(T[0]+Math.cos(an)*r*.3,T[1]+Math.sin(an)*r*.18);g.lineTo(T[0]+Math.cos(an)*r*.8,T[1]+Math.sin(an)*r*.48)}g.stroke()}}
  g.restore()}
// close-up: the live look (pricks of light) against the proposal, at 5x, in screen pixels
function swpmInset(g,t,p,z,M){const c=P(),m=g.getTransform(),dpr=m.a/z,s=5,w=210,h=150,x0=12,y0=40;g.save();g.setTransform(dpr,0,0,dpr,0,0);
  g.fillStyle='rgba(6,8,12,.82)';g.strokeStyle='rgba(160,180,195,.35)';g.lineWidth=1;g.beginPath();g.rect(x0,y0,w,h);g.fill();g.stroke();
  label(g,'Close · 5×',x0+8,y0+16,'#c4ced8',10);label(g,'Now',x0+w*.27,y0+h-8,'#8d99a6',10,'center');label(g,'T16',x0+w*.73,y0+h-8,'#8d99a6',10,'center');
  const bob=Math.sin(t*3)*3,yA=y0+h*.62+bob;g.save();g.beginPath();g.rect(x0,y0+20,w,h-36);g.clip();
  // NOW: 12 px cyan trail line + 1.6 px white core + glow (GAME.fx.swp)
  const xa=x0+w*.27,sw=state.vals['fx-swp'];g.strokeStyle=c.sys;g.lineWidth=sw.trail*2*s/2;g.beginPath();g.moveTo(xa,yA-12*s);g.lineTo(xa,yA);g.stroke();glow(g,xa,yA,6*s,c.sys,sw.glow);g.fillStyle='#fff';g.beginPath();g.arc(xa,yA,1.6*s/2,0,TAU);g.fill();
  const xb=x0+w*.73;g.translate(xb,yA);g.scale(s/2,s/2);swpmDraw(g,M,p,0,0,hash(Math.floor(t*24)),false);g.restore();g.restore()}
