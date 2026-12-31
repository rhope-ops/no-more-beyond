// The barrel and the arms of the plasma cannon of Perdition's Reach, as numbers and as text for the graphics card (show-surge-throat.js draws them). No three.js here, so node can test it.
// Metres, in the frame of the shot: x runs along the shot, 0 is the end of the barrel. rho: distance from the line, th: angle round it
// The barrel is a machine: a thick burnt tube with a deep bore, coils in it and cooling ribs round it. The arms are flesh: thick at the root, thin at the point, bent along their whole length. They come out of the hull, lie along the barrel and hold it
const { sin, cos, exp, min, max, abs, PI, hypot } = Math, TAU = PI * 2;
export const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), mix = (a, b, k) => a + (b - a) * k, ease = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x); }, rnd = (i) => { const x = sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const BORE = 8.6, OUT = 12.2, BACK = -46, RINGS = 88, SIDES = 26, BIG = 8, THIN = 7, ARMS = BIG + THIN;

// ---------- the barrel. Kinds: 0 burnt steel, 1 the wall of the bore, 2 a coil in the bore, 3 the hot end of the bore, 4 flesh that holds the barrel, 5 bright worn steel
const OUTER = [[0, BORE, 5], [.45, BORE + .5, 5], [.55, OUT - 1.1, 0], [.15, OUT - .3, 5], [-.6, OUT, 0], [-5.2, OUT, 0], [-5.7, OUT - .5, 5], [-5.8, OUT - 1.8, 0], [-7.2, OUT - 1.8, 0], [-7.3, OUT - .7, 5], [-10.4, OUT - .7, 0], [-10.8, OUT - 1.1, 5], [-10.9, OUT - 2.2, 0]];
for (let i = 0; i < 6; i++) { const x = -12.2 - i * 2.5; OUTER.push([x, OUT - 2.2, 0], [x - .15, OUT - 1.25, 5], [x - .35, OUT - 1.1, 5], [x - 1.05, OUT - 1.1, 0], [x - 1.25, OUT - 1.3, 5], [x - 1.35, OUT - 2.2, 0]); }
OUTER.push([BACK, OUT - 2.2, 0]);
const INNER = [[0, BORE, 1], [-1.2, BORE - .35, 1]]; for (let i = 0; i < 9; i++) { const x = -2.4 - i * 2.9, r = BORE - .4 - i * .20; INNER.push([x, r, 1], [x - .12, r - .95, 2], [x - .3, r - 1.15, 2], [x - 1.1, r - 1.15, 2], [x - 1.28, r - .95, 2], [x - 1.4, r - .1, 1]); } INNER.push([-29, 5.6, 1], [-31, 4.6, 3], [-31.5, 0, 3]);
// how far the flesh reaches over the barrel at angle a: it ends in tongues
export const edge = (a) => -27 + 5.5 * sin(a * 3 + .7) * sin(a * 2 - .4) + 5 * abs(sin(a * 4.5 + 1.1)) ** 3;
export function barrel(n = 72) {
  const P = [], N = [], K = [], put = (p, q, k, d) => { P.push(...p); N.push(...q); K.push(k, d); };
  const quad = (a, b, c, d) => { for (const v of [a, b, c, c, b, d]) put(...v); };
  const lathe = (L, back) => { for (let i = 0; i < L.length - 1; i++) { const [x0, r0] = L[i], [x1, r1, k] = L[i + 1], l = hypot(x1 - x0, r1 - r0) || 1, s = back ? -1 : 1, nx = s * (r1 - r0) / l, nr = -s * (x1 - x0) / l, D = (x) => sat(-x / 31); for (let j = 0; j < n; j++) { const at = (x, r, a) => [[x, cos(a) * r, sin(a) * r], [nx, cos(a) * nr, sin(a) * nr], k, back ? D(x) : 0], a = j / n * TAU, b = (j + 1) / n * TAU; back ? quad(at(x0, r0, a), at(x0, r0, b), at(x1, r1, a), at(x1, r1, b)) : quad(at(x0, r0, b), at(x0, r0, a), at(x1, r1, b), at(x1, r1, a)); } } };
  lathe(OUTER, false); lathe(INNER, true);
  // a block that stands on the barrel: x0 to x1, foot at r0, top at r1, half width w, cut edges c
  const block = (a, x0, x1, r0, r1, w, c, k) => { const u = [0, cos(a), sin(a)], v = [0, -sin(a), cos(a)], pt = (x, r, z) => [x, u[1] * r + v[1] * z, u[2] * r + v[2] * z], face = (q, kk = k) => { const [p0, p1, p2] = q, A = [0, 1, 2].map((i) => p1[i] - p0[i]), B = [0, 1, 2].map((i) => p2[i] - p0[i]), m = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]], l = hypot(...m) || 1; let nn = m.map((e) => e / l); const mid = [0, 1, 2].map((i) => (q[0][i] + q[2][i]) / 2 - [(x0 + x1) / 2, u[1] * (r0 + r1) / 2, u[2] * (r0 + r1) / 2][i]); const flip = nn[0] * mid[0] + nn[1] * mid[1] + nn[2] * mid[2] < 0; if (flip) nn = nn.map((e) => -e); const o = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]; for (const i of o) put(q[i], nn, kk, 0); };
    const X0 = x0 + c, X1 = x1 - c, R = r1 - c, W = w - c; face([pt(X0, r1, -W), pt(X1, r1, -W), pt(X1, r1, W), pt(X0, r1, W)]); face([pt(x1, r0, -W), pt(x1, R, -W), pt(x1, R, W), pt(x1, r0, W)]); face([pt(x0, r0, -W), pt(x0, R, -W), pt(x0, R, W), pt(x0, r0, W)]); for (const s of [1, -1]) { face([pt(X0, r0, s * w), pt(X0, R, s * w), pt(X1, R, s * w), pt(X1, r0, s * w)]); face([pt(X0, R, s * w), pt(X1, R, s * w), pt(X1, r1, s * W), pt(X0, r1, s * W)], 5); face([pt(x1, r0, s * W), pt(x1, R, s * W), pt(X1, R, s * w), pt(X1, r0, s * w)], 5); face([pt(x0, r0, s * W), pt(x0, R, s * W), pt(X0, R, s * w), pt(X0, r0, s * w)], 5); } face([pt(x1, R, -W), pt(x1, R, W), pt(X1, r1, W), pt(X1, r1, -W)], 5); face([pt(x0, R, -W), pt(x0, R, W), pt(X0, r1, W), pt(X0, r1, -W)], 5); };
  for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU; block(a, -10.3, -.9, OUT - 1.2, OUT + 1.15, 1.7, .28, 0); block(a, -8.8, -6.6, OUT, OUT + 1.6, 1.05, .2, 5); block(a + TAU / 12, -26.2, -11.6, OUT - 2.4, OUT - .45, .8, .2, 0); }
  // the flesh round the foot of the barrel
  const m = 96, h = 30, at = (i, j) => { const a = j / m * TAU, e = edge(a), u = i / h, x = mix(e, BACK - 8, u ** 1.25), fold = sin(a * 11 + 2.2 * sin(x * .11 + a * 2)) * .5 + sin(a * 23 + x * .15) * .22, t = min(1, u * 6) ** .5, r = OUT - 2.25 + t * (1.5 + 3.1 * ease(0, 1, u) + .75 * fold * (.4 + u)); return [x, cos(a) * r, sin(a) * r, sat(.5 - fold * .8)]; };
  for (let i = 0; i < h; i++) for (let j = 0; j < m; j++) { const V = (I, J) => { const p = at(I, J), a = at(I + .02, J), b = at(I, J + .02), A = [0, 1, 2].map((q) => (a[q] - p[q])), B = [0, 1, 2].map((q) => b[q] - p[q]); let q = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; const l = hypot(...q) || 1, s = q[1] * p[1] + q[2] * p[2] < 0 ? -1 : 1; q = q.map((e) => s * e / l); return [p.slice(0, 3), q, 4, p[3]]; }; quad(V(i, j), V(i, j + 1), V(i + 1, j), V(i + 1, j + 1)); }
  return { position: new Float32Array(P), normal: new Float32Array(N), kind: new Float32Array(K) };
}

// ---------- the arms. One arm is a row of RINGS places; each has a middle, a way out (away from the line), a radius and a heat
// s: w seconds, gather 0 to 1 (the points close round the light), fire 0 to 1 (the blast bends them back), limp 0 to 1 (after the shot), load 0 to 1.2, ember: heat of the points
export const NET = 12; // numbers for each ring: middle xyz, radius, out xyz, heat, way xyz, light under the skin
const pos = new Float32Array(RINGS * 5);
export function arm(i, s, out, o) {
  const big = i < BIG, j = big ? i : i - BIG, R = (k) => rnd(i * 13 + k), w = s.w, L = big ? mix(106, 126, R(1)) : mix(70, 96, R(1)), r0 = big ? mix(3.7, 5.0, R(2)) : mix(1.25, 1.9, R(2)), tip = big ? .16 : .09, coil = !big && j < 3; // three of the thin ones are wound round the barrel. The big ones leave a wide gap on one side, so that the camera sees the barrel and its mouth
  const th0 = big ? 1.31 + .80 + (j + .26 * (R(3) - .5)) / (BIG - 1) * (TAU - 1.60) : (j + .5 + .3 * R(3)) / THIN * TAU, turn = coil ? (j % 2 ? -1 : 1) * mix(7.5, 9.5, R(4)) : (R(4) - .5) * (big ? .7 : 1.5), x0 = (big ? -72 : -64) + 7 * R(5), n = RINGS - 1, h = L / n, live = 1 - .55 * s.limp;
  let x = x0, rho = (big ? 13.5 : 11.5) + 2 * R(6), th = th0; let away = 0; const beat = s.load * (.5 + .5 * sin(w * 9 + i * 2.1));
  for (let q = 0; q < RINGS; q++) {
    const u = q / n, c = ease(.52, 1, u) ** 1.25, sway = (.10 + .30 * c) * sin(u * 6.5 - w * (1.05 + .3 * R(7)) + i * 1.9) * live + .05 * sin(u * 15 - w * 2.3 + i);
    let f = mix(.24, -.05, ease(.02, .30, u)) - .10 * ease(.3, .55, u) + sway * .8;
    f -= s.gather * c * (big ? 1.45 + .5 * R(8) + .25 * beat : 1.9 + R(8)); f += s.fire * c * ((big ? 2.3 : 3.0) + 1.1 * R(9) + .30 * sin(u * 11 - w * 27 + i * 2) + .16 * sin(w * 41 + i)); f += s.limp * c * ((R(10) - .28) * 4.2 + .5 * sin(w * .6 + i));
    if (!coil) { away += s.limp * .05 * ease(12, 4, rho) * (sin(f + away) < .25 ? 1 : 0); f += away; } // after the shot no point goes through the line: it bends away before
    const r = r0 * ((1 - u) ** .82 * (1 - tip / r0) + tip / r0) * (1 + .22 * exp(-(((u - .10) / .09) ** 2)) + .05 * sin(u * 34 - w * 5 + i) * s.load);
    if (coil) { x = mix(x0, -3.5 - 2.6 * j, ease(0, 1, u) * .35 + u * .65); th = th0 + turn * ease(.12, 1, u) * (1 - .06 * s.fire * sin(w * 23 + u * 9)); rho = mix(rho, OUT - .9 + r * .8 + (1 - s.gather * .3) * .3 + 1.1 * exp(-(((x + 5) / 4.4) ** 2)) + 6 * (1 - ease(.0, .24, u)), .35); }
    else { if (f < -2.6) f = -2.6; if (sin(f) < 0) f *= ease(.2, 12, rho) ** .8; /* near the line the arm turns to run along it, and never folds back */ x += cos(f) * h; rho += sin(f) * h; th = th0 + turn * u * u + (.05 + .16 * c) * sin(u * 5 - w * .9 + i * 2.7) * live; const k = OUT + 1.5 + r * 1.0, on = ease(3, -3, x); if (rho < k * on) rho += (k * on - rho) * .5; if (rho < .6) rho = .6; }
    pos[q * 5] = x; pos[q * 5 + 1] = cos(th) * rho; pos[q * 5 + 2] = sin(th) * rho; pos[q * 5 + 3] = r; pos[q * 5 + 4] = th;
  }
  for (let q = 0; q < RINGS; q++) {
    const a = max(0, q - 1) * 5, b = min(RINGS - 1, q + 1) * 5, p = q * 5, z = o + q * NET, th = pos[p + 4]; let tx = pos[b] - pos[a], ty = pos[b + 1] - pos[a + 1], tz = pos[b + 2] - pos[a + 2]; const l = hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
    // the way out: carried along from ring to ring, so the arm does not twist where it curls
    let nx, ny, nz; if (!q) { nx = 0; ny = cos(th); nz = sin(th); } else { nx = out[z - NET + 4]; ny = out[z - NET + 5]; nz = out[z - NET + 6]; if (coil) { nx = 0; ny = cos(th); nz = sin(th); } } const d = nx * tx + ny * ty + nz * tz; nx -= tx * d; ny -= ty * d; nz -= tz * d; const m = hypot(nx, ny, nz) || 1, u = q / (RINGS - 1);
    out[z] = pos[p]; out[z + 1] = pos[p + 1]; out[z + 2] = pos[p + 2]; out[z + 3] = pos[p + 3]; out[z + 4] = nx / m; out[z + 5] = ny / m; out[z + 6] = nz / m;
    out[z + 7] = s.ember * (coil ? .62 : ease(.70, 1, u)); out[z + 8] = tx; out[z + 9] = ty; out[z + 10] = tz;
    out[z + 11] = s.load * exp(-(((u * 1.25 - ((w * .55 + R(11)) % 1.25)) / .10) ** 2)) + .10 * s.load; // a pulse of light runs to the point under the skin
  }
}
// the skin over the rings of one arm: [angle, ring, arm] for each corner, and the hooks on the inner side: [ring, side, u, angle]
export function skin(sides = SIDES) {
  const P = [], H = [], I = []; for (let a = 0; a < ARMS; a++) { const m = a < BIG ? sides : 12, o = P.length / 3; for (let q = 0; q < RINGS; q++) for (let j = 0; j <= m; j++) { P.push(j / m * TAU, q, a); H.push(0, 0, 0, 0); } for (let q = 0; q < RINGS - 1; q++) for (let j = 0; j < m; j++) { const i = o + q * (m + 1) + j, k = i + m + 1; I.push(i, k, i + 1, k, k + 1, i + 1); }
    if (a < BIG) for (let e = 0; e < 26; e++) { const q = 34 + e * 1.9, s = e % 2 ? 1 : -1, b = P.length / 3, size = .62 - .008 * e; for (let i = 0; i <= 5; i++) for (let j = 0; j <= 7; j++) { P.push(PI + s * .42, q, a); H.push(i / 5, j / 7 * TAU, size, 1); } for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) { const g = b + i * 8 + j; I.push(g, g + 8, g + 1, g + 8, g + 9, g + 1); } } }
  return { position: new Float32Array(P), hook: new Float32Array(H), index: new Uint32Array(I) };
}

// ---------- text for the graphics card. uTe: the rings, three texels each. It gives: vec3 aP the place, vec3 aN the way out of the skin
export const ARM_V = `uniform sampler2D uTe;attribute vec4 aH;varying vec4 vA;varying vec3 vB;
void armAt(float ring,float arm,out vec4 a,out vec4 b,out vec4 c){float q=clamp(ring,0.,${RINGS - 1}.),i=min(floor(q),${RINGS - 2}.),f=q-i;int x=int(i)*3,y=int(arm+.5);a=mix(texelFetch(uTe,ivec2(x,y),0),texelFetch(uTe,ivec2(x+3,y),0),f);b=mix(texelFetch(uTe,ivec2(x+1,y),0),texelFetch(uTe,ivec2(x+4,y),0),f);c=mix(texelFetch(uTe,ivec2(x+2,y),0),texelFetch(uTe,ivec2(x+5,y),0),f);}
// the form of a cut through the arm: round on the back, flat with a groove on the inner side, two thick muscles beside it
float cutAt(float g,float u){float i=max(0.,-cos(g)),m=(abs(g-3.14159)-.95)/.42;return 1.+.05*cos(g*2.)-.24*i*i*i*i+.10*exp(-m*m)-.02*cos(g*7.+u*9.)*(1.-u);}
void armSkin(vec3 q,out vec3 P,out vec3 N){vec4 a,b,c;armAt(q.y,q.z,a,b,c);vec3 t=normalize(c.xyz),n=normalize(b.xyz-t*dot(b.xyz,t)),s=cross(t,n);float g=q.x,u=q.y/${RINGS - 1}.,r=a.w,k=cutAt(g,u),dk=(cutAt(g+.02,u)-cutAt(g-.02,u))/.04;vec3 o=n*cos(g)+s*sin(g),e=-n*sin(g)+s*cos(g);
 vA=vec4(g,u,r,b.w);vB=vec3(q.z,c.w,0.);
 if(aH.w>.5){float l=aH.x,m=aH.y,z=r*aH.z;vec3 f=a.xyz+o*r*k*.92,d=o*1.9*l+t*(-1.5*l*l),w=normalize(cross(o,t));vec3 v=normalize(o*1.9-t*3.*l),z1=w,z2=cross(v,w);float h=.36*pow(1.-l,.75)+.004;P=f+(d+(z1*cos(m)+z2*sin(m))*h)*z;N=normalize(z1*cos(m)+z2*sin(m)+v*.2);vB.z=1.+l;return;}
 vec4 a2,b2,c2;armAt(q.y+.5,q.z,a2,b2,c2);float dr=(a2.w-a.w)/max(1e-3,distance(a2.xyz,a.xyz));P=a.xyz+o*r*k;N=normalize(o*k-e*dk-t*dr);}
`;
// the look of the flesh. in: vA (angle, 0 to 1 along the arm, radius, heat), vB (arm, light under the skin, hook). out: col, ro (roughness), bump (metres), glow
export const ARM_F = `varying vec4 vA;varying vec3 vB;
void armLook(out vec3 col,out float ro,out float bump,out vec3 glow,vec3 light){float g=vA.x,u=vA.y,r=vA.z,sd=vB.x*3.7,l=u*62./max(.35,sqrt(r)),in1=smoothstep(.25,.8,-cos(g));vec2 c=vec2(cos(g),sin(g));
 if(vB.z>.5){float k=vB.z-1.;col=mix(vec3(.16,.10,.065),vec3(.46,.40,.29),smoothstep(.0,.55,k))*(.75+.5*T(vec3(c*.6,k*2.+sd)).a);ro=.34;bump=0.;glow=vec3(0.);return;}
 float pc=length(fwidth(c))+fwidth(l)*.35,near=1.-smoothstep(.05,.21,pc),a=T(vec3(c*.42,u*3.1+sd)).r,b=mix(.6,T(vec3(c*.8,l*.12+sd)).a,.35+.65*near),d=mix(.5,T(vec3(c*1.1,l*.16+sd)).r,near),f=mix(.5,T(vec3(c*1.7,l*.12+sd)).g,near);
 // long muscles under a wet hide, small folds across on the inner side
 float cord=pow(abs(sin(g*4.+u*5.+a*2.2)),.45),fold=.5+.5*sin(l*5.2+b*5.+3.*cos(g)),cup=in1*fold;
 vec3 back=mix(vec3(.020,.0095,.0105),vec3(.082,.031,.028),smoothstep(.30,.72,a*.45+b*.55)),belly=mix(vec3(.105,.043,.036),vec3(.235,.135,.100),smoothstep(.35,.7,b));
 col=mix(back,belly,in1*.85);col*=.50+.62*cord;col=mix(col,vec3(.17,.115,.085),smoothstep(.60,.76,d)*.30*(1.-in1));col*=mix(1.,.55+.55*fold,in1*.8);col*=mix(1.,.45,smoothstep(.75,1.,u));
 // veins run along the arm and fork. pc: how much of the skin one pixel holds. Far away the fine parts go, so that nothing sparkles
 float fine=near,v0=T(vec3(c*.85,l*.055+sd*1.7)).r,v1=T(vec3(c*1.9,l*.11+sd*.6)).g,vein=pow(max(0.,1.-abs(v0-.5+.35*(v1-.5))*24.),2.)*near;col=mix(col,vec3(.045,.008,.016),vein*.55);
 ro=clamp(.34+.26*(1.-b)+.20*f*(1.-cord)-.05*in1+.22*(1.-fine),.24,.85);bump=r*(.085*cord+.040*(b-.5)+fine*(.040*(d-.5)+.045*cup+.022*vein));
 // the end of an arm that burned: black crust, and fire only in its cracks and at the point
 float burn=clamp(vA.w,0.,2.),e0=T(vec3(c*.9,l*.13+sd)).a,crack=mix(.07,pow(max(0.,1.-abs(e0-.52)*7.),2.),near),B=min(1.,burn);col*=1.-.86*B;ro=mix(ro,.9,B);bump+=r*.05*B*(1.-crack);float h=burn*burn*(.05+1.15*crack+.9*smoothstep(.90,1.,u));glow=vec3(1.6,.36*(.4+h),.05*h)*h*1.5;
 // the light under the skin: it shines through where the arm is thin, and in the veins
 float thin=mix(.12,.8,smoothstep(.25,.95,u));glow+=light*vB.y*(thin*(.06+.16*(1.-cord)+.10*b)+.8*vein*(.35+thin));}
`;
// the look of the barrel. in: vK (kind, depth in the bore or in a fold), o the place. heat: 0 to 2 red to white at the end of the barrel, load: light in the bore. spec: how much of it is metal
export const TUBE_F = `varying vec2 vK;varying vec3 vO;uniform vec4 uGun;
void tubeLook(out vec3 col,out float ro,out float me,out float bump,out vec3 glow,vec3 light){float k=vK.x,rr=length(vO.yz),an=atan(vO.z,vO.y),a=T(vO*.045).r,b=T(vO*.17).a,c=T(vO*.55).r,d=T(vec3(vO.x*.05,an*1.9,rr*.4)).g,hot=uGun.x*exp(min(0.,vO.x)*(k>.5&&k<3.5?.10:.42)),load=uGun.y,soot=uGun.z*exp(min(0.,vO.x)*.075);glow=vec3(0.);bump=0.;
 if(k>3.5&&k<4.5){float w=T(vO*.12+3.).a,e=T(vO*.42).r;col=mix(vec3(.022,.010,.011),vec3(.100,.038,.033),smoothstep(.3,.72,w*.6+a*.4))*(1.-.62*vK.y);col=mix(col,vec3(.16,.105,.078),smoothstep(.62,.78,e)*.25);ro=.30+.35*(1.-w);me=0.;bump=.30*w+.16*e;float v=pow(max(0.,1.-abs(T(vec3(vO.x*.021,an*.62,.3)).r-.5)*26.),2.);col=mix(col,vec3(.05,.008,.016),v*.5);glow=light*load*v*.45*smoothstep(-60.,-26.,vO.x);return;}
 float worn=step(4.5,k),in1=step(.5,k)*step(k,3.5);
 col=mix(vec3(.050,.048,.050),vec3(.115,.108,.104),smoothstep(.3,.7,b*.6+a*.4));col=mix(col,vec3(.34,.32,.30),worn*(.35+.65*smoothstep(.35,.62,c)));
 // blue and straw colours of steel that was hot, then soot
 float t=smoothstep(-24.,-1.,vO.x+6.*(a-.5));col=mix(col,mix(vec3(.13,.085,.045),vec3(.050,.055,.105),smoothstep(.35,.75,t)),.55*t*(1.-worn*.5)*(1.-in1));
 ro=mix(.52,.30,worn)+.22*(b-.5)+.10*(d-.5);me=.88;bump=.018*(c-.5)+.010*(d-.5);
 // seams: the barrel is made of parts
 float s=abs(fract(an*.9549+.5)-.5)/.9549*rr;if(in1<.5&&vO.x<-10.9)col*=mix(.35,1.,smoothstep(.02,.07,s));
 col*=1.-.80*min(1.,soot*(.65+.7*c));ro=mix(ro,.85,min(1.,soot)*.7);me*=1.-.5*min(1.,soot);
 if(in1>.5){float dp=vK.y,coil=step(1.5,k)*step(k,2.5),src=step(2.5,k);col*=.55;col=mix(col,vec3(.20,.115,.055)*(.7+.6*b),coil);ro=mix(ro,.36,coil);
  // the coils take light one after the other, from the deep to the end
  float run=smoothstep(1.08-load*1.15,1.0-load*1.15+.16,dp),fl=.75+.25*sin(uGun.w*31.+dp*17.);glow+=light*load*(run*fl*(coil*.85+(1.-coil)*.30*b*b)+src*(1.6+1.2*load))+light*load*.08*dp;glow+=light*.05*dp*step(.001,load);}
 float h=max(0.,hot*(.30+.45*c+.55*(1.-smoothstep(.30,.62,b)))*(1.-.3*worn)*(in1>.5?1.05:mix(1.25,.55,smoothstep(8.8,12.2,rr))));glow+=vec3(1.,.27*h,.07*h*h)*h*h*1.3;}
`;
