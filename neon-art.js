/* Tactical Neon art (docs/art-style.md). Owns every procedural sprite and the terrain tile.
   Everything is drawn once into canvases at load and copied at runtime; nothing here runs per frame
   except NEON.drawPlayer / drawSpire / drawBoss, which only drawImage cached bakes or stroke a few paths.
   Families are modular: GAME.art.families maps a probe id to a drawer name and role; add a drawer to FAMILY
   and a catalog entry to introduce a new enemy family. */
const NEON=(()=>{
'use strict';
const TAU=Math.PI*2;
const P=()=>GAME.palette;
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return c};
const clamp=(v,a,b)=>v<a?a:v>b?b:v,BOSSP={facet:1};
function hexRgb(h){h=h.replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const v=parseInt(h,16);return[v>>16&255,v>>8&255,v&255]}
function rgbHex(r,g,b){return'#'+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('')}
function mixHex(a,b,t){const A=hexRgb(a),B=hexRgb(b);return rgbHex(A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t)}
const RGB_CACHE=new Map(),RGBA_CACHE=new Map();
function rgba(h,a){const q=a<=0?0:a>=1?256:Math.round(a*256),k=h+'|'+q;let v=RGBA_CACHE.get(k);if(v)return v;let c=RGB_CACHE.get(h);if(!c){c=hexRgb(h);RGB_CACHE.set(h,c)}v=`rgba(${c[0]},${c[1]},${c[2]},${(q/256).toFixed(4)})`;if(RGBA_CACHE.size>4096)RGBA_CACHE.clear();RGBA_CACHE.set(k,v);return v}
/* ---------- enemy shape kit (ported from the Visual Tuner, previews/tuner/b-core.js): symmetric, acute, every part attached ---------- */
function poly(g,pts){g.beginPath();g.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1]);g.closePath()}
function facet(g,pts,fill,stroke,lw){poly(g,pts);if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=lw;g.stroke()}}
function hullCols(p){const c=P();return[mixHex(c.obsidian,c.obsidianLit,clamp(p?p.facet:1,0,1.5)),c.obsidian]}
function diamond(g,x,y,r,h,w,rim,lw,rank,p){
  const[lit,dk]=hullCols(p),T=[x,y-r*h],L=[x-r*w,y-r*.1],B=[x,y+r*.9],R=[x+r*w,y-r*.1];
  facet(g,[T,L,B],lit);facet(g,[T,R,B],dk);g.lineJoin='miter';g.miterLimit=10;
  facet(g,[T,L,B,R],null,rim,lw);
  if(rank>=2){const s=ST(),k=1+s.outerGap;facet(g,[[x,y-r*.1-(r*h-r*.1)*k],[x-r*w*k,y-r*.1],[x,y-r*.1+r*1.0*k],[x+r*w*k,y-r*.1]],null,rgba(rim,s.outerAlpha),lw*.6)}
  g.globalAlpha=.5;g.beginPath();g.moveTo(T[0],T[1]);g.lineTo(B[0],B[1]);g.strokeStyle=rim;g.lineWidth=lw*.55;g.stroke();g.globalAlpha=1;
  if(rank>=1){const k=.6;facet(g,[[x,y-r*h*k],[x-r*w*k,y-r*.1],[x,y+r*.9*k],[x+r*w*k,y-r*.1]],null,rgba(rim,.6),lw*.55)}
}
let EYE_TIER=0;const ST=()=>GAME.art.states;
function eyes(g,x,y,r,n,sc){sc=sc||1;const c=P(),s=ST(),ft=EYE_TIER,sp=r*.3*sc;if(ft>0&&s.flareGlow>0){const q=g.createRadialGradient(x,y,0,x,y,r*(.45+.12*ft));q.addColorStop(0,rgba(c.danger,s.flareGlow*ft));q.addColorStop(1,rgba(c.danger,0));g.fillStyle=q;g.beginPath();g.arc(x,y,r*(.45+.12*ft),0,TAU);g.fill()}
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
function familyOf(type){const f=GAME.art.families[type]||GAME.art.families.default,p=GAME.art.enemies[f.art]||GAME.art.enemies.shiver;return{name:FAMILY[f.art]?f.art:'shiver',p,rim:P()[p.role]||P().bone}}
function drawProbe(g,type,rank,x,y,r,lw){const f=familyOf(type);FAMILY[f.name](g,x,y,r,lw*f.p.rim,f.rim,rank,f.p)}


/* ---------- live enemy overlays (design §11; GAME.art.states). Drawn in screen pixels by system-world drawEnemyStates. ---------- */
const glowStamps=new Map();
function glow(g,x,y,r,col,a){if(a<=0||r<=0)return;let c=glowStamps.get(col);if(!c){c=mk(64,64);const q=c.getContext('2d'),gr=q.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,rgba(col,.9));gr.addColorStop(.35,rgba(col,.35));gr.addColorStop(1,rgba(col,0));q.fillStyle=gr;q.fillRect(0,0,64,64);glowStamps.set(col,c)}
  const o=g.globalCompositeOperation,al=g.globalAlpha;g.globalCompositeOperation='lighter';g.globalAlpha=al*Math.min(1,a);g.drawImage(c,x-r,y-r,r*2,r*2);g.globalCompositeOperation=o;g.globalAlpha=al}
function haloEye(g,x,y,rs,lw,t,L){const s=ST(),c=P();if(rs<3){g.fillStyle=c.nvn;g.fillRect(x-1,y-1,2,2);return}
  haloEyeAt(g,x,y,rs,lw,L,haloAlpha(t,L))}
function haloAlpha(t,L){const s=ST(),pul=1+s.hgPulse*Math.sin(t*(.3+s.hgRate*L)*TAU);return Math.min(1,(s.hgBase+s.hgPer*L)*pul)}
function haloEyeAt(g,x,y,rs,lw,L,a){const s=ST(),c=P(),w=rs*s.haloSize*(1+s.hgSize*L)*.95,h=w*.42,lwd=Math.max(.9,lw*.85);
  glow(g,x,y,rs*(1.2+s.hgSize*L*3),c.nvn,Math.min(.9,a*s.haloGlow));const E=[[x-w,y],[x-w*.38,y-h],[x+w*.38,y-h],[x+w,y],[x+w*.38,y+h],[x-w*.38,y+h]];
  g.save();g.lineJoin='miter';g.miterLimit=12;poly(g,E);g.fillStyle=rgba(c.nvn,a*.14);g.fill();g.strokeStyle=rgba(c.nvn,a);g.lineWidth=lwd;g.stroke();
  g.beginPath();for(const k of[-1,-.45,0,.45,1]){const bx=x+k*w*.42,by=y-h*(1-Math.abs(k)*.15);g.moveTo(bx,by-h*.2);g.lineTo(bx+k*w*.12,by-h*(.75+.25*(1-Math.abs(k))))}g.strokeStyle=rgba(c.nvn,a*.8);g.lineWidth=lwd*.8;g.stroke();
  const ir=h*.8;poly(g,[[x,y-ir],[x+ir*.8,y],[x,y+ir],[x-ir*.8,y]]);g.fillStyle=rgba(c.nvnText,a*.9);g.fill();g.fillStyle=rgba(c.danger,Math.min(1,a+.2));poly(g,[[x,y-ir*.8],[x+ir*.16,y],[x,y+ir*.8],[x-ir*.16,y]]);g.fill();glow(g,x,y,w*1.1,c.nvn,a*.35);g.restore()}

/* Overlay stamps (v53, FPS): the Hierarch eye-halo and the external-NVN glow+seam were ~0.25 ms each per frame as live paths/glows
   (mixed-4000: 12.4 ms for 48 overlays at 1.5x). Each is baked once per (size step, links/fill step) at alpha 1 and drawn as one image
   with globalAlpha = the live pulse/fill alpha. Size steps are 2^(1/4) apart (<= 9% rescale); the cache is bounded. */
const STAMPS=new Map();
function stampKey(kind,rs,step){const b=Math.round(Math.log2(Math.max(2,rs))*4);return[kind+b+'|'+step,Math.pow(2,b/4)]}
function stamp(kind,rs,step,bake){const[k,ref]=stampKey(kind,rs,step);let o=STAMPS.get(k);if(!o){if(STAMPS.size>192)STAMPS.clear();const d=(typeof dpr!=='undefined'&&dpr)||1;o=bake(ref*d);o.ref=ref*d;o.d=d;STAMPS.set(k,o)}return o}
function drawStamp(g,o,x,y,rs,alpha){if(alpha<=0)return;const k=rs/(o.ref/o.d)/o.d,al=g.globalAlpha;g.globalAlpha=al*Math.min(1,alpha);g.drawImage(o.c,x-o.ax*k,y-o.ay*k,o.c.width*k,o.c.height*k);g.globalAlpha=al}
const LINK_STEPS=[0,1,2,3,4,6,8,12,16,24,32,48,64,96];
function linkStep(L){let i=0;while(i<LINK_STEPS.length-1&&LINK_STEPS[i+1]<=L)i++;return i}
function bakeHalo(R,L){const s=ST(),lw=Math.max(.9,R*.16),ext=R*(1.2+s.hgSize*L*3)+4,wv=R*s.haloSize*(1+s.hgSize*L)*.95*1.1+4,half=Math.ceil(Math.max(ext,wv)),c=mk(half*2,half*2),g=c.getContext('2d');
  haloEyeAt(g,half,half,R,lw,L,1);return{c,ax:half,ay:half}}
function bakeNvn(R,f){const s=ST(),c0=P(),half=Math.ceil(R*2.6+4),hgt=Math.ceil(R*2.6+4),c=mk(half*2,hgt*2),g=c.getContext('2d'),lw=Math.max(.9,R*.16),a=f*s.core,x=half,cy=hgt;
  glow(g,x,cy,R*2.4,c0.nvn,a*.45);glow(g,x,cy,R*1.1,c0.nvnText,a*.35);g.strokeStyle=rgba(c0.nvnText,Math.min(1,a));g.lineWidth=Math.max(.8,lw*.8);g.beginPath();g.moveTo(x,cy-R*1.1);g.lineTo(x,cy+R*.9);g.stroke();
  return{c,ax:half,ay:hgt}}
let MOTE=null;function mote(){if(!MOTE){MOTE=mk(16,16);const g=MOTE.getContext('2d');g.fillStyle=P().nvnText;g.beginPath();g.moveTo(8,0);g.lineTo(13.6,8);g.lineTo(8,16);g.lineTo(2.4,8);g.closePath();g.fill()}return MOTE}
// one enemy's overlays. x,y = ground point (sprite anchor) in px; rs = body radius in px; st = {rank, links, nvn (0-1), shield (0-1), hierarch, height}
function enemyOverlay(g,x,y,rs,t,st){const s=ST(),c=P(),cy=y-rs*1.5,lw=Math.max(.9,rs*.16);
  if(st.nvn>.02){const f=Math.min(8,Math.max(1,Math.round(st.nvn*8)));drawStamp(g,stamp('n',rs,f,R=>bakeNvn(R,f/8)),x,cy,rs,1);
    const n=Math.round(st.nvn*s.motes),M=mote(),ms=Math.max(1,rs*.1),al=g.globalAlpha;for(let i=0;i<n;i++){const ph=((t*s.moteSpeed+i/n+x*.013)%1+1)%1,mx=x+Math.sin(i*2.4+t*1.3)*rs*.9,my=cy-ph*rs*2.6;g.globalAlpha=al*(1-ph);g.drawImage(M,mx-ms*.7,my-ms,ms*1.4,ms*2)}g.globalAlpha=al}
  if(st.shield>.02){const a=st.shield*s.shell,gl=Math.pow(Math.max(0,Math.sin(t*1.6+x*.02+y*.013)),8),rx=rs*1.25,ry=rs*1.9;g.save();g.strokeStyle=rgba(s.shieldCol,Math.min(1,a));g.lineWidth=Math.max(1,lw*.9);g.beginPath();g.ellipse(x,cy-rs*.2,rx,ry,0,0,TAU);g.stroke();g.globalCompositeOperation='lighter';g.strokeStyle=rgba('#ffffff',a*(.2+gl*.8));g.beginPath();g.ellipse(x,cy-rs*.2,rx,ry,0,Math.PI*1.1,Math.PI*1.5);g.stroke();g.restore();glow(g,x,cy,rs*1.7,s.shieldCol,a*.18)}
  if(st.rank>=2&&!st.hierarch){const rim=st.rim||c.bone,sp=t*(st.rank>=3?s.ringSpeed3:s.ringSpeed2),nT=st.rank>=3?s.ringTicks3:s.ringTicks2;orbitHalf(g,x,y-rs*.6,rs*2.1,rs*.95,rgba(rim,s.ringAlpha*.6),lw*.7,true,sp,nT);orbitHalf(g,x,y-rs*.6,rs*2.1,rs*.95,rgba(rim,s.ringAlpha),lw*.7,false,sp,nT)}
  if(st.hierarch){const hy=y-rs*(st.height||2.4)*(1+s.haloLift)-rs*.6,L=st.links||0;if(rs<3)haloEye(g,x,hy,rs,lw,t,L);else{const i=linkStep(L);drawStamp(g,stamp('h',rs,i,R=>bakeHalo(R,LINK_STEPS[i])),x,hy,rs,haloAlpha(t,L))}}}

/* Probe atlas in the game's contract: atlas[type][dir*4+frame] canvases with anchor and render metrics.
   Probes are symmetric, so all twelve directions share one bake per frame. */
// Visible size of a bake: sqrt(w*h) of its opaque pixels (load time only, one read per family).
function visibleSize(c){const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let l=c.width,t=c.height,r=-1,b=-1;
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(d[(y*c.width+x)*4+3]>24){if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>b)b=y}
  return r<l?0:Math.sqrt((r-l+1)*(b-t+1))}
function buildProbeAtlas(projected,giant){
  projected.length=giant.length=0;const K=GAME.art.probeSize;
  for(const def of GAME.probes){const type=def.id,big=def.radius>=10;projected[type]=[];giant[type]=[];
    for(const isGiant of [false,true]){let scale=isGiant?.7:.40;
      for(let frame=0;frame<4;frame++){
        const h=isGiant?176:160,w=isGiant?176:160,c=mk(w,h),g=c.getContext('2d'),r=h*.17,bob=frame===1?-.7:frame===3?.7:0,ay=h*.72+bob;
        drawProbe(g,type,0,w/2,ay,r,Math.max(1.6,r*.075));
        // On-screen size tracks the hitbox: K x radius (giants are drawn at bodyScale/3, hence x3). Type 3 keeps its fixed 380x220 path.
        if(frame===0&&type!==3){const v=visibleSize(c);if(v>0)scale=(isGiant?K.giant*3:K.normal)*def.radius/v}
        c.anchorX=w/2;c.anchorY=ay+r*.9;c.fullW=isGiant?128:big?114:88;c.fullH=isGiant?128:big?72:56;c.renderScale=scale;
        for(let dir=0;dir<12;dir++)(isGiant?giant:projected)[type][dir*4+frame]=c}}}
  return true;
}

/* ---------- player: Innate diamond placeholder (pastel spectrum) ---------- */
const playerBake=new Map();
function bakePlayer(s,scale){const key=s+'|'+scale;if(playerBake.has(key))return playerBake.get(key);const S=Math.ceil(s*3.2),pixels=Math.ceil(S*scale),c=mk(pixels,pixels),g=c.getContext('2d'),x=S/2,y=S*.82,col=P().innate;g.scale(pixels/S,pixels/S);
  const T=[x,y-s*2.4],L=[x-s*.78,y-s*1.15],B=[x,y-s*.1],R=[x+s*.78,y-s*1.15],M=[x,y-s*1.15];
  let fill;try{fill=g.createConicGradient(-Math.PI/2,M[0],M[1]);col.forEach((k,i)=>fill.addColorStop(i/(col.length-1),k))}catch(e){fill=g.createLinearGradient(L[0],0,R[0],0);col.forEach((k,i)=>fill.addColorStop(i/(col.length-1),k))}
  for(const [pts,sh] of [[[T,L,M],'rgba(255,255,255,.18)'],[[T,M,R],'rgba(0,0,0,.10)'],[[L,B,M],'rgba(0,0,0,.22)'],[[M,B,R],'rgba(0,0,0,.38)']]){poly(g,pts);g.fillStyle=fill;g.fill();g.fillStyle=sh;g.fill()}
  g.lineJoin='miter';g.strokeStyle='#f7f9ff';g.lineWidth=Math.max(1,s*.06);poly(g,[T,L,B,R]);g.stroke();
  g.globalAlpha=.55;g.lineWidth=Math.max(.6,s*.03);g.beginPath();g.moveTo(L[0],L[1]);g.lineTo(R[0],R[1]);g.moveTo(T[0],T[1]);g.lineTo(B[0],B[1]);g.stroke();g.globalAlpha=1;
  if(playerBake.size>=24)playerBake.delete(playerBake.keys().next().value);
  const bake={c,S,ox:x,oy:y};playerBake.set(key,bake);return bake}
// Draws in upright screen units (caller has undone the iso transform). s ≈ 1/2.4 of the diamond's height.
function drawPlayer(g,s,clock){let resolution;if(typeof cameraZoom==='number'&&typeof dpr==='number')resolution=cameraZoom*dpr;else{const t=g.getTransform();resolution=Math.max(Math.hypot(t.a,t.b),Math.hypot(t.c,t.d));}const scale=Math.max(.5,Math.ceil(resolution*2)/2),b=bakePlayer(Math.max(6,Math.round(s)),scale);g.fillStyle='rgba(0,0,0,.42)';g.beginPath();g.ellipse(0,0,s*.55,s*.2,0,0,TAU);g.fill();
  g.drawImage(b.c,-b.ox,-b.oy-s*.25+Math.sin(clock/.6)*s*.08,b.S,b.S)}

/* ---------- Spire: stepped pyramid base, angular arch, needle ---------- */
function drawSpire(g,s,H,opts){
  const c=P(),rim=opts.mega?c.omni:c.bone,lw=Math.max(1,s*.075),Hb=Math.min(H*.32,s*2.6),LIT=c.obsidianHi;
  const BL=[-s*2.15,-s*.45],FL=[-s*1.55,s*.35],FR=[s*1.55,s*.35],BR=[s*2.15,-s*.45],BL2=[-s*.62,-Hb-s*.12],FL2=[-s*.44,-Hb+s*.14],FR2=[s*.44,-Hb+s*.14],BR2=[s*.62,-Hb-s*.12],T=[0,-H];
  facet(g,[BL,FL,FL2,BL2],LIT);facet(g,[FL,FR,FR2,FL2],c.obsidianLit);facet(g,[FR,BR,BR2,FR2],c.obsidian);
  g.lineJoin='miter';g.miterLimit=20;g.strokeStyle=rim;g.lineWidth=lw;g.beginPath();g.moveTo(BL[0],BL[1]);g.lineTo(FL[0],FL[1]);g.lineTo(FR[0],FR[1]);g.lineTo(BR[0],BR[1]);g.lineTo(BR2[0],BR2[1]);g.moveTo(BL[0],BL[1]);g.lineTo(BL2[0],BL2[1]);g.moveTo(FL[0],FL[1]);g.lineTo(FL2[0],FL2[1]);g.moveTo(FR[0],FR[1]);g.lineTo(FR2[0],FR2[1]);g.stroke();
  if(H>Hb+s){facet(g,[BL2,FL2,T],LIT);facet(g,[FL2,FR2,T],c.obsidianLit);facet(g,[FR2,BR2,T],c.obsidian);
    g.beginPath();g.moveTo(BL2[0],BL2[1]);g.lineTo(T[0],T[1]);g.lineTo(BR2[0],BR2[1]);g.moveTo(FL2[0],FL2[1]);g.lineTo(T[0],T[1]);g.lineTo(FR2[0],FR2[1]);g.moveTo(FL2[0],FL2[1]);g.lineTo(FR2[0],FR2[1]);g.stroke()}
  // angular arch in the front face; violet glow inside while it spawns
  const aw=s*.62,ah=Math.min(s*1.75,Hb*.75),ab=s*.35,arch=()=>{g.beginPath();g.moveTo(-aw,ab);g.lineTo(-aw,ab-ah*.5);g.lineTo(-aw*.55,ab-ah*.8);g.lineTo(0,ab-ah);g.lineTo(aw*.55,ab-ah*.8);g.lineTo(aw,ab-ah*.5);g.lineTo(aw,ab);g.closePath()};
  arch();g.fillStyle='#030405';g.fill();if(opts.open>0){g.save();arch();g.clip();const gr=g.createLinearGradient(0,ab,0,ab-ah);gr.addColorStop(0,'rgba(169,139,255,'+(.5*opts.open)+')');gr.addColorStop(1,'rgba(169,139,255,0)');g.fillStyle=gr;g.fillRect(-aw,ab-ah,aw*2,ah);g.restore()}
  // Door panels retract under the angular arch only after the seam and hold stages.
  if(opts.doorTiming){const D=opts.doorTiming,age=Math.max(0,opts.doorAge),slide=Math.max(0,Math.min(1,(age-D.split-D.hold)/D.retract));g.save();arch();g.clip();g.fillStyle=c.obsidianHi;g.fillRect(-aw-aw*slide,ab-ah,aw,ah);g.fillStyle=c.obsidianLit;g.fillRect(aw*slide,ab-ah,aw,ah);if(slide>0&&slide<1){g.strokeStyle=rgba(rim,.75);g.lineWidth=lw*.6;g.beginPath();g.moveTo(-aw*slide,ab-ah);g.lineTo(-aw*slide,ab);g.moveTo(aw*slide,ab-ah);g.lineTo(aw*slide,ab);g.stroke();}if(opts.doorAge>=0&&slide<1){const sp=Math.min(1,age/D.split),y0=ab-ah,y1=y0+ah*sp,f=(1-slide)*(sp<1?1:.75+.25*Math.sin(age*18)),col=opts.mega?c.omni:c.danger;g.strokeStyle=rgba(col,f);g.lineWidth=lw*.9;g.beginPath();g.moveTo(0,y0);g.lineTo(0,y1);g.stroke();g.strokeStyle=rgba(c.dangerCore,f*.9);g.lineWidth=lw*.32;g.stroke();}g.restore();if(opts.doorAge>=0&&slide<1){const sp=Math.min(1,age/D.split),y0=ab-ah,y1=y0+ah*sp,col=opts.mega?c.omni:c.danger,G=GAME.art.needle.seamGlow;if(sp<1)glow(g,0,y1,s*.55,col,G);glow(g,0,(y0+y1)/2,ah*.5*sp,col,G*.45*(1-slide));}}
  arch();g.strokeStyle=c.violet;g.lineWidth=lw;g.stroke();
  // roster markers on the needle's front face (roles of the families it spawns), sensor near the tip
  if(opts.roster)opts.roster.forEach((col,i)=>{const yy=-Hb-s*(1.1+i*.62),hw=s*.12*(1-i*.15);if(-yy>H*.9)return;g.fillStyle=col;g.beginPath();g.moveTo(0,yy-hw*1.6);g.lineTo(hw,yy);g.lineTo(0,yy+hw*1.6);g.lineTo(-hw,yy);g.closePath();g.fill()});
  if(H>s*4)eyes(g,0,-H*.84,s*.5,1);
}

/* ---------- Bosses (upright units, r ≈ body radius) ---------- */
function drawBoss(g,kind,r,clock){
  const c=P(),lw=Math.max(1.1,r*.05),rim=kind===0?c.bone:c.violet;
  g.fillStyle='rgba(0,0,0,.35)';g.beginPath();g.ellipse(0,r*.9,r*1.6,r*.55,0,0,TAU);g.fill();
  orbitHalf(g,0,r*.35,r*1.95,r*.8,rim,lw*.7,true,clock*.3);
  if(kind===1){const h=1.9,T=[0,-r*h],L=[-r,-r*.1],R=[r,-r*.1];
    for(let i=0;i<3;i++)for(const sd of [-1,1]){const k1=.18+i*.26,k2=k1+.2,E=sd<0?L:R,a=[T[0]+(E[0]-T[0])*k1,T[1]+(E[1]-T[1])*k1],b=[T[0]+(E[0]-T[0])*k2,T[1]+(E[1]-T[1])*k2],len=r*(1.15-i*.22),ang=-Math.PI/2+sd*(.42+i*.38),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];blade(g,a,b,[m[0]+Math.cos(ang)*len,m[1]+Math.sin(ang)*len],rim,lw*.85,sd<0,BOSSP)}
    diamond(g,0,0,r,h,1,rim,lw,1,BOSSP);const col=[[-r*1.05,-r*.05],[0,r*.35],[r*1.05,-r*.05],[0,r*.6]];facet(g,[col[0],col[1],col[3]],c.obsidianLit);facet(g,[col[1],col[2],col[3]],c.obsidian);facet(g,col,null,rim,lw*.8);eyes(g,0,-r*.55,r*.9,4)}
  else if(kind===0){// Breaker: a heavy forward wedge with two ram blades, built to charge a lane
    blade(g,[-r*.7,-r*.2],[-r*.35,r*.5],[-r*1.7,r*.95],rim,lw,true,BOSSP);blade(g,[r*.7,-r*.2],[r*.35,r*.5],[r*1.7,r*.95],rim,lw,false,BOSSP);
    diamond(g,0,0,r*1.2,1.5,1,rim,lw,1,BOSSP);const ram=[[0,-r*2.1],[-r*.38,-r*.9],[0,-r*.55],[r*.38,-r*.9]];facet(g,[ram[0],ram[1],ram[2]],c.obsidianLit);facet(g,[ram[0],ram[2],ram[3]],c.obsidian);facet(g,ram,null,rim,lw);eyes(g,0,-r*.35,r,3)}
  else{// Weaver: a central spike with four attached spinneret arms that replicate probes
    for(const [sd,k] of [[-1,0],[1,0],[-1,1],[1,1]])blade(g,[sd*r*.45,-r*(.4-k*.5)],[sd*r*.25,r*(.25+k*.4)],[sd*r*(1.9-k*.35),-r*(1.1-k*1.9)],rim,lw*.85,sd<0,BOSSP);
    diamond(g,0,0,r*.9,2.6,1,rim,lw,1,BOSSP);eyes(g,0,-r*.7,r*.8,3)}
  orbitHalf(g,0,r*.35,r*1.95,r*.8,rim,lw*.7,false,clock*.3);
}

/* ---------- Needle emergence dust (Tuner fx-needle, T17): smoke puffs and debris chips at the base, emitted only while rising.
   Pure function of the Needle's rise age: no particle state, no per-frame allocation; 2 baked stamps; returns draws used. ---------- */
const NDL={key:''};
function needleStamps(){const c=P(),k=c.bone+c.obsidianLit;if(NDL.key===k)return NDL;NDL.key=k;
  let s=mk(64,64),g=s.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32),col=mixHex('#6f6b63',c.bone,.18);q.addColorStop(0,rgba(col,.8));q.addColorStop(.5,rgba(col,.38));q.addColorStop(1,rgba(col,0));g.fillStyle=q;g.fillRect(0,0,64,64);NDL.smoke=s;
  s=mk(16,16);g=s.getContext('2d');facet(g,[[3,9],[8,2],[13,7],[10,14]],c.obsidianLit);facet(g,[[3,9],[8,2],[13,7]],mixHex(c.obsidianLit,c.bone,.35));g.strokeStyle=rgba(c.bone,.55);g.lineWidth=1;g.beginPath();g.moveTo(3,9);g.lineTo(8,2);g.lineTo(13,7);g.stroke();NDL.chip=s;return NDL}
const nh=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v)};
// g in upright Needle units (origin = base centre); a = seconds since it began rising; rise = rise duration; back = puffs behind the tower (no chips).
function needleDust(g,s,a,rise,back,budget){const N=GAME.art.needle,L=N.smokeLife;if(a<0||budget<=0||a>rise+Math.max(L,1.6))return 0;const S=needleStamps(),al0=g.globalAlpha;let used=0;
  const n=N.smoke;for(let i=0;i<n&&used<budget;i++){const an=nh(i*7.31+1)*TAU,sn=Math.sin(an);if((sn<0)!==back)continue;const b=(i+nh(i)*.8)/n*rise,pa=a-b;if(pa<0||pa>L)continue;const q=pa/L,
    x=Math.cos(an)*s*(1.8+1.1*q),y=-s*.05+sn*s*(.62+.35*q)-s*1.1*Math.sqrt(q)*(.5+nh(i*3.3)*.6),r=s*.55*N.smokeSize*(.6+.9*q);
    g.globalAlpha=al0*N.smokeAlpha*(q<.1?q/.1:Math.pow(1-(q-.1)/.9,1.5));g.drawImage(S.smoke,x-r,y-r,r*2,r*2);used++}
  if(!back){const gr=s*22;for(let j=0;j<N.debris&&used<budget;j++){const b=nh(j*3.71+5)*rise*.85,pa=a-b;if(pa<0)continue;const an=nh(j*1.93)*TAU,vy=-s*(3.2+nh(j*2.7)*2.6)*N.debrisKick,tf=-2*vy/gr,al=pa<tf?1:1-(pa-tf)/.7;if(al<=0)continue;
    const fl=Math.min(pa,tf),x=Math.cos(an)*s*1.7+Math.cos(an)*s*(1.2+nh(j*5.1)*1.8)*fl,y=-s*.05+Math.sin(an)*s*.6+vy*fl+.5*gr*fl*fl,z=s*(.22+nh(j*9.7)*.22),rot=fl*9*(nh(j)-.5),co=Math.cos(rot),si=Math.sin(rot);
    g.globalAlpha=al0*al;g.save();g.transform(co,si,-si,co,x,y);g.drawImage(S.chip,-z/2,-z/2,z,z);g.restore();used++}}
  g.globalAlpha=al0;return used}

/* ---------- Terrain: Ashen relic (chosen) — rocky basalt with buried machinery; baked once, tileable ---------- */

return{glow,enemyOverlay,haloEye,stamp,drawStamp,bakeHalo,bakeNvn,linkStep,LINK_STEPS,haloAlpha,buildProbeAtlas,drawProbe,drawPlayer,drawSpire,needleDust,drawBoss,familyOf,eyes,orbitHalf,rgba,mixHex,hexRgb};
})();
