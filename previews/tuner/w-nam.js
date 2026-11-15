/* wfx-nam: NAM · Lens Collapse (proposal book W2 pick, the Administrator Nov 8; base-rank inward pulse sped up). Defaults reproduce the book stage. */
(function(){
const T=PB.TOK,TAU=Math.PI*2,cl=PB.clamp,lerp=PB.lerp,EO=PB.ease.out;
const PHN=['RANK 1','RANK 10','LEGENDARY','MYTHIC'],PHS=6.5,DASH=[5,5],NODASH=[];
const SX=(c,x,y)=>c.cx+(x-y)*.8660254*c.k,SY=(c,x,y,z)=>c.cy+((x+y)*.5-(z||0))*c.k;
function ell(ctx,c,x,y,r,z){const sx=SX(c,x,y),sy=SY(c,x,y,z),rx=Math.max(.3,r*1.2247449*c.k),ry=Math.max(.2,r*.7071068*c.k);ctx.moveTo(sx+rx,sy);ctx.ellipse(sx,sy,rx,ry,0,0,TAU)}
function seg(ctx,c,x0,y0,z0,x1,y1,z1){ctx.moveTo(SX(c,x0,y0),SY(c,x0,y0,z0));ctx.lineTo(SX(c,x1,y1),SY(c,x1,y1,z1))}
const fract=v=>v-Math.floor(v);
function Pool(cap){this.c=cap;this.h=0;this.x=new Float32Array(cap);this.y=new Float32Array(cap);this.z=new Float32Array(cap);this.vx=new Float32Array(cap);this.vy=new Float32Array(cap);this.vz=new Float32Array(cap);this.l=new Float32Array(cap);this.m=new Float32Array(cap)}
Pool.prototype.add=function(x,y,z,vx,vy,vz,life){const i=this.h;this.h=(this.h+1)%this.c;this.x[i]=x;this.y[i]=y;this.z[i]=z;this.vx[i]=vx;this.vy[i]=vy;this.vz[i]=vz;this.l[i]=this.m[i]=life};
Pool.prototype.step=function(dt){for(let i=0;i<this.c;i++){if(this.l[i]<=0)continue;this.l[i]-=dt;this.x[i]+=this.vx[i]*dt;this.y[i]+=this.vy[i]*dt;this.z[i]+=this.vz[i]*dt;this.vz[i]-=120*dt;if(this.z[i]<0){this.z[i]=0;this.vz[i]=0;this.vx[i]*=.2;this.vy[i]*=.2}}};
function core3(ctx,cam,x,y,z,r,t,col){const top=z+r*1.3,bot=z-r*1.3,a0=t*1.2;ctx.strokeStyle=col;ctx.beginPath();for(let q=0;q<4;q++){const a=a0+q*1.5708,b=a+1.5708,ex=x+Math.cos(a)*r*.8,ey=y+Math.sin(a)*r*.8,fx=x+Math.cos(b)*r*.8,fy=y+Math.sin(b)*r*.8;seg(ctx,cam,x,y,top,ex,ey,z);seg(ctx,cam,x,y,bot,ex,ey,z);seg(ctx,cam,ex,ey,z,fx,fy,z)}ctx.stroke()}
registerModule({
  key:'wfx-nam',group:'Weapon effects · picks',name:'NAM · Lens Collapse',loop:26,
  role:'NAM lands as a prism core. Purple rings fall inward over the pull circle like a gravity lens, streaks lean bodies toward the centre, and at the fuse the rings collapse into a blast that grows with siphoned fuel. Sliders change the core, the rings, the inward speed at Rank 1 and at max, the streaks, the blast and the glow.',
  params:()=>[
    H('Core'),R('coreMul','Core size',.5,2,.05,1),R('fuseArc','Fuse arc strength',0,1,.01,.9),
    H('Lens rings'),R('ringMul','Ring count (x)',.5,1.5,.05,1),R('spacing','Ring spacing curve',1,3,.05,1.6),R('ringAlpha','Field edge and ring strength',0,1,.01,.65),R('ringW','Ring width',.6,2.5,.05,1),
    H('Inward pulse'),R('pulse1','Pulse speed, Rank 1',.1,2,.01,.95),R('pulseMax','Pulse speed, max',.1,2,.01,.4),R('pullMul','Pull radius (x)',.6,1.6,.05,1),
    H('Streaks'),R('streak','Body streak strength',0,1,.01,.55),
    H('Collapse'),R('fuse','Fuse time (s)',1,4,.05,2.2),R('blastMul','Blast size (x)',.5,1.6,.05,1),R('flash','Flash size (x)',.3,2,.05,1),R('glow','Glow',0,1,.01,.7)
  ],
  draw(t,dt,ctx,o){
    const P=o.p;let S=o.state;
    if(!S.sw){S.sw=new PB.Swarm(1400,{radius:215,inner:20,speed:3,seed:23});S.pl=new Pool(180);S.cyc=-1;S.cx=new Float32Array(2);S.cy=new Float32Array(2);S.ts=new Float32Array(2);S.lt=new Float32Array(2);S.dtm=new Float32Array(2);S.F=new Float32Array(2);S.dn=new Uint8Array(2);S.Bl=new Float32Array(2);S.sx0=new Float32Array(2);S.sy0=new Float32Array(2);S.kc=0}
    const nat=Math.min(3,(t/PHS)|0),ph=PB.tierOf(o,nat),cyc=o.tierIndex>=0?Math.floor(t/PHS):nat,u=t-cyc*PHS,PR=[70,110,130,130][ph]*P.pullMul,nC=ph===3?2:1,rate=ph===3?.7:.35;
    if(cyc!==S.cyc){S.cyc=cyc;S.sw.reset();S.F.fill(0);S.dn.fill(0);S.kc=0;S.cx[0]=8;S.cy[0]=8;S.sx0[0]=S.sy0[0]=-190;S.ts[0]=.6;S.lt[0]=1.4;S.cx[1]=58;S.cy[1]=-32;S.sx0[1]=8;S.sy0[1]=8;S.ts[1]=1.05;S.lt[1]=1.85}
    S.dtm[0]=S.lt[0]+P.fuse;S.dtm[1]=S.lt[1]+P.fuse;
    const spd=ph===0?P.pulse1:ph===1?lerp(P.pulse1,P.pulseMax,.636):P.pulseMax;
    const cam=PB.cam(o,o.h/500,0,6),k=cam.k,sw=S.sw,Pl=S.pl;sw.update(dt,0,0);Pl.step(dt);
    for(let j=0;j<sw.n;j++){
      if(!sw.alive[j])continue;let bc=-1,bd=PR;
      for(let c=0;c<nC;c++){if(u<S.lt[c]||S.dn[c])continue;const d=Math.hypot(sw.x[j]-S.cx[c],sw.y[j]-S.cy[c]);if(d<bd){bd=d;bc=c}}
      if(bc<0)continue;S.F[bc]+=rate*dt;
      const res=sw.rank[j]===0?1:sw.rank[j]===1?.35:.04;
      if(bd>5){const st=62*res*dt;sw.x[j]+=(S.cx[bc]-sw.x[j])/bd*st;sw.y[j]+=(S.cy[bc]-sw.y[j])/bd*st}
    }
    for(let c=0;c<nC;c++)if(!S.dn[c]&&u>=S.dtm[c]){
      S.dn[c]=1;const Bl=30*(1+.012*S.F[c])*P.blastMul;S.Bl[c]=Bl;const B2=Bl*Bl;
      for(let j=0;j<sw.n;j++){if(!sw.alive[j])continue;const dx=sw.x[j]-S.cx[c],dy=sw.y[j]-S.cy[c],d2=dx*dx+dy*dy;if(d2>=B2)continue;sw.kill(j);
        if((S.kc++&3)===0){const d=Math.sqrt(d2)+1;Pl.add(sw.x[j],sw.y[j],4,dx/d*50,dy/d*50,60+(j%5)*12,.8)}}
    }
    sw.draw(ctx,cam,{cap:700});
    ctx.lineCap='round';ctx.lineWidth=1;
    if(u<S.ts[0]){ctx.globalAlpha=.35;ctx.strokeStyle=T.sys;ctx.setLineDash(DASH);ctx.beginPath();ell(ctx,cam,S.cx[0],S.cy[0],PR);ctx.stroke();ctx.setLineDash(NODASH)}
    for(let c=0;c<nC;c++){
      const x=S.cx[c],y=S.cy[c],F=S.F[c],rc=(4+Math.sqrt(F)*.55)*P.coreMul,lt=S.lt[c],det=S.dtm[c],fz=cl((u-lt)/(det-lt),0,1);
      if(u>=S.ts[c]&&u<lt){
        const s=(u-S.ts[c])/(lt-S.ts[c]),px=lerp(S.sx0[c],x,s),py=lerp(S.sy0[c],y,s),z=6+70*4*s*(1-s);
        ctx.strokeStyle=T.nvn;ctx.globalAlpha=.5;ctx.beginPath();for(let q=1;q<=7;q++){const s2=Math.max(0,s-q*.05),X=lerp(S.sx0[c],x,s2),Y=lerp(S.sy0[c],y,s2),Z=6+280*s2*(1-s2);seg(ctx,cam,X,Y,Z,X,Y,Z+.01)}ctx.lineWidth=2;ctx.stroke();ctx.lineWidth=1;
        ctx.globalAlpha=1;PB.stamp(ctx,T.nvn,SX(cam,px,py),SY(cam,px,py,z),14,.6);core3(ctx,cam,px,py,z,3.5,t,T.nvnText);
      }else if(u>=lt&&u<det){
        const ap=cl((u-lt)/.3,0,1),sxc=SX(cam,x,y),syc=SY(cam,x,y,rc),m=Math.max(2,Math.min(18,Math.round([4,7,9,12][ph]*P.ringMul)));
        ctx.strokeStyle=T.nvn;ctx.globalAlpha=P.ringAlpha*ap;ctx.lineWidth=P.ringW;ctx.beginPath();
        for(let q=0;q<m;q++){const f=fract(q/m-t*spd),r=PR*Math.pow(f,P.spacing)+rc*.5;ell(ctx,cam,x,y,r);if(ph>=2){ell(ctx,cam,x,y,r*.94);if(q%2===0)for(let w=0;w<4;w++){const a=w*1.5708+t*.3;seg(ctx,cam,x+Math.cos(a)*r,y+Math.sin(a)*r,0,x+Math.cos(a)*r*1.1,y+Math.sin(a)*r*1.1,0)}}}
        ctx.stroke();ctx.lineWidth=1;
        if(ph===3){ctx.strokeStyle=T.omni;ctx.globalAlpha=.9;ctx.beginPath();ell(ctx,cam,x,y,rc*2.2);ctx.stroke()}
        ctx.strokeStyle=T.nvnText;ctx.globalAlpha=P.streak*ap;ctx.beginPath();
        for(let j=0;j<sw.n;j+=6){if(!sw.alive[j])continue;const dx=sw.x[j]-x,dy=sw.y[j]-y,d=Math.hypot(dx,dy);if(d>PR||d<8)continue;const L=Math.min(14,d*.5);seg(ctx,cam,sw.x[j],sw.y[j],1,sw.x[j]+dx/d*L,sw.y[j]+dy/d*L,1)}
        ctx.stroke();ctx.globalAlpha=1;
        PB.stamp(ctx,ph===3?T.omni:T.nvn,sxc,syc,rc*k*4+8,P.glow);
        ctx.strokeStyle=T.nvnText;ctx.beginPath();ctx.ellipse(sxc,syc,rc*k*1.8,rc*k*.6,0,0,TAU);ctx.moveTo(sxc+rc*k*1.2,syc);ctx.ellipse(sxc,syc,rc*k*1.2,rc*k*.35,0,0,TAU);ctx.stroke();
        ctx.globalAlpha=P.fuseArc;ctx.beginPath();ctx.arc(sxc,syc,rc*k+6,-1.5708,-1.5708+TAU*fz);ctx.stroke();ctx.globalAlpha=1;
      }
      const td=u-det;
      if(td>=0&&td<.9){
        const Bl=S.Bl[c],p=cl(td/.45,0,1),e=EO(p),f=1-td/.9,sxc=SX(cam,x,y),syc=SY(cam,x,y,2);
        ctx.strokeStyle=T.nvn;ctx.lineWidth=1.6;ctx.globalAlpha=f;ctx.beginPath();
        ell(ctx,cam,x,y,Bl*e);ell(ctx,cam,x,y,Bl*cl((td-.1)/.45,0,1));
        if(ph>=2)ell(ctx,cam,x,y,Bl*.6*cl((td-.1)/.4,0,1)+.2);
        ctx.stroke();
        ctx.strokeStyle=ph===3?T.omni:T.nvnText;ctx.lineWidth=1.4;ctx.globalAlpha=f;ctx.beginPath();ell(ctx,cam,x,y,Bl*e*.45);ctx.stroke();ctx.globalAlpha=1;ctx.lineWidth=1;
        PB.stamp(ctx,ph===3?T.omni:T.nvn,sxc,syc,Bl*k*2.2*(.4+e)*P.flash,.6*f);
      }
    }
    ctx.globalAlpha=.9;ctx.strokeStyle=T.nvnText;ctx.lineWidth=1.2;ctx.beginPath();
    for(let i=0;i<Pl.c;i++){if(Pl.l[i]<=0)continue;const f=Pl.l[i]/Pl.m[i],sx=SX(cam,Pl.x[i],Pl.y[i]),sy=SY(cam,Pl.x[i],Pl.y[i],Pl.z[i]),a=i*1.3,L=(2+4*f)*k*1.2;ctx.moveTo(sx-Math.cos(a)*L,sy-Math.sin(a)*L*.5);ctx.lineTo(sx+Math.cos(a)*L,sy+Math.sin(a)*L*.5)}
    ctx.stroke();ctx.globalAlpha=1;
    PB.player(ctx,cam,-190,-190,t);
    PB.label(ctx,'NAM · LENS COLLAPSE',14,22,T.sys,12);PB.label(ctx,PHN[ph],14,41,ph===3?T.omni:T.nvnText,17);
    for(let i=0;i<4;i++){ctx.fillStyle=i===ph?T.sys:'rgba(65,230,255,.2)';ctx.fillRect(14+i*26,50,22,3)}
    const Fm=S.F[0]+S.F[1];PB.meter(ctx,14,o.h-22,130,Fm/420,T.nvn,'FUEL '+Math.round(Fm)+' · BLAST X'+(1+.012*Fm/nC).toFixed(1));
  }
});
})();
