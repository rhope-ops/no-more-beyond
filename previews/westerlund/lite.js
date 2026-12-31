// The hull for a weak machine: define LITE on the hull material (stage.js). ONE texture read for each pixel, no noise, no shadow map, no surroundings, no paint picture.
// It keeps the outline, the color of the fleet, the light of the sun on each face, a soft shadow and depth from the volume of the ship, lamps, drive heat, soot, hits and torn metal.
// The light has the strength of the lights of the scene, so films and halls keep their mood. The constants are fitted: the mean color of a ship is that of the full hull (stills/fidelity/lite.jpg).
// A film that adds its own effect to the hull (a melting edge, a torn image, a cut) needs the full hull, because LITE has its own main(). So set it with lite(material, on): it says no to such a material and to a hull that is not one.
// -fxfire (glowing torn edges, fx-fire.js) is let through on purpose: LITE draws its own simple hits, and in a battle nearly every ship has been hit.
const PLAIN = /^(hull|burn)(-cng\d+)?(-worn|-fxfire)*$/;
export const lite = (m, on = true) => { const ok = !!m?.userData?.u?.uPl && PLAIN.test(m.customProgramCacheKey()); if (on && !ok) return false; if (!m.defines || !!m.defines.LITE === !!on) return ok; if (on) m.defines.LITE = m.defines.FAR = 1; else { delete m.defines.LITE; delete m.defines.FAR; } m.needsUpdate = true; return ok; };
// effects that are written into the full hull: arcs and dead lamps, melting, the tide cut, hot gear, a hull that grows, plating from near, the skin of the ASI (its numbers in mat mean something else). The light hull would drop them without a word
const OWN = /^(melt|gear|grow|grid|burn-near|burn-asi)|^(hull|burn)worn|-tide|-life3|-yard/; // other effects can add their own word after it (-fxfire)
export const full = (m) => OWN.test(m.customProgramCacheKey());
// Light on paint: full up to .4, then it bends to a limit just under the glow (show.js: .82). Without it a white hull glows as a whole under a strong film light, and its form goes. Used by the full hull (stage.js) too
export const KNEE = 'float knee(float x){return x<=.4?1.:(.4+(x-.4)/(1.+(x-.4)*2.4))/x;}\n';
export const LITE = {
  vertHead: '\n#ifdef LITE\nvarying vec3 vSu;\n#endif\n',
  // the sun in the space of the ship. A vector times a matrix is the turn back
  vert: '\n#ifdef LITE\nmat3 lm=mat3(modelMatrix);\n#ifdef USE_INSTANCING\nlm=lm*mat3(instanceMatrix);\n#endif\nvSu=normalize(vec3(-.50,.74,.45)*lm);\n#endif\n',
  frag: (burn) => `
precision highp sampler3D;uniform sampler3D uAO;uniform vec3 uLo,uSz,uTint,uLampC,uJetC;uniform float uP,uLive;varying vec4 vMat;varying vec3 vO,vON,vSu;${burn ? 'uniform vec4 uHit[16];uniform float uAge[16];varying float vLive;' : ''}
${KNEE}void main(){
#include <clipping_planes_fragment>
#include <logdepthbuf_fragment>
 vec3 n=normalize(vON),N=normalize(vNormal),V=normalize(vViewPosition),a=vColor.rgb*uTint,e=vec3(0.);float m=vMat.y,r=vMat.x,live=uLive;
#ifdef DOUBLE_SIDED
if(!gl_FrontFacing)N=-N;
#endif
 vec4 v=texture(uAO,(vO+n*uP*1.5+vSu*uP*.9-uLo)/uSz);float o=clamp(1.-v.r*1.5,.12,1.);
#ifdef SHEEN
 {float l=dot(a,vec3(.333)),s=vMat.z<=0.&&vMat.w<2.5?smoothstep(.2,.4,l)*smoothstep(.45,.7,a.b/max(a.r,.01))*(1.-smoothstep(.6,.8,m)):0.;if(vMat.x>.9)s*=vMat.x>.98?0.:.7;/* the pale keel, as in sheen.js */a=mix(a,(vec3(.045,.056,.074)+vec3(.036,-.020,.022)*cos(l*5.-abs(dot(N,V))*7.5+(vO.x+vO.y*2.)/uP*.12))*l*1.7,s);m=mix(m,.4,s);r=mix(r,.35,s);}
#endif
 if(vMat.w>9.){a=vMat.w>12.5?vec3(.40,.42,.44):vec3(.30,.31,.32);m=vMat.w>12.5?1.:.9;r=.3;} // the silver of The Congress: only its ships come here
 else if(vMat.w>3.5&&vMat.w<4.5){a*=.8;if(vMat.x>.9){a*=3.4;r=.4;m=.16;}} // grown hulls, and the stone of the Xenoforms
 else if(vMat.w>.5)a*=1.04;else a*=.8;
 float hs=v.g,so=max(smoothstep(.45,.95,hs)*.7,v.a*.4);a*=1.-so*.8;e+=a*(uLampC*v.b*v.b*2.4+uJetC*hs*hs*hs*1.2);
 if(vMat.z>0.)e+=vColor.rgb*vMat.z*(vMat.w>.5?1.:vMat.x>.95?1.5:.55);
 ${burn ? `live*=vLive;vec3 hot=vec3(0.);if(!gl_FrontFacing){a=vec3(.03);m=.2;r=.9;e*=.1;}
 for(int i=0;i<16;i++){float R=uHit[i].w;if(R<=0.)break;float l=length(vO-uHit[i].xyz)/R;if(l>1.7)continue;float c=1.-smoothstep(.5,1.7,l),g=uAge[i]>30.?0.:exp(-uAge[i]*.3);a*=1.-.88*c;e*=1.-.9*c;hot+=vec3(1.,.2,.03)*g*smoothstep(1.,.4,l)*1.2;}` : ''}
 vec3 d=a*(1.-m),f=mix(vec3(.04),a,m),L=(a*vec3(.022,.024,.030)+vec3(.0050,.0062,.0095)*(1.-r*.5))*o;
#if NUM_HEMI_LIGHTS>0
 {vec3 U=hemisphereLights[0].direction;float w=.5+.5*dot(N,U);vec3 h=mix(hemisphereLights[0].groundColor,hemisphereLights[0].skyColor,w);L+=(d*.318*(.32+.68*o)*(vMat.w>9.?vec3(.9,1.35,1.5):vec3(1.))+f*(1.-r*.6)*o*uEnv.x*(.4+.6*w))*h;}
#endif
#if NUM_DIR_LIGHTS>0
 {vec3 D=directionalLights[0].direction;float k=max(dot(N,D),0.),g=1.-r;vec3 H=normalize(D+V);float p=pow(max(dot(N,H),0.),4.+90.*g*g*g);L+=(d*.318+f*p*(.06+.7*g*g))*k*(.25+.75*o)*directionalLights[0].color;}
#endif
#if NUM_POINT_LIGHTS>0
 for(int i=0;i<NUM_POINT_LIGHTS;i++){vec3 p=pointLights[i].position+vViewPosition;float l=length(p);L+=d*.318*max(dot(N,p/l),0.)*getDistanceAttenuation(l,pointLights[i].distance,pointLights[i].decay)*pointLights[i].color*(.3+.7*o);}
#endif
#if NUM_SPOT_LIGHTS>0
 for(int i=0;i<NUM_SPOT_LIGHTS;i++){vec3 p=spotLights[i].position+vViewPosition;float l=length(p);p/=l;L+=d*.318*max(dot(N,p),0.)*getSpotAttenuation(spotLights[i].coneCos,spotLights[i].penumbraCos,dot(p,spotLights[i].direction))*getDistanceAttenuation(l,spotLights[i].distance,spotLights[i].decay)*spotLights[i].color*(.3+.7*o);}
#endif
 L*=mix(knee(max(L.r,max(L.g,L.b))),1.,smoothstep(.55,.82,m)); // paint is not metal, as in the full hull
 gl_FragColor=vec4(L+e*live${burn ? '+hot' : ''},1.);
 if(!(dot(abs(gl_FragColor.rgb),vec3(1.))<1e5))gl_FragColor=vec4(0.,0.,0.,1.); // one bad corner of a model must not become white glare in the glow
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`.replace('uEnv.x', '.20'),
};
