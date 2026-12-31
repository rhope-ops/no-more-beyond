// writes the outline of each hull, seen from above, as a closed line: x forward, y to the side, 1 = the length of the ship
// node tools/hull_outlines.mjs THREE_DIR OUT.json [one]   THREE_DIR: the folder of the package three. one: stop after the first hull, a quick try
import { registerHooks } from 'node:module'; import { pathToFileURL } from 'node:url'; import {writeFileSync} from 'node:fs';
import { fileURLToPath } from 'node:url'; import { resolve } from 'node:path';
if (!process.argv[3]) { console.error('usage: node tools/hull_outlines.mjs THREE_DIR OUT.json [one]'); process.exit(2); }
const DIR=resolve(process.argv[2]),OUT=resolve(process.argv[3]),R=fileURLToPath(new URL('../previews/westerlund/',import.meta.url));
registerHooks({ resolve: (s, c, n) => n(s === 'three' ? pathToFileURL(`${DIR}/build/three.module.js`).href : s.startsWith('three/addons/') ? pathToFileURL(`${DIR}/examples/jsm/${s.slice(13)}`).href : s, c) });
import {readFileSync} from 'node:fs';
const THREE=await import('three'),{Yard,assemble}=await import(R+'yard.js'),{NEW_ONLY,NEWS,WORKS}=await import(R+'data.js');
const line=readFileSync(R+'app.js','utf8').match(/const fleetMod = (.*);/)[1].replace(/import\(/g,'imp('),load=new Function('NEW_ONLY','NEWS','WORKS','imp',`return ${line}`)(NEW_ONLY,NEWS,WORKS,(p)=>import(new URL(p,'file://'+R)));
const fl={};const mould=async([f,set,key])=>{const m=await(fl[f]??=load(f)),e=m.models[set][key],{pal,look}=set==='P'?m.next:set==='S'?m.rig:m,k=new Yard(pal,'ABRKYD'.indexOf(set)*31+key.length*7+(+key.slice(-1)||0)+3);e[2](k);const G=assemble(k,look,3,f,false);G.updateMatrixWorld(true);const A=[],v=new THREE.Vector3();G.traverse(q=>{if(!q.isMesh||!q.geometry.attributes.mat||!q.visible)return;const p=q.geometry.attributes.position,ix=q.geometry.index;for(let i=0;i<(ix?ix.count:p.count);i++){v.fromBufferAttribute(p,ix?ix.getX(i):i).applyMatrix4(q.matrixWorld);A.push(v.x,v.y,v.z)}});const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(A),3));g.setIndex([...Array(A.length/3).keys()]);return{whole:[g],len:G.userData.len}};
const {HULLS}=await import(R+'intel-data.js');
const out={};const ids=Object.keys(HULLS).filter(h=>!h.startsWith('any'));
for(const h of ids){const H=HULLS[h];let id=h.split('-');if(H.fleet==='xft')id=['xft',...id.slice(1)];let C;try{C=await mould(id)}catch(e){try{C=await mould(['jsn',...id.slice(1)])}catch{console.log('no',h,e.message);continue}}
const g=C.whole[0],P=g.attributes.position,I=g.index.array;g.computeBoundingBox();const b=g.boundingBox,sx=b.max.x-b.min.x,sz=b.max.z-b.min.z;
if(!out.__)console.log(h,'box',[sx,b.max.y-b.min.y,sz].map(v=>v|0),'len',C.len);
const N=220,L=Math.max(sx,sz),s=(N-8)/L,W=N,cx=(b.max.x+b.min.x)/2,cz=(b.max.z+b.min.z)/2,m=new Uint8Array(W*W);
const X=i=>(P.getX(i)-cx)*s+W/2,Z=i=>(P.getZ(i)-cz)*s+W/2;
for(let t=0;t<I.length;t+=3){const a=[X(I[t]),Z(I[t])],q=[X(I[t+1]),Z(I[t+1])],c=[X(I[t+2]),Z(I[t+2])];const y0=Math.max(0,Math.floor(Math.min(a[1],q[1],c[1]))),y1=Math.min(W-1,Math.ceil(Math.max(a[1],q[1],c[1])));
for(let y=y0;y<=y1;y++){let lo=1e9,hi=-1e9;const E=[[a,q],[q,c],[c,a]];for(const yy of [y,y+.5,y+1])for(const [p,r] of E){if((p[1]<=yy)!==(r[1]<=yy)||p[1]===yy){const d=r[1]-p[1],u=d?(yy-p[1])/d:0,x=p[0]+(r[0]-p[0])*u;lo=Math.min(lo,x);hi=Math.max(hi,x)}}for(const p of [a,q,c])if(p[1]>=y&&p[1]<=y+1){lo=Math.min(lo,p[0]);hi=Math.max(hi,p[0])}if(hi>=lo)for(let x=Math.floor(lo);x<=hi;x++)if(x>=0&&x<W)m[y*W+x]=1}}
// close thin gaps
const dil=(m,v)=>{const o=new Uint8Array(m);for(let y=1;y<W-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;if(m[i]!==v&&(m[i-1]===v||m[i+1]===v||m[i-W]===v||m[i+W]===v))o[i]=v}return o};let M=m;M=dil(M,1);M=dil(M,1);M=dil(M,0);M=dil(M,0);
// largest pieces, traced along the edges of the points
const seen=new Uint8Array(W*W),parts=[];for(let i=0;i<W*W;i++){if(!M[i]||seen[i])continue;const q=[i];seen[i]=1;let n=0;for(;n<q.length;n++){const j=q[n];for(const k of [j-1,j+1,j-W,j+W])if(M[k]&&!seen[k]){seen[k]=1;q.push(k)}}parts.push([q.length,i,new Set(q)])}
parts.sort((a,b)=>b[0]-a[0]);const rings=[];for(const [n,i0,S] of parts.slice(0,4)){if(n<parts[0][0]*.04)break;let x=i0%W,y=Math.floor(i0/W),d=0;const X0=x,Y0=y,pts=[];const at=(x,y)=>S.has(y*W+x);do{pts.push([x,y]);// walk the corners, solid on the right
const D=[[1,0],[0,1],[-1,0],[0,-1]];const cell=(x,y,d)=>d===0?[[x,y-1],[x,y]]:d===1?[[x,y],[x-1,y]]:d===2?[[x-1,y],[x-1,y-1]]:[[x-1,y-1],[x,y-1]];let nd=null;for(const t of [3,0,1,2]){const e=(d+t)%4,[l,r]=cell(x,y,e);if(!at(...l)&&at(...r)){nd=e;break}}d=nd;x+=D[d][0];y+=D[d][1]}while((x!==X0||y!==Y0)&&pts.length<5000);
const rdp=(p,e)=>{if(p.length<3)return p;const a=p[0],b=p.at(-1),L=Math.hypot(b[0]-a[0],b[1]-a[1])||1e-9;let w=0,k=0;for(let i=1;i<p.length-1;i++){const D=L<1e-6?Math.hypot(p[i][0]-a[0],p[i][1]-a[1]):Math.abs((b[0]-a[0])*(a[1]-p[i][1])-(a[0]-p[i][0])*(b[1]-a[1]))/L;if(D>w){w=D;k=i}}return w<=e?[a,b]:[...rdp(p.slice(0,k+1),e).slice(0,-1),...rdp(p.slice(k),e)]};
const h2=pts.length>>1,r=[...rdp(pts.slice(0,h2+1),1.05).slice(0,-1),...rdp([...pts.slice(h2),pts[0]],1.05).slice(0,-1)];rings.push(r.flatMap(([x,y])=>[Math.round((x-W/2)/(s*sx)*1000),Math.round((y-W/2)/(s*sx)*1000)]))}
out[h]={len:Math.round(sx),r:rings};if(process.argv[4])break}
writeFileSync(OUT,JSON.stringify(out));console.log(Object.keys(out).length,'hulls',JSON.stringify(out).length,'bytes',Object.entries(out).slice(0,6).map(([k,v])=>k+' '+v.len+' '+v.r.map(q=>q.length/2)).join(' | '));
