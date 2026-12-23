// The ring from near: one flat sheet, one draw call, no texture. Its colour, depth and light come from the body (field-body.js), so it is the ring in the sky.
// The narrow gaps are only in the picture: they are narrower than a ship, so for the rules the ring stays whole
// law: what the sheet hides = 1 - e^-(tau / sin of the angle), so it is thin from above and a wall from the side. law: the light that thin layers give back = the formula of the far ring in space-gen.js
import { THREE } from './show-damage-kit.js';
import { rnd } from './noise.js';
const BARE = { colour: '#8c7a6c', colours: ['#a08a70', '#5c4e42'], fine: .2, pieces: { shape: 'lump', r0: .7, r1: 9, many: .5 } }, LIT = { sun: [-.5, .52, .69], world: null, colour: '#ffffff', power: 1 };
export const SHINE = 1.7, NEAR = [2.2e4, 4.5e4];                        // SHINE: brightness of a ring in full light, one number for the near ring and the far one. NEAR: the sheet fades between these distances, m, and the far ring goes on
const c3 = (h, k = 1) => new THREE.Color(h).multiplyScalar(k), sunOf = (l) => c3(l.colour).lerp(c3('#fff'), .3).multiplyScalar(SHINE * l.power * (l.night ? .3 : 1)); // night: the fight lies in the shadow of the body, and the ring is dark there
export function ringMesh(scene, { y, tau }, ring, light) {
  const q = ring || BARE, l = light || LIT, w = l.world || [-.26, 0, -.96], n = Math.hypot(w[0], w[2]) || 1, g = new THREE.PlaneGeometry(9.4e4, 9.4e4), m = new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: tau }, uA: { value: c3(q.colour) }, uB: { value: c3(q.colours[0]).add(c3(q.colours[1])).multiplyScalar(.5) }, uS: { value: new THREE.Vector3(...l.sun) }, uL: { value: sunOf(l) }, uF: { value: q.fine }, uW: { value: new THREE.Vector2(w[0] / n * 1.6e5, w[2] / n * 1.6e5) }, uN: { value: new THREE.Vector2(...NEAR) } },
    vertexShader: 'varying vec3 vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 vP;uniform float uT,uF;uniform vec3 uA,uB,uS,uL;uniform vec2 uW,uN;float h(float n){return fract(sin(n*12.9898)*43758.5453);}float n1(float x){float i=floor(x),f=fract(x);f*=f*(3.-2.*f);return mix(h(i),h(i+1.),f);}float sq(float x){return x*x;}
float h2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float n2(vec2 x){vec2 i=floor(x),f=fract(x);f*=f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){float d=distance(cameraPosition,vP),r=length(vP.xz-uW);vec3 e=(vP-cameraPosition)/d;float near=smoothstep(2.4e4,2e3,d),b=n1(r/2600.)*.45+n1(r/610.)*.3+(n1(r/140.)*.15+n2(vP.xz/90.)*.1)*near+.125*(1.-near);
float q1=abs(n1(r/1700.+3.)-.5),q2=abs(n1(r/420.+7.)-.5),px=fwidth(r),gap=mix(1.,smoothstep(.004,.03+px/1700.,q1),smoothstep(500.,120.,px))*mix(1.,smoothstep(.003,.05,q2),smoothstep(160.,30.,px));float t=uT*(.4+1.2*b)*gap*gap,mu=max(abs(e.y),.012),v0=max(abs(uS.y),.03),A=1.-exp(-t/mu),I;if((cameraPosition.y-vP.y)*uS.y>0.)I=v0/(v0+mu)*(1.-exp(-t*(1./v0+1./mu)));else{float k=mu-v0;k=abs(k)<.004?.004:k;I=v0/k*(exp(-t/mu)-exp(-t/v0));}
float ph=dot(e,uS),f=mix(.85+.5*sq(max(-ph,0.)),.35+4.*pow(max(ph,0.),14.),clamp(uF+.12,0.,1.)),o=smoothstep(uN.y,uN.x,length(vP.xz))*smoothstep(20.,260.,d);
vec3 c=mix(uB,uA,.35+.65*b)*uL*(.55+.9*b)*(abs(I)*f*.95+.012);gl_FragColor=vec4(c,A);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*o,A*o);}` });
  const o = new THREE.Mesh(g, m); o.rotation.x = -Math.PI / 2; o.position.set(0, y, 0); o.renderOrder = 2; scene.add(o); return { o, free() { o.removeFromParent(); g.dispose(); m.dispose(); } };
}
// The pieces of the ring round one ship. They stay where they are in the ring, and the ship flies past them: the shader takes each piece from the next cell when it leaves the square round the ship. One draw call; for each frame only move() with the place of the ship
// They are a part of the depth of the ring in the rules, and no rule looks at one of them: the largest is 22 m
export const SQUARE = 1300; export function pieceMesh(scene, { y, half }, ring, light, { count = 2200, seed = 1 } = {}) {
  const q = (ring || BARE).pieces, C = (ring || BARE).colours, l = light || LIT, r = rnd(seed), n = Math.max(1, Math.round(count * q.many)), base = new THREE.IcosahedronGeometry(1, 0), P = base.attributes.position, g = new THREE.InstancedBufferGeometry(), A = new Float32Array(n * 4), B = new Float32Array(n * 4);
  { const cut = Array.from({ length: 8 }, () => { const v = new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize(); return [v, .6 + .35 * r()]; }), v = new THREE.Vector3(), lump = new Map(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); let k = 1; if (q.shape === 'block') for (const [a, w] of cut) { const x = a.dot(v); if (x > .05) k = Math.min(k, w / x); } else { const id = v.toArray().map((x) => x.toFixed(2)).join(); if (!lump.has(id)) lump.set(id, .72 + .4 * r()); k = lump.get(id); } P.setXYZ(i, v.x * k, v.y * k * .85, v.z * k * .8); } base.computeVertexNormals(); }
  g.setAttribute('position', P); g.setAttribute('normal', base.attributes.normal); for (let i = 0; i < n; i++) { const R = Math.min(q.r1, q.r0 * Math.pow(r() + 1e-3, -1 / 1.5)); A.set([r() * SQUARE, (r() + r() - 1) * half, r() * SQUARE, R], i * 4); B.set([r() * 6.283, r() * 2 - 1, r() * 6.283, r()], i * 4); } /* law: many small ones and few large ones, a power law as in real rings */ g.setAttribute('at', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('tu', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ uniforms: { uO: { value: new THREE.Vector3(0, y, 0) }, uA: { value: c3(C[0]) }, uB: { value: c3(C[1]) }, uS: { value: new THREE.Vector3(...l.sun) }, uL: { value: sunOf(l) } },
    vertexShader: `attribute vec4 at,tu;uniform vec3 uO,uA,uB,uS,uL;varying vec3 vC;const float W=${SQUARE.toFixed(1)};void main(){vec2 c=mod(at.xz-uO.xz,W)-W*.5;float k=smoothstep(W*.5,W*.42,max(abs(c.x),abs(c.y)));float z=tu.y,s=sqrt(1.-z*z);vec3 a=vec3(s*cos(tu.x),z,s*sin(tu.x));float co=cos(tu.z),si=sin(tu.z);
vec3 p=position*co+cross(a,position)*si+a*dot(a,position)*(1.-co),n=normal*co+cross(a,normal)*si+a*dot(a,normal)*(1.-co);p=p*at.w*k+vec3(uO.x+c.x,uO.y+at.y,uO.z+c.y);vC=mix(uA,uB,tu.w)*uL*(max(dot(n,uS),0.)*.95+.10+.08*max(n.y,0.));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }), o = new THREE.Mesh(g, m); o.frustumCulled = false; scene.add(o); base.dispose(); return { o, n, move(x, z) { const u = m.uniforms.uO.value; u.x = x; u.z = z; }, free() { o.removeFromParent(); g.dispose(); m.dispose(); } };
}
// A ball of gas: one ball, one draw call, no texture. law: alpha = 1 - e^-(way through the ball x depth), and the camera can be inside
const even = (h, k) => { const c = c3(h); return c.multiplyScalar(k / Math.max(c.r, c.g, c.b, .001)); }; // the hue of the body, always bright enough to see the cloud
export function gasMesh(scene, { c, r, per }, two = null) {
  const g = new THREE.SphereGeometry(r, 32, 20), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.BackSide, uniforms: { uC: { value: new THREE.Vector3(...c) }, uR: { value: r }, uT: { value: per * .5 }, uLo: { value: two ? even(two[0], .07) : c3('#3f3449') }, uHi: { value: two ? even(two[1], .24) : c3('#7b6570') } },
    vertexShader: 'varying vec3 vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 vP;uniform vec3 uC;uniform vec3 uLo,uHi;uniform float uR,uT;float h(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5453);}float n(vec3 x){vec3 i=floor(x),f=fract(x);f*=f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 d=normalize(vP-cameraPosition),o=cameraPosition-uC;float b=dot(o,d),q=uR*uR-dot(o,o)+b*b;if(q<=0.)discard;float s=sqrt(q),a=max(0.,-b-s),e=-b+s,w=(e-a)/(2.*uR);vec3 p=(cameraPosition+d*mix(a,e,.5)-uC)/uR;float t=.55*n(p*3.+7.)+.3*n(p*7.)+.15*n(p*15.);float k=1.-exp(-w*w*uT*uR*(.35+1.3*t));gl_FragColor=vec4(mix(uLo,uHi,t),k*.9);}` });
  const o = new THREE.Mesh(g, m); o.position.set(...c); o.renderOrder = 3; scene.add(o); return { o, set(q) { o.visible = !!q; if (!q) return; o.scale.setScalar(q.r / r); o.position.set(q.c[0], q.c[1], q.c[2]); m.uniforms.uC.value.copy(o.position); m.uniforms.uR.value = q.r; m.uniforms.uT.value = q.per * .5; } /* dust that spreads. null: none */, free() { o.removeFromParent(); g.dispose(); m.dispose(); } };
}
// mines: dark balls with a red light, one mesh for all. show(i, false): it has flown away
export function mineMesh(scene, list) {
  const g = new THREE.IcosahedronGeometry(5, 1), m = new THREE.MeshStandardMaterial({ color: '#20201f', roughness: .8, metalness: .6, emissive: '#ff2a18', emissiveIntensity: .55 }), o = new THREE.InstancedMesh(g, m, list.length), x = new THREE.Matrix4(); list.forEach(({ c }, i) => o.setMatrixAt(i, x.makeTranslation(...c))); o.frustumCulled = false; scene.add(o);
  return { o, show(i, on) { x.makeScale(on ? 1 : 0, on ? 1 : 0, on ? 1 : 0); if (on) x.setPosition(...list[i].c); o.setMatrixAt(i, x); o.instanceMatrix.needsUpdate = true; }, free() { o.removeFromParent(); o.dispose(); g.dispose(); m.dispose(); } };
}
