/* Start screen runtime (Tactical Neon redesign, Nov 8). No gameplay-frame work.
   - Scales the fixed 1600x900 menu stage to the window (--tn-scale).
   - Plays the title's fractal loop (assets/menu-fractal.mp4: seamless 8 s Julia deep zoom into the alpha fixed point,
     rendered by tools/fractal/jdz.c) only while the menu is visible, motion is not quiet and reduced motion is off.
   The fractal, sigil and Innate diamond are positioned in CSS on the title's period (menus.css §3). */
(()=>{
  const STAGE_W=1600,STAGE_H=900,SRC='assets/menu-fractal.mp4?v=1',POSTER='assets/menu-fractal.jpg?v=1';
  function install(){
    const menu=document.getElementById('menu'),stage=menu&&menu.querySelector('.tn-stage'),host=menu&&menu.querySelector('.start-fractal');
    if(!menu||!stage||!host)return;
    function fit(){const s=Math.min(innerWidth/STAGE_W,innerHeight/STAGE_H);stage.style.setProperty('--tn-scale',String(Math.max(.2,s)));}
    fit();addEventListener('resize',fit);
    const video=document.createElement('video');video.className='fractal-video';video.muted=true;video.defaultMuted=true;video.loop=true;video.playsInline=true;
    video.preload='auto';video.disablePictureInPicture=true;video.setAttribute('aria-hidden','true');video.poster=POSTER;video.src=SRC;host.append(video);
    video.addEventListener('loadeddata',()=>{host.dataset.ready='true';});
    video.addEventListener('playing',()=>{host.dataset.mediaState='playing';});
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    let enabled=true,paused=false,destroyed=false;
    function visible(){return !menu.hidden&&!menu.classList.contains('hidden')&&menu.getAttribute('aria-hidden')!=='true'&&getComputedStyle(menu).display!=='none';}
    function sync(){
      if(destroyed)return;const root=document.documentElement.dataset;
      const run=enabled&&!paused&&visible()&&!reduce.matches&&root.signalMotion!=='quiet'&&root.developerPause!=='true'&&document.visibilityState!=='hidden';
      if(run){const p=video.play();if(p&&p.catch)p.catch(()=>{});}else video.pause();
    }
    const observer=new MutationObserver(sync);observer.observe(menu,{attributes:true,attributeFilter:['class','style','hidden','aria-hidden']});
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-signal-motion','data-developer-pause']});
    reduce.addEventListener?.('change',sync);document.addEventListener('visibilitychange',sync);
    window.NMBStartFractal={setEnabled(value){enabled=!!value;host.hidden=!enabled;sync();},setPaused(value){paused=!!value;sync();},
      destroy(){destroyed=true;observer.disconnect();removeEventListener('resize',fit);video.pause();video.removeAttribute('src');video.load();video.remove();}};
    window.addEventListener('pagehide',()=>video.pause());window.addEventListener('pageshow',sync);sync();
  }
  if(document.getElementById('menu'))install();else if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();
