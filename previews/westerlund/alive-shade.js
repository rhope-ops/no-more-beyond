// The shaders of the living new game (alive.js). All light is linear until the last step; places are in metres from the eye
export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
`;
export const NOISE = `
float h3(vec3 q){ q = fract(q * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ns(vec3 q){ vec3 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fb(vec3 q){ return ns(q) * .5 + ns(q * 2.03 + 7.1) * .27 + ns(q * 4.11 + 3.7) * .15 + ns(q * 8.3 + 1.3) * .08; }
`;

// ---------- things: corners of 20 bytes (tools/lives/alive.py). i0: place and size of a copy, i1: how it is turned, i2: its own numbers
export const THING = `
layout(location=0) in vec3 p; layout(location=1) in vec2 m; layout(location=2) in vec4 n; layout(location=3) in vec4 c; layout(location=4) in vec4 e; layout(location=5) in vec4 i0; layout(location=6) in vec4 i1; layout(location=7) in vec4 i2;
uniform mat4 V, M; uniform vec4 S; vec3 by(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 own; vec3 world(){ own = (p * S.w + S.xyz) * i0.w; return (M * vec4(by(i1, own) + i0.xyz, 1.)).xyz; }
`;
export const THING_V = HEAD + THING + `
uniform mat4 L0, L1; out vec3 P, N, O; out vec4 C, E; out vec3 K; out vec4 I; out vec3 Q0, Q1;
void main(){ P = world(); O = own; N = mat3(M) * by(i1, n.xyz); C = vec4(pow(c.rgb, vec3(2.2)), c.a); float r = floor(m.x * 255. + .5), k = mod(r, 8.); K = vec3((r - k) / 248., m.y, k); float g = e.a; vec3 q = e.rgb * g; E = vec4(q * q * 16., n.w); I = i2; vec3 u = normalize(N); Q0 = (L0 * vec4(P + u * 24., 1.)).xyz * .5 + .5; Q1 = (L1 * vec4(P + u * .12, 1.)).xyz * .5 + .5; gl_Position = V * vec4(P, 1.); }`;
export const SHADOW_V = HEAD + THING + `void main(){ gl_Position = V * vec4(world(), 1.); }`;
export const SHADOW_F = HEAD + `void main(){}`;
export const THING_F = HEAD + `
in vec3 P, N, O; in vec4 C, E; in vec3 K; in vec4 I; in vec3 Q0, Q1; out vec4 o;
uniform vec3 sun, sunc, air, ew, ec, moved; uniform float own, plate, haze, now, lampy, glowy; uniform sampler2D PL; uniform sampler2DShadow D0, D1; uniform vec4 lp[4]; uniform vec3 lc[4]; uniform vec3 s2, s3, c2, c3;
` + NOISE + `
float shade(){ float a = 1.; vec2 b = abs(Q1.xy - .5); if (max(b.x, b.y) < .49 && Q1.z < 1.) { float r = 0., t = 1. / float(textureSize(D1, 0).x), f = h3(vec3(gl_FragCoord.xy, 1.)) * 6.28; for (int i = 0; i < 8; i++) { float g = f + float(i) * 2.4, d = sqrt((float(i) + .5) / 8.) * 1.9 * t; r += texture(D1, vec3(Q1.xy + vec2(cos(g), sin(g)) * d, Q1.z - .00035)); } a = r / 8.; }
  b = abs(Q0.xy - .5); if (max(b.x, b.y) < .495 && Q0.z < 1.) { float r = 0., t = 1. / float(textureSize(D0, 0).x); for (int i = 0; i < 4; i++) r += texture(D0, vec3(Q0.xy + (vec2(i & 1, i >> 1) - .5) * 1.4 * t, Q0.z - .0012)); a = min(a, r / 4.); } return a; }
vec3 lit(vec3 n, vec3 v, vec3 l, vec3 a, vec3 f0, float r){ float nl = max(dot(n, l), 0.); if (nl <= 0.) return vec3(0.); vec3 q = normalize(l + v); float nh = max(dot(n, q), 0.), nv = max(dot(n, v), .04), r2 = r * r * r * r, d = nh * nh * (r2 - 1.) + 1., k = r * r * .5 + .02; vec3 f = f0 + (1. - f0) * pow(1. - max(dot(q, v), 0.), 5.); return nl * (a * (1. - f) + f * min(r2 / (4. * d * d * (nv * (1. - k) + k) * (nl * (1. - k) + k)), 40.)); }
void main(){
  vec3 n = normalize(N), v = normalize(-P), g = normalize(cross(dFdx(O), dFdy(O))), ag = abs(g); if (dot(n, v) < 0.) n = -n; float far = length(P), k = K.z, me = K.y, ro = K.x; vec3 a = C.rgb;
  // ---- plates: one picture, laid on the thing from its three sides, in metres
  float pz = plate, px = far * lampy / pz; vec2 u = ag.y > max(ag.x, ag.z) ? O.xz : ag.x > ag.z ? O.zy : O.xy; bool sheet = k < 1.5 || k > 4.5; float dirt = 1.;
  if (pz > 0. && sheet && k < 6.5) { vec4 t = texture(PL, u / pz); vec2 sl = (t.xy - .502) * 2.2; vec3 b = ag.y > max(ag.x, ag.z) ? vec3(sl.x, 0., sl.y) : ag.x > ag.z ? vec3(0., sl.y, sl.x) : vec3(sl.x, sl.y, 0.); float on = (k > .5 ? 1. : .35) * (pz > 200. && me > .8 ? .12 : 1.); n = normalize(n - b * on * .55 * clamp(1.6 - px * 700., 0., 1.)); a *= mix(1., (.52 + .52 * t.b) * (.66 + .68 * t.a), on); ro = clamp(ro + (t.a - .5) * .35, .12, 1.);
    if ((px * 5.5 < .012 || pz > 200.) && k > .5 && me < .8) { vec4 z = texture(PL, u.yx / (pz * .19) + .37); vec2 y = (z.xy - .502) * 2.2; vec3 b2 = ag.y > max(ag.x, ag.z) ? vec3(y.y, 0., y.x) : ag.x > ag.z ? vec3(0., y.x, y.y) : vec3(y.y, y.x, 0.); float q = pz > 200. ? 1. : clamp(1.5 - px * 520., 0., 1.); n = normalize(n - b2 * (pz > 200. ? .07 : .30) * q); a *= mix(1., (.70 + .34 * z.b) * (.80 + .40 * z.a), q); } // and once more, small, near the eye
    float w = ns(O * vec3(.9, .16, .9) * (24. / pz)) * .55 + ns(O * (110. / pz)) * .25 + ns(O * (5.5 / pz)) * .45; dirt = clamp(w, 0., 1.3); a *= .55 + .62 * dirt; ro = clamp(ro + .25 * (w - .6), .1, 1.); }
  if (k > 4.5 && k < 5.5) a *= step(.5, fract((u.x + u.y) / 1.6)) * .92 + .08; // yellow and black
  if (k > 3.5 && k < 4.5) { float q = fb(O * .35), z = ns(O * 5.); a *= .5 + .6 * q + .35 * z; }
  if (k > 2.5 && k < 3.5) { float q = ns(O * 7.), z = ns(O * 19.); n = normalize(n + (vec3(q, z, ns(O * 11. + 5.)) - .5) * .28); }
  vec3 glow = vec3(0.); if (k > 6.5) { vec3 id = floor(O / vec3(2.6, 2.9, 2.6)); float q = h3(id + I.x * 17.); glow = C.rgb * C.a * mix(q > .42 ? .5 + 1.4 * h3(id.zxy + 3.) : .03, .70, clamp(far * lampy * .55 - .4, 0., 1.)); a *= .15; ro = .15; } else glow = C.rgb * C.a * 5.; glow *= glowy;
  if (k > 1.5 && k < 2.5 && C.a < .01) { vec2 q = u / vec2(3.1, 2.7), id = floor(q), f = abs(fract(q) - .5); float w = max(fwidth(q.x), fwidth(q.y)), on = step(.63, h3(vec3(id, 4. + I.x))), s = mix(on * step(f.x, .33) * step(f.y, .26), .37 * .34, clamp(w * 1.6 - .3, 0., 1.)); glow += vec3(1., .72, .42) * s * 1.5 * glowy; a *= 1. - .5 * s; }
  if (pz > 200. && k > .5 && k < 2.5) { vec2 q = u / vec2(46., 23.), id = floor(q), f = abs(fract(q) - .5); float w = max(fwidth(q.x), fwidth(q.y)), z = smoothstep(.45, .75, ns(vec3(id * .11, 3.))), on = step(.80, h3(vec3(id, 8.))) * z, s = mix(on * step(f.x, .16) * step(f.y, .20), .20 * z * .13, clamp(w * 1.4 - .3, 0., 1.)); glow += vec3(1., .70, .40) * s * 2.4; } // the lights of a city
  a = min(a, vec3(.9)); vec3 f0 = mix(vec3(.04), a, me), df = a * (1. - me); ro = max(ro, .08); float sh = own > .5 ? 1. : shade();
  vec3 c = lit(n, v, sun, df, f0, ro) * sunc * sh; if (s2 != vec3(0.)) c += lit(n, v, s2, df, f0, ro) * c2 + lit(n, v, s3, df, f0, ro) * c3;
  for (int i = 0; i < 4; i++) { vec3 d = lp[i].xyz - P; float z = dot(d, d); if (lp[i].w <= 0.) break; z = lp[i].w * lp[i].w / (z + 1.); c += lit(n, v, normalize(d), df, f0, ro) * lc[i] * z; }
  // ---- the light that was worked out before, the glow of the world below, and what a smooth place mirrors of both
  float sky = E.a; vec3 below = ec * (.5 + .5 * dot(n, ew)) * sky, am = E.rgb + (air + moved) * sky + below; vec3 r = reflect(-v, n); float rf = 1. - ro, up = smoothstep(.45 - .4 * ro, .75 + .3 * ro, dot(r, ew)); vec3 f = f0 + (max(vec3(rf), f0) - f0) * pow(1. - max(dot(n, v), 0.), 5.);
  c += df * am + f * (E.rgb * .8 + (air + moved) * sky + ec * up * 1.6 * sky); c += glow;
  if (haze > 0.) { float t = 1. - exp(-far * haze); c = mix(c, air * 1.9, t); }
  o = vec4(max(c, 0.), 1.);
}`;

// ---------- the sky: stars, the sun, and the Earth with its air. The Earth is worked out for each point, so its edge is round at any size
export const SKY_V = HEAD + `uniform vec4 cam; uniform mat3 R; out vec3 D; void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; D = R * vec3(q * cam.xy, -1.); gl_Position = vec4(q, 1., 1.); }`;
export const SKY_F = HEAD + `
in vec3 D; out vec4 o; uniform vec3 earth, sun, tint2; uniform mat3 turn; uniform float spin, drift, sunk, dim, mode; uniform vec4 cam; uniform sampler2D day, night, cloud, ground;
` + NOISE + `
const float R = 1., A = 1.0165, PI = 3.14159265;
vec2 ball(vec3 e, vec3 d, float r){ float b = dot(e, d), q = b * b - dot(e, e) + r * r; if (q < 0.) return vec2(1e9, -1e9); q = sqrt(q); return vec2(-b - q, -b + q); }
vec4 pic(sampler2D t, vec2 u, vec2 x, vec2 y){ return textureGrad(t, u, x, y); }
vec2 at(vec3 q){ return vec2(atan(q.z, q.x) / (2. * PI) + .5, .5 - asin(clamp(q.y, -1., 1.)) / PI); }
vec2 step_(vec3 q, vec3 d){ float r = max(1. - q.y * q.y, 1e-5); return vec2((q.x * d.z - q.z * d.x) / (r * 2. * PI), -d.y / (sqrt(r) * PI)); }
float deep(float h, float mu){ return exp(-h / .0031) * .0031 * 1.25 / (max(mu, 0.) + .11 * exp(-7. * max(mu, 0.)) + .018); }
const vec3 BR = vec3(5.8, 13.5, 33.1) * 6.4 * .40, BM = vec3(21.) * 1.3;
vec3 starfield(vec3 d, float boost){
  vec3 c = vec3(0.);
  for (int k = 0; k < 3; k++) { float z = float(k) * 95. + 115.; vec3 q = abs(d), w = q.x > max(q.y, q.z) ? vec3(d.yz / d.x, sign(d.x)) : q.y > q.z ? vec3(d.xz / d.y, 2. * sign(d.y)) : vec3(d.xy / d.z, 3. * sign(d.z)); vec2 g = w.xy * z, id = floor(g); float h = h3(vec3(id, w.z * 7. + float(k))); if (h > (.989 - .008 * float(k) - boost * .016)) { vec2 f = fract(g) - .5 - (vec2(h3(vec3(id, 5.)), h3(vec3(id, 9.))) - .5) * .7; float pz = cam.y * cam.z * z * .58, m = pow(h3(vec3(id, 2.)), 13. - boost * 3.) * (1.8 + boost * 3.0) + .004, tone = h3(vec3(id, 3.)); c += mix(vec3(1., .84, .65), vec3(.74, .86, 1.18), tone) * m * exp(-dot(f, f) / (pz * pz)); } }
  return c;
}
void main(){
  vec3 d = normalize(D), c = vec3(0.); vec3 e = -earth; float cs = dot(d, sun);
  float m = floor(mode + .5);
  bool hasPlanet = (m < .5 || m == 3. || m == 4. || m == 6. || m == 7.);
  vec2 s = hasPlanet ? ball(e, d, R) : vec2(1e9, -1e9);
  vec2 t = (m < .5 || m == 3. || m == 4. || m == 6.) ? ball(e, d, A) : vec2(1e9, -1e9);
  bool hit = s.x > 0. && s.x < 1e8; vec3 thru = vec3(1.);
  // Planetary rings for Golden Federation (mode 3)
  vec3 ringCol = vec3(0.); float ringA = 0., ringT = 1e9;
  if (m == 3.) {
    vec3 rn = normalize(turn * vec3(0., 1., 0.)); float dn = dot(d, rn);
    if (abs(dn) > 1e-4) {
      float rt = -dot(e, rn) / dn;
      if (rt > 0. && (!hit || rt < s.x)) {
        vec3 rp = e + d * rt; float rr = length(rp);
        if (rr > 1.28 && rr < 2.25) {
          float bands = .45 + .35 * sin(rr * 68.) + .2 * sin(rr * 190. + 1.3);
          float gap = smoothstep(.02, .05, abs(rr - 1.78));
          float edge = smoothstep(1.28, 1.34, rr) * smoothstep(2.25, 2.16, rr);
          float dens = clamp(bands * gap * edge, 0., 1.) * .72;
          vec2 sh = ball(rp, sun, R); float litR = sh.x > 0. && sh.x < 1e8 ? .08 : 1.;
          ringCol = mix(vec3(.62, .52, .36), vec3(.92, .80, .58), clamp(.5 + .5 * sin(rr * 42.), 0., 1.)) * litR * 1.1;
          ringA = dens; ringT = rt;
        }
      }
    }
  }
  if (!hit) {
    float boost = m == 5. ? 1. : 0.;
    c += starfield(d, boost);
    float band = exp(-pow(dot(d, normalize(vec3(.35, .8, -.45))) * 3.4, 2.));
    vec3 dustCol = m == 1. ? vec3(.018, .012, .006) : m == 2. ? vec3(.032, .007, .005) : m == 5. ? vec3(.014, .012, .026) : m == 8. ? vec3(.004, .012, .015) : vec3(.0021, .0022, .0030);
    float neb = fb(d * 5. + vec3(m * 2.1, 1.3, 0.)) * fb(d * 2.6 + 4.1);
    c += dustCol * (band * (.3 + 1.6 * neb) + (m == 1. || m == 2. || m == 5. ? .55 * neb : 0.));
    if (m == 5.) { // Westerlund 1 super star cluster core glow
      float core = exp(-pow(length(d - normalize(vec3(-.25, .12, -.96))) * 2.6, 2.));
      c += vec3(.06, .055, .10) * core * (.4 + 1.2 * fb(d * 8.)) + vec3(.09, .07, .04) * pow(core, 3.);
    }
    if (m == 2.) { // Reach dark organic spore filaments
      float fil = smoothstep(.42, .78, fb(d * 6.5 + vec3(0., spin * .02, 1.)));
      c += vec3(.055, .012, .008) * fil * smoothstep(.2, -.5, d.y);
    }
    c *= dim;
    c += vec3(1., .95, .88) * (smoothstep(.99996, .99999, cs) * 260. + exp((cs - 1.) * 900.) * .55 + exp((cs - 1.) * 60.) * .035) * sunk;
  } else {
    vec3 p = e + d * s.x, n = normalize(p); vec3 q = turn * n; float cs1 = cos(spin), sn1 = sin(spin); vec3 w = vec3(cs1 * q.x + sn1 * q.z, q.y, -sn1 * q.x + cs1 * q.z); vec2 u = at(w), ux = step_(w, dFdx(w)), uy = step_(w, dFdy(w)); float mu = dot(n, sun), nv = max(dot(n, -d), .001);
    if (m < .5) { // Earth (Extrasolar Union)
      vec3 g = pow(pic(day, u, ux, uy).rgb, vec3(2.2)); vec4 k = pic(ground, u, ux, uy);
      vec2 cu = u + vec2(drift, 0.); float cl = pic(cloud, cu, ux, uy).r; vec3 sq = turn * sun; sq = vec3(cs1 * sq.x + sn1 * sq.z, sq.y, -sn1 * sq.x + cs1 * sq.z); vec2 off = vec2(dot(sq, vec3(-w.z, 0., w.x)), -(sq.y - w.y * mu)) * .0022 / max(mu, .16); float cs2 = pic(cloud, cu + off, ux, uy).r, det = pic(cloud, u * vec2(9., 7.) + .31, ux * 9., uy * 9.).r * .6 + pic(cloud, u.yx * vec2(17., 31.) + .7, ux.yx * 24., uy.yx * 24.).r * .4; cl = clamp(cl + (det - .42) * 1.15 * cl * (1.15 - cl), 0., 1.) * (.86 + .28 * det * cl); float fat = cl; cl = smoothstep(.22, 1.04, cl); g *= .75 + .55 * det;
      float rel = pic(ground, u + off * .35, ux, uy).g - k.g; g *= clamp(1. - rel * 3.5, .45, 1.4); vec3 low = exp(-(BR * .55 + BM * .15) * deep(0., mu)); float lit = max(mu, 0.); vec3 h = normalize(sun - d); float wat = 1. - k.r, ro = .017, sp = max(dot(n, h), 0.); float glint = wat * exp((sp * sp - 1.) / (sp * sp) / (ro * 3.)) * .085 / (.06 + nv);
      vec3 sc = low * lit * 1.75; c = g * sc * (1. - .72 * cs2) + vec3(1.) * glint * low * step(0., mu) * 2.4 * (1. - cl) * (1. - .8 * cs2);
      float up = clamp((fat - cs2) * 1.9 + .45 + (det - .5) * .9, 0., 1.); c = mix(c, vec3(.90, .93, .98) * mix(sc, vec3(lit * 1.75), .5) * 1.15 * (.42 + .86 * up) * (.62 + .38 * fat), clamp(cl * 1.15, 0., 1.));
      float nl = pic(night, u, ux, uy).r; nl = pow(nl, 1.2); float dark = smoothstep(.06, -.10, mu); c += vec3(1., .62, .27) * nl * dark * 9. * (1. - .88 * cl) + vec3(1., .72, .42) * cl * dark * pic(night, u, vec2(.004, 0.), vec2(0., .004)).r * .05; c += vec3(.006, .009, .016) * (.15 + cl * .5) * dark * .3;
    } else if (m == 3. || m == 4.) { // Banded gas giants (Golden Federation Saturn / Jovian Navy Jupiter)
      float lat = w.y + .06 * fb(w * 5. + vec3(drift * 6., 0., 0.)) + .025 * fb(w * 14.);
      float b1 = .5 + .5 * sin(lat * (m == 3. ? 26. : 34.));
      float b2 = fb(vec3(w.x * 4., lat * 22., w.z * 4.));
      vec3 colA = m == 3. ? vec3(.48, .36, .18) : vec3(.34, .22, .16);
      vec3 colB = m == 3. ? vec3(.78, .66, .42) : vec3(.62, .52, .42);
      vec3 colC = m == 3. ? vec3(.24, .18, .10) : vec3(.14, .16, .20);
      vec3 g = mix(mix(colA, colB, b1), colC, smoothstep(.55, .88, b2) * .55);
      float ringSh = 1.;
      if (m == 3.) { vec3 rn = normalize(turn * vec3(0., 1., 0.)); float sn = dot(sun, rn); if (abs(sn) > 1e-4) { float rt = -dot(p, rn) / sn; if (rt > 0.) { float rr = length(p + sun * rt); if (rr > 1.28 && rr < 2.25) ringSh = 1. - .68 * smoothstep(.02, .05, abs(rr - 1.78)); } } }
      c = g * max(mu, 0.) * 1.45 * ringSh + g * .018;
    } else if (m == 6.) { // UIC serene ocean & polar-ice world
      float cl = smoothstep(.32, .85, fb(w * 4.5 + vec3(drift * 10., 0., 0.)));
      float ice = smoothstep(.62, .82, abs(w.y) + (fb(w * 6.) - .5) * .2);
      vec3 sea = mix(vec3(.02, .08, .22), vec3(.05, .18, .36), fb(w * 8.));
      vec3 g = mix(sea, vec3(.86, .91, .96), max(ice, cl * .82));
      vec3 h = normalize(sun - d); float sp = pow(max(dot(n, h), 0.), 42.) * (1. - ice) * (1. - cl) * step(0., mu);
      c = g * max(mu, 0.) * 1.6 + vec3(.75, .88, 1.) * sp * .7 + vec3(.01, .02, .04) * smoothstep(.05, -.15, mu);
    } else { // The Congress: stark silver-grey airless metallic world
      float cr = fb(w * 9.) * .6 + fb(w * 24.) * .4;
      float relief = (fb((w + vec3(.01, 0., 0.)) * 14.) - fb(w * 14.)) * 4.;
      vec3 g = mix(vec3(.16, .17, .19), vec3(.34, .36, .39), cr) * clamp(1. + relief, .55, 1.45);
      c = g * max(mu, 0.) * 1.55 + vec3(.006, .007, .009);
    }
  }
  if (t.y > 0. && t.x < 1e8) {
    float a = max(t.x, 0.), b = hit ? s.x : t.y, dt = (b - a) / 10., od = 0.; vec3 sum = vec3(0.), sm = vec3(0.);
    vec3 atmBR = m == 3. ? vec3(18., 13., 5.) * 1.6 : m == 4. ? vec3(14., 11., 9.) * 1.4 : BR;
    for (int i = 0; i < 10; i++) { vec3 p = e + d * (a + dt * (float(i) + .5)); float l = length(p), h = max(l - R, 0.), mu = dot(p, sun) / l, rho = exp(-h / .0031); float dl = rho * dt; vec3 w = exp(-(atmBR + BM * .3) * (od + dl * .5 + deep(h, mu))) * smoothstep(-.16, .02, mu) * dl; od += dl; sum += w; sm += w * exp(-h / .0022); }
    float ray = .0597 * (1. + cs * cs), g = .78, mie = .0796 * (1. - g * g) / pow(1. + g * g - 2. * g * cs, 1.5); thru = exp(-atmBR * od * .55); c = c * thru + (sum * atmBR * ray + sm * BM * .22 * mie) * (m < .5 || m == 6. ? 11. : 6.5);
  }
  if (ringA > 0.) c = mix(c, ringCol, ringA);
  o = vec4(max(c, 0.), 1.);
}`;

// ---------- small lights: a round point with a soft edge that never gets smaller than a pixel, only fainter
export const LAMP_V = HEAD + `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; uniform mat4 V, M; uniform vec4 cam; uniform float now, near; out vec3 C; out vec2 U;
void main(){ vec3 p = (M * vec4(a.xyz, 1.)).xyz; float d = max(length(p), .01), px = d * cam.y * cam.z, r = max(a.w, px * 1.1); vec4 q = V * vec4(p, 1.); vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; float f = b.w > 0. ? smoothstep(.86, .9, fract(now * b.w + c.x)) * (1. - smoothstep(.96, 1., fract(now * b.w + c.x)))  : 1.; if (c.w > .5) f *= .06 + smoothstep(-.05, .75, dot(mat3(M) * c.xyz, -p / d)); C = b.rgb * f * (a.w * a.w) / (r * r) * smoothstep(0., near, d); U = k; q.xy += k * r * 2.6 / vec2(cam.x, cam.y) ; if (C.r + C.g + C.b < .0004) q = vec4(2., 2., 2., 1.); gl_Position = q; }`;
export const LAMP_F = HEAD + `in vec3 C; in vec2 U; out vec4 o; void main(){ float r = dot(U, U); if (r > 1.) discard; o = vec4(C * (exp(-r * 9.) + .05 * (1. - r) * (1. - r)), 0.); }`;
// ---------- streaks: jets, sparks, beams. From a to b, as wide as w, always turned to the eye
export const STREAK_V = HEAD + `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; uniform mat4 V, M; uniform vec4 cam; out vec4 C; out vec2 U; flat out float G;
void main(){ vec3 p = (M * vec4(a.xyz, 1.)).xyz, q = (M * vec4(b.xyz, 1.)).xyz; float e = float(gl_VertexID >> 1), s = float(gl_VertexID & 1) * 2. - 1.; vec3 m = mix(p, q, e), l = q - p, x = cross(normalize(l + 1e-6), normalize(-m)); float z = length(x); x /= max(z, .02); float px = length(m) * cam.y * cam.z, w = max(a.w, px * .8), k = a.w / w; vec3 end = normalize(l + 1e-6) * (e * 2. - 1.) * w; C = vec4(c.rgb * k, c.a); U = vec2(s, e); G = abs(b.w); gl_Position = V * vec4(m + x * s * w + (b.w > .5 ? vec3(0.) : end), 1.); }`;
// G 0: a spark. 1: a jet, bright at a and gone at b. 2: a beam of a lamp in dust
export const STREAK_F = HEAD + `in vec4 C; in vec2 U; flat in float G; out vec4 o; void main(){ vec2 u = vec2(U.x, clamp(U.y, 0., 1.)); float x = min(u.x * u.x, 1.), k = G < .5 ? exp(-x * 4.) * (1. - pow(abs(u.y * 2. - 1.), 4.)) : G < 1.5 ? (exp(-x * (3. + 26. * u.y)) + 1.5 * exp(-x * 40. - u.y * 7.)) * pow(1. - u.y, 1.7) : (1. - x) * (1. - x) * pow(1. - u.y, 1.5) * smoothstep(0., .03, u.y); o = vec4(C.rgb * k, 0.); }`;

// ---------- the film step
const FULL = HEAD + `out vec2 u; void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; u = q; gl_Position = vec4(q * 2. - 1., 0., 1.); }`;
export const FULL_V = FULL;
export const DOWN_F = HEAD + `in vec2 u; out vec4 o; uniform sampler2D T; uniform vec2 px; uniform float first; vec3 g(vec2 d){ vec3 c = min(texture(T, u + d * px).rgb, vec3(60.)); if (!(c.r + c.g + c.b >= 0.)) c = vec3(0.); return first > .5 ? c / (1. + max(c.r, max(c.g, c.b)) * .08) : c; }
void main(){ o = vec4((g(vec2(0.)) * 4. + g(vec2(-1., -1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1., 1.)) + (g(vec2(-2., 0.)) + g(vec2(2., 0.)) + g(vec2(0., -2.)) + g(vec2(0., 2.))) * .5) / 10., 1.); }`;
export const UP_F = HEAD + `in vec2 u; out vec4 o; uniform sampler2D T; uniform vec2 px; uniform float k; vec3 g(float x, float y){ return texture(T, u + vec2(x, y) * px).rgb; }
void main(){ o = vec4((g(0., 0.) * 4. + (g(-1., 0.) + g(1., 0.) + g(0., -1.) + g(0., 1.)) * 2. + g(-1., -1.) + g(1., -1.) + g(-1., 1.) + g(1., 1.)) / 16. * k, 1.); }`;
export const FILM_F = HEAD + `in vec2 u; out vec4 o; uniform sampler2D T, B; uniform float ex, bloom, sat, vig, now, black; uniform vec3 tint;
vec3 curve(vec3 x){ const mat3 m = mat3(.842, .042, .042, .078, .878, .078, .080, .080, .880), w = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116); vec3 y = max(m * x, vec3(1e-9)); y = clamp((log2(y) + 10.) / 13.6, 0., 1.); vec3 q = y * y, r = q * q; y = 15.5 * r * q - 40.14 * r * y + 31.96 * r - 6.868 * q * y + .4298 * q + .1191 * y - .00232; return clamp(w * y, 0., 1.); }
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){ vec3 c = texture(T, u).rgb * ex * tint; if (!(c.r + c.g + c.b >= 0.)) c = vec3(0.); c += texture(B, u).rgb * ex * bloom; vec2 q = (u - .5) * vec2(1., .75); c *= 1. - vig * pow(min(length(q) * 1.45, 1.), 2.4); vec3 p = curve(c); p = p * p * (3. - 2. * p) * .35 + p * .65; float l = dot(p, vec3(.2126, .7152, .0722)); p = clamp(l + (p - l) * sat, 0., 1.); float g = h(gl_FragCoord.xy + fract(now) * 713.) + h(gl_FragCoord.xy * 1.7 + 91. + fract(now * 1.3) * 357.) - 1.; p += g * .018 * (.35 + .65 * sqrt(l)) * (1. - .6 * l); o = vec4(p * black, 1.); }`;

// ---------- the inside of a cylinder: worked out for each point from the way of the eye, with relief hills, ribs, night stars, and architectural endcap
const IN = NOISE + `
uniform sampler2D lands, cloud; uniform float spin, now; const float TAU = 6.2831853, R = 3980., X0 = -2100., X1 = -34500.;
float turnOf(vec3 p){ return fract(atan(p.z, p.y) / TAU - spin / TAU + 1.); }
vec3 beamOf(int k){ float a = (float(k) / 3. + .2592) * TAU + spin; return vec3(0., cos(a), sin(a)); } // the way to the middle of window k
// the mirrors give each valley its own time of the day: one has noon, one evening, one night
const vec3 BC[3] = vec3[3](vec3(3.2, 2.80, 2.20), vec3(2.5, 1.66, .92), vec3(.045, .065, .120)); const vec3 SK[3] = vec3[3](vec3(.30, .46, .72), vec3(.56, .43, .36), vec3(.006, .011, .024));
float beam(vec3 p, int k, float soft){ vec3 b = beamOf(k); float s = dot(p, vec3(0., -b.z, b.y)) / R; return smoothstep(.449 + soft, .449 - soft, abs(s)); }
float cloudAt(float x, float a, float s){ vec2 u = vec2(x / 26000. + now * .00022, a * .8 + .06); float c = texture(cloud, u).r * .62 + texture(cloud, u * 2.7 + .4).r * .34 + texture(cloud, u * 9.1 + .7).r * .16; return smoothstep(.62, 1.24, c) * .78 * s * smoothstep(0., 3000., X0 - x); }
float ridge(vec3 q){ float n = fb(q); return 1. - abs(n * 2. - 1.); }
vec3 nightStars(vec3 d, float px){
  vec3 c = vec3(0.);
  for (int k = 0; k < 2; k++) {
    float z = float(k) * 85. + 95.;
    vec3 q = abs(d), w = q.x > max(q.y, q.z) ? vec3(d.yz / d.x, sign(d.x)) : q.y > q.z ? vec3(d.xz / d.y, 2. * sign(d.y)) : vec3(d.xy / d.z, 3. * sign(d.z));
    vec2 g = w.xy * z, id = floor(g);
    float h = h3(vec3(id, w.z * 7. + float(k) + 11.));
    if (h > .972 - .01 * float(k)) {
      vec2 f = fract(g) - .5 - (vec2(h3(vec3(id, 5.)), h3(vec3(id, 9.))) - .5) * .65;
      float m = pow(h3(vec3(id, 2.)), 8.) * 1.9 + .02, tone = h3(vec3(id, 3.));
      c += mix(vec3(1., .84, .65), vec3(.72, .86, 1.2), tone) * m * exp(-dot(f, f) * 28.);
    }
  }
  return c;
}
// the colour of the land or the window where a way from e along d meets the wall at p
vec3 wall(vec3 p, vec3 d, float px, bool far){
  float a = turnOf(p) * 3., k = floor(a), f = fract(a) / 3., x = (X0 - p.x) / (X0 - X1); vec3 up = -vec3(0., p.yz) / length(p.yz);
  vec3 tang = vec3(0., -up.z, up.y);
  if (f < .185) {
    float v = f / .185; vec2 u = vec2(x, (k + clamp(v, .002, .998)) / 3.);
    float s = px / 32400., cr = max(-dot(d, up), .05);
    vec2 gx = vec2(s / max(sqrt(1. - d.x * d.x) , .05), 0.), gy = vec2(0., px / (4650. * 3.));
    if (abs(d.x) > .5) gx = vec2(s / cr, 0.); else gy /= cr;
    vec3 c = pow(textureGrad(lands, u, gx, gy).rgb, vec3(2.2));
    int q = int(mod(k + 1., 3.));
    float l = beam(p, q, .05), sh = cloudAt(p.x, turnOf(p), 1.);
    // 3D terrain relief normal perturbation (hills, ridges, river cuts, edge walls) so valleys are never flat
    float wet = smoothstep(.006, .02, c.b - c.r) * step(c.r, .02);
    float edgeWall = smoothstep(.08, .0, min(v, 1. - v));
    vec3 nrm = up;
    if (!far) {
      float h0 = ridge(vec3(x * 78., v * 22., k * 3.1)) * .65 + fb(vec3(x * 240., v * 68., k + 2.)) * .35;
      float hx = (ridge(vec3((x + .0016) * 78., v * 22., k * 3.1)) * .65 + fb(vec3((x + .0016) * 240., v * 68., k + 2.)) * .35) - h0;
      float hv = (ridge(vec3(x * 78., (v + .005) * 22., k * 3.1)) * .65 + fb(vec3(x * 240., (v + .005) * 68., k + 2.)) * .35) - h0;
      float relief = (1. - wet) * (1. - edgeWall * .7);
      nrm = normalize(up + vec3(-hx * 5.2, 0., 0.) * relief + tang * (-hv * 3.6 * relief + (v < .5 ? 1. : -1.) * edgeWall * .65));
      float micro = fb(vec3(x * 1900., v * 320., k));
      c *= (.74 + .52 * micro) * (.82 + .36 * h0);
    }
    vec3 sunDir = normalize(vec3(-.28, beamOf(q).yz));
    float slopeLit = max(dot(nrm, sunDir), .08);
    // structural arch rib bands & retaining wall trim every 1600 m along the valley flanks
    float ribP = abs(fract(p.x / 1600.) - .5) * 1600.;
    float rib = smoothstep(32. + px * .6, 16., ribP) * (edgeWall * .95 + .18);
    vec3 li = BC[q] * l * slopeLit * (1. - .75 * sh) + SK[q] * (.62 + .35 * max(dot(nrm, up), 0.)) + vec3(.026, .029, .034);
    vec3 r = reflect(d, nrm);
    float grey = c.g / max(max(c.r, c.b), .01), town = smoothstep(1.18, 1.01, grey) * smoothstep(.045, .10, c.g) * smoothstep(1.55, 1.18, c.r / max(c.b, .01));
    // richer night city grids and arterial roads on the night valley (q == 2) and dusk valley (q == 1)
    float gridRoad = max(smoothstep(.04, .0, abs(fract(p.x / 210.) - .5)), smoothstep(.05, .0, abs(fract(v * 24.) - .5))) * town;
    float nightMul = q == 2 ? 1.55 : q == 1 ? .42 : 0.;
    vec3 lamp = vec3(1., .64, .28) * town * nightMul * (.32 + 2.6 * pow(h3(floor(vec3(p.x / 14., v * 330., k))), 5.) * clamp(24. / max(px, 1.), .25, 1.) + .75 * gridRoad);
    // rim retaining-wall lights along the border between land and glass
    float borderLamp = smoothstep(.018, .004, min(v, 1. - v)) * (.3 + .7 * step(.45, fract(p.x / 180.)));
    lamp += vec3(1., .76, .46) * borderLamp * (q == 2 ? .55 : .15);
    c = c * li + lamp + wet * (pow(max(dot(r, sunDir), 0.), 28.) * BC[q] * l * 1.15 + SK[q] * .85 * pow(1. - cr, 3.));
    c = mix(c, vec3(.14, .15, .16) * (BC[q] * l * .6 + SK[q] * .5 + .04), rib * .75);
    return c;
  }
  // Window bay (f >= .185): deep structural mullions, beveled frames, and starry night sky on night window (q == 2)
  float w = (f - .185) / .14833, y = w * 3725.; int q = int(k); vec3 b = beamOf(q);
  float s = max(dot(normalize(vec3(0., d.yz) + 1e-5), b), 0.);
  vec3 c;
  if (q == 2) {
    // True night window: deep dark space with stars and faint Earth/nebula tint behind glass
    c = vec3(.003, .006, .014) + nightStars(d, px) * .85 + vec3(.005, .008, .018) * (1. - abs(w * 2. - 1.)) * .6;
  } else {
    c = mix(SK[q] * .48, SK[q] * 1.12, w * (1. - w) * 4.) + BC[q] * pow(s, 9.) * .52 + BC[q] * 10. * smoothstep(.99965, .9999, dot(d, b));
  }
  vec2 g = abs(fract(vec2(p.x / 620., y / 620.)) - .5) * 620.;
  vec2 h = abs(fract(vec2(p.x / 78., y / 78.)) - .5) * 78.;
  float majorF = smoothstep(px * 1.5 + 24., 18., 310. - max(g.x, g.y));
  float minorF = .55 * smoothstep(px * 1.2 + 2.8, 2., 39. - max(h.x, h.y)) * clamp(28. / max(px, 1.), .16, 1.);
  float t = max(majorF, minorF);
  // give the massive 620m girders subtle metallic rim lighting instead of flat black silhouettes
  vec3 frameCol = vec3(.07, .08, .095) * (q == 2 ? .35 : 1.0) + BC[q] * .055 * majorF * (.4 + .6 * s);
  return mix(c, frameCol, clamp(t * .92, 0., 1.));
}
`;
export const INSIDE_F = HEAD + `in vec3 D; out vec4 o; uniform vec3 eye; uniform vec4 cam; ` + IN + `
void main(){ vec3 d = normalize(D); float a = dot(d.yz, d.yz), b = dot(eye.yz, d.yz), c = dot(eye.yz, eye.yz) - R * R, t = a > 1e-7 ? (-b + sqrt(max(b * b - a * c, 0.))) / a : 1e9, e = d.x < 0. ? (X1 - eye.x) / d.x : (X0 + 900. - eye.x) / d.x; vec3 q;
  if (t < e) { vec3 p = eye + d * t; q = wall(p, d, t * cam.y * cam.z, t > 11000.); }
  else {
    // Sculpted architectural endcap bulkhead: deep concentric bays, 12 heavy radial girders, solid rim joint, dark axial tunnel portal
    vec3 p = eye + d * e; float r = length(p.yz) / R, ang = fract(atan(p.z, p.y) / TAU - spin / TAU + 1.);
    float tier = floor(r * 6.) / 6., ringGroove = smoothstep(.38, .48, abs(fract(r * 6.) - .5));
    float spoke12 = smoothstep(.026, .006, abs(fract(ang * 12.) - .5));
    float spokeSide = smoothstep(.038, .016, abs(fract(ang * 12. + .012) - .5));
    float spoke36 = smoothstep(.016, .004, abs(fract(ang * 36.) - .5)) * smoothstep(.20, .38, r);
    float litAng = .32 + .68 * max(dot(normalize(vec3(0., p.yz) + 1e-5), beamOf(0)), 0.);
    vec3 hull = mix(vec3(.045, .052, .062), vec3(.14, .155, .17), .25 + .55 * tier) * (.68 + .52 * fb(vec3(p.yz / 320., 2.)));
    hull = mix(hull, vec3(.018, .022, .028), ringGroove * .72);
    hull = mix(hull, vec3(.022, .026, .032), spokeSide * .55);
    hull = mix(hull, vec3(.24, .25, .26), max(spoke12, spoke36 * .55) * .68);
    // heavy solid structural collar joining the endcap cleanly into the outer cylinder wall
    float rimJoint = smoothstep(.86, .99, r);
    hull = mix(hull, vec3(.05, .055, .065) * (.7 + .6 * spoke12), rimJoint * .85);
    q = hull * (.45 + .95 * litAng);
    // crisp warm structural bay lights along the concentric rings and docking collar
    float collar = smoothstep(.010, .002, abs(r - .070)) * step(.35, fract(ang * 24.));
    float ringLights = smoothstep(.008, .001, abs(fract(r * 6.) - .5)) * step(.78, h3(floor(vec3(ang * 96., r * 24., 1.))));
    q += vec3(1., .74, .42) * (collar * 1.1 + ringLights * .48);
    // dark recessed axial tunnel opening (r < .044) with chamfered steel collar
    float portal = smoothstep(.048, .036, r);
    float rimGlow = smoothstep(.056, .044, r) * smoothstep(.032, .042, r);
    vec3 tunnelDepth = vec3(.012, .015, .022) + vec3(.06, .055, .045) * smoothstep(.038, .0, r) * .3;
    q = mix(q, tunnelDepth, portal) + vec3(.78, .66, .48) * rimGlow * .32;
  }
  o = vec4(max(q, 0.), 1.); }`;
// air, shafts of light and clouds between the eye and the land; alpha says how much of what lies behind gets through
export const AIR_F = HEAD + `in vec3 D; out vec4 o; uniform vec3 eye; uniform vec4 cam; ` + IN + `
vec2 hit(vec3 d, float r){ float a = dot(d.yz, d.yz), b = dot(eye.yz, d.yz), c = dot(eye.yz, eye.yz) - r * r, q = b * b - a * c; if (q < 0. || a < 1e-7) return vec2(1e9); q = sqrt(q); return vec2(-b - q, -b + q) / a; }
void main(){ vec3 d = normalize(D); vec2 w = hit(d, R); float e = d.x < 0. ? (X1 - eye.x) / d.x : 6000., t1 = min(w.y, e), T = 1.; vec3 S = vec3(0.); float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  vec2 k = hit(d, 2850.); float tc = k.y, ca = 0., cl = 0.; if (tc < t1) { vec3 p = eye + d * tc; float g = turnOf(p); ca = cloudAt(p.x, g, 1.); float up = cloudAt(p.x + 260., g, 1.); cl = clamp((ca - up) * 1.35 + .58, .18, 1.05); ca = (1. - exp(-ca * 1.85 / max(abs(dot(d, vec3(0., p.yz) / length(p.yz))), .38))) * .72; }
  bool done = false; for (int i = 0; i < 14; i++) { float f = (float(i) + .35 + .5 * j) / 14., t = t1 * f * f, dt = t1 * (2. * f) / 14.; vec3 p = eye + d * t; float r = length(p.yz) / R, rho = 4.0e-5 * exp((r - 1.) * 1.65) ; if (!done && t > tc) { done = true; vec3 lb = vec3(0.); for (int q = 0; q < 3; q++) lb += BC[q] * beam(p, q, .12) + SK[q] * .28; S += T * ca * (lb * cl * .50 + vec3(.02, .026, .04)) * .52; T *= 1. - ca; }
    vec3 l = vec3(.022, .032, .050); for (int q = 0; q < 3; q++) { vec3 b = beamOf(q); float m = beam(p, q, .025); float ph = .34 + 1.85 * pow(max(dot(d, b), 0.), 5.); l += (BC[q] * .26 * ph + SK[q] * .15) * m * (.70 + .30 * sin(p.x / 1240.) * sin(p.x / 1240.)); } float x = exp(-rho * dt); S += T * (1. - x) * l; T *= x; }
  o = vec4(S, T); }`;
export const HOUSE_V = HEAD + `
layout(location=0) in vec4 a; layout(location=1) in vec2 b; uniform mat4 V; uniform vec3 eye; uniform float spin; out vec3 N, C; out vec3 U; flat out vec4 G; const float TAU = 6.2831853;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){ int f = gl_VertexID / 6, i = gl_VertexID % 6; vec2 q = vec2(i == 1 || i == 2 || i == 4 ? 1. : -1., i == 2 || i == 4 || i == 5 ? 1. : -1.); float x = a.x * 32400., s = a.y * 3., k = floor(s), y = fract(s) * .185 + k / 3., t = b.y * 6.5535, kind = 0.; float raw = b.y * 65535.; kind = mod(raw, 10.); t = raw / 10000.; vec2 half_ = a.zw * 65.535; float H = b.x * 327.675;
  vec3 p, n; float top = kind > 1.5 ? .82 : 1.; if (f == 0) { p = vec3(q * top, 1.); n = vec3(0., 0., 1.); } else { float g = float(f - 1) * TAU / 4.; vec2 d = vec2(cos(g), sin(g)), e = vec2(-d.y, d.x); p = vec3(d + e * q.x, q.y * .5 + .5); p.xy *= mix(1., top, p.z); n = vec3(d, 0.); } U = vec3(f == 0 ? q * half_ : vec2(q.x * (f % 2 == 1 ? half_.y : half_.x), p.z * H), float(f)); p *= vec3(half_, H); vec2 r = vec2(cos(t), sin(t)); p.xy = vec2(p.x * r.x - p.y * r.y, p.x * r.y + p.y * r.x); n.xy = vec2(n.x * r.x - n.y * r.y, n.x * r.y + n.y * r.x);
  float w = y * TAU + spin + p.y / 3980., c = cos(w), z = sin(w), R = 3980. - p.z; vec3 P = vec3(-2100. - x - p.x, R * c, R * z); N = vec3(-n.x, -n.z * c - n.y * z, -n.z * z + n.y * c); float g = h(a.xy); C = kind < .5 ? mix(vec3(.30, .14, .085), vec3(.34, .32, .29), step(.45, g)) : mix(vec3(.36, .35, .33), vec3(.22, .25, .28), g); if (f > 0) C = mix(vec3(.46, .43, .38), vec3(.33, .33, .34), h(a.yx)); G = vec4(g, kind, k, 0.); gl_Position = V * vec4(P - eye, 1.); }`;
export const HOUSE_F = HEAD + `in vec3 N, C, U; flat in vec4 G; out vec4 o; uniform float spin; const float TAU = 6.2831853;
void main(){ float a = ((G.z + 1.) / 3. + .2592) * TAU + spin; vec3 l = normalize(vec3(-.55, cos(a), sin(a))), n = normalize(N); vec3 c = C; float lit = 0.; if (U.z > .5) { vec2 q = U.xy / vec2(3.4, 3.3); vec2 w = fwidth(q), f = abs(fract(q) - .5); float m = step(f.x, .31) * step(f.y, .27), k = clamp(1.4 - max(w.x, w.y) * 1.3, 0., 1.); c = mix(c, vec3(.045, .06, .08), mix(.33, m, k) * .9); float on = step(.55, fract(sin(dot(floor(q) + G.x * 91., vec2(12.9898, 78.233))) * 43758.5453)); lit = mix(.13, m * on, k); } int k = int(mod(G.z + 1., 3.)); vec3 B = k == 0 ? vec3(3.2, 2.80, 2.20) : k == 1 ? vec3(2.9, 1.42, .52) : vec3(.045, .065, .120), K = k == 0 ? vec3(.30, .46, .72) : k == 1 ? vec3(.70, .40, .27) : vec3(.006, .011, .024); o = vec4(c * (B * max(dot(n, l), 0.) + K * .7 + .02) + vec3(1., .64, .28) * lit * (k == 2 ? 1.45 : k == 1 ? .55 : 0.), 1.); }`;
// the windows from outside: phase-matched haze so night windows stay genuinely dark with warm golden cities inside
export const GLASS_V = HEAD + `uniform mat4 V; uniform vec3 eye; uniform float spin; out vec3 P; const float TAU = 6.2831853; void main(){ int s = gl_InstanceID / 16, j = gl_InstanceID % 16, i = gl_VertexID; float a = (float(s) / 3. + .185 + .14833 * (float(j) + float(i & 1)) / 16.) * TAU + spin; P = vec3(mix(-2300., -34300., float(i >> 1)), 4052. * cos(a), 4052. * sin(a)); gl_Position = V * vec4(P - eye, 1.); }`;
export const GLASS_F = HEAD + `in vec3 P; out vec4 o; uniform vec3 eye, sun, sunc; uniform vec4 cam; ` + IN + `
void main(){ vec3 d = normalize(P - eye); float far = length(P - eye), px = far * cam.y * cam.z; vec3 n = vec3(0., P.yz) / length(P.yz); if (dot(n, d) > 0.) { o = vec4(0., 0., 0., 1.); return; } float a = dot(d.yz, d.yz), b = dot(P.yz, d.yz), c = dot(P.yz, P.yz) - R * R, t = (-b + sqrt(max(b * b - a * c, 0.))) / a; vec3 q = P + d * t, e;
  int winPhase = int(floor(turnOf(P) * 3.));
  int valPhase = int(mod(floor(turnOf(q) * 3.) + 1., 3.));
  vec3 hazeC = valPhase == 0 ? vec3(.28, .38, .52) : valPhase == 1 ? vec3(.32, .20, .12) : vec3(.006, .010, .022);
  if (q.x < X1 || q.x > X0) e = valPhase == 2 ? vec3(.015, .02, .03) : vec3(.18, .22, .28);
  else e = wall(q, d, px * (far + t) / far, true);
  float T = exp(-t * (valPhase == 2 ? 4.e-5 : 7.e-5));
  e = min(e, vec3(3.)) * T * (valPhase == 2 ? 1.35 : 1.) + hazeC * (1. - T);
  float sunFace = max(dot(n, sun), 0.);
  vec3 r = reflect(d, n);
  float specScale = winPhase == 2 ? .32 : 1.;
  e = e * (winPhase == 2 ? .72 : .80) + sunc * pow(max(dot(r, sun), 0.), 700.) * 9. * specScale * smoothstep(-.05, .25, sunFace);
  float y = fract(turnOf(P) * 3.) * 8380.; vec2 g = abs(fract(vec2(P.x / 620., y / 620.)) - .5) * 620., h = abs(fract(vec2(P.x / 78., y / 78.)) - .5) * 78.;
  float f = max(smoothstep(px + 26., 24., 310. - max(g.x, g.y)), .5 * smoothstep(px + 3., 2., 39. - max(h.x, h.y)) * clamp(20. / px, .2, 1.));
  o = vec4(mix(e, vec3(.09, .095, .105) * (sunFace * sunc + .035), f), 1.); }`;
