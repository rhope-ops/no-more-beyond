// What comes out of an open ship of Perdition's Reach: its hull is alive. Blood, gut, organs, strips of muscle and bone. It is the body of the ship and of nobody else: no human part is ever in it.
// Three draw calls. All motion is in the shaders from one time value, so a picture costs a few lines of script. Only the torn ends that still hang on the hull are placed for each picture.
//   const G = new Gore(scene, sun);  G.open(a, sim, w) after each step of the damage model (sim.changed);  each picture: G.step(w);  G.clear();  G.free()
//   a: { G: group of the ship }. sun: the directional light of the scene
import { THREE, V, NOISE, SAFE, volume } from './fx-core.js';
export const SHIPS = 10, MOST = { lump: 420, gut: 170, drop: 2600 }, HANG = 26, HOLES = 10; // the most pieces of each kind, torn ends on the hull, new wounds in one step
export const alive = (sim) => sim?.spec?.fleet === 'mma';
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }, A = V(), B = V(), C = V(), D = V(), E = V(), O3 = [0, 0, 0];
// a3.w from 2 on: the piece flies with ship (a3.w − 2), and its place is told from there (uShip): in a fight in which everything moves, lock-flesh.js
// a0: place, second of birth. a1: speed, size in metres. a2: axis of the turn, rad/s. a3: seed, kind of tissue, length or stretch, 1: it hangs on the hull with its first end
const HEAD = `attribute vec4 a0,a1,a2,a3;uniform float uW;uniform vec3 uShip[${SHIPS}];varying vec3 vO,vN,vP;varying vec4 vK;
#define HUNG (a3.w>.5&&a3.w<1.5)
vec3 tw(vec3 p,vec3 k,float a){return p*cos(a)+cross(k,p)*sin(a)+k*dot(k,p)*(1.-cos(a));}
vec3 way(float a){vec3 p=a0.xyz+a1.xyz*a;int i=int(a3.w+.5)-2;return i<0?p:p+uShip[i];}
void done(vec3 p,vec3 n){vP=p;vN=n;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
// an organ: a ball that is pushed out of shape. Kind 0 to .25 muscle, to .5 dark organ, to .75 pale lung or fat, to 1 a splinter of bone: one end broken off, the other a long point
const LUMP = `${HEAD}
vec3 form(vec3 p){float s=a3.x*17.;vec3 q=p*vec3(1.+a3.z,.62+.3*sin(s),.8);float l=sin(p.x*2.6+s)*sin(p.y*3.1+s*1.7)*sin(p.z*2.3+s*.6),f=sin(p.x*7.+s)*sin(p.y*6.+s*2.)*sin(p.z*8.+s*.3);
 if(a3.y>.75){float z=smoothstep(.1,1.,p.x);q=p*vec3(3.1,.17+.10*abs(p.x),.33);q.yz*=1.-.86*z;q.y+=.4*p.x*p.x;q+=normalize(p)*(1.-z)*(.09*sign(f)*sqrt(abs(f))+.16*step(p.x,-.66)*sin(atan(p.z,p.y)*5.+s));return q;}
 if(a3.y<.25){q=p*vec3(2.1,.5,.24);q.z+=.35*sin(p.x*2.2+s);q.x+=.35*sin(p.y*9.+s)*smoothstep(.4,1.,abs(p.x))*sign(p.x);return q+normalize(p)*.05*f;}
 return q+normalize(p)*(.34*l+.07*f+.05*sin(uW*3.+s));}
void main(){float a=uW-a0.w;if(a<0.||a1.w<=0.){gl_Position=vec4(0.,0.,9.,1.);return;}vec3 p=normalize(position),t=normalize(cross(p,vec3(.31,.9,.27))),b=cross(p,t);vec3 o=form(p),u=form(normalize(p+t*.05))-o,v=form(normalize(p+b*.05))-o,n=normalize(cross(u,v));if(dot(n,p)<0.)n=-n;
 float g=a1.w*smoothstep(0.,.25,a);vec3 k=normalize(a2.xyz+vec3(.001));float r=a2.w*a+a3.x*40.;vO=o*(3.+a1.w*.35);vK=vec4(a3.x,a3.y,0.,a);done(way(a)+tw(o,k,r)*g,tw(n,k,r));}`;
// gut and vessels: a tube along a line that winds. It comes out coiled and gets longer
const GUT = `${HEAD}
vec3 line(float s,float a){float q=a3.x*31.,L=a3.z*(1.-.75*exp(-a*1.1)),e=mix(1.,smoothstep(0.,.35,s),HUNG?1.:0.),x=s*L*.62,m=L*(a3.y<0.?.045:.20)*e;float w=uW*.55;return vec3(x+m*.5*sin(s*23.+q+w),m*(sin(s*13.+q+w)+.55*sin(s*29.+q*2.-w*.7)),m*(cos(s*11.+q*1.7-w*.8)+.5*sin(s*31.+q)));}
void main(){float a=uW-a0.w;if(a<0.||a1.w<=0.){gl_Position=vec4(0.,0.,9.,1.);return;}float s=position.x;vec3 c=line(s,a),t=normalize(line(s+.006,a)-line(s-.006,a)),u=normalize(cross(t,vec3(.21,.13,.97))),v=cross(t,u);
 float sw=sin(s*19.+a3.x*9.)*sin(s*7.3+a3.x*23.),torn=.5+.5*sin(atan(position.z,position.y)*3.+a3.x*40.)*sin(atan(position.z,position.y)*2.+a3.x*17.);float r=a1.w*(.72+.52*sw+.34*smoothstep(.45,1.,sin(s*11.+a3.x*50.)))*mix(1.,.55+.9*torn,smoothstep(.86,.97,s))*smoothstep(1.02,.985,s)*(HUNG?1.+1.4*exp(-s*22.):smoothstep(-.02,.06,s));if(a3.y<0.){float z=.5+.5*sin(s*a3.z*.55+a3.x*70.)*sin(s*a3.z*.21+a3.x*31.);r=a1.w*(.25+1.1*z*z)*smoothstep(1.02,.8,s)*smoothstep(-.02,.1,s)*smoothstep(0.,.25,z+.42-a*.085);}vec3 n=u*position.y+v*position.z,k=normalize(a2.xyz+vec3(.001));
 if(HUNG){vec3 X=k,Y=normalize(cross(X,vec3(.13,.94,.31))),Z=cross(X,Y);mat3 m=mat3(X,Y,Z);c=m*c;n=m*n;}else{float z=a2.w*a+a3.x*40.;c=tw(c-vec3(a3.z*.3,0.,0.),k,z);n=tw(n,k,z);}
 vO=vec3(s*a3.z*2.6/a1.w /* it winds: the way along it is about so much longer */,position.yz)*(.8+.2*a1.w);vK=vec4(a3.x,a3.y,1.,a);done((HUNG?a0.xyz:way(a))+c+n*r*smoothstep(0.,.3,a),n);}`;
// blood: it leaves the wound as a thread, breaks into beads, and the beads are round and dark
const DROP = `${HEAD}uniform float uIce;
void main(){float a=uW-a0.w;if(a<0.||a1.w<=0.){gl_Position=vec4(0.,0.,9.,1.);return;}vec3 d=a1.xyz-a2.xyz;float l=length(d);d=l>.01?d/l:vec3(1.,0.,0.);vec3 u=normalize(cross(d,vec3(.13,.94,.31))),v=cross(d,u),p=normalize(position);
 float e=exp(-a*.55),w=sin(uW*(4.+5.*a3.x)+a3.x*50.)*(.12+.2*e)*(1.-uIce*smoothstep(1.5,4.,a)),k=1.+a3.z*e+w;vec3 q=vec3(p.x*k,p.y/sqrt(k)*(1.-.35*w),p.z/sqrt(k)),n=normalize(vec3(p.x/k,p.y*sqrt(k),p.z*sqrt(k)));float lump=.12*sin(p.x*4.+a3.x*60.)*sin(p.y*5.+a3.x*30.);
 vO=q*3.;vK=vec4(a3.x,0.,2.,a);done(way(a)+(d*q.x+u*q.y+v*q.z)*(1.+lump)*a1.w*smoothstep(0.,.08,a),d*n.x+u*n.y+v*n.z);}`;
const WET = `varying vec3 vO,vN,vP;varying vec4 vK;uniform vec3 uSunD,uSunC;uniform float uSky,uIce;${NOISE}
void main(){vec3 n=normalize(gl_FrontFacing?vN:-vN),e=normalize(cameraPosition-vP);float s=vK.x*13.,a=T(vO*.09+s).r,b=T(vO*.31+s).g,c=T(vO*1.1+s).b,ro=.30;vec3 k;
 if(vK.z>1.5||vK.y<0.)k=vec3(.085,.0025,.002)*(.6+.8*b);
 else if(vK.z>.5){float g=smoothstep(.55,.7,T(vO*vec3(.62,.44,.44)+s).a);k=mix(mix(vec3(.155,.030,.024),vec3(.20,.092,.062),smoothstep(.4,.7,vK.y)),vec3(.13,.008,.008),max(g,smoothstep(.45,.75,a)*.8));float fold=abs(sin(vO.x*.8+a*3.+s));k*=mix(1.,.34,smoothstep(.86,.99,fold));k=mix(k,vec3(.30,.17,.12),smoothstep(.64,.76,b)*.45);k=mix(k,vec3(.045,.002,.006),smoothstep(.030,.008,abs(c-.47))*.8); /* folds, fat, dark veins */}
 else if(vK.y<.25){float f=.5+.5*sin(vO.y*9.+b*6.);k=mix(vec3(.07,.004,.004),vec3(.24,.028,.02),f*(.4+.8*a));k=mix(k,vec3(.36,.25,.16),smoothstep(.62,.72,b)*.5);}
 else if(vK.y<.5){k=mix(vec3(.055,.008,.012),vec3(.16,.018,.016),a);k=mix(k,vec3(.02,.002,.004),smoothstep(.52,.62,b));}
 else if(vK.y<.75){k=mix(vec3(.30,.13,.10),vec3(.33,.22,.12),smoothstep(.4,.6,a));k=mix(k,vec3(.14,.006,.006),smoothstep(.5,.62,b));}
 else{k=mix(vec3(.38,.33,.24),vec3(.16,.012,.01),smoothstep(.36,.62,a+.25*(c-.5)));ro=.55;}
 float ice=vK.z>1.5||vK.y<0.?uIce*smoothstep(1.5,4.5,vK.w):0.;k=mix(k,vec3(.21,.055,.050)*(.6+.8*c),ice*.75); /* blood in space freezes: dull, with a skin of frost */
 float fw=max(length(fwidth(vO)),1e-4);n=normalize(n+(vec3(a,b,c)-.5)*(vK.z>1.5?.2:.8)/(1.+fw*fw*1.4)); /* far away the small bumps would glitter */float d=dot(n,uSunD),w=max(0.,(d+.22)/1.22),fr=pow(1.-max(0.,dot(n,e)),4.);vec3 h=normalize(uSunD+e);float nh=max(0.,dot(n,h)),q=(vK.z>1.5||vK.y<0.?mix(120.,14.,ice):ro>.5?18.:mix(16.,80.,b))/(1.+fw*2.);
 vec3 l=uSunC*(k*(.9*max(0.,d)+vec3(.5,.10,.07)*w*w*.6)+pow(nh,q)*(ro>.5?.10:.34)*(.35+.9*b)/(1.+fw*1.5)*step(0.,d));l+=uSky*(k*.55+fr*vec3(.05,.045,.05));l*=.45+.55*smoothstep(.25,.6,b);gl_FragColor=vec4(l,1.);${SAFE}}`;
const tube = (n, m) => { const P = [], I = []; for (let i = 0; i <= n; i++) for (let j = 0; j < m; j++) { const w = j / m * Math.PI * 2; P.push(i / n, Math.cos(w), Math.sin(w)); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; I.push(a, b, a + m, b, b + m, a + m); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; };
// a ball in which the triangles share their corners: a sixth of the work for the vertex shader
const round = (n) => { const g = new THREE.IcosahedronGeometry(1, n), p = g.attributes.position, at = new Map(), P = [], I = []; for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], k = v.map((x) => Math.round(x * 1e4)).join(); let j = at.get(k); if (j == null) { at.set(k, j = P.length / 3); P.push(...v); } I.push(j); } g.dispose(); const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setIndex(I); return o; };
const NAMES = ['a0', 'a1', 'a2', 'a3'];
export class Gore {
  constructor(scene, sun, { lite = false, air = null } = {}) {
    this.air = air;
    this.sun = sun; this.done = new WeakMap(); this.hang = []; this.ways = new Map(); this.n = 0; const u = this.u = { uW: { value: 0 }, uSunD: { value: V(0, 1, 0) }, uSunC: { value: V(1, 1, 1) }, uSky: { value: .5 }, uIce: { value: 0 }, uShip: { value: Array.from({ length: SHIPS }, () => V()) }, uN: { value: volume() } }; this.scene = scene; this.part = lite ? .4 : 1;
    const make = (base, vert, n) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); for (const k of NAMES) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: vert, fragmentShader: WET })); m.frustumCulled = false; m.visible = false; scene.add(m); return { m, g, n, i: HANG * (vert === GUT), had: 0, from: 1e9, to: -1 }; };
    this.lump = make(round(lite ? 2 : 4), LUMP, MOST.lump); this.gut = make(tube(lite ? 40 : 76, lite ? 5 : 7), GUT, MOST.gut); this.drop = make(round(1), DROP, MOST.drop); this.all = [this.lump, this.gut, this.drop];
  }
  // one piece. The oldest goes when the list is full; the first HANG places of the gut list belong to the torn ends
  put(L, p, t, v, size, axis, rate, seed, kind, long, held = -1, ship = 0 /* 1 …: the piece flies with ship − 1 */) {
    const at = L.g.attributes, low = L === this.gut ? HANG : 0, i = held >= 0 ? held : L.i; if (held < 0) L.i = L.i + 1 >= L.n ? low : L.i + 1; at.a0.setXYZW(i, p.x, p.y, p.z, t); at.a1.setXYZW(i, v.x, v.y, v.z, size); at.a2.setXYZW(i, axis.x, axis.y, axis.z, rate); at.a3.setXYZW(i, seed, kind, long, held >= 0 ? 1 : ship ? ship + 1 : 0); L.had = Math.max(L.had, i + 1); L.from = Math.min(L.from, i); L.to = Math.max(L.to, i); return i;
  }
  // the wounds that are new in this step: a cell of the hull that lost a neighbour opens once. A few of them bleed for all
  open(a, sim, w) {
    if (!alive(sim)) return 0; let set = this.done.get(sim); if (!set) this.done.set(sim, set = new Map(sim.units.map((u) => [u.id, new Uint8Array(u.n)]))); const l = [];
    for (const c of sim.changed) { const u = c.u, d = set.get(u.id); if (!d) continue; for (const i of c.cells) if (!d[i]) for (const n of u.near[i]) if (u.own[n] !== c.id) { d[i] = 1; l.push([c, i]); break; } }
    if (!l.length) return 0; const m = Math.min(HOLES, Math.max(1, Math.ceil(l.length * .3))); a.G.updateMatrixWorld(); for (let k = 0; k < m; k++) { const [c, i] = l[Math.floor((k + rnd(this.n + k)) / m * l.length)]; this.bleed(a, sim, c, i, w); } return m;
  }
  bleed(a, S, c, i, w) {
    const u = c.u, s = u.s, M = a.G.matrixWorld, b = c.body, z = ++this.n * 53, e = u.cells[i], out = C.set(0, 0, 0); for (const n of u.near[i]) if (u.own[n] !== c.id) out.add(A.set(u.cells[n][0] - e[0], u.cells[n][1] - e[1], u.cells[n][2] - e[2])); const o = S.place(c, O3), r = (v) => { const q = S.place(c, v.toArray()); return v.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]); };
    if (out.lengthSq() < 1e-6) out.set(rnd(z) - .5, rnd(z + 1) - .5, rnd(z + 2) - .5); r(out).transformDirection(M); const p = A.fromArray(S.place(c, e)).applyMatrix4(M).addScaledVector(out, s * .3), wreck = D.set(b.v[0], b.v[1], b.v[2]).applyQuaternion(a.G.quaternion).add(this.ways.get(a)?.v || NIL) /* a film also moves the whole ship */, big = c.bit ? .45 : 1, k = this.part * big, v = V(), q = V(), x = V();
    const dir = (h, wide) => x.set(rnd(h) - .5, rnd(h + 1) - .5, rnd(h + 2) - .5).multiplyScalar(wide * 2).add(out).normalize();
    // the heart still beats: the blood comes in threads, one for each beat, and each beat is weaker
    const jets = c.bit ? 1 : 3; for (let j = 0; j < jets; j++) { const d = dir(z + j * 7, .55).clone(), fast = 16 + 34 * rnd(z + j), n = Math.round((c.bit ? 14 : 44) * k); for (let h = 0; h < n; h++) { const y = z + j * 97 + h * 3, beat = Math.floor(rnd(y) ** 1.5 * (c.bit ? 2 : 7)), late = beat * .85 + rnd(y + 1) * .34, f = fast * Math.exp(-beat * .28) * (.86 + .2 * rnd(y + 2)); v.copy(wreck).addScaledVector(d, f); v.x += (rnd(y + 3) - .5) * f * .13; v.y += (rnd(y + 4) - .5) * f * .13; v.z += (rnd(y + 5) - .5) * f * .13; q.copy(p).addScaledVector(wreck, late); this.put(this.drop, q, w + late, v, s * (.02 + .13 * rnd(y + 6) ** 3), wreck, 0, rnd(y + 7), 0, 5 * rnd(y + 8)); } }
    // ropes of blood that hold together for some seconds, then they neck and break
    for (let h = 0, n = c.bit ? 1 : Math.round(3 * k); h < n; h++) { const y = z + 700 + h * 13, d = dir(y, .7); v.copy(wreck).addScaledVector(d, 9 + 16 * rnd(y + 3)); q.copy(p).addScaledVector(wreck, h * .5); this.put(this.gut, q, w + h * .5, v, s * (.05 + .10 * rnd(y + 4)), E.copy(d).cross(UP3), .05 + .15 * rnd(y + 5), rnd(y + 6), -1, s * (2.5 + 5 * rnd(y + 7))); }
    if (this.air && !c.bit) this.mist(p, wreck, out, s, z);
    // organs, muscle and bone, slow and heavy
    for (let h = 0, n = Math.ceil((c.bit ? 2 : 9) * k); h < n; h++) { const y = z + 400 + h * 11, kind = rnd(y + 9), late = rnd(y) * 1.3; v.copy(wreck).addScaledVector(dir(y, .8), 3 + 17 * rnd(y + 3) ** 2); q.copy(p).addScaledVector(wreck, late); q.x += (rnd(y + 4) - .5) * s; q.y += (rnd(y + 5) - .5) * s; q.z += (rnd(y + 6) - .5) * s; x.set(rnd(y + 1) - .5, rnd(y + 2) - .5, rnd(y + 3) - .5); this.put(this.lump, q, w + late, v, s * (.12 + .46 * rnd(y + 7) ** 2), x, .2 + 1.3 * rnd(y + 8), rnd(y + 10), kind, rnd(y + 11) * .7); }
    // loose gut
    if (!c.bit && rnd(z + 5) < .8 * this.part + .1) { v.copy(wreck).addScaledVector(dir(z + 20, .5), 4 + 9 * rnd(z + 21)); x.set(rnd(z + 22) - .5, rnd(z + 23) - .5, rnd(z + 24) - .5); this.put(this.gut, p, w + .3 * rnd(z + 25), v, s * (.09 + .11 * rnd(z + 26)), x, .1 + .3 * rnd(z + 27), rnd(z + 28), rnd(z + 29), s * (2.4 + 3 * rnd(z + 30))); }
    // a torn end that still hangs on the hull. It goes where its piece of the hull goes
    if (!c.bit && this.hang.length < HANG) { const j = this.hang.length, h = { a, S, u, i, j, d: out.clone().transformDirection(E4.copy(M).invert()), id: c.id }; h.rest = V(...e); this.back(S, c, h.d); this.hang.push(h); this.put(this.gut, p, w, wreck, s * (.09 + .10 * rnd(z + 31)), out, 0, rnd(z + 32), rnd(z + 33) * .6, s * (1.6 + 2.4 * rnd(z + 34)), j); }
  }
  // a living thing that is no ship bursts or is cut (a mine, a tendril): p: place, v: its own speed, out: main way, s: size of a piece in metres, amount: 1 = a whole body. wide: 1 = to all sides
  spill(p, v, out, s, w, amount = 1, wide = 1, fast = 1) {
    const z = ++this.n * 53 + 7, k = this.part * amount, d = V(), q = V(), x = V(), go = (h, f) => q.copy(v).addScaledVector(d.set(rnd(h) - .5, rnd(h + 1) - .5, rnd(h + 2) - .5).multiplyScalar(wide * 2).add(out).normalize(), f * fast);
    for (let h = 0, n = Math.round(420 * k); h < n; h++) { const y = z + h * 9; this.put(this.drop, p, w + .25 * rnd(y + 5), go(y - y % 5, 14 + 60 * rnd(y + 3)).addScaledVector(d, 9 * rnd(y + 4)), s * (.03 + .17 * rnd(y + 6) ** 3), v, 0, rnd(y + 7), 0, 5 * rnd(y + 8)); }
    for (let h = 0, n = Math.ceil(60 * k); h < n; h++) { const y = z + 5000 + h * 11; x.set(rnd(y + 4) - .5, rnd(y + 5) - .5, rnd(y + 6) - .5); this.put(this.lump, p, w, go(y, 5 + 34 * rnd(y + 3) ** 2), s * (.16 + .6 * rnd(y + 7) ** 2), x, .2 + 1.6 * rnd(y + 8), rnd(y + 9), rnd(y + 10), rnd(y + 6) * .7); }
    for (let h = 0, n = Math.ceil(22 * k); h < n; h++) { const y = z + 9000 + h * 13, rope = h % 2; x.set(rnd(y + 4) - .5, rnd(y + 5) - .5, rnd(y + 6) - .5); this.put(this.gut, p, w + .2 * rnd(y), go(y, 6 + 26 * rnd(y + 3)), s * (.07 + .11 * rnd(y + 7)), x, .1 + .3 * rnd(y + 8), rnd(y + 9), rope ? -1 : rnd(y + 10), s * (2.4 + 4 * rnd(y + 11))); }
    if (this.air) for (let h = 0; h < 3 + 5 * amount; h++) this.mist(p, v, go(z + h * 3, 1).clone().sub(v), s * 1.6, z + h * 31);
  }
  // the breath of the wound: a dark red mist that spreads and thins. air: the gas of the film (Air in show-damage-kit.js)
  mist(p, wreck, out, s, z) { for (let h = 0; h < 5; h++) { const y = z + 900 + h * 5, f = 5 + 12 * rnd(y); this.air.put(p.x, p.y, p.z, wreck.x + out.x * f + (rnd(y + 1) - .5) * 9, wreck.y + out.y * f + (rnd(y + 2) - .5) * 9, wreck.z + out.z * f + (rnd(y + 3) - .5) * 9, 4 + 5 * rnd(y + 4), s * .8, s * 3.4, .034, .0035, .003, .11, MIST); } }
  // a direction of the ship as the piece c holds it: into the rest space of the piece
  back(S, c, d) { const o = S.place(c, O3), X = AX.map((q) => S.place(c, q).map((n, i) => n - o[i])), v = d.toArray(); return d.set(...X.map((q) => q[0] * v[0] + q[1] * v[1] + q[2] * v[2])); }
  step(w, ships = []) {
    const { u } = this; for (const a of ships) if (alive(a.sim)) { const o = this.ways.get(a), p = a.G.position; if (!o) this.ways.set(a, { p: p.clone(), v: V(), w }); else if (w - o.w > .02) { o.v.subVectors(p, o.p).multiplyScalar(1 / (w - o.w)); o.p.copy(p); o.w = w; } } u.uW.value = w; if (!this.n) return; const s = this.sun; if (s) { s.updateWorldMatrix(true, false); u.uSunD.value.setFromMatrixPosition(s.matrixWorld).sub(A.setFromMatrixPosition(s.target.matrixWorld)).normalize(); u.uSunC.value.set(s.color.r, s.color.g, s.color.b).multiplyScalar(Math.min(s.intensity * .55, 1.1) /* a film with a hard sun must not make the blood look like paint */); u.uSky.value = .1 + .4 * (this.scene.environmentIntensity ?? 1); }
    const at = this.gut.g.attributes; for (const h of this.hang) { const o = h.u.own[h.i], c = o >= 0 ? h.S.chunks[o] : null; if (!c || h.S !== h.a.sim && h.a.sim) { at.a1.setW(h.j, 0); this.gut.from = 0; this.gut.to = Math.max(this.gut.to, h.j); continue; } A.fromArray(h.S.place(c, h.u.cells[h.i])); B.copy(h.d); const z = h.S.place(c, O3), y = h.S.place(c, B.toArray()); E.set(y[0] - z[0], y[1] - z[1], y[2] - z[2]).transformDirection(h.a.G.matrixWorld); A.applyMatrix4(h.a.G.matrixWorld); at.a0.setXYZ(h.j, A.x, A.y, A.z); at.a2.setXYZ(h.j, E.x, E.y, E.z); this.gut.from = 0; this.gut.to = Math.max(this.gut.to, h.j); }
    for (const L of this.all) { L.m.visible = L.had > 0; L.g.instanceCount = L.had; if (L.to >= 0) { for (const k of NAMES) { const q = L.g.attributes[k]; q.clearUpdateRanges(); q.addUpdateRange(L.from * 4, (L.to - L.from + 1) * 4); q.needsUpdate = true; } L.from = 1e9; L.to = -1; } }
  }
  clear() { this.hang.length = 0; this.ways.clear(); this.done = new WeakMap(); this.n = 0; for (const L of this.all) { L.g.attributes.a1.array.fill(0); L.i = L === this.gut ? HANG : 0; L.had = 0; L.from = 0; L.to = L.n - 1; L.m.visible = false; } }
  free() { for (const L of this.all) { L.m.removeFromParent(); L.g.dispose(); L.m.material.dispose(); } }
}
const MIST = { drag: .12, soft: true, late: 0 }, NIL = V(), UP3 = V(0, 1, 0), AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], E4 = new THREE.Matrix4();
