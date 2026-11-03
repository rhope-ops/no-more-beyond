/* ================= terrain bakes =================
   Each biome bakes two wrap-around tiles once: BASE (the inert world) and MACH (the machinery beneath).
   Runtime cost in game terms: two pattern fills; MACH alpha = reveal(zoom, run time). Tile here is 512 (game 1024). */
const TN=512;
function lattice(rnd,k){const a=new Float32Array(k*k);for(let i=0;i<a.length;i++)a[i]=rnd();return a}
const sm=v=>v*v*(3-2*v);
function sampler(N){return(o,x,y)=>{const fx=x/N*o.k,fy=y/N*o.k,x0=fx|0,y0=fy|0,tx=sm(fx-x0),ty=sm(fy-y0),x1=(x0+1)%o.k,y1=(y0+1)%o.k,A=o.a;
  return(A[y0*o.k+x0]*(1-tx)+A[y0*o.k+x1]*tx)*(1-ty)+(A[y1*o.k+x0]*(1-tx)+A[y1*o.k+x1]*tx)*ty}}
function wrapDraw(N,f){for(const ox of[-N,0,N])for(const oy of[-N,0,N])f(ox,oy)}
/* base field: two-colour noise with macro regions and grit. extra(x,y,v) may return [dr,dg,db] */
function noiseBase(g,N,rnd,lo,hi,variation,macroAmt,grit,extra){
  const S=sampler(N),oct=[[4,.42],[8,.26],[16,.15],[32,.09],[64,.05],[128,.03]].map(([k,w])=>({k,w,a:lattice(rnd,k)})),macro={k:2,a:lattice(rnd,2)},gr=lattice(rnd,128);
  const A=hexRgb(lo),B=hexRgb(hi),img=g.createImageData(N,N),d=img.data;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){let v=0;for(const o of oct)v+=o.w*S(o,x,y);const m=S(macro,x,y);
    let t=clamp(.5+(v-.5)*variation*2.2+(m-.5)*macroAmt,0,1);const gn=(gr[((y>>1)&127)*128+((x>>1)&127)]-.5)*grit*40+(rnd()-.5)*grit*14;
    let r=lerp(A[0],B[0],t)+gn,gg=lerp(A[1],B[1],t)+gn,b=lerp(A[2],B[2],t)+gn;
    if(extra){const e=extra(x,y,v,t);if(e){r=e[0](r);gg=e[1](gg);b=e[2](b)}}
    const i=(y*N+x)*4;d[i]=r;d[i+1]=gg;d[i+2]=b;d[i+3]=255}
  g.putImageData(img,0,0)}
/* jittered-grid voronoi (wraps). returns F1,F2,cell id at a point */
function voronoi(rnd,N,cells,jit){const pts=[];for(let j=0;j<cells;j++)for(let i=0;i<cells;i++)pts.push([(i+.5+(rnd()-.5)*jit)/cells*N,(j+.5+(rnd()-.5)*jit)/cells*N]);
  const cs=N/cells;return(x,y)=>{const ci=Math.floor(x/cs),cj=Math.floor(y/cs);let f1=1e9,f2=1e9,id=0;
    for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){let ii=ci+di,jj=cj+dj,ox=0,oy=0;if(ii<0){ii+=cells;ox=-N}else if(ii>=cells){ii-=cells;ox=N}if(jj<0){jj+=cells;oy=-N}else if(jj>=cells){jj-=cells;oy=N}
      const p=pts[jj*cells+ii],dx=p[0]+ox-x,dy=p[1]+oy-y,dd=dx*dx+dy*dy;if(dd<f1){f2=f1;f1=dd;id=jj*cells+ii}else if(dd<f2)f2=dd}
    return[Math.sqrt(f1),Math.sqrt(f2),id]}}
/* machinery primitives (drawn into MACH). Low-chroma tint, shadow + soft lip, never a crisp bright rim line */
function conduit(m,N,rnd,tint,w,ox0,oy0){let x=rnd()*N,y=rnd()*N,dir=(rnd()*4)|0;const pts=[[x,y]];for(let k=0;k<4+(rnd()*4|0);k++){const len=35+rnd()*95,dx=[1,0,-1,0][dir],dy=[0,1,0,-1][dir];x+=dx*len;y+=dy*len;pts.push([x,y]);const nd=(dir+(rnd()<.5?1:3))%4;x+=([1,0,-1,0][nd]+dx)*4;y+=([0,1,0,-1][nd]+dy)*4;pts.push([x,y]);dir=nd}
  wrapDraw(N,(ox,oy)=>{const path=()=>{m.beginPath();pts.forEach((p,k)=>m[k?'lineTo':'moveTo'](p[0]+ox,p[1]+oy))};m.lineJoin='miter';
    path();m.strokeStyle='rgba(6,7,9,.7)';m.lineWidth=w+3;m.stroke();path();m.strokeStyle=tint;m.lineWidth=w;m.stroke();
    m.save();m.translate(-1,-1);path();m.strokeStyle=rgba(mixHex(tint,'#ffffff',.25),.35);m.lineWidth=.8;m.stroke();m.restore();
    m.fillStyle=rgba(mixHex(tint,'#ffffff',.2),.5);for(let k=0;k<pts.length-1;k+=2){const a=pts[k],b=pts[k+1],n=Math.max(1,Math.floor(Math.hypot(b[0]-a[0],b[1]-a[1])/34));for(let q=1;q<=n;q++){const jx=a[0]+(b[0]-a[0])*q/(n+1)+ox,jy=a[1]+(b[1]-a[1])*q/(n+1)+oy;m.beginPath();m.moveTo(jx,jy-2.5);m.lineTo(jx+2.5,jy);m.lineTo(jx,jy+2.5);m.lineTo(jx-2.5,jy);m.closePath();m.fill()}}})}
function plate(m,N,x,y,w,h,rot,tint){const ch=Math.min(w,h)*.22;wrapDraw(N,(ox,oy)=>{m.save();m.translate(x+ox,y+oy);m.rotate(rot);const Q=[[-w/2+ch,-h/2],[w/2-ch,-h/2],[w/2,-h/2+ch],[w/2,h/2-ch],[w/2-ch,h/2],[-w/2+ch,h/2],[-w/2,h/2-ch],[-w/2,-h/2+ch]];
  m.fillStyle='rgba(5,6,8,.5)';m.save();m.translate(2,1.5);poly(m,Q);m.fill();m.restore();poly(m,Q);m.fillStyle=tint;m.fill();
  m.strokeStyle=rgba(mixHex(tint,'#ffffff',.3),.45);m.lineWidth=.8;m.beginPath();m.moveTo(Q[6][0],Q[6][1]);m.lineTo(Q[7][0],Q[7][1]);m.lineTo(Q[0][0],Q[0][1]);m.lineTo(Q[1][0],Q[1][1]);m.stroke();
  m.strokeStyle='rgba(8,9,11,.55)';m.beginPath();m.moveTo(-w/2+ch*1.6,-h/2+ch);m.lineTo(w/2-ch*1.6,-h/2+ch);m.moveTo(-w/2+ch*1.6,h/2-ch);m.lineTo(w/2-ch*1.6,h/2-ch);m.moveTo(-w*.15,-h/2+ch);m.lineTo(-w*.15,h/2-ch);m.stroke();m.restore()})}
function ribs(m,N,rnd,tint){const x=rnd()*N,y=rnd()*N,a=rnd()*TAU,n=6+(rnd()*5|0),bend=(rnd()-.5)*.08;wrapDraw(N,(ox,oy)=>{for(let k=0;k<n;k++){const t=k-(n-1)/2,aa=a+t*bend,bx=x+ox+Math.cos(a)*t*6,by=y+oy+Math.sin(a)*t*6,len=18*(1-Math.abs(t)/n*.8),px=-Math.sin(aa)*len/2,py=Math.cos(aa)*len/2,f=1-Math.abs(t)/(n/2+1);
  m.strokeStyle=`rgba(5,6,8,${.55*f})`;m.lineWidth=3;m.beginPath();m.moveTo(bx-px+1,by-py+1);m.lineTo(bx+px+1,by+py+1);m.stroke();m.strokeStyle=rgba(tint,f);m.lineWidth=2;m.beginPath();m.moveTo(bx-px,by-py);m.lineTo(bx+px,by+py);m.stroke()}})}
function surveyArc(m,N,rnd,tint){const R=300+rnd()*450,a0=rnd()*TAU,span=.3+rnd()*.3,cx=rnd()*N,cy=rnd()*N,X0=cx-Math.cos(a0)*R,Y0=cy-Math.sin(a0)*R;
  wrapDraw(N,(ox,oy)=>{const X=X0+ox,Y=Y0+oy;m.lineWidth=1.6;m.strokeStyle='rgba(6,7,9,.55)';m.beginPath();m.arc(X,Y,R,a0,a0+span);m.stroke();m.lineWidth=.8;m.strokeStyle=rgba(tint,.75);m.beginPath();m.arc(X,Y,R-2,a0,a0+span);m.stroke();
    m.beginPath();const n=Math.floor(span*R/7);for(let k=0;k<=n;k++){const a=a0+span*k/n,l=k%5===0?5:2;m.moveTo(X+Math.cos(a)*(R+4),Y+Math.sin(a)*(R+4));m.lineTo(X+Math.cos(a)*(R+4+l),Y+Math.sin(a)*(R+4+l))}m.stroke()})}
function boulders(g,N,rnd,n,col,near){for(let i=0;i<n;i++){let x=rnd()*N,y=rnd()*N;if(near&&near.length&&rnd()<.5){const k=near[(rnd()*Math.min(8,near.length))|0],a=rnd()*TAU,dd=k.r*(1+rnd()*.9);x=k.x+Math.cos(a)*dd;y=k.y+Math.sin(a)*dd}
  const r=.8+Math.pow(rnd(),2)*3.4,q=5+(rnd()*3|0),Q=[];for(let j=0;j<q;j++){const a=j/q*TAU+rnd()*.4;Q.push([Math.cos(a)*r*(.7+rnd()*.5),Math.sin(a)*r*(.7+rnd()*.5)])}
  wrapDraw(N,(ox,oy)=>{const cx=x+ox,cy=y+oy;g.fillStyle='rgba(6,7,9,.42)';g.beginPath();g.ellipse(cx+r*.9,cy+r*.4,r*1.4,r*.8,.4,0,TAU);g.fill();g.fillStyle=col;g.beginPath();Q.forEach((p,k)=>g[k?'lineTo':'moveTo'](cx+p[0],cy+p[1]));g.closePath();g.fill();
    g.fillStyle='rgba(200,200,200,.28)';g.beginPath();g.moveTo(cx+Q[0][0],cy+Q[0][1]);for(const p of Q)if(p[0]<.2)g.lineTo(cx+p[0],cy+p[1]);g.closePath();g.fill()})}}
function streaks(g,N,rnd,n,col,alpha,ang,len,wd){for(let i=0;i<n;i++){const x=rnd()*N,y=rnd()*N,L=len*(.4+rnd()),W=wd*(.4+rnd());wrapDraw(N,(ox,oy)=>{g.save();g.translate(x+ox,y+oy);g.rotate(ang+(rnd()-.5)*.15);const q=g.createLinearGradient(-L/2,0,L/2,0);q.addColorStop(0,rgba(col,0));q.addColorStop(.5,rgba(col,alpha));q.addColorStop(1,rgba(col,0));g.fillStyle=q;g.beginPath();g.ellipse(0,0,L/2,W/2,0,0,TAU);g.fill();g.restore()})}}
function crater(g,cx,cy,r,lip,ray,rnd){if(ray){for(let j=0;j<14;j++){const a=j/14*TAU+rnd()*.3,l=r*(2+rnd()*2.4);g.save();g.translate(cx,cy);g.rotate(a);const q=g.createLinearGradient(r,0,l,0);q.addColorStop(0,rgba(lip,.07));q.addColorStop(1,rgba(lip,0));g.fillStyle=q;g.beginPath();g.moveTo(r,-r*.08);g.lineTo(l,0);g.lineTo(r,r*.08);g.closePath();g.fill();g.restore()}}
  const ej=g.createRadialGradient(cx,cy,r*.9,cx,cy,r*1.6);ej.addColorStop(0,rgba(lip,.1));ej.addColorStop(1,rgba(lip,0));g.fillStyle=ej;g.beginPath();g.arc(cx,cy,r*1.6,0,TAU);g.fill();
  const bowl=g.createRadialGradient(cx-r*.35,cy,r*.1,cx,cy,r);bowl.addColorStop(0,'rgba(8,9,11,.55)');bowl.addColorStop(.7,'rgba(18,19,22,.3)');bowl.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=bowl;g.beginPath();g.arc(cx,cy,r,0,TAU);g.fill();
  g.strokeStyle=rgba(lip,.42);g.lineWidth=Math.max(.8,r*.07);g.beginPath();g.arc(cx,cy,r*.94,Math.PI*.55,Math.PI*1.45);g.stroke();
  g.strokeStyle='rgba(8,9,11,.45)';g.lineWidth=Math.max(.8,r*.06);g.beginPath();g.arc(cx,cy,r,-Math.PI*.4,Math.PI*.4);g.stroke()}

const BIOMES={
lunar(p,rnd,g,m){const N=TN;noiseBase(g,N,rnd,p.low,p.high,p.variation,p.macro,p.grit);
  streaks(g,N,rnd,22,p.dust,.07,.62,110,7);
  const cr=[];for(let i=0;i<Math.round(p.craters);i++)cr.push({x:rnd()*N,y:rnd()*N,r:3+Math.pow(rnd(),2.6)*46*p.craterSize});cr.sort((a,b)=>b.r-a.r);
  cr.forEach((k,i)=>wrapDraw(N,(ox,oy)=>crater(g,k.x+ox,k.y+oy,k.r,p.lip,i<3,rnd)));boulders(g,N,rnd,Math.round(p.boulders),mixHex(p.low,p.high,.45),cr);
  const t=p.mach;for(let i=0;i<Math.round(p.plates);i++)plate(m,N,rnd()*N,rnd()*N,20+rnd()*45,11+rnd()*20,(rnd()*4|0)*Math.PI/2+(rnd()<.3?Math.PI/4:0),t);
  for(let i=0;i<Math.round(p.conduits);i++)conduit(m,N,rnd,t,2);for(let i=0;i<3;i++)ribs(m,N,rnd,t);surveyArc(m,N,rnd,t);
  // crater rims that are too round: faint concentric machining inside the two largest bowls
  cr.slice(0,2).forEach(k=>wrapDraw(N,(ox,oy)=>{m.strokeStyle=rgba(t,.55);m.lineWidth=.8;for(let q=1;q<=3;q++){m.beginPath();m.arc(k.x+ox,k.y+oy,k.r*(.25*q),0,TAU);m.stroke()}}))},
volcanic(p,rnd,g,m){const N=TN,V=voronoi(rnd,N,Math.round(p.plates),.9),emberMask={k:6,a:lattice(rnd,6)},crackMask={k:5,a:lattice(rnd,5)},S=sampler(N),E=hexRgb(p.ember),ei=p.emberGlow,crack=p.crack;
  const plateShade=lattice(rnd,Math.round(p.plates)**2);
  noiseBase(g,N,rnd,p.low,p.high,p.variation,p.macro,p.grit,(x,y)=>{const[f1,f2,id]=V(x,y),e=f2-f1,ps=(plateShade[id]-.5)*p.plateVar*30;
    const cw=crack*clamp(S(crackMask,x,y)*1.7-.25,.12,1.4);if(e<cw){const k=1-e/cw,mk=S(emberMask,x,y),em=k>.45&&mk>1-p.emberCover?((k-.45)/.55)*ei*clamp((mk-(1-p.emberCover))*6,0,1):0;
      return[v=>lerp(v+ps,14,k*.85)+E[0]*em,v=>lerp(v+ps,13,k*.85)+E[1]*em,v=>lerp(v+ps,13,k*.85)+E[2]*em]}
    return[v=>v+ps,v=>v+ps,v=>v+ps]});
  streaks(g,N,rnd,26,p.ash,.09,-.4,120,9);
  for(let i=0;i<Math.round(p.sulfur);i++){const x=rnd()*N,y=rnd()*N,r=1+rnd()*5;wrapDraw(N,(ox,oy)=>{const q=g.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,r*2.4);q.addColorStop(0,rgba(p.sulfurCol,.32));q.addColorStop(1,rgba(p.sulfurCol,0));g.fillStyle=q;g.beginPath();g.arc(x+ox,y+oy,r*2.4,0,TAU);g.fill()})}
  boulders(g,N,rnd,Math.round(p.boulders),mixHex(p.low,p.high,.35));
  const t=p.mach;
  // vents: round fumaroles that are actually exhaust ports. grille slots and a ring reveal them
  for(let i=0;i<Math.round(p.vents);i++){const x=rnd()*N,y=rnd()*N,r=6+rnd()*10;
    wrapDraw(N,(ox,oy)=>{const X=x+ox,Y=y+oy;g.fillStyle='rgba(10,9,9,.55)';g.beginPath();g.arc(X,Y,r*.7,0,TAU);g.fill();
      m.strokeStyle='rgba(5,5,6,.65)';m.lineWidth=2.4;m.beginPath();m.arc(X,Y,r,0,TAU);m.stroke();m.strokeStyle=rgba(t,.9);m.lineWidth=1.1;m.beginPath();m.arc(X,Y,r,0,TAU);m.stroke();
      m.lineWidth=1;for(let k=0;k<8;k++){const a=k/8*TAU;m.beginPath();m.moveTo(X+Math.cos(a)*r*.32,Y+Math.sin(a)*r*.32);m.lineTo(X+Math.cos(a)*r*.62,Y+Math.sin(a)*r*.62);m.stroke()}})}
  // heat-sink fins: rows of identical short bars beside cracks
  for(let i=0;i<Math.round(p.fins);i++){const x=rnd()*N,y=rnd()*N,a=(rnd()*4|0)*Math.PI/4,n=6+(rnd()*6|0);wrapDraw(N,(ox,oy)=>{m.save();m.translate(x+ox,y+oy);m.rotate(a);for(let k=0;k<n;k++){m.fillStyle='rgba(5,5,6,.5)';m.fillRect(k*5+1,1,2,12);m.fillStyle=rgba(t,.85);m.fillRect(k*5,0,2,12)}m.restore()})}
  for(let i=0;i<Math.round(p.conduits);i++)conduit(m,N,rnd,t,2);surveyArc(m,N,rnd,t)},
earth(p,rnd,g,m){const N=TN;noiseBase(g,N,rnd,p.low,p.high,p.variation,p.macro,p.grit);
  // dry stream beds: sinuous pale bands
  for(let i=0;i<Math.round(p.streams);i++){let x=rnd()*N,y=rnd()*N,a=rnd()*TAU;const pts=[];for(let k=0;k<40;k++){a+=(rnd()-.5)*.5;x+=Math.cos(a)*9;y+=Math.sin(a)*9;pts.push([x,y])}
    wrapDraw(N,(ox,oy)=>{g.lineCap='round';g.lineJoin='round';g.beginPath();pts.forEach((q,k)=>g[k?'lineTo':'moveTo'](q[0]+ox,q[1]+oy));g.strokeStyle=rgba(p.bed,.22);g.lineWidth=7;g.stroke();g.strokeStyle=rgba(p.bed,.3);g.lineWidth=2.5;g.stroke()})}
  // lichen and moss patches
  for(let i=0;i<Math.round(p.lichen);i++){const x=rnd()*N,y=rnd()*N,r=6+rnd()*22,c=rnd()<.5?p.lichenA:p.lichenB;wrapDraw(N,(ox,oy)=>{const q=g.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,r);q.addColorStop(0,rgba(c,.28));q.addColorStop(1,rgba(c,0));g.fillStyle=q;g.beginPath();g.arc(x+ox,y+oy,r,0,TAU);g.fill()})}
  // grass tufts: short strokes, dark and light
  const tuft=Math.round(p.grass);for(let i=0;i<tuft;i++){const x=rnd()*N,y=rnd()*N,n=3+(rnd()*4|0),dark=rnd()<.55;wrapDraw(N,(ox,oy)=>{g.strokeStyle=dark?'rgba(10,14,10,.35)':rgba(p.grassLight,.32);g.lineWidth=.8;g.beginPath();for(let k=0;k<n;k++){const a=-Math.PI/2+(rnd()-.5)*1.1,l=2+rnd()*3.5;g.moveTo(x+ox+k*.8,y+oy);g.lineTo(x+ox+k*.8+Math.cos(a)*l,y+oy+Math.sin(a)*l)}g.stroke()})}
  boulders(g,N,rnd,Math.round(p.stones),mixHex(p.low,'#77746a',.5));
  const t=p.mach;
  // root cables: organic at the tips, snapping to 45 degree runs toward their junctions
  for(let i=0;i<Math.round(p.roots);i++){let x=rnd()*N,y=rnd()*N,a=(rnd()*8|0)*Math.PI/4;const segs=[];const walk=(x,y,a,depth,len)=>{const pts=[[x,y]];for(let k=0;k<len;k++){const snap=Math.round(a/(Math.PI/4))*(Math.PI/4);a=lerp(a+(rnd()-.5)*.6,snap,.55*(k/len));x+=Math.cos(a)*7;y+=Math.sin(a)*7;pts.push([x,y]);if(depth<2&&rnd()<.08)walk(x,y,a+(rnd()<.5?1:-1)*Math.PI/4,depth+1,len*.6|0)}segs.push([pts,depth])};walk(x,y,a,0,22);
    for(const[pts,d]of segs)wrapDraw(N,(ox,oy)=>{const path=()=>{m.beginPath();pts.forEach((q,k)=>m[k?'lineTo':'moveTo'](q[0]+ox,q[1]+oy))};m.lineJoin='round';path();m.strokeStyle='rgba(5,7,5,.6)';m.lineWidth=3.4-d;m.stroke();path();m.strokeStyle=rgba(t,.9);m.lineWidth=1.6-d*.4;m.stroke()})}
  // standing slabs: perfect rectangles half sunk in the soil
  for(let i=0;i<Math.round(p.slabs);i++)plate(m,N,rnd()*N,rnd()*N,10+rnd()*20,5+rnd()*8,(rnd()*4|0)*Math.PI/4,t);
  // growth rings: the grass grows in faint concentric bands over a buried ring
  for(let i=0;i<2;i++){const x=rnd()*N,y=rnd()*N,R=30+rnd()*50;wrapDraw(N,(ox,oy)=>{for(let q=0;q<4;q++){m.strokeStyle=rgba(t,.5-q*.08);m.lineWidth=1;m.setLineDash([3,4]);m.beginPath();m.arc(x+ox,y+oy,R+q*7,0,TAU);m.stroke()}m.setLineDash([])})}},
venusian(p,rnd,g,m){const N=TN,wind=p.wind;noiseBase(g,N,rnd,p.low,p.high,p.variation,p.macro,p.grit);
  streaks(g,N,rnd,Math.round(p.streaks),p.streakCol,.12,wind,140,5);streaks(g,N,rnd,Math.round(p.streaks*.6),'#120d08',.1,wind,120,4);
  // tessera: patches of crossing ridge sets
  for(let i=0;i<Math.round(p.tessera);i++){const x=rnd()*N,y=rnd()*N,R=25+rnd()*40,a1=rnd()*Math.PI,a2=a1+Math.PI/2+(rnd()-.5)*.6;
    wrapDraw(N,(ox,oy)=>{g.save();g.beginPath();g.arc(x+ox,y+oy,R,0,TAU);g.clip();for(const[a,al]of[[a1,.18],[a2,.1]]){for(let k=-R;k<R;k+=4+rnd()*3){const cx=x+ox+Math.cos(a+Math.PI/2)*k,cy=y+oy+Math.sin(a+Math.PI/2)*k;g.strokeStyle=`rgba(12,9,6,${al})`;g.lineWidth=1.4;g.beginPath();g.moveTo(cx-Math.cos(a)*R,cy-Math.sin(a)*R);g.lineTo(cx+Math.cos(a)*R,cy+Math.sin(a)*R);g.stroke();g.strokeStyle=rgba(p.streakCol,al*.6);g.lineWidth=.6;g.beginPath();g.moveTo(cx-Math.cos(a)*R-1,cy-Math.sin(a)*R-1);g.lineTo(cx+Math.cos(a)*R-1,cy+Math.sin(a)*R-1);g.stroke()}}g.restore()})}
  // pancake domes: flat-topped, lit rim, radial fractures. Machinery: concentric rings + spokes on the same domes
  const t=p.mach;for(let i=0;i<Math.round(p.domes);i++){const x=rnd()*N,y=rnd()*N,r=10+rnd()*24*p.domeSize,sp=6+(rnd()*5|0);
    wrapDraw(N,(ox,oy)=>{const X=x+ox,Y=y+oy;g.fillStyle='rgba(10,8,5,.35)';g.beginPath();g.ellipse(X+2,Y+2,r,r*.92,0,0,TAU);g.fill();g.fillStyle=rgba(mixHex(p.high,p.low,.25),.9);g.beginPath();g.arc(X,Y,r,0,TAU);g.fill();
      g.strokeStyle=rgba(p.streakCol,.4);g.lineWidth=1.2;g.beginPath();g.arc(X,Y,r*.97,Math.PI*.6,Math.PI*1.5);g.stroke();g.strokeStyle='rgba(10,8,5,.4)';g.beginPath();g.arc(X,Y,r*.97,-Math.PI*.4,Math.PI*.5);g.stroke();
      g.strokeStyle='rgba(10,8,5,.28)';g.lineWidth=.7;for(let k=0;k<sp;k++){const a=k/sp*TAU+rnd()*.3;g.beginPath();g.moveTo(X+Math.cos(a)*r*.2,Y+Math.sin(a)*r*.2);g.lineTo(X+Math.cos(a)*r*.85,Y+Math.sin(a)*r*.85);g.stroke()}
      m.strokeStyle=rgba(t,.85);m.lineWidth=.9;for(let q=1;q<=3;q++){m.beginPath();m.arc(X,Y,r*q*.26,0,TAU);m.stroke()}for(let k=0;k<8;k++){const a=k/8*TAU;m.beginPath();m.moveTo(X+Math.cos(a)*r*.26,Y+Math.sin(a)*r*.26);m.lineTo(X+Math.cos(a)*r*.78,Y+Math.sin(a)*r*.78);m.stroke()}})}
  // buried hatch lattice where the dust thins (masked by a low-frequency field)
  const S=sampler(N),mask={k:3,a:lattice(rnd,3)},img=m.getImageData(0,0,N,N),d=img.data,T=hexRgb(t);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const on=(x%32===0||y%32===0)&&S(mask,x,y)>.62;if(on){const i=(y*N+x)*4;d[i]=T[0];d[i+1]=T[1];d[i+2]=T[2];d[i+3]=Math.max(d[i+3],150)}}m.putImageData(img,0,0);
  for(let i=0;i<Math.round(p.conduits);i++)conduit(m,N,rnd,t,1.6)}
};
const bakeCache=new Map();
function bakeTerrain(key,p){const sig=key+JSON.stringify(p);let b=bakeCache.get(sig);if(b)return b;const t0=performance.now();
  const base=mk(TN,TN),mach=mk(TN,TN),g=base.getContext('2d',{willReadFrequently:true}),m=mach.getContext('2d',{willReadFrequently:true});BIOMES[key](p,rng(p.seed*977+13),g,m);
  // stats: mean colour, 10th and 90th percentile lightness of the base, plus the brightest machinery colour seen at full reveal
  const d=g.getImageData(0,0,TN,TN).data;let r=0,gg=0,bb=0,n=0;const Ls=[];for(let i=0;i<d.length;i+=4*97){r+=d[i];gg+=d[i+1];bb+=d[i+2];n++;Ls.push([d[i],d[i+1],d[i+2]])}
  Ls.sort((a,b)=>lum(a)-lum(b));const mean=[r/n,gg/n,bb/n];
  const md=m.getImageData(0,0,TN,TN).data;let best=null,bl=-1;for(let i=0;i<md.length;i+=4*13){if(md[i+3]<120)continue;const c=[md[i],md[i+1],md[i+2]],l=lum(c);if(l>bl){bl=l;best=c}}
  b={base,mach,mean,lo:Ls[Math.floor(Ls.length*.1)],hi:Ls[Math.floor(Ls.length*.9)],machHi:best||hexRgb(p.mach),ms:performance.now()-t0};
  if(bakeCache.size>12)bakeCache.delete(bakeCache.keys().next().value);bakeCache.set(sig,b);return b}
function machAlpha(p,zoom,time){const zn=clamp((2.6-zoom)/(2.6-.3),0,1),tn=clamp(time/900,0,1);return clamp(p.machBase+p.machZoom*Math.pow(zn,1.5)+p.machRun*tn,0,p.machMax)}
const patCache=new WeakMap();
function pattern(g,c){let pp=patCache.get(c);if(!pp){pp=g.createPattern(c,'repeat');patCache.set(c,pp)}return pp}
/* draw the ground for a camera (world units, wrap-around tile at 1 tile px = 1 world unit) */
function drawGround(g,W,H,key,p,zoom,time,cx,cy,opts){const b=bakeTerrain(key,p);const M=new DOMMatrix().translateSelf(W/2,H/2).scaleSelf(zoom).translateSelf(-cx,-cy);
  const bp=pattern(g,b.base);bp.setTransform(M);g.fillStyle=bp;g.fillRect(0,0,W,H);
  const a=machAlpha(p,zoom,time);if(a>0){const mp=pattern(g,b.mach);mp.setTransform(M);g.globalAlpha=a;g.fillStyle=mp;g.fillRect(0,0,W,H);g.globalAlpha=1}
  if(!opts||opts.edge!==false)drawArenaEdge(g,W,H,key,p,zoom,cx,cy,a,time);
  if(p.haze>0){const q=g.createLinearGradient(0,0,0,H);q.addColorStop(0,rgba(p.hazeCol,p.haze));q.addColorStop(1,rgba(p.hazeCol,p.haze*.45));g.fillStyle=q;g.fillRect(0,0,W,H)}
  if(opts&&opts.dim){g.fillStyle=`rgba(0,0,0,${opts.dim})`;g.fillRect(0,0,W,H)}return{bake:b,mach:a}}
/* the arena boundary, realised organically per biome: arena centre is at world (0, ARENA) so the edge sits above the camera */
const ARENA=1400;
function drawArenaEdge(g,W,H,key,p,zoom,cx,cy,machA,time){const X=W/2+(0-cx)*zoom,Y=H/2+(ARENA-cy)*zoom,R=ARENA*zoom;
  const dTop=Math.hypot(W/2-X,0-Y);if(dTop<R-20)return; // edge not on screen
  const E=p.edge,o=p.edgeOrganic,wob=a=>1+o*(.0065*Math.sin(a*5+1.1)+.0032*Math.sin(a*11+2.3)+.0016*Math.sin(a*23+.7)+.0007*Math.sin(a*53+4.1));
  const ring=(dr)=>{g.beginPath();for(let i=0;i<=900;i++){const a=i/900*TAU,rr=R*wob(a)+dr;i?g.lineTo(X+Math.cos(a)*rr,Y+Math.sin(a)*rr):g.moveTo(X+Math.cos(a)*rr,Y+Math.sin(a)*rr)}};
  g.save();const band=Math.max(3,22*zoom);
  // outside: the boundary wall rises and falls into shadow
  g.beginPath();g.rect(0,0,W,H);g.moveTo(X+R*wob(0)+band*.6,Y);for(let i=1;i<=900;i++){const a=i/900*TAU,rr=R*wob(a)+band*.6;g.lineTo(X+Math.cos(a)*rr,Y+Math.sin(a)*rr)}g.closePath();g.fillStyle='rgba(2,3,4,.62)';g.fill('evenodd');
  ring(band*.25);g.strokeStyle=rgba(E,.55);g.lineWidth=band*.75;g.stroke();          // the rim slope
  ring(-band*.2);g.strokeStyle='rgba(0,0,0,.22)';g.lineWidth=band*.35;g.stroke();    // inner foot shadow
  ring(-band*.08);g.strokeStyle=rgba(mixHex(E,'#ffffff',.35),.45);g.lineWidth=Math.max(.8,band*.06);g.stroke(); // lit lip
  if(p.edgeGlow>0){g.globalCompositeOperation='lighter';ring(band*.05);g.strokeStyle=rgba(p.ember||E,p.edgeGlow);g.lineWidth=Math.max(1,band*.07);g.setLineDash([band*2.2,band*1.4,band*.6,band*1.8]);g.stroke();g.setLineDash([]);g.globalCompositeOperation='source-over'}
  // machine geometry on the boundary: ticks every 1 degree, majors every 6, revealed with the machinery
  if(machA>.02){g.strokeStyle=rgba(p.mach,clamp(machA*1.3,0,1));g.lineWidth=Math.max(.6,zoom*.9);g.beginPath();for(let i=0;i<360;i++){const a=i/360*TAU,rr=R*wob(a)-band*.45,l=(i%6===0?12:4)*zoom;g.moveTo(X+Math.cos(a)*rr,Y+Math.sin(a)*rr);g.lineTo(X+Math.cos(a)*(rr-l),Y+Math.sin(a)*(rr-l))}g.stroke()}
  g.restore()}
