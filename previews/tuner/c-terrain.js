/* ================= terrain: hybrid, no visible repetition =================
   World origin = arena centre; arena radius RA (GAME.enclosure.radius). Layers, back to front:
   1. DETAIL  six hex-masked detail tiles per biome on a hex grid (radius HEX). Variant = colour class (q-r mod 3) + 3·hash,
              so neighbours never share a variant; each cell also gets one of 12 orientations (6 rotations × mirror).
              Feathered edges blend neighbours; the hex grid itself is invisible.
   2. MACRO   one low-res canvas over the whole arena: large light/dark regions (maria, ash fields, vegetation), smooth by nature.
   3. LANDMARKS  seeded per run: flows, cones, craters, rivers, coronae... each placed once. Baked lazily into 256-px chunks:
              LOD0 = 256 world units at 1 px/unit (zoom ≥ 0.55), LOD1 = 1024 units at 0.25 px/unit (whole arena, baked first).
   4. MACHINERY  same chunks, own canvases; alpha = reveal(zoom, run time). Lives inside the landmarks, plus faint hex plate seams.
   Memory: detail 6×344² ≈ 2.8 MB, macro ≈ 0.6 MB, LOD1 2×16 chunks ≈ 8.4 MB, LOD0 LRU cap 40 pairs ≈ 21 MB worst case. */
const RA=1280,HEX=150,CH=256,SQ3=Math.sqrt(3);
function lattice(rnd,k){const a=new Float32Array(k*k);for(let i=0;i<a.length;i++)a[i]=rnd();return a}
const sm=v=>v*v*(3-2*v);
function sampler(N){return(o,x,y)=>{const fx=((x/N*o.k)%o.k+o.k)%o.k,fy=((y/N*o.k)%o.k+o.k)%o.k,x0=fx|0,y0=fy|0,tx=sm(fx-x0),ty=sm(fy-y0),x1=(x0+1)%o.k,y1=(y0+1)%o.k,A=o.a;
  return(A[y0*o.k+x0]*(1-tx)+A[y0*o.k+x1]*tx)*(1-ty)+(A[y1*o.k+x0]*(1-tx)+A[y1*o.k+x1]*tx)*ty}}
function noiseBase(g,N,rnd,lo,hi,variation,grit,extra){
  const S=sampler(N),oct=[[8,.34],[16,.28],[32,.22],[64,.16]].map(([k,w])=>({k,w,a:lattice(rnd,k)})),gr=lattice(rnd,128);
  const A=hexRgb(lo),B=hexRgb(hi),img=g.createImageData(N,N),d=img.data;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){let v=0;for(const o of oct)v+=o.w*S(o,x,y);
    const t=clamp(.5+(v-.5)*variation*1.6,0,1),gn=(gr[((y>>1)&127)*128+((x>>1)&127)]-.5)*grit*36+(rnd()-.5)*grit*12;
    let r=lerp(A[0],B[0],t)+gn,gg=lerp(A[1],B[1],t)+gn,b=lerp(A[2],B[2],t)+gn;if(extra){const e=extra(x,y,t);if(e){r=e(r,0);gg=e(gg,1);b=e(b,2)}}
    const i=(y*N+x)*4;d[i]=r;d[i+1]=gg;d[i+2]=b;d[i+3]=255}g.putImageData(img,0,0)}
function voronoiPts(rnd,N,cells,jit){const pts=[];for(let j=0;j<cells;j++)for(let i=0;i<cells;i++)pts.push([(i+.5+(rnd()-.5)*jit)/cells*N,(j+.5+(rnd()-.5)*jit)/cells*N]);
  return(x,y)=>{let f1=1e9,f2=1e9,id=0;for(let k=0;k<pts.length;k++){const dx=pts[k][0]-x,dy=pts[k][1]-y,dd=dx*dx+dy*dy;if(dd<f1){f2=f1;f1=dd;id=k}else if(dd<f2)f2=dd}return[Math.sqrt(f1),Math.sqrt(f2),id]}}
function rock(g,x,y,r,col,rnd){const n=5+(rnd()*3|0),Q=[];for(let j=0;j<n;j++){const a=j/n*TAU+rnd()*.4;Q.push([Math.cos(a)*r*(.7+rnd()*.5),Math.sin(a)*r*(.7+rnd()*.5)])}
  g.fillStyle='rgba(6,7,9,.42)';g.beginPath();g.ellipse(x+r*.9,y+r*.4,r*1.4,r*.8,.4,0,TAU);g.fill();g.fillStyle=col;g.beginPath();Q.forEach((p,k)=>g[k?'lineTo':'moveTo'](x+p[0],y+p[1]));g.closePath();g.fill();
  g.fillStyle='rgba(205,205,200,.26)';g.beginPath();g.moveTo(x+Q[0][0],y+Q[0][1]);for(const p of Q)if(p[0]<.2)g.lineTo(x+p[0],y+p[1]);g.closePath();g.fill()}
function streak(g,x,y,ang,L,W,col,al){g.save();g.translate(x,y);g.rotate(ang);const q=g.createLinearGradient(0,0,L,0);q.addColorStop(0,rgba(col,al));q.addColorStop(1,rgba(col,0));g.fillStyle=q;g.beginPath();g.moveTo(0,-W/2);g.quadraticCurveTo(L*.5,-W*.4,L,0);g.quadraticCurveTo(L*.5,W*.4,0,W/2);g.closePath();g.fill();g.restore()}
const inDisc=(rnd,rmax)=>{const a=rnd()*TAU,r=Math.sqrt(rnd())*rmax;return[Math.cos(a)*r,Math.sin(a)*r]};
function meander(rnd,x,y,ang,steps,step,wig,pull){const pts=[[x,y]];for(let i=0;i<steps;i++){const toC=Math.atan2(-y,-x);let d=toC-ang;d=Math.atan2(Math.sin(d),Math.cos(d));ang+=(rnd()-.5)*wig+d*pull;x+=Math.cos(ang)*step;y+=Math.sin(ang)*step;pts.push([x,y])}return pts}
function bboxOf(pts,pad){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const p of pts){a=Math.min(a,p[0]);b=Math.min(b,p[1]);c=Math.max(c,p[0]);d=Math.max(d,p[1])}return[a-pad,b-pad,c+pad,d+pad]}
const path=(g,pts)=>{g.beginPath();pts.forEach((p,k)=>g[k?'lineTo':'moveTo'](p[0],p[1]))};
/* snap a polyline to 45° runs: the machine hiding under an organic feature */
function snap45(pts,every){const out=[pts[0].slice()];let [x,y]=pts[0];for(let i=every;i<pts.length;i+=every){const p=pts[i],a=Math.round(Math.atan2(p[1]-y,p[0]-x)/(Math.PI/4))*(Math.PI/4),d=Math.hypot(p[0]-x,p[1]-y);x+=Math.cos(a)*d;y+=Math.sin(a)*d;out.push([x,y])}return out}
function conduitW(m,pts,tint,w){m.lineJoin='miter';path(m,pts);m.strokeStyle='rgba(6,7,9,.7)';m.lineWidth=w+3;m.stroke();path(m,pts);m.strokeStyle=tint;m.lineWidth=w;m.stroke();
  m.fillStyle=rgba(mixHex(tint,'#ffffff',.22),.55);for(let k=1;k<pts.length;k++){const a=pts[k-1],b=pts[k],n=Math.max(1,Math.floor(Math.hypot(b[0]-a[0],b[1]-a[1])/40));for(let q=1;q<=n;q++){const jx=a[0]+(b[0]-a[0])*q/(n+1),jy=a[1]+(b[1]-a[1])*q/(n+1),s=w*.9;m.beginPath();m.moveTo(jx,jy-s);m.lineTo(jx+s,jy);m.lineTo(jx,jy+s);m.lineTo(jx-s,jy);m.closePath();m.fill()}}}
function ringsW(m,x,y,rs,tint,al,ticks,R){m.strokeStyle=rgba(tint,al);m.lineWidth=1.4;for(const r of rs){m.beginPath();m.arc(x,y,r,0,TAU);m.stroke()}
  if(ticks){m.beginPath();for(let i=0;i<ticks;i++){const a=i/ticks*TAU,l=i%6===0?R*.12:R*.05;m.moveTo(x+Math.cos(a)*R,y+Math.sin(a)*R);m.lineTo(x+Math.cos(a)*(R-l),y+Math.sin(a)*(R-l))}m.stroke()}}
function spokes(m,x,y,r0,r1,n,tint,al){m.strokeStyle=rgba(tint,al);m.lineWidth=1.3;m.beginPath();for(let i=0;i<n;i++){const a=i/n*TAU;m.moveTo(x+Math.cos(a)*r0,y+Math.sin(a)*r0);m.lineTo(x+Math.cos(a)*r1,y+Math.sin(a)*r1)}m.stroke()}
function plateW(m,x,y,w,h,rot,tint){const ch=Math.min(w,h)*.22;m.save();m.translate(x,y);m.rotate(rot);const Q=[[-w/2+ch,-h/2],[w/2-ch,-h/2],[w/2,-h/2+ch],[w/2,h/2-ch],[w/2-ch,h/2],[-w/2+ch,h/2],[-w/2,h/2-ch],[-w/2,-h/2+ch]];
  m.fillStyle='rgba(5,6,8,.5)';m.save();m.translate(2,1.5);poly(m,Q);m.fill();m.restore();poly(m,Q);m.fillStyle=tint;m.fill();m.strokeStyle=rgba(mixHex(tint,'#ffffff',.28),.45);m.lineWidth=1;m.beginPath();m.moveTo(Q[6][0],Q[6][1]);m.lineTo(Q[7][0],Q[7][1]);m.lineTo(Q[0][0],Q[0][1]);m.lineTo(Q[1][0],Q[1][1]);m.stroke();
  m.strokeStyle='rgba(8,9,11,.55)';m.beginPath();m.moveTo(-w/2+ch*1.6,-h/2+ch);m.lineTo(w/2-ch*1.6,-h/2+ch);m.moveTo(-w/2+ch*1.6,h/2-ch);m.lineTo(w/2-ch*1.6,h/2-ch);m.stroke();m.restore()}
function craterW(g,cx,cy,r,lip,rnd,big){
  if(big){for(let j=0;j<18;j++){const a=j/18*TAU+rnd()*.3,l=r*(2.2+rnd()*2.6);g.save();g.translate(cx,cy);g.rotate(a);const q=g.createLinearGradient(r,0,l,0);q.addColorStop(0,rgba(lip,.09));q.addColorStop(1,rgba(lip,0));g.fillStyle=q;g.beginPath();g.moveTo(r,-r*.07);g.lineTo(l,0);g.lineTo(r,r*.07);g.closePath();g.fill();g.restore()}}
  const ej=g.createRadialGradient(cx,cy,r*.9,cx,cy,r*1.7);ej.addColorStop(0,rgba(lip,.12));ej.addColorStop(1,rgba(lip,0));g.fillStyle=ej;g.beginPath();g.arc(cx,cy,r*1.7,0,TAU);g.fill();
  const bowl=g.createRadialGradient(cx-r*.35,cy,r*.1,cx,cy,r);bowl.addColorStop(0,'rgba(8,9,11,.6)');bowl.addColorStop(.75,'rgba(18,19,22,.32)');bowl.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=bowl;g.beginPath();g.arc(cx,cy,r,0,TAU);g.fill();
  if(r>110){for(let k=1;k<=2;k++){g.strokeStyle=rgba(lip,.18);g.lineWidth=r*.03;g.beginPath();g.arc(cx,cy,r*(1-k*.16),Math.PI*.6,Math.PI*1.4);g.stroke();g.strokeStyle='rgba(8,9,11,.25)';g.beginPath();g.arc(cx,cy,r*(1-k*.16),-Math.PI*.35,Math.PI*.35);g.stroke()}}
  if(r>80){for(let j=0;j<5;j++){const a=rnd()*TAU,d=rnd()*r*.18;rock(g,cx+Math.cos(a)*d,cy+Math.sin(a)*d,r*.04+rnd()*r*.04,mixHex(lip,'#000000',.45),rnd)}}
  g.strokeStyle=rgba(lip,.45);g.lineWidth=Math.max(1,r*.06);g.beginPath();g.arc(cx,cy,r*.95,Math.PI*.55,Math.PI*1.45);g.stroke();g.strokeStyle='rgba(8,9,11,.48)';g.lineWidth=Math.max(1,r*.055);g.beginPath();g.arc(cx,cy,r,-Math.PI*.4,Math.PI*.4);g.stroke()}

/* ---------- detail tiles: biome micro texture, six variants ---------- */
const DS=344;
const DETAIL={
 lunar(g,p,rnd,v){noiseBase(g,DS,rnd,p.low,p.high,p.variation,p.grit);for(let i=0;i<6;i++){const x=rnd()*DS,y=rnd()*DS;craterW(g,x,y,3+rnd()*11,p.lip,rnd,false)}for(let i=0;i<45;i++)rock(g,rnd()*DS,rnd()*DS,.8+rnd()*2.4,mixHex(p.low,p.high,.5),rnd)},
 volcanic(g,p,rnd,v){const crust=false,V=crust?voronoiPts(rnd,DS,5,.95):null,E=hexRgb(p.ember),S=sampler(DS),em={k:4,a:lattice(rnd,4)};
  noiseBase(g,DS,rnd,p.low,p.high,p.variation,p.grit,crust?(x,y)=>{const[f1,f2]=V(x,y),e=f2-f1,cw=p.crack;if(e>=cw)return null;const k=1-e/cw,mm=S(em,x,y),eg=k>.5&&mm>1-p.emberCover?(k-.5)*2*p.emberGlow:0;return(c,i)=>lerp(c,14,k*.8)+E[i]*eg}:null);
  if(!crust){for(let i=0;i<5;i++)streak(g,rnd()*DS,rnd()*DS,-.4,60+rnd()*80,6+rnd()*6,p.ash,.1)}
  for(let i=0;i<Math.round(p.sulfur/3);i++){const x=rnd()*DS,y=rnd()*DS,r=1+rnd()*3;const q=g.createRadialGradient(x,y,0,x,y,r*2.2);q.addColorStop(0,rgba(p.sulfurCol,.25));q.addColorStop(1,rgba(p.sulfurCol,0));g.fillStyle=q;g.fillRect(x-r*3,y-r*3,r*6,r*6)}
  for(let i=0;i<25;i++)rock(g,rnd()*DS,rnd()*DS,.8+rnd()*2.6,mixHex(p.low,p.high,.35),rnd)},
 earth(g,p,rnd,v){noiseBase(g,DS,rnd,p.low,p.high,p.variation,p.grit);for(let i=0;i<8;i++){const x=rnd()*DS,y=rnd()*DS,r=8+rnd()*26,c=rnd()<.5?p.lichenA:p.lichenB,q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,rgba(c,.26));q.addColorStop(1,rgba(c,0));g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2)}
  const n=Math.round(p.grass*(.5+(v%3)*.35));g.lineWidth=.8;for(let i=0;i<n;i++){const x=rnd()*DS,y=rnd()*DS,k=3+(rnd()*4|0),dark=rnd()<.55;g.strokeStyle=dark?'rgba(10,14,10,.38)':rgba(p.grassLight,.34);g.beginPath();for(let j=0;j<k;j++){const a=-Math.PI/2+(rnd()-.5)*1.1,l=2+rnd()*4;g.moveTo(x+j*.8,y);g.lineTo(x+j*.8+Math.cos(a)*l,y+Math.sin(a)*l)}g.stroke()}
  for(let i=0;i<30;i++)rock(g,rnd()*DS,rnd()*DS,.7+rnd()*2,mixHex(p.low,'#77746a',.5),rnd)},
 venusian(g,p,rnd,v){noiseBase(g,DS,rnd,p.low,p.high,p.variation,p.grit);for(let i=0;i<10;i++)streak(g,rnd()*DS,rnd()*DS,p.wind,50+rnd()*90,3+rnd()*4,rnd()<.6?p.streakCol:'#120d08',.1);
  g.strokeStyle='rgba(14,10,6,.22)';g.lineWidth=1;for(let i=0;i<6;i++){let x=rnd()*DS,y=rnd()*DS,a=rnd()*TAU;g.beginPath();g.moveTo(x,y);for(let k=0;k<6;k++){a+=(rnd()-.5)*.9;x+=Math.cos(a)*9;y+=Math.sin(a)*9;g.lineTo(x,y)}g.stroke()}
  for(let i=0;i<20;i++)rock(g,rnd()*DS,rnd()*DS,.7+rnd()*2,mixHex(p.low,p.high,.4),rnd)}
};
function normalise(g,target){const im=g.getImageData(0,0,DS,DS),d=im.data;let m=[0,0,0],n=0;for(let i=0;i<d.length;i+=4){m[0]+=d[i];m[1]+=d[i+1];m[2]+=d[i+2];n++}m=m.map(v=>v/n);const off=m.map((v,i)=>target[i]-v);for(let i=0;i<d.length;i+=4){d[i]+=off[0];d[i+1]+=off[1];d[i+2]+=off[2]}g.putImageData(im,0,0)}
function hexMask(R){const c=mk(DS,DS),g=c.getContext('2d');const hp=r=>{g.beginPath();for(let i=0;i<6;i++){const a=i/6*TAU;i?g.lineTo(DS/2+Math.cos(a)*r,DS/2+Math.sin(a)*r):g.moveTo(DS/2+Math.cos(a)*r,DS/2+Math.sin(a)*r)}g.closePath()};
  for(let k=0;k<16;k++){g.fillStyle='rgba(255,255,255,.17)';hp(R*(1.14-k*.016));g.fill()}g.fillStyle='#fff';hp(R*.88);g.fill();return c}
/* ---------- world landmarks per biome. Each: {b:[x0,y0,x1,y1], base(g), mach(g)} in world units ---------- */
const LANDMARKS={
 volcanic(p,rnd){const L=[],t=p.mach,E=p.ember;
  for(let i=0;i<Math.round(p.flows);i++){const a=rnd()*TAU,st=[Math.cos(a)*(RA+60),Math.sin(a)*(RA+60)],pts=meander(rnd,st[0],st[1],a+Math.PI+(rnd()-.5)*.8,26+(rnd()*14|0),32,.55,.05),w0=34+rnd()*40,sn=snap45(pts,4);
   L.push({b:bboxOf(pts,w0+20),base(g){g.lineCap='round';g.lineJoin='round';for(let k=1;k<pts.length;k++){const s=(1-k/pts.length*.55)*(.75+.5*hash(k*.37+i)),w=w0*s;g.strokeStyle=rgba(p.high,.22);g.lineWidth=w+12;path(g,[pts[k-1],pts[k]]);g.stroke()}
     for(let k=1;k<pts.length;k++){const s=(1-k/pts.length*.55)*(.75+.5*hash(k*.37+i)),w=w0*s;g.strokeStyle='rgba(30,27,25,.82)';g.lineWidth=w;path(g,[pts[k-1],pts[k]]);g.stroke()}
     g.lineWidth=1.6;for(let k=2;k<pts.length-1;k+=1){const a0=pts[k-1],a1=pts[k],ang=Math.atan2(a1[1]-a0[1],a1[0]-a0[0]),w=w0*(1-k/pts.length*.55)*.42;g.strokeStyle=rgba(p.high,.2);g.beginPath();g.arc(a1[0]-Math.cos(ang)*w*.6,a1[1]-Math.sin(ang)*w*.6,w,ang-1,ang+1);g.stroke()}
     g.lineCap='round';for(let k=1;k<pts.length;k++){if(hash(k+i*37)>p.emberCover)continue;for(const[lw,al]of[[7,.18],[3.5,.3]]){g.strokeStyle=rgba(E,p.emberGlow*al);g.lineWidth=lw;path(g,[pts[k-1],pts[k]]);g.stroke()}}},
    mach(m){conduitW(m,sn,t,5)}})}
  for(let i=0;i<Math.round(p.cones);i++){const[x,y]=inDisc(rnd,RA-120),r=35+rnd()*60*p.coneSize;
   L.push({b:[x-r*2,y-r*2,x+r*2,y+r*2],base(g){const ap=g.createRadialGradient(x,y,r*.8,x,y,r*1.9);ap.addColorStop(0,rgba(p.ash,.22));ap.addColorStop(1,rgba(p.ash,0));g.fillStyle=ap;g.beginPath();g.arc(x,y,r*1.9,0,TAU);g.fill();
     const fl=g.createRadialGradient(x-r*.3,y-r*.3,r*.3,x,y,r);fl.addColorStop(0,rgba(p.high,.75));fl.addColorStop(1,rgba(p.low,.0));g.fillStyle=fl;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
     g.strokeStyle='rgba(12,11,10,.25)';g.lineWidth=2;g.beginPath();for(let k=0;k<14;k++){const a=k/14*TAU+hash(k+i)*.3;g.moveTo(x+Math.cos(a)*r*.5,y+Math.sin(a)*r*.5);g.lineTo(x+Math.cos(a)*r*1.05,y+Math.sin(a)*r*1.05)}g.stroke();
     g.fillStyle='rgba(14,12,11,.85)';g.beginPath();g.arc(x,y,r*.42,0,TAU);g.fill();const eg=g.createRadialGradient(x,y,0,x,y,r*.38);eg.addColorStop(0,rgba(E,p.emberGlow*1.4));eg.addColorStop(1,rgba(E,0));g.fillStyle=eg;g.beginPath();g.arc(x,y,r*.38,0,TAU);g.fill();
     g.strokeStyle=rgba(p.high,.5);g.lineWidth=2;g.beginPath();g.arc(x,y,r*.44,Math.PI*.6,Math.PI*1.5);g.stroke()},
    mach(m){ringsW(m,x,y,[r*.44,r*.62],t,.9,24,r*.44);spokes(m,x,y,r*.1,r*.36,8,t,.8)}})}
  for(let i=0;i<Math.round(p.pits);i++){const[x,y]=inDisc(rnd,RA-150),a=rnd()*TAU,n=4+(rnd()*5|0),pts=[];for(let k=0;k<n;k++){const d=k*26;pts.push([x+Math.cos(a)*d,y+Math.sin(a)*d,16-k*1.4])}
   L.push({b:bboxOf(pts,30),base(g){for(const[px,py,r]of pts){g.fillStyle='rgba(10,9,8,.8)';g.beginPath();g.arc(px,py,r,0,TAU);g.fill();g.strokeStyle=rgba(p.high,.45);g.lineWidth=1.6;g.beginPath();g.arc(px,py,r,Math.PI*.7,Math.PI*1.5);g.stroke()}},
    mach(m){for(const[px,py,r]of pts){m.save();m.translate(px,py);m.rotate(a);m.strokeStyle=rgba(t,.9);m.lineWidth=1.4;m.strokeRect(-r*.6,-r*.6,r*1.2,r*1.2);m.restore()}}})}
  for(let i=0;i<Math.round(p.fissures);i++){const[x,y]=inDisc(rnd,RA-100),a=rnd()*TAU,n=5+(rnd()*4|0);L.push({b:[x-160,y-160,x+160,y+160],base(g){for(let k=0;k<n;k++){const ox=x+Math.cos(a+1.2)*k*12+Math.cos(a)*k*8,oy=y+Math.sin(a+1.2)*k*12+Math.sin(a)*k*8,l=40+hash(k+i)*40;
     g.strokeStyle='rgba(12,11,10,.6)';g.lineWidth=3;g.lineCap='round';g.beginPath();g.moveTo(ox,oy);g.lineTo(ox+Math.cos(a)*l,oy+Math.sin(a)*l);g.stroke();if(hash(k*3+i)<p.emberCover){g.strokeStyle=rgba(E,p.emberGlow*.25);g.lineWidth=5;g.stroke()}}},mach(){}})}
  return L},
 lunar(p,rnd){const L=[],t=p.mach,cr=[];
  for(let i=0;i<Math.round(p.craters);i++){const[x,y]=inDisc(rnd,RA-40),r=(14+Math.pow(rnd(),3.2)*230)*p.craterSize;cr.push([x,y,r])}cr.sort((a,b)=>b[2]-a[2]);
  cr.forEach(([x,y,r],i)=>L.push({b:[x-r*(i<3?5:1.8),y-r*(i<3?5:1.8),x+r*(i<3?5:1.8),y+r*(i<3?5:1.8)],base(g){craterW(g,x,y,r,p.lip,rng(i*31+7),i<3)},
   mach(m){if(r>90){ringsW(m,x,y,[r*.3,r*.55,r*.8],t,.75,r>150?60:0,r*.8);spokes(m,x,y,r*.3,r*.8,8,t,.55)}}}));
  for(let i=0;i<Math.round(p.rilles);i++){const a=rnd()*TAU,st=[Math.cos(a)*RA*.95,Math.sin(a)*RA*.95],pts=meander(rnd,st[0],st[1],a+Math.PI+(rnd()-.5)*1.2,40,26,.7,.03),sn=snap45(pts,5);
   L.push({b:bboxOf(pts,20),base(g){g.lineCap='round';g.lineJoin='round';path(g,pts);g.strokeStyle='rgba(10,11,13,.5)';g.lineWidth=9;g.stroke();g.save();g.translate(-2,-2);path(g,pts);g.strokeStyle=rgba(p.lip,.22);g.lineWidth=1.6;g.stroke();g.restore()},mach(m){conduitW(m,sn,t,4)}})}
  for(let i=0;i<Math.round(p.plates);i++){const[x,y]=inDisc(rnd,RA-60),w=30+rnd()*70,h=16+rnd()*30,rot=(rnd()*4|0)*Math.PI/2;L.push({b:[x-80,y-80,x+80,y+80],base(){},mach(m){plateW(m,x,y,w,h,rot,t)}})}
  return L},
 earth(p,rnd){const L=[],t=p.mach;
  for(let i=0;i<Math.round(p.rivers);i++){const a=rnd()*TAU,segs=[];const grow=(x,y,ang,depth,len,w)=>{const pts=meander(rnd,x,y,ang,len,22,.5,depth?0:.04);segs.push([pts,w,depth]);if(depth<2)for(let k=4;k<pts.length-2;k+=5+(rnd()*5|0))grow(pts[k][0],pts[k][1],ang+(rnd()<.5?1:-1)*(.6+rnd()*.6),depth+1,len*.5|0,w*.55)};
   grow(Math.cos(a)*(RA+40),Math.sin(a)*(RA+40),a+Math.PI+(rnd()-.5)*.6,0,34,18+rnd()*10);
   const all=segs.flatMap(s=>s[0]),trunk=snap45(segs[0][0],4);
   L.push({b:bboxOf(all,30),base(g){g.lineCap='round';g.lineJoin='round';for(const[pts,w]of segs){path(g,pts);g.strokeStyle=rgba(p.bed,.3);g.lineWidth=w;g.stroke();path(g,pts);g.strokeStyle=rgba(p.bed,.35);g.lineWidth=w*.35;g.stroke();path(g,pts);g.strokeStyle='rgba(12,14,10,.18)';g.lineWidth=w*.12;g.stroke()}},
    mach(m){conduitW(m,trunk,t,4);for(const[pts,,d]of segs)if(d===1)conduitW(m,snap45(pts,4),t,2.5)}})}
  for(let i=0;i<Math.round(p.hills);i++){const[x,y]=inDisc(rnd,RA-220),R=90+rnd()*130,k=4+(rnd()*3|0),ph=[rnd()*TAU,rnd()*TAU,rnd()*TAU];const rad=(a,s)=>R*s*(1+.16*Math.sin(a*2+ph[0])+.09*Math.sin(a*3+ph[1])+.05*Math.sin(a*5+ph[2]));
   L.push({b:[x-R*1.5,y-R*1.5,x+R*1.5,y+R*1.5],base(g){for(let j=0;j<k;j++){const s=1-j/k*.85;g.beginPath();for(let q=0;q<=72;q++){const a=q/72*TAU,r=rad(a,s);q?g.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r):g.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r)}g.closePath();g.fillStyle=rgba(p.high,.1);g.fill();g.strokeStyle='rgba(10,12,9,.42)';g.lineWidth=3.2;g.stroke();
     g.save();g.translate(-2,-2);g.strokeStyle=rgba(p.grassLight,.32);g.lineWidth=1.6;g.stroke();g.restore()}},
    mach(m){m.setLineDash([10,7]);for(let j=0;j<k;j++){const s=1-j/k*.85;m.strokeStyle=rgba(t,.85);m.lineWidth=1.4;m.beginPath();m.arc(x,y,R*s,0,TAU);m.stroke()}m.setLineDash([])}})}
  for(let i=0;i<Math.round(p.outcrops);i++){const[x,y]=inDisc(rnd,RA-80),n=6+(rnd()*9|0),rs=[];for(let j=0;j<n;j++){const a=rnd()*TAU,d=rnd()*40;rs.push([x+Math.cos(a)*d,y+Math.sin(a)*d,5+rnd()*13])}const s=rnd()*TAU;
   L.push({b:[x-70,y-70,x+70,y+70],base(g){const rr=rng(i*13+5);for(const[a,b,r]of rs)rock(g,a,b,r,mixHex(p.low,'#7a776c',.55),rr)},mach(m){for(let j=0;j<3;j++)plateW(m,x+Math.cos(s+j*2.1)*30,y+Math.sin(s+j*2.1)*30,10,26,s,t)}})}
  return L},
 venusian(p,rnd){const L=[],t=p.mach,wd=p.wind;
  for(let i=0;i<Math.round(p.coronae);i++){const[x,y]=inDisc(rnd,RA-300),R=150+rnd()*150;L.push({b:[x-R*1.5,y-R*1.5,x+R*1.5,y+R*1.5],base(g){const rr=rng(i*17+3);const q=g.createRadialGradient(x,y,R*.5,x,y,R*1.1);q.addColorStop(0,'rgba(20,15,10,.3)');q.addColorStop(.85,rgba(p.high,.38));q.addColorStop(1,'rgba(20,15,10,0)');g.fillStyle=q;g.beginPath();g.arc(x,y,R*1.1,0,TAU);g.fill();
     for(let k=0;k<26;k++){const r=R*(.8+rr()*.25),a0=rr()*TAU,sp=.3+rr()*.9;g.strokeStyle=rr()<.5?'rgba(16,12,8,.45)':rgba(p.streakCol,.35);g.lineWidth=1.4+rr()*2;g.beginPath();g.arc(x,y,r,a0,a0+sp);g.stroke()}
     g.strokeStyle='rgba(16,12,8,.22)';g.lineWidth=1.2;g.beginPath();for(let k=0;k<20;k++){const a=rr()*TAU;g.moveTo(x+Math.cos(a)*R*1.05,y+Math.sin(a)*R*1.05);g.lineTo(x+Math.cos(a)*R*(1.2+rr()*.25),y+Math.sin(a)*R*(1.2+rr()*.25))}g.stroke()},
    mach(m){ringsW(m,x,y,[R*.92],t,.85,120,R*.92);spokes(m,x,y,R*.2,R*.75,12,t,.6);ringsW(m,x,y,[R*.2],t,.8,0,0)}})}
  for(let i=0;i<Math.round(p.canali);i++){const a=rnd()*TAU,st=[Math.cos(a)*(RA+40),Math.sin(a)*(RA+40)],pts=meander(rnd,st[0],st[1],a+Math.PI+(rnd()-.5)*.5,90,30,.35,.004),sn=snap45(pts,6);
   L.push({b:bboxOf(pts,20),base(g){g.lineCap='round';g.lineJoin='round';path(g,pts);g.strokeStyle=rgba(p.high,.18);g.lineWidth=14;g.stroke();path(g,pts);g.strokeStyle='rgba(18,13,9,.62)';g.lineWidth=7;g.stroke()},mach(m){conduitW(m,sn,t,3.5)}})}
  for(let i=0;i<Math.round(p.ridges);i++){const[x,y]=inDisc(rnd,RA-200),a=rnd()*TAU,n=6+(rnd()*5|0),len=260+rnd()*260,bend=(rnd()-.5)*.6;
   L.push({b:[x-len,y-len,x+len,y+len],base(g){for(let k=0;k<n;k++){const off=(k-n/2)*26,cx0=x+Math.cos(a+Math.PI/2)*off,cy0=y+Math.sin(a+Math.PI/2)*off,ex=Math.cos(a)*len/2,ey=Math.sin(a)*len/2,mx=Math.cos(a+Math.PI/2)*len*bend*.3,my=Math.sin(a+Math.PI/2)*len*bend*.3;
     g.strokeStyle=rgba(p.streakCol,.32);g.lineWidth=3;g.beginPath();g.moveTo(cx0-ex,cy0-ey);g.quadraticCurveTo(cx0+mx,cy0+my,cx0+ex,cy0+ey);g.stroke();g.strokeStyle='rgba(16,12,8,.32)';g.lineWidth=2;g.beginPath();g.moveTo(cx0-ex+2,cy0-ey+2);g.quadraticCurveTo(cx0+mx+2,cy0+my+2,cx0+ex+2,cy0+ey+2);g.stroke()}},mach(){}})}
  for(let i=0;i<Math.round(p.domes);i++){const[cx,cy]=inDisc(rnd,RA-160),n=2+(rnd()*5|0),ds=[];for(let j=0;j<n;j++){const a=rnd()*TAU,d=j?40+rnd()*70:0;ds.push([cx+Math.cos(a)*d,cy+Math.sin(a)*d,(14+rnd()*28)*p.domeSize])}
   L.push({b:[cx-260,cy-260,cx+260,cy+260],base(g){const rr=rng(i*5+1);for(const[x,y,r]of ds)streak(g,x,y,wd,r*5,r*1.4,p.streakCol,.16);for(const[x,y,r]of ds){g.fillStyle='rgba(10,8,5,.35)';g.beginPath();g.ellipse(x+2,y+2,r,r*.92,0,0,TAU);g.fill();g.fillStyle=rgba(mixHex(p.high,p.low,.25),.95);g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
     g.strokeStyle=rgba(p.streakCol,.45);g.lineWidth=1.6;g.beginPath();g.arc(x,y,r*.96,Math.PI*.6,Math.PI*1.5);g.stroke();g.strokeStyle='rgba(10,8,5,.4)';g.beginPath();g.arc(x,y,r*.96,-Math.PI*.4,Math.PI*.5);g.stroke();
     g.strokeStyle='rgba(10,8,5,.28)';g.lineWidth=1;g.beginPath();for(let k=0;k<8;k++){const a=k/8*TAU+rr()*.3;g.moveTo(x+Math.cos(a)*r*.2,y+Math.sin(a)*r*.2);g.lineTo(x+Math.cos(a)*r*.85,y+Math.sin(a)*r*.85)}g.stroke()}},
    mach(m){for(const[x,y,r]of ds){ringsW(m,x,y,[r*.28,r*.55,r*.8],t,.85,0,0);spokes(m,x,y,r*.28,r*.8,8,t,.7)}}})}
  return L}
};
/* ---------- the world object per biome ---------- */
const worldCache=new Map();
function getWorld(key,p){const sig=key+JSON.stringify(p);let w=worldCache.get(sig);if(w)return w;const t0=performance.now();const rnd=rng(p.seed*977+13);
  const mask=hexMask(HEX),tiles=[];for(let v=0;v<6;v++){const c=mk(DS,DS),g=c.getContext('2d',{willReadFrequently:true});DETAIL[key](g,p,rng(p.seed*31+v*101),v);normalise(g,hexRgb(mixHex(p.low,p.high,.5)));g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0);tiles.push(c)}
  // stats from the unmasked middle of each variant
  let sum=[0,0,0],n=0;const Ls=[];for(const c of tiles){const d=c.getContext('2d').getImageData(DS/2-60,DS/2-60,120,120).data;for(let i=0;i<d.length;i+=4*23){const px=[d[i],d[i+1],d[i+2]];sum[0]+=px[0];sum[1]+=px[1];sum[2]+=px[2];n++;Ls.push(px)}}
  Ls.sort((a,b)=>lum(a)-lum(b));const mean=sum.map(v=>v/n);
  // macro field: 1 px = 8 world units
  const MS=Math.ceil((RA+320)*2/8),macro=mk(MS,MS),mg=macro.getContext('2d'),S=sampler(MS),oc=[[2,.55],[4,.3],[8,.15]].map(([k,w2])=>({k,w:w2,a:lattice(rnd,k)})),A=hexRgb(p.macroA),B=hexRgb(p.macroB),img=mg.createImageData(MS,MS),d=img.data;
  for(let y=0;y<MS;y++)for(let x=0;x<MS;x++){let v=0;for(const o of oc)v+=o.w*S(o,x,y);const s=(v-.5)*2.4,col=s<0?A:B,a=clamp(Math.abs(s),0,1)*p.macro,i=(y*MS+x)*4;d[i]=col[0];d[i+1]=col[1];d[i+2]=col[2];d[i+3]=a*255}mg.putImageData(img,0,0);
  const lm=LANDMARKS[key](p,rnd);
  w={key,p,tiles,mean,lo:Ls[Math.floor(Ls.length*.1)],hi:Ls[Math.floor(Ls.length*.9)],macro,MS,lm,chunks:new Map(),lod1:null,ms:0,bakes:0,machHi:hexRgb(mixHex(p.mach,'#ffffff',.22))};
  // LOD1: whole arena at 0.25 px/unit, baked up front
  w.lod1=[];const span=1024;for(let cy=-2;cy<2;cy++)for(let cx=-2;cx<2;cx++){w.lod1.push(bakeChunk(w,cx*span,cy*span,span))}
  w.ms=performance.now()-t0;if(worldCache.size>3)worldCache.delete(worldCache.keys().next().value);worldCache.set(sig,w);return w}
function vnoise(x,y,sc,seed){const fx=x/sc,fy=y/sc,x0=Math.floor(fx),y0=Math.floor(fy),tx=sm(fx-x0),ty=sm(fy-y0),h=(a,b)=>hash(a*12.9898+b*78.233+seed*3.7);return lerp(lerp(h(x0,y0),h(x0+1,y0),tx),lerp(h(x0,y0+1),h(x0+1,y0+1),tx),ty)}
function crustField(w,g,x0,y0,span){const p=w.p,N=CH,s=span/N,img=g.createImageData(N,N),d=img.data,cs=58,E=hexRgb(p.ember),seed=p.seed;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=x0+(i+.5)*s,y=y0+(j+.5)*s;if(x*x+y*y>(RA+200)**2)continue;const cover=vnoise(x,y,420,seed)*.65+vnoise(x,y,150,seed+1)*.35;if(cover<1-p.crustCover)continue;
    const ci=Math.floor(x/cs),cj=Math.floor(y/cs);let f1=1e9,f2=1e9;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const px=(ci+a+.5+(hash((ci+a)*7.1+(cj+b)*13.3+seed)-.5)*.95)*cs,py=(cj+b+.5+(hash((ci+a)*5.3+(cj+b)*9.7+seed*2)-.5)*.95)*cs,dd=(px-x)**2+(py-y)**2;if(dd<f1){f2=f1;f1=dd}else if(dd<f2)f2=dd}
    const e=Math.sqrt(f2)-Math.sqrt(f1),fade=clamp((cover-(1-p.crustCover))*6,0,1),cw=p.crack*Math.max(s,1)*(.6+vnoise(x,y,90,seed+2)*.8);if(e>cw)continue;const k=(1-e/cw)*fade,em=k>.55&&vnoise(x,y,160,seed+3)>1-p.emberCover?(k-.55)/.45*p.emberGlow:0,o=(j*N+i)*4;
    d[o]=14+E[0]*em*1.6;d[o+1]=13+E[1]*em*1.6;d[o+2]=12+E[2]*em*1.6;d[o+3]=Math.min(255,k*215+em*120)}
  const c=mk(N,N);c.getContext('2d').putImageData(img,0,0);g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(c,0,0);g.restore()}
function bakeChunk(w,x0,y0,span){const s=CH/span,b=mk(CH,CH),m=mk(CH,CH),g=b.getContext('2d'),mm=m.getContext('2d');if(w.key==='volcanic')crustField(w,g,x0,y0,span);g.setTransform(s,0,0,s,-x0*s,-y0*s);mm.setTransform(s,0,0,s,-x0*s,-y0*s);
  for(const L of w.lm){if(L.b[2]<x0||L.b[0]>x0+span||L.b[3]<y0||L.b[1]>y0+span)continue;L.base(g);L.mach(mm)}w.bakes++;return{x0,y0,span,b,m}}
function chunk0(w,cx,cy,budget){const k=cx+','+cy;let c=w.chunks.get(k);if(c){w.chunks.delete(k);w.chunks.set(k,c);return c}if(budget.n<=0)return null;budget.n--;c=bakeChunk(w,cx*CH,cy*CH,CH);w.chunks.set(k,c);if(w.chunks.size>40)w.chunks.delete(w.chunks.keys().next().value);return c}
function machAlpha(p,zoom,time){const zn=clamp((2.6-zoom)/(2.6-.3),0,1),tn=clamp(time/900,0,1);return clamp(p.machBase+p.machZoom*Math.pow(zn,1.5)+p.machRun*tn,0,p.machMax)}
const hexHash=(q,r,s)=>hash(q*73.13+r*19.7+s*3.1);
/* draw the ground; camera (cx,cy) in world units, origin = arena centre */
function drawGround(g,W,H,key,p,zoom,time,cx,cy,opts){const w=getWorld(key,p),a=machAlpha(p,zoom,time);
  g.save();g.fillStyle=rgbHex(...w.mean);g.fillRect(0,0,W,H);g.translate(W/2,H/2);g.scale(zoom,zoom);g.translate(-cx,-cy);
  const vx0=cx-W/2/zoom,vy0=cy-H/2/zoom,vx1=cx+W/2/zoom,vy1=cy+H/2/zoom;
  // 1. detail hexes
  const q0=Math.floor(vx0/(HEX*1.5))-1,q1=Math.ceil(vx1/(HEX*1.5))+1,hs=DS/2;
  for(let q=q0;q<=q1;q++){const r0=Math.floor(vy0/(HEX*SQ3)-q/2)-1,r1=Math.ceil(vy1/(HEX*SQ3)-q/2)+1;for(let r=r0;r<=r1;r++){const x=HEX*1.5*q,y=HEX*SQ3*(r+q/2);if(x*x+y*y>(RA+HEX*2)**2)continue;
    const c=(((q-r)%3)+3)%3,v=c+3*(hexHash(q,r,p.seed)<.5?0:1),o=Math.floor(hexHash(q,r,p.seed+7)*12);g.save();g.translate(x,y);g.rotate((o%6)*Math.PI/3);if(o>=6)g.scale(-1,1);g.drawImage(w.tiles[v],-hs,-hs);g.restore()}}
  // 2. macro regions
  const mo=RA+320;g.drawImage(w.macro,-mo,-mo,mo*2,mo*2);
  // 3+4. landmarks and machinery, LOD by zoom
  const budget={n:opts&&opts.bakeBudget!=null?opts.bakeBudget:6};let list=[];
  let miss=false;if(zoom>=.55){for(let y=Math.floor(vy0/CH);y<=Math.floor(vy1/CH);y++)for(let x=Math.floor(vx0/CH);x<=Math.floor(vx1/CH);x++){if(Math.hypot(Math.max(Math.abs(x*CH+CH/2)-CH/2,0),Math.max(Math.abs(y*CH+CH/2)-CH/2,0))>RA+300)continue;const c=chunk0(w,x,y,budget);if(c)list.push(c);else miss=true}}if(zoom<.55||miss)list=w.lod1;
  for(const c of list)g.drawImage(c.b,c.x0,c.y0,c.span,c.span);
  if(a>0){g.globalAlpha=a;for(const c of list)g.drawImage(c.m,c.x0,c.y0,c.span,c.span);
    // faint hex plate seams: the detail grid is the machine's plating
    if(p.hexSeam>0){g.globalAlpha=a*p.hexSeam;g.strokeStyle=p.mach;g.lineWidth=1.6;g.beginPath();for(let q=q0;q<=q1;q++){const r0=Math.floor(vy0/(HEX*SQ3)-q/2)-1,r1=Math.ceil(vy1/(HEX*SQ3)-q/2)+1;for(let r=r0;r<=r1;r++){const x=HEX*1.5*q,y=HEX*SQ3*(r+q/2);if(x*x+y*y>RA*RA)continue;
      for(let i=0;i<3;i++){const a0=i/6*TAU,a1=(i+1)/6*TAU;g.moveTo(x+Math.cos(a0)*HEX,y+Math.sin(a0)*HEX);g.lineTo(x+Math.cos(a1)*HEX,y+Math.sin(a1)*HEX)}}}g.stroke()}g.globalAlpha=1}
  g.restore();
  if(!opts||opts.edge!==false)drawArenaEdge(g,W,H,key,p,zoom,cx,cy,a);
  if(p.haze>0){const q=g.createLinearGradient(0,0,0,H);q.addColorStop(0,rgba(p.hazeCol,p.haze));q.addColorStop(1,rgba(p.hazeCol,p.haze*.45));g.fillStyle=q;g.fillRect(0,0,W,H)}
  if(opts&&opts.dim){g.fillStyle=`rgba(0,0,0,${opts.dim})`;g.fillRect(0,0,W,H)}return{bake:w,mach:a}}
/* arena boundary, realised organically per biome (centre = world origin) */
function drawArenaEdge(g,W,H,key,p,zoom,cx,cy,machA){const X=W/2-cx*zoom,Y=H/2-cy*zoom,R=RA*zoom;
  const far=Math.max(Math.hypot(X,Y),Math.hypot(W-X,Y),Math.hypot(X,H-Y),Math.hypot(W-X,H-Y));if(far<R-30)return;
  const E=p.edge,o=p.edgeOrganic,wob=a=>1+o*(.0065*Math.sin(a*5+1.1)+.0032*Math.sin(a*11+2.3)+.0016*Math.sin(a*23+.7)+.0007*Math.sin(a*53+4.1));
  const ring=dr=>{g.beginPath();for(let i=0;i<=900;i++){const a=i/900*TAU,rr=R*wob(a)+dr;i?g.lineTo(X+Math.cos(a)*rr,Y+Math.sin(a)*rr):g.moveTo(X+Math.cos(a)*rr,Y+Math.sin(a)*rr)}};
  g.save();const band=Math.max(3,22*zoom);
  g.beginPath();g.rect(0,0,W,H);g.moveTo(X+R*wob(0)+band*.6,Y);for(let i=1;i<=900;i++){const a=i/900*TAU,rr=R*wob(a)+band*.6;g.lineTo(X+Math.cos(a)*rr,Y+Math.sin(a)*rr)}g.closePath();g.fillStyle='rgba(2,3,4,.66)';g.fill('evenodd');
  ring(band*.25);g.strokeStyle=rgba(E,.55);g.lineWidth=band*.75;g.stroke();ring(-band*.2);g.strokeStyle='rgba(0,0,0,.22)';g.lineWidth=band*.35;g.stroke();ring(-band*.08);g.strokeStyle=rgba(mixHex(E,'#ffffff',.35),.45);g.lineWidth=Math.max(.8,band*.06);g.stroke();
  if(p.edgeGlow>0){g.globalCompositeOperation='lighter';ring(band*.05);g.strokeStyle=rgba(p.ember||E,p.edgeGlow);g.lineWidth=Math.max(1,band*.07);g.setLineDash([band*2.2,band*1.4,band*.6,band*1.8]);g.stroke();g.setLineDash([]);g.globalCompositeOperation='source-over'}
  if(machA>.02){g.strokeStyle=rgba(p.mach,clamp(machA*1.3,0,1));g.lineWidth=Math.max(.6,zoom*.9);g.beginPath();for(let i=0;i<360;i++){const a=i/360*TAU,rr=R*wob(a)-band*.45,l=(i%6===0?12:4)*zoom;g.moveTo(X+Math.cos(a)*rr,Y+Math.sin(a)*rr);g.lineTo(X+Math.cos(a)*(rr-l),Y+Math.sin(a)*(rr-l))}g.stroke()}
  g.restore()}
function bakeTerrain(key,p){return getWorld(key,p)}
