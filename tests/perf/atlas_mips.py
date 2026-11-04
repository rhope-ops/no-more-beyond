"""Read back real WebGL mip samples to reject neighboring-cell color bleed.

  python3 tests/perf/atlas_mips.py

Uses adversarial opaque red/green/blue frames, including each UV boundary, at
LOD 0..3 and fractional LODs. A two-pixel-gutter negative control must fail.
Also checks reupload, restored-context upload and Canvas smoothing. This is
correctness evidence under SwiftShader, not device GPU performance.
"""
import pathlib
import sys
ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools'))
from equiv import INIT
from equiv_scenarios import Server, BROWSER_ARGS
from playwright.sync_api import sync_playwright

SCRIPT = r'''() => {
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  start();drop=0;
  const gl=gpuSwarm;check(gl,'WebGL2 active');
  const previous=gpuAtlasTexture,uploads=gpuAtlasUploads;
  uploadSwarmAtlas(gl,gpuProgram);
  check(gpuAtlasUploads===uploads+1 && gpuAtlasTexture!==previous && !gl.isTexture(previous),'rebuild replaces texture');
  check(gl.getTexParameter(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER)===gl.LINEAR_MIPMAP_LINEAR,'trilinear minification');
  check(gl.getTexParameter(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL)===3,'bounded mip chain');
  const savedNormal=projectedAtlas.slice(),savedGiant=giantAtlas.slice(),oldCell=FIDELITY.atlasCell,oldGutter=FIDELITY.atlasGutter;
  const sources=[];
  for(let i=0;i<GAME.probes.length*2;i++) {
    const c=document.createElement('canvas');c.width=c.height=160;
    const g=c.getContext('2d');g.fillStyle=['#ff0000','#00ff00','#0000ff'][i%3];g.fillRect(0,0,160,160);
    sources.push(c);
    (i<GAME.probes.length?projectedAtlas:giantAtlas)[i%GAME.probes.length]=Array(48).fill(c);
  }
  const shader=(type,code)=>{const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);check(gl.getShaderParameter(s,gl.COMPILE_STATUS),gl.getShaderInfoLog(s));return s};
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,`#version 300 es
    void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;uniform sampler2D sprites;uniform vec4 rect;uniform float lod;out vec4 color;
    void main(){vec2 p=(gl_FragCoord.xy-vec2(.5))/31.;color=textureLod(sprites,rect.xy+p*rect.zw,lod);}`));
  gl.linkProgram(program);check(gl.getProgramParameter(program,gl.LINK_STATUS),gl.getProgramInfoLog(program));
  const rect=gl.getUniformLocation(program,'rect'),lod=gl.getUniformLocation(program,'lod');
  const vao=gl.createVertexArray(),pixels=new Uint8Array(32*32*4);
  function sample() {
    uploadSwarmAtlas(gl,gpuProgram);
    gl.useProgram(program);gl.bindVertexArray(vao);gl.viewport(0,0,32,32);gl.disable(gl.BLEND);
    let contaminated=0,reads=0;
    for(let i=0;i<sources.length;i++) for(const level of [0,.5,1,1.5,2,2.5,3]) {
      gl.uniform4fv(rect,atlasUV[i][0]);gl.uniform1f(lod,level);gl.drawArrays(gl.TRIANGLES,0,3);
      gl.readPixels(0,0,32,32,gl.RGBA,gl.UNSIGNED_BYTE,pixels);reads++;
      check(pixels[(16*32+16)*4+3]>240,'sample is nonempty');
      for(let p=0;p<pixels.length;p+=4) for(let c=0;c<3;c++) if(c!==i%3 && pixels[p+c]>1) contaminated++;
    }
    check(gl.getError()===gl.NO_ERROR,'no WebGL errors');return {reads,contaminated};
  }
  let good,bad;
  try {
    good=sample();check(good.contaminated===0,'padded mip samples contain foreign colors');
    FIDELITY.atlasCell=144;FIDELITY.atlasGutter=2;
    bad=sample();check(bad.contaminated>0,'negative control must expose two-pixel gutter bleed');
  } finally {
    FIDELITY.atlasCell=oldCell;FIDELITY.atlasGutter=oldGutter;
    projectedAtlas.splice(0,projectedAtlas.length,...savedNormal);giantAtlas.splice(0,giantAtlas.length,...savedGiant);
    uploadSwarmAtlas(gl,gpuProgram);gl.enable(gl.BLEND);gl.bindVertexArray(gpuVAO);gl.useProgram(gpuProgram);
  }
  // Observe the actual drawImage call in the forced Canvas fallback.
  const original=ctx.drawImage,qualities=[];ctx.drawImage=function(...args){qualities.push([this.imageSmoothingEnabled,this.imageSmoothingQuality]);return original.apply(this,args)};
  const active=gpuSwarm;gpuSwarm=null;makeEnemy();Object.assign(enemies.at(-1),{x:p.x+20,y:p.y+20,emerge:0});drawSwarm();gpuSwarm=active;ctx.drawImage=original;
  check(qualities.length>0 && qualities.every(q=>q[0]&&q[1]==='high'),'fallback scales with high-quality smoothing');
  return {good,bad,fallbackDraws:qualities.length,atlas:[GAME.art.atlasWidth,GAME.art.atlasHeight]};
}'''
with Server(ROOT) as url, sync_playwright() as pw:
    browser=pw.chromium.launch(args=BROWSER_ARGS)
    page=browser.new_page(viewport={'width':640,'height':360})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script(INIT)
    page.goto(url+'/index.html',timeout=120000)
    page.wait_for_function('projectedAtlas.length===GAME.probes.length',timeout=120000)
    result=page.evaluate(SCRIPT)
    page.evaluate("window.__lostContext=gpuSwarm.getExtension('WEBGL_lose_context');window.__lostContext.loseContext()")
    page.wait_for_function('gpuSwarm===null')
    page.evaluate('window.__lostContext.restoreContext()')
    page.wait_for_function("gpuSwarm && gpuAtlasTexture && gpuSwarm.getTexParameter(gpuSwarm.TEXTURE_2D,gpuSwarm.TEXTURE_MAX_LEVEL)===3")
    assert page.evaluate('gpuSwarm.getError()===gpuSwarm.NO_ERROR')
    assert not errors,errors
    browser.close()
print('ATLAS MIPS PASS:',result,'context restoration regenerates bounded mips')
