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
function poly(g,pts){g.beginPath();g.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1]);g.closePath()}
function facet(g,pts,fill,stroke,lw){poly(g,pts);if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=lw;g.stroke()}}

/* ---------- enemy shape kit: symmetric, acute, every part attached ---------- */
function diamond(g,x,y,r,h,rim,lw,rank){
  const c=P(),T=[x,y-r*h],L=[x-r,y-r*.1],B=[x,y+r*.9],R=[x+r,y-r*.1];
  facet(g,[T,L,B],c.obsidianLit);facet(g,[T,R,B],c.obsidian);g.lineJoin='miter';g.miterLimit=10;
  if(rank>=2)g.setLineDash([r*.9,r*.22]);facet(g,[T,L,B,R],null,rim,lw);g.setLineDash([]);
  g.globalAlpha=.5;g.beginPath();g.moveTo(T[0],T[1]);g.lineTo(B[0],B[1]);g.strokeStyle=rim;g.lineWidth=lw*.55;g.stroke();g.globalAlpha=1;
  if(rank>=1){const k=.6;facet(g,[[x,y-r*h*k],[x-r*k,y-r*.1],[x,y+r*.9*k],[x+r*k,y-r*.1]],null,rim+'99',lw*.55)}
}
function eyes(g,x,y,r,n){const c=P(),sp=r*.3;for(let i=0;i<n;i++){const ex=x+(i-(n-1)/2)*sp,ey=y+Math.abs(i-(n-1)/2)*r*.06,hh=r*.24,ww=Math.max(.8,r*.07);
  g.fillStyle=c.danger;g.beginPath();g.moveTo(ex,ey-hh);g.lineTo(ex+ww,ey);g.lineTo(ex,ey+hh);g.lineTo(ex-ww,ey);g.closePath();g.fill();
  g.fillStyle=c.dangerCore;g.beginPath();g.moveTo(ex,ey-hh*.5);g.lineTo(ex+ww*.35,ey);g.lineTo(ex,ey+hh*.5);g.lineTo(ex-ww*.35,ey);g.closePath();g.fill()}}
function blade(g,a,b,tip,rim,lw,lit){const c=P();facet(g,[a,tip,b],lit?c.obsidianLit:c.obsidian);g.strokeStyle=rim;g.lineWidth=lw;g.lineJoin='miter';g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(tip[0],tip[1]);g.lineTo(b[0],b[1]);g.stroke()}
// Orbit rings are drawn in two halves so the model hides the far half (free: it is baked once).
function orbitHalf(g,x,cy,rx,ry,rim,lw,back,spin){g.strokeStyle=rim;g.lineWidth=lw;g.beginPath();g.ellipse(x,cy,rx,ry,0,back?Math.PI:0,back?TAU:Math.PI);g.stroke();
  g.beginPath();for(let i=0;i<24;i++){const a=i/24*TAU+(spin||0),sn=Math.sin(a);if(back?sn>0:sn<=0)continue;const co=Math.cos(a),l=i%6===0?.12:.05;g.moveTo(x+co*rx,cy+sn*ry);g.lineTo(x+co*rx*(1+l),cy+sn*ry*(1+l*.9))}g.stroke()}

const FAMILY={
  shard(g,x,y,r,lw,rim,rank){diamond(g,x,y,r,2.5,rim,lw,rank);eyes(g,x,y-r*.5,r,1+rank)},
  skitter(g,x,y,r,lw,rim,rank){const c=P(),T=[x,y-r*1.25],L=[x-r*1.7,y+r*.6],N=[x,y+r*.05],R=[x+r*1.7,y+r*.6];
    facet(g,[T,L,N],c.obsidianLit);facet(g,[T,N,R],c.obsidian);g.lineJoin='miter';facet(g,[T,L,N,R],null,rim,lw);
    g.globalAlpha=.5;g.strokeStyle=rim;g.lineWidth=lw*.55;g.beginPath();g.moveTo(T[0],T[1]);g.lineTo(N[0],N[1]);g.stroke();g.globalAlpha=1;
    if(rank>=1)facet(g,[[x,y-r*.75],[x-r,y+r*.38],[x,y+r*.05],[x+r,y+r*.38]],null,rim+'88',lw*.55);eyes(g,x,y-r*.45,r*.85,1+rank)},
  dart(g,x,y,r,lw,rim,rank){blade(g,[x-r*.35,y-r*.2],[x-r*.2,y+r*.5],[x-r*1.35,y+r*1.15],rim,lw*.85,true);blade(g,[x+r*.35,y-r*.2],[x+r*.2,y+r*.5],[x+r*1.35,y+r*1.15],rim,lw*.85,false);
    diamond(g,x,y,r*.48,5.4,rim,lw,rank);eyes(g,x,y-r*.9,r*.75,1+rank)},
  bulwark(g,x,y,r,lw,rim,rank){const c=P();diamond(g,x-r*.2,y-r*.15,r*1.05,2.1,rim,lw,rank);
    const S=[[x+r*.25,y-r*2.1],[x+r*1.45,y-r*.55],[x+r*.95,y+r*1.05],[x+r*.05,y+r*.75]];facet(g,[S[0],S[1],S[2]],c.obsidianLit);facet(g,[S[0],S[2],S[3]],c.obsidian);
    g.lineJoin='miter';facet(g,S,null,rim,lw);g.globalAlpha=.5;g.strokeStyle=rim;g.lineWidth=lw*.55;g.beginPath();g.moveTo(S[0][0],S[0][1]);g.lineTo(S[2][0],S[2][1]);g.stroke();g.globalAlpha=1;
    eyes(g,x-r*.45,y-r*.55,r,1+rank)},
  seer(g,x,y,r,lw,rim,rank){diamond(g,x,y,r,2.3,rim,lw,rank);g.strokeStyle=rim;g.lineWidth=lw*.9;g.lineJoin='miter';g.beginPath();g.moveTo(x-r*.62,y-r*.15);g.lineTo(x,y-r*.95);g.lineTo(x+r*.62,y-r*.15);g.stroke();eyes(g,x,y-r*.42,r*1.1,1+rank)},
  conclave(g,x,y,r,lw,rim,rank){const c=P(),b=[[x-r*1.15,y+r*.25],[x,y+r],[x+r*1.15,y+r*.25],[x,y-r*.2]];facet(g,[b[0],b[1],b[3]],c.obsidianLit);facet(g,[b[3],b[1],b[2]],c.obsidian);g.lineJoin='miter';facet(g,b,null,rim,lw*.85);
    diamond(g,x-r*.68,y+r*.05,r*.42,3.2,rim,lw*.85,rank);diamond(g,x+r*.68,y+r*.05,r*.42,3.2,rim,lw*.85,rank);diamond(g,x,y-r*.25,r*.5,3.9,rim,lw,rank);eyes(g,x,y-r*.65,r*.65,Math.min(1+rank,3))},
  battery(g,x,y,r,lw,rim,rank){blade(g,[x-r*.75,y-r*.35],[x-r*.3,y-r*.95],[x-r*.55,y-r*2.6],rim,lw*.85,true);blade(g,[x+r*.75,y-r*.35],[x+r*.3,y-r*.95],[x+r*.55,y-r*2.6],rim,lw*.85,false);
    diamond(g,x,y,r*1.35,1.45,rim,lw,rank);eyes(g,x,y-r*.35,r,1+rank)},
  // Watcher (command probe): a tall diamond under an attached crown of four swept blades.
  watcher(g,x,y,r,lw,rim,rank){const T=[x,y-r*2.4],L=[x-r,y-r*.1],R=[x+r,y-r*.1];
    for(let i=0;i<2;i++)for(const sd of [-1,1]){const E=sd<0?L:R,k1=.22+i*.3,k2=k1+.22,a=[T[0]+(E[0]-T[0])*k1,T[1]+(E[1]-T[1])*k1],b=[T[0]+(E[0]-T[0])*k2,T[1]+(E[1]-T[1])*k2],ang=-Math.PI/2+sd*(.55+i*.45),len=r*(1.05-i*.25),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];blade(g,a,b,[m[0]+Math.cos(ang)*len,m[1]+Math.sin(ang)*len],rim,lw*.85,sd<0)}
    diamond(g,x,y,r,2.4,rim,lw,Math.max(1,rank));eyes(g,x,y-r*.55,r,3)}
};
function familyOf(type){const f=GAME.art.families[type]||GAME.art.families.default;return{draw:FAMILY[f.art]||FAMILY.shard,rim:P()[f.role]||P().bone}}
function drawProbe(g,type,rank,x,y,r,lw){const f=familyOf(type);if(rank>=3)orbitHalf(g,x,y+r*.3,r*2.1,r,f.rim,lw*.7,true);f.draw(g,x,y,r,lw,f.rim,rank);if(rank>=3)orbitHalf(g,x,y+r*.3,r*2.1,r,f.rim,lw*.7,false)}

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
        const h=isGiant?128:big?124:112,w=isGiant?124:big?112:104,c=mk(w,h),g=c.getContext('2d'),r=h*.24,bob=frame===1?-.7:frame===3?.7:0,ay=h-r*1.15+bob;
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
  if(opts.doorTiming){const D=opts.doorTiming,age=Math.max(0,opts.doorAge),slide=Math.max(0,Math.min(1,(age-D.split-D.hold)/D.retract));g.save();arch();g.clip();g.fillStyle=c.obsidianHi;g.fillRect(-aw-aw*slide,ab-ah,aw,ah);g.fillStyle=c.obsidianLit;g.fillRect(aw*slide,ab-ah,aw,ah);if(slide===0&&opts.doorAge>=0){g.strokeStyle=opts.mega?c.omni:c.danger;g.lineWidth=lw*.8;g.beginPath();g.moveTo(0,ab-ah);g.lineTo(0,ab-ah+ah*Math.min(1,age/D.split));g.stroke();}g.restore();}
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
    for(let i=0;i<3;i++)for(const sd of [-1,1]){const k1=.18+i*.26,k2=k1+.2,E=sd<0?L:R,a=[T[0]+(E[0]-T[0])*k1,T[1]+(E[1]-T[1])*k1],b=[T[0]+(E[0]-T[0])*k2,T[1]+(E[1]-T[1])*k2],len=r*(1.15-i*.22),ang=-Math.PI/2+sd*(.42+i*.38),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];blade(g,a,b,[m[0]+Math.cos(ang)*len,m[1]+Math.sin(ang)*len],rim,lw*.85,sd<0)}
    diamond(g,0,0,r,h,rim,lw,1);const col=[[-r*1.05,-r*.05],[0,r*.35],[r*1.05,-r*.05],[0,r*.6]];facet(g,[col[0],col[1],col[3]],c.obsidianLit);facet(g,[col[1],col[2],col[3]],c.obsidian);facet(g,col,null,rim,lw*.8);eyes(g,0,-r*.55,r*.9,4)}
  else if(kind===0){// Breaker: a heavy forward wedge with two ram blades, built to charge a lane
    blade(g,[-r*.7,-r*.2],[-r*.35,r*.5],[-r*1.7,r*.95],rim,lw,true);blade(g,[r*.7,-r*.2],[r*.35,r*.5],[r*1.7,r*.95],rim,lw,false);
    diamond(g,0,0,r*1.2,1.5,rim,lw,1);const ram=[[0,-r*2.1],[-r*.38,-r*.9],[0,-r*.55],[r*.38,-r*.9]];facet(g,[ram[0],ram[1],ram[2]],c.obsidianLit);facet(g,[ram[0],ram[2],ram[3]],c.obsidian);facet(g,ram,null,rim,lw);eyes(g,0,-r*.35,r,3)}
  else{// Weaver: a central spike with four attached spinneret arms that replicate probes
    for(const [sd,k] of [[-1,0],[1,0],[-1,1],[1,1]])blade(g,[sd*r*.45,-r*(.4-k*.5)],[sd*r*.25,r*(.25+k*.4)],[sd*r*(1.9-k*.35),-r*(1.1-k*1.9)],rim,lw*.85,sd<0);
    diamond(g,0,0,r*.9,2.6,rim,lw,1);eyes(g,0,-r*.7,r*.8,3)}
  orbitHalf(g,0,r*.35,r*1.95,r*.8,rim,lw*.7,false,clock*.3);
}

/* ---------- Terrain: Ashen relic (chosen) — rocky basalt with buried machinery; baked once, tileable ---------- */
let groundTile=null;
function bakeGround(size,seed){
  const c=mk(size,size),g=c.getContext('2d');let s=seed;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
  const wrap=f=>{for(const ox of[-size,0,size])for(const oy of[-size,0,size])f(ox,oy)};
  const N=size,img=g.createImageData(N,N),d=img.data,lat=k=>{const a=new Float32Array(k*k);for(let i=0;i<a.length;i++)a[i]=rnd();return a};
  const base=[[4,.42],[8,.26],[16,.15],[32,.09],[64,.05],[128,.03]].map(([k,w])=>({k,w,a:lat(k)})),hue={k:3,a:lat(3)},macro={k:2,a:lat(2)},grit=lat(256);
  const sm=v=>v*v*(3-2*v),sample=(o,x,y)=>{const fx=x/N*o.k,fy=y/N*o.k,x0=fx|0,y0=fy|0,tx=sm(fx-x0),ty=sm(fy-y0),x1=(x0+1)%o.k,y1=(y0+1)%o.k,A=o.a;return (A[y0*o.k+x0]*(1-tx)+A[y0*o.k+x1]*tx)*(1-ty)+(A[y1*o.k+x0]*(1-tx)+A[y1*o.k+x1]*tx)*ty};
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){let v=0;for(const o of base)v+=o.w*sample(o,x,y);const h=sample(hue,x,y),m=sample(macro,x,y),gr=grit[((y>>2)&255)*256+((x>>2)&255)];
    const L=50+v*38+(m-.5)*22+(gr-.5)*7+(rnd()-.5)*5,i=(y*N+x)*4;d[i]=L+(h-.5)*8;d[i+1]=L+1;d[i+2]=L+4-(h-.5)*6;d[i+3]=255}
  g.putImageData(img,0,0);
  for(let i=0;i<46;i++){const x=rnd()*size,y=rnd()*size,len=60+rnd()*200,wd=4+rnd()*14;wrap((ox,oy)=>{g.save();g.translate(x+ox,y+oy);g.rotate(.62);const q=g.createLinearGradient(-len/2,0,len/2,0);q.addColorStop(0,'rgba(150,150,154,0)');q.addColorStop(.5,'rgba(150,150,154,.07)');q.addColorStop(1,'rgba(150,150,154,0)');g.fillStyle=q;g.beginPath();g.ellipse(0,0,len/2,wd/2,0,0,TAU);g.fill();g.restore()})}
  // survey arc: a fragment of an enormous circle
  {const R=600+rnd()*900,a0=rnd()*TAU,span=.28+rnd()*.25,cx=rnd()*size,cy=rnd()*size,ox0=cx-Math.cos(a0)*R,oy0=cy-Math.sin(a0)*R;
    wrap((ox,oy)=>{const X=ox0+ox,Y=oy0+oy;g.lineWidth=2;g.strokeStyle='rgba(16,17,20,.5)';g.beginPath();g.arc(X,Y,R,a0,a0+span);g.stroke();g.lineWidth=1;g.strokeStyle='rgba(150,156,162,.28)';g.beginPath();g.arc(X,Y,R-3,a0,a0+span);g.stroke();
      g.strokeStyle='rgba(16,17,20,.4)';g.beginPath();g.arc(X,Y,R+9,a0,a0+span);g.stroke();g.strokeStyle='rgba(140,146,152,.25)';g.beginPath();const n=Math.floor(span*R/14);for(let k=0;k<=n;k++){const a=a0+span*k/n,l=k%5===0?10:4;g.moveTo(X+Math.cos(a)*(R+9),Y+Math.sin(a)*(R+9));g.lineTo(X+Math.cos(a)*(R+9+l),Y+Math.sin(a)*(R+9+l))}g.stroke()})}
  // conduits: orthogonal channels with 45° chamfers and diamond joints
  for(let i=0;i<4;i++){let x=rnd()*size,y=rnd()*size,dir=(rnd()*4)|0;const pts=[[x,y]];for(let k=0;k<4+(rnd()*4|0);k++){const len=70+rnd()*190,dx=[1,0,-1,0][dir],dy=[0,1,0,-1][dir];x+=dx*len;y+=dy*len;pts.push([x,y]);const nd=(dir+(rnd()<.5?1:3))%4;x+=([1,0,-1,0][nd]+dx)*7;y+=([0,1,0,-1][nd]+dy)*7;pts.push([x,y]);dir=nd}
    wrap((ox,oy)=>{const path=()=>{g.beginPath();pts.forEach((p,k)=>g[k?'lineTo':'moveTo'](p[0]+ox,p[1]+oy))};g.lineJoin='miter';path();g.strokeStyle='rgba(12,13,15,.55)';g.lineWidth=7;g.stroke();
      path();g.strokeStyle='rgba(150,156,162,.22)';g.lineWidth=1;g.save();g.translate(-2.5,-2.5);g.stroke();g.restore();path();g.strokeStyle='rgba(60,63,68,.9)';g.lineWidth=3;g.stroke();
      g.strokeStyle='rgba(140,146,152,.35)';g.lineWidth=1;for(let k=0;k<pts.length-1;k+=2){const a=pts[k],b=pts[k+1],n=Math.max(1,Math.floor(Math.hypot(b[0]-a[0],b[1]-a[1])/64));for(let q=1;q<=n;q++){const jx=a[0]+(b[0]-a[0])*q/(n+1)+ox,jy=a[1]+(b[1]-a[1])*q/(n+1)+oy;g.beginPath();g.moveTo(jx,jy-5);g.lineTo(jx+5,jy);g.lineTo(jx,jy+5);g.lineTo(jx-5,jy);g.closePath();g.stroke()}}})}
  // buried plates
  for(let i=0;i<9;i++){const x=rnd()*size,y=rnd()*size,w=40+rnd()*90,h=22+rnd()*40,rot=(rnd()*4|0)*Math.PI/2+(rnd()<.3?Math.PI/4:0),ch=Math.min(w,h)*.22,flip=rnd()<.5;
    wrap((ox,oy)=>{g.save();g.translate(x+ox,y+oy);g.rotate(rot);const Q=[[-w/2+ch,-h/2],[w/2-ch,-h/2],[w/2,-h/2+ch],[w/2,h/2-ch],[w/2-ch,h/2],[-w/2+ch,h/2],[-w/2,h/2-ch],[-w/2,-h/2+ch]];
      g.fillStyle='rgba(8,9,11,.35)';g.save();g.translate(3,2);poly(g,Q);g.fill();g.restore();poly(g,Q);g.fillStyle='rgb(66,69,74)';g.fill();
      g.strokeStyle='rgba(185,190,196,.4)';g.lineWidth=1;g.beginPath();g.moveTo(Q[6][0],Q[6][1]);g.lineTo(Q[7][0],Q[7][1]);g.lineTo(Q[0][0],Q[0][1]);g.lineTo(Q[1][0],Q[1][1]);g.stroke();
      g.strokeStyle='rgba(12,13,15,.6)';g.beginPath();g.moveTo(Q[2][0],Q[2][1]);g.lineTo(Q[3][0],Q[3][1]);g.lineTo(Q[4][0],Q[4][1]);g.lineTo(Q[5][0],Q[5][1]);g.stroke();
      g.strokeStyle='rgba(20,21,24,.55)';g.beginPath();g.moveTo(-w/2+ch*1.6,-h/2+ch);g.lineTo(w/2-ch*1.6,-h/2+ch);g.moveTo(-w/2+ch*1.6,h/2-ch);g.lineTo(w/2-ch*1.6,h/2-ch);g.moveTo(-w*.15,-h/2+ch);g.lineTo(-w*.15,h/2-ch);g.stroke();
      const q=g.createLinearGradient(-w/2,0,w/2,0);q.addColorStop(flip?0:1,'rgba(74,76,80,0)');q.addColorStop(.5,'rgba(74,76,80,.25)');q.addColorStop(flip?1:0,'rgba(74,76,80,.95)');g.fillStyle=q;g.fillRect(-w/2-4,-h/2-4,w+8,h+8);g.restore()})}
  // exposed ribs
  for(let i=0;i<3;i++){const x=rnd()*size,y=rnd()*size,a=rnd()*TAU,n=7+(rnd()*5|0),bend=(rnd()-.5)*.08;
    wrap((ox,oy)=>{for(let k=0;k<n;k++){const t=k-(n-1)/2,aa=a+t*bend,bx=x+ox+Math.cos(a)*t*11,by=y+oy+Math.sin(a)*t*11,len=34*(1-Math.abs(t)/n*.8),px=-Math.sin(aa)*len/2,py=Math.cos(aa)*len/2,fade=1-Math.abs(t)/(n/2+1);
      g.strokeStyle='rgba(10,11,13,'+(.5*fade)+')';g.lineWidth=4.5;g.beginPath();g.moveTo(bx-px+2,by-py+1.5);g.lineTo(bx+px+2,by+py+1.5);g.stroke();
      g.strokeStyle='rgba(78,81,86,'+fade+')';g.lineWidth=3;g.beginPath();g.moveTo(bx-px,by-py);g.lineTo(bx+px,by+py);g.stroke();
      g.strokeStyle='rgba(185,190,196,'+(.35*fade)+')';g.lineWidth=.8;g.beginPath();g.moveTo(bx-px-1,by-py-1);g.lineTo(bx+px-1,by+py-1);g.stroke()}})}
  // craters
  const craters=[];for(let i=0;i<22;i++)craters.push({x:rnd()*size,y:rnd()*size,r:5+Math.pow(rnd(),2.6)*92});craters.sort((a,b)=>b.r-a.r);
  craters.forEach((k,idx)=>{wrap((ox,oy)=>{const cx=k.x+ox,cy=k.y+oy,r=k.r;
    if(idx<3){for(let j=0;j<16;j++){const a=j/16*TAU+rnd()*.3,l=r*(2+rnd()*2.4);g.save();g.translate(cx,cy);g.rotate(a);const q=g.createLinearGradient(r,0,l,0);q.addColorStop(0,'rgba(170,172,176,.06)');q.addColorStop(1,'rgba(170,172,176,0)');g.fillStyle=q;g.beginPath();g.moveTo(r,-r*.08);g.lineTo(l,0);g.lineTo(r,r*.08);g.closePath();g.fill();g.restore()}}
    const ej=g.createRadialGradient(cx,cy,r*.9,cx,cy,r*1.6);ej.addColorStop(0,'rgba(150,152,156,.10)');ej.addColorStop(1,'rgba(150,152,156,0)');g.fillStyle=ej;g.beginPath();g.arc(cx,cy,r*1.6,0,TAU);g.fill();
    const bowl=g.createRadialGradient(cx-r*.35,cy,r*.1,cx,cy,r);bowl.addColorStop(0,'rgba(10,11,13,.55)');bowl.addColorStop(.7,'rgba(22,23,26,.32)');bowl.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=bowl;g.beginPath();g.arc(cx,cy,r,0,TAU);g.fill();
    g.strokeStyle='rgba(176,178,182,.42)';g.lineWidth=Math.max(1,r*.07);g.beginPath();g.arc(cx,cy,r*.94,Math.PI*.55,Math.PI*1.45);g.stroke();
    g.strokeStyle='rgba(150,152,156,.35)';g.lineWidth=Math.max(.8,r*.05);g.beginPath();g.arc(cx,cy,r*.82,-Math.PI*.4,Math.PI*.4);g.stroke();
    g.strokeStyle='rgba(10,11,13,.45)';g.lineWidth=Math.max(1,r*.06);g.beginPath();g.arc(cx,cy,r,-Math.PI*.4,Math.PI*.4);g.stroke();
    if(r>44){g.fillStyle='rgba(180,182,186,.35)';for(let j=0;j<5;j++){g.beginPath();g.arc(cx+(rnd()-.5)*r*.2,cy+(rnd()-.5)*r*.2,1+rnd()*2.2,0,TAU);g.fill()}}})});
  // boulders
  for(let i=0;i<190;i++){let x=rnd()*size,y=rnd()*size;if(rnd()<.55){const k=craters[(rnd()*8)|0],a=rnd()*TAU,dd=k.r*(1+rnd()*.9);x=k.x+Math.cos(a)*dd;y=k.y+Math.sin(a)*dd}
    const r=1.2+Math.pow(rnd(),2)*6,n=5+(rnd()*3|0),Q=[];for(let j=0;j<n;j++){const a=j/n*TAU+rnd()*.4;Q.push([Math.cos(a)*r*(.7+rnd()*.5),Math.sin(a)*r*(.7+rnd()*.5)])}
    wrap((ox,oy)=>{const cx=x+ox,cy=y+oy;g.fillStyle='rgba(8,9,11,.45)';g.beginPath();g.ellipse(cx+r*.9,cy+r*.4,r*1.4,r*.8,.4,0,TAU);g.fill();
      g.fillStyle='rgb(58,60,64)';g.beginPath();Q.forEach((p,k)=>g[k?'lineTo':'moveTo'](cx+p[0],cy+p[1]));g.closePath();g.fill();
      g.fillStyle='rgba(170,172,176,.45)';g.beginPath();g.moveTo(cx+Q[0][0],cy+Q[0][1]);for(const p of Q)if(p[0]<.2)g.lineTo(cx+p[0],cy+p[1]);g.closePath();g.fill()})}
  return c;
}
function ground(){return groundTile||(groundTile=bakeGround(GAME.art.groundTile,GAME.art.groundSeed))}

return{buildProbeAtlas,drawProbe,drawPlayer,drawSpire,drawBoss,ground,familyOf,eyes,orbitHalf};
})();
