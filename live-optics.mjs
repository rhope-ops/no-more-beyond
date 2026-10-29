const POST_VERTEX=`
attribute vec2 a_point;
varying vec2 v_uv;
void main(){gl_Position=vec4(a_point.x*2.0-1.0,1.0-a_point.y*2.0,0,1);v_uv=a_point;}`;
const POST_FRAGMENT=`
precision highp float;
uniform sampler2D u_scene;
uniform vec4 u_view;
uniform vec2 u_center;
uniform float u_radius;
uniform float u_strength;
uniform float u_pulse;
uniform float u_break;
uniform float u_breakProgress;
uniform float u_clock;
varying vec2 v_uv;
vec3 sampleWorld(vec2 p){vec2 q=clamp(p/vec2(512.,512.),.001,.999);return texture2D(u_scene,vec2(q.x,1.-q.y)).rgb;}
void main(){
  vec2 pixel=u_view.xy+v_uv*u_view.zw;
  vec2 delta=pixel-u_center;
  float distance=length(delta),r=distance/u_radius;
  vec2 radial=delta/max(1.,distance),tangent=vec2(-radial.y,radial.x);
  float angle=atan(delta.y,delta.x);
  float rim=exp(-pow((r-1.)*43.,2.));
  float exterior=smoothstep(.26,1.48,r);
  float split=(1.6+24.*exterior*exterior)*u_strength;
  float bend=rim*(3.4+sin(angle*5.+u_clock*2.5)*.7)*u_strength;
  vec2 refracted=pixel+radial*bend;
  vec2 shift=radial*split+tangent*sin(angle*3.)*1.4*u_strength;
  vec3 color=vec3(sampleWorld(refracted+shift).r,sampleWorld(refracted-shift*.16).g,sampleWorld(refracted-shift).b);
  vec3 trailing=sampleWorld(refracted+radial*split*2.0);
  color=mix(color,trailing,exterior*.12*u_strength);
  // Clear glass: no tint/fill inside the sphere. Only its doubled optical limb.
  float edgeA=exp(-pow((distance-u_radius)/1.05,2.));
  float edgeB=exp(-pow((distance-u_radius-3.1)/.88,2.));
  float alive=min(1.,u_strength*2.0);
  color+=vec3(.12,.55,.64)*edgeA*alive*.6+vec3(.51,.16,.62)*edgeB*alive*.55;
  float seam=exp(-pow((distance-u_radius-u_pulse*5.)/1.8,2.))*u_pulse;
  color+=vec3(.32,.24,.46)*seam*.24;
  float releaseRadius=u_radius+u_breakProgress*330.;
  float wave=exp(-pow((distance-releaseRadius)/(3.+u_breakProgress*13.),2.))*u_break;
  float rays=pow(max(0.,sin(angle*39.+sin(angle*7.)*2.)),14.);
  float radiant=exp(-pow((distance-releaseRadius+28.)/65.,2.))*rays*u_break;
  vec3 release=vec3(sampleWorld(pixel+radial*wave*19.).r,sampleWorld(pixel).g,sampleWorld(pixel-radial*wave*19.).b);
  color=mix(color,release,wave*.72)+vec3(.48,.64,.86)*wave*.7+vec3(.38,.22,.58)*radiant*.7;
  float coverage=1.-smoothstep(1.35,1.7,r);
  gl_FragColor=vec4(color,coverage);
}`;

let renderer=null,unavailable=false,lastAt=-1;
function create(){
 const output=document.createElement('canvas');output.id='dilation-optics';output.width=output.height=512;
 const gl=output.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,premultipliedAlpha:false});
 if(!gl)return null;
 const compile=(kind,src)=>{const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
 const p=gl.createProgram();gl.attachShader(p,compile(gl.VERTEX_SHADER,POST_VERTEX));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,POST_FRAGMENT));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
 const vertices=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vertices);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,0,1,1,0,1,1]),gl.STATIC_DRAW);
 const point=gl.getAttribLocation(p,'a_point');gl.enableVertexAttribArray(point);gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);gl.useProgram(p);
 const uniforms=Object.fromEntries(['scene','view','center','radius','strength','pulse','break','breakProgress','clock'].map(k=>[k,gl.getUniformLocation(p,'u_'+k)]));
 const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.uniform1i(uniforms.scene,0);gl.uniform4f(uniforms.view,0,0,512,512);gl.uniform2f(uniforms.center,256,256);gl.viewport(0,0,512,512);
 const source=document.createElement('canvas');source.width=source.height=512;const g=source.getContext('2d',{alpha:false});
 output.addEventListener('webglcontextlost',e=>{e.preventDefault();unavailable=true;output.hidden=true;});document.body.append(output);
 return{output,source,g,gl,texture,uniforms};
}
globalThis.NMBOpticsDraw=function(f,layers){
 if((f.strength<.001&&f.breakAge>=.85)||!f.visible||!f.decorative){if(renderer)renderer.output.hidden=true;return false;}
 if(unavailable)return false;
 if(!renderer){try{renderer=create();if(!renderer){unavailable=true;return false;}}catch(error){console.warn('Dilation optics unavailable; using bounded limb renderer.',error);unavailable=true;return false;}}
 const {output,source,g,gl,texture,uniforms:u}=renderer;output.hidden=false;
 const diameter=f.radius*3.5;output.style.cssText=`position:fixed;pointer-events:none;z-index:2;left:${f.x-diameter/2}px;top:${f.y-diameter/2}px;width:${diameter}px;height:${diameter}px`;
 const now=performance.now();if(now-lastAt<1000/30)return true;lastAt=now;
 g.fillStyle='#635f59';g.fillRect(0,0,512,512);
 for(const layer of layers){const scale=layer.width/f.width;g.drawImage(layer,(f.x-diameter/2)*scale,(f.y-diameter/2)*scale,diameter*scale,diameter*scale,0,0,512,512);}
 gl.bindTexture(gl.TEXTURE_2D,texture);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,source);
 const t=Math.min(1,f.breakAge/.85),breaking=f.breakAge<.85?Math.sin(Math.PI*Math.min(1,f.breakAge/.11)/2)*(1-t)**1.5:0;
 gl.uniform1f(u.radius,512/3.5);gl.uniform1f(u.strength,f.strength);gl.uniform1f(u.pulse,f.active?Math.exp(-f.elapsed*15):0);gl.uniform1f(u.break,breaking);gl.uniform1f(u.breakProgress,t);gl.uniform1f(u.clock,f.clock);gl.drawArrays(gl.TRIANGLES,0,6);return true;
};
