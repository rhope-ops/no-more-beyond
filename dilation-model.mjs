export const DILATION=Object.freeze({
  seconds:3,baseCapacity:2,rechargeRatio:3,aimSpeed:.001,tickSeconds:.25,
  breakSeconds:.85,prelude:1.05,after:1.5,
  view:Object.freeze([320,70,1040,730]),center:Object.freeze([835,420]),bubbleRadius:306,
  arc:Object.freeze({x:835,y:420,r:250,start:122*Math.PI/180,end:58*Math.PI/180,width:8})
});
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
// Back-loaded recovery with a zero slope at each endpoint.
export function worldSpeed(elapsed,capacity=DILATION.seconds){
  const x=clamp(elapsed/capacity)**8;
  return .01+.99*(1-(1-x)**2);
}
export function simulationBetween(from,to,capacity=DILATION.seconds){
  const integral=t=>{const x=clamp(t,0,capacity)/capacity;return capacity*(.01*x+.99*(2*x**9/9-x**17/17));};
  return Math.max(0,Math.min(to,0)-from)+integral(to)-integral(from)+Math.max(0,to-Math.max(from,capacity));
}
// Capacity adds quarter-second intervals, never physical length.
export function timerGeometry(capacity=DILATION.seconds,fraction=1){
  const a=DILATION.arc,middle=(a.start+a.end)/2,half=(a.start-a.end)*clamp(fraction)/2;
  return {start:middle+half,end:middle-half,mid:middle,
    ticks:Array.from({length:Math.round(capacity/DILATION.tickSeconds)+1},(_,i)=>({
      angle:a.start-(a.start-a.end)*i/(capacity/DILATION.tickSeconds),major:i%4===0,seconds:i*DILATION.tickSeconds
    }))};
}
export function actorPose(worldTime,playerTime=worldTime){
  const travel=(worldTime*95)%1040;
  return {enemyX:1260-travel,enemyY:247+13*Math.sin(worldTime*.65),enemyAlpha:clamp(travel/65)*clamp((1040-travel)/65),
    idle:Math.sin(playerTime*2.1),walk:worldTime*10};
}
export class DilationPreview{
  constructor(capacity=DILATION.seconds){this.capacity=capacity;this.loop=true;this.playing=true;this.demo=true;this.reset();}
  reset(){
    this.time=-DILATION.prelude;this.phase='ready';this.elapsed=0;this.recharge=0;this.readyAge=0;this.realTime=0;
    this.actorTime=1.05;this.playerTime=0;this.player={x:0,y:0,vx:0,vy:0};this.move={x:0,y:0};
    this.shots=[];this.nextShot=0;this.shotId=0;this.aim=null;this.strength=0;this.breakAge=100;
    this.nvn=100;this.slcCooldown=2;this.comparing=false;this.firing=false;this.autoStart=true;
  }
  get remaining(){return this.phase==='active'?Math.max(0,this.capacity-this.elapsed):this.capacity;}
  get speed(){return this.aim?DILATION.aimSpeed:this.phase==='active'?worldSpeed(this.elapsed,this.capacity):1;}
  get frame(){
    const active=this.phase==='active',recharging=this.phase==='recharge',ready=this.phase==='ready';
    const charge=active?this.remaining/this.capacity:recharging?clamp(this.recharge/(this.capacity*3)):1;
    const breaking=this.breakAge<DILATION.breakSeconds;
    return {active,aiming:!!this.aim,aim:this.aim,recharging,ready,phase:this.aim?'aim':this.phase,step:active?Math.floor(this.elapsed):-1,
      remaining:active?this.remaining:0,speed:this.speed,strength:this.strength,pulse:active?Math.exp(-this.elapsed*15):0,
      charge,barOpacity:ready?1:.09+.91*charge**.72,
      readout:ready?'RDY':(active?this.remaining:this.capacity*charge).toFixed(2),
      breaking,breakProgress:breaking?this.breakAge/DILATION.breakSeconds:0,
      breakAlpha:breaking?Math.sin(Math.PI*clamp(this.breakAge/.11)/2)*(1-this.breakAge/DILATION.breakSeconds)**1.5:0,
      label:this.aim?`${this.aim} / AIMING`:active?'OVR / ACTIVE':recharging?'OVR / RECHARGING':'OVR / READY'};
  }
  activate(){
    if(this.phase!=='ready'||this.nvn<100-1e-8)return false;
    this.phase='active';this.elapsed=0;this.recharge=0;this.time=0;this.nvn=0;this.nextShot=0;this.autoStart=false;this.comparing=false;return true;
  }
  setAim(skill){
    const was=!!this.aim;this.aim=skill||null;
    if(this.aim&&this.phase==='ready'){this.comparing=true;this.autoStart=false;}
    if(was&&!this.aim&&this.phase!=='active')this.breakAge=0;
  }
  setCapacity(seconds){this.capacity=clamp(Math.round(seconds*4)/4,2,8);this.reset();this.playing=true;}
  replay(){const demo=this.demo;this.reset();this.demo=demo;this.activate();this.playing=true;}
  seek(time){const loop=this.loop;this.replay();this.loop=false;this.tick(clamp(Number(time),0,this.capacity*4+.85));this.loop=loop;this.playing=false;}
  normal(){this.reset();this.autoStart=false;this.comparing=true;this.playing=true;}
  tick(dt){
    if(!this.playing||!(dt>0)||!Number.isFinite(dt))return;
    let left=dt;
    while(left>1e-10){
      let h=Math.min(left,1/120);
      if(this.phase==='active')h=Math.min(h,this.remaining/(this.aim?DILATION.aimSpeed:1));
      if(this.phase==='recharge')h=Math.min(h,Math.max(0,this.capacity*3-this.recharge));
      if(h<1e-10){this.finishPhase();continue;}
      this.step(h);left-=h;
    }
  }
  finishPhase(){
    if(this.phase==='active'){this.phase='recharge';this.elapsed=this.capacity;this.recharge=0;if(!this.aim)this.breakAge=0;}
    else if(this.phase==='recharge'){this.phase='ready';this.readyAge=0;this.recharge=this.capacity*3;}
  }
  step(dt){
    const active=this.phase==='active',aiming=!!this.aim;
    const drain=aiming?DILATION.aimSpeed:1;
    const worldDt=aiming?dt*DILATION.aimSpeed:active?simulationBetween(this.elapsed,this.elapsed+dt,this.capacity):dt;
    const playerDt=aiming?dt*DILATION.aimSpeed:dt;
    this.actorTime+=worldDt;this.playerTime+=playerDt;this.realTime+=dt;this.time+=dt;this.breakAge+=dt;
    // Cooldowns and resource recovery stay on real time throughout OVR.
    this.slcCooldown=Math.max(0,this.slcCooldown-dt);this.nvn=Math.min(100,this.nvn+25*dt);
    const manual=!!(this.move.x||this.move.y),moving=(active&&this.demo)||manual;
    const speed=active?220:110;
    const vx=manual?this.move.x*speed:moving?Math.cos(this.playerTime*2.1)*speed:0;
    const vy=manual?this.move.y*speed:moving?Math.sin(this.playerTime*2.1)*speed*.66:0;
    const oldX=this.player.x,oldY=this.player.y;
    this.player.x+=vx*playerDt;this.player.y+=vy*playerDt;
    this.player.x=clamp(this.player.x,-230,230);this.player.y=clamp(this.player.y,-140,140);
    this.player.vx=(this.player.x-oldX)/playerDt;this.player.vy=(this.player.y-oldY)/playerDt;
    if(active&&!aiming&&(this.demo||this.firing)){
      this.nextShot-=dt;
      while(this.nextShot<=0){this.fire();this.nextShot+=.085;}
    }
    const cx=DILATION.center[0]+this.player.x,cy=DILATION.center[1]+this.player.y;
    for(const shot of this.shots){
      const inside=!shot.exited&&Math.hypot(shot.x-cx,shot.y-cy)<DILATION.bubbleRadius;
      if(!inside)shot.exited=true;
      const travel=inside?playerDt:worldDt;
      shot.px=shot.x;shot.py=shot.y;
      shot.x+=shot.dx*620*travel+(inside?this.player.vx*playerDt:0);
      shot.y+=shot.dy*620*travel+(inside?this.player.vy*playerDt:0);shot.age+=travel;
      if(inside&&Math.hypot(shot.x-cx,shot.y-cy)>=DILATION.bubbleRadius)shot.exited=true;
    }
    this.shots=this.shots.filter(s=>s.age<6&&Math.abs(s.x-cx)<1200&&Math.abs(s.y-cy)<900);
    if(active){this.elapsed=Math.min(this.capacity,this.elapsed+dt*drain);if(this.remaining<=1e-8)this.finishPhase();}
    else if(this.phase==='recharge'){this.recharge+=dt;if(this.recharge>=this.capacity*3-1e-8)this.finishPhase();}
    else{
      this.readyAge+=dt;
      if(this.autoStart&&this.time>=0)this.activate();
      else if(this.loop&&!this.comparing&&!this.autoStart&&!this.aim&&this.readyAge>DILATION.after)this.activate();
    }
    const target=this.aim?1:this.phase==='active'?(1-worldSpeed(this.elapsed,this.capacity))**.6:0;
    this.strength+=(target-this.strength)*(1-Math.exp(-dt*(target>this.strength?17:10)));
  }
  fire(){
    const p=actorPose(this.actorTime),x=DILATION.center[0]+this.player.x+77,y=DILATION.center[1]+this.player.y-7;
    const angle=Math.atan2(p.enemyY-y,p.enemyX-x)+Math.sin(this.shotId*2.3)*.035;
    this.shots.push({id:this.shotId++,x,y,px:x,py:y,dx:Math.cos(angle),dy:Math.sin(angle),age:0,exited:false});
  }
  get scene(){return{worldTime:this.actorTime,playerTime:this.playerTime,player:this.player,shots:this.shots,moving:!!(this.move.x||this.move.y)||(this.demo&&this.phase==='active'&&!this.aim),clock:this.realTime};}
}
