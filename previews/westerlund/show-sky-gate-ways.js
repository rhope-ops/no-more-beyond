// The four gates that show the whole journey (c1, a1, c2, a2 of the element gates). Each one is a machine: every part of it holds, turns or measures the opening. All use voyage() of show-sky-gate-kit.js.
import { THREE, V, rnd, clamp, mix, TAU } from './show-sky-kit.js';
import { DARK, X4, at, after, pulse, alloy, cut, turned, join, many, voyage } from './show-sky-gate-kit.js';

// the light of a far part of the galaxy: a bright band with dust in front of it
const CORE = (n, warm, cold) => `vec4 at(vec3 d){vec3 n=normalize(vec3(${n}));float l=dot(d,n)+.10*(fbm(d*2.4+2.)-.5);float f=fbm(d*3.+1.4*fbm(d*2.+6.)),b=exp(-l*l*22.),w=exp(-l*l*4.);float g=pow(max(-d.z*.92+.1,0.),5.);vec3 c=vec3(.004,.006,.010)+${cold}*w*(.30+.9*smoothstep(.36,.66,f));c+=${warm}*b*(.05+.55*g)*(.2+1.1*f*f);c*=1.-.86*smoothstep(.49,.60,fbm(d*5.+f*2.)+.05*b)*smoothstep(.5,.0,abs(l))*.9;return vec4(c,1.);}`;
const X = V(), Y = V(), Z = V(), p = V(), q = new THREE.Quaternion(), s = V(1, 1, 1), M = new THREE.Matrix4(), AZ = V(0, 0, 1);

// ---------- the way between two gates of c2: a long bent throat. The sky of both ends is folded round its wall, and clouds of light hang in front of it. One screen, one shader: a ray goes along the way until it meets the wall
const BENDS = (S, L, o) => { const e = at(S, 900, 5200) * at(L - S, 700, 5200); o.x = e * (760 * Math.sin(S * .00061 + .6) + 260 * Math.sin(S * .00137)); o.y = e * (520 * Math.sin(S * .00049 + 2.1) + 240 * Math.sin(S * .00118 + 1.)); return o; };
const THROAT = `uniform float uSt,uL,uEn,uTi,uGo;uniform vec4 uQ;uniform vec3 uCa,uCb;
float es(float x){x=clamp(x,0.,1.);return x*x*(3.-2.*x);}
vec2 way(float S){return es((S-900.)/4300.)*es((uL-S-700.)/4500.)*vec2(760.*sin(S*.00061+.6)+260.*sin(S*.00137),520.*sin(S*.00049+2.1)+240.*sin(S*.00118+1.));}
vec2 mid(float w){return way(uSt+w)-uQ.xy-uQ.zw*w;}
// from the wall: less than 0 is inside. The throat is not round: folds go along it and turn
float gap(vec2 q,float w){float S=uSt+w,l=length(q)+1e-4,a=S*.0011,b=S*.0019;vec2 u=q/l,v=vec2(cos(a)*u.x-sin(a)*u.y,sin(a)*u.x+cos(a)*u.y),z=vec2(cos(b)*u.x+sin(b)*u.y,cos(b)*u.y-sin(b)*u.x);return l-430.*(1.+.14*sin(S*.0021)+.06*v.x*(4.*v.x*v.x-3.)+.09*(z.x*z.x-z.y*z.y)+.04*sin(v.y*4.+S*.0043)*v.x)-900.*exp(-max(uEn-w,0.)/260.);}
vec4 throat(vec3 d,float t){vec3 o=cameraPosition;float a=t*.8,fa=-1.,f=-1.,w=0.;bool hit=false;
 for(int i=0;i<38;i++){vec3 P=o+d*t;w=-P.z;if(w>uEn)break;f=gap(P.xy-mid(w),w);if(f>0.){hit=true;break;}a=t;fa=f;t*=1.16;}
 if(!hit){return vec4(w>uEn?0.:-1.);}
 float b=t;for(int i=0;i<4;i++){float m=mix(a,b,clamp(fa/(fa-f),.06,.94));vec3 P=o+d*m;w=-P.z;float g=gap(P.xy-mid(w),w);if(g>0.){b=m;f=g;}else{a=m;fa=g;}}
 t=mix(a,b,fa/(fa-f));vec3 P=o+d*t;w=-P.z;return vec4(normalize(P.xy-mid(w)),w,t);}
float dots(vec2 g,float n,float w){vec2 i=floor(g),f=g-i-.2-.6*vec2(h1(vec3(mod(i.x,n),i.y,7.1)),h1(vec3(mod(i.x,n),i.y,3.7)));float r=h1(vec3(mod(i.x,n),i.y,n));return step(.86,r)*(.12+6.*pow(fract(r*57.3),9.))*exp(-dot(f,f)/(w*w))*min(1.,.0012/(w*w));}
vec3 inside(vec3 d,vec4 h,float px,float go){float S=uSt+h.z,k=S/430.,tw=S*.00016+uTi*.02,cs=cos(tw),sn=sin(tw);vec2 u=mat2(cs,sn,-sn,cs)*h.xy;
 // space itself: the sky of the far end, folded round the wall, and round stars in it
 float fi=.95*sin(k*.31),an=atan(u.y,u.x)/6.2831853+.5,sp=px*h.w/430./6.2831853;vec3 c=textureLod(uE,vec3(u*cos(fi),sin(fi)).xzy,1.).rgb*.9;
 vec3 st=vec3(.8,.9,1.)*(dots(vec2(an,k/6.2831853)*34.,34.,max(.03,sp*34.*1.5))+.6*dots(vec2(an,k/6.2831853)*89.+.5,89.,max(.04,sp*89.*1.5)));
 // clouds of light, two depths
 vec3 p=vec3(u*1.15,k*.50);vec4 q=T(p*.13+vec3(0.,0.,uTi*.008));vec3 r=p+(q.rgb-.5)*1.7;float n=fbm(r*1.5+3.),m=T(r*.23+.6).r,l=T(r*vec3(.9,.9,.7)).g;
 float n2=T(vec3(u*.44,(S+h.w*.10)/430.*.09+.7)+q.bra*.07).r,big=smoothstep(.46,.64,T(vec3(u*.13+.3,k*.045+uTi*.004)).r+.05*u.y),lit=smoothstep(.45,.72,n*.72+m*.28+(l-.5)*.14),deep=smoothstep(.42,.68,n2);
 vec3 A=mix(uCa,uCb,smoothstep(.15,.85,go+(m-.5)*.9)),B=mix(uCb,vec3(1.,.93,.84),.4);float dk=smoothstep(.54,.42,n);c*=1.-.8*dk;
 c+=st*(1.-.9*lit)*(1.-.7*deep);c+=A*deep*.10*(.25+big)+A*lit*(.05+.60*big)+B*lit*lit*lit*big*.70*(.4+l);
 // the light of the far end comes round each bend
 float f=1.-exp(-h.w/4200.);return mix(c*(.35+.65*smoothstep(100.,2200.,h.w)),mix(A,B,.6)*(.30+1.1*m+.9*lit),f*f*.90);}
vec3 paint(vec3 d,vec4 h,float px){vec3 c=vec3(0.);float to=gap((cameraPosition+d*((uEn+cameraPosition.z)/max(-d.z,.01))).xy-mid(uEn),uEn),sky=h.w==0.?1.:h.w<0.?0.:exp(-(uEn-h.z)/700.)*smoothstep(900.,0.,to);if(h.w<0.)c=mix(uCa,uCb,.35+.65*uGo)*.8;else if(h.w>0.)c=inside(d,h,px,uGo);if(sky>.004){float f=1.-exp(-max(uEn,0.)/4200.);float m=T(d*2.7+uTi*.004).r*.6+T(d*7.1+.3).g*.4;vec3 g=mix(mix(uCa,uCb,.3+.7*uGo),vec3(1.,.93,.84),.45)*(.22+.55*smoothstep(.3,.7,m));c=mix(c,mix(look(d,px),g,smoothstep(900.,6000.,uEn)*.85),sky);}return c;}`;
function throat(e) { const { S, B } = e, u = { ...B.u(), uSt: { value: 0 }, uL: { value: 1 }, uEn: { value: 1 }, uTi: { value: 0 }, uGo: { value: 0 }, uQ: { value: new THREE.Vector4() }, uCa: { value: V(.16, .30, .62) }, uCb: { value: V(.92, .56, .30) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 vR;void main(){vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.);vR=transpose(mat3(viewMatrix))*(v.xyz/v.w);gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: `varying vec3 vR;${B.glsl}${THROAT}void main(){vec3 d=normalize(vR);float px=length(fwidth(d));vec4 h=throat(d,40.);vec3 c=paint(d,h,px);
 // a bend has no hard edge: where a ray only touches the inner side of it, the eye sees through
 if(h.w>0.){float t=h.w,m=0.;for(int i=0;i<9;i++){t+=22.+.05*t;vec3 P=cameraPosition+d*t;float g=gap(P.xy-mid(-P.z),-P.z);if(g<0.)break;m=max(m,g);if(m>200.)break;}float k=smoothstep(0.,200.,m);if(k<.995)c=mix(paint(d,throat(d,t),px),c,k);}gl_FragColor=vec4(c,1.);}` })), a = V(), b = V();
  // it is soft everywhere, so it is drawn with half the points in each direction, and then once more over the whole screen
  const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false }), sc = new THREE.Scene(), z = new THREE.Vector2(); sc.add(m); m.frustumCulled = false; const show = new THREE.Mesh(m.geometry, new THREE.ShaderMaterial({ blending: THREE.CustomBlending /* it blends, but it stays behind the ship: a transparent one comes after all solid things */, depthTest: false, depthWrite: false, uniforms: { uP: { value: rt.texture }, uO: { value: 1 } }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: 'uniform sampler2D uP;uniform float uO;varying vec2 vU;void main(){vec2 e=.6/vec2(textureSize(uP,0));gl_FragColor=vec4((texture2D(uP,vU+e).rgb+texture2D(uP,vU-e).rgb+texture2D(uP,vU+vec2(e.x,-e.y)).rgb+texture2D(uP,vU+vec2(-e.x,e.y)).rgb)*.25,uO);}' }));
  show.onBeforeRender = (R, _, cam) => { const was = R.getRenderTarget(), w = was ? was.width : R.getDrawingBufferSize(z).x, h = was ? was.height : z.y, a = Math.ceil(w / 2), b = Math.ceil(h / 2), auto = R.shadowMap.autoUpdate; if (rt.width !== a || rt.height !== b) rt.setSize(a, b); R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.render(sc, cam); R.setRenderTarget(was); R.shadowMap.autoUpdate = auto; };
  S.own({ dispose: () => { rt.dispose(); m.material.dispose(); } }); show.own = true; show.frustumCulled = false; show.renderOrder = -4.5; show.visible = false; S.scene.add(show);
  return { m: show, o: show.material.uniforms.uO, step(t, s, L, end) { BENDS(s, L, a); BENDS(s + 20, L, b).sub(a).divideScalar(20); u.uQ.value.set(a.x, a.y, b.x, b.y); u.uSt.value = s; u.uL.value = L; u.uEn.value = end; u.uTi.value = t; u.uGo.value = s / L; return b; } }; }

// ================================================================ c2
export const needles = ['Two needles', 'Two machines, each one twenty kilometres long. Collars turn, sleeves slide back, eight arms open and hold a ball of another sky. The ship goes in, falls through a bent throat of light, and comes out under a new sun.', (ctx) => {
  const LEN = 20000, r = (y) => 3 + 1330 * Math.pow(Math.max(0, y) / LEN, .86), B = [0, 210, 520, 980, 1700, 2900, 4900, 8300, LEN], T = 21, T2 = 31.5, parts = [], core = [], gears = []; let arms, steel, inner, way;
  return voyage(ctx, { ship: ctx.mine?.ship || ['nmb', 'P', 'ship1'], T, T2, loop: 54, still: 26.2, v: 200, fast: 4300, up: 2.2, down: 1.7, hole: { r: 205 }, wide: (t) => (t < 26 ? pulse(t, 11.5, 16.5, 90, 91) : 1 - at(t, 37, 42.5)),
    A: DARK('vec3(.030,.036,.052)'), a: { sun: V(-.62, .40, .62), sunC: '#f3f4ff' }, B: CORE('.25,.93,.12', 'vec3(.95,.62,.34)', 'vec3(.035,.055,.085)'), sunB: '#ffe6c8', lumB: 4.2, lumA: 6.5,
    b: { sun: V(.62, .40, -.60), key: 'vec3(1.1,.95,.75)', band: 'vec3(.10,.085,.07)', body: 'orb(c,d,vec3(-.80,-.20,1.),.30,vec3(.62,.40,-.60),vec3(.105,.125,.150),vec3(.045,.062,.085),vec3(.10,.17,.28),11.);' },
    cues: '0-54 gatehum .45; 6.8 gateopen 1; 13.2 notch .5 -.1; 14.6 notch .5 .1; 21 pass 1; 31.4 pass 1; 37.4 gateshut .9',
    cams: ctx.mine?.cams || [[0, 'g', [8200, 3000, 21000], [-600, 0, 0], -.46], [5.5, 'g', [2100, 900, 3100], [0, 420, 0], -.40], [9, 'g', [560, 420, 960], [0, 520, 0], -.34], [12.4, 'g', [520, 150, 1000], [0, 190, 0], -.30], [15.4, 'g', [500, 60, 1250], [-20, 30, 100], -.26], [18.2, 's', [105, 46, 330], [-10, 0, -300], -.22], [21, 's', [30, 34, 310], [0, 0, -400], -.12], [24, 's', [0, 28, 300], [0, 0, -500], .05], [28, 's', [-26, -18, 280], [0, 4, -500], .14], [31, 's', [60, 24, 300], [0, 0, -300], 0], [33.6, 's', [300, 40, 40], [0, 0, 20], -.10], [36.4, 's', [170, 26, -330], [-40, -10, 200], -.20], [41, 's', [420, 60, -560], [-120, 0, 500], -.30], [54, 'g', [5200, 1400, -13500], [-1500, 0, 0], -.46]],
    build(e) {
      const { S, gate, small } = e, add = (m) => { gate.add(m); return m; };
      steel = alloy({ even: 1, plate: [1500, 700], joint: .8, cuts: 1, mirror: .35, rough: .28, color: '#828a95', tilt: .008, bevel: .3 }); inner = alloy({ plate: [2600, 1700], cuts: 1, joint: .6, mirror: .9, color: '#aeb6c2', tilt: .005, light: 'e=uW*(.05+0.8*exp(-pow((vO.y-uF.x)/uF.y,2.)))*smoothstep(.35,.5,abs(fract(vO.y/uF.z)-.5));' });
      for (const k of [1, -1]) {
        const c = add(S.mesh(join([[turned((y) => r(y) * .78, () => .05, 0, LEN, 0, TAU, 24, small ? 30 : 60, .5, true), null]].flatMap(([l, x]) => l.map((g) => [g, x]))), inner)); c.scale.y = k; core.push([c, k]);
        // sleeves: three shells that open like the jaws of a chuck
        for (let i = 0; i < B.length - 1; i++) { const L = []; for (let j = 0; j < 3; j++) { const a = j * TAU / 3 + i * .35; for (const g of turned(r, (y) => r(y) * .905, B[i] + (i ? 2 : 0), B[i + 1] - 2, a + .03, a + TAU / 3 - .03, 3, 6 + i, Math.min(9, 1 + i * 1.6))) L.push([g, null, j + i * 3 + (k + 1) * 20]); } const x = add(S.mesh(join(L), steel)); x.scale.y = k; parts.push([x, k, i]);
          // the collar between two sleeves: a toothed ring that drives them
          if (i && i < 7) { const y = B[i], R = r(y) * 1.06 + 2, h = 6 + y * .012, n = 30, G = turned(() => R, () => R * .86, -h / 2, h / 2, 0, TAU, 48, 1, h * .08, true).map((g) => [g, null, i]); for (let j = 0; j < n; j++) { const a = j / n * TAU, w = R * .10; G.push([new THREE.BoxGeometry(R * .05, h * .62, w), new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(R * 1.02, 0, 0)), i + 3]); } const m = add(S.mesh(join(G), steel)); gears.push([m, k, i]); } } }
      // eight arms. Their points stand on the edge of the opening and keep its size
      const blade = cut([[0, -9], [70, -15], [392, 0], [70, 8], [0, 9]], 10, 2); arms = many(S, blade, alloy({ inst: 1, cuts: 0, joint: .5, mirror: .5, rough: .2, color: '#8d95a0', tilt: 0, light: 'e=uW*smoothstep(26.,0.,392.-vU.x)*2.5;' }), 8); gate.add(arms);
      way = throat(e);
    },
    step(e, t) {
      // near gate: opens. Far gate: open when the ship comes out, then it closes. u: 0 shut, 1 open, for a part with the delay d
      const f = e.far, u = (d, l) => (f ? 1 - at(t, 37.5 + (3.5 - d) * .9, 40.5 + (3.5 - d) * .9 + l) : at(t, 6.4 + d, 8.6 + d + l)), w = f ? 1 - at(t, 37, 44) : at(t, 7, 14), gap = 170 + 175 * w, near = !e.far || e.L - e.s < 420; e.gate.visible = near;
      inner.u.uW.value = w; inner.u.uF.value.set(f ? mix(200, 9000, at(t, 33, 41)) : mix(12000, 0, at(t, 6.5, 14.5)), f ? 1500 : 1700, 90, 0); arms.material.u.uW.value = e.k;
      for (const [m, k] of core) m.position.y = k * gap; for (const [m, k, i] of parts) { const a = u(i * .42, .4); m.position.y = k * (gap + a * (.055 * B[i] + 26)); m.rotation.y = (i % 2 ? 1 : -1) * a * TAU / 6; m.scale.x = m.scale.z = 1 + .13 * a * (i < 7 ? 1 : .2); } for (const [m, k, i] of gears) { const a = u(i * .42 - .3, .8); m.position.y = k * (gap + B[i] * (1 + .030 * a) + 12 * a); m.rotation.y = (i % 2 ? -1 : 1) * a * TAU * 1.1; m.scale.x = m.scale.z = 1 + .10 * a; }
      for (let i = 0; i < 8; i++) { const k = i < 4 ? 1 : -1, az = (i % 4 + .5) * TAU / 4, a = mix(.10, 2.548, f ? 1 - at(t, 38.5, 42.5) : at(t, 11.2 + (i % 4) * .22, 15.2 + (i % 4) * .22)), sn = Math.sin(a), cs = Math.cos(a), rh = 25; X.set(Math.cos(az) * sn, k * cs, Math.sin(az) * sn); Y.set(Math.cos(az) * cs, -k * sn, Math.sin(az) * cs); Z.crossVectors(X, Y); M.makeBasis(X, Y, Z); M.setPosition(Math.cos(az) * rh, k * (gap + 150), Math.sin(az) * rh); arms.setMatrixAt(i, M); } arms.instanceMatrix.needsUpdate = true;
      const on = way.m.visible = e.passed && t > T && e.L - e.s > 40; e.S.scene.environmentRotation.set(0, 0, 0); if (!on) return; const left = e.L - e.s; way.o.value = at(left, 40, 1500); /* the sharp sky comes back before the ship is out */ e.domeB.visible = left < 1500; e.gate.visible = left < 420; const k = at(t, T + .2, T + 2.5); e.S.scene.environmentIntensity = mix(e.S.scene.environmentIntensity, 2.4, at(t, T, T + 1.5) * (1 - at(t, T2 - .6, T2 + .8)));
      const b = way.step(t, e.s, e.L, Math.min(left, mix(60, left, k * k * k))); e.S.scene.environmentRotation.set(b.y * .8 * e.fast, -b.x * .8 * e.fast, e.s * .0004 * e.fast);
    } });
}];

// ================================================================ c1
// Twelve wedges that touch along their edges. When each one slides along the edge of the next one, a hole with twelve sides opens in the middle and no gap opens anywhere else
export const aperture = ['The aperture', 'A disc four kilometres wide, made of twelve wedges. They slide along each other and open a hole that just fits the ship. Behind it stands the next disc, and the next. Each one opens at the last moment.', (ctx) => {
  const n = 12, A = TAU / n, R = 1640, OPEN = 172, T = 20, T2 = 30.5, STEP = 1700, DISCS = 13, vert = Array.from({ length: n }, (_, k) => (k + 1) * A); let wedges, rims, m1;
  return voyage(ctx, { ship: ['gfd', 'A', 'ship1'], T, T2, loop: 52, still: 16.4, v: 200, fast: 9000, wide: (t) => (t < 25 ? at(t, 9.6, 14.6) : 1 - at(t, 37, 41)), lumA: 5.4, lumB: 4.6,
    A: DARK('vec3(.034,.030,.036)'), a: { sun: V(-.70, .52, .50), r: 2300, sunC: '#f4efe6' }, B: CORE('-.55,.80,.20', 'vec3(.40,.62,.72)', 'vec3(.050,.040,.034)'), sunB: '#fff0dc',
    b: { sun: V(.80, .50, .26), body: 'orb(c,d,vec3(-.62,.16,1.),.25,vec3(.80,.50,.26),vec3(.30,.20,.13),vec3(.17,.095,.06),vec3(.30,.20,.12),10.);' },
    hole: { geo: new THREE.CircleGeometry(1, n), fit: (m, k) => m.scale.set(OPEN * k + .01, OPEN * k + .01, 1) }, cues: '0-52 gatehum .4; 9.4 gateopen .9; 20 pass 1; 22.8 notch .5; 23.9 notch .5; 25 notch .5; 26.1 notch .5; 27.2 notch .5; 30.5 pass 1; 37 gateshut 1',
    cams: [[0, 'g', [4300, 1500, 8200], [-300, 0, 0], .10], [6, 'g', [1500, 480, 3300], [-60, 0, 0], .06], [10.5, 'g', [330, 210, 980], [0, 0, 0], .02], [14, 'g', [250, 120, 1150], [20, 0, 0], 0], [17.4, 's', [92, 66, 470], [0, 0, -400], 0], [20, 's', [26, 44, 440], [0, 0, -600]], [23, 's', [0, 36, 420], [0, 0, -700], -.05], [28, 's', [-24, 26, 400], [0, 0, -700], .05], [31.4, 's', [44, 40, 420], [0, 0, -400], 0], [33.8, 's', [470, 80, 90], [0, 0, 10], .05], [37, 's', [250, 50, -560], [-60, 0, 300], .10], [41, 's', [640, 120, -900], [-160, 0, 700], .10], [52, 'g', [3300, 1200, -9600], [-900, 0, 0], .10]],
    build(e) {
      const { S, small } = e, D = DISCS + 1, wedge = cut([[0, 0], [R, 0], [Math.cos(A / 2) * R * 1.02, Math.sin(A / 2) * R * 1.02], [Math.cos(A) * R, Math.sin(A) * R]], 44, 3);
      m1 = alloy({ inst: 1, even: 1, plate: [2300, 900], cuts: 0, joint: 1.1, mirror: .3, rough: .24, color: '#767e89', fine: 150, fineU: 'vec2(length(vU),atan(vU.y,vU.x)*900.)', tilt: .006, bevel: .3, env: 1.2, light: 'e=uW*smoothstep(7.,0.,min(abs(vU.y),abs(vU.x*.5-vU.y*.8660254)))*smoothstep(900.,60.,length(vU))*.8;' }); wedges = many(S, wedge, m1, D * n);
      // the housing: the wedges slide into it. Its outer face slopes back like a blade
      const ring = [[34, 70], [-70, -34]].flatMap(([a, b]) => turned((y) => 2030 - Math.abs(y) * 1.5, () => 1430, a, b, 0, TAU, 72, 1, 5)), back = turned((y) => 2060 - Math.abs(y) * .5, () => 1960, -34, 34, 0, TAU, 72, 1, 3), side = new THREE.Matrix4().makeRotationX(Math.PI / 2); rims = many(S, join([...ring, ...back].map((g, i) => [g, side, i])), alloy({ inst: 1, even: 1, plate: [1060, 1300], cuts: 0, joint: 1.6, mirror: .2, rough: .32, color: '#6c747f', fine: 240, fineU: 'vec2(length(vU),atan(vU.y,vU.x)*1718.873)', tilt: .004, bevel: .3 }), D); if (small) rims.castShadow = false; },
    step(e, t) {
      const on = t > T - 9 && t < T2 + 1.5, first = Math.max(1, Math.floor((e.s - 900) / STEP)), last = Math.floor(e.L / STEP + 1e-6) - 1, near = !(e.passed && e.fast > .5 && Math.abs(e.z) > 9000); m1.u.uW.value = .25 + .75 * e.fast;
      for (let d = 0; d <= DISCS; d++) { const own = d === 0, no = first + d - 1, z = own ? e.z : e.s - no * STEP - e.L % STEP, ok = own ? near : e.passed && on && no <= last, k = own ? e.k : at(-z, 5200, 2300) + at(z, 200, 900) * 0, spin = (own ? 0 : (last + 1 - no) * .26); q.setFromAxisAngle(AZ, spin); rims.part(d, own ? 0 : no); rims.setMatrixAt(d, X4.compose(p.set(0, 0, z), q, s.setScalar(ok ? 1 : 0)));
        for (let i = 0; i < n; i++) { const a = vert[i] + spin, r = OPEN * k; q.setFromAxisAngle(AZ, a - A / 2 + Math.PI / 2 ); wedges.part(d * n + i, (own ? 0 : no) * n + i); wedges.setMatrixAt(d * n + i, X4.compose(p.set(Math.cos(a) * r, Math.sin(a) * r, z), q, s)); } } s.setScalar(1); wedges.instanceMatrix.needsUpdate = rims.instanceMatrix.needsUpdate = true;
    } });
}];

// ================================================================ a1
// Frame inside frame: each one is a seventh smaller than the last one, and the way through never gets narrow. The ship gets smaller with them, and nobody on board feels it
export const corridor = ['The corridor', 'Each frame stands inside the last one, and each one is smaller. They turn until their edges are in line. The ship flies in, and the way never gets narrow. A probe counted forty-four frames. The next probe counted them from the other end.', (ctx) => {
  const Q = .865, LN = -Math.log(Q), N = 44, NOW = 30, RAD = 1000, SIDES = 5, T = 19, T2 = 30; let fr, m1;
  const pent = new THREE.CircleGeometry(RAD / Math.cos(Math.PI / SIDES), SIDES, -Math.PI / 2);
  return voyage(ctx, { ship: ['jsn', 'A', 'ship1'], T, T2, loop: 52, still: 14.8, v: 220, fast: 7600, wide: (t) => (t < 25 ? at(t, 8, 14) : 1 - at(t, 37, 42)), lumA: 5.6, lumB: 5.2,
    A: DARK('vec3(.036,.028,.044)'), a: { sun: V(.62, .52, .62), r: 2400, sunC: '#f1ecfa' }, B: CORE('.70,.66,-.10', 'vec3(.72,.44,.50)', 'vec3(.040,.036,.062)'), sunB: '#f4ecff',
    b: { sun: V(-.62, .46, -.42), body: 'orb(c,d,vec3(.74,-.10,1.),.22,vec3(-.62,.46,-.42),vec3(.20,.17,.20),vec3(.10,.085,.12),vec3(.26,.18,.34),6.);' },
    hole: { geo: pent, fit() {} }, cues: '0-52 gatehum2 .4; 5.4 gateopen2 .9; 19 pass .9; 22 pass .4; 24.4 pass .4; 26.8 pass .4; 30 pass 1; 37 gateshut .8',
    cams: [[0, 'g', [3300, 1500, 5600], [0, 0, -600], -.12], [6, 'g', [1500, 700, 3300], [0, 0, -700], -.08], [11.5, 'g', [620, 260, 2500], [0, 0, -900], -.04], [15.4, 's', [150, 70, 520], [0, 0, -500], 0], [19, 's', [40, 40, 400], [0, 0, -700]], [23, 's', [0, 34, 380], [0, 0, -700], .06], [27.5, 's', [20, -16, 380], [0, 0, -700], -.06], [30.6, 's', [40, 34, 400], [0, 0, -500], 0], [33.6, 's', [540, 80, 60], [0, 0, 10], -.05], [36.8, 's', [290, 50, -560], [30, 0, 260], -.10], [41, 's', [760, 200, -1200], [160, 0, 900], -.12], [52, 'g', [2700, 1100, -7600], [500, 0, 900], -.12]],
    build(e) {
      // a bar is a wedge: a sharp edge looks into the passage, the broad back takes the load
      const L = [], half = RAD * Math.tan(Math.PI / SIDES), w = 210, out = half * (RAD + w) / RAD, bar = (z) => { const P = [[-half, RAD, 0], [half, RAD, 0], [out, RAD + w, z], [-out, RAD + w, z], [out, RAD + w, -z], [-out, RAD + w, -z]].map((x) => V(...x)), F = [[0, 1, 2, 3], [1, 0, 5, 4], [3, 2, 4, 5]], pos = []; for (const [a, b, c, d] of F) for (const j of [a, b, c, a, c, d]) pos.push(...P[j].toArray()); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };
      for (let i = 0; i < SIDES; i++) L.push([bar(95), new THREE.Matrix4().makeRotationZ(i * TAU / SIDES), i]); m1 = alloy({ inst: 1, even: 1, plate: [3000, 900], cuts: 0, joint: 1.4, mirror: .3, rough: .22, color: '#7b7d88', tilt: .004, bevel: .3, env: 1.3, fine: 150, fineU: 'vA' }); fr = many(e.S, join(L), m1, NOW); },
    step(e, t) {
      const D0 = e.L / (N * LN), n0 = t < T ? 0 : t > T2 ? N : e.s / e.L * N, z0 = t < T || t > T2 ? e.z : 0, open = e.far ? 1 : 0, first = Math.max(0, Math.floor(n0) - (t < T ? 0 : t > T2 - 1.5 ? 17 : 5));
      e.toB.scale.setScalar(1); e.toA.scale.setScalar(1);
      for (let i = 0; i < NOW; i++) { const n = first + i, x = n - n0, k = Math.pow(Q, x), ok = n <= N && k < 14, lock = t < T ? at(t, 5.6 + n * .17, 8.2 + n * .17) : 1, shut = open * at(t, 36.5 + (N - n) * .16, 39.5 + (N - n) * .16), a = (n * .21) * (1 - lock) + .05 * Math.max(0, x - 7) * lock * (1 - open * at(t, T2 - 1, T2 + 1)) + (N - n) * .21 * shut; q.setFromAxisAngle(AZ, a); fr.part(i, n); fr.setMatrixAt(i, X4.compose(p.set(0, 0, z0 - D0 * (1 - k)), q, s.setScalar(ok ? k : 0))); } s.setScalar(1); fr.instanceMatrix.needsUpdate = true;
    } });
}];

// ================================================================ a2
// Two combs of blades. Shut, they lie on each other and make one line. Awake, they spread like the feathers of a wing, and the line gets a width
export const slit = ['The cut', 'One black line, seven kilometres high and as thin as a knife. Blades spread from it on both sides, and the line opens. The ship flies in between two walls of blades that move apart in front of it.', (ctx) => {
  const H = 3500, NB = 92, FAR = 11, NF = 34, W = 150, T = 20, T2 = 30.5, STEP = 1150; let bl, m1; const lens = new THREE.Shape(); for (let i = 0; i <= 40; i++) { const y = i / 20 - 1; lens[i ? 'lineTo' : 'moveTo'](Math.sqrt(Math.max(0, 1 - y * y)), y); } for (let i = 39; i > 0; i--) { const y = i / 20 - 1; lens.lineTo(-Math.sqrt(1 - y * y), y); }
  return voyage(ctx, { ship: ['exu', 'P', 'role1'], T, T2, loop: 52, still: 16.8, v: 200, fast: 7000, wide: (t) => (t < 25 ? at(t, 8, 14.5) : 1 - at(t, 36.5, 41.5)), lumA: 5.6, lumB: 5,
    A: DARK('vec3(.044,.030,.034)'), a: { sun: V(-.66, .36, .66), r: 2600, sunC: '#fbf1ee' }, B: CORE('.95,.10,.25', 'vec3(.55,.42,.85)', 'vec3(.030,.046,.060)'), sunB: '#ece8ff',
    b: { sun: V(.70, .42, -.35), body: 'orb(c,d,vec3(-.70,-.24,1.),.24,vec3(.70,.42,-.35),vec3(.16,.19,.18),vec3(.07,.10,.11),vec3(.14,.26,.30),7.);' },
    hole: { geo: new THREE.ShapeGeometry(lens), fit: (m, k) => m.scale.set(W * 1.16 * k + .01, H * (.02 + .98 * Math.min(1, k * 1.4)), 1) }, cues: '0-52 gatehum2 .4; 7.6 gateopen2 1; 20 pass 1; 23.4 pass .4 -.2; 25.6 pass .4 .2; 30.5 pass 1; 36.5 gateshut .9',
    cams: [[0, 'g', [4200, 900, 9800], [0, 0, 0], .16], [6, 'g', [1500, 260, 3900], [0, 200, 0], .12], [11, 'g', [560, 120, 1700], [0, 80, 0], .06], [14.6, 'g', [340, 60, 1650], [0, 20, 200], .03], [17.6, 's', [110, 60, 470], [0, 0, -400], 0], [20, 's', [30, 40, 430], [0, 0, -600]], [23, 's', [0, 40, 410], [0, 30, -700], -.05], [28, 's', [10, 24, 400], [0, 10, -700], .06], [31.4, 's', [30, 40, 410], [0, 0, -400], 0], [34, 's', [430, 70, 70], [0, 0, 10], .06], [37, 's', [240, 50, -520], [-60, 0, 300], .10], [41, 's', [640, 130, -900], [-160, 0, 700], .12], [52, 'g', [3000, 900, -9800], [-900, 0, 0], .16]],
    build(e) { const blade = cut([[0, -30], [120, -34], [980, -5], [1040, 0], [980, 5], [120, 34], [0, 30]], 13, 2.5); m1 = alloy({ inst: 1, even: 1, plate: [1300, 300], cuts: 0, joint: .7, mirror: .3, rough: .2, color: '#6d727d', fine: 60, tilt: .01, bevel: .3, env: 1.35, light: 'e=uW*smoothstep(9.,0.,vU.x)*.75;' }); bl = many(e.S, blade, m1, NB * 2 + FAR * NF * 2); },
    step(e, t) {
      let j = 0; const near = !(e.passed && e.fast > .5 && Math.abs(e.z) > 9000), on = e.passed && t < T2 + 1.5, first = Math.max(1, Math.floor((e.s - 900) / STEP)), last = Math.floor(e.L / STEP + 1e-6) - 1; m1.u.uW.value = .15 + .85 * e.k;
      // one comb: at z, with n blades on a side. k(y): how far it is open there
      const comb = (z, n, ok, f, gap, no = 0) => { const j0 = j, st = 2 * H / n; for (const sx of [1, -1]) for (let i = 0; i < n; i++) { const y = -H + (i + .5) * st, h = y / H, k = f(Math.abs(h)), up = h < 0 ? -1 : 1, a = mix(1.49, .04 + 1.12 * Math.abs(h), k), c = Math.cos(a), sn = Math.sin(a) * up; X.set(sx * c, sn, 0); Y.set(-sn * sx, c, 0).multiplyScalar(sx); Z.crossVectors(X, Y); if (Z.z < 0) { Y.negate(); Z.negate(); } M.makeBasis(X, Y, Z); if (!ok) M.makeScale(0, 0, 0); M.setPosition(sx * (gap * k * Math.sqrt(1 - h * h) + 4), y, z + (i % 8 - 3.5) * 17 * (sx > 0 ? 1 : 1) + (sx > 0 ? 0 : 8.5)); bl.part(j, no * 2 * NB + j - j0); bl.setMatrixAt(j++, M); } };
      const kk = (h) => (e.far ? 1 - at(t, 36.5 + (1 - h) * 3, 39.5 + (1 - h) * 3) : at(t, 7.6 + h * 3.6, 11 + h * 3.6)); comb(e.z, NB, near, kk, W);
      for (let d = 0; d < FAR; d++) { const no = first + d, z = e.s - no * STEP - e.L % STEP, k = .25 + .75 * at(-z, 7000, 1800); comb(z, NF, on && no <= last, () => k, W * 1.25, no); } bl.instanceMatrix.needsUpdate = true;
    } });
}];
