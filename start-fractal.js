/* Menu integration for Recursive Fractal Animation. No gameplay-frame work. */
(()=>{
  function install(){
    const menu=document.getElementById('menu');if(!menu||!window.NMBRecursiveFractal)return;
    const host=document.createElement('div');host.className='start-fractal';host.setAttribute('aria-hidden','true');menu.prepend(host);
    const heading=menu.querySelector('h1'),walker=heading?document.createTreeWalker(heading,NodeFilter.SHOW_TEXT):null;
    let text,periodNode=null,periodOffset=-1;
    while(walker&&(text=walker.nextNode())){const offset=text.textContent.lastIndexOf('.');if(offset>=0){periodNode=text;periodOffset=offset;}}
    const range=periodNode?document.createRange():null,measure=document.createElement('canvas').getContext('2d');
    if(range){range.setStart(periodNode,periodOffset);range.setEnd(periodNode,periodOffset+1);}
    let destroyed=false;
    function position(){
      if(destroyed||!range)return;
      const box=range.getBoundingClientRect(),bounds=host.getBoundingClientRect();if(!box.width||!box.height)return;
      const style=getComputedStyle(periodNode.parentElement),size=parseFloat(style.fontSize);
      measure.font=style.fontStyle+' '+style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
      const metrics=measure.measureText('.'),ascent=metrics.fontBoundingBoxAscent??size*.8,descent=metrics.fontBoundingBoxDescent??size*.2,scale=box.height/(ascent+descent);
      // Center on the period's visible ink, rather than the full-height text line box.
      const x=box.left+(-metrics.actualBoundingBoxLeft+metrics.actualBoundingBoxRight)/2-bounds.left;
      const y=box.top+(ascent+(metrics.actualBoundingBoxDescent-metrics.actualBoundingBoxAscent)/2)*scale-bounds.top;
      host.style.setProperty('--fractal-center-x',x+'px');host.style.setProperty('--fractal-center-y',y+'px');host.dataset.anchorReady='true';
      host.dataset.anchorX=x;host.dataset.anchorY=y;
    }
    const layout=new ResizeObserver(position);layout.observe(menu);if(heading)layout.observe(heading);
    document.fonts?.ready.then(position);document.fonts?.addEventListener('loadingdone',position);
    // Common rank 2 is the exact motion profile used in the approved card viewer.
    const animation=NMBRecursiveFractal.mount(host,{tier:0,rank:2,color:'#99c5bf',opacity:.13,active:false});
    let enabled=true,paused=false;
    function sync(){position();animation.activate(enabled&&!paused&&!menu.hidden&&!menu.classList.contains('hidden')&&menu.getAttribute('aria-hidden')!=='true'&&getComputedStyle(menu).display!=='none'&&document.documentElement.dataset.signalMotion!=='quiet'&&document.documentElement.dataset.developerPause!=='true');}
    const observer=new MutationObserver(sync);observer.observe(menu,{attributes:true,attributeFilter:['class','style','hidden','aria-hidden']});
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-signal-motion','data-developer-pause']});
    window.NMBStartFractal={setEnabled(value){enabled=!!value;host.hidden=!enabled;sync();},setPaused(value){paused=!!value;sync();},destroy(){destroyed=true;observer.disconnect();layout.disconnect();document.fonts?.removeEventListener('loadingdone',position);animation.destroy();host.remove();}};
    window.addEventListener('pagehide',()=>animation.activate(false));window.addEventListener('pageshow',sync);sync();
  }
  if(document.getElementById('menu'))install();else if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();
