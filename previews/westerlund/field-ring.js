// A ring of ice and dust, seen from near: one flat sheet, one draw call, no texture. law: light that goes through = e^-(tau / cos of the angle), so it is thin from above and a wall from the side
import { THREE } from './show-damage-kit.js';
export function ringMesh(scene, { y, tau }) {
  const g = new THREE.PlaneGeometry(9e4, 9e4), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: tau } },
    vertexShader: 'varying vec3 vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 vP;uniform float uT;float h(float n){return fract(sin(n*12.9898)*43758.5453);}float n1(float x){float i=floor(x),f=fract(x);f*=f*(3.-2.*f);return mix(h(i),h(i+1.),f);}
void main(){float d=distance(cameraPosition,vP),r=length(vP.xz-vec2(-3e4,-1.1e5)),b=n1(r/2600.)*.5+n1(r/610.)*.3+n1(r/140.)*.2*smoothstep(2.4e4,3e3,d);vec3 v=normalize(cameraPosition-vP);float t=uT*(.35+1.3*b),a=1.-exp(-t/max(abs(v.y),.02));a*=smoothstep(4.4e4,2.2e4,length(vP.xz))*smoothstep(20.,260.,d);gl_FragColor=vec4(mix(vec3(.022,.019,.016),vec3(.115,.10,.083),b*b),a*.82);}` });
  const o = new THREE.Mesh(g, m); o.rotation.x = -Math.PI / 2; o.position.set(0, y, 0); o.renderOrder = 2; scene.add(o); return { o, free() { o.removeFromParent(); g.dispose(); m.dispose(); } };
}
