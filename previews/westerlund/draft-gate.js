// The draft of the metal of the Precursor Gates (switch: draft.js). The gates are kilometres large, but their blades are smooth, so nothing shows the size. Here the metal lies in bundles of long strips with slanted ends. Some strips lie deep, some have fine ribs.
// No doors, no windows and no bricks: people did not build this. No triangle changes: it is only in the shader.
// alloy({ fine: width of a bundle in metres, fineU: where the pattern lies (GLSL, metres, x along the strips; without it vU; 'vA': the own places of an instance) }). Each step goes away before it is smaller than a pixel. All strips of a gate go away together, else a gate that is far away looks dirty.
// On a full ring the length along the ring must be a whole number of bundles, else there is a seam
export const FINE = 'vec2 fQ,fd;float fV,fR,fX,fD,fH,fN;';
export const fineColor = (o) => { const f = o.fine.toFixed(1), u = o.fineU || 'vU'; return `
{fQ=${u};vec2 q=fQ+vec2(vI*311.3,vI*97.1);vec2 wy=vec2(dFdx(fQ.y),dFdy(fQ.y));float w=length(wy)*1.3,r=floor(q.y/${f}),b=h2(vec2(r,7.),uSe),n=floor(3.+5.*b),y=fract(q.y/${f})*n,k=floor(y),W=${f}/n,a=fract(y)-.5;float e=h2(vec2(r*9.+k,3.),uSe+1.);
 float L=${f}*(2.2+6.*e),x=q.x+a*W*4.5+L*7.*fract(e*47.3),c=floor(x/L),t=x-c*L;fH=h2(vec2(r*9.+k,c),uSe+3.);
 float ey=(.5-abs(a))*W,ex=min(t,L-t)*.22;fX=min(ex,ey);fd=ey<ex?vec2(0.,sign(a)):vec2(t<L*.5?-1.:1.,0.);fV=clamp(1.25-w/(${f}*.055),0.,1.);fV*=fV*(3.-2.*fV);
 float j=W*.03,ln=(1.-smoothstep(j,j+w*1.2,fX))*min(1.,j*2.5/w)*fV;fD=step(fH,.20)*smoothstep(j,j+w+W*.04,fX)*fV;
 float m=4.+2.*floor(3.*fract(fH*23.7)),g=abs(fract((a+.5)*m)-.5)*2.;fN=sign(fract((a+.5)*m)-.5)*smoothstep(.45,.65,g)*(1.-smoothstep(.85,1.,g));fR=step(.58,fH)*smoothstep(W*.08,W*.08+w,fX)*clamp(1.6-w*m/W*2.4,0.,1.);fR*=fV;fN*=fR;
 diffuseColor.rgb*=(1.+(b-.5)*.16*clamp(1.6-w/(${f}*.2),0.,1.))*(1.+fV*(.24*fract(fH*31.9)-.12))*(1.-.74*ln)*(1.-.5*fD)*(1.+.2*fV)*(1.-.5*fR*smoothstep(.70,.88,g));}`; };
export const fineRough = 'roughnessFactor=clamp(roughnessFactor+fV*(.14*fract(fH*83.1)-.05)+.22*fD,.035,1.);';
export const fineNormal = 'vec2 r0=dFdx(fQ),r1=dFdy(fQ);vec3 Fx=q0*r1.y-q1*r0.y,Fy=q1*r0.x-q0*r1.x;float fs=sign(r0.x*r1.y-r1.x*r0.y);Fx=normalize(Fx*fs+1e-9);Fy=normalize(Fy*fs+1e-9);float fb=exp(-fX/(fwidth(fQ.y)*1.5+.8))*fV*(1.-2.*step(fH,.20));normal=normalize(normal+(Fx*fd.x+Fy*fd.y)*fb*.32+Fy*fN*fV*.34);';
