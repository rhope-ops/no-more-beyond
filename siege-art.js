/* v28 rendering: cached relief and optical sprites; one articulated pilot; four bosses. */
const siegeArt={},siegeHoleFrames=[],siegeLegArt=[],siegeSpireFrames=[];
const siegeFinalChunks=[];
let siegeBeamStamp=null,siegeDroneBody=null;
let siegeArtReady=typeof Image==='undefined',siegeExterior=null,siegeSurface=null,siegeFinalSurface=null,siegeArtApplied=false;
const siegePilotPose={dir:0,bob:0,lean:0},siegePilotMuzzle={x:0,y:0,sx:0,sy:0,dir:0};
function preloadSiegeArt(){
 if(typeof Image==='undefined')return;let left=4;
 const complete=()=>{if(--left!==0)return;siegeArtReady=true;siegeSurface=siegeExterior=null;siegeHoleFrames.length=0;buildSiegeArt();if(relicReady){$('start').disabled=false;$('start').innerHTML='01 / NEW GAME<small>Fall into the field</small>';}};
 for(const [key,file] of [['spires','spires-v28.webp'],['bosses','bosses-v28.webp'],['ground','ground-v28.webp'],['nam','nam-v28.webp']]){const img=new Image();img.onload=()=>{siegeArt[key]=img;complete();};img.onerror=complete;img.src='art/'+file;}
}
function siegePolygon(g,pts,fill,stroke){g.beginPath();for(const q of pts)g.lineTo(q[0],q[1]);g.closePath();if(fill){g.fillStyle=fill;g.fill();}if(stroke){g.strokeStyle=stroke;g.stroke();}}
function buildSiegeTerrain(){
 if(siegeSurface)return;
 // A single quiet playable surface. Large erosion shelves cross former tile boundaries.
 siegeSurface=relicCanvas(2048,2048);const g=siegeSurface.getContext('2d'),z=2048/2800;g.translate(1024,1024);g.scale(z,z);g.save();g.beginPath();g.arc(0,0,RING.radius+12,0,Math.PI*2);g.clip();if(siegeArt.ground){g.fillStyle='#a2a398';g.fillRect(-1400,-1400,2800,2800);g.globalAlpha=.3;g.drawImage(siegeArt.ground,-1400,-1400,2800,2800);g.globalAlpha=1;}else{g.fillStyle=g.createPattern(regolithArt,'repeat');g.fillRect(-1400,-1400,2800,2800);}
 for(let i=0;i<(siegeArt.ground?7:38);i++){
  const x=(hash(i,581)-.5)*2500,y=(hash(i,776)-.5)*2500,r=110+hash(i,7)*220,pts=[];
  for(let j=0;j<11;j++){const a=j*Math.PI*2/11,k=r*(.72+hash(i*11+j,235)*.35);pts.push([x+Math.cos(a)*k,y+Math.sin(a)*k*.52]);}
  g.lineJoin='round';g.lineWidth=9;siegePolygon(g,pts,i%3?'#bdbaa90b':'#4b514819','#5b60581f');g.lineWidth=1.5;g.strokeStyle='#d5ceba35';g.beginPath();for(let j=3;j<9;j++)g.lineTo(pts[j][0]-2,pts[j][1]-4);g.stroke();
  if(i%6===0){g.strokeStyle='#5f6a681f';g.lineWidth=4;g.beginPath();g.moveTo(x-50,y);g.lineTo(x+60,y-10);g.lineTo(x+95,y+5);g.lineTo(x+170,y+3);g.stroke();}
 }
 g.restore();
 // Jagged deep exterior is a separate cached world sheet, rather than empty background.
 siegeExterior=relicCanvas(3072,3072);const e=siegeExterior.getContext('2d'),scale=3072/10000;e.translate(1536,1536);e.scale(scale,scale);e.fillStyle='#545b59';e.fillRect(-5000,-5000,10000,10000);
 const chunks=[];for(let x=-15;x<=15;x++)for(let y=-15;y<=15;y++){const cx=x*300+(hash(x+44,y+95)-.5)*160,cy=y*300+(hash(y+67,x+35)-.5)*160,d=Math.hypot(cx,cy);if(d<1480||d>5300)continue;const h=80+hash(x+91,y+72)*390,r=210+hash(x+55,y+69)*100,pts=[];for(let j=0;j<6;j++){const a=j*Math.PI/3,k=r*(.7+hash(x*13+j+67,y+85)*.35);pts.push([cx+Math.cos(a)*k,cy+Math.sin(a)*k]);}chunks.push({x:cx,y:cy,h,pts,shade:hash(x+88,y+16)});}chunks.sort((a,b)=>a.x+a.y-b.x-b.y);
 for(const c of chunks){const top=c.pts.map(q=>[q[0]-c.h,q[1]-c.h]);e.lineWidth=3;for(let j=0;j<6;j++){const k=(j+1)%6;if(j>=3)continue;siegePolygon(e,[c.pts[j],c.pts[k],top[k],top[j]],j===0?'#343e40':j===1?'#4c5653':'#59615a','#3a454250');}siegePolygon(e,top,c.shade>.5?'#96958a':'#85877d','#b2ad9870');if(siegeArt.ground){e.save();siegePolygon(e,top);e.clip();e.globalAlpha=.72;e.drawImage(siegeArt.ground,c.x-c.h-330,c.y-c.h-330,660,660);e.restore();}e.strokeStyle='#505b5677';e.lineWidth=4;e.beginPath();e.moveTo(top[0][0],top[0][1]);e.lineTo(c.x-c.h+30,c.y-c.h-10);e.lineTo(top[3][0],top[3][1]);e.stroke();for(let layer=1;layer<5;layer++){const f=layer/5;e.strokeStyle='#263d352b';e.lineWidth=3;e.beginPath();for(let j=0;j<4;j++){const q=c.pts[j],a=top[j];e.lineTo(q[0]+(a[0]-q[0])*f,q[1]+(a[1]-q[1])*f);}e.stroke();}if(c.shade>.88){e.strokeStyle='#454f4e';e.lineWidth=14;e.beginPath();e.moveTo(top[1][0],top[1][1]);e.lineTo(c.x-c.h,c.y-c.h);e.lineTo(top[5][0],top[5][1]);e.stroke();}}
 // A neutral ash apron keeps the playable ring visually separated from the cliffs.
 e.globalCompositeOperation='destination-out';e.beginPath();e.arc(0,0,RING.wall+50,0,Math.PI*2);e.fill();e.globalCompositeOperation='source-over';
}
function drawSiegeGround(){
 const extent=(W+H)/cameraZoom;ctx.fillStyle='#7b8078';ctx.fillRect((p?.x||0)-extent,(p?.y||0)-extent,extent*2,extent*2);
 ctx.drawImage(siegeExterior,-5000,-5000,10000,10000);ctx.drawImage(siegeSurface,-1400,-1400,2800,2800);drawRingGround();
}
function buildSiegeHoleFrames(){
 if(siegeHoleFrames.length)return;
 for(let f=0;f<24;f++){
  const c=relicCanvas(256,256),g=c.getContext('2d'),phase=f*Math.PI/12;g.translate(128,128);
  if(siegeArt.nam){
   // Film-quality source is warped once at load; each live core draws one cached stamp.
   g.save();g.rotate(Math.sin(phase)*.009);g.transform(1,0,Math.sin(phase)*.014,1,0,0);g.drawImage(siegeArt.nam,-128,-128,256,256);g.restore();
   g.lineWidth=.65;for(let j=0;j<8;j++){const a=phase*(j%2?1:-1)+j*2.399;g.strokeStyle=j%3?'#a7dce867':'#e2fff6b0';g.beginPath();g.ellipse(0,1,65+j*3.5,14+j*1.1,-.17,a,a+.14);g.stroke();}
   siegeHoleFrames.push(c);continue;
  }g.rotate(-.18);
  const halo=g.createRadialGradient(0,0,28,0,0,118);halo.addColorStop(0,'#01080b00');halo.addColorStop(.35,'#5babb522');halo.addColorStop(.6,'#2c839c11');halo.addColorStop(1,'#276b8600');g.fillStyle=halo;g.fillRect(-128,-128,256,256);
  // The upper lensed disk bends over the horizon; the front disk crosses its base.
  for(let j=0;j<21;j++){g.beginPath();const rad=65+j*1.65,tilt=Math.sin(phase+j*.7)*.012;g.ellipse(0,0,rad,19+j*.35,tilt,Math.PI,Math.PI*2);g.strokeStyle=j%5===0?'#c7e8e299':j%3?'#64a6af66':'#88cdd3a0';g.lineWidth=j%4===0?2:1;g.stroke();}
  g.fillStyle='#01070b';g.beginPath();g.ellipse(0,-2,43,40,0,0,Math.PI*2);g.fill();
  for(let j=0;j<7;j++){g.strokeStyle=['#d5f3ecb0','#76c3d6aa','#49869e88'][j%3];g.lineWidth=j===0?2.4:1;g.beginPath();g.ellipse(0,-2,44+j*.65,41+j*.6,0,0,Math.PI*2);g.stroke();}
  for(let j=0;j<17;j++){const a=phase*(j%2?1:-1)+j*2.399,r=57+(j%5)*8;g.strokeStyle=j%4===0?'#edfff2d9':'#83c7cc80';g.lineWidth=j%4===0?2.4:1.2;g.beginPath();g.ellipse(0,4,r,r*.23,-.015,a,a+.2+(j%3)*.14);g.stroke();}
  // Einstein bow and the fine bright shear at the front edge.
  g.strokeStyle='#a2d6d8b0';g.lineWidth=1.5;g.beginPath();g.ellipse(0,-2,64,58,0,Math.PI*1.03,Math.PI*1.97);g.stroke();g.strokeStyle='#d0efe6c9';g.lineWidth=2;g.beginPath();g.ellipse(0,7,91,20,0,.04,Math.PI-.04);g.stroke();siegeHoleFrames.push(c);
 }
}
function buildSiegeLegArt(){
 if(siegeLegArt.length||!relicArt.pilot)return;
 // Armor textures stay on articulated thigh/shin segments. Feet plant on the ground.
 for(const part of [[565,184,56,100],[550,276,65,86],[665,184,55,100],[685,278,63,84]]){const c=relicCanvas(64,100),g=c.getContext('2d');g.drawImage(relicArt.pilot,...part,0,0,64,100);siegeLegArt.push(c);}
}
function siegePose(){const walking=relicWalking()||Math.hypot(p.moveX||0,p.moveY||0)>.01;const dir=p.running?((Math.round(Math.atan2(.5*((p.moveX||0)+(p.moveY||0)),.866*((p.moveX||0)-(p.moveY||0)))/(Math.PI/4))+8)%8):relicPilotDirection();siegePilotPose.dir=dir;siegePilotPose.bob=walking?Math.cos((p.gaitPhase||0)*2)*(p.running?3:1.5):0;siegePilotPose.lean=p.running?(dir<2||dir===7?5:dir>3&&dir<7?-5:0):0;return siegePilotPose;}
function siegeMuzzle(){const pose=siegePose(),m=relicMuzzles[pose.dir],scale=GAME.presentation.pilotScale*.24,bob=pose.bob*scale;let sx=(m[0]-128)*scale+pose.lean*scale,sy=(m[1]-360)*scale+bob;siegePilotMuzzle.x=p.x+sy+sx/1.73205;siegePilotMuzzle.y=p.y+sy-sx/1.73205;siegePilotMuzzle.sx=sx;siegePilotMuzzle.sy=sy;siegePilotMuzzle.dir=pose.dir;return siegePilotMuzzle;}
function drawSiegeLimb(ax,ay,bx,by,art,width){const dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy);ctx.save();ctx.translate(ax,ay);ctx.rotate(Math.atan2(dy,dx)-Math.PI/2);ctx.drawImage(art,-width/2,-5,width,len+10);ctx.restore();}
function drawSiegePilot(){
 if(!relicArt.pilot||siegeLegArt.length<4){drawRelicPilot();return;}
 const pose=siegePose(),moving=relicWalking()||Math.hypot(p.moveX||0,p.moveY||0)>.01,phase=p.gaitPhase||0,running=p.running&&moving,scale=GAME.presentation.pilotScale*.24;
 ctx.save();ctx.translate(p.x,p.y);ctx.transform(.57735,-.57735,1,1,0,0);ctx.fillStyle='#14222c88';ctx.beginPath();ctx.ellipse(0,1,6,2.2,0,0,Math.PI*2);ctx.fill();const altitude=landingAltitude();ctx.translate(-altitude*.24,-altitude);drawEnergyAura();ctx.scale(scale,scale);if(p.inv>0)ctx.globalAlpha=.85+.15*Math.sin(time*45);
 let ux=.866*((p.moveX||p.dx)-(p.moveY||p.dy)),uy=.5*((p.moveX||p.dx)+(p.moveY||p.dy)),d=Math.hypot(ux,uy)||1;ux/=d;uy/=d;
 for(const side of [-1,1]){
  const t=((phase/(Math.PI*2)+(side<0?.5:0))%1+1)%1,stance=t<.5,travel=moving?(stance?1-t*4:-1+(t-.5)*4):0,lift=moving&&!stance?Math.sin((t-.5)*Math.PI*2)*(running?43:22):0,stride=running?63:29;
  const hx=side*25,hy=-142+pose.bob,fx=side*28+ux*travel*stride,fy=uy*travel*stride*.48-lift;
  const dx=fx-hx,dy=fy-hy,len=Math.min(159,Math.hypot(dx,dy)),mx=(hx+fx)/2,my=(hy+fy)/2,bend=Math.sqrt(Math.max(0,80*80-len*len/4)),sign=ux>=0?1:-1,kx=mx+dy/Math.max(1,len)*bend*sign,ky=my-dx/Math.max(1,len)*bend*sign,ix=side<0?0:2;
  drawSiegeLimb(hx,hy,kx,ky,siegeLegArt[ix],41);drawSiegeLimb(kx,ky,fx,fy,siegeLegArt[ix+1],35);
  ctx.fillStyle='#273238';ctx.strokeStyle='#aab3a7';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(kx,ky,11,10,0,0,Math.PI*2);ctx.fill();ctx.stroke();
 }
 const sourceX=(pose.dir%4)*256,sourceY=Math.floor(pose.dir/4)*384;ctx.save();ctx.translate(pose.lean,pose.bob);ctx.drawImage(relicArt.pilot,sourceX,sourceY,256,210,-128,-360,256,210);ctx.drawImage(relicArt.pilot,sourceX+76,sourceY+168,100,58,-52,-192,100,58);ctx.restore();
 ctx.restore();if(p.rifleFlash>0&&drop<=0){const m=siegeMuzzle();ctx.save();ctx.translate(m.x,m.y);ctx.transform(.57735,-.57735,1,1,0,0);ctx.globalAlpha=p.rifleFlash/.045;ctx.drawImage(relicGlow,-5,-4,10,8);ctx.restore();}
}
function drawSiegeSlugs(){
 const z=1/cameraZoom;ctx.save();ctx.lineCap='butt';ctx.beginPath();for(const b of bullets){if(!visible(b.x,b.y,16))continue;const length=Math.min(4.2,Math.max(0,(b.age||0)*720)),d=Math.hypot(b.vx,b.vy)||1;ctx.moveTo(b.x,b.y);ctx.lineTo(b.x-b.vx/d*length,b.y-b.vy/d*length);}
 ctx.strokeStyle='#4bb2cb66';ctx.lineWidth=3*z;ctx.stroke();ctx.strokeStyle='#bde7e5';ctx.lineWidth=1.45*z;ctx.stroke();ctx.strokeStyle='#f0fff7';ctx.lineWidth=.65*z;ctx.stroke();ctx.restore();
}
function drawSiegeNAM(){
 if(!p)return;ctx.save();if(nabAim){const q=nabTarget(),a=screenPoint(p.x,p.y),b=screenPoint(q.x,q.y),z=1/cameraZoom;relicRadius(b,p.nabRadius,'');ctx.strokeStyle='#b3e2e1';ctx.lineWidth=1.5*z;ctx.beginPath();ctx.moveTo(a.x,a.y-8);ctx.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2-95,b.x,b.y);ctx.stroke();}
 const step=Math.max(1,Math.ceil(namCores.length/(signalQuiet?4:12)));
 for(let i=0;i<namCores.length;i+=step){const n=namCores[i];if(!visible(n.b.x,n.b.y,n.radius+100))continue;
  if(n.stage==='flight'){const t=Math.min(1,n.t/GAME.abilities.nab.flight),s=screenPoint(n.a.x+(n.b.x-n.a.x)*t,n.a.y+(n.b.y-n.a.y)*t);s.y-=Math.sin(t*Math.PI)*(70+(i%3)*22);s.x+=(n.arc||0)*Math.sin(t*Math.PI)*13;ctx.drawImage(relicGlow,s.x-22,s.y-22,44,44);ctx.fillStyle='#dffff4';ctx.beginPath();ctx.arc(s.x,s.y,2.8,0,Math.PI*2);ctx.fill();continue;}
  const s=screenPoint(n.b.x,n.b.y),size=Math.min(190,n.radius*1.5)*(1+Math.sin(elapsed*17+n.id)*.012),lens=relicLensFrames[(Math.floor(elapsed*16)+i*3)%16];ctx.globalAlpha=.85;ctx.drawImage(lens,s.x-n.radius*1.225,s.y-n.radius*.707,n.radius*2.45,n.radius*1.414);ctx.globalAlpha=1;
  const frame=siegeHoleFrames[(Math.floor(elapsed*24)+i*5)%24];ctx.drawImage(frame,s.x-size/2,s.y-size*.49,size,size);const r=n.radius,z=1/cameraZoom;ctx.strokeStyle='#88bfc24a';ctx.lineWidth=z;ctx.beginPath();for(let j=0;j<8;j++){const a=j*Math.PI/4;ctx.ellipse(s.x,s.y,r*1.225,r*.707,0,a,a+.15);}ctx.stroke();
 }
 for(let i=0;i<Math.min(namBursts.length,signalQuiet?2:8);i++){const b=namBursts[i],s=screenPoint(b.x,b.y),t=1-b.life/.6,r=b.radius*Math.sqrt(Math.max(0,t));ctx.globalAlpha=Math.max(0,1-t);ctx.strokeStyle='#b9e9e4';ctx.lineWidth=Math.max(1,7*(1-t))/cameraZoom;ctx.beginPath();ctx.ellipse(s.x,s.y,r*1.225,r*.707,0,0,Math.PI*2);ctx.stroke();if(t<.23){const d=100*(1-t*3);ctx.drawImage(relicGlow,s.x-d,s.y-d,d*2,d*2);}}
 ctx.restore();
}
function drawPilotAboveNAM(){if(!p||!liveVortices)return;let overlap=false;for(const n of namCores)if(n.stage==='vortex'&&(p.x-n.b.x)**2+(p.y-n.b.y)**2<n.radius*n.radius){overlap=true;break;}if(!overlap)return;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(W/2+viewShakeX,H/2+viewShakeY);ctx.scale(cameraZoom,cameraZoom);ctx.transform(.866,.5,-.866,.5,0,0);ctx.translate(-p.x,-p.y);drawMachine();ctx.restore();}
function drawSiegeCLR(){
 if(!clrBeam)return;const b=clrBeam,t=1-b.life/b.duration,a=Math.atan2(b.uy,b.ux),r=b.range*Math.min(1,.08+t*5),fade=Math.min(1,b.life*5),z=1/cameraZoom;
 ctx.save();ctx.globalAlpha=fade;relicConePath(b.a.x,b.a.y,r,a,b.half);ctx.fillStyle='#074052a6';ctx.fill();ctx.strokeStyle='#226980a8';ctx.lineWidth=15*z;ctx.stroke();ctx.strokeStyle='#72d3e1';ctx.lineWidth=5*z;ctx.stroke();ctx.strokeStyle='#e2fff3';ctx.lineWidth=1.6*z;ctx.stroke();
 // Faceted pressure wave, concentric shears and fragments use a fixed optical budget.
 ctx.beginPath();const n=signalQuiet?9:19;for(let j=0;j<n;j++){const q=a-b.half+(j+.5)/n*b.half*2,front=r*(.78+hash(j,45)*.22),tail=front*(.5+hash(j,19)*.25);ctx.moveTo(b.a.x+Math.cos(q)*tail,b.a.y+Math.sin(q)*tail);ctx.lineTo(b.a.x+Math.cos(q)*front,b.a.y+Math.sin(q)*front);}ctx.strokeStyle='#b3e6e0bb';ctx.lineWidth=2*z;ctx.stroke();ctx.globalAlpha=fade*.8;for(let j=1;j<4;j++){ctx.strokeStyle=j===1?'#a2d8dc':'#66a9b68a';ctx.lineWidth=(j===1?2:1)*z;ctx.beginPath();ctx.arc(b.a.x,b.a.y,r*(1-j*.09),a-b.half,a+b.half);ctx.stroke();}ctx.restore();
}
function buildSiegeOptics(){
 if(siegeBeamStamp)return;siegeBeamStamp=relicCanvas(256,64);let g=siegeBeamStamp.getContext('2d'),v=g.createLinearGradient(0,0,0,64);for(const [at,c] of [[0,'#13516e00'],[.25,'#1a9bc32a'],[.43,'#53cadbba'],[.49,'#d0fff2'],[.51,'#f0fff7'],[.57,'#79d6dfba'],[.75,'#1a9bc32a'],[1,'#13516e00']])v.addColorStop(at,c);g.fillStyle=v;g.fillRect(0,0,256,64);g.globalCompositeOperation='source-atop';for(let j=0;j<24;j++){g.fillStyle=j%3?'#c3eee618':'#eefff836';g.fillRect(j*11,25,1,14);}g.globalCompositeOperation='source-over';
 siegeDroneBody=relicCanvas(96,96);g=siegeDroneBody.getContext('2d');g.translate(48,48);g.lineWidth=1.5;for(const side of [-1,1]){siegePolygon(g,[[side*8,-13],[side*32,-9],[side*36,9],[side*11,14]],'#243e46','#7caaa9');siegePolygon(g,[[side*11,-9],[side*28,-6],[side*29,4],[side*11,7]],'#4a6267','#a7b9af');g.fillStyle='#b0e7dd';g.fillRect(side<0?-31:24,-3,7,3);}siegePolygon(g,[[0,-24],[12,-7],[10,16],[0,25],[-10,16],[-12,-7]],'#101f2a','#a8c6c0');siegePolygon(g,[[0,-20],[7,-5],[0,1],[-7,-5]],'#657d80','#cae4da');g.fillStyle='#b6f1e6';g.fillRect(-2,3,4,12);g.fillStyle='#122d3c';g.fillRect(-7,16,14,5);
}
function siegeBeam(ax,ay,bx,by,width,alpha=1){const dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy);if(d<.1)return;ctx.save();ctx.globalAlpha*=alpha;ctx.translate(ax,ay);ctx.rotate(Math.atan2(dy,dx));ctx.drawImage(siegeBeamStamp,0,-width*3.5,d,width*7);ctx.strokeStyle='#9ad7d6a8';ctx.lineWidth=.65/cameraZoom;ctx.beginPath();ctx.moveTo(0,-width*.55);ctx.lineTo(d,-width*.55);ctx.moveTo(0,width*.55);ctx.lineTo(d,width*.55);ctx.stroke();ctx.restore();}
function drawSiegeAftermath(){
 const z=1/cameraZoom;for(const q of aftermath){if(q.life<=0||!visible(q.x,q.y,q.size+500))continue;const t=1-q.life/q.duration,fade=(1-t)**1.6;ctx.save();ctx.globalAlpha=fade;
  if(q.kind==='line'){if(q.color==='#8564ff'){ctx.restore();continue;}const phase=q.color==='#147eff',w=Math.max(2*z,q.size*(phase?.8:1.1));line(q.x,q.y,q.bx,q.by,'#152b35aa',w*2);line(q.x,q.y,q.bx,q.by,phase?'#8acee9':'#7ac9cf',w*.3);line(q.x,q.y,q.bx,q.by,'#ddf5e9',.9*z);const dx=q.bx-q.x,dy=q.by-q.y,d=Math.hypot(dx,dy)||1,nx=-dy/d,ny=dx/d;ctx.beginPath();const n=signalQuiet?4:8;for(let j=0;j<n;j++){const k=(j+.4)/n,x=q.x+dx*k,y=q.y+dy*k,s=(j%2?1:-1)*(w*.8+Math.sin(t*3+j)*3);ctx.moveTo(x+nx*s,y+ny*s);ctx.lineTo(x+nx*s+dx/d*8,y+ny*s+dy/d*8);}ctx.strokeStyle='#b1d8d0';ctx.lineWidth=z;ctx.stroke();
  }else{const r=q.size*Math.min(1,.15+Math.sqrt(t)*1.2);ctx.globalAlpha=fade*.8;ctx.strokeStyle='#0a2d3d99';ctx.lineWidth=10*z;ctx.beginPath();ctx.arc(q.x,q.y,r,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#8cced8';ctx.lineWidth=3*z;ctx.stroke();ctx.strokeStyle='#d4f1e4';ctx.lineWidth=z;ctx.stroke();ctx.strokeStyle='#8fbbc2';ctx.beginPath();for(let j=0;j<8;j++){const a=j*Math.PI/4;ctx.moveTo(q.x+Math.cos(a)*r*.86,q.y+Math.sin(a)*r*.86);ctx.lineTo(q.x+Math.cos(a)*(r+8*z),q.y+Math.sin(a)*(r+8*z));}ctx.stroke();if(t<.25){ctx.globalAlpha=(.25-t)*2;const d=Math.min(75,q.size*.6);ctx.drawImage(relicGlow,q.x-d,q.y-d,d*2,d*2);}}
  ctx.restore();
 }
}
function buildSiegeArt(){buildSiegeTerrain();buildSiegeHoleFrames();buildSiegeLegArt();buildSiegeOptics();siegeArtApplied=true;floorDirty=sceneDirty=true;}
function drawSiegeSpires(front){
 if(!siegeArt.spires){drawRelicSpires(front);return;}const depth=p?p.x+p.y:0;
 for(const r of rocks){const h=hives.get(hiveKey(r)),z=spireHeight(r);if(r.designTransformed||z<12||r.ringRidge||isSpentSpire(r)||h?.destroyed||(r.x+r.y>depth)!==front||!visible(r.x-z*.15,r.y-z*.7,z+180))continue;
  const role=r.spawnRole==='boss'?2:r.spawnRole==='elite'?1:0,age=h?.broken?time-h.brokenAt:-1,rise=h?Math.min(1,h.rise/(h.opening?2.4:GAME.spires.riseTime)):0,opened=h?.broken?smooth(Math.min(1,Math.max(0,age)/.85)):0;
  ctx.save();if(z>25){ctx.globalAlpha=Math.min(.3,z/r.h*.3);ctx.fillStyle='#1d2a2a';ctx.beginPath();ctx.ellipse(r.x,r.y,r.r*1.5,r.r,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}ctx.translate(r.x,r.y);ctx.transform(.57735,-.57735,1,1,0,0);if(r.finalSpire){const age=time-r.designBorn;ctx.translate(0,-Math.max(0,age-1)*45);ctx.globalAlpha=Math.max(0,Math.min(1,3.4-age));}
  // Complete isometric base and sides stay fixed; crown panels physically separate.
  ctx.save();ctx.beginPath();ctx.rect(-r.r*3,-r.h-60,r.r*6,r.h+68);ctx.clip();const cellW=512,cellH=768,sy=r.h/(role===2?570:500),sx=r.r/128,yy=-656*sy+r.h-z;
  ctx.drawImage(siegeArt.spires,role*cellW,0,cellW,cellH,-292*sx,yy,cellW*sx,cellH*sy);
  if(opened>0){ctx.globalAlpha=opened;ctx.drawImage(siegeArt.spires,role*cellW,cellH,cellW,cellH,-292*sx,yy,cellW*sx,cellH*sy);ctx.globalAlpha=1;}
  if(h&&!h.broken&&rise>.45){ctx.strokeStyle=role===2?'#d98481':'#afd8d0';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(-r.r*.16,-z*.85);ctx.lineTo(r.r*.12,-z*.63);ctx.lineTo(-r.r*.1,-z*.47);ctx.stroke();}
  if(age>=0&&age<1.2){for(let j=0;j<6&&relicDebrisLeft>0;j++,relicDebrisLeft--){const t=Math.max(0,age-j*.04),side=j%2?1:-1;ctx.save();ctx.translate(side*r.r*(.2+t*.8),-r.h*.68+t*t*r.h*.75);ctx.rotate(side*t);ctx.globalAlpha=Math.min(1,(1.2-age)*3);ctx.drawImage(rockChip,-7,-12,14,24);ctx.restore();}}
  ctx.restore();if(h){const roster=r.mega?[0,0,0]:designRoster(r);for(let i=0;i<3;i++){ctx.fillStyle=r.mega?'#ffffff':GAME.probes[roster[i]]?.color||'#a8dfdc';ctx.fillRect((i-1)*5-1.5,-z*.88,3,9);}}ctx.restore();
  if(h&&(!h.broken||age<1.2)){ctx.strokeStyle='#4c56504a';ctx.lineWidth=2;ctx.beginPath();for(let j=0;j<5;j++){const a=j*2.399,rr=r.r*(1+rise*.3);ctx.moveTo(r.x+Math.cos(a)*rr,r.y+Math.sin(a)*rr);ctx.lineTo(r.x+Math.cos(a+.1)*rr*1.6,r.y+Math.sin(a+.1)*rr*1.6);}ctx.stroke();}
 }
}
function drawSiegeBosses(){
 if(!p)return;for(const e of siegeBosses){if(e.hp<=0||e.captured||!visible(e.x,e.y,200))continue;const pose=e.emerge>0?relicCrawlPose(e):e;ctx.save();ctx.translate(pose.x,pose.y);ctx.fillStyle='#0d1b2377';ctx.beginPath();ctx.ellipse(0,0,e.r*1.25,e.r*.9,0,0,Math.PI*2);ctx.fill();ctx.transform(.57735,-.57735,1,1,0,0);if(e.indivisible)ctx.scale(2.3,2.3);const w=e.bossKind===2?154:138,h=168;
  if(siegeArt.bosses)ctx.drawImage(siegeArt.bosses,e.bossKind*512,0,512,512,-w/2,-h*.62,w,h);else{ctx.scale(1.5,1.5);const c=projectedAtlas[3][0];ctx.drawImage(c,-c.width/2,-c.height,c.width,c.height);}
  if(e.bossState==='warn'){ctx.globalAlpha=.6+.3*Math.sin(elapsed*20);ctx.strokeStyle='#ed6666';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-18,-30);ctx.lineTo(0,-47);ctx.lineTo(18,-30);ctx.stroke();}ctx.restore();}
}
function bossLanePath(ax,ay,bx,by,width){const dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy)||1,nx=-dy/d*width,ny=dx/d*width;ctx.beginPath();ctx.moveTo(ax+nx,ay+ny);ctx.lineTo(bx+nx,by+ny);ctx.lineTo(bx-nx,by-ny);ctx.lineTo(ax-nx,ay-ny);ctx.closePath();}
function drawBossWarnings(){
 for(const e of siegeBosses){if(e.hp<=0||e.captured||!['warn','strike'].includes(e.bossState))continue;ctx.save();const firing=e.bossState==='strike';ctx.fillStyle=firing?'#e334344f':'#7d142a66';ctx.strokeStyle=firing?'#ffd7cd':'#f04d5e';ctx.lineWidth=(firing?3:2)/cameraZoom;
  if(e.bossKind===0){bossLanePath(e.bossAX,e.bossAY,e.bossBX,e.bossBY,e.r*.65);ctx.fill();ctx.stroke();const dx=e.bossBX-e.bossAX,dy=e.bossBY-e.bossAY,d=Math.hypot(dx,dy)||1,nx=-dy/d,ny=dx/d;ctx.beginPath();for(let j=1;j<7;j++){const t=j/7,x=e.bossAX+dx*t,y=e.bossAY+dy*t;ctx.moveTo(x+nx*9-dx/d*7,y+ny*9-dy/d*7);ctx.lineTo(x,y);ctx.lineTo(x-nx*9-dx/d*7,y-ny*9-dy/d*7);}ctx.stroke();}
  else if(e.bossKind===1){ctx.beginPath();ctx.arc(e.x,e.y,245,0,Math.PI*2);ctx.arc(e.x,e.y,95,0,Math.PI*2,true);ctx.fill();ctx.stroke();}
  else for(let j=0;j<3;j++){const a=e.bossAngle+j*Math.PI*2/3;bossLanePath(e.x,e.y,e.x+Math.cos(a)*350,e.y+Math.sin(a)*350,17);ctx.fill();ctx.stroke();}
  ctx.restore();
 }
}

function buildSiegeFinale(){
 if(siegeFinalSurface)return;siegeFinalSurface=relicCanvas(1400,1000);const g=siegeFinalSurface.getContext('2d');g.translate(700,340);g.scale(.37,.37);g.transform(.866,.43,-.866,.43,0,0);
 // Oblique exterior, with depth beneath the machine platform.
 g.drawImage(siegeExterior,-5000,-5000,10000,10000);g.save();g.translate(95,95);g.fillStyle='#1a3037';g.beginPath();g.arc(0,0,1370,0,Math.PI*2);g.fill();g.restore();g.drawImage(siegeSurface,-1400,-1400,2800,2800);g.drawImage(ringArt[3],-1500,-1500,3000,3000);
 // Irregular fracture cells follow nearest-seed regions; no rectangular tile grid.
 const seeds=[];for(let i=0;seeds.length<44&&i<500;i++){const q=[24+hash(i+901,17)*1352,20+hash(i+407,71)*960];if(seeds.every(a=>(a[0]-q[0])**2+(a[1]-q[1])**2>10000))seeds.push(q);}
 for(let index=0;index<seeds.length;index++){
  const seed=seeds[index];let hull=[[0,0],[1400,0],[1400,1000],[0,1000]];
  for(let k=0;k<seeds.length&&hull.length;k++){if(k===index)continue;const other=seeds[k],nx=other[0]-seed[0],ny=other[1]-seed[1],mx=(seed[0]+other[0])/2,my=(seed[1]+other[1])/2,next=[];
   for(let j=0;j<hull.length;j++){const a=hull[j],b=hull[(j+1)%hull.length],da=(a[0]-mx)*nx+(a[1]-my)*ny,db=(b[0]-mx)*nx+(b[1]-my)*ny;if(da<=0)next.push(a);if((da<=0)!==(db<=0)){const t=da/(da-db);next.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}hull=next;
  }
  if(hull.length<3)continue;const pts=[];
  for(let edge=0;edge<hull.length;edge++){const a=hull[edge],b=hull[(edge+1)%hull.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;for(const f of [.04,.38,.66,.96]){const cut=2+(f===.38||f===.66?hash(index,edge*4+f)*12:0);pts.push([a[0]+dx*f-dy/len*cut,a[1]+dy*f+dx/len*cut]);}}
  const left=Math.max(0,Math.floor(Math.min(...pts.map(q=>q[0])))),top=Math.max(0,Math.floor(Math.min(...pts.map(q=>q[1])))),right=Math.min(1400,Math.ceil(Math.max(...pts.map(q=>q[0])))),bottom=Math.min(1000,Math.ceil(Math.max(...pts.map(q=>q[1])))),c=relicCanvas(right-left+2,bottom-top+2),cg=c.getContext('2d');cg.translate(-left,-top);siegePolygon(cg,pts);cg.clip();cg.drawImage(siegeFinalSurface,0,0);siegeFinalChunks.push({art:c,x:left,y:top,cx:(left+right)/2,cy:(top+bottom)/2,points:pts,seed:hash(index,71)});
 }
}
function drawSiegeFinale(){
 ctx=mainCtx;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);ctx.drawImage(starArt,0,0,W,H);
 const t=finaleTime,launch=Math.max(0,t-3.2),pull=Math.min(1,t/3.2),zoom=t<3.2?1.12-.055*t:Math.max(.24,.944/(1+launch*.35)),worldY=H*.26+launch*H*.095,worldX=W*.51-launch*W*.018,worldW=W*1.15*zoom,worldH=worldW/1.4;
 ctx.save();ctx.globalAlpha=Math.max(0,1-Math.max(0,t-6.3)/3.5);if(t<3.2)ctx.drawImage(siegeFinalSurface,worldX-worldW/2,worldY,worldW,worldH);else{
  const scale=worldW/1400;for(const piece of siegeFinalChunks){const dx=piece.cx-700,dy=piece.cy-340,d=Math.hypot(dx,dy)||1,push=launch*(15+piece.seed*45)+launch*launch*18,x=worldX-worldW/2+piece.cx*scale+dx/d*push,y=worldY+piece.cy*scale+dy/d*push*.45+launch*launch*(10+piece.seed*13);ctx.save();ctx.translate(x,y);ctx.rotate((piece.seed-.5)*launch*.38);ctx.scale(1,Math.max(.25,1-launch*.07*(.5+piece.seed)));const depth=(55+piece.seed*70)*scale;for(let edge=0;edge<piece.points.length;edge++){const a=piece.points[edge],b=piece.points[(edge+1)%piece.points.length],ax=(a[0]-piece.cx)*scale,ay=(a[1]-piece.cy)*scale,bx=(b[0]-piece.cx)*scale,by=(b[1]-piece.cy)*scale;siegePolygon(ctx,[[ax,ay],[bx,by],[bx,by+depth],[ax,ay+depth]],edge%3?'#253d45':'#526369','#101f27');if(edge%3===0)line(ax,ay+depth*.6,bx,by+depth*.6,'#7faeac88',Math.max(.5,scale));}ctx.drawImage(piece.art,(piece.x-piece.cx)*scale,(piece.y-piece.cy)*scale,piece.art.width*scale,piece.art.height*scale);if(launch<1.8){ctx.globalAlpha*=Math.max(0,1-launch/1.8);ctx.lineWidth=1.5;siegePolygon(ctx,piece.points.map(q=>[(q[0]-piece.cx)*scale,(q[1]-piece.cy)*scale]),null,'#c3eee3');}ctx.restore();}
 }ctx.restore();
 const originX=W*.5,originY=H*.55,px=t<3.2?originX:originX+Math.min(W*.32,launch*launch*W*.018),py=t<3.2?originY:originY-Math.min(H*.66,launch*launch*H*.024);
 // Power is visibly drawn into the pilot from every part of the machine.
 if(t<3.7){ctx.save();for(let j=0;j<36;j++){const a=j*2.399,cycle=(elapsed*.8+j*.071)%1,r=(1-cycle)*(160+hash(j,801)*Math.min(W,H)*.5),x=originX+Math.cos(a)*r,y=originY+Math.sin(a)*r*.48;ctx.globalAlpha=(.25+pull*.6)*cycle;line(x,y,originX+(x-originX)*.75,originY+(y-originY)*.75,'#aee5e3',1+pull*2);}ctx.restore();}
 const radius=t<3.2?40+Math.pow(pull,3)*155:Math.max(28,170-launch*34);ctx.globalAlpha=t<3.2?.5+pull*.5:1;ctx.drawImage(relicGlow,px-radius,py-radius,radius*2,radius*2);ctx.globalAlpha=1;
 if(launch>0){const worldOriginY=originY+launch*H*.1,thickness=Math.max(6,30-launch*3);const trailX=originX-px,trailY=worldOriginY-py,trailLength=Math.hypot(trailX,trailY)||1;ctx.save();ctx.translate(px,py+7);ctx.rotate(Math.atan2(trailY,trailX));ctx.drawImage(siegeBeamStamp,0,-thickness*2.5,trailLength,thickness*5);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(trailLength,-thickness*1.2);ctx.lineTo(trailLength,thickness*1.2);ctx.closePath();const jet=ctx.createLinearGradient(0,0,trailLength,0);jet.addColorStop(0,'#e3fff3d9');jet.addColorStop(.3,'#8bdde99c');jet.addColorStop(1,'#397ba311');ctx.fillStyle=jet;ctx.fill();ctx.restore();ctx.drawImage(relicGlow,originX-150,worldOriginY-90,300,180);
  // Structural fragments are individually oblique, irregular, and move in depth.
  let budget=signalQuiet?24:56;for(let j=0;j<budget;j++){const a=j*2.399,speed=30+hash(j,924)*180,r=launch*speed,x=worldX+Math.cos(a)*r,y=worldY+worldH*.35+Math.sin(a)*r*.35+launch*launch*(12+hash(j,643)*7),size=(9+hash(j,61)*24)*Math.max(.3,zoom);ctx.save();ctx.translate(x,y);ctx.rotate(a+launch*(j%2?1:-1)*.35);ctx.globalAlpha=Math.max(0,1-launch/6);ctx.drawImage(rockChip,-size,-size*.5,size*2,size);ctx.restore();}
  const rr=launch*Math.max(W,H)*.32;ctx.save();ctx.globalAlpha=Math.max(0,1-launch/2.3);ctx.strokeStyle='#b7ede3';ctx.lineWidth=Math.max(1,12-launch*4);ctx.beginPath();ctx.ellipse(worldX,worldY+worldH*.35,rr,rr*.34,0,0,Math.PI*2);ctx.stroke();ctx.restore();
 }
 const body=machineFrames[0];if(body){const scale=t<3.2?1.15:Math.max(.35,1.15-launch*.11);ctx.save();ctx.translate(px,py);ctx.rotate(launch>0?.42:0);ctx.scale(scale,scale);ctx.drawImage(body,-38,-90,76,100);ctx.restore();}
 if(t>=3.2&&t<3.42){ctx.globalAlpha=(1-(t-3.2)/.22)*.7;ctx.fillStyle='#d9fff4';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;}
 ctx.textAlign='left';ctx.font='600 12px NMB';ctx.fillStyle='#bcdfd8';ctx.fillText(t<3.2?'ACCUMULATED ENERGY / CRITICAL':t<6?'MACHINE INTEGRITY / LOST':'TRAJECTORY / BEYOND',W*.07,H*.12);ctx.font='500 10px NMB';ctx.fillStyle='#7bacae';ctx.fillText(t<3.2?'THE STRUCTURE RESPONDS.':'ORIGIN UNKNOWN. PURPOSE UNKNOWN.',W*.07,H*.12+22);ctx.restore();
}
function installSiegeQA(){if(typeof location==='undefined'||location.hostname!=='terminal.local'||location.hash!=='#qa')return;const bar=$('ring-qa');for(const [label,fn] of [
 ['QA / 45K',()=>{start();drop=0;need=Infinity;p.inv=1e6;time=runClock=720;rocks=[];rockGrid.clear();hives.clear();siegeBossIndex=4;nextKillEruption=Infinity;for(let i=0;i<45000;i++){makeEnemy();const e=enemies.at(-1),a=i*2.399963229728653,r=40+Math.sqrt((i+.5)/45000)*1250;Object.assign(e,{x:Math.cos(a)*r,y:Math.sin(a)*r,emerge:0,elite:false,giant:0,bodyScale:1,hp:1e8,baseSpeed:0,speed:0,auraMask:0,reflector:false});}rebuildEnemyGrid();updateDps(0);cameraZoom=cameraTarget=.42;draw();toggleDeveloperPause();}],
 ['QA / BOSSES',()=>{start();drop=0;need=Infinity;p.inv=1e6;time=runClock=240;for(let j=0;j<3;j++){const e=spawnSiegeBoss(j);e.x=180+Math.cos(j*2.1)*160;e.y=100+Math.sin(j*2.1)*160;e.bossTimer=.01;}updateSiegeBosses(.02);cameraZoom=cameraTarget=1.2;rebuildEnemyGrid();draw();toggleDeveloperPause();}],
 ['QA / EXTERIOR',()=>{start();drop=0;need=Infinity;p.inv=1e6;p.x=850;p.y=650;cameraZoom=cameraTarget=.75;floorDirty=true;draw();toggleDeveloperPause();}]
 ]){const b=document.createElement('button');b.textContent=label;b.onclick=fn;bar.append(b);}}
function installSiegeArt(){
 buildSiegeArt();preloadSiegeArt();drawGround=drawSiegeGround;drawCompactPilot=drawSiegePilot;relicMuzzle=siegeMuzzle;drawArsenal=drawSiegeNAM;drawCLR=drawSiegeCLR;drawRocks=drawSiegeSpires;buildRingFinale=buildSiegeFinale;drawCataclysm=drawSiegeFinale;relicBeam=siegeBeam;drawWeaponAftermath=drawSiegeAftermath;
 const deployArt=drawDrone;drawDrone=function(){const previous=droneSprite;droneSprite=siegeDroneBody;deployArt();droneSprite=previous;};const hunterArt=drawAutoDrone;drawAutoDrone=function(){const previous=droneSprite;droneSprite=siegeDroneBody;hunterArt();droneSprite=previous;};
 const drawBase=draw;draw=function(){if(!siegeLegArt.length&&relicArt.pilot)buildSiegeLegArt();drawBase();};
 const oldTerrain=terrain;terrain=function(){return oldTerrain().filter(r=>!r.ringRidge);};
 // The finale has a single completion path; it must not overwrite the result ledger.
 updateFinale=function(dt){finaleTime+=dt;if(finaleTime>=3.2&&finaleStage===0){finaleStage=1;playWeaponSound('nabBoom');}if(finaleTime>=3.5&&finaleStage===1){finaleStage=2;playWeaponSound('slice');}if(finaleTime>=GAME.round.finaleSeconds&&!finaleComplete){finaleComplete=true;finish(true);$('endtag').textContent='ASCENSION COMPLETE';}};
 RingMusic.prototype.sync=function(dt){if(!this.started||!this.tracks.length)return;this.clock+=dt;if(this.clock<.08)return;const step=this.clock;this.clock=0;const playing=(state==='play'||state==='finale')&&!developerPaused,t=roundElapsed(),phase=state==='finale'?5:t<180?0:t<420?1:t<720?2:3;if(!playing){for(const a of this.tracks)a.pause();return;}const offset=phase===5?Math.min(9.9,finaleTime):t%60;if(phase!==this.phase){this.phase=phase;this.play(phase,offset);if(phase===3)this.play(4,offset);}else if(this.tracks[phase].paused)this.play(phase,offset);if(phase===3&&this.tracks[4].paused)this.play(4,offset);const v=Math.max(0,Math.min(1,meta.settings.musicVolume??.8)),duck=dashAim||nabAim||clrHolding?.87:1;for(let j=0;j<this.tracks.length;j++){const target=(j===phase?.66:j===4&&phase===3?.30*Math.max(0,Math.min(1,(t-720)/180)):0)*v*duck,a=this.tracks[j];a.volume+=(target-a.volume)*(1-Math.exp(-step*2.2));if(target===0&&a.volume<.001){a.volume=0;a.pause();}}if(this.filter)this.filter.frequency.setTargetAtTime(dashAim||nabAim?3400:18000,audioCtx.currentTime,.12);};
}
