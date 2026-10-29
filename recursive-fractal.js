/* Recursive Fractal Animation — the approved Julia deep zoom, independent of card hover. */
(function(root){
  'use strict';
  const NAME='Recursive Fractal Animation';
  const MOTION=Object.freeze({duration:8,frames:240,size:192,zoom:3.987141014705487,escapeCaps:[4,6,9,13,19,28,40,60]});
  const fractalAssets=Object.fromEntries([1,2,3,4,5,6,7,8].map(depth=>[depth,'assets/julia-deep-'+depth+'.mp4']));
  const fractalPosterAssets=Object.fromEntries([1,2,3,4,5,6,7,8].map(depth=>[depth,'assets/julia-deep-'+depth+'.png']));
  const controllers=new Map();
  const reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
  function profile(tier,rank){
    tier=Math.max(0,Math.min(5,Number(tier)||0));rank=Math.max(1,Math.min(10,Number(rank)||1));
    const investment=(rank-1)/9,depth=Math.min(8,1+tier+Math.floor(investment*2));
    return{tier,rank,depth,escapeCap:MOTION.escapeCaps[depth-1],period:(12-tier*1.7)/(1+investment*.25)};
  }
  function mount(host,options={}){
    controllers.get(host)?.destroy();
    for(const [element,r]of controllers)if(!element.isConnected)r.destroy();
    if(controllers.size>=8)throw new Error('Recursive Fractal Animation surface limit reached');
    const p=profile(options.tier,options.rank),field=document.createElement('span');
    field.className='recursive-fractal';field.setAttribute('aria-hidden','true');
    field.style.opacity=String(options.opacity??1);field.style.setProperty('--fractal-color',options.color||'currentColor');
    const poster=document.createElement('img');poster.className='fractal-poster';poster.alt='';poster.src=fractalPosterAssets[p.depth]+'?v=3';
    const tint=document.createElement('span');tint.className='fractal-tint';field.append(poster,tint);host.append(field);
    host.dataset.animationName=NAME;host.dataset.animationPeriod=p.period;host.dataset.fractalDepth=p.depth;
    let video=null,active=options.active!==false,disposed=false;
    function sync(){
      if(disposed)return;
      const play=active&&!document.hidden&&!reduced?.matches&&host.isConnected;
      if(play&&!video){
        video=document.createElement('video');video.className='fractal-video';video.muted=true;video.defaultMuted=true;video.loop=true;video.playsInline=true;video.preload='auto';video.disablePictureInPicture=true;
        video.setAttribute('muted','');video.setAttribute('playsinline','');video.setAttribute('aria-hidden','true');
        video.addEventListener('playing',()=>{if(!disposed){field.dataset.renderer='julia-deep-zoom';field.dataset.mediaState='playing';}});
        video.addEventListener('pause',()=>{if(!disposed)field.dataset.mediaState='paused';});
        video.addEventListener('error',()=>{if(!disposed){field.removeAttribute('data-renderer');field.dataset.mediaState='poster';}});
        video.src=fractalAssets[p.depth]+'?v=3';video.playbackRate=MOTION.duration/p.period;field.append(video);
      }
      if(video){if(play)video.play().catch(()=>{if(!disposed)field.dataset.mediaState='paused';});else video.pause();}
      host.dataset.animationActive=String(play);
    }
    const controller={
      profile:p,sync,
      activate(value,restart=false){active=!!value;if(video&&restart)video.currentTime=0;sync();},
      destroy(){if(disposed)return;disposed=true;if(video){video.pause();video.removeAttribute('src');video.load();}field.remove();controllers.delete(host);}
    };
    controllers.set(host,controller);sync();return controller;
  }
  if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{for(const r of controllers.values())r.sync();});
  reduced?.addEventListener('change',()=>{for(const r of controllers.values())r.sync();});
  root.NMBRecursiveFractal={NAME,MOTION,profile,mount,fractalAssets,fractalPosterAssets};
  if(typeof module!=='undefined'&&module.exports)module.exports=root.NMBRecursiveFractal;
})(typeof window!=='undefined'?window:globalThis);
