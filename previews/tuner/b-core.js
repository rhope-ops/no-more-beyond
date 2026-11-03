'use strict';
/* ================= colour math ================= */
const TAU=Math.PI*2, clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
function hexRgb(h){h=h.replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h,16);return[n>>16&255,n>>8&255,n&255]}
function rgbHex(r,g,b){return'#'+[r,g,b].map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,'0')).join('')}
function mixHex(a,b,t){const A=hexRgb(a),B=hexRgb(b);return rgbHex(lerp(A[0],B[0],t),lerp(A[1],B[1],t),lerp(A[2],B[2],t))}
function rgba(h,a){const c=hexRgb(h);return`rgba(${c[0]},${c[1]},${c[2]},${a})`}
const toLin=v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)};
const fromLin=v=>255*(v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055);
const CVD={protan:[.152286,1.052583,-.204868,.114503,.786281,.099216,-.003882,-.048116,1.051998],deutan:[.367322,.860646,-.227968,.280085,.672501,.047413,-.01182,.04294,.968881]};
function simulate(rgb,kind){if(!kind)return rgb;const m=CVD[kind],l=rgb.map(toLin);return[0,1,2].map(i=>fromLin(clamp(m[i*3]*l[0]+m[i*3+1]*l[1]+m[i*3+2]*l[2],0,1)))}
function lab(rgb){const[r,g,b]=rgb.map(toLin);let x=(r*.4124+g*.3576+b*.1805)/.95047,y=r*.2126+g*.7152+b*.0722,z=(r*.0193+g*.1192+b*.9505)/1.08883;
  const f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;x=f(x);y=f(y);z=f(z);return[116*y-16,500*(x-y),200*(y-z)]}
const dE=(a,b,kind)=>{const A=lab(simulate(a,kind)),B=lab(simulate(b,kind));return Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2])};
const lum=rgb=>{const[r,g,b]=rgb.map(toLin);return .2126*r+.7152*g+.0722*b};
const ratio=(a,b)=>{const A=lum(a),B=lum(b);return(Math.max(A,B)+.05)/(Math.min(A,B)+.05)};
const Lstar=rgb=>lab(rgb)[0];
function rng(seed){let s=(Math.floor(seed)%2147483646)+1;return()=>(s=(s*16807)%2147483647)/2147483647}
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return c};

/* ================= locked rule colours (art-style.md §1) ================= */
const LOCKED={sys:'#41e6ff',sysDeep:'#0e5f6b',danger:'#ff4d1f',dangerCore:'#fff1e8',nvn:'#c8a6ff',nvnText:'#ead8ff',ovr:'#8fb7ff',vit:'#5cf2b0',omni:'#f6fbff',amber:'#ffb43a',safe:'#5cf2b0'};
let PAL={}; // live palette = LOCKED + tunable palette item
function P(){return PAL}

/* ================= enemy shape kit (ported from neon-art.js, parameterised) ================= */
function poly(g,pts){g.beginPath();g.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1]);g.closePath()}
function facet(g,pts,fill,stroke,lw){poly(g,pts);if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=lw;g.stroke()}}
function hullCols(p){const c=P();return[mixHex(c.obsidian,c.obsidianLit,clamp(p.facet,0,1.5)),c.obsidian]}
function diamond(g,x,y,r,h,w,rim,lw,rank,p){
  const[lit,dk]=hullCols(p),T=[x,y-r*h],L=[x-r*w,y-r*.1],B=[x,y+r*.9],R=[x+r*w,y-r*.1];
  facet(g,[T,L,B],lit);facet(g,[T,R,B],dk);g.lineJoin='miter';g.miterLimit=10;
  facet(g,[T,L,B,R],null,rim,lw);
  if(rank>=2){const s=ST(),k=1+s.outerGap;facet(g,[[x,y-r*.1-(r*h-r*.1)*k],[x-r*w*k,y-r*.1],[x,y-r*.1+r*1.0*k],[x+r*w*k,y-r*.1]],null,rgba(rim,s.outerAlpha),lw*.6)}
  g.globalAlpha=.5;g.beginPath();g.moveTo(T[0],T[1]);g.lineTo(B[0],B[1]);g.strokeStyle=rim;g.lineWidth=lw*.55;g.stroke();g.globalAlpha=1;
  if(rank>=1){const k=.6;facet(g,[[x,y-r*h*k],[x-r*w*k,y-r*.1],[x,y+r*.9*k],[x+r*w*k,y-r*.1]],null,rgba(rim,.6),lw*.55)}
}
let EYE_TIER=0;const ST=()=>state.vals['enemy-states'];
function eyes(g,x,y,r,n,sc){const c=P(),s=ST(),ft=EYE_TIER,sp=r*.3*sc;if(ft>0&&s.flareGlow>0){const q=g.createRadialGradient(x,y,0,x,y,r*(.45+.12*ft));q.addColorStop(0,rgba(c.danger,s.flareGlow*ft));q.addColorStop(1,rgba(c.danger,0));g.fillStyle=q;g.beginPath();g.arc(x,y,r*(.45+.12*ft),0,TAU);g.fill()}
  for(let i=0;i<n;i++){const ex=x+(i-(n-1)/2)*sp,ey=y+Math.abs(i-(n-1)/2)*r*.06,hh=r*.24*sc*(1+s.flareLen*ft),ww=Math.max(.8,r*.07*sc);
  g.fillStyle=c.danger;g.beginPath();g.moveTo(ex,ey-hh);g.lineTo(ex+ww,ey);g.lineTo(ex,ey+hh);g.lineTo(ex-ww,ey);g.closePath();g.fill();
  g.fillStyle=c.dangerCore;g.beginPath();g.moveTo(ex,ey-hh*.5);g.lineTo(ex+ww*.35,ey);g.lineTo(ex,ey+hh*.5);g.lineTo(ex-ww*.35,ey);g.closePath();g.fill()}}
function blade(g,a,b,tip,rim,lw,lit,p){const[L,D]=hullCols(p);facet(g,[a,tip,b],lit?L:D);g.strokeStyle=rim;g.lineWidth=lw;g.lineJoin='miter';g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(tip[0],tip[1]);g.lineTo(b[0],b[1]);g.stroke()}
function orbitHalf(g,x,cy,rx,ry,rim,lw,back,spin,n){n=n||24;g.strokeStyle=rim;g.lineWidth=lw;g.beginPath();g.ellipse(x,cy,rx,ry,0,back?Math.PI:0,back?TAU:Math.PI);g.stroke();
  g.beginPath();for(let i=0;i<n;i++){const a=i/n*TAU+(spin||0),sn=Math.sin(a);if(back?sn>0:sn<=0)continue;const co=Math.cos(a),l=i%(n/4)===0?.12:.05;g.moveTo(x+co*rx,cy+sn*ry);g.lineTo(x+co*rx*(1+l),cy+sn*ry*(1+l*.9))}g.stroke()}
const pt=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];

const FAMILY={
  shiver(g,x,y,r,lw,rim,rank,p){diamond(g,x,y,r,p.height,p.width,rim,lw,rank,p);eyes(g,x,y-r*.5,r,1+rank,p.eye)},
  scythe(g,x,y,r,lw,rim,rank,p){const[Lc,Dc]=hullCols(p),w=p.width,T=[x,y-r*p.height],L=[x-r*w,y+r*.6],N=[x,y+r*.05],R=[x+r*w,y+r*.6];
    // small flair, shape unchanged: a notched crest on the apex and short barbs swept back from the wing tips
    if(p.flair>0){const f=p.flair;blade(g,[x-r*.12,y-r*p.height*.86],[x+r*.12,y-r*p.height*.86],[x,y-r*(p.height+f*.7)],rim,lw*.7,true,p);
      for(const sd of[-1,1])blade(g,[x+sd*r*w*.82,y+r*.5],[x+sd*r*w*.7,y+r*.58],[x+sd*r*(w+f*.35),y+r*(.6+f*.55)],rim,lw*.7,sd<0,p)}
    facet(g,[T,L,N],Lc);facet(g,[T,N,R],Dc);g.lineJoin='miter';facet(g,[T,L,N,R],null,rim,lw);if(rank>=2){const k=1+ST().outerGap;facet(g,[[x,y-r*p.height*k],[x-r*w*k,y+r*.6*k],[x,y+r*.05+r*.2*k],[x+r*w*k,y+r*.6*k]],null,rgba(rim,ST().outerAlpha),lw*.6)}
    g.globalAlpha=.5;g.strokeStyle=rim;g.lineWidth=lw*.55;g.beginPath();g.moveTo(T[0],T[1]);g.lineTo(N[0],N[1]);g.stroke();g.globalAlpha=1;
    if(rank>=1)facet(g,[[x,y-r*p.height*.6],[x-r*w*.6,y+r*.38],[x,y+r*.05],[x+r*w*.6,y+r*.38]],null,rgba(rim,.55),lw*.55);eyes(g,x,y-r*.4,r*.85,1+rank,p.eye)},
  vector(g,x,y,r,lw,rim,rank,p){const f=p.fin,s=p.sweep;
    blade(g,[x-r*.35,y-r*.2],[x-r*.2,y+r*.5],[x-r*(.5+f*.85),y+r*(.3+f*s)],rim,lw*.85,true,p);blade(g,[x+r*.35,y-r*.2],[x+r*.2,y+r*.5],[x+r*(.5+f*.85),y+r*(.3+f*s)],rim,lw*.85,false,p);
    diamond(g,x,y,r*.48,p.height,p.width,rim,lw,rank,p);eyes(g,x,y-r*.9,r*.75,1+rank,p.eye)},
  stalker(g,x,y,r,lw,rim,rank,p){const[Lc,Dc]=hullCols(p),w=p.width,h=p.height,TL=[x-r*w,y-r*h*.55],TR=[x+r*w,y-r*h*.55],B=[x,y+r*h*.5],N=[x,y-r*h*.55+r*h*p.notch];
    // V body: an inverted triangle notched at the top; short claws hang from both wing tips
    if(p.claw>0)for(const sd of[-1,1]){const T=sd<0?TL:TR;blade(g,T,pt(T,B,.22),[T[0]-sd*r*w*.05,T[1]+r*p.claw*h*.5],rim,lw*.75,sd<0,p)}
    facet(g,[TL,N,B],Lc);facet(g,[N,TR,B],Dc);g.lineJoin='miter';g.miterLimit=10;facet(g,[TL,N,TR,B],null,rim,lw);
    g.globalAlpha=.5;g.strokeStyle=rim;g.lineWidth=lw*.55;g.beginPath();g.moveTo(N[0],N[1]);g.lineTo(B[0],B[1]);g.stroke();g.globalAlpha=1;
    const ctr=[x,(TL[1]+B[1])/2],sc=(q,k)=>[ctr[0]+(q[0]-ctr[0])*k,ctr[1]+(q[1]-ctr[1])*k];
    if(rank>=1)facet(g,[sc(TL,.6),sc(N,.6),sc(TR,.6),sc(B,.6)],null,rgba(rim,.6),lw*.55);
    if(rank>=2){const k=1+ST().outerGap;facet(g,[sc(TL,k),sc(N,k),sc(TR,k),sc(B,k)],null,rgba(rim,ST().outerAlpha),lw*.6)}
    eyes(g,x,(N[1]+B[1])/2-r*.15,r*.85,1+rank,p.eye)},
  lancer(g,x,y,r,lw,rim,rank,p){const h=p.height;
    blade(g,[x-r*.13,y-r*h*.82],[x+r*.13,y-r*h*.82],[x,y-r*(h+p.lance)],rim,lw*.8,true,p);
    diamond(g,x,y,r,h,p.width,rim,lw,rank,p);g.strokeStyle=rim;g.lineWidth=lw*.9;g.lineJoin='miter';
    const va=p.visor;g.beginPath();g.moveTo(x-r*.62*p.width,y-r*.15);g.lineTo(x,y-r*(.15+va));g.lineTo(x+r*.62*p.width,y-r*.15);g.stroke();eyes(g,x,y-r*.42,r*1.1,1+rank,p.eye)},
  hierarch(g,x,y,r,lw,rim,rank,p){const h=p.height,T=[x,y-r*h],L=[x-r*p.width,y-r*.1],R=[x+r*p.width,y-r*.1];
    for(let i=0;i<p.tiers;i++)for(const sd of[-1,1]){const E=sd<0?L:R,k1=.18+i*.26,k2=k1+.2,a=pt(T,E,k1),b=pt(T,E,k2),ang=-Math.PI/2+sd*(p.spread+i*.42),len=r*p.crown*(1-i*.22),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      blade(g,a,b,[m[0]+Math.cos(ang)*len,m[1]+Math.sin(ang)*len],rim,lw*.85,sd<0,p)}
    diamond(g,x,y,r,h,p.width,rim,lw,Math.max(1,rank),p);
    // command node: an NVN diamond at the crown, the origin point of every enslavement link
    const nv=P().nvn,ny=y-r*h*.62,ns=r*.2*p.node;g.fillStyle=nv;g.globalAlpha=.9;g.beginPath();g.moveTo(x,ny-ns);g.lineTo(x+ns*.7,ny);g.lineTo(x,ny+ns);g.lineTo(x-ns*.7,ny);g.closePath();g.fill();g.globalAlpha=1;
    eyes(g,x,y-r*.25,r,Math.min(3,1+rank),p.eye)},
  monolith(g,x,y,r,lw,rim,rank,p){const h=p.height,w=p.width,[Lc,Dc]=hullCols(p);
    // projected shield: a faceted energy arc held in front by two emitter prongs (emitters attached, field is light)
    // projected shield: a curved wall of light standing in front (toward the camera), held by two emitter prongs
    const sy=y+r*p.dist,span=p.arc,R0=r*w*p.reach,hS=r*1.1,seg=8,pts=[];for(let i=0;i<=seg;i++){const a=Math.PI/2-span/2+span*i/seg;pts.push([x+Math.cos(a)*R0,sy-r*.3+Math.sin(a)*R0*.42])}
    g.save();g.globalAlpha=p.field*.32;g.fillStyle=rim;g.beginPath();pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));for(let i=seg;i>=0;i--)g.lineTo(pts[i][0],pts[i][1]-hS);g.closePath();g.fill();
    g.globalAlpha=p.field;g.strokeStyle=rim;g.lineWidth=lw*.8;g.lineJoin='miter';g.beginPath();pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]-hS):g.moveTo(q[0],q[1]-hS));g.stroke();
    g.globalAlpha=p.field*.6;g.lineWidth=lw*.55;g.beginPath();pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));for(let i=0;i<=seg;i+=2){g.moveTo(pts[i][0],pts[i][1]);g.lineTo(pts[i][0],pts[i][1]-hS)}g.stroke();g.restore();
    for(const sd of[-1,1])blade(g,[x+sd*r*w*.35,y+r*.45],[x+sd*r*w*.6,y+r*.2],[x+sd*r*w*.95,y+r*(.6+p.dist*.6)],rim,lw*.8,sd<0,p);
    const T=[x,y-r*h],L=[x-r*w,y],B=[x,y+r*.95],Rt=[x+r*w,y],sh=[x,y-r*h*.45];
    facet(g,[T,L,B],Lc);facet(g,[T,Rt,B],Dc);g.lineJoin='miter';
    facet(g,[T,L,B,Rt],null,rim,lw*1.2);if(rank>=2){const k=1+ST().outerGap;facet(g,[[x,y-r*h*k],[x-r*w*k,y],[x,y+r*.95*k],[x+r*w*k,y]],null,rgba(rim,ST().outerAlpha),lw*.6)}
    g.strokeStyle=rgba(rim,.5);g.lineWidth=lw*.6;g.beginPath();g.moveTo(L[0],L[1]);g.lineTo(sh[0],sh[1]);g.lineTo(Rt[0],Rt[1]);g.moveTo(T[0],T[1]);g.lineTo(sh[0],sh[1]);g.moveTo(sh[0],sh[1]);g.lineTo(B[0],B[1]);g.stroke();
    if(rank>=1)facet(g,[[x,y-r*h*.6],[x-r*w*.6,y],[x,y+r*.55],[x+r*w*.6,y]],null,rgba(rim,.55),lw*.55);
    eyes(g,x,y-r*h*.2,r*1.1,1+rank,p.eye)},
  rampart(g,x,y,r,lw,rim,rank,p){const[Lc,Dc]=hullCols(p);
    diamond(g,x,y,r,p.height,p.width,rim,lw,rank,p);eyes(g,x,y-r*.5,r,1+rank,p.eye);
    // W-shaped physical shield plate carried in front of the lower body, below the sensors
    const pw=p.plateW,th=r*p.plateT,bv=th*.38,y0=y+r*p.plateY,dp=r*p.dip,top=[[x-r*pw,y0],[x-r*pw*.5,y0+dp],[x,y0+dp*.3],[x+r*pw*.5,y0+dp],[x+r*pw,y0]],up=top.map(q=>[q[0],q[1]-bv]),bot=top.map(q=>[q[0],q[1]+th]);
    const c=P();g.lineJoin='miter';g.miterLimit=10;
    // top face (lit) then front face: reads as a solid slab, not light
    for(let i=0;i<4;i++)facet(g,[up[i],up[i+1],top[i+1],top[i]],mixHex(c.obsidianHi||'#1f2530',rim,.18));
    facet(g,[top[0],top[1],top[2],bot[2],bot[1],bot[0]],Lc);facet(g,[top[2],top[3],top[4],bot[4],bot[3],bot[2]],Dc);
    poly(g,[...up,...[top[4]],...bot.slice().reverse(),top[0]]);g.strokeStyle=rim;g.lineWidth=lw*1.3;g.stroke();
    g.globalAlpha=.6;g.lineWidth=lw*.6;g.beginPath();for(let i=0;i<5;i++){g.moveTo(up[i][0],up[i][1]);g.lineTo(top[i][0],top[i][1])}for(let i=0;i<4;i++){g.moveTo(top[i][0],top[i][1]);g.lineTo(top[i+1][0],top[i+1][1])}for(const i of[1,2,3]){g.moveTo(top[i][0],top[i][1]);g.lineTo(bot[i][0],bot[i][1])}g.stroke();g.globalAlpha=1;
    g.fillStyle=rgba(rim,.75);for(let i=0;i<4;i++){const m=[(top[i][0]+top[i+1][0])/2,(top[i][1]+top[i+1][1])/2+th*.5],s=Math.max(.6,r*.05);g.fillRect(m[0]-s,m[1]-s,s*2,s*2)}},
  torrent(g,x,y,r,lw,rim,rank,p){const h=p.height,w=p.width;
    // twin launch prongs attached to the upper flanks; short rear thruster fins at the base
    for(const sd of[-1,1]){const T=[x,y-r*h],E=[x+sd*r*w,y-r*.1],a=pt(T,E,.35),b=pt(T,E,.6);
      blade(g,a,b,[x+sd*r*p.gap,y-r*(h+p.prong)],rim,lw*.8,sd<0,p);
      blade(g,[x+sd*r*w*.3,y+r*.6],[x+sd*r*w*.55,y+r*.4],[x+sd*r*w*1.05,y+r*1.05],rim,lw*.75,sd<0,p)}
    diamond(g,x,y,r,h,w,rim,lw,rank,p);eyes(g,x,y-r*.35,r*.9,1+rank,p.eye)}
};
/* ---------- live overlays: rank ring (Innumeral, Prime), Hierarch link glow, external NVN, NVN shield ---------- */
const rankScale=rank=>{const s=ST();return[1,s.s1,s.s2,s.s3][rank]||1};
function enemyBack(g,fam,p,rank,x,y,rs,lw,t,st){const s=ST(),rim=P()[p.role]||P().bone;if((st.nvn||0)>.02&&rs>=s.dotZoom)glow(g,x,y-rs*.3,rs*2.4,P().nvn,st.nvn*s.core*.4);
  if(fam==='hierarch'){const L=st.links||0,pul=1+s.hgPulse*Math.sin(t*(.3+s.hgRate*L)*TAU);glow(g,x,y-rs*p.height*(1+s.haloLift)-rs*.2,rs*(1.2+s.hgSize*L*3),P().nvn,Math.min(.9,(s.hgBase+s.hgPer*L)*s.haloGlow*pul));return}
  if(rank>=2&&rs>=3)orbitHalf(g,x,y+rs*.3,rs*2*Math.max(1,p.width*.8),rs*.95,rgba(rim,s.ringAlpha),lw*.7,true,t*(rank>=3?s.ringSpeed3:s.ringSpeed2),rank>=3?s.ringTicks3:s.ringTicks2)}
function enemyFront(g,fam,p,rank,x,y,rs,lw,t,st,spr){const s=ST(),c=P(),rim=c[p.role]||c.bone,nv=st.nvn||0,sh=st.shield||0,cy=y-rs*.3;
  if(fam==='hierarch')haloEye(g,x,y-rs*p.height*(1+s.haloLift),rs,lw,t,st.links||0,s);
  if(fam!=='hierarch'&&rank>=2&&rs>=3)orbitHalf(g,x,y+rs*.3,rs*2*Math.max(1,p.width*.8),rs*.95,rgba(rim,s.ringAlpha),lw*.7,false,t*(rank>=3?s.ringSpeed3:s.ringSpeed2),rank>=3?s.ringTicks3:s.ringTicks2);
  if(nv>.02){if(rs<s.dotZoom){g.fillStyle=c.nvn;g.globalAlpha=Math.min(1,.5+nv);g.fillRect(x-1,cy-1,2,2);g.globalAlpha=1}
    else{const a=nv*s.core;if(spr){const inner=spriteInner(spr);g.save();g.globalCompositeOperation='lighter';g.globalAlpha=Math.min(1,a*.85);g.drawImage(inner,x-spr.ax,y-spr.ay);g.restore()}
      g.strokeStyle=rgba(c.nvnText,Math.min(1,a));g.lineWidth=Math.max(.8,lw*.8);g.beginPath();g.moveTo(x,y-rs*p.height*.6);g.lineTo(x,y+rs*.5);g.stroke();
      const n=Math.round(nv*s.motes);for(let i=0;i<n;i++){const ph=((t*s.moteSpeed+i/n+(x*.013))%1+1)%1,mx=x+Math.sin(i*2.4+t*1.3)*rs*.9,my=cy-ph*rs*2.6,ms=Math.max(1,rs*.1);glow(g,mx,my,ms*3,c.nvn,(1-ph)*.5);g.fillStyle=rgba(c.nvnText,(1-ph));g.beginPath();g.moveTo(mx,my-ms);g.lineTo(mx+ms*.7,my);g.lineTo(mx,my+ms);g.lineTo(mx-ms*.7,my);g.closePath();g.fill()}}}
  if(sh>.02&&spr&&rs>=2.5){const shell=spriteShell(spr),a=sh*s.shell,gl=Math.pow(Math.max(0,Math.sin(t*1.6+x*.02+y*.013)),8);g.save();g.globalAlpha=Math.min(1,a);g.drawImage(shell,x-spr.ax,y-spr.ay);
    g.globalCompositeOperation='lighter';g.globalAlpha=Math.min(1,a*(.25+gl*.9));g.drawImage(shell,x-spr.ax,y-spr.ay);g.restore();glow(g,x,cy,rs*1.6,s.shieldCol,a*.18)}}
function drawEnemy(g,fam,p,rank,x,y,r,lw,t,st){st=st||{};const rs=r*p.size*rankScale(rank),L=lw*p.rim,rim=P()[p.role]||P().bone;EYE_TIER=st.tier||0;
  const spr=(st.nvn>.02||st.shield>.02)?enemySprite(fam,p,rank,r,state.ver,st.tier):null;EYE_TIER=st.tier||0;
  enemyBack(g,fam,p,rank,x,y,rs,L,t||0,st);FAMILY[fam](g,x,y,rs,L,rim,rank,p);enemyFront(g,fam,p,rank,x,y,rs,L,t||0,st,spr);EYE_TIER=0}
// sprite cache for crowds: the body (with sensor flare) bakes once per family/rank/tier/size; rings, glows, NVN and shields draw live
const spriteCache=new Map();
function enemySprite(fam,p,rank,r,ver,tier){tier=tier||0;const key=fam+'|'+rank+'|'+tier+'|'+Math.round(r*4)/4+'|'+ver;let s=spriteCache.get(key);if(s)return s;
  const rs=r*p.size*rankScale(rank),S=Math.ceil(rs*7+8),c=mk(S,S),g=c.getContext('2d');EYE_TIER=tier;FAMILY[fam](g,S/2,S*.56,rs,Math.max(.9,r*.16)*p.rim,P()[p.role]||P().bone,rank,p);EYE_TIER=0;s={c,ax:S/2,ay:S*.56,rs};
  if(spriteCache.size>1200)spriteCache.clear();spriteCache.set(key,s);return s}
function drawCrowd(g,fam,rank,x,y,r,t,st){const p=state.vals['enemy-'+fam],s=enemySprite(fam,p,rank,r,state.ver,st&&st.tier),lw=Math.max(.9,r*.16)*p.rim;
  if(fam==='hierarch'||rank>=2||(st&&st.nvn>.02))enemyBack(g,fam,p,rank,x,y,s.rs,lw,t,st||{});g.drawImage(s.c,x-s.ax,y-s.ay);enemyFront(g,fam,p,rank,x,y,s.rs,lw,t,st||{},s)}

/* masks derived from a baked body sprite (made on first use, cached with it) */
function spriteShell(spr){if(spr.shell)return spr.shell;const s=ST(),S=spr.c.width,c=mk(S,S),g=c.getContext('2d'),k=1+s.shellGap,k2=1+s.shellGap*.3,sc=(kk)=>{g.setTransform(kk,0,0,kk,spr.ax*(1-kk),spr.ay*(1-kk))};
  sc(k);g.drawImage(spr.c,0,0);g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-in';const q=g.createLinearGradient(0,0,S,S);q.addColorStop(0,mixHex(s.shieldCol,'#ffffff',.55));q.addColorStop(.5,s.shieldCol);q.addColorStop(1,mixHex(s.shieldCol,'#000000',.2));g.fillStyle=q;g.fillRect(0,0,S,S);
  g.globalCompositeOperation='destination-out';sc(k2);g.drawImage(spr.c,0,0);spr.shell=c;return c}
function spriteInner(spr){if(spr.inner)return spr.inner;const S=spr.c.width,c=mk(S,S),g=c.getContext('2d');g.drawImage(spr.c,0,0);g.globalCompositeOperation='source-in';const q=g.createRadialGradient(spr.ax,spr.ay-spr.rs*.4,0,spr.ax,spr.ay-spr.rs*.4,spr.rs*1.6);q.addColorStop(0,P().nvn);q.addColorStop(.6,rgba(P().nvn,.55));q.addColorStop(1,rgba(P().nvn,0));g.fillStyle=q;g.fillRect(0,0,S,S);spr.inner=c;return c}

/* Hierarch halo: a sharp, angular eye floating over the crown. Brightness, size and pulse grow with links. */
function haloEye(g,x,y,rs,lw,t,L,s){const c=P();if(rs<3){g.fillStyle=c.nvn;g.fillRect(x-1,y-1,2,2);return}
  const pul=1+s.hgPulse*Math.sin(t*(.3+s.hgRate*L)*TAU),a=Math.min(1,(s.hgBase+s.hgPer*L)*pul),w=rs*s.haloSize*(1+s.hgSize*L)*.95,h=w*.42,lwd=Math.max(.9,lw*.85);
  const E=[[x-w,y],[x-w*.38,y-h],[x+w*.38,y-h],[x+w,y],[x+w*.38,y+h],[x-w*.38,y+h]];
  g.save();g.lineJoin='miter';g.miterLimit=12;poly(g,E);g.fillStyle=rgba(c.nvn,a*.14);g.fill();g.strokeStyle=rgba(c.nvn,a);g.lineWidth=lwd;g.stroke();
  // lid spurs: short angular rays above the eye
  g.beginPath();for(const k of[-1,-.45,0,.45,1]){const bx=x+k*w*.42,by=y-h*(1-Math.abs(k)*.15);g.moveTo(bx,by-h*.2);g.lineTo(bx+k*w*.12,by-h*(.75+.25*(1-Math.abs(k))))}g.strokeStyle=rgba(c.nvn,a*.8);g.lineWidth=lwd*.8;g.stroke();
  // iris (diamond) and a vertical slit pupil
  const ir=h*.8;poly(g,[[x,y-ir],[x+ir*.8,y],[x,y+ir],[x-ir*.8,y]]);g.fillStyle=rgba(c.nvnText,a*.9);g.fill();
  g.fillStyle=rgba(c.danger,Math.min(1,a+.2));poly(g,[[x,y-ir*.8],[x+ir*.16,y],[x,y+ir*.8],[x-ir*.16,y]]);g.fill();
  glow(g,x,y,w*1.1,c.nvn,a*.35);g.restore()}
