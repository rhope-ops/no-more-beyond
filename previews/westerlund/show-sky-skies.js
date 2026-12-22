// Nine skies. Each place in the system has its own: the same cluster and the same dust, seen from another side.
import { THREE, V, col, stage, orbit, stars, suns, planet, rnd, ease, volume, NOISE, TAU } from './show-sky-kit.js';
const DUST = 'float w1(vec3 d,float k){vec3 q=d*k;return fbm(q+1.6*vec3(fbm(q*.7+3.),fbm(q*.7+8.),fbm(q*.7+13.)));}';
const quadAt = (S, dir, size, frag, u, order) => { // a flat patch of sky with its own shader, always behind the ships
  const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uN: { value: volume() }, uT: { value: 0 }, ...u }, vertexShader: 'varying vec2 vU;void main(){vU=(uv-.5)*2.;gl_Position=projectionMatrix*vec4((viewMatrix*vec4((modelMatrix*vec4(position,1.)).xyz,0.)).xyz,1.);}', fragmentShader: `varying vec2 vU;uniform float uT;${NOISE}${frag}` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.own = true; q.position.copy(dir).multiplyScalar(5e4); q.scale.setScalar(5e4 * size); q.lookAt(0, 0, 0); q.renderOrder = order; q.frustumCulled = false; S.scene.add(q); q.u = m.uniforms; return q; };
const film = (S, o, loop, still, step) => ({ scene: S.scene, cam: S.cam, loop, still, step, drag: o.drag, zoom: o.zoom, dispose: S.free });
const CL = V(-.72, .22, -.66).normalize();

export const sky = {
  id: 'sky', group: 'world', name: 'Sky', brief: 'Westerlund 1 is a young star cluster behind heavy dust. Each place has its own sky, so you always know where you are.',
  versions: {
    c1: ['Seen from outside', 'The whole cluster fits behind your thumb. Between you and it there is only dust.', async (ctx) => {
      const S = stage(ctx, { fov: 34 }), C = V(-.35, .02, -1).normalize(), o = orbit(S);
      S.sky(`${DUST}uniform vec3 uC;vec4 at(vec3 d){float a=w1(d,2.4),b=w1(d+3.,5.2);float l=dot(d,normalize(vec3(.22,.95,.12)));float band=exp(-l*l*9.);vec3 c=vec3(.0035,.0045,.007);c+=band*vec3(.060,.034,.020)*smoothstep(.36,.62,a);float s=max(dot(d,uC),0.);float g=pow(s,60.)*.5+pow(s,700.)*2.2;vec3 gl=mix(vec3(1.,.42,.16),vec3(.72,.85,1.),smoothstep(.1,1.2,g));float dk=smoothstep(.44,.58,a*.55+b*.45+.10*band);c+=gl*g*mix(1.,.05,dk);c+=vec3(.16,.055,.02)*pow(s,9.)*(1.-dk)*.8;c*=1.-.75*dk*band;return vec4(c,1.);}`, { uC: { value: C } });
      S.pts(stars({ cluster: [C, .34, .085], n: 5200, seed: 3, gain: .9 })); S.sun(C, '#ffe3c4', 2.6, 160); S.sun(V(.5, -.2, .8), '#5a78a8', .35);
      const s = await S.ship('spc', 'B', 'ship1', V(), V(-.6, .1, -.9)); return film(S, o, 60, 14, (t) => { s.burn(.7, t); o.set(V(-38 + t * 1.2, 22, -30 - t * 1.6), .28 + t * .004, .10, 640); });
    }],
    l1: ['High noon', 'Inside the cluster. A hundred suns, no night, and no place to hide a fleet.', async (ctx) => {
      const S = stage(ctx, { fov: 32, env: 1.4 }), o = orbit(S), r = rnd(12), L = [], main = V(-.5, .34, -.8).normalize();
      S.sky(`${DUST}uniform vec3 uC;vec4 at(vec3 d){float a=w1(d,1.7),b=w1(d+5.,4.4);float s=max(dot(d,uC),0.);vec3 c=mix(vec3(.020,.034,.066),vec3(.10,.125,.16),smoothstep(.40,.66,a));c+=vec3(.40,.52,.75)*pow(s,4.)*.35;float r=sq(smoothstep(.6,.97,rg(d*8.+a*3.)));c+=vec3(.42,.50,.62)*r*.30*(.3+sq(s));c*=.25+1.25*smoothstep(.34,.62,b);c+=vec3(.42,.17,.07)*smoothstep(.54,.68,a)*smoothstep(.48,.66,b)*.35;return vec4(c,1.);}`, { uC: { value: main } });
      L.push([main, '#dfeaff', 16, 760], [V(.42, .20, -.9), '#fff1dc', 7, 420], [V(-.95, .05, -.3), '#cfe0ff', 8, 420], [V(.1, .62, -.8), '#ffd0a0', 3.6, 300]); for (let i = 0; i < 150; i++) { const v = V(r() * 2 - 1, r() * 1.3 - .6, r() * 2 - 1).normalize().lerp(main, r() * .7), k = Math.pow(r(), 3); L.push([v, ['#cfe0ff', '#e8f0ff', '#ffe2c0', '#ffb98a'][Math.floor(r() * 4)], .9 + 6 * k, 70 + 330 * k]); }
      S.pts(suns(L)); S.pts(stars({ n: 1800, seed: 5, gain: 1.3 })); S.sun(main, '#e6efff', 4.6, 900); S.sun(V(.42, .2, -.9), '#ffe6c4', 1.9); S.sun(V(-.9, .1, .3), '#bcd2ff', 1.5);
      const a = await S.ship('exu', 'A', 'ship3', V(), V(1, 0, -.35)), b = await S.ship('exu', 'A', 'ship2', V(420, 230, -1500), V(1, 0, -.35)), c = await S.ship('exu', 'A', 'ship1', V(-900, -120, -1500), V(1, 0, -.35)); return film(S, o, 60, 10, (t) => { a.burn(1, t); b.burn(1, t); c.burn(1, t); o.set(V(120, 0, 0), .42 - t * .005, -.10 + t * .0012, 2700); });
    }],
    a1: ['The gap', 'Something without light stands between you and the stars. It is wider than it was.', async (ctx) => {
      const S = stage(ctx, { fov: 36 }), o = orbit(S), G = V(.16, .16, -1).normalize();
      S.sky(`${DUST}vec4 at(vec3 d){float a=w1(d,2.1),b=w1(d+7.,6.);float l=dot(d,normalize(vec3(.5,.84,-.15)));float band=exp(-l*l*7.);vec3 c=vec3(.004,.006,.010)+band*mix(vec3(.050,.040,.036),vec3(.020,.030,.048),smoothstep(.4,.6,b))*(.3+1.2*smoothstep(.35,.62,a));c*=1.-.85*smoothstep(.47,.60,w1(d+3.,3.4))*band;return vec4(c,1.);}`);
      S.pts(stars({ n: 15000, seed: 21, cluster: [V(-.6, .5, -.8).normalize(), .1, .25], gain: 1.5 })); S.sun(V(-.7, .5, .3), '#dfe9ff', 4.5, 300); S.sun(V(.4, -.3, .5), '#8f7f9f', .3);
      // the edge is not round and not straight: three long arcs that do not agree. Light bends a little at the edge
      const g = quadAt(S, G, .95, `uniform float uK;float sd(vec2 p){p*=mat2(.94,-.34,.34,.94);float a=length(p-vec2(.62*uK+.18,.1))-(.78+.30*uK),b=length(p+vec2(.66,.06))-(.80+.26*uK),c=length(p-vec2(-.1,1.35))-(1.55+.28*uK);return max(max(a,b),c);}void main(){float s=sd(vU),e=.0016;float in_=smoothstep(e,-e,s);float rim=exp(-max(s,0.)*220.),wide=exp(-max(s,0.)*22.);float st=T(vec3(vU*1.3,.2)).r;vec3 c=(vec3(.75,.85,1.)*rim*(.02+.9*smoothstep(.42,.68,st))+vec3(.10,.13,.20)*wide*.10)*(1.-in_);gl_FragColor=vec4(c,max(in_,wide*.55));}`, { uK: { value: 0 } }, -1.4);
      const s = await S.ship('jsn', 'B', 'ship1', V(), V(.3, .1, -1)); return film(S, o, 50, 26, (t) => { s.burn(.25, t); g.u.uK.value = ease(t / 48) * .8; o.set(V(-52, -34, -40), -.10 + t * .002, .10, 620); });
    }],
    c2: ['Behind the dust', 'Most of this sky is a wall. The cluster is on the other side, and only its edges burn.', async (ctx) => {
      const S = stage(ctx, { fov: 36 }), C = V(.30, .22, -1).normalize(), o = orbit(S);
      const F = `float dn(vec3 d){vec3 q=vec3(d.x*1.15,d.y*.85,d.z*1.15);float a=fbm(q*2.1+1.8*vec3(fbm(q*1.7),fbm(q*1.7+5.),fbm(q*1.7+9.)));return a+.11*(fbm(d*9.+a*4.)-.5)+.05*(fbm(d*31.)-.5);}`;
      S.sky(`${F}uniform vec3 uC;vec4 at(vec3 d){float x=dn(d);vec3 to=normalize(uC-d*dot(uC,d));float e=(x-dn(normalize(d+to*.035)))*8.;float s=max(dot(d,uC),0.);float wall=smoothstep(.40,.53,x);vec3 back=vec3(.95,.44,.17)*(pow(s,4.)*.34+pow(s,40.)*1.5)+vec3(.022,.016,.018)+vec3(.8,.9,1.)*pow(s,600.)*2.;vec3 f=vec3(.010,.0065,.005)+vec3(.85,.34,.11)*clamp(e,0.,1.5)*(.08+.95*pow(s,3.))*.95*smoothstep(.62,.45,x);f+=vec3(.05,.022,.012)*smoothstep(.62,.45,x)*sq(s);return vec4(mix(back,f,wall),1.);}`, { uC: { value: C } });
      S.pts(stars({ n: 700, seed: 8, tint: [1, .45, .2], gain: .8 })); S.sun(C, '#ffb27a', 3.4, 420); S.sun(V(-.5, .2, .8), '#6a5a60', .35);
      const s = await S.ship('nmb', 'B', 'ship2', V(), V(.75, .02, -.7)); return film(S, o, 60, 18, (t) => { s.burn(.5, t); o.set(V(-92, 34, -40), -.16 + t * .0045, .05, 760); });
    }],
    l2: ['Shock front', 'A dead star’s wind meets the dust and makes a wall of light. The Federation parades in front of it.', async (ctx) => {
      const S = stage(ctx, { fov: 34 }), C = V(.62, -.42, -1).normalize(), o = orbit(S);
      S.sky(`${DUST}uniform vec3 uC;float sh(float a,float r,float w){float x=(a-r)/w;return x>0.?exp(-x*5.):exp(x*1.1);}vec4 at(vec3 d){float a=acos(clamp(dot(d,uC),-1.,1.));float n=w1(d,2.),m=w1(d+4.,6.5),r=rg(d*7.+n*2.),r2=rg(d*17.+m*2.);a+=(n-.5)*.42+(m-.5)*.10;vec3 c=vec3(.006,.008,.013)+vec3(.012,.015,.026)*smoothstep(.4,.62,n);float f=sq(smoothstep(.62,.95,r))*1.1+sq(smoothstep(.62,.95,r2))*.9+.35*sq(smoothstep(.6,.95,rg(d*41.+m*3.)));float s1=sh(a,.86,.10),s2=sh(a,.62,.09),s3=sh(a,1.12,.05);c+=vec3(.12,.52,.62)*s1*(.10+1.25*f);c+=vec3(1.,.36,.12)*s2*(.05+.75*f*m*2.);c+=vec3(.75,.26,.16)*s3*(.02+.5*f*smoothstep(.45,.6,n));c+=vec3(.10,.16,.26)*exp(-a*a*4.)*.32;c*=.62+.7*smoothstep(.3,.6,m);return vec4(c*.75,1.);}`, { uC: { value: C } });
      S.pts(stars({ n: 4200, seed: 31 })); S.pts(suns([[C, '#cfe4ff', 9, 330]])); S.sun(V(.35, .5, -.35), '#d8ecff', 4.2, 1500); S.sun(V(-.6, .1, .7), '#c98a5a', .8);
      const w = V(1, .02, .12), a = await S.ship('gfd', 'A', 'ship3', V(0, 0, 0), w), b = await S.ship('gfd', 'A', 'ship1', V(-1350, 90, 260), w), c = await S.ship('gfd', 'A', 'ship2', V(1650, -60, -420), w), e = await S.ship('gfd', 'A', 'ship1', V(300, 420, 700), w); return film(S, o, 60, 12, (t) => { for (const x of [a, b, c, e]) x.burn(1, t); o.set(V(-300 + t * 9, 160, 0), .02 + t * .003, .07, 4300); });
    }],
    a2: ['Neven', 'The star Neven is 20 kilometres wide and heavier than a sun. It turns once in ten seconds. Its magnetic pole does not lie on the axis, so the beam goes round like the lamp of a lighthouse.', async (ctx) => {
      const S = stage(ctx, { fov: 34 }), N = V(-.24, .10, -1).normalize(), o = orbit(S);
      S.sky(`${DUST}uniform vec3 uC;vec4 at(vec3 d){float a=w1(d,2.3),b=w1(d+2.,7.);float s=max(dot(d,uC),0.);vec3 c=vec3(.004,.005,.010)+vec3(.010,.015,.034)*smoothstep(.42,.66,a);float ang=acos(s);float wisps=(sq(smoothstep(.66,.97,rg(d*7.+a*3.)))+.6*sq(smoothstep(.66,.97,rg(d*19.+b*3.))))*exp(-ang*3.4);c+=vec3(.16,.26,.62)*wisps*.8;c+=vec3(.34,.10,.09)*sq(smoothstep(.62,.96,rg(d*11.+b*2.)))*exp(-sq((ang-.62+(a-.5)*.7)*6.))*.7;return vec4(c,1.);}`, { uC: { value: N } });
      S.pts(stars({ n: 4200, seed: 44, hide: (v) => v.angleTo(N) < .035 }));
      const q = quadAt(S, N, .75, `uniform float uP;uniform vec3 uM;void main(){vec2 p=vU;float r=length(p);vec2 q=mat2(.86,-.5,.5,.86)*p;float t=length(vec2(q.x,q.y*3.4));float an=atan(q.y*3.4,q.x);vec3 c=vec3(0.);float w=T(vec3(an*.35,t*1.2-uT*.004,.3)).r;
 // the weak wind of an old, slow star: one ring in the plane of its equator. No jets
 for(int i=0;i<2;i++){float R=.15+.13*float(i);c+=vec3(.22,.42,1.)*exp(-sq((t-R)*22.))*(.13-.05*float(i))*smoothstep(.34,.66,w)*(1.2+cos(an));}c+=vec3(.16,.30,.9)*exp(-t*7.)*.14;
 // two beams from the magnetic poles. uM: the magnetic axis now (x, y on the picture, z to the eye). You see them only where they cross dust
 float du=.35+1.3*T(vec3(p*1.7,uT*.003)).r;for(int k=0;k<2;k++){vec3 m=k==0?uM:-uM;float L=length(m.xy)+1e-4;vec2 e=m.xy/L;float x=dot(p,e),y=abs(p.x*e.y-p.y*e.x),wd=.004+x*(.05+.10*max(m.z,0.))/max(L,.30);float in_=smoothstep(0.,.02,x)*exp(-sq(y/wd))*exp(-x*2.2/max(L,.25));c+=vec3(.55,.72,1.)*in_*du*(.30+.75*max(m.z,0.));}
 c+=vec3(.72,.85,1.)*(exp(-r*r*26000.)*60.+exp(-r*70.)*(1.2+4.6*uP)+exp(-r*12.)*(.05+.30*uP));c*=smoothstep(1.,.75,r);gl_FragColor=vec4(c,0.);}`, { uP: { value: 0 }, uM: { value: V() } }, -1.3);
      // the spin axis lies 17 degrees out of the picture. The magnetic axis has an angle of 68 degrees to it, so one pole looks at you once in each turn
      const TILT = 1.19, AX = V(-.5 * .956, .86 * .956, .294).normalize(), E1 = V(0, 0, 1).addScaledVector(AX, -AX.z).normalize(), E2 = V().crossVectors(AX, E1), M = V();
      const l = S.sun(N, '#b9d0ff', 3, 420); S.sun(V(.6, .1, .7), '#7a4a56', .4); const s = await S.ship('nmb', 'A', 'ship2', V(), V(.55, .05, -.8)); return film(S, o, 60, 20.2, (t) => { q.u.uT.value = t; M.copy(AX).multiplyScalar(Math.cos(TILT)).addScaledVector(E1, Math.sin(TILT) * Math.cos(t * TAU / 10)).addScaledVector(E2, Math.sin(TILT) * Math.sin(t * TAU / 10)); q.u.uM.value.copy(M); const p = Math.exp(-((1 - Math.max(0, M.z)) * 34)); q.u.uP.value = p; l.intensity = 2.6 + 3.4 * p; s.burn(.2, t); o.set(V(-20, 22, -30), .06 + t * .003, .06, 620); });
    }],
    c3: ['The empty quarter', 'No cluster and no cloud, only the whole galaxy from the side. One small post keeps a lamp on, and the next one is nine days away.', async (ctx) => {
      const S = stage(ctx, { fov: 30, env: 3 }), o = orbit(S);
      S.sky(`${DUST}vec4 at(vec3 d){float a=w1(d,3.1);float l=dot(d,normalize(vec3(-.30,.93,.14)))+.13+.10*dot(d,vec3(.8,0.,.5));float f=fbm(d*7.+.8*fbm(d*5.+6.)),core=pow(max(dot(d,normalize(vec3(.52,.10,-.85))),0.),7.),wd=mix(210.,80.,core),band=exp(-l*l*wd),halo=exp(-l*l*3.4);vec3 c=vec3(.0040,.0050,.0080)+vec3(.008,.009,.014)*halo*(.4+a);c+=band*mix(vec3(.032,.037,.058),vec3(.150,.108,.070),core)*(.55+.6*smoothstep(.34,.66,f))*(.55+.75*core);float lane=smoothstep(.47,.60,fbm(d*vec3(9.,16.,9.)+f*1.2)*.75+w1(d+3.,9.)*.25)*exp(-l*l*wd*3.);c*=1.-.90*lane;c+=vec3(.30,.09,.12)*band*sq(smoothstep(.66,.80,fbm(d*17.)))*.5*(1.-lane);return vec4(c,1.);}`);
      { // the light of the band is made of real points: far stars, most of them near the plane of the galaxy
        const r = rnd(91), N = V(-.30, .93, .14).normalize(), K = V(.52, .10, -.85).normalize(), sh = V(.08, 0, .05); S.pts(stars({ n: ctx.small ? 30000 : 170000, seed: 65, gain: .62, hide: (v) => { const l = v.dot(N) + .13 + v.dot(sh), k = Math.max(v.dot(K), 0) ** 7; return r() > Math.exp(-l * l * (190 - 110 * k)) * (.35 + .65 * k); } })); }
      S.pts(stars({ n: 9000, seed: 64, gain: 1.6 })); S.pts(suns([[V(.62, .33, -.9), '#ffd9b0', 1.1, 120]])); S.sun(V(.75, .4, .45), '#ffe6cc', 9, 500); S.sun(V(-.7, -.2, .5), '#7f96c4', 2.2);
      const s = await S.ship('spc', 'A', 'station1', V(), V(.9, 0, .4)), c = await S.ship('spc', 'A', 'craft1', V(), V(-1, 0, -.4)); return film(S, o, 60, 22, (t) => { s.step?.(t); c.g.position.set(420 - t * 4.6, -30, 150 - t * 1.5); c.burn(t < 40 ? .5 : 0, t); o.set(V(150, 50, 0), -.2 + t * .0035, .05, 960); });
    }],
    l3: ['The red giant', 'Westerlund 1-26 is wider than the orbit of Jupiter. In front of it, a capital ship is a splinter.', async (ctx) => {
      const S = stage(ctx, { calm: true, fov: 34, near: 2 }), D = V(.28, .10, -1).normalize(), o = orbit(S, { max: 2 });
      S.sky(`${DUST}uniform vec3 uC;vec4 at(vec3 d){float a=w1(d,1.9),b=w1(d+6.,5.5);float s=max(dot(d,uC),0.),g=acos(s);vec3 c=vec3(.012,.005,.004);c+=vec3(.70,.12,.025)*exp(-max(g-.42,0.)*2.6)*(.06+.55*smoothstep(.38,.66,a)*smoothstep(.3,.6,b));c+=vec3(.9,.30,.08)*exp(-sq((g-.85+(a-.5)*.6)*8.))*smoothstep(.62,.86,rg(d*8.+b*2.))*.30;c*=1.-.7*smoothstep(.52,.66,b);return vec4(c,1.);}`, { uC: { value: D } });
      S.pts(stars({ n: 1600, seed: 71, tint: [1, .6, .4] }));
      planet(S, { at: D.clone().multiplyScalar(1e5), R: 4.05e4, sun: D, lum: 0, atm: 0, bump: 0, map: 'vec4 at(vec3 d){return vec4(0.,0.,0.,.5);}', glow: `vec4 at(vec3 d){vec3 q=d+.10*(vec3(fbm(d*5.),fbm(d*5.+4.),fbm(d*5.+8.))-.5);float big=fbm(q*2.6),c=0.;float a=9.,b=9.;vec3 p=q*9.,i=floor(p);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=i+vec3(x,y,z);vec3 r=g+vec3(h1(g),h1(g+3.1),h1(g+7.7))-p;float e=dot(r,r);if(e<a){b=a;a=e;}else if(e<b)b=e;}float cell=smoothstep(-.1,.75,sqrt(b)-sqrt(a)+(T(q*7.).r-.5)*.5);float f=T(q*4.7).r*.6+T(q*17.).g*.4;float h=.30+.26*cell*(.4+1.2*(f-.2))+2.3*(big-.47)+.5*(f-.5);vec3 c3=mix(vec3(.26,.018,.004),vec3(2.0,.42,.07),smoothstep(.15,.85,h));c3+=vec3(1.5,.75,.25)*smoothstep(.72,1.15,h);return vec4(c3*.62,0.);}`, head: '', surf: 'float lm=max(dot(n,-d),0.);g*=.22+.95*pow(lm,.55);g+=vec3(.55,.05,.008)*pow(1.-lm,5.)*.4;' });
      S.sun(D, '#ff7a3c', 7, 1500); S.sun(V(-.5, .4, .7), '#5f6f94', .8);
      const w = V(1, 0, -.12), a = await S.ship('jsn', 'B', 'ship3', V(0, 0, 0), w), b = await S.ship('jsn', 'B', 'ship1', V(-1300, 260, -600), w); return film(S, o, 60, 15, (t) => { for (const x of [a, b]) x.burn(.8, t); o.set(V(60 + t * 6, 260, 0), -.30 + t * .0035, .015, 3500); });
    }],
    a3: ['Nerves', 'The shell of a star that died nine thousand years ago. Each thread is as long as a light year, and all of them still move away from one point.', async (ctx) => {
      const S = stage(ctx, { fov: 36 }), o = orbit(S);
      S.sky(`${DUST}
 // thin sheets of gas. A sheet that you see from its edge is a sharp thread; behind the thread the light goes out slowly, on one side only
 vec2 veil(vec3 d,float k,float s,float w){vec3 p=vec3(dot(d,vec3(.80,.36,.48)),dot(d,vec3(-.60,.48,.64))*.36,dot(d,vec3(0.,-.80,.60)))*k*1.25+s;p+=.85*(vec3(fbm(p*.8),fbm(p*.8+4.1),fbm(p*.8+8.3))-.5);float n=fbm(p*1.15)*.90+fbm(p*4.1)*.10,x=n-.5;return vec2(exp(-abs(x)*w),exp(-max(x,0.)*13.)*smoothstep(-.004,.012,x));}
 vec4 at(vec3 d){float big=w1(d,1.5),dens=smoothstep(.36,.66,big);vec3 c=vec3(.0040,.0034,.0070)+vec3(.020,.012,.034)*dens;
 for(int i=0;i<5;i++){float f=float(i),k=1.15+f*.62;vec2 v=veil(d,k,f*7.3+2.,190.-f*18.);float e=dens*smoothstep(.40,.62,fbm(d*2.3+f*3.1)),near=1.-f*.15;vec3 hot=mix(vec3(.62,.60,1.25),vec3(1.05,.34,.48),smoothstep(.44,.60,fbm(d*3.1+f*5.)));c+=hot*v.x*e*near*.85+hot*vec3(.55,.42,.85)*v.y*e*near*.105*(.45+1.1*fbm(d*14.+f));}
 float ds=smoothstep(.52,.64,w1(d+5.,3.4)*.8+fbm(d*13.)*.2);c*=1.-.78*ds*dens;c+=vec3(.12,.07,.13)*dens*smoothstep(.56,.74,fbm(d*5.+2.))*.35;return vec4(c,1.);}`);
      S.pts(stars({ n: 1500, seed: 90, gain: .7 })); S.sun(V(-.4, .55, -.6), '#c9b4ff', 2.7, 520); S.sun(V(.5, -.2, .7), '#6a4a80', .7);
      const s = await S.ship('xft', 'B', 'ship2', V(), V(.7, .15, -.7)), c = await S.ship('spc', 'A', 'craft1', V(-330, -95, 210), V(1, .1, -.6)); return film(S, o, 60, 20, (t) => { c.burn(.4, t); c.g.position.set(-330 + t * 1.4, -95, 210 - t * .8); o.set(V(-60, 10, 0), .5 - t * .004, .04, 1150); });
    }],
  },
};
