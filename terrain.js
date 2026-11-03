/* Level terrain (design §10, O-51; GAME.terrain). Ported from the Visual Tuner (previews/tuner/c-terrain.js).
   Hybrid, no visible repetition: hex-stitched detail variants (never next to a twin) + one low-res region layer + per-run landmarks baked lazily
   into 256-px chunks (LOD0 1 px/unit near the camera, LOD1 0.25 px/unit for the whole arena) + machinery chunks whose alpha follows zoom and run time.
   Drawn in world units inside the floor's iso transform. Owner: this file; system-world drawNeonGround calls TERRAIN.draw. */
const TERRAIN=(()=>{'use strict';
const TAU=Math.PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
function hexRgb(h){h=h.replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h,16);return[n>>16&255,n>>8&255,n&255]}
function rgbHex(r,g,b){return'#'+[r,g,b].map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,'0')).join('')}
function mixHex(a,b,t){const A=hexRgb(a),B=hexRgb(b);return rgbHex(lerp(A[0],B[0],t),lerp(A[1],B[1],t),lerp(A[2],B[2],t))}
function rgba(h,a){const c=hexRgb(h);return`rgba(${c[0]},${c[1]},${c[2]},${a})`}
const toLin=v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)};const lum=rgb=>{const[r,g,b]=rgb.map(toLin);return .2126*r+.7152*g+.0722*b};
function rng(seed){let s=(Math.floor(seed)%2147483646)+1;return()=>(s=(s*16807)%2147483647)/2147483647}
const hash=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return c};
function poly(g,pts){g.beginPath();g.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1]);g.closePath()}
let RA=1280;const HEX=150,CH=256,SQ3=Math.sqrt(3);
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
function hexMask(R){const c=mk(DS,DS),g=c.getContext('2d',{willReadFrequently:true});const hp=r=>{g.beginPath();for(let i=0;i<6;i++){const a=i/6*TAU;i?g.lineTo(DS/2+Math.cos(a)*r,DS/2+Math.sin(a)*r):g.moveTo(DS/2+Math.cos(a)*r,DS/2+Math.sin(a)*r)}g.closePath()};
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
  let sum=[0,0,0],n=0;const Ls=[];for(const c of tiles){const d=c.getContext('2d',{willReadFrequently:true}).getImageData(DS/2-60,DS/2-60,120,120).data;for(let i=0;i<d.length;i+=4*23){const px=[d[i],d[i+1],d[i+2]];sum[0]+=px[0];sum[1]+=px[1];sum[2]+=px[2];n++;Ls.push(px)}}
  Ls.sort((a,b)=>lum(a)-lum(b));const mean=sum.map(v=>v/n);
  // macro field: 1 px = 8 world units
  const MS=Math.ceil((RA+320)*2/8),macro=mk(MS,MS),mg=macro.getContext('2d',{willReadFrequently:true}),S=sampler(MS),oc=[[2,.55],[4,.3],[8,.15]].map(([k,w2])=>({k,w:w2,a:lattice(rnd,k)})),A=hexRgb(p.macroA),B=hexRgb(p.macroB),img=mg.createImageData(MS,MS),d=img.data;
  for(let y=0;y<MS;y++)for(let x=0;x<MS;x++){let v=0;for(const o of oc)v+=o.w*S(o,x,y);const s=(v-.5)*2.4,col=s<0?A:B,a=clamp(Math.abs(s),0,1)*p.macro,i=(y*MS+x)*4;d[i]=col[0];d[i+1]=col[1];d[i+2]=col[2];d[i+3]=a*255}mg.putImageData(img,0,0);
  const lm=LANDMARKS[key](p,rnd);
  w={key,p,tiles,mean,lo:Ls[Math.floor(Ls.length*.1)],hi:Ls[Math.floor(Ls.length*.9)],macro,MS,lm,chunks:new Map(),lod1:null,ms:0,bakes:0,machHi:hexRgb(mixHex(p.mach,'#ffffff',.22))};
  // LOD1: whole arena at 0.25 px/unit, baked up front
  w.lod1=[];const span=1024;for(let cy=-2;cy<2;cy++)for(let cx=-2;cx<2;cx++){w.lod1.push(bakeChunk(w,cx*span,cy*span,span))}
  w.ms=performance.now()-t0;if(worldCache.size>3)worldCache.delete(worldCache.keys().next().value);worldCache.set(sig,w);return w}
function vnoise(x,y,sc,seed){const fx=x/sc,fy=y/sc,x0=Math.floor(fx),y0=Math.floor(fy),tx=sm(fx-x0),ty=sm(fy-y0),h=(a,b)=>hash(a*12.9898+b*78.233+seed*3.7);return lerp(lerp(h(x0,y0),h(x0+1,y0),tx),lerp(h(x0,y0+1),h(x0+1,y0+1),tx),ty)}
// Evaluated at half the chunk resolution (cracks are soft at this scale) and scaled up: about 4x cheaper per chunk.
function crustField(w,g,x0,y0,span){const p=w.p,N=CH>>1,s=span/N,img=g.createImageData(N,N),d=img.data,cs=58,E=hexRgb(p.ember),seed=p.seed;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=x0+(i+.5)*s,y=y0+(j+.5)*s;if(x*x+y*y>(RA+200)**2)continue;const cover=vnoise(x,y,420,seed)*.65+vnoise(x,y,150,seed+1)*.35;if(cover<1-p.crustCover)continue;
    const ci=Math.floor(x/cs),cj=Math.floor(y/cs);let f1=1e9,f2=1e9;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const px=(ci+a+.5+(hash((ci+a)*7.1+(cj+b)*13.3+seed)-.5)*.95)*cs,py=(cj+b+.5+(hash((ci+a)*5.3+(cj+b)*9.7+seed*2)-.5)*.95)*cs,dd=(px-x)**2+(py-y)**2;if(dd<f1){f2=f1;f1=dd}else if(dd<f2)f2=dd}
    const e=Math.sqrt(f2)-Math.sqrt(f1),fade=clamp((cover-(1-p.crustCover))*6,0,1),cw=p.crack*Math.max(s,1)*(.6+vnoise(x,y,90,seed+2)*.8);if(e>cw)continue;const k=(1-e/cw)*fade,em=k>.55&&vnoise(x,y,160,seed+3)>1-p.emberCover?(k-.55)/.45*p.emberGlow:0,o=(j*N+i)*4;
    d[o]=14+E[0]*em*1.6;d[o+1]=13+E[1]*em*1.6;d[o+2]=12+E[2]*em*1.6;d[o+3]=Math.min(255,k*215+em*120)}
  const c=mk(N,N);c.getContext('2d',{willReadFrequently:true}).putImageData(img,0,0);g.save();g.setTransform(1,0,0,1,0,0);g.imageSmoothingEnabled=true;g.drawImage(c,0,0,CH,CH);g.restore()}
// A chunk holds the finished ground for its square: mean fill, hex detail variants, regions, crust field and landmarks (base),
// plus the machinery layer with hex plate seams (mach). Per frame the floor only copies chunks.
function bakeChunk(w,x0,y0,span){const s=CH/span,p=w.p,b=mk(CH,CH),m=mk(CH,CH),g=b.getContext('2d',{willReadFrequently:true}),mm=m.getContext('2d',{willReadFrequently:true}),hs=DS/2;
  g.fillStyle=rgbHex(...w.mean);g.fillRect(0,0,CH,CH);g.setTransform(s,0,0,s,-x0*s,-y0*s);mm.setTransform(s,0,0,s,-x0*s,-y0*s);
  const q0=Math.floor((x0-HEX*1.2)/(HEX*1.5)),q1=Math.ceil((x0+span+HEX*1.2)/(HEX*1.5));
  for(let q=q0;q<=q1;q++){const r0=Math.floor((y0-HEX*1.2)/(HEX*SQ3)-q/2),r1=Math.ceil((y0+span+HEX*1.2)/(HEX*SQ3)-q/2);for(let r=r0;r<=r1;r++){const x=HEX*1.5*q,y=HEX*SQ3*(r+q/2);
    const c=(((q-r)%3)+3)%3,v=c+3*(hexHash(q,r,p.seed)<.5?0:1),o=Math.floor(hexHash(q,r,p.seed+7)*12);g.save();g.translate(x,y);g.rotate((o%6)*Math.PI/3);if(o>=6)g.scale(-1,1);g.drawImage(w.tiles[v],-hs,-hs);g.restore();
    if(p.hexSeam>0&&x*x+y*y<RA*RA){mm.strokeStyle=rgba(p.mach,p.hexSeam);mm.lineWidth=1.6;mm.beginPath();for(let i=0;i<3;i++){const a0=i/6*TAU,a1=(i+1)/6*TAU;mm.moveTo(x+Math.cos(a0)*HEX,y+Math.sin(a0)*HEX);mm.lineTo(x+Math.cos(a1)*HEX,y+Math.sin(a1)*HEX)}mm.stroke()}}}
  const mo=RA+320;g.drawImage(w.macro,-mo,-mo,mo*2,mo*2);
  if(w.key==='volcanic'){g.save();crustField(w,g,x0,y0,span);g.restore()}
  for(const L of w.lm){if(L.b[2]<x0||L.b[0]>x0+span||L.b[3]<y0||L.b[1]>y0+span)continue;L.base(g);L.mach(mm)}w.bakes++;return{x0,y0,span,b:toDrawable(b),m:toDrawable(m)}}
// Bakes run on CPU-backed canvases (fast pixel work); copy each result once into a default canvas so per-frame draws reuse a GPU texture.
function toDrawable(c){const o=mk(c.width,c.height);o.getContext('2d').drawImage(c,0,0);return o}
function chunk0(w,cx,cy,budget){const k=cx+','+cy;let c=w.chunks.get(k);if(c){w.chunks.delete(k);w.chunks.set(k,c);return c}if(budget.n<=0)return null;budget.n--;c=bakeChunk(w,cx*CH,cy*CH,CH);w.chunks.set(k,c);if(w.chunks.size>GAME.terrain.chunkLimit)w.chunks.delete(w.chunks.keys().next().value);return c}

const hexHash=(q,r,s)=>hash(q*73.13+r*19.7+s*3.1);
function cfg(){const T=GAME.terrain;return{key:T.biome,p:T[T.biome]}}
function prepare(){const{key,p}=cfg();if(!LANDMARKS[key]||!p)return null;RA=(typeof RING!=='undefined'&&RING.radius)||RA;return getWorld(key,p)}
function machAlpha(p,zoom,time){const T=GAME.terrain,zn=clamp((T.zoomNear-zoom)/(T.zoomNear-T.zoomFar),0,1),tn=clamp(time/900,0,1);return clamp(p.machBase+p.machZoom*Math.pow(zn,1.5)+p.machRun*tn,0,p.machMax)}
/* world-space draw: caller has the floor's iso transform set; (x0,y0)-(x1,y1) is the visible world box */
// Lowest layer first: the mean ground colour (seams never show the black page), then each visible near chunk, or the matching
// sub-rectangle of the LOD1 bake while that chunk is still missing, so a pending bake changes one tile, never the whole floor.
// Chunks overlap by `seam` world units to hide anti-aliased edges. Spare bake budget pre-bakes one ring ahead of the view.
function lod1Tile(w,x0,y0,span,layer){const L=w.lod1,sp=1024,i=(Math.floor(y0/sp)+2)*4+Math.floor(x0/sp)+2,c=L[i];if(!c||x0<-2048||y0<-2048||x0>=2048||y0>=2048)return null;
  const k=CH/sp;return[c[layer],(x0-c.x0)*k,(y0-c.y0)*k,span*k,span*k]}
function draw(g,x0,y0,x1,y1,zoom,time){const w=prepare();if(!w)return false;const p=w.p,a=machAlpha(p,zoom,time),T=GAME.terrain,o=T.seam||0;
  g.fillStyle=w.meanHex||(w.meanHex=rgbHex(...w.mean));g.fillRect(x0,y0,x1-x0,y1-y0);
  const cx0=Math.floor(x0/CH),cx1=Math.floor(x1/CH),cy0=Math.floor(y0/CH),cy1=Math.floor(y1/CH),near=zoom>=T.nearZoom,keys=[];
  if(near)for(let y=cy0;y<=cy1;y++)for(let x=cx0;x<=cx1;x++)if(inArena(x,y))keys.push(x,y);
  if(!near||keys.length/2>T.chunkLimit*.8){for(const c of w.lod1)g.drawImage(c.b,c.x0,c.y0,c.span,c.span);
    if(a>.02){const al=g.globalAlpha;g.globalAlpha=al*a;for(const c of w.lod1)g.drawImage(c.m,c.x0,c.y0,c.span,c.span);g.globalAlpha=al}return true}
  const budget={n:T.bakesPerFrame},list=[];
  for(let i=0;i<keys.length;i+=2){const x=keys[i],y=keys[i+1],c=chunk0(w,x,y,budget);list.push(c||{miss:true,x0:x*CH,y0:y*CH})}
  for(const c of list){if(c.miss){const t=lod1Tile(w,c.x0,c.y0,CH,'b');if(t)g.drawImage(t[0],t[1],t[2],t[3],t[4],c.x0-o,c.y0-o,CH+2*o,CH+2*o)}else g.drawImage(c.b,c.x0-o,c.y0-o,c.span+2*o,c.span+2*o)}
  if(a>.02){const al=g.globalAlpha;g.globalAlpha=al*a;for(const c of list){if(c.miss){const t=lod1Tile(w,c.x0,c.y0,CH,'m');if(t)g.drawImage(t[0],t[1],t[2],t[3],t[4],c.x0,c.y0,CH,CH)}else g.drawImage(c.m,c.x0,c.y0,c.span,c.span)}g.globalAlpha=al}
  // look-ahead: one ring outside the view, nearest the travel direction first
  if(budget.n>0){const mx=(x0+x1)/2,my=(y0+y1)/2,vx=mx-(w.lastX??mx),vy=my-(w.lastY??my);w.lastX=mx;w.lastY=my;let best=null,bs=-1e18;
    for(let y=cy0-1;y<=cy1+1;y++)for(let x=cx0-1;x<=cx1+1;x++){if(x>=cx0&&x<=cx1&&y>=cy0&&y<=cy1)continue;if(!inArena(x,y)||w.chunks.has(x+','+y))continue;const s=((x+.5)*CH-mx)*vx+((y+.5)*CH-my)*vy;if(s>bs){bs=s;best=[x,y]}}
    if(best)chunk0(w,best[0],best[1],budget)}
  return true}
function inArena(x,y){return Math.hypot(Math.max(Math.abs(x*CH+CH/2)-CH/2,0),Math.max(Math.abs(y*CH+CH/2)-CH/2,0))<=RA+300}
// Load-time warm-up: bake the close-zoom chunks around the arena centre (where runs start) so the first seconds never wait on a bake.
function warm(radius){const w=prepare();if(!w)return;const n=Math.ceil(radius/CH);for(let y=-n;y<n;y++)for(let x=-n;x<n;x++)chunk0(w,x,y,{n:1})}
function stats(){const w=prepare();return w?{ms:w.ms,chunks:w.chunks.size,bakes:w.bakes,landmarks:w.lm.length}:null}
return{prepare,warm,draw,stats};
})();
