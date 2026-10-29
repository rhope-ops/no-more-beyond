function xenoOfferStyle(u){
 const rarity=Math.max(0,RARITIES.findIndex(t=>t.name===u.tier?.name));
 return{tier:u.mythic?5:u.weaponLegend||u.legendary?Math.max(4,rarity):rarity,rank:Math.max(1,Math.min(10,cardCopyRank(u)+1))};
}
function applyXenoOfferCards(){
 if(typeof document.querySelectorAll!=='function'||typeof NMBRelic==='undefined')return;
 const host=$('cards');host.setAttribute('data-card-system','xenoform');
 host.querySelectorAll('.card').forEach((card,i)=>{
   const u=currentOffers[i];if(!u)return;
   const weapon=u.weapon==='BLK'?'BMR':u.weapon||u.weapons?.join(' + ')||'SYSTEM';
   NMBRelic.decorate(card,{art:false,...xenoOfferStyle(u),glyph:cardGlyph(u.weapon),caption:weapon+' / '+(u.mythic?'TRANSFORMATION':u.unlock?'ACQUISITION':'ADAPTATION')});
   const copy=nvnCopy(u),art=document.createElement('div');art.className='xeno-art';if(copy&&NMBCardArt.art[copy.id])art.innerHTML=NMBCardArt.render(copy.id,xenoOfferStyle(u).tier);card.querySelector('.card-top').after(art);
   const slot=document.createElement('div');slot.className='live-card-slot';card.before(slot);slot.append(card);
 });
}
function installXenoRelic(){
 GAME.presentation.cards='Xenoform Relic / purpose-driven vector art + static glass';
 const previous=renderOffers;renderOffers=function(...args){const result=previous.apply(this,args);applyXenoOfferCards();return result;};
 if(typeof document.querySelectorAll!=='function'||typeof location==='undefined'||location.hostname!=='terminal.local'||location.hash!=='#qa')return;
 const b=document.createElement('button');b.id='relic-offer-review';b.textContent='RELIC OFFER REVIEW';b.style.cssText='position:fixed;top:8px;right:8px;z-index:110';
 b.onclick=()=>{start();drop=0;openingDraftPending=false;need=Infinity;p.inv=1e6;p.loadoutChosen=true;runClock=550;for(const k of RING_WEAPONS)acquireWeapon(k);p.weaponRanks.BLK=1;state='upgrade';currentOffers=['BLK_force','shortDivision','postcognition'].map((id,i)=>({...designCard(id),tier:RARITIES[[0,4,5][i]]}));renderOffers();$('up').classList.remove('hidden');sceneDirty=true;};document.body.append(b);
}
