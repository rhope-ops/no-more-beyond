// The draft of the ceramic tiles of a scale wall (switch: draft.js, scales-c1 and scales-c3). Today all tiles are equal: a white square with a black square in it. Here each tile has its own age, joints, chips and burns, the clamp in the middle is small and dull, and few tiles have an amber mark.
// Only the paint in the shader changes. vS: a number of the tile, vT: the place on the tile from -1 to 1
export const TILE = `{vec2 p=vT;float a=fract(vS*37.1),b=fract(vS*91.7),c=fract(vS*53.3),w=length(fwidth(p));vec3 body=vec3(.50,.50,.47);
float amber=step(diffuseColor.b*2.,diffuseColor.r),mid=step(max(abs(p.x),abs(p.y)),.36);
diffuseColor.rgb=mix(diffuseColor.rgb,body,max(amber*step(b,.84),mid*.72));
vec2 q=b<.5?p:p.yx;float cut=abs(q.x-(a-.5)*1.1),cut2=q.x>(a-.5)*1.1?abs(q.y-(c-.5)):9.,j=1.-smoothstep(.012,.012+w,min(cut,cut2));diffuseColor.rgb*=1.-.6*j*clamp(1.-w*4.,0.,1.);
float side=q.x>(a-.5)*1.1?1.:0.;diffuseColor.rgb*=mix(.62,1.16,a*a*.5+b*.5)*(1.-.16*side*c);diffuseColor.rgb*=mix(vec3(1.),c<.5?vec3(1.06,.98,.86):vec3(.90,.98,1.06),.8);
float n=bn(p*3.1+vS*61.),m=bn(p*11.+vS*23.),e=max(abs(p.x),abs(p.y));diffuseColor.rgb*=.80+.34*n;
float chip=smoothstep(.55,.62,m*.62+(e-.72)*1.1)*step(.3,c);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.14,.13),chip*.8);
vec2 h=p-vec2(a-.5,c-.5)*1.3;float burn=step(.78,b)*exp(-dot(h,h)*(3.+9.*a))*(.6+.6*m);diffuseColor.rgb*=1.-.85*clamp(burn,0.,1.);
float ck=abs(n-.5);diffuseColor.rgb*=1.-.7*step(.62,a)*(1.-smoothstep(.008,.008+w*1.6,ck))*clamp(1.-w*5.,0.,1.);}diffuseColor.rgb*=1.-.75*min(1.,vG.y);`;
