// The surface of each faction on its kilo structure, for skin() of kilo-skin.js.
// Kinds of a face: 0 hull, 1 what searches (receivers, mirror, ear), 2 inside or a quiet second hull, 3 light, 4 trim (gold, blue, bare metal)
const LINE = 'if(k>2.5&&k<3.5){m=vec4(1.,1.,0.,0.);return 0.;}float a=.5,b=.5,c=.5,id,o;';
// lit floors: rows of small windows in groups. n: how many of the groups are lit
const WINDOWS = (n, w = '.5', lum = '1.') => `{float gr=smoothstep(.50,.62,T(vec3(u/vec2(5200.,2600.),s*.37)).r+${n}-.5);float o1=rows(u,46.,60.,${w},.62*gr,s+11.,px,id);m.y+=o1*(.35+.9*id)*${lum};h-=o1*3.;m.y+=(1.-see(26.,px))*gr*.010*${lum};}`;
export const SKINS = {
  // The Congress: dark mineral, closed. Long fine slits; inside, shelf over shelf of minds
  cng: { key: 'cng', c: ['#1b1f24', '#343a41', '#60656c', '#ffdcae'], metal: .55, rough: .40, env: 1.5, relief: `${LINE}
if(k<.5){h+=cut(u,vec2(26000.,7000.),s,22.,34.,px,a);h+=cut(u,vec2(3900.,1300.),s+3.,6.,8.,px,b);h+=cut(u,vec2(520.,190.),s+7.,2.,3.,px,c)*step(.35,b);m.x=.1+.6*a*b;m.w=.18*(b-.5);
 o=rows(u,2600.,410.,.10,.55*step(.5,a),s+4.,px,id);h-=o*30.;m.y+=o*.55*step(.55,id);o=rows(u,340.,52.,.16,.7*step(.62,b),s+6.,px,id);h-=o*5.;m.y+=o*.35*step(.8,id);}
else if(k>3.5){m=vec4(.8,0.,.6,-.1);h+=cut(u,vec2(1800.,400.),s,3.,4.,px,b);}
else{h+=cut(u,vec2(5200.,2100.),s,40.,40.,px,a);o=rows(u,210.,1500.,.90,.86,s+1.,px,id);h-=o*46.;m.x=.2+.5*a;m.y=o*(.10+.75*step(.80,id));float v=1.-smoothstep(10.,10.+px,abs(fract(u.y/2100.)-.5)*2100.);m.y+=v*.9*see(900.,px);}` },
  // Golden Federation: dark blue enamel, floors with arcades, gold only on edges and rims. The receivers: rhombs, each a deep cup
  gfd: { key: 'gfd', c: ['#1b2a56', '#0b1024', '#c48d35', '#ffcf8a'], metal: .45, rough: .5, env: 1.2, relief: `${LINE}
if(k<.5||k>1.5&&k<2.5){float P=640.,f=fract(u.y/P),fl=floor(u.y/P);h+=26.*smoothstep(.0,.05,f)*see(P*.5,px)-14.*f*see(P*.5,px);float px1=abs(fract(u.x/920.)-.5)*920.;h+=20.*see(300.,px)*smoothstep(70.,58.,px1);h+=cut(u,vec2(5200.,1280.),s,16.,14.,px,a);h+=cut(u,vec2(460.,160.),s+5.,4.,3.,px,b);m.x=.75*a;m.w=.15*(b-.5);
 float g=smoothstep(9.+px,7.,abs(f*P-24.))*see(260.,px)*step(.55,h2(vec2(mod(fl,5.),1.),2.));m.z=g;o=rows(u,P,115.,.42,.92*step(.45,h2(vec2(fl,floor(u.x/9200.)),s)),s,px,id);h-=o*24.;m.y=o*(.25+.75*id);m.y+=(1.-see(60.,px))*.03;${WINDOWS('.40')}}
else if(k<1.5){vec2 q=vec2(u.x/760.+u.y/1180.,u.x/760.-u.y/1180.),i=floor(q),e=abs(fract(q)-.5);float d=max(e.x,e.y),v=see(700.,px);id=h2(i,s);h-=v*170.*smoothstep(.44,.10,d);h+=v*8.*smoothstep(.455,.47,d);m.x=mix(.7,.35+.3*id,v);m.z=v*.75*smoothstep(.458-px/900.,.468,d)*smoothstep(.492,.482,d);m.w=-.12;m.y=v*smoothstep(.030+px/900.,.018,d)*(.12+1.5*step(.86,id))*min(1.,30./px);float r=abs(fract(d*13.)-.5);h+=v*see(60.,px)*7.*smoothstep(.3,.1,r);m.y+=(1.-v)*.02;}
else{m=vec4(0.,0.,1.,-.16);h+=cut(u,vec2(900.,240.),s,4.,4.,px,b);m.w+=.15*b;}` },
  // No More Beyond: black pearl in scales, black lines; people behind small windows. more: the sheen
  nmb: { key: 'nmb', c: ['#171a26', '#0a0b11', '#5a5f70', '#ffe2b8'], line: '#9a78ff', lineLum: 2.6, metal: .85, rough: .40, env: 1.5, relief: `${LINE}
if(k<.5){float P=2300.;vec2 q=vec2(u.x/P*.8,u.y/P);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q);float v=see(P*.4,px);float tip=f.y-.55*abs(f.x-.5);id=h2(floor(q-vec2(0.,step(tip,0.))),s);a=id;h+=v*(60.*fract(tip+1.)+16.*id);h+=cut(u,vec2(6100.,2900.),s,10.,16.,px,b);h+=cut(u,vec2(540.,260.),s+3.,4.,4.,px,c);m.x=.15+.6*b*c;m.w=.22*(c-.45);${WINDOWS('.34', '.45', '.9')}}
else if(k<2.5){h+=cut(u,vec2(3100.,1500.),s,60.,30.,px,a);h+=cut(u,vec2(620.,310.),s+2.,22.,12.,px,b);h+=cut(u,vec2(130.,70.),s+4.,5.,3.,px,c);m.x=.4*a+.3*b;m.w=.2;m.z=step(.72,b)*.5;float gr=1.;o=rows(u,46.,64.,.5,.5*step(.42,b),s,px,id);m.y=o*(.3+id);h-=o*4.;o=rows(u,620.,1500.,.06,.8,s+7.,px,id);m.y+=o*1.6;m.y+=(1.-see(26.,px))*.03;}
else{m=vec4(.9,0.,.4,0.);h+=cut(u,vec2(700.,120.),s,8.,6.,px,b);h+=9.*see(60.,px)*step(.5,fract(u.x/60.));}`,
    more: 'if(vK.x<.5){float cs=abs(dot(ng,normalize(cameraPosition-vW)));float t=cs*1.3+.55*T(vec3(vU/19000.,vK.y*.31)).r+.12*T(vec3(vU/2300.,vK.y)).g;vec3 ir=.5+.5*cos(6.2831853*(t+vec3(.55,.22,.02)));diffuseColor.rgb=mix(diffuseColor.rgb,ir*vec3(.10,.17,.27)+vec3(.02,.01,.04),.72);}' },
  // UIC: white ceramic, long galleries, blue as a thin line. 1: the panels of the dish
  uic: { key: 'uic', c: ['#c4c9cc', '#8d959c', '#2840a4', '#ffe9c8'], line: '#bcd0ff', metal: .12, rough: .46, env: .8, relief: `${LINE}
if(k<.5){h+=cut(u,vec2(6200.,2600.),s,14.,8.,px,a);h+=cut(u,vec2(800.,360.),s+3.,4.,3.,px,b);h+=cut(u,vec2(120.,60.),s+5.,2.,2.,px,c)*step(.4,b);m.x=.55*a*b+.35*step(.83,b);m.w=.2*(b-.5);float f=fract(u.y/820.)*820.;h-=30.*see(200.,px)*smoothstep(150.+px,150.,f)*step(.4,a);o=rows(u,820./3.,48.,.62,.85*step(f,150.)*step(.4,a),s,px,id);m.y=o*(.4+.8*id);m.z=smoothstep(10.+px,8.,abs(f-175.))*see(200.,px)*step(.75,a)*.99;${WINDOWS('.36')}}
else if(k<1.5){h+=cut(u,vec2(1500.,1500.),s,5.,14.,px,a);h+=cut(u,vec2(260.,260.),s+3.,2.5,5.,px,b);m.x=.10+.30*a;m.w=-.08+.10*b;}
else if(k<2.5){h+=cut(u,vec2(2600.,900.),s,60.,40.,px,a);h+=cut(u,vec2(340.,190.),s+2.,16.,9.,px,b);m.x=.6+.4*b;m.w=.1;${WINDOWS('.45')}}
else{m=vec4(.8,0.,0.,.05);h+=cut(u,vec2(900.,160.),s,5.,4.,px,b);h+=9.*see(90.,px)*step(.5,fract(u.x/90.));}` },
  // Jovian Systems Navy: black, square, nearly no detail; steps of a few metres, and lines of cold light
  jsn: { key: 'jsn', c: ['#15181d', '#22272e', '#3c4a5e', '#cfe2ff'], line: '#cfe2ff', lineLum: 2.4, metal: .55, rough: .36, env: 1.7, relief: `${LINE}
if(k<.5){h+=cut(u,vec2(26000.,9000.),s,36.,14.,px,a);h+=cut(u,vec2(6400.,2600.),s+3.,5.,4.,px,b)*step(.45,a);h+=cut(u,vec2(760.,330.),s+7.,2.2,2.,px,c)*step(.6,b);m.x=.6*a+.35*b*c;m.w=.20*(b-.5);o=rows(u,52.,70.,.5,.5*step(.90,b),s+2.,px,id);m.y=o*.5;}
else{h+=cut(u,vec2(3300.,1650.),s,70.,30.,px,a);h+=cut(u,vec2(520.,260.),s+3.,24.,10.,px,b);h+=cut(u,vec2(120.,60.),s+5.,5.,3.,px,c);m.x=.5*b;m.w=.12;o=rows(u,60.,80.,.5,.4*step(.7,b),s,px,id);m.y=o*.6;}` },
  // Extrasolar Union: grey armor, bolted plate over plate, one red panel here and there. 1: the mirror
  exu: { key: 'exu', c: ['#7c8186', '#4c5156', '#9a3f22', '#ffdba8'], metal: .55, rough: .52, env: .9, relief: `${LINE}
if(k<.5){h+=cut(u,vec2(9400.,5200.),s,40.,12.,px,a);h+=cut(u,vec2(1900.,900.),s+3.,9.,4.,px,b);h+=cut(u,vec2(330.,150.),s+5.,4.,2.5,px,c)*step(.3,b);h+=cut(u,vec2(70.,34.),s+9.,2.,1.2,px,id)*step(.62,c);m.x=.10+.75*a*b+.35*step(.8,c);m.w=.12+.2*(b-.5);${WINDOWS('.36')}}
else if(k<1.5){vec2 q=u/1900.;const vec2 S=vec2(1.,1.7320508);vec2 A=mod(q,S)-S*.5,B=mod(q-S*.5,S)-S*.5,g=dot(A,A)<dot(B,B)?A:B,i=q-g;vec2 e=abs(g);float d=.5-max(dot(e,S*.5),e.x);id=h2(floor(i*2.+.5),s);h-=60.*smoothstep(.02+px/1900.,.008,d)*see(900.,px);h+=g.x*(id-.5)*46.+g.y*(fract(id*7.)-.5)*46.;m=vec4(0.,0.,0.,-.5);}
else if(k<2.5){float r=abs(fract(u.y/1500.)-.5)*1500.;h+=120.*smoothstep(130.,110.,r)*see(500.,px);h+=cut(u,vec2(2400.,1500.),s,30.,20.,px,a);h+=cut(u,vec2(380.,200.),s+3.,14.,7.,px,b);m.x=1.;m.w=.3;m.y=.6*rows(u,60.,80.,.5,.35*step(.7,b),s,px,id);{float q=abs(fract(u.y/1500.)-.93)*1500.;m.y+=.35*smoothstep(9.+px,6.,q)*min(1.,16./px);}}
else{m=vec4(.3,0.,0.,.1);h+=cut(u,vec2(1100.,200.),s,8.,5.,px,b);h+=10.*see(90.,px)*step(.5,fract(u.x/90.));m.x=.8*b;}` },
  // Perdition's Reach: bone that grew in layers, wet tissue below it. No panels and no windows
  mma: { key: 'mma', c: ['#b9a888', '#7c6a50', '#4a4038', '#ff5a2c'], line: '#ff6a38', metal: .02, rough: .62, env: .7, deep: 200, head: 'float N3(vec2 u,float f,float s,float px){float v=see(1./f*.5,px);return v<=0.?0.:(T(vec3(u*f,s*.137)).r-.5)*v;}', relief: `${LINE}
if(k<.5){vec2 w=u+vec2(900.*N3(u,1./9000.,s,px),2600.*N3(u,1./14000.,s+2.,px));float l=w.y/520.,f=abs(fract(l)-.5);a=T(vec3(u/26000.,s*.2)).r;h+=70.*see(260.,px)*pow(1.-f*2.,.6)+520.*N3(w,1./11000.,s,px)+190.*N3(w*vec2(.35,1.),1./1900.,s+1.,px)+46.*N3(w*vec2(.3,1.),1./420.,s+3.,px)+9.*N3(w,1./90.,s+5.,px);b=N3(w*vec2(.3,1.),1./1900.,s+1.,px)*2.+.5;m.x=clamp(.95-b*.9+.5*smoothstep(.2,.5,f),0.,1.);m.w=.12;float pore=smoothstep(.70,.80,T(vec3(u/700.,s)).g)*see(120.,px);h-=60.*pore;m.x=mix(m.x,1.,pore);}
else if(k<2.5){vec2 w=u+vec2(1400.*N3(u,1./7000.,s,px),1400.*N3(u,1./7000.,s+3.,px));float r=abs(fract(w.x/900.+.3*sin(w.y/2600.))-.5)*2.;h+=230.*see(420.,px)*sqrt(max(1.-r*r,0.))+420.*N3(w,1./6000.,s,px)+90.*N3(w,1./900.,s,px)+22.*N3(w,1./190.,s+2.,px);float vein=1.-abs(T(vec3(w/3100.,s*.3)).r-.5)*22.;vein=max(vein,0.)*see(300.,px);h+=40.*vein;m.y=vein*vein*.42;m.x=0.;m.w=-.34;a=r;m.z=-1.;}
else{m=vec4(1.,0.,.3,0.);h+=60.*N3(u,1./500.,s,px);}`,
    more: 'if(vK.x>.5&&vK.x<2.5)diffuseColor.rgb=mix(vec3(.20,.028,.020),vec3(.33,.10,.070),T(vec3(vU/5200.,vK.y)).r)*(.7+.6*T(vec3(vU/700.,.4)).g);' },
};
