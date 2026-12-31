// Explosions in a vacuum. No ball of smoke and no round bubble: a flash, a hot core with depth, then gas and dust that fly straight out as fingers, get thin and go dark. One shader draws all of them.
// The eye ray takes 24 steps through each volume. The heat, the dark dust in front of it and the sun give the depth. It is drawn in the pane (fx-pane.js) at half size with the depth of the scene, so hull and debris stand in it.
import { THREE, V, HEAT, NOISE, OVER, SAFE, volume } from './fx-core.js';
import { COVER } from './fx-gas.js';
import { TILE_F, TILE_V } from './fx-tiles.js';
import { DEPTH } from './fx-pane.js';
import { Nova, DITHER, SHARE } from './fx-nova.js'; // the end of a ship: a body for each maker, at full size

const VERT = `attribute vec4 iO,iD,iR,iG;varying vec3 vR;flat varying vec4 gO,gD,gR,gG;${COVER}void main(){gO=iO;gD=iD;gR=iR;gG=iG;vR=vec3(0.);gl_Position=iO.w<=0.?vec4(0.,0.,9.,1.):cover(iO.xyz,iO.w,position.xy,vR);}`;
// iO: middle, outer radius now. iD: main direction (its length: how uneven), seed. iR: age 0 to 1, heat now, amount of gas, amount of dust. iG: tint, ring of the shell
const FRAG = `varying vec3 vR;flat varying vec4 gO,gD,gR,gG;uniform vec3 uEye,uSun,uSunC;${DEPTH}${NOISE}${HEAT}
void main(){vec3 d=normalize(vR),o=(uEye-gO.xyz)/gO.w;float b=dot(o,d),q=b*b-dot(o,o)+1.;if(q<0.)discard;q=sqrt(q);float t0=max(0.,-b-q),t1=min(-b+q,wall(d)/gO.w);if(t1<=t0)discard;float N=max(9.,floor(24.*uQ)),dt=(t1-t0)/N,ij=(mod(gl_FragCoord.x,2.)<1.?(mod(gl_FragCoord.y,2.)<1.?.125:.625):(mod(gl_FragCoord.y,2.)<1.?.875:.375)),sd=gD.w,A=gR.x,al=0.;vec3 s=vec3(0.);float ph=.25+1.3*pow(max(0.,.5+.5*dot(d,uSun)),5.),un=length(gD.xyz),in_=mix(.008,1.,smoothstep(.6,2.1,length(o)));
 for(float i=0.;i<N;i++){float t=t0+(i+ij)*dt;vec3 p=o+d*t;float r=length(p)+1e-4;if(r>1.)continue;vec3 n=p/r;
  // fingers: long along the way out, thin across. Near the middle the gas still turns over
  float y=1.-A;vec4 wq=T(p*(.26+.22*y)+sd*3.);n=normalize(p+(wq.gra-.55)*(.16+.55*r));vec3 u=n*.40+sd;float big=T(u*.62+.21).r,rid=T(u+p*.05*y).a,fin=T(u*2.9+p*.16+.4).a,c=wq.r,c2=T(n*.55+p*(.22+.45*y)+sd+vec3(0.,rid*.16,0.)).g;
  float sp=smoothstep(.62,.93,rid*.5+fin*.5),F=.26+.42*smoothstep(.36,.66,big*.8+fin*.14+un*.16*dot(n,gD.xyz)/(un+1e-3))+.60*sp,x=r/min(F,1.);if(x>1.)continue;
  float st=smoothstep(.52,.86,rid*.42+fin*.58),cl=smoothstep(.41,.64,c*.42+c2*.42+fin*.12)*(.35+.9*st),core=exp(-x*x*(3.5+7.*A))*(.10+2.*cl*cl),sh=exp(-sq((x-.80)/(.10+.08*c)))*(.08+1.7*st*st)*gG.w,ray=(1.-x)*st*st*2.*smoothstep(.0,.2,x),e=smoothstep(1.,.8,x);
  e*=in_;if(t0<=0.)e*=smoothstep(.02,.6,t);float g=(core*1.5+sh*.55+ray*(.5+.6*A))*e*gR.z,du=(smoothstep(.62,.40,c2)*(1.-x)*1.8+st*ray*.9)*e*gR.w;
  float Tq=gR.y*(1.15-.68*x)*(.46+1.08*cl*(.6+.8*c2))+.35*sh*gR.y*.3;float k=(g*.75+du)*dt*3.2;if(k<1e-4)continue;
  vec3 L=min(heat(Tq),vec3(5.6,4.4,3.3)*mix(1.,.42,smoothstep(.02,.24,A)))*gG.rgb*g*1.7*dt*3.2/(k+1e-4)*(1.-exp(-k))+uSunC*ph*vec3(.40,.34,.30)*(1.-exp(-k))*(.45+.9*(c2-.2));k=1.-exp(-k);s+=(1.-al)*L;al+=(1.-al)*k;if(al>.98)break;}
 gl_FragColor=vec4(s,al*.9);${SAFE}}`;

// the same body, point for point in the full picture and with as many steps as the picture can pay for (fx-nova.js): the end of a ship of the Reach
// ROOM: the ball around the fire is that much larger, so its round wall no longer cuts the fire off at one side
const ROOM = '1.22', FULL = `flat varying float vN;${TILE_F}${FRAG.replace('max(9.,floor(24.*uQ))', 'vN').replace(/ij=\(mod\(.*?\.375\)\)/, `ij=${DITHER}`).replace('void main()', 'vec4 look()').replace('gl_FragCoord.xy*uK', 'SCR(uK)').replace('wall(d)/gO.w', 'front(wall(d)/gO.w,t0,-b+q)').replaceAll('discard', 'return vec4(0.)').replace(/gl_FragColor=vec4\(s,al\*\.9\);[\s\S]*$/, `return vec4(s*(4.+6.*smoothstep(.05,.3,gR.x))*(1.+3.*exp(-9.*max(0.,dot(o,o)-b*b))*(1.-smoothstep(.12,.55,gR.x))),al*.9);}${SHARE}`).replace('vec3 p=o+d*t;float r=length(p)+1e-4;if(r>1.)continue;', `vec3 p=(o+d*t)*${ROOM};float r=length(p)+1e-4;if(r>${ROOM})continue;`).replace('r/min(F,1.)', `r/min(F,${ROOM})`).replaceAll('dt*3.2', `dt*3.2*${ROOM}`)}`;
const FULL_V = VERT.replace('void main(){', `uniform vec3 uEye;${TILE_V}flat varying float vN;void main(){vN=iX.w;gA=iA;vS=vec4(0.);vK=position.xy;`).replace(':cover(', ':iA.z>0.?tile(iO,position.xy,vR):cover(');
const LIVE = 14, MANY = 256 /* asked for in one picture: the bodies of fx-nova.js have their own places */, WHITE = [1, 1, 1];
export class Blasts {
  constructor(pane, sun) {
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.A = {}; for (const k of ['iO', 'iD', 'iR', 'iG']) g.setAttribute(k, this.A[k] = new THREE.InstancedBufferAttribute(new Float32Array(LIVE * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0;
    this.u = { ...pane.share, uSun: { value: V(0, 1, 0) }, uSunC: { value: V(1, 1, 1) }, uN: { value: volume() } }; this.sun = sun; this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...OVER, depthTest: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG })); this.m.frustumCulled = false; this.m.renderOrder = 8; pane.gas.add(this.m); this.nova = new Nova(pane, sun, { vert: FULL_V, frag: FULL });
    this.l = Array.from({ length: LIVE }, () => ({ on: false, p: V(), v: V(), d: V(), c: V() })); this.k = 0; this.im = []; this.ni = 0; this.clock = { value: 0 };
  }
  get w() { return this.clock.value; }
  // r: radius of the damage. grow: how many r the gas reaches. life: seconds until the last glow ends
  spawn(p, r, { v, d, heat = 2.9, grow = 4.2, life = 3.2, dust = 1, gas = 1, shell = 1, pace = 1.6, cool = 1, tint = [1, 1, 1] } = {}) { let o = this.l.find((q) => !q.on); if (!o) { o = this.l[0]; for (const q of this.l) if (q.r * (1 - (this.w - q.at) / q.life) < o.r * (1 - (this.w - o.at) / o.life)) o = q; } o.on = true; o.at = this.w; o.p.copy(p); v ? o.v.copy(v) : o.v.set(0, 0, 0); d ? o.d.copy(d) : o.d.set(0, 0, 0); o.c.set(...tint); Object.assign(o, { r, heat, grow, life, dust, gas, shell, pace, cool, slow: Math.min(1.3, Math.pow(20 / r, .35)), seed: (this.k = (this.k + .283) % 1) }); return o; }
  // for films that are a pure function of time: draws one blast of age a in this picture only. Call fresh() before each picture
  fresh() { this.ni = 0; }
  // o.form: the end of a ship, by its maker (FORMS in fx-nova.js)
  now(p, r, a, o) { if (r > o.most) r = o.most; if (o.form && o.form !== 'mma') { this.nova.now(p, r, a, o); return; } const life = o.life ?? 3; if (a < 0 || a > life || this.ni >= MANY) return; const q = this.im[this.ni] ??= { p: V(), v: V(), d: V(), c: V() }; this.ni++; q.form = o.form || null; q.a = a; q.p.copy(p); if (o.d) q.d.copy(o.d); else q.d.set(0, 0, 0); q.c.set(...(o.tint || WHITE)); q.r = r; q.heat = o.heat ?? 2.7; q.grow = o.grow ?? 4.2; q.life = life; q.dust = o.dust ?? 1; q.gas = o.gas ?? 1; q.shell = o.shell ?? 1; q.pace = o.pace ?? 1.6; q.cool = o.cool ?? 1; q.slow = Math.min(1.3, Math.pow(20 / r, .35)); q.seed = ((o.seed || 1) * .283) % 1; }
  step(w, lamps) { let n = 0; const A = this.A, { nova } = this; if (lamps) for (let i = 0; i < nova.n; i++) { const q = nova.l[i], a = q.a, r = q.s.R / 3, c = q.F.mid; lamps.want(q.p, r * r * (620 * Math.exp(-a * 11) + 120 * Math.exp(-a * 1.5) + 34 * Math.exp(-a * .6)) * (1 - q.s.t), .4 + .6 * c[0], .4 + .6 * c[1], .4 + .6 * c[2]); } if (this.sun) { this.u.uSun.value.copy(this.sun.position).sub(this.sun.target.position).normalize(); const c = this.sun.color, k = this.sun.intensity * .13; this.u.uSunC.value.set(c.r * k, c.g * k, c.b * k); }
    for (let i = 0; i < LIVE + this.ni; i++) { const o = i < LIVE ? this.l[i] : this.im[i - LIVE]; if (i < LIVE ? !o.on : n >= LIVE && !o.form) continue; const a = i < LIVE ? w - o.at : o.a, t = a / o.life; if (t > 1 || a < 0) { o.on = false; continue; } const b = a * o.slow, R = o.r * (.45 + (o.grow - .45) * (.72 * (1 - Math.exp(-b * o.pace)) + .28 * t)), T = .62 + (o.heat - .62) * (.66 * Math.exp(-b * o.cool * 4.2) + .34 * Math.exp(-b * o.cool * .8)), fade = Math.min(1, (1 - t) * 2.2), col = 1 / (1 + .32 * (R / o.r) ** 2);
      const x = o.p.x + o.v.x * a, y = o.p.y + o.v.y * a, z = o.p.z + o.v.z * a; const ex = 1 / (1 + .7 * (o.r / 60) ** 1.5), gas = 6.5 * o.gas * col * fade, dust = 1.3 * o.dust * col * fade * Math.min(1, a * 3); if (i >= LIVE && o.form) nova.give(x, y, z, R * ROOM, a, o.r * o.grow * ROOM, { iO: [x, y, z, R * ROOM], iD: [o.d.x, o.d.y, o.d.z, o.seed], iR: [t, T, gas, dust], iG: [o.c.x * ex, o.c.y * ex, o.c.z * ex, o.shell] }); else { A.iO.setXYZW(n, x, y, z, R); A.iD.setXYZW(n, o.d.x, o.d.y, o.d.z, o.seed); A.iR.setXYZW(n, t, T, gas, dust); A.iG.setXYZW(n, o.c.x * ex, o.c.y * ex, o.c.z * ex, o.shell); n++; }
      if (lamps) { P.set(x, y, z); const k = o.r * o.r * (620 * Math.exp(-a * 11) + 120 * Math.exp(-a * 1.5) + 34 * Math.exp(-a * .6)) * (1 - t); lamps.want(P, k * o.gas, 1 * o.c.x, (.5 + .4 * Math.exp(-a * 2)) * o.c.y, (.2 + .6 * Math.exp(-a * 3)) * o.c.z); } }
    this.g.instanceCount = n; this.m.visible = n > 0; if (n) for (const x of Object.values(A)) x.needsUpdate = true; nova.step(); }
  clear() { for (const o of this.l) o.on = false; this.k = 0; }
  free() { this.nova.free(); this.m.removeFromParent(); this.g.dispose(); this.m.material.dispose(); }
}
const P = V();
