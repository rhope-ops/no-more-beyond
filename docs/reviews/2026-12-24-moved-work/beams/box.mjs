import { registerHooks } from 'node:module'; import { pathToFileURL } from 'node:url';
const DIR=process.env.THREE_DIR, R=pathToFileURL(process.argv[2]+'/').href;
registerHooks({ resolve: (s, c, n) => n(s === 'three' ? pathToFileURL(`${DIR}/build/three.module.js`).href : s.startsWith('three/addons/') ? pathToFileURL(`${DIR}/examples/jsm/${s.slice(13)}`).href : s, c) });
const { Yard } = await import(R+'yard.js'), F = await import(R+'fleet-asi.js'), k = new Yard(F.pal, 5); F.models.A.ship1[2](k); console.log(Object.keys(k).join(' '), JSON.stringify(k.mouths?.map(m=>[m.kind,m.p.toArray(),m.r])));
const all=[...(k.secs||k.sections||[])]; console.log(all.length, k.pos?.length);
let P=[]; const eat=(o,d=0)=>{ if(!o||d>3)return; if(o.pos?.length) P.push(o.pos); for(const v of Object.values(o)) if(v&&typeof v==='object'&&d<3&&(Array.isArray(v)?v.length<60:true)) for(const x of (Array.isArray(v)?v:[v])) if(x?.pos) P.push(x.pos); }; eat(k); let r=0,x0=1e9,x1=-1e9; for(const p of new Set(P)) for(let i=0;i<p.length;i+=3){r=Math.max(r,Math.hypot(p[i+1],p[i+2]));x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);} console.log(P.length,r,x0,x1);
