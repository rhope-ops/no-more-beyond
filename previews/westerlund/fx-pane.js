// The pane: the scene is drawn into a picture that keeps its depth. Then gas and fire are drawn at half size with that depth, so a cloud ends softly at the hull and hull parts stand inside it.
// Last, both go together. What bends light (a shield that is hit, Xenoform space) writes into a second small picture, and the whole view behind it is moved by that amount.
// One pane for a scene. Cost: one more full-size target, one or two half-size targets, two full-screen draws. The scene itself is drawn once, as before.
import { THREE, quality, LEVEL } from './fx-core.js';

const FULL = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}';
// for shaders that draw into the half-size picture: how far the ray may go before it meets the scene
export const DEPTH = 'uniform highp sampler2D uZ;uniform vec2 uNF;uniform vec3 uFwd;uniform float uK,uQ;float wall(vec3 d){float z=texelFetch(uZ,min(ivec2(gl_FragCoord.xy*uK),textureSize(uZ,0)-1),0).r;return z>=1.?1e9:uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x))/max(.05,dot(d,uFwd));}\n';
export class Pane {
  // off: no gas and no bent light, for a measurement
  // draw(renderer) may replace the plain drawing of scene and cam
  constructor(scene, cam) {
    this.inner = scene; this.eye = cam; const T = { type: THREE.HalfFloatType, depthBuffer: false }; this.rt = new THREE.WebGLRenderTarget(16, 9, { type: THREE.HalfFloatType, samples: 4 }); this.rt.depthTexture = new THREE.DepthTexture(16, 9, THREE.FloatType); this.rt.depthTexture.minFilter = this.rt.depthTexture.magFilter = THREE.NearestFilter; this.half = new THREE.WebGLRenderTarget(8, 5, T); this.bend = new THREE.WebGLRenderTarget(8, 5, T);
    this.gas = new THREE.Scene(); this.warp = new THREE.Scene(); this.share = { uZ: { value: this.rt.depthTexture }, uNF: { value: new THREE.Vector2(1, 1e5) }, uFwd: { value: new THREE.Vector3() }, uEye: { value: new THREE.Vector3() }, uK: { value: 2 }, uQ: quality, uT: { value: this.rt.texture } };
    this.u = { uT: this.share.uT, uZ: this.share.uZ, uNF: this.share.uNF, uK: this.share.uK, uG: { value: this.half.texture }, uB: { value: this.bend.texture }, uOn: { value: new THREE.Vector2() } }; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.geo = new THREE.PlaneGeometry(2, 2);
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: FULL, fragmentShader: `varying vec2 vU;uniform sampler2D uT,uG,uB;uniform highp sampler2D uZ;uniform vec2 uNF,uOn;uniform float uK;float lz(float z){return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}
vec3 S(vec2 p){p=1.-abs(1.-abs(p));return min(texture2D(uT,p).rgb,vec3(60.));}
void main(){vec2 uv=vU;vec3 add=vec3(0.);if(uOn.y>.5){vec4 b=texture2D(uB,vU);uv+=b.xy;add=vec3(b.z);}vec3 c;vec2 dv=uv-vU;if(dot(dv,dv)>1e-7){vec2 cs=dv*min(.05,.0005/length(dv));c=vec3(S(uv-cs).r,S(uv).g,S(uv+cs).b);}else c=S(uv);
 if(uOn.x>.5){vec2 hs=vec2(textureSize(uG,0)),p=vU*hs-.5,f=fract(p);ivec2 i=ivec2(floor(p+.5));f=p+.5-vec2(i);float z0=lz(texture2D(uZ,vU).r),w=0.;vec4 g=vec4(0.);/* 3 x 3 with a box two wide: the four start places of the rays then count the same, so their pattern goes away */for(int k=0;k<9;k++){ivec2 o=ivec2(k%3-1,k/3-1),j=clamp(i+o,ivec2(0),ivec2(hs)-1);float z=lz(texelFetch(uZ,min(ivec2((vec2(j)+.5)*uK),textureSize(uZ,0)-1),0).r),b=(o.x==0?1.:o.x==1?f.x:1.-f.x)*(o.y==0?1.:o.y==1?f.y:1.-f.y)/(.003+abs(z-z0)/z0);g+=texelFetch(uG,j,0)*b;w+=b;}g/=max(w,1e-5);c=c*(1.-clamp(g.a,0.,1.))+g.rgb;}
 gl_FragColor=vec4(c+add,1.);if(!(dot(abs(gl_FragColor.rgb),vec3(1.))<1e5))gl_FragColor=vec4(0.,0.,0.,1.);}` });
    const m = new THREE.Mesh(this.geo, this.mat), z = new THREE.Vector2(), c0 = new THREE.Color(); m.frustumCulled = false; this.scene.add(m);
    m.onBeforeRender = (r) => { const cur = r.getRenderTarget(), w = cur ? cur.width : r.getDrawingBufferSize(z).x, h = cur ? cur.height : r.getDrawingBufferSize(z).y, { rt, half, bend, eye, share, u } = this; const q = 4 - 2 * quality.value, hw = Math.ceil(w / q), hh = Math.ceil(h / q); const n = LEVEL.lite ? 0 : 4; if (rt.samples !== n) { rt.samples = n; rt.dispose(); } if (rt.width !== w || rt.height !== h) rt.setSize(w, h); if (half.width !== hw || half.height !== hh) { half.setSize(hw, hh); bend.setSize(hw, hh); } share.uK.value = w / hw;
      if (eye.isPerspectiveCamera && Math.abs(eye.aspect - w / h) > 1e-3) { eye.aspect = w / h; eye.updateProjectionMatrix(); } r.setRenderTarget(rt); r.clear(); r.render(this.inner, eye); share.uNF.value.set(eye.near, eye.far); share.uEye.value.setFromMatrixPosition(eye.matrixWorld); eye.getWorldDirection(share.uFwd.value);
      const some = (s) => !this.off && s.children.some((x) => x.visible), a = r.getClearAlpha(); r.getClearColor(c0); r.setClearColor(0, 0); u.uOn.value.set(0, 0); if (some(this.gas)) { u.uOn.value.x = 1; r.setRenderTarget(half); r.clear(); r.render(this.gas, eye); } if (some(this.warp)) { u.uOn.value.y = 1; r.setRenderTarget(bend); r.clear(); r.render(this.warp, eye); } r.setClearColor(c0, a); r.setRenderTarget(cur); };
  }
  free() { for (const x of [this.rt, this.rt.depthTexture, this.half, this.bend, this.geo, this.mat]) x.dispose(); }
}
