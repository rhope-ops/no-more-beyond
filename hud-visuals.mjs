// A short, eased attack and one continuous release keep the flash in its color family.
export function arcFlash(age,kind='ready'){
  const duration=kind==='cast'?.46:.95,attack=kind==='cast'?.025:.045;
  if(age<0||age>=duration)return 0;
  const smooth=t=>t*t*(3-2*t);
  return age<attack?smooth(age/attack):1-smooth((age-attack)/(duration-attack));
}
export function mixColor(base,highlight,amount){
  const t=Math.max(0,Math.min(1,amount));
  const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  const gamma=v=>v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055;
  return '#'+[1,3,5].map(i=>{
    const a=linear(parseInt(base.slice(i,i+2),16)/255),b=linear(parseInt(highlight.slice(i,i+2),16)/255);
    return Math.round(255*gamma(a+(b-a)*t)).toString(16).padStart(2,'0');
  }).join('');
}

export function chargeSegments(start,end,capacity,radius=264){
  if(capacity===1)return[{start,end}];
  const middle=(start+end)/2,halfGap=2.5/radius;
  return[{start,end:middle-halfGap},{start:middle+halfGap,end}];
}

// One half of a wedge is rounded directly into the outside NVN border.
export function nvnCostOutline(c,costs){
  const r=c.r+8,min=Math.PI-c.extent,max=Math.PI+c.extent;
  const point=(a,radius=r)=>({x:c.x+radius*Math.cos(a),y:c.y+radius*Math.sin(a)});
  const fmt=q=>`${q.x.toFixed(3)} ${q.y.toFixed(3)}`;
  const marks={},notches=[];
  for(const [key,cost]of Object.entries(costs).sort((a,b)=>a[1]-b[1])){
    const a=Math.max(min+3.5/r,Math.min(max-.8/r,min+2*c.extent*cost/100));
    const prior=notches.at(-1);
    if(prior&&a-prior.a<4.4/r){marks[key]={...prior,shared:true};continue;}
    const origin=point(a),normal={x:Math.cos(a),y:Math.sin(a)},tangent={x:-Math.sin(a),y:Math.cos(a)};
    const local=(s,d)=>({x:origin.x+tangent.x*s+normal.x*d,y:origin.y+tangent.y*s+normal.y*d});
    const startAngle=a-3.5/r,endAngle=a+.8/r,start=point(startAngle),end=point(endAngle);
    const curve=`C ${fmt(local(-2.7,0))} ${fmt(local(-1.5,3.9))} ${fmt(local(-.4,5.6))} Q ${fmt(local(0,6))} ${fmt(local(0,5.1))} L ${fmt(local(0,.6))} Q ${fmt(local(0,0))} ${fmt(end)}`;
    // The fill overlaps the bar by one unit so antialiasing cannot cut a seam.
    const innerStart=point(startAngle,r-1),innerEnd=point(endAngle,r-1);
    const notch={a,startAngle,endAngle,start,end,curve,d:`M ${fmt(innerStart)} L ${fmt(start)} ${curve} L ${fmt(innerEnd)} A ${r-1} ${r-1} 0 0 0 ${fmt(innerStart)} Z`,shared:false};
    notches.push(notch);marks[key]=notch;
  }
  let outline=`M ${fmt(point(min))}`;
  for(const notch of notches)outline+=` A ${r} ${r} 0 0 1 ${fmt(notch.start)} ${notch.curve}`;
  outline+=` A ${r} ${r} 0 0 1 ${fmt(point(max))}`;
  return{outline,marks};
}

export function readinessFeedback(previous,event,now){
  if(event.type==='ready')return{at:now,kind:'ready'};
  if(event.type==='unready')return null;
  return previous;
}
export function auxiliaryLabelSlots(start,end){
  const [near,far]=chargeSegments(start,end,2);
  return{slcName:[far.end,far.start],slcStatus:[near.end,near.start],levelName:[-far.end,-far.start],levelValue:[-near.end,-near.start]};
}

// Fixed label slots correspond to the first and second stored charges.
// A queued charge includes the recharge time of every charge ahead of it.
export function slcReadouts(capacity,charges,cooldown,seconds=2){
  const remaining=Math.max(0,cooldown);
  if(capacity===1)return{name:'SLC',status:charges?'RDY':remaining.toFixed(2)};
  return{name:charges>=1?'SLC':remaining.toFixed(2),status:charges>=2?'RDY':(remaining+(1-charges)*seconds).toFixed(2)};
}
export function slcRestoredPulses(capacity,charges){
  return{name:charges>0,status:capacity===1||charges>=2};
}
