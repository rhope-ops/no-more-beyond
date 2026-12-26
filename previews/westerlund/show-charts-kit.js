// Shared tools for the charts and the screens: HTML on a 1920 x 1080 sheet, labels that follow points in space, planets, the hex plane, ships as one mesh.
import { THREE, SUN, addLights } from './stage.js';

export { THREE };
export const W = 1920, H = 1080, TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, span = (t, a, b) => clamp((t - a) / (b - a)), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const FAC = { gfd: ['Golden Federation', '#dcb45c'], exu: ['Extrasolar Union', '#8cc09a'], jsn: ['Jovian Systems Navy', '#6b9ce0'], nmb: ['No More Beyond Corp.', '#e8e6df'], spc: ['Spacers Guild', '#cf8f5a'], mma: ['Perdition’s Reach', '#b58ba6'], xft: ['Xenoforms', '#b184ff'], uic: ['Ultramarine Interstellar Combine', '#7f8cff'], asi: ['Aggregated Synthetic Intelligence', '#cfd6da'] };
export const num = (n) => Math.round(n).toLocaleString('en-US');

const css = () => { if (document.getElementById('wch-css')) return; const l = document.createElement('link'); l.id = 'wch-css'; l.rel = 'stylesheet'; l.href = new URL('./show-charts.css', import.meta.url).href; document.head.append(l); };
// the sheet: a 1920 x 1080 element
export function sheet(cls, html = '') { css(); const e = document.createElement('div'); e.className = `wch ${cls}`; e.innerHTML = html; return e; }
export const $ = (e, s) => e.querySelector(s);
// buttons: data-a="name:value" calls acts.name(value)
export function act(e, acts) { e.addEventListener('click', (q) => { const b = q.target.closest('[data-a]'); if (!b) return; const [k, ...v] = b.dataset.a.split(':'); acts[k]?.(v.join(':')); }); }
// a click that is not a drag, in sheet coordinates
export function tap(e, fn) { e.addEventListener('pointerdown', (d) => { if (d.target.closest('button')) return; addEventListener('pointerup', (u) => { if (Math.hypot(u.clientX - d.clientX, u.clientY - d.clientY) > 5) return; const r = e.getBoundingClientRect(); fn((d.clientX - r.left) / r.width * W, (d.clientY - r.top) / r.height * H); }, { once: true }); }); }
// a canvas over the sheet, sharp on large screens
export function pen(e, small, w = W, h = H) { const c = document.createElement('canvas'), k = small ? 1 : clamp(Math.ceil(innerWidth * (devicePixelRatio || 1) / W * 2) / 2, 1, 2); c.width = w * k; c.height = h * k; c.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${h}px;pointer-events:none`; e.prepend(c); const g = c.getContext('2d'); g.scale(k, k); g.canvasEl = c; return g; }
export const wipe = (g, w = W, h = H) => g.clearRect(0, 0, w, h);
// set text only when it changed
export const say = (e, t) => { if (e && e._t !== t) { e._t = t; e.textContent = t; } };
export const put = (e, t) => { if (e && e._h !== t) { e._h = t; e.innerHTML = t; } };

// labels in the sheet, taken from a pool
export class Labels {
  constructor(e) { this.e = document.createElement('div'); this.e.className = 'labels'; e.append(this.e); this.l = []; this.n = 0; }
  begin() { this.n = 0; this.box = []; }
  // the same, but the label steps aside when another one is in its place
  free(x, y, text, cls = '', col = '') { const h = cls.includes('big') ? 44 : 32, w = text.length * h * .42 + 8; if (x + w > W - 20) x = Math.max(20, x - w - 34); for (const d of [0, -h, h, -h * 2, h * 2, -h * 3, h * 3]) if (!this.box.some((b) => x < b[0] + b[2] && x + w > b[0] && y + d < b[1] + b[3] && y + d + h > b[1])) { y += d; break; } this.box.push([x, y, w, h]); return this.put(x, y, text, cls, col); }
  put(x, y, text, cls = '', col = '') { let d = this.l[this.n]; if (!d) { d = document.createElement('p'); this.e.append(d); this.l.push(d); } this.n++; if (d._c !== cls) d.className = d._c = cls; if (d._k !== col) d.style.color = d._k = col; if (d._t !== text) { d._t = text; d.textContent = text; } const t = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (d._p !== t) d.style.transform = d._p = t; if (d._o) { d._o = false; d.style.display = ''; } return d; }
  end() { for (let i = this.n; i < this.l.length; i++) if (!this.l[i]._o) { this.l[i]._o = true; this.l[i].style.display = 'none'; } }
}

// ---------- space
const T = V();
export const spot = (cam, p) => { T.copy(p).project(cam); return [(T.x + 1) * W / 2, (1 - T.y) * H / 2, T.z < 1]; };
export function space(ctx, look, o = {}) {
  const B = o.base, scene = B?.scene || new THREE.Scene(), cam = new THREE.PerspectiveCamera(o.fov || 32, 16 / 9, o.near || 4, 3e5); if (look && !B) ctx.sky(scene, look); const L = addLights(scene, 1024); /* base: a film of the World tab. Its ships go, its sky, its worlds and its light stay */ if (B) { for (const x of scene.children) if (x.isGroup) x.visible = false; scene.remove(L.sun, L.fill, L.back); } L.sun.castShadow = false; L.sun.position.copy(o.sun || SUN).multiplyScalar(1000); if (o.key != null) L.sun.intensity = o.key; if (o.fill != null) L.fill.intensity = L.back.intensity = o.fill;
  if (!B || o.env != null) scene.environmentIntensity = o.env ?? 1; scene.backgroundIntensity = o.dim ?? 1; const bin = [], ships = []; return { scene, cam, L, sun: (o.sun || SUN).clone().normalize(), keep: (...x) => { bin.push(...x); return x[0]; }, ships,
    async ship(f, l, k, solid) { const s = await ctx.ship(f, l, k), r = { ...s, node: new THREE.Group() }; if (solid) { const m = bake(s); if (m) { r.node.add(m.mesh); bin.push(m.geo); for (const c of flames(s.g)) r.node.add(c); } else r.node.add(s.g); } else r.node.add(s.g); scene.add(r.node); ships.push(r); return r; },
    turn(dt) { for (const s of ships) if (!s.u.fight) s.u.step(dt, true); }, free() { for (const s of ships) { s.free(); s.node.removeFromParent(); } for (const b of bin) b.dispose?.(); L.sun.dispose(); B?.dispose(); } };
}
const flames = (g) => { const l = []; g.updateMatrixWorld(true); g.traverse((x) => { if (x.isGroup && x.userData.u?.uG) l.push(x); }); return l; };
// all hull meshes of a ship as one mesh: one draw call. The habitats of a baked ship do not turn
function bake(s) {
  s.g.updateMatrixWorld(true); const list = []; let mat = null; s.g.traverse((m) => { if (m.isMesh && m.geometry.attributes.mat && m.material.userData.first) { mat ??= m.material; list.push(m); } }); if (!list.length) return null;
  const n = list.reduce((a, m) => a + m.geometry.attributes.position.count, 0), geo = new THREE.BufferGeometry(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), M = new Float32Array(n * 4), inv = s.g.matrixWorld.clone().invert(), mt = new THREE.Matrix4(), v = V(); let o = 0;
  for (const m of list) { const a = m.geometry.attributes, c = a.position.count; mt.multiplyMatrices(inv, m.matrixWorld); for (let i = 0; i < c; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(mt).toArray(P, (o + i) * 3); v.fromBufferAttribute(a.normal, i).transformDirection(mt).toArray(N, (o + i) * 3); } for (let i = 0; i < c * 3; i++) C[o * 3 + i] = a.color.array[i]; for (let i = 0; i < c * 4; i++) M[o * 4 + i] = a.mat.array[i]; o += c; }
  for (const [k, a, z] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['mat', M, 4]]) geo.setAttribute(k, new THREE.BufferAttribute(a, z)); geo.computeBoundingSphere(); return { geo, mesh: new THREE.Mesh(geo, mat) };
}
// a second body of a baked ship: it shares the hull
export const twin = (r) => { const g = new THREE.Group(); for (const c of r.node.children) if (c.isMesh) g.add(new THREE.Mesh(c.geometry, c.material)); return g; };

export const NOISE = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}`;
const KIND = { rock: 0, sea: 1, gas: 2, ice: 3 };
// a planet or a moon. o: { r, kind, a, b, c (colours), sun, air (colour), lights 0..1, seed }
export function planet(o) {
  const u = { uK: { value: KIND[o.kind] ?? 0 }, uA: { value: new THREE.Color(o.a) }, uB: { value: new THREE.Color(o.b) }, uC: { value: new THREE.Color(o.c || '#ffffff') }, uAir: { value: new THREE.Color(o.air || '#000000') }, uSun: { value: (o.sun || SUN).clone().normalize() }, uSeed: { value: o.seed || 1 }, uSpin: { value: 0 }, uLit: { value: o.lights || 0 }, uGone: { value: 0 }, uGain: { value: o.gain ?? .8 }, uE: { value: new THREE.Color(o.edge || '#6b33e6') } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 vN,vP,vL;void main(){vL=normalize(position);vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 vN,vP,vL;uniform float uK,uSeed,uSpin,uLit,uGone,uGain;uniform vec3 uA,uB,uC,uAir,uSun,uE;${NOISE}
void main(){float cs=cos(uSpin),sn=sin(uSpin);vec3 p=vec3(vL.x*cs+vL.z*sn,vL.y,-vL.x*sn+vL.z*cs),n=normalize(vN),e=normalize(cameraPosition-vP);vec3 c;float bump=0.,night=0.;
 if(uK>1.5&&uK<2.5){float w=fb(p*vec3(3.,5.,3.)+uSeed),lat=p.y+(.05*(w-.5))+.02*sin(p.y*20.+w*6.);float b=.5+.5*sin(lat*26.+4.*fb(vec3(lat*9.,uSeed,1.)));float st=fb(vec3(p.x*4.,lat*34.,p.z*4.)+uSeed+w*2.);c=mix(uA,uB,smoothstep(.15,.85,b*.65+st*.5));vec3 q=p-normalize(vec3(.55,-.36,.7));float ov=exp(-dot(q*vec3(1.,2.1,1.),q*vec3(1.,2.1,1.))*40.);c=mix(c,uC*(.7+.6*fb(p*14.+w*6.)),ov*.8);}
 else{float h=fb(p*2.1+uSeed+fb(p*4.+uSeed)*.7),d=fb(p*17.+uSeed);bump=(fb(p*9.+uSeed)-.5);
  if(uK<.5){float cr=0.;for(int i=0;i<3;i++){float s=5.+float(i)*7.;vec3 g=p*s+uSeed*3.,f=fract(g)-.5;float r=length(f+.3*(vec3(h3(floor(g)),h3(floor(g)+3.),h3(floor(g)+5.))-.5));cr+=smoothstep(.34,.3,r)*-.22+smoothstep(.05,.0,abs(r-.34))*.2;}c=mix(uA,uB,smoothstep(.3,.7,h))*(.65+.6*d+cr);bump+=cr*.5;}
  else if(uK<1.5){float land=smoothstep(.5,.53,h);vec3 l=mix(uB,uB*vec3(1.35,1.2,.9),d);l=mix(l,vec3(.85),smoothstep(.72,.86,abs(p.y)+.2*(d-.5)));c=mix(uA*(.7+.3*smoothstep(.3,.5,h)),l,land);bump*=land;float cl=smoothstep(.5,.72,fb(p*vec3(3.,5.,3.)+uSeed*2.+fb(p*6.+uSeed)));c=mix(c,uC,cl*.85);bump*=1.-cl;night=land*(1.-cl)*smoothstep(.62,.8,fb(p*26.))*smoothstep(.45,.6,fb(p*5.+2.));if(land<.5)c+=vec3(1.,.95,.85)*pow(max(dot(reflect(-uSun,n),e),0.),40.)*.5*(1.-cl);}
  else{float k=abs(fb(p*6.+uSeed)-.5);c=mix(uA,uB,smoothstep(.0,.09,k))*(.8+.35*d);}}
 float l=dot(n,uSun)+bump*.22*(1.-abs(dot(n,uSun)));float day=smoothstep(-.06,.95,l);c*=day*1.55+.006;
 float rim=1.-max(dot(n,e),0.);c+=uAir*(pow(rim,3.2)*1.5+.12*rim)*smoothstep(-.25,.5,dot(n,uSun));c+=vec3(1.,.72,.4)*night*uLit*2.2*(1.-smoothstep(-.12,.06,dot(n,uSun)));
 if(uGone>0.){float g=fb(p*3.+uSeed*5.)+.12*fb(p*20.);float x=smoothstep(uGone-.012,uGone,g*.95+.02);c=mix(vec3(.003),c,x);c+=uE*smoothstep(.03,.0,abs(g*.95+.02-uGone))*.5;}
 gl_FragColor=vec4(c*uGain,1.);}` });
  const m = new THREE.Mesh(new THREE.SphereGeometry(o.r, 96, 64), mat); m.userData.u = u; m.dispose = () => { m.geometry.dispose(); mat.dispose(); m.children.forEach((c) => { c.geometry.dispose(); c.material.dispose(); }); };
  if (o.ring) { const g = new THREE.RingGeometry(o.r * o.ring[0], o.r * o.ring[1], 160, 1), rm = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { uGain: u.uGain, uS: u.uSun, uR: { value: o.r }, uC: { value: new THREE.Color(o.ringCol || '#b8a88c') }, uM: { value: new THREE.Matrix4() } }, vertexShader: 'varying vec3 vO,vC;void main(){vO=position;vec4 w=modelMatrix*vec4(position,1.);vC=w.xyz-(modelMatrix*vec4(0.,0.,0.,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 vO,vC;uniform vec3 uS,uC;uniform float uR,uGain;${NOISE}void main(){float r=length(vO.xy)/uR;float d=n3(vec3(r*60.,1.,1.))*.6+n3(vec3(r*19.,4.,1.))*.7;d*=smoothstep(.25,.6,n3(vec3(r*9.,9.,2.))+.25);float k=dot(vC,uS);float sh=k<0.&&length(vC-uS*k)<uR?.04:1.;gl_FragColor=vec4(uC*(.5+d*.6)*sh*uGain,clamp(d,0.,1.)*.75);}` }); const q = new THREE.Mesh(g, rm); q.rotation.x = -Math.PI / 2; m.add(q); }
  return m;
}
// soft round light for a star or an engine
export function glare(col, size) { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color(col) }, uG: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv-.5;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);float s=length(modelMatrix[0].xyz);c.xy+=position.xy*s;gl_Position=projectionMatrix*c;}', fragmentShader: 'varying vec2 v;uniform vec3 uC;uniform float uG;void main(){float r=length(v)*2.;float a=.0016/(r*r+.0004)+.05*pow(max(1.-r,0.),3.);a*=smoothstep(1.,.6,r);gl_FragColor=vec4(uC*a*uG,1.);}' })); m.dispose = () => { m.geometry.dispose(); m.material.dispose(); }; m.frustumCulled = false; return m; }

// ---------- the hex plane. Cells are axial (q, r), pointy side to +z. N x N cells round the middle
const N = 96, HALF = N / 2, S3 = Math.sqrt(3);
export const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
export const dist = (a, b) => (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[0] + a[1] - b[0] - b[1])) / 2;
export const round = (q, r) => { const s = -q - r; let a = Math.round(q), b = Math.round(r), c = Math.round(s); const x = Math.abs(a - q), y = Math.abs(b - r), z = Math.abs(c - s); if (x > y && x > z) a = -b - c; else if (y > z) b = -a - c; return [a, b]; };
export const near = (c, R) => { const l = []; for (let q = -R; q <= R; q++) for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) l.push([c[0] + q, c[1] + r]); return l; };
export const ray = (a, b) => { const n = dist(a, b), l = []; for (let i = 0; i <= n; i++) l.push(round(mix(a[0], b[0], n ? i / n : 0) + 1e-6, mix(a[1], b[1], n ? i / n : 0) + 2e-6)); return l; };
export class Hex {
  // o: { s (radius of a cell), line, lineCol, lineGain, dots, fade: [x, z, from, to], wells: [[x, z, depth, radius, twist]] }
  constructor(o) {
    this.s = o.s; this.A = new Uint8Array(N * N * 4); this.B = new Uint8Array(N * N * 4); const tex = (a) => { const t = new THREE.DataTexture(a, N, N); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t; }; this.tA = tex(this.A); this.tB = tex(this.B); this.wells = (o.wells || []).map((w) => [...w]);
    const w4 = Array.from({ length: 3 }, (_, i) => new THREE.Vector4(...(this.wells[i] || [0, 0, 0, 1]).slice(0, 4))); this.u = { tA: { value: this.tA }, tB: { value: this.tB }, uS: { value: o.s }, uW: { value: o.line ?? 1 }, uC: { value: new THREE.Color(o.lineCol || '#9fb4c4') }, uG: { value: o.lineGain ?? .25 }, uDot: { value: o.dots ? 1 : 0 }, uF: { value: new THREE.Vector4(...(o.fade || [0, 0, 1e6, 2e6])) }, uWell: { value: w4 }, uTw: { value: new THREE.Vector3(...[0, 1, 2].map((i) => this.wells[i]?.[4] || 0)) }, uT: { value: 0 }, uWave: { value: 0 }, uB: { value: o.border ?? 2.4 } };
    const size = o.size || o.s * 60, seg = o.wells || o.wave ? 200 : 1, g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: 'varying vec2 vP;uniform vec4 uWell[3];uniform float uT,uWave;void main(){vec3 p=position;vP=p.xz;for(int i=0;i<3;i++){float d=length(p.xz-uWell[i].xy)/uWell[i].w;p.y-=uWell[i].z/(1.+d*d);}p.y+=uWave*(sin(p.x*.008+uT*1.3)*sin(p.z*.011-uT*.9));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      fragmentShader: `varying vec2 vP;uniform sampler2D tA,tB;uniform float uS,uW,uG,uDot,uB;uniform vec3 uC,uTw;uniform vec4 uF,uWell[3];
vec2 cell(vec2 p){float r=p.y/(1.5*uS),q=p.x/(1.7320508*uS)-r*.5,s=-q-r;vec3 a=vec3(q,s,r),b=floor(a+.5),d=abs(b-a);if(d.x>d.y&&d.x>d.z)b.x=-b.y-b.z;else if(d.z>d.y)b.z=-b.x-b.y;return b.xz;}
vec4 at(sampler2D t,vec2 c){return texture2D(t,(c+${HALF}.5)/${N}.);}
void main(){vec2 p=vP;for(int i=0;i<3;i++){vec2 d=p-uWell[i].xy;float k=length(d)/uWell[i].w,a=uTw[i]/(1.+k*k*k);p=uWell[i].xy+mat2(cos(a),sin(a),-sin(a),cos(a))*d;}
 vec2 c=cell(p),l=p-vec2(1.7320508*uS*(c.x+c.y*.5),1.5*uS*c.y);float a0=l.x,a1=dot(l,vec2(.5,.8660254)),a2=dot(l,vec2(-.5,.8660254));vec2 nb;float m;
 if(abs(a0)>abs(a1)&&abs(a0)>abs(a2)){m=abs(a0);nb=vec2(sign(a0),0.);}else if(abs(a1)>abs(a2)){m=abs(a1);nb=vec2(0.,sign(a1));}else{m=abs(a2);nb=vec2(-sign(a2),sign(a2));}
 vec2 fw=fwidth(vP);float px=max(fw.x,fw.y)*.62,e=uS*.8660254-m,far=clamp(1.-px*3.2/uS,0.,1.);far*=far;float fade=1.-smoothstep(uF.z,uF.w,length(vP-uF.xy));
 bool on=abs(c.x)<${HALF - 1}.&&abs(c.y)<${HALF - 1}.;vec4 f=on?at(tA,c):vec4(0.),b=on?at(tB,c):vec4(0.),b2=on?at(tB,c+nb):vec4(0.);
 float ln=smoothstep(px*(uW*.5+.8),0.,e)*far*(.55+.45*smoothstep(uS*.62,uS*.10,abs(abs(dot(l,vec2(nb.x+nb.y*.5,nb.y*.8660254)))-m)+length(l)-m));if(uDot>.5){float r=length(l),R=uS*(.05+b.g*.6);ln=smoothstep(R+px,R-px,r)*(.4+b.g*2.);}
 vec3 col=uC*ln*(uG*fade+b.g*1.2*(1.-uDot));float al=clamp(ln*(uG*fade+b.g)*1.5,0.,1.);
 col*=1.-.55*step(.001,f.a)*(1.-uDot);col+=f.rgb*f.a*(1.-b.b);al=max(al,f.a);
 if(abs(b.r-b2.r)>.002&&b.r>b2.r-.001){float k=smoothstep(px*(uB*.55+.8),px*max(uB*.55-.8,0.),e),g=exp(-e/(uS*.16))*.34;col+=f.rgb*g*b.a*min(f.a*6.,1.);al=max(al,g*b.a*.5);col=mix(col,f.rgb*1.3+.05,k*b.a);al=max(al,k*b.a);}
 gl_FragColor=vec4(col,al);if(b.b>.5){gl_FragColor=vec4(uC*ln*b.g*1.2+f.rgb*.0,f.a);}if(gl_FragColor.a<.002&&dot(col,col)<1e-6)discard;}` }); this.mat.blending = THREE.CustomBlending; this.mat.blendSrc = THREE.OneFactor; this.mat.blendDst = THREE.OneMinusSrcAlphaFactor;
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.k = new THREE.Color();
  }
  clear() { this.A.fill(0); this.B.fill(0); }
  // fill: colour (three.Color-like [r, g, b] 0..1), alpha; id: number of the area (a border is drawn where it changes); line: brighter lines (or a larger dot); solid: hides what is behind
  set(c, col, a = .2, id = 0, line = 0, solid = 0) { const x = c[0] + HALF, y = c[1] + HALF; if (x < 0 || y < 0 || x >= N || y >= N) return; const i = (y * N + x) * 4; if (col) { this.A[i] = col[0] * 255; this.A[i + 1] = col[1] * 255; this.A[i + 2] = col[2] * 255; } this.A[i + 3] = clamp(a) * 255; this.B[i] = id; this.B[i + 1] = clamp(line) * 255; this.B[i + 2] = solid * 255; this.B[i + 3] = 255; }
  send() { this.tA.needsUpdate = this.tB.needsUpdate = true; }
  sag(x, z) { let y = 0; for (const w of this.wells) { const d = Math.hypot(x - w[0], z - w[1]) / w[3]; y -= w[2] / (1 + d * d); } return y; }
  pos(c, up = 0) { const x = S3 * this.s * (c[0] + c[1] / 2), z = 1.5 * this.s * c[1]; return V(x, this.sag(x, z) + up, z); }
  // the cell under a point of the sheet
  hit(cam, x, y) { const o = cam.position, d = V(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(cam).sub(o); if (d.y > -1e-6) return null; const k = -o.y / d.y, px = o.x + d.x * k, pz = o.z + d.z * k, r = pz / (1.5 * this.s); return round(px / (S3 * this.s) - r / 2, r); }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); this.tA.dispose(); this.tB.dispose(); }
}
export const rgb = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
// a film clock that the viewer can set back: the show gives t, a click starts a phase again
export class Clock { constructor(loop) { this.loop = loop; this.off = 0; this.last = 0; } at(t) { if (t < this.last - .001) this.off = 0; this.last = t; const x = (t - this.off) % this.loop; return this.now = x < 0 ? x + this.loop : x; } from(x) { this.off = this.last - x; } }
