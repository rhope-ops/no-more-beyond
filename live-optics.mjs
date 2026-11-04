/* OVR "Time Echo" post effect (docs/art-style.md §9a).
   One half-resolution pass over the world layers, capped at 30 fps, active only while dilation is visible.
   Inside the bubble the output is transparent, so the player's area keeps the live, full-rate, full-resolution
   image; outside, the frozen world is re-sampled into hue-split echoes, graded toward ice blue and rippled.
   The bubble radius comes from liveBubbleRadiusPx(), the same value that decides what is slowed. */
const POST_VERTEX=`
attribute vec2 a_point;
void main(){gl_Position=vec4(a_point.x*2.0-1.0,1.0-a_point.y*2.0,0,1);}`;
const POST_FRAGMENT=`
precision highp float;
uniform sampler2D u_scene;uniform vec2 u_res,u_c;uniform float u_R,u_s,u_t,u_wave,u_col,u_n,u_spread,u_desat,u_ice;
vec3 S(vec2 p){p=clamp(p,vec2(1.),u_res-1.);return texture2D(u_scene,vec2(p.x/u_res.x,1.-p.y/u_res.y)).rgb;}
float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
  vec2 p=vec2(gl_FragCoord.x,u_res.y-gl_FragCoord.y),dv=p-u_c;float r=length(dv),x=r/u_R,s=u_s;vec2 dir=dv/max(r,1.);
  float shell=smoothstep(.92,1.04,x);
  float wr=u_wave*3.6,wave=u_wave>=0.?exp(-pow((x-wr)*7.,2.))*(1.-u_wave):0.;
  float implode=u_col>=0.?sin(min(u_col/.35,1.)*1.5708)*(1.-smoothstep(.35,.55,u_col)):0.;
  float cr=1.+max(0.,u_col-.35)/.65*2.6,cw=u_col>=.35?exp(-pow((x-cr)*5.,2.))*(1.-u_col):0.;
  vec2 pw=p+dir*(wave*13.-cw*19.)-dir*implode*shell*u_R*.25;
  vec3 acc=S(pw);float wsum=1.;
  for(int i=1;i<6;i++){float f=float(i);if(f>u_n)break;vec2 q=u_c+(pw-u_c)*(1.-f*u_spread*s*shell)+vec2(sin(u_t*2.+f),cos(u_t*1.7+f))*f*.4*s*shell;
    vec3 tint=mod(f,2.)<1.?vec3(.5,.95,1.15):vec3(1.,.55,1.1);float w=.7/f;acc+=S(q)*mix(vec3(1.),tint,.75*shell)*w;wsum+=w;}
  vec3 col=acc/wsum;float L=luma(col);col=mix(col,mix(vec3(L),vec3(L)*vec3(.6,.78,1.18),u_ice),u_desat*shell*s);
  float pr=pow(.5+.5*sin((x-1.)*8.5-u_t*5.),8.)*exp(-(x-1.)*.35);col*=1.+.4*pr*shell*s;col*=1.-shell*s*.15*clamp(x-1.,0.,1.5);
  col+=vec3(.55,.8,1.)*exp(-pow((x-1.)*20.,2.))*s*.55+vec3(.9,.6,1.)*exp(-pow((x-1.04)*14.,2.))*s*.3;
  col+=vec3(.75,.88,1.)*(wave*.25+cw*.3)*(.4+L);
  vec2 v=p/u_res-.5;col*=1.-dot(v,v)*.8*s;
  // inside the bubble stay transparent (live image shows through); the limb and the waves still draw over it
  float limb=exp(-pow((x-1.)*14.,2.))*s,alpha=max(max(shell*max(s,.0),limb),max(wave,cw)*.9);
  gl_FragColor=vec4(col,clamp(alpha,0.,1.));
}`;

let renderer=null,unavailable=false,lastAt=-1;
function create(){
 const output=document.createElement('canvas');output.id='dilation-optics';
 const gl=output.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,premultipliedAlpha:false});
 if(!gl)return null;
 const compile=(kind,src)=>{const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
 const p=gl.createProgram();gl.attachShader(p,compile(gl.VERTEX_SHADER,POST_VERTEX));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,POST_FRAGMENT));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
 const vertices=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vertices);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,0,1,1,0,1,1]),gl.STATIC_DRAW);
 const point=gl.getAttribLocation(p,'a_point');gl.enableVertexAttribArray(point);gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);gl.useProgram(p);
 const uniforms=Object.fromEntries(['scene','res','c','R','s','t','wave','col','n','spread','desat','ice'].map(k=>[k,gl.getUniformLocation(p,'u_'+k)]));
 const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.uniform1i(uniforms.scene,0);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 const source=document.createElement('canvas'),g=source.getContext('2d',{alpha:false});
 output.addEventListener('webglcontextlost',e=>{e.preventDefault();unavailable=true;output.hidden=true;});document.body.append(output);
 return{output,source,g,gl,texture,uniforms,w:0,h:0};
}
// f: {strength 0..1, radius px, x,y px (bubble centre), width,height px, visible, decorative, engage (s since engage or -1), breakAge s, clock s}
globalThis.NMBOpticsDraw=function(f,layers){
 const engaging=f.engage>=0&&f.engage<.5,breaking=f.breakAge<.85;
 if((f.strength<.001&&!breaking&&!engaging)||!f.visible||!f.decorative){if(renderer)renderer.output.hidden=true;return false;}
 if(unavailable)return false;
 if(!renderer){try{renderer=create();if(!renderer){unavailable=true;return false;}}catch(error){console.warn('Dilation optics unavailable; using the canvas limb.',error);unavailable=true;return false;}}
 const R=renderer,{output,source,g,gl,texture,uniforms:u}=R,half=.5,w=Math.max(2,Math.round(f.width*half)),h=Math.max(2,Math.round(f.height*half));
 output.hidden=false;
 if(R.w!==w||R.h!==h){R.w=w;R.h=h;output.width=source.width=w;output.height=source.height=h;output.style.cssText='position:fixed;pointer-events:none;z-index:2;left:0;top:0;width:100%;height:100%';gl.viewport(0,0,w,h);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);}
 const now=performance.now();if(now-lastAt<1000/30)return true;lastAt=now;
 g.fillStyle='#2b2d30';g.fillRect(0,0,w,h);for(const layer of layers)g.drawImage(layer,0,0,w,h);
 gl.bindTexture(gl.TEXTURE_2D,texture);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,source);
 const ease=q=>1-q*q*(3-2*q),fade=breaking?ease(Math.min(1,f.breakAge/.85)):1;
 gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
 gl.uniform2f(u.res,w,h);gl.uniform2f(u.c,f.x*half,f.y*half);gl.uniform1f(u.R,f.radius*half);gl.uniform1f(u.s,breaking&&f.strength<.001?fade:(f.strength>.001?1:0));
 const O=GAME.fx.ovr;gl.uniform1f(u.n,O.echoes);gl.uniform1f(u.spread,O.spread*3);gl.uniform1f(u.desat,O.desat);gl.uniform1f(u.ice,O.freeze);gl.uniform1f(u.t,f.clock);gl.uniform1f(u.wave,engaging?f.engage/.5:-1);gl.uniform1f(u.col,breaking?f.breakAge/.85:-1);gl.drawArrays(gl.TRIANGLES,0,6);return true;
};
