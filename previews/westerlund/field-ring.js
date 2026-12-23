// A ring of ice and dust, seen from near: one flat sheet, one draw call, no texture. law: light that goes through = e^-(tau / cos of the angle), so it is thin from above and a wall from the side
import { THREE } from './show-damage-kit.js';
export function ringMesh(scene, { y, tau }) {
  const g = new THREE.PlaneGeometry(9e4, 9e4), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: tau } },
    vertexShader: 'varying vec3 vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 vP;uniform float uT;float h(float n){return fract(sin(n*12.9898)*43758.5453);}float n1(float x){float i=floor(x),f=fract(x);f*=f*(3.-2.*f);return mix(h(i),h(i+1.),f);}
void main(){float d=distance(cameraPosition,vP),r=length(vP.xz-vec2(-3e4,-1.1e5)),b=n1(r/2600.)*.5+n1(r/610.)*.3+n1(r/140.)*.2*smoothstep(2.4e4,3e3,d);vec3 v=normalize(cameraPosition-vP);float t=uT*(.35+1.3*b),a=1.-exp(-t/max(abs(v.y),.02));a*=smoothstep(4.4e4,2.2e4,length(vP.xz))*smoothstep(20.,260.,d);gl_FragColor=vec4(mix(vec3(.022,.019,.016),vec3(.115,.10,.083),b*b),a*.82);}` });
  const o = new THREE.Mesh(g, m); o.rotation.x = -Math.PI / 2; o.position.set(0, y, 0); o.renderOrder = 2; scene.add(o); return { o, free() { o.removeFromParent(); g.dispose(); m.dispose(); } };
}
// A ball of gas: one ball, one draw call, no texture. law: alpha = 1 - e^-(way through the ball x depth), and the camera can be inside
export function gasMesh(scene, { c, r, per }) {
  const g = new THREE.SphereGeometry(r, 32, 20), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.BackSide, uniforms: { uC: { value: new THREE.Vector3(...c) }, uR: { value: r }, uT: { value: per * .5 } },
    vertexShader: 'varying vec3 vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 vP;uniform vec3 uC;uniform float uR,uT;float h(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5453);}float n(vec3 x){vec3 i=floor(x),f=fract(x);f*=f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 d=normalize(vP-cameraPosition),o=cameraPosition-uC;float b=dot(o,d),q=uR*uR-dot(o,o)+b*b;if(q<=0.)discard;float s=sqrt(q),a=max(0.,-b-s),e=-b+s,w=(e-a)/(2.*uR);vec3 p=(cameraPosition+d*mix(a,e,.5)-uC)/uR;float t=.55*n(p*3.+7.)+.3*n(p*7.)+.15*n(p*15.);float k=1.-exp(-w*w*uT*uR*(.35+1.3*t));gl_FragColor=vec4(mix(vec3(.05,.035,.07),vec3(.20,.13,.16),t),k*.9);}` });
  const o = new THREE.Mesh(g, m); o.position.set(...c); o.renderOrder = 3; scene.add(o); return { o, free() { o.removeFromParent(); g.dispose(); m.dispose(); } };
}
// mines: dark balls with a red light, one mesh for all. show(i, false): it has flown away
export function mineMesh(scene, list) {
  const g = new THREE.IcosahedronGeometry(5, 1), m = new THREE.MeshStandardMaterial({ color: '#20201f', roughness: .8, metalness: .6, emissive: '#ff2a18', emissiveIntensity: .55 }), o = new THREE.InstancedMesh(g, m, list.length), x = new THREE.Matrix4(); list.forEach(({ c }, i) => o.setMatrixAt(i, x.makeTranslation(...c))); o.frustumCulled = false; scene.add(o);
  return { o, show(i, on) { x.makeScale(on ? 1 : 0, on ? 1 : 0, on ? 1 : 0); if (on) x.setPosition(...list[i].c); o.setMatrixAt(i, x); o.instanceMatrix.needsUpdate = true; }, free() { o.removeFromParent(); o.dispose(); g.dispose(); m.dispose(); } };
}
