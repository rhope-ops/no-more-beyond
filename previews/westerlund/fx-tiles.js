// The fire of a ship changes slowly against its own ball: the pattern stands still in it, stretches with it and goes out. So a fire is not computed anew in each picture. Each blast keeps its own picture in a store (one large texture), as sharp as the screen shows it.
// That picture is four pictures in one: each holds every second point in both directions, each begins its rays at another depth. One of the four is drawn anew at a time, the oldest first. From the four next points, one of each, the screen gets a full picture.
// It turns with the camera, moves and grows as the ball does, and hulls before it are cut out anew in each picture. One budget holds for all fires together, so much for each second: with many ships that break at once each fire waits a little longer for its turn, the largest the least, and none loses points or steps.
import { THREE, SAFE, OVER } from './fx-core.js';

export const STORE = 2048, SMALL = 44, SHARP = 720; // points: the side of the store. Balls smaller than SMALL are drawn straight into the picture (fx-nova.js). No blast has more than SHARP points across: one that fills the screen is a little softer
// squares of 32, 64, 128 ... points in the store. take(n): a free one with room for n points, or null. give(): it is free again, and four free neighbors become one
export class Squares {
  constructor(size = STORE) { this.size = size; this.free = { [size]: [[0, 0]] }; }
  take(n) { let s = 32; while (s < n) s *= 2; let b = s; while (b <= this.size && !this.free[b]?.length) b *= 2; if (b > this.size) return null; const [x, y] = this.free[b].pop(); while (b > s) { b /= 2; (this.free[b] ??= []).push([x + b, y], [x, y + b], [x + b, y + b]); } return { x, y, s }; }
  give({ x, y, s }) { const l = this.free[s] ??= []; l.push([x, y]); if (s === this.size) return; const X = x - x % (2 * s), Y = y - y % (2 * s), of = ([a, b]) => a - a % (2 * s) === X && b - b % (2 * s) === Y; if (l.filter(of).length === 4) { this.free[s] = l.filter((q) => !of(q)); this.give({ x: X, y: Y, s: 2 * s }); } }
}

// ball(): the quad that covers a ball, for the screen and for the store alike. iX: a direction that stays with the blast, so its picture never turns against the ball. iA: x, y, half a side in points, which of the four. No side: straight into the picture
export const TILE_V = `attribute vec4 iA,iX;flat varying vec4 gA;varying vec4 vS;varying vec2 vK;
vec4 ball(vec4 O,vec2 k,out vec3 far){vec3 f=O.xyz-uEye;float d=length(f);f/=d;vec3 x=normalize(cross(iX.xyz,f)),y=cross(f,x);far=f*d+(x*k.x+y*k.y)*(O.w*d/sqrt(max(d*d-O.w*O.w,1e-6*d*d)));return projectionMatrix*viewMatrix*vec4(uEye+far,1.);}
vec4 tile(vec4 O,vec2 k,out vec3 far){vec2 ph=vec2(mod(iA.w,2.),floor(iA.w*.5));vec4 p=ball(O,k+(ph*2.-1.)*.5/iA.z,far);vS=p;return vec4((iA.xy+(k*.5+.5)*iA.z)/${STORE}.*2.-1.,0.,1.);}
`;
// for the shader of the fire. PT: the place of a point in its picture, all four together. SCR: where it stands on the screen. front(): in the store a hull far before the ball counts as not there, the screen cuts it out. One that is near will soon stand in the fire. seen: how far through the ball a point looked before a hull stopped it (1: all of it). It is kept with the point
export const TILE_F = `flat varying vec4 gA;varying vec4 vS;
#define TILED (gA.z>0.)
#define PT (TILED?2.*floor(gl_FragCoord.xy-gA.xy)+vec2(mod(gA.w,2.),floor(gA.w*.5)):floor(gl_FragCoord.xy))
#define SCR(k) (TILED?(vS.xy/vS.w*.5+.5)*vec2(textureSize(uZ,0)):gl_FragCoord.xy*(k))
float seen=0.;float front(float x,float t0,float t1){if(TILED&&x<t0-.15)x=1e9;seen=max(seen,clamp((x-t0)/max(1e-4,t1-t0),0.,1.));return x;}
vec4 keep(vec4 c){if(any(isnan(c))||any(isinf(c))||!(dot(abs(c),vec4(1.))<1e6))c=vec4(0.);/* no number: some cards would make it the brightest of all */return vec4(min(c.rgb,vec3(60.)),floor(clamp(c.a,0.,1.)*1023.+.5)+min(seen,.998));}
`;
// how bright a fire stands in the picture. The game lets everything above 1.25 glow over the whole screen, and its curve is white from there on. So the gas, from 0 to 60, is laid under that line by its logarithm: ten times brighter is one step brighter, and a form stays a form. Only the hottest heart goes over the line.
// What is bright also covers what is behind it: two fires one before the other are not twice as bright, and never white because they are two
// s: how large the fire stands before the eye (its radius to its distance). The glow adds up over all of a bright area, so a fire that fills the screen gets less of it: near, the ships beside it must stay in sight
export const LIT = `vec4 lit(vec4 c,float s){c=max(c,vec4(0.));c.a=min(c.a,1.);/* what two neighbors shared may lie under nothing, or over all */float n=smoothstep(.05,.30,s),m=(max(c.r,max(c.g,c.b))+1e-4),y=2.3*pow(log(1.+6.*m*(1.-.62*n))*.1698,1.9);y=min(y,1.1)+max(0.,y-1.1)*(1.-.75*n);return vec4(pow(c.rgb/m,vec3(1.3))*y,max(c.a,.85*min(1.,y)));}`;
const SHOW_V = `uniform mat4 uV,uP;uniform vec3 uEye;
#define viewMatrix uV
#define projectionMatrix uP
attribute vec4 iO,iH;varying vec3 vR;flat varying vec4 gO,gH;${TILE_V}void main(){gO=iO;gA=iA;gH=iH;vK=position.xy;vR=vec3(0.);vS=vec4(0.);gl_Position=iO.w<=0.?vec4(0.,0.,9.,1.):ball(iO,position.xy,vR);}`;
// four points, one of each picture. What they see is shared as bright as the eye takes it, so one hot point does not win. iA: the square, iH: half a side of each of the four, in points: they may differ while a fire grows
const SHOW_F = `varying vec3 vR;varying vec2 vK;flat varying vec4 gO,gA,gH;uniform vec3 uEye;uniform highp sampler2D uZ;uniform highp sampler2D uG;uniform vec2 uNF;uniform vec3 uFwd;
float deep(vec2 at){float z=texelFetch(uZ,clamp(ivec2(gl_FragCoord.xy+at),ivec2(0),textureSize(uZ,0)-1),0).r;return z>=1.?1e9:uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}
${LIT}void main(){vec3 d=normalize(vR),o=(uEye-gO.xyz)/gO.w;float b=dot(o,d),q=b*b-dot(o,o)+1.;if(q<0.)discard;q=sqrt(q);float t0=max(0.,-b-q),cov=0.,k0=gO.w*max(.05,dot(d,uFwd)),z=0.;for(int i=0;i<4;i++){float x=deep(vec2(i&1,i>>1)*1.2-.6)/k0;if(x>t0){cov+=.25;z=max(z,x);}}if(cov<=0.)discard;
float w=0.;z=min(.998,(z-t0)/max(1e-4,-b+q-t0));vec4 c=vec4(0.);vec2 u=vK*.5+.5,px=fwidth(u)*2.*max(max(gH.x,gH.y),max(gH.z,gH.w));float big=max(px.x,px.y),soft=smoothstep(.95,.6,big);bool wide=big<.95;/* fewer points than the screen: a square two wide, in which each of the four still counts the same. soft: the more it is enlarged, the more evenly one point goes over into the next, else its points show as blocks */
/* a point that saw another hull than the screen does now, or none, counts little: so the edge of a hull in the fire stays as sharp as the screen, also when it moves */
for(int k=0;k<4;k++){ivec2 ph=ivec2(k&1,k>>1),at=ivec2(gA.xy)+ph*int(gA.z);float h=gH[k];vec2 p=u*h-(vec2(ph)+.5)*.5,i0=wide?floor(p):floor(p+.5);for(int j=0,n=wide?4:1;j<n;j++){vec2 i=i0+vec2(j&1,j>>1),a=abs(p-i)*2.,l=clamp(mix(1.5-a,1.-.5*a,soft),0.,1.);float b=wide?l.x*l.y:.25/* one of each, and each as much as the others: only then their four depths leave no pattern */;if(b<=0.)continue;vec4 s=texelFetch(uG,at+ivec2(clamp(i,vec2(0.),vec2(h-1.))),0);b/=.02+abs(fract(s.a)-z);s.a=floor(s.a)/1023.;s.rgb/=1.+max(s.r,max(s.g,s.b));c+=s*b;w+=b;}}c/=max(w,1e-6);
c.rgb/=max(.016,1.-max(c.r,max(c.g,c.b)));gl_FragColor=lit(c,gO.w/length(uEye-gO.xyz))*cov;${SAFE}}`;
const GAP = .3, LATE = .25, NEW = 1e3,  QUAD = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; return g; };
const D = new THREE.Vector3(), blank = () => ({ t: [0, 0, 0, 0], h: [0, 0, 0, 0], d: [0, 1, 2, 3].map(() => new THREE.Vector3()) });
// s: how long the four pictures of a fire take to be new again. In the first moments it changes fast
export const round = (a) => (a < .25 ? .05 : a < .8 ? .09 : .14);

// which pictures are drawn now. It knows no graphics card, so a test can run it
export class Turns {
  constructor(size) { this.room = new Squares(size); this.l = []; this.n = 0; this.debt = 0; this.sharp = SHARP; }
  // the blast q of this picture: the same as one of the last picture? By maker, seed and size, and then by its age, which never gets less. q: { key, a, p, R, wide, full, steps }. wide: points across now. full: when it has grown
  find(q) { let b = null, k = 9; for (const e of this.l) { const da = q.a - e.a; if (e.key !== q.key || e.n === this.n || da < -.02 || da > GAP) continue; const d = da + e.p.distanceTo(q.p) / q.R * .05; if (d < k) { k = d; b = e; } } return b; }
  // who gets how much, before any add(): each fire asks for the points that it has when it has grown. As long as all together want more than 70 % of the store, the one with the most points for its width is halved: one that nobody sees first, and rather one that has the smaller square already. So one kill is as sharp as the screen, and many near ones are all equally sharp. q.sq: its square, 0: never seen, it needs none
  share(l) { let all = 0; for (const q of l) { const e = q.e = this.find(q), x = Math.min(this.sharp, Math.max(q.wide, q.full || 0)), at = e?.at.s || 0; if (e) e.out = !!q.out; if (q.out && !e) { q.sq = 0; continue; } q.sq = 32; while (q.sq < 1024 && q.sq < x / 1.15) q.sq *= 2; if (at && x < at * 1.15 && x > at * .45) q.sq = at; all += q.sq * q.sq; }
    const most = .7 * this.room.size ** 2; while (all > most) { let b = null, k = -1; for (const q of l) { const v = q.sq / Math.max(q.wide, q.full || 0) * (q.out ? 8 : 1) * ((q.e?.at.s || 0) < q.sq ? 1.2 : 1); if (q.sq > 64 && v > k) { k = v; b = q; } } if (!b) break; all -= b.sq * b.sq * .75; b.sq /= 2; } }
  // a fire that nobody sees keeps its place and its picture, but nothing is drawn. One that was never seen has none
  hold(q) { const e = this.find(q); if (!e) return null; e.n = this.n; e.a = q.a; e.p.copy(q.p); e.q = q; return e; }
  // a square for n points. When there is no room, a smaller one that is larger than least: a softer picture still costs a quarter of a fresh one
  place(n, least = 0) { for (let s = n, i = 0; i < 3 && s > least; s /= 2, i++) { const at = this.room.take(s); if (at) { if (at.s > least) return at; this.room.give(at); } } return null; }
  // no room for one that is seen: the largest that nobody sees goes
  drop() { let b = null; for (const e of this.l) if (e.out && (!b || e.at.s > b.at.s)) b = e; if (!b) return false; this.free(b); this.l.splice(this.l.indexOf(b), 1); return true; }
  free(e) { this.room.give(e.at); if (e.next) this.room.give(e.next.at); }
  // what end() gave out last was never drawn: the page showed no picture. The books go back to what stands in the squares. One picture left out costs nothing. After a longer rest, or when a square is still empty, the fire is made new as a whole, not patched together from old and new parts
  lose() { for (const { e, k, to, late, was } of this.out || []) { if (to === e.next) { to.k = Math.min(to.k, k); if (e.a - Math.min(...e.t) > GAP) e.new = true; continue; } if (late === NEW || to !== e /* a square that it moves to */) { e.new = true; continue; } to.t[k] = was.t; to.h[k] = was.h; to.d[k].copy(was.d); if (e.a - was.t > GAP) e.new = true; } this.out = null; }
  begin(eye) { this.eye = eye; this.n++; this.jobs = []; this.cost = 0; }
  // → the entry that the screen shows, or null: no room. Then the blast is drawn straight into the picture
  add(q, eye = this.eye) {
    const dir = D.copy(q.p).sub(eye).normalize(); let e = this.find(q); if (e && Math.abs(dir.dot(e.up)) > .97) e.new = true; const n = Math.min(this.sharp, q.wide);
    const S = q.sq || 1024; if (!e) { let at; while (!(at = this.place(q.sq || n)) && this.drop()); if (!at) return null; e = { key: q.key, p: new THREE.Vector3(), up: new THREE.Vector3(), at, ...blank(), next: null, new: true, moved: q.a }; this.l.push(e); }
    if (e.new) { const x = Math.abs(dir.x), y = Math.abs(dir.y), z = Math.abs(dir.z); e.up.set(+(x < y && x <= z), +(y <= x && y <= z), 0); if (!e.up.lengthSq()) e.up.z = 1; }
    const T = round(q.a), step = Math.abs(q.a - (e.a ?? q.a)), big = Math.min(2, .5 + q.wide / 400); e.n = this.n; e.a = q.a; e.p.copy(q.p); e.q = q; if (e.new) { e.new = false; if (e.next) { this.room.give(e.next.at); e.next = null; } for (let k = 0; k < 4; k++) this.job(e, k, NEW, e, n); return e; }
    // its share is another one now: its next picture goes to another square, one of the four after the other, while the screen still shows the last one
    if (!e.next && (S < e.at.s || S > e.at.s && n > e.at.s * .9 && q.a - e.moved > .3)) { const at = this.place(S, S > e.at.s ? e.at.s : 0); if (at) e.next = { at, k: 0, ...blank() }; }
    const late = (i, at) => Math.max(Math.abs(q.a - at.t[i]) / T, Math.acos(Math.min(1, dir.dot(at.d[i]))) / .035, at.h[i] ? Math.min(at.at.s, n) / (at.h[i] * 2) - .3 : 9), l = [0, 1, 2, 3].map((k) => [late(k, e), k]).sort((a, b) => b[0] - a[0]), m = Math.ceil(step * 4 / T) || 1; /* no more at once than time went by, else all four come in the same picture again and again */
    const old = q.a - Math.min(...e.t); if (e.next) { for (let i = 0; i < Math.min(m, 4 - e.next.k); i++) this.job(e, e.next.k + i, old > LATE ? 50 + old - i * .01 : (1.5 + l[0][0] - i * .1) * big, e.next, n); return e; }
    for (let i = 0; i < 4; i++) if (l[i][0] > (i < m ? .9 : 2)) { const o = q.a - e.t[l[i][1]]; this.job(e, l[i][1], o > LATE ? 50 + o : l[i][0] * big, e, n); } return e;
  }
  job(e, k, late, to, n) { const h = Math.max(8, Math.min(to.at.s, Math.ceil(n * 1.03 / 2) * 2) / 2); this.jobs.push({ e, k, late, to, at: to.at, h, cost: .7854 * h * h * e.q.steps * .66 }); }
  // the ones that wait longest first, large ones before small ones (but whoever waits longer than LATE goes first, large or small), until the budget is spent. New ones always, with fewer points when there are many: they have no picture yet. A picture that costs more than the budget is paid off by the next ones: they draw less, or nothing. → jobs to draw
  end(most) {
    let fresh = 0; for (const j of this.jobs) if (j.late === NEW) fresh += j.cost; if (fresh > most * 1.5) for (const j of this.jobs) if (j.late === NEW) { const h = Math.max(8, Math.floor(j.h * Math.sqrt(most * 1.5 / fresh))); j.cost *= (h / j.h) ** 2; j.h = h; }
    const l = this.jobs.sort((a, b) => b.late - a.late), out = []; let sum = 0; const paid = this.debt = Math.max(0, this.debt - most), left = most - paid; for (const j of l) { const { e, k, to } = j; if (j.late !== NEW && (left < most * .5 || sum && sum + j.cost > left * 1.25)) continue; if (to === e.next && k !== to.k) continue; sum += j.cost; out.push(j); j.was = { t: to.t[k], h: to.h[k], d: to.d[k].clone() }; to.t[k] = e.a; to.h[k] = j.h; to.d[k].copy(e.p).sub(this.eye).normalize(); if (to === e.next) to.k++; }
    for (const { e } of out) if (e.next && e.next.k === 4) { this.room.give(e.at); const { at, t, h, d } = e.next; Object.assign(e, { at, t, h, d, next: null, moved: e.a }); }
    this.l = this.l.filter((e) => { if (e.n === this.n) return true; this.free(e); return false; }); this.cost = sum; this.debt = Math.min(paid + sum, most * 3); return this.out = out;
  }
}
// where one of the four stands in the store: x, y, half a side in points, which of the four
export const cell = (j) => [j.at.x + (j.k & 1) * j.at.s / 2, j.at.y + (j.k >> 1) * j.at.s / 2, j.h, j.k];

// the store on the graphics card, and the draw that shows it
export class Tiles {
  constructor(pane, u, most) {
    this.pane = pane; this.turns = new Turns(); this.most = most; this.rt = null; this.scene = new THREE.Scene(); const g = this.g = QUAD(); this.A = {}; for (const k of ['iO', 'iA', 'iX', 'iH']) g.setAttribute(k, this.A[k] = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage));
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...OVER, depthTest: false, side: THREE.DoubleSide, uniforms: { ...u, uG: { value: null } }, vertexShader: SHOW_V, fragmentShader: SHOW_F })); this.m.frustumCulled = this.m.visible = false; this.m.renderOrder = 7; pane.scene.add(this.m); this.n = 0; this.due = false; this.off = false;
  }
  show(e) { const q = e.q, i = this.n++; this.A.iO.setXYZW(i, q.p.x, q.p.y, q.p.z, q.R); this.A.iA.setXYZW(i, e.at.x, e.at.y, e.at.s / 2, 0); this.A.iH.setXYZW(i, ...e.h); this.A.iX.setXYZW(i, e.up.x, e.up.y, e.up.z, 0); }
  send(due) { if (!this.n && due) { this.A.iO.setXYZW(0, 0, 0, 0, 0); this.n = 1; } /* nothing to see, but the store and its programs are made now, not at the first death */ this.g.instanceCount = this.n; this.m.visible = this.n > 0; this.due = due; if (this.n) for (const x of Object.values(this.A)) x.needsUpdate = true; this.n = 0; }
  // just before the store is shown: what is due is drawn into it. The rest of it stays
  draw(r) { if (!this.due || this.off) return; this.due = false; if (!r.extensions?.has?.('EXT_color_buffer_float')) { this.off = true; /* a card that cannot keep it draws every fire straight */ return; } this.rt ??= new THREE.WebGLRenderTarget(STORE, STORE, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.m.material.uniforms.uG.value = this.rt.texture; const cur = r.getRenderTarget(), auto = r.autoClear; r.autoClear = false; r.setRenderTarget(this.rt); r.render(this.scene, this.pane.cam); r.setRenderTarget(cur); r.autoClear = auto; }
  free() { this.m.removeFromParent(); this.g.dispose(); this.m.material.dispose(); this.rt?.dispose(); }
}
