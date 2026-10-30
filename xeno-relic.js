/* Xenoform Relic cards: subtle static glass on hover; synchronized signature squares. */
(function(root){
  'use strict';
  let serial=0;
  function profile(tier,rank){return{tier:Math.max(0,Math.min(6,Number(tier)||0)),rank:Math.max(1,Math.min(10,Number(rank)||1))};}
  function valuesDiffer(before,after){
    const normalize=value=>String(value).replace(/^\s*→\s*/,'').trim().replace(/\s+/g,' ');
    const a=normalize(before),b=normalize(after);if(a===b)return false;
    const numeric=/^(-?[\d,.]+)(.*)$/;const x=a.match(numeric),y=b.match(numeric);
    return !(x&&y&&x[2]===y[2]&&Number(x[1].replaceAll(',',''))===Number(y[1].replaceAll(',','')));
  }
  function pruneUnchangedValues(card){
    const values=card.querySelector('.card-values');if(!values)return;
    for(const row of values.querySelectorAll(':scope > div')){
      const before=row.querySelector('b'),after=row.querySelector('em');if(before&&after&&!valuesDiffer(before.textContent,after.textContent))row.remove();
    }
    values.dataset.count=String(values.children.length);
    const body=card.querySelector('p');if(body)card.setAttribute('aria-description',(card.querySelector('.card-subtitle')?.textContent||'')+'\n'+body.textContent+'\n'+values.textContent);
  }
  function decorate(card,options={}){
    if(!card||!card.querySelector)return;
    const p=profile(options.tier,options.rank);card.classList.add('xeno-relic');card.dataset.relicTier=p.tier;card.dataset.relicRank=p.rank;
    card.dataset.innate=String(!!options.innate);
    let spectrum=card.querySelector('.relic-spectrum');
    if(options.innate&&!spectrum){spectrum=document.createElement('span');spectrum.className='relic-spectrum';spectrum.setAttribute('aria-hidden','true');card.append(spectrum);}
    else if(!options.innate&&spectrum)spectrum.remove();
    const name=card.querySelector('h3');
    let subtitle=card.querySelector('.card-subtitle');
    if(!subtitle&&name){subtitle=document.createElement('div');subtitle.className='card-subtitle';name.after(subtitle);}
    if(subtitle){subtitle.textContent=options.subtitle||'';subtitle.title=subtitle.textContent;}
    let halo=card.querySelector('.relic-halo');
    if(p.tier===6&&!halo){halo=document.createElement('span');halo.className='relic-halo';halo.setAttribute('aria-hidden','true');card.append(halo);}
    else if(p.tier!==6&&halo)halo.remove();
    for(const old of card.querySelectorAll(':scope > .relic-fractal,:scope > .relic-satin'))old.remove();
    card.removeAttribute('data-fractal-depth');
    const id='xeno-art-'+(++serial);
    if(!card.querySelector(':scope > .card-copy')){
      const copy=document.createElement('div');copy.className='card-copy';
      for(const paragraph of card.querySelectorAll(':scope > p'))copy.append(paragraph);
      card.querySelector('.card-bottom').before(copy);
    }
    pruneUnchangedValues(card);
    if(!card.querySelector('.relic-glass')){const glass=document.createElement('span');glass.className='relic-glass';glass.setAttribute('aria-hidden','true');card.append(glass);}
    if(!card.querySelector('.review-art,.xeno-art')&&options.art!==false){
      const art=document.createElement('div');art.className='xeno-art';art.innerHTML=artwork(p.tier>=5?2:p.tier===4?1:0,id+'-art')+`<span>${options.caption||'XENOFORM ADAPTATION'}</span>`;
      const anchor=card.querySelector('.card-instrument');if(anchor)anchor.after(art);else card.prepend(art);
    }
    let mark=card.querySelector('.card-signature');
    if(!mark){mark=card.querySelector('.card-bottom>b');if(mark){mark.className='card-signature';mark.setAttribute('aria-hidden','true');mark.innerHTML='<i></i><i></i><b>'+ (options.glyph||card.querySelector('.card-instrument b')?.innerHTML||'')+'</b>';}}
    for(const square of card.querySelectorAll('.card-signature>i')){const inner=!!square.previousElementSibling; if(!square.style.animationDelay)square.style.animationDelay=(-(performance.now()/1000)%(inner?32:64))+'s';}
  }
  function activate(card,active){if(card)card.dataset.relicActive=String(!!active);}
  root.NMBRelic={profile,decorate,activate,valuesDiffer};
  if(typeof module!=='undefined'&&module.exports)module.exports=root.NMBRelic;

function artwork(i,id){const defs=`<defs><linearGradient id="metal${i}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="currentColor" stop-opacity=".45"/><stop offset="1" stop-color="currentColor" stop-opacity=".03"/></linearGradient></defs>`;
const parts=[`<path d="m66 42 68-19 62 36-68 23z" fill="url(#metal0)"/><path d="m66 42 62 40v20L66 62z" fill="currentColor" opacity=".12"/><path d="m128 82 68-23v21l-68 22z" fill="currentColor" opacity=".35"/><path d="m66 42 68-19 62 36-68 23zm0 0v20l62 40 68-22V59m-68 23v20m-62-40 68-19 62 37"/><path d="m89 40 50 30 34-11M39 74l32 18m117-65 30 18" opacity=".45"/>`,`<path d="m113 68 19-19 19 19-19 19z" fill="url(#metal1)"/><path d="m113 68 19-19 19 19-19 19zM130 49 180 20m-31 47 52 21m-88-20L60 34"/><path d="m45 28 26-6 14 15-25 7zM176 17l24-7 17 14-25 8zM191 88l27-8 18 15-29 8z" fill="url(#metal1)"/><path d="m45 28 26-6 14 15-25 7zm131-11 24-7 17 14-25 8zm15 71 27-8 18 15-29 8z"/><path d="m76 52 23 9m55-16 16-10m-6 41 16 7M132 29v-9m-17 77-7 10" opacity=".4"/>`,`<path d="m94 21 60 13 28 56-61-14z" fill="url(#metal2)" opacity=".9"/><path d="m76 31 60 13 28 56-61-14z"/><path d="m94 21 60 13 28 56-61-14zm18 10 33 8 17 35-33-8z"/><path d="m94 21-18 10m78 3-18 10m46 46-18 10m-43-24-18 10" opacity=".35"/><path d="m60 16 143 94M58 74l22 5m109-40 22 5" opacity=".25"/><path d="m123 45 15 3 9 18-16-4z" fill="currentColor"/><circle cx="135" cy="59" r="53" stroke-dasharray="2 9" opacity=".3"/>`];return `<svg class="review-diagram" viewBox="0 0 260 120" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.2">${defs}${parts[i]}</svg>`.replaceAll('metal'+i,id);}
})(typeof window!=='undefined'?window:globalThis);
