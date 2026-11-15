/* wfx-swp: SWP · Plumb Columns (proposal book W2 pick, the Administrator Nov 8). Defaults reproduce the book stage. */
(function(){
const T=PB.TOK,TAU=Math.PI*2,cl=PB.clamp,lerp=PB.lerp,EO=PB.ease.out;
const PHN=['RANK 1','RANK 10','LEGENDARY','MYTHIC'],PHS=6.5,DASH=[5,5],NODASH=[],CEN=10,PLX=-190;
const SX=(c,x,y)=>c.cx+(x-y)*.8660254*c.k,SY=(c,x,y,z)=>c.cy+((x+y)*.5-(z||0))*c.k;
function ell(ctx,c,x,y,r,z){const sx=SX(c,x,y),sy=SY(c,x,y,z),rx=Math.max(.3,r*1.2247449*c.k),ry=Math.max(.2,r*.7071068*c.k);ctx.moveTo(sx+rx,sy);ctx.ellipse(sx,sy,rx,ry,0,0,TAU)}
function seg(ctx,c,x0,y0,z0,x1,y1,z1){ctx.moveTo(SX(c,x0,y0),SY(c,x0,y0,z0));ctx.lineTo(SX(c,x1,y1),SY(c,x1,y1,z1))}
function Pool(cap){this.c=cap;this.h=0;this.x=new Float32Array(cap);this.y=new Float32Array(cap);this.z=new Float32Array(cap);this.vz=new Float32Array(cap);this.l=new Float32Array(cap);this.m=new Float32Array(cap)}
Pool.prototype.add=function(x,y,z,vz,life){const i=this.h;this.h=(this.h+1)%this.c;this.x[i]=x;this.y[i]=y;this.z[i]=z;this.vz[i]=vz;this.l[i]=this.m[i]=life};
Pool.prototype.step=function(dt){for(let i=0;i<this.c;i++){if(this.l[i]<=0)continue;this.l[i]-=dt;this.z[i]+=this.vz[i]*dt}};
registerModule({
  key:'wfx-swp',group:'Weapon effects · picks',name:'SWP · Plumb Columns',loop:26,
  role:'SWP missiles climb offscreen, then fall plumb as tall light columns. Each strike stabs a pale column, etches a ring with four ticks, and lifts the killed enemies as thin lines. Sliders change the column, the fall, the etched ring, the footprint outlines, the NVN tint and the glow.',
  params:()=>[
    H('Column'),R('colW','Column width',.8,4,.1,2),R('colH','Column height',60,260,5,170),R('trailW','Fall trail width',.6,3,.05,1.2),R('tail','Fall trail length',.1,.9,.01,.45),
    H('Fall'),R('fall','Fall time (s)',.5,2,.05,1),
    H('Etched ring'),R('ringMul','Ring size (x blast)',.8,2.4,.05,1.4),R('tickOut','Tick length',1,2.2,.05,1.5),R('ringHold','Ring hold (s)',.6,3,.05,1.5),
    H('Footprint'),R('outline','Min/max outline strength',0,1,.01,.3),R('fpStrength','Footprint ring strength',0,1.5,.01,1),
    H('Look'),R('nvn','NVN payload tint',0,1,.01,1),R('glow','Impact glow',0,1,.01,.55),R('headGlow','Missile glow',0,1,.01,.6),
    H('Kill'),R('liftH','Kill line length',4,40,1,16),R('lift','Kill line speed',20,260,5,110)
  ],
  draw(t,dt,ctx,o){
    const P=o.p;let S=o.state;
    if(!S.sw){S.sw=new PB.Swarm(1300,{radius:210,inner:30,speed:5,seed:13});S.pl=new Pool(180);S.cyc=-1;S.tx=new Float32Array(16);S.ty=new Float32Array(16);S.L=new Float32Array(16);S.T=new Float32Array(16);S.dn=new Uint8Array(16);S.hx=new Float32Array(16);S.hy=new Float32Array(16);S.ax=new Float32Array(16);S.ay=new Float32Array(16);S.vis=new Uint8Array(16)}
    const nat=Math.min(3,(t/PHS)|0),ph=PB.tierOf(o,nat),cyc=o.tierIndex>=0?Math.floor(t/PHS):nat,u=t-cyc*PHS,R=[60,115,150,180][ph],b=ph?18:12,fall=P.fall;
    if(cyc!==S.cyc){S.cyc=cyc;S.sw.reset();S.dn.fill(0);for(let i=0;i<16;i++){const a=i*2.39996+ph*.9,r=R*Math.sqrt((i+.5)/16);S.tx[i]=CEN+Math.cos(a)*r;S.ty[i]=CEN+Math.sin(a)*r;S.L[i]=.9+((i*7)%16)*.03}}
    for(let i=0;i<16;i++)S.T[i]=S.L[i]+.4+fall;
    const cam=PB.cam(o,o.h/500,0,6),k=cam.k,sw=S.sw,Pl=S.pl;sw.update(dt,0,0);Pl.step(dt);
    for(let i=0;i<16;i++)if(!S.dn[i]&&u>=S.T[i]){S.dn[i]=1;const bx=S.tx[i],by=S.ty[i],b2=b*b;for(let j=0;j<sw.n;j++){if(!sw.alive[j])continue;const dx=sw.x[j]-bx,dy=sw.y[j]-by;if(dx*dx+dy*dy>=b2)continue;sw.kill(j);Pl.add(sw.x[j],sw.y[j],0,P.lift,.7)}}
    sw.draw(ctx,cam,{cap:700});
    ctx.lineWidth=1;ctx.strokeStyle=T.sys;ctx.lineCap='round';
    const fade=u<1?1:Math.max(0,1-(u-1)/.5);
    if(fade>0&&P.outline>0){ctx.globalAlpha=P.outline*fade;ctx.setLineDash(DASH);ctx.beginPath();ell(ctx,cam,CEN,CEN,45);ell(ctx,cam,CEN,CEN,180);if(u<.9)seg(ctx,cam,PLX,PLX,0,CEN,CEN,0);ctx.stroke();ctx.setLineDash(NODASH)}
    const ra=u<.9?lerp(45,R,EO(u/.8)):R;
    ctx.globalAlpha=(u<1?.9:cl(.65-(u-1)*.2,.12,.65))*P.fpStrength;ctx.beginPath();ell(ctx,cam,CEN,CEN,ra);
    seg(ctx,cam,CEN-6,CEN,0,CEN+6,CEN,0);seg(ctx,cam,CEN,CEN-6,0,CEN,CEN+6,0);
    if(u>=.9)for(let i=0;i<16;i++)if(u<S.T[i]){seg(ctx,cam,S.tx[i]-2.5,S.ty[i],0,S.tx[i]+2.5,S.ty[i],0);seg(ctx,cam,S.tx[i],S.ty[i]-2.5,0,S.tx[i],S.ty[i]+2.5,0)}
    ctx.stroke();ctx.globalAlpha=1;
    const colG=ph?PB.mix(T.sys,T.nvn,P.nvn):T.sys,colC=ph===3?T.omni:ph?PB.mix('#d8fbff',T.nvnText,P.nvn):'#d8fbff';
    ctx.strokeStyle=colG;
    if(u>=.9&&u<1.35){const p=(u-.9)/.45;ctx.globalAlpha=1-p;ctx.beginPath();ell(ctx,cam,PLX,PLX,8+26*EO(p));ctx.stroke()}
    const lf=P.ringHold;
    for(let i=0;i<16;i++){
      const ti=u-S.T[i];if(ti<0||ti>lf)continue;const x=S.tx[i],y=S.ty[i],f=1-ti/lf,e=EO(cl(ti/.26,0,1));
      ctx.globalAlpha=f;ctx.strokeStyle=colG;ctx.lineWidth=1.2;ctx.beginPath();
      const rg=b*P.ringMul;ell(ctx,cam,x,y,rg*(.5+.5*e));
      for(let q=0;q<4;q++){const a=q*1.5708+.785;seg(ctx,cam,x+Math.cos(a)*rg,y+Math.sin(a)*rg,0,x+Math.cos(a)*rg*P.tickOut,y+Math.sin(a)*rg*P.tickOut,0)}
      if(ph>=2)ell(ctx,cam,x,y,rg*.55);if(ph===3)ell(ctx,cam,x,y,rg*1.9*e);
      ctx.stroke();
      ctx.strokeStyle=colC;ctx.lineWidth=P.colW;ctx.beginPath();const pc=cl(ti/.4,0,1);seg(ctx,cam,x,y,0,x,y,P.colH*(1-pc*pc)*(ti<.4?1:0));ctx.stroke();
      PB.stamp(ctx,colG,SX(cam,x,y),SY(cam,x,y,2),(b*2.4+6)*k*(1-ti/lf*.5),P.glow*f);
    }
    for(let i=0;i<16;i++){
      const lt=u-S.L[i];S.vis[i]=0;if(lt<0)continue;
      if(lt<.4){const s=lt/.4,z=8+s*s*540;S.hx[i]=SX(cam,PLX,PLX);S.hy[i]=SY(cam,PLX,PLX,z);S.ax[i]=S.hx[i];S.ay[i]=SY(cam,PLX,PLX,Math.max(8,z-40-160*s));S.vis[i]=1}
      else if(lt<.4+fall){const s=(lt-.4)/fall,s2=Math.max(0,s-P.tail);S.hx[i]=SX(cam,S.tx[i],S.ty[i]);S.hy[i]=SY(cam,S.tx[i],S.ty[i],700*Math.pow(1-s,1.5));S.ax[i]=S.hx[i];S.ay[i]=SY(cam,S.tx[i],S.ty[i],700*Math.pow(1-s2,1.5));S.vis[i]=1}
    }
    const nl=ph===0?1:ph===1?2:3;ctx.strokeStyle=T.sys;
    for(let l=0;l<nl;l++){ctx.globalAlpha=l?.5:.9;ctx.lineWidth=l?1:P.trailW*(ph?1.33:1);ctx.beginPath();const off=(l-(nl-1)/2)*2.4;for(let i=0;i<16;i++)if(S.vis[i]){ctx.moveTo(S.hx[i]+off,S.hy[i]);ctx.lineTo(S.ax[i]+off,S.ay[i])}ctx.stroke()}
    ctx.globalAlpha=.9;ctx.lineWidth=1.2;ctx.beginPath();
    for(let i=0;i<Pl.c;i++){if(Pl.l[i]<=0)continue;const f=Pl.l[i]/Pl.m[i],sx=SX(cam,Pl.x[i],Pl.y[i]),sy=SY(cam,Pl.x[i],Pl.y[i],Pl.z[i]);ctx.moveTo(sx,sy);ctx.lineTo(sx,sy-P.liftH*k*f)}
    ctx.stroke();
    ctx.fillStyle=colC;
    for(let i=0;i<16;i++)if(S.vis[i]){PB.stamp(ctx,ph?PB.mix(T.sys,T.nvn,P.nvn):T.sys,S.hx[i],S.hy[i],8+ph*1.5,P.headGlow);if(ph>=2){ctx.beginPath();ctx.moveTo(S.hx[i],S.hy[i]-2.8);ctx.lineTo(S.hx[i]+1.8,S.hy[i]);ctx.lineTo(S.hx[i],S.hy[i]+2.8);ctx.lineTo(S.hx[i]-1.8,S.hy[i]);ctx.fill()}else ctx.fillRect(S.hx[i]-1,S.hy[i]-1,2,2)}
    ctx.globalAlpha=1;PB.player(ctx,cam,PLX,PLX,t);
    PB.label(ctx,'SWP · PLUMB COLUMNS',14,22,T.sys,12);PB.label(ctx,PHN[ph],14,41,ph===3?T.omni:T.nvnText,17);
    for(let i=0;i<4;i++){ctx.fillStyle=i===ph?T.sys:'rgba(65,230,255,.2)';ctx.fillRect(14+i*26,50,22,3)}
  }
});
})();
