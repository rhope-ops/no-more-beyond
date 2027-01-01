// WebGL cinematic stage for the non-combat beats of the opening mission:
//   - gate:     Demiurge Gate near Mercury; joint expeditionary fleet folds together, player lags late.
//   - fold:     Colossal XFT (xftAship4) folds away into a massive tearing lensing wake.
//   - glimpse:  Brief, silent, unexplained glimpse of the Demi homeworld ring inside the wake -> blackout.
//   - wake:     Web Audio dual-pulse bridge comms hail beep.
// Uses only Three.js 0.187.0 (via importmap) and the existing ship models (game-models.js).
import * as THREE from 'three';
import { ship as loadShip } from './game-models.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / Math.max(1e-6, b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, k) => a + (b - a) * k;

// Deterministic dual-pulse bridge comms hail beep (no external MP3 needed, zero click/pop).
export function playWakeBeep() {
  const C = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!C) return false;
  try {
    const ctx = new C({ latencyHint: 'interactive' });
    const now = ctx.currentTime + 0.04;
    const out = ctx.createGain();
    out.gain.value = 0.16;
    out.connect(ctx.destination);
    for (const [offset, dur, hz] of [[0, 0.11, 880], [0.22, 0.14, 880]]) {
      const t0 = now + offset;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(1, t0 + 0.012);
      g.gain.setValueAtTime(1, t0 + dur - 0.025);
      g.gain.linearRampToValueAtTime(0, t0 + dur);
      const o1 = ctx.createOscillator();
      o1.type = 'sine';
      o1.frequency.setValueAtTime(hz, t0);
      const o2 = ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.setValueAtTime(hz * 2, t0);
      const g2 = ctx.createGain();
      g2.gain.value = 0.08;
      o1.connect(g);
      o2.connect(g2).connect(g);
      g.connect(out);
      o1.start(t0);
      o2.start(t0);
      o1.stop(t0 + dur + 0.02);
      o2.stop(t0 + dur + 0.02);
    }
    setTimeout(() => ctx.close?.().catch?.(() => {}), 900);
    return true;
  } catch {
    return false;
  }
}

const NOISE_GLSL = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n3(p);p=p*2.03+vec3(13.1,7.7,4.3);a*=.5;}return v;}
`;

// Sunlit cratered Mercury sphere shader with seamless 3x3x3 Voronoi crater lookup (zero tile seams).
function makeMercury() {
  const geo = new THREE.SphereGeometry(4300, 72, 56);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uSun: { value: V(0.76, 0.24, -0.60).normalize() },
    },
    vertexShader: `varying vec3 vN, vP; void main(){ vN = normalize(normalMatrix * normal); vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `
      uniform vec3 uSun;
      varying vec3 vN, vP;
      ${NOISE_GLSL}
      float craters(vec3 p, float sc){
        vec3 g = p * sc, baseId = floor(g), f0 = fract(g);
        float acc = 0.;
        for (int z = -1; z <= 1; z++)
        for (int y = -1; y <= 1; y++)
        for (int x = -1; x <= 1; x++) {
          vec3 off = vec3(float(x), float(y), float(z));
          vec3 id = baseId + off;
          float h = h31(id + 7.1);
          if (h < .45) continue;
          vec3 cen = off + vec3(h31(id+1.3), h31(id+2.7), h31(id+4.1)) * .7 + .15;
          float d = length(f0 - cen);
          float r = .14 + .24 * fract(h * 11.7);
          float bowl = smoothstep(r, r * .28, d) * -.30;
          float rim = exp(-pow((d - r) / (r * .20), 2.)) * .20;
          acc += bowl + rim;
        }
        return acc;
      }
      void main(){
        vec3 p = vP;
        float base = fbm(p * 3.2);
        float fine = fbm(p * 15.0);
        float micro = n3(p * 42.0);
        float cr = craters(p, 4.2) * .72 + craters(p, 9.8) * .48 + craters(p, 21.0) * .24;
        float h = base * .50 + fine * .24 + micro * .12 + cr * .52;
        vec3 maria = vec3(.14, .13, .125);
        vec3 highland = vec3(.47, .43, .39);
        vec3 albedo = mix(maria, highland, smoothstep(.20, .84, h));
        albedo *= .86 + .28 * fine;
        vec3 n = normalize(vN);
        // Slope-relief bump normal from crater/height gradient
        vec3 dp = normalize(vec3(dFdx(h), dFdy(h), 0.08));
        n = normalize(n - vec3(dp.x * 2.8, dp.y * 2.8, 0.0));
        float ndl = dot(n, normalize(uSun));
        float lit = smoothstep(-.05, .20, ndl);
        float diff = max(ndl, 0.) * clamp(0.88 + 0.45 * cr, 0.35, 1.45);
        vec3 col = albedo * (vec3(1.24, 1.11, .96) * diff * 1.55 + vec3(.012, .016, .024) * (1. - lit));
        // Subtle sunlit horizon scattering glow on very grazing terminator edge
        float limb = pow(1. - max(dot(normalize(vN), vec3(0., 0., 1.)), 0.), 4.5);
        col += vec3(.52, .45, .36) * limb * max(ndl + .15, 0.) * .18;
        gl_FragColor = vec4(col, 1.);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

// Monumental dark brushed-alloy Demiurge Gate ring with deep chamfered arcs and thin lit seams.
// No chunky bright blocks — built from layered concentric structural shells and hairline energy rings.
function makeDemiurgeGate() {
  const g = new THREE.Group();
  const R = 640;
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0x7a8596,
    metalness: 0.68,
    roughness: 0.34,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x3b4454,
    metalness: 0.72,
    roughness: 0.30,
  });
  const seamMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.55, 0.76, 1.28),
    transparent: true,
    opacity: 0.78,
  });

  // Main thick sculpted ring shell (high smoothness, metallic depth)
  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(R, 38, 20, 96), alloyMat);
  coreRing.scale.set(1, 1, 1.9);
  g.add(coreRing);

  // Two dark recessed outer collar flanges framing the aperture throat
  for (const zOff of [-58, 58]) {
    const flange = new THREE.Mesh(new THREE.TorusGeometry(R + 34, 18, 14, 96), darkMat);
    flange.position.z = zOff;
    g.add(flange);
  }

  // Thin hairline luminous inner seam rings (two whisper-thin arcs)
  for (const zOff of [-22, 22]) {
    const seam = new THREE.Mesh(new THREE.TorusGeometry(R - 39, 1.9, 8, 128), seamMat);
    seam.position.z = zOff;
    g.add(seam);
  }

  // 18 radial structural keel buttresses flush along outer hull (no protruding toy blocks)
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(28, 16, 138), darkMat);
    rib.position.set(Math.cos(a) * (R + 42), Math.sin(a) * (R + 42), 0);
    rib.rotation.z = a;
    g.add(rib);
  }

  // Deep swirling lensing aperture shader inside the throat
  const apMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uT: { value: 0 },
      uOpen: { value: 1 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `
      uniform float uT, uOpen;
      varying vec2 vUv;
      ${NOISE_GLSL}
      void main(){
        float r = length(vUv);
        if (r > 1.0) discard;
        float rim = exp(-pow((r - .94) / .055, 2.));
        float innerRim = exp(-pow((r - .86) / .035, 2.)) * .55;
        float ang = atan(vUv.y, vUv.x);
        float swirl = fbm(vec3(vUv * 3.8 + vec2(cos(ang + uT * .18), sin(ang + uT * .18)) * .4, uT * .22));
        float streaks = pow(.5 + .5 * sin(ang * 14. + r * 12. - uT * 1.8 + swirl * 3.5), 4.) * smoothstep(.25, .92, r);
        float core = exp(-r * r * 3.1) * (.22 + .36 * swirl);
        vec3 deep = vec3(.14, .28, .85);
        vec3 edge = vec3(.58, .72, 1.35);
        vec3 vio = vec3(.56, .34, 1.25);
        vec3 col = mix(deep, vio, swirl * .65) + edge * (innerRim + streaks * .45);
        float a = (core + rim * .92 + innerRim * .55 + streaks * .25) * uOpen;
        gl_FragColor = vec4(col * a * 1.35, clamp(a, 0., 1.));
      }
    `,
  });
  const ap = new THREE.Mesh(new THREE.CircleGeometry(R - 36, 96), apMat);
  g.add(ap);
  g.userData.apMat = apMat;
  return g;
}

// Soft fading additive engine exhaust plume attached to a ship stern (bright at nozzle, tapering to 0).
function addPlume(shipGroup, colorHex = 0x8cc8ff, len = 140, radius = 12) {
  const geo = new THREE.ConeGeometry(radius, len, 14, 1, true);
  // Tip at -len/2 (far astern), wide base at +len/2 (at the engine bell) -> translate so bell sits at x=0
  geo.rotateZ(Math.PI / 2);
  geo.translate(-len * 0.5, 0, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uCol: { value: new THREE.Color(colorHex) } },
    vertexShader: `varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uCol; varying vec2 vUv; varying vec3 vN, vV; void main(){ float along = pow(1. - vUv.y, 2.0) * smoothstep(0.0, 0.08, vUv.y); float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.3); float core = pow(1. - vUv.y, 4.0) * edge; float f = along * edge; gl_FragColor = vec4((uCol * 1.45 + vec3(1.0) * core * 1.4) * f, clamp(f * 0.85, 0., 1.)); }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(-56, 0, 0);
  shipGroup.add(m);
  return m;
}

// Starfield background with subtle solar corona & dust.
function makeStarfield(seed = 17, sunDir = V(0.75, 0.25, -0.6).normalize()) {
  const N = 2800;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < N; i++) {
    const z = rnd() * 2 - 1;
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(1 - z * z);
    const d = 14000 + rnd() * 12000;
    pos[i * 3] = Math.cos(a) * r * d;
    pos[i * 3 + 1] = z * d;
    pos[i * 3 + 2] = Math.sin(a) * r * d;
    const b = 0.25 + 0.75 * Math.pow(rnd(), 3.0);
    const warm = rnd();
    col[i * 3] = b * (0.85 + 0.25 * warm);
    col[i * 3 + 1] = b * (0.88 + 0.08 * warm);
    col[i * 3 + 2] = b * (1.05 - 0.2 * warm);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size: 2.0, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.94, depthWrite: false });
  const grp = new THREE.Group();
  grp.add(new THREE.Points(geo, mat));

  const sunGeo = new THREE.PlaneGeometry(5800, 5800);
  const sunMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 vUv; void main(){ float r = length(vUv); float g = exp(-r * 6.5) * .62 + exp(-r * 22.) * 1.35; gl_FragColor = vec4(vec3(1., .92, .76) * g, g); }`,
  });
  const sunM = new THREE.Mesh(sunGeo, sunMat);
  sunM.position.copy(sunDir).multiplyScalar(15000);
  sunM.lookAt(0, 0, 0);
  grp.add(sunM);
  return grp;
}

// Fast, breathtaking GLSL Demi homeworld ring inside the tearing gravitational fold wake.
// Inspired directly by the settled ring design (ring-demis.js: living world encircled by a vast inhabited band).
function makeWakeGlimpseQuad() {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uT: { value: 0 },
      uOpen: { value: 0 },   // 0..1 tear aperture opening
      uWorld: { value: 0 },  // 0..1 Demi homeworld visibility inside the wake
      uBlack: { value: 0 },  // 0..1 fade to unconsciousness
      uAspect: { value: 16 / 9 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `
      uniform float uT, uOpen, uWorld, uBlack, uAspect;
      varying vec2 vUv;
      ${NOISE_GLSL}
      float fbm3(vec3 p){float v=0.,a=.5;for(int i=0;i<3;i++){v+=a*n3(p);p=p*2.03+vec3(13.1,7.7,4.3);a*=.5;}return v;}

      vec3 demiHomeworld(vec2 p, float t){
        float bgN = fbm3(vec3(p * 2.6, 1.4));
        vec3 space = vec3(.012, .016, .032) + vec3(.055, .078, .14) * smoothstep(.42, .85, bgN);
        vec2 cell = floor(p * 85.);
        vec2 loc = fract(p * 85.) - .5;
        float sh = h31(vec3(cell, 3.7));
        if (sh > .88) {
          float d = length(loc - (vec2(h31(vec3(cell,1.)),h31(vec3(cell,2.)))-.5)*.6);
          space += vec3(.9, .95, 1.05) * exp(-d * 18.) * (sh - .88) * 14.;
        }

        vec3 ro = vec3(0., 0.56, 3.65);
        vec3 rd = normalize(vec3(p.x * 1.05, p.y * 1.05 - 0.14, -1.75));
        vec3 L = normalize(vec3(-0.62, 0.44, 0.65));

        float tilt = 0.22 + 0.015 * sin(t * 0.25);
        float cs = cos(tilt), sn = sin(tilt);
        mat3 rot = mat3(1., 0., 0., 0., cs, -sn, 0., sn, cs);
        vec3 rro = rot * ro;
        vec3 rrd = rot * rd;
        vec3 rL = rot * L;

        float RR = 1.48, WD = 0.17;
        float A = dot(rrd.xz, rrd.xz);
        float B = dot(rro.xz, rrd.xz);
        float C = dot(rro.xz, rro.xz) - RR * RR;
        float disc = B * B - A * C;
        float tRingBack = 1e9, tRingFront = 1e9;
        if (disc > 0.) {
          float sq = sqrt(disc);
          float tf = (-B - sq) / A;
          float tb = (-B + sq) / A;
          if (tf > 0. && abs(rro.y + rrd.y * tf) < WD) tRingFront = tf;
          if (tb > 0. && abs(rro.y + rrd.y * tb) < WD) tRingBack = tb;
        }

        float pr = 0.86;
        float bp = dot(rro, rrd);
        float cp = dot(rro, rro) - pr * pr;
        float hp = bp * bp - cp;
        float tPlanet = 1e9;
        if (hp > 0. && bp < 0.) tPlanet = -bp - sqrt(hp);

        vec3 col = space;

        // Far inside face of the Demi ring (living continents + oceans + terraced walls)
        if (tRingBack < 1e8 && tRingBack < tPlanet) {
          vec3 q = rro + rrd * tRingBack;
          vec3 n = normalize(vec3(-q.x, 0., -q.z));
          float ang = atan(q.z, q.x);
          float v = q.y / WD;
          float lf = fbm3(vec3(cos(ang)*3.2, sin(ang)*3.2, v * 2.2 + 2.1)) + (n3(vec3(cos(ang)*14., sin(ang)*14., v * 9.)) - .5) * .16;
          float sea = smoothstep(.52, .46, lf);
          vec3 land = mix(vec3(.06, .16, .06), vec3(.31, .27, .18), smoothstep(.52, .78, lf));
          vec3 ocean = vec3(.025, .13, .28);
          float cl = smoothstep(.54, .74, fbm3(vec3(cos(ang)*5. + t*.01, sin(ang)*5., v * 3.4)));
          vec3 alb = mix(mix(land, ocean, sea), vec3(.84, .88, .92), cl * .72);
          float shadB = dot(q, rL);
          float shad = shadB > 0. ? 1. : smoothstep(pr * .97, pr * 1.04, length(q - rL * shadB));
          float ndl = max(dot(n, rL), 0.) * shad;
          float edgeWall = smoothstep(.78, .96, abs(v));
          alb = mix(alb, vec3(.24, .22, .19) * (.70 + .30 * sin(ang * 160.)), edgeWall * .85);
          col = alb * (vec3(1.24, 1.12, .96) * ndl + vec3(.06, .10, .18)) + vec3(.14, .29, .58) * (.15 + .26 * ndl) * (1. - edgeWall);
        }

        // Central living world with crisp high-frequency micro-detail and subtle natural ocean glint
        if (tPlanet < 1e8) {
          vec3 q = rro + rrd * tPlanet;
          vec3 n = normalize(q);
          float lf = fbm3(n * 3.4 + vec3(1.4, -0.5, 2.3)) + (n3(n * 19.) - .5) * .16 + (n3(n * 44.) - .5) * .07;
          float sea = smoothstep(.51, .47, lf);
          vec3 land = mix(vec3(.07, .17, .06), vec3(.33, .28, .20), smoothstep(.51, .82, lf));
          land = mix(land, vec3(.78, .82, .87), smoothstep(.68, .84, abs(n.y) + lf * .25));
          vec3 ocean = mix(vec3(.010, .055, .16), vec3(.035, .18, .32), smoothstep(.1, .48, lf));
          float cl = smoothstep(.52, .78, fbm3(n * 5.6 + vec3(t * .012, 0., 1.8)) + (n3(n * 23.) - .5) * .20);
          vec3 alb = mix(mix(land, ocean, sea), vec3(.84, .88, .92), cl * .76);
          float ndl = max(dot(n, rL), 0.);
          float mu = max(dot(n, -rrd), 0.);
          vec3 H = normalize(rL - rrd);
          float spec = sea * (1. - cl * .85) * pow(max(dot(n, H), 0.), 260.) * 0.65;
          vec3 air = mix(vec3(.88, .48, .24), vec3(.20, .44, .98), smoothstep(-.05, .32, dot(n, rL))) * pow(1. - mu, 3.6) * (.28 + .78 * smoothstep(-.1, .25, dot(n, rL)));
          col = alb * (vec3(1.22, 1.12, .96) * ndl + vec3(.018, .030, .052)) + vec3(1., .95, .86) * spec + air;
        } else if (hp < 0. && bp < 0.) {
          float dMin = length(rro - rrd * bp);
          float h = max(0., dMin - pr);
          col += vec3(.18, .42, .98) * exp(-h * 30.) * .58;
        }

        // Near outer edge wall of the Demi ring crossing in front of the planet (organic strata, no checkerboard)
        if (tRingFront < 1e8 && tRingFront < tPlanet) {
          vec3 q = rro + rrd * tRingFront;
          vec3 n = normalize(vec3(q.x, 0., q.z));
          float ang = atan(q.z, q.x);
          float v = q.y / WD;
          float strata = fbm3(vec3(cos(ang) * 9.0, sin(ang) * 9.0, v * 5.2));
          float buttress = smoothstep(.62, .90, n3(vec3(cos(ang) * 28.0, sin(ang) * 28.0, v * 1.4)));
          float terr = smoothstep(.05, .25, n3(vec3(cos(ang) * 6.0, sin(ang) * 6.0, v * 18.0)));
          vec3 hull = mix(vec3(.10, .095, .09), vec3(.24, .22, .19), strata * .65 + buttress * .25) * (0.82 + 0.25 * terr);
          float ndl = max(dot(n, rL), 0.);
          float shade = smoothstep(.0, .08, ndl);
          col = hull * (vec3(1.12, 1.03, .89) * ndl * (0.85 + 0.15 * shade) + vec3(.024, .034, .058));
          // Faint green overgrowth near top rim and thin terrace edge
          float moss = smoothstep(.55, .92, abs(v)) * smoothstep(.45, .75, fbm3(vec3(cos(ang) * 14., sin(ang) * 14., v * 6.)));
          col = mix(col, vec3(.05, .09, .04) * (ndl + .08), moss * .65);
          float lip = smoothstep(.93, .995, abs(v));
          col += vec3(.26, .34, .46) * lip * (0.15 + 0.45 * ndl);
        }

        col = col / (col + vec3(0.86));
        return pow(max(col, 0.), vec3(0.94));
      }

      void main(){
        vec2 p = (vUv - .5) * vec2(uAspect, 1.);
        float r = length(p);
        float ang = atan(p.y, p.x);
        float swirl = fbm3(vec3(p * 3.8, uT * .65));
        float fine = n3(vec3(p * 11.0, uT * .9));
        // Elliptical gravitational lensing tear with crisp hairline rim (no wavy blob)
        vec2 ep = vec2(p.x * 0.88, p.y * 1.12);
        float er = length(ep);
        float jag = (swirl - .5) * .045 + (fine - .5) * .02;

        float tearR = mix(0.0, 0.84, uOpen) + jag * (0.35 + 0.65 * (1. - uWorld));
        float inside = smoothstep(tearR + 0.02, tearR - 0.055, er);
        float rim = exp(-pow((er - tearR) / (0.018 + 0.018 * (1. - uWorld)), 2.));
        float halo = exp(-max(0., abs(er - tearR)) * 12.0) * uOpen;

        vec3 wakeCol = mix(vec3(.22, .26, .74), vec3(.68, .80, 1.15), smoothstep(.25, .95, rim));
        float streaks = smoothstep(.52, .88, fbm3(vec3(p * 6.4, uT * 1.1))) * halo;
        vec3 outsideCol = wakeCol * (halo * .42 + streaks * .48);

        vec3 worldCol = (inside > 0.005 && uWorld > 0.02) ? demiHomeworld(p, uT) : vec3(0.);
        vec3 darkTear = vec3(.02, .03, .09) + wakeCol * (0.08 + 0.14 * swirl);
        vec3 tearCore = mix(darkTear, worldCol, smoothstep(.08, .55, uWorld));

        vec3 col = mix(outsideCol, tearCore, inside);
        col += wakeCol * rim * (0.68 + 0.42 * fbm3(vec3(p * 5.2, uT * .8))) * uOpen;

        // During fold (uWorld low), keep interior translucent so the colossal XFT monolith stays razor-sharp inside the tear
        float coreAlpha = uWorld > 0.05 ? 1.0 : 0.28;
        float alpha = clamp(max(inside * coreAlpha, max(halo * 0.72, rim * 0.92)) * (uOpen > 0.01 ? 1. : 0.), 0., 1.);
        col = mix(col, vec3(0.), uBlack);
        alpha = max(alpha, uBlack);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 20;
  return { mesh, mat };
}

export class OpeningScene {
  constructor(container) {
    this.container = container;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'op-gl';
    this.canvas.setAttribute('aria-hidden', 'true');
    container.prepend(this.canvas);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x03050a);
    this.cam = new THREE.PerspectiveCamera(46, 16 / 9, 10, 45000);

    const sunDir = V(0.76, 0.26, -0.58).normalize();
    this.scene.add(new THREE.AmbientLight(0x526a8f, 1.35));
    const key = new THREE.DirectionalLight(0xfff1dc, 4.4);
    key.position.copy(sunDir).multiplyScalar(9000);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0x6ea0ea, 1.8);
    fill.position.set(-4500, -1400, 3800);
    this.scene.add(fill);
    const gateGlow = new THREE.PointLight(0x7aa4ff, 6.5, 4200, 1.2);
    gateGlow.position.set(220, 120, -1720);
    this.scene.add(gateGlow);

    this.stars = makeStarfield(2447, sunDir);
    this.scene.add(this.stars);

    // Gate beat assets — dramatic 3/4 angled Demiurge Gate overlooking sunlit Mercury
    this.gateGroup = new THREE.Group();
    this.mercury = makeMercury();
    this.mercury.position.set(-4700, -2550, -6800);
    this.gate = makeDemiurgeGate();
    this.gate.position.set(220, 120, -1980);
    this.gate.rotation.set(0.14, -0.58, 0.08);
    this.gateGroup.add(this.mercury, this.gate);
    this.fleet = [];
    this.playerCraft = null;
    this.scene.add(this.gateGroup);

    // Fold / glimpse assets
    this.foldGroup = new THREE.Group();
    this.foldGroup.visible = false;
    this.xft = null;
    this.debris = this.makeDebrisCloud();
    this.foldGroup.add(this.debris);
    this.scene.add(this.foldGroup);

    // Fullscreen overlay wake + Demi homeworld glimpse pass
    this.wakeScene = new THREE.Scene();
    this.wakeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const { mesh, mat } = makeWakeGlimpseQuad();
    this.wakeMesh = mesh;
    this.wakeMat = mat;
    this.wakeScene.add(mesh);

    this.mode = 'idle';
    this.disposed = false;
    this.gateLoaded = false;
    this.foldLoaded = false;
    this._owned = [];
    this.resize();
    this.onResize = () => this.resize();
    addEventListener('resize', this.onResize);
  }

  makeDebrisCloud() {
    const N = 260;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    let s = 881;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (rnd() - 0.5) * 4200;
      pos[i * 3 + 1] = (rnd() - 0.5) * 1800;
      pos[i * 3 + 2] = -600 - rnd() * 3400;
      const hot = rnd() > 0.72;
      col[i * 3] = hot ? 1.0 : 0.5;
      col[i * 3 + 1] = hot ? 0.52 : 0.52;
      col[i * 3 + 2] = hot ? 0.24 : 0.6;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({ size: 5.5, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.75 });
    return new THREE.Points(geo, mat);
  }

  async loadGateModels() {
    if (this.gateLoaded || this.disposed) return;
    this.gateLoaded = true;
    this.gateReady = false;
    // Larger, closer 9-ship joint expeditionary convoy diving toward the Demiurge Gate
    const specs = [
      ['exu', 'P', 'ship2', V(-210, 90, -520), 0.72, 0x8cc8ff],
      ['jsn', 'P', 'ship1', V(330, -40, -640), 0.90, 0x6ea8ff],
      ['gfd', 'A', 'ship1', V(-40, 230, -820), 0.86, 0xffc878],
      ['uic', 'A', 'ship1', V(440, 175, -940), 0.85, 0x72f0d2],
      ['nmb', 'P', 'ship1', V(-380, -110, -720), 0.90, 0x9b74ff],
      ['exu', 'P', 'ship1', V(-95, -45, -1080), 0.82, 0x8cc8ff],
      ['gfd', 'A', 'ship1', V(170, 290, -1240), 0.78, 0xffc878],
      ['uic', 'A', 'ship1', V(-270, 210, -1380), 0.78, 0x72f0d2],
      ['jsn', 'P', 'ship1', V(520, 40, -1320), 0.82, 0x6ea8ff],
    ];
    await Promise.allSettled([
      ...specs.map(async ([f, l, k, pos, sc, plumeCol], i) => {
        try {
          const s = await loadShip(f, l, k);
          if (this.disposed) return;
          const g = s.g;
          g.scale.setScalar(sc);
          g.position.copy(pos);
          g.lookAt(this.gate.position);
          g.rotateY(-Math.PI / 2);
          const plume = addPlume(g, plumeCol, 150, 16);
          this._owned.push(plume.geometry, plume.material);
          this.gateGroup.add(g);
          this.fleet.push({ g, base: pos.clone(), sc, tFold: 0.55 + i * 0.25 });
        } catch { /* skip missing model gracefully */ }
      }),
      (async () => {
        try {
          const p = await loadShip('exu', 'P', 'ship2');
          if (this.disposed) return;
          p.g.scale.setScalar(0.55);
          const plume = addPlume(p.g, 0x80d0ff, 120, 14);
          this._owned.push(plume.geometry, plume.material);
          this.gateGroup.add(p.g);
          this.playerCraft = p.g;
        } catch { /* optional */ }
      })(),
    ]);
    this.gateReady = true;
  }

  async loadFoldModels() {
    if (this.foldLoaded || this.disposed) return;
    this.foldLoaded = true;
    try {
      const x = await loadShip('xft', 'A', 'ship4');
      if (this.disposed) return;
      x.g.scale.setScalar(1.0);
      x.g.position.set(140, 50, -3200);
      x.g.rotation.set(0.08, -0.52, 0.14);
      this.foldGroup.add(x.g);
      this.xft = x.g;
    } catch {
      if (this.disposed) return;
      const fallback = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: 0x3b3642, metalness: 0.72, roughness: 0.34 });
      this._owned.push(mat);
      for (let i = 0; i < 12; i++) {
        const r = 180 + i * 24;
        const geo = new THREE.TorusGeometry(r, 26, 6, 4);
        this._owned.push(geo);
        const m = new THREE.Mesh(geo, mat);
        m.position.x = (i - 6) * 210;
        m.rotation.z = i * 0.25;
        fallback.add(m);
      }
      fallback.position.set(140, 50, -3200);
      this.foldGroup.add(fallback);
      this.xft = fallback;
    }
  }

  resize() {
    const w = Math.max(1, this.container.clientWidth || innerWidth);
    const h = Math.max(1, this.container.clientHeight || innerHeight);
    this.renderer.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.wakeMat.uniforms.uAspect.value = w / h;
  }

  setMode(mode) {
    this.mode = mode;
    this.gateGroup.visible = mode === 'gate';
    this.foldGroup.visible = mode === 'arrive' || mode === 'fold' || mode === 'glimpse' || mode === 'blackout';
    this.canvas.style.display = mode === 'idle' ? 'none' : 'block';
    if (mode === 'gate') void this.loadGateModels();
    if (mode === 'arrive' || mode === 'fold' || mode === 'glimpse') void this.loadFoldModels();
  }

  render(mode, phaseTime, totalTime) {
    if (this.disposed) return;
    if (mode !== this.mode) this.setMode(mode);
    if (mode === 'idle') return;

    this.wakeMat.uniforms.uT.value = totalTime;
    this.wakeMat.uniforms.uOpen.value = 0;
    this.wakeMat.uniforms.uWorld.value = 0;
    this.wakeMat.uniforms.uBlack.value = 0;

    if (mode === 'gate') {
      const p = clamp(phaseTime / 6.0);
      this.gate.userData.apMat.uniforms.uT.value = totalTime;
      this.gate.userData.apMat.uniforms.uOpen.value = 0.72 + 0.28 * Math.sin(totalTime * 1.4);

      for (const s of this.fleet) {
        const u = clamp((phaseTime - s.tFold) / 1.1);
        const pull = u * u * u;
        s.g.position.lerpVectors(s.base, this.gate.position, pull);
        s.g.scale.set(s.sc * (1 + pull * 1.8), s.sc * (1 - pull * 0.65), s.sc * (1 - pull * 0.65));
        s.g.visible = u < 0.99;
      }

      if (this.playerCraft) {
        this.playerCraft.visible = true;
        const late = smooth(0.62, 0.98, p);
        this.playerCraft.position.set(
          mix(-220, this.gate.position.x, late),
          mix(-120, this.gate.position.y, late),
          mix(110, this.gate.position.z + 280, late)
        );
        this.playerCraft.lookAt(this.gate.position);
        this.playerCraft.rotateY(-Math.PI / 2);
      }

      this.cam.fov = mix(46, 56, smooth(0.68, 1.0, p));
      this.cam.updateProjectionMatrix();
      this.cam.position.set(mix(-960, -280, p), mix(-110, 40, p), mix(460, -580, p));
      this.cam.lookAt(this.gate.position.x * 0.65, this.gate.position.y * 0.55, this.gate.position.z);

      if (p > 0.86) {
        this.wakeMat.uniforms.uOpen.value = smooth(0.86, 1.0, p) * 0.95;
        this.wakeMat.uniforms.uWorld.value = 0;
      }
    } else if (mode === 'arrive') {
      // Exit side of the fold: deep space, debris, and the distant colossal XFT (never back at Mercury Gate)
      const p = clamp(phaseTime / 1.6);
      if (this.xft) {
        this.xft.visible = true;
        this.xft.position.set(160, 80, mix(-5200, -3900, smooth(0, 1, p)));
        this.xft.scale.setScalar(1.0);
        this.xft.rotation.set(0.08, -0.52, 0.14);
      }
      this.cam.fov = mix(62, 50, smooth(0, 1, p));
      this.cam.updateProjectionMatrix();
      this.cam.position.set(0, 60, mix(1100, 640, p));
      this.cam.lookAt(140, 60, -3900);

      this.wakeMat.uniforms.uOpen.value = (1 - smooth(0, 0.85, p)) * 0.95;
      this.wakeMat.uniforms.uWorld.value = 0;
    } else if (mode === 'fold') {
      const p = clamp(phaseTime / 3.4);
      if (this.xft) {
        const snap = smooth(0.32, 0.95, p);
        this.xft.visible = p < 0.94;
        this.xft.position.set(140, 50, mix(-3200, -7600, snap * snap));
        const st = 1 + snap * 2.6;
        this.xft.scale.set(1 - snap * 0.35, 1 - snap * 0.35, st);
        this.xft.rotation.y = -0.52 + p * 0.14;
      }
      this.cam.fov = 48 + smooth(0.2, 0.9, p) * 14;
      this.cam.updateProjectionMatrix();
      this.cam.position.set(0, 40, 480);
      this.cam.lookAt(140, 50, -3200);

      this.wakeMat.uniforms.uOpen.value = smooth(0.22, 0.92, p);
      this.wakeMat.uniforms.uWorld.value = smooth(0.68, 1.0, p) * 0.35;
    } else if (mode === 'glimpse') {
      if (this.xft) this.xft.visible = false;
      const p = clamp(phaseTime / 2.5);
      const open = p < 0.78 ? 1.0 : 1.0 - smooth(0.78, 1.0, p) * 0.85;
      const world = p < 0.72 ? mix(0.65, 1.0, smooth(0, 0.3, p)) : 1.0 - smooth(0.72, 1.0, p) * 0.9;
      this.wakeMat.uniforms.uOpen.value = open;
      this.wakeMat.uniforms.uWorld.value = world;
      this.wakeMat.uniforms.uBlack.value = smooth(0.84, 1.0, p);
    } else if (mode === 'blackout') {
      if (this.xft) this.xft.visible = false;
      this.wakeMat.uniforms.uBlack.value = 1.0;
    }

    if (mode === 'glimpse' || mode === 'blackout') {
      this.renderer.autoClear = true;
      this.renderer.render(this.wakeScene, this.wakeCam);
      return;
    }
    this.renderer.autoClear = true;
    this.renderer.render(this.scene, this.cam);
    if (this.wakeMat.uniforms.uOpen.value > 0.01 || this.wakeMat.uniforms.uBlack.value > 0.01) {
      this.renderer.autoClear = false;
      this.renderer.render(this.wakeScene, this.wakeCam);
      this.renderer.autoClear = true;
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    removeEventListener('resize', this.onResize);
    for (const r of this._owned || []) r?.dispose?.();
    this._owned = [];
    // Dispose scene-owned primitives (Mercury, gate, stars, debris, wake quad) without disturbing cached models
    for (const grp of [this.mercury, this.gate, this.stars, this.debris, this.wakeMesh]) {
      grp?.traverse?.((o) => {
        o.geometry?.dispose?.();
        if (Array.isArray(o.material)) o.material.forEach((m) => m?.dispose?.());
        else o.material?.dispose?.();
      });
    }
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
    this.canvas.remove();
  }
}
