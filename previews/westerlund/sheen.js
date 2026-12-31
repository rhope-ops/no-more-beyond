// The hull of No More Beyond: a nebula seen in a black pearl. A thin film over a dark ground gives each angle its own color, and fine dust lies in it.
// The shader part. stage.js puts it in every hull and the preprocessor drops it from each hull whose look has no `sheen`: such a hull has the same program as before.
// It goes on the white plates only, and before the paint: paint, panel lines, soot and torn metal lie over it. Everything here is color of the plate, so the sun, the shadows and the dark treat it like any plate. Only the faint rim is light.
// Cost: two reads of the noise volume, two hashes, no texture of its own.
export const SHEEN = {
  head: `
#ifdef SHEEN
vec4 gC=vec4(0.);
// one layer of dust: a grain in some of the cells of a grid. A grain smaller than a pixel gets weaker, not larger
float grain(vec2 uv,float S,float px,float k){vec2 g=uv/S,i=floor(g);vec3 h=h33(vec3(i,k));float r=S*(.012+.03*h.z*h.z*h.z),p=max(r,px*.62);return step(.45,h.z)*smoothstep(p*1.5,p*.3,length((fract(g)-.5-(h.xy-.5)*.8)*S))*min(1.,r*r*4./(px*px)+.06)*smoothstep(9.,3.,px*28./S);}
void sheen(vec2 uv,float px){float l=dot(vColor.rgb,vec3(.333)),s=vMat.z<=0.&&vMat.w<2.5?smoothstep(.2,.4,l)*smoothstep(.45,.7,vColor.b/max(vColor.r,.01))*(1.-smoothstep(.6,.8,vMat.y)):0.;if(s<=0.)return;
 vec3 p=(vO+uSeed*31.)/uP*vec3(.55,1.,1.);vec4 a=texture(uN,p*.011),b=texture(uN,p*.034+a.rba*.16);float cloud=smoothstep(.40,.66,b.r*.62+a.b*.42),vein=smoothstep(.055,.0,abs(b.b-.5));
 float nv=clamp(abs(dot(normalize(vViewPosition),normalize(vNormal))),0.,1.),gz=1.-nv,ph=a.r*15.+b.a*7.+l*5.-nv*7.5,e=.5+.5*cos(ph*.61+1.7);
 // violet, teal, blue-green; rose and gold only where two waves meet
 vec3 c=mix(vec3(.24,.075,.60),vec3(.015,.36,.44),.5+.5*cos(ph));c=mix(c,vec3(.04,.50,.33),.55*pow(.5+.5*cos(ph*.5+.8),3.));e*=e;e*=e;c=mix(c,mix(vec3(.66,.20,.36),vec3(.72,.50,.20),smoothstep(-.4,.4,sin(ph*.37))),e*.62);
 float g=l*1.7,wake=.075+.12*cloud+.70*gz*gz;vec3 dark=mix(vec3(.007,.007,.014),vec3(.040,.034,.075),cloud*cloud+.25*vein*cloud)*g;
 float d=grain(uv,uP*.55,px,1.)+grain(uv+7.3,uP*.17,px,2.)*(.25+cloud);
 vec3 film=dark+c*wake*g+vec3(.80,.86,1.)*d*(.25+.75*cloud);
 // a plate as matt as this (the pale keel of keel-nmb.js, no other hull has one) is a white pearl: the plate keeps its own tone, and the film only tints it. Below .98 it lies halfway between the white pearl and the black one: far away the plates are averaged with darker ones, and they must not turn white there
 if(vMat.x>.9){float h=1.-step(.98,vMat.x);gA=mix(gA*mix(vec3(1.),.5+1.5*c,mix(.45,.8,h)*s),film,.7*h*s);gR=mix(gR,.5-.12*h,s);gC=vec4(c,(.3+.4*h)*s);return;}
 gA=mix(gA,film,s);gR=mix(gR,.27+.14*b.g-.05*cloud,s);gM=mix(gM,.55,s);gC=vec4(c,s);}
#endif
`,
  call: `
#ifdef SHEEN
 sheen(uv,px);
#endif
`,
  // the light of the sky at a flat angle. gM tells what lies over the film: paint, a seam, soot or a dark inside all lower it
  rim: `
#ifdef SHEEN
if(gC.a>0.){float sf=1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.);vec3 sw=inverseTransformDirection(normal,viewMatrix);gE+=gC.rgb*gC.a*smoothstep(.45,.95,gM/.55)*gOcc*(.012+.34*sf*sf*sf*(.35+.65*smoothstep(-.6,.8,dot(sw,vec3(-.50,.74,.45)))));}
#endif
`,
};
