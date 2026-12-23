// The pane shield: walls of light stand up where a shot lands, one after the other. Flat panes with a real edge: they mirror the sky, the light of the blow runs through them, and they crack where they are hit.
// The panes have the same places, sizes and times as the face 'panes' of show-weapons-kit.js. load: 0 to 1, how full the shield is (it turns orange)
import { THREE, SUN, Shield } from './show-weapons-kit.js';

const FACE = `varying vec3 vE,vN,vW;uniform mat4 modelMatrix;uniform vec4 uHit[12];uniform vec2 uInf[12];uniform vec3 uC,uD,uR,uS;uniform float uLoad;uniform samplerCube uSky;
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}vec2 vo(vec3 p,out vec3 id){vec3 i=floor(p);float a=9.,b=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=i+vec3(x,y,z),r=g+h3(g)-p;float d=dot(r,r);if(d<a){b=a;a=d;id=g;}else if(d<b)b=d;}return sqrt(vec2(a,b));}
void main(){vec3 V=normalize(cameraPosition-vW),N=normalize(vN),q=vE*uR,s=vec3(.8,1.,1.),id,id2;vec2 v=vo(q/uD.x*s,id);vec3 h=h3(id+3.),pc=(id+h3(id))*uD.x/s,o=(q-pc)/uD.x;float e=v.y-v.x,px=fwidth(vE.x*uR.x)+fwidth(vE.y*uR.y)+fwidth(vE.z*uR.z);px/=uD.x;
 float W=0.,fl=0.,near=0.,ck=0.,glow=0.;bool did=false;float e2=1.;
 for(int i=0;i<12;i++){if(uHit[i].w<0.)continue;vec3 P=uHit[i].xyz*uR;float R=uInf[i].x,d=distance(pc,P)/R,a=uHit[i].w-d*.28-h.x*.05;if(a<0.||d>1.)continue;float w=exp(-a*2.4)*(1.-d),x=distance(q,P)/R;W+=w;fl+=w*exp(-a*18.);
  near+=w*(.5+.9*dot(o,normalize(P-pc+1e-3)));glow+=exp(-x*x*26.)*exp(-a*3.2);if(x<.5){if(!did){vec2 c=vo(q/uD.x*2.9+7.,id2);e2=c.y-c.x;did=true;}ck+=w*smoothstep(.055+px*3.,.0,e2)*smoothstep(min(.5,a*3.),0.,x)*1.6;}}
 if(W<.002)discard;float rim=smoothstep(.10+px,.02,e),bev=smoothstep(.24,.09,e)*(1.-rim);
 vec3 n=normalize(N+(h-.5)*.5+mat3(modelMatrix)*normalize(o+1e-4)*(bev*.35+rim*.5));if(dot(n,V)<0.)n=-n;vec3 r=reflect(-V,n);float f=.12+.88*pow(1.-dot(n,V),4.),g=pow(max(0.,dot(r,normalize(uS))),40.);
 vec3 own=mix(uC,vec3(1.9,.62,.14),uLoad),c=own*(W*(.035+.09*h.y+.10*max(0.,near/max(W,1e-3))+.46*rim+.10*bev)+fl*.65+ck*.6+glow*.55)+W*f*min(textureLod(uSky,vec3(-r.x,r.yz),1.).rgb*2.4,vec3(1.))+W*g*vec3(1.,.93,.82)*1.3;
 float k=clamp(W*(.13+.12*rim+.05*bev),0.,.6);if(!(dot(c,c)<1e6))c=vec3(0.);gl_FragColor=vec4(c,k);}`;
export class PaneShield extends Shield {
  constructor(scene, actor, o) { super(scene, actor, 'panes', o); this.skin = 'own'; this.load = 0; this.mat.dispose(); this.mat = this.m.material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...this.u, uS: { value: SUN }, uLoad: { value: 0 } }, vertexShader: this.mat.vertexShader, fragmentShader: FACE }); }
  begin(t) { super.begin(t); this.mat.uniforms.uLoad.value = this.load; }
}
