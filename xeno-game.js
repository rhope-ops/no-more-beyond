function xenoOfferStyle(u){
 const copy=nvnCopy(u),rank=Math.max(1,Math.min(10,cardCopyRank(u)+1)),innate=!!(u.innate||copy?.innate);
 const rarity=Math.max(0,RARITIES.findIndex(t=>t.name===u.tier?.name));
 let tier=rarity===6?6:u.mythic?5:u.weaponLegend||u.legendary?Math.max(4,rarity):rarity;
 if(innate){const own=RARITIES.findIndex(t=>t.name===nvnCopyLevel(copy,cardCopyRank(u)+1)?.rarity);if(own>=0)tier=own;}
 return{tier,rank,innate,subtitle:copy?.subtitle||u.subtitle||''};
}
function resizeXenoOfferCards(){
 const host=$('cards'),count=Math.max(1,host?.querySelectorAll('.live-card-slot').length||0);if(!host)return;
 // Event-driven: fit 3–6 complete faces; the existing HUD's five-card scale stays separate.
 const scale=Math.max(.2,Math.min(1,(innerWidth-90-12*(count-1))/(360*count),(innerHeight-240)/680));
 host.style.setProperty('--face-scale',scale);
}
function applyXenoOfferCards(){
 if(typeof document.querySelectorAll!=='function'||typeof NMBRelic==='undefined')return;
 const host=$('cards');host.setAttribute('data-card-system','xenoform');
 host.querySelectorAll('.card').forEach((card,i)=>{
   const u=currentOffers[i];if(!u)return;
   const weapon=u.weapon==='BLK'?'BMR':u.weapon||u.weapons?.join(' + ')||'SYSTEM';
   const style=xenoOfferStyle(u);
   NMBRelic.decorate(card,{art:false,...style,glyph:cardGlyph(u.weapon),caption:weapon+' / '+(u.mythic?'TRANSFORMATION':u.unlock?'ACQUISITION':'ADAPTATION')});
   card.style.setProperty('--rarity',RARITIES[style.tier].color);
   const label=card.querySelector('.rarity-label');
   if(label){label.textContent=(style.innate?'INNATE / ':'')+(u.unlock&&!style.innate?'ACQUISITION':RARITIES[style.tier].name.toUpperCase()+(u.hybrid?' / HYBRID':''));}
   const copy=nvnCopy(u),art=document.createElement('div');art.className='xeno-art';if(copy&&NMBCardArt.art[copy.id])art.innerHTML=NMBCardArt.render(copy.id,style.tier);card.querySelector('.card-top').after(art);
   if(style.tier===6){const svg=art.querySelector('svg');if(svg)svg.style.color=RARITIES[6].color;}
   const slot=document.createElement('div');slot.className='live-card-slot';card.before(slot);slot.append(card);
 });
 resizeXenoOfferCards();
}
function installXenoRelic(){
 GAME.presentation.cards='Xenoform Relic / purpose-driven vector art + static glass';
 addEventListener('resize',resizeXenoOfferCards);
 const previous=renderOffers;renderOffers=function(...args){const result=previous.apply(this,args);applyXenoOfferCards();return result;};
 }
