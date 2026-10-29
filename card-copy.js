/* Shared fragments are inherited by card definitions. Exported verbatim into Appendix D. */
const CARD_COPY={
 shared:{
  weaponRank:'Weapon upgrade {rank} → {next}.',
  capstone:'CAPSTONE: this purchase grants three times the normal stat gains. Automation remains a separate Legendary card for supported weapons.',
  force:'Increase this weapon’s damage, reach and applicable width. The values above show this purchase’s exact changes.',
  multi:'Improve this weapon’s output and shorten its cycle. The values above show this purchase’s exact changes.',
  automation:'Requires this weapon at upgrade 10. One acquisition. Inherits the weapon’s applicable upgrades and its own source damage scaling.',
  mythic:'Requires all of this weapon’s non-Automation Legendaries at maximum rank. One acquisition.',
  universal:'Applies to the player for the rest of this run.',
  shortDivision:'Each projectile fractures once on enemy collision. Child damage is relative to its immediate parent. Descendants exclude ancestor-hit targets.',
  refraction:'Paths form a narrow arc and appear in the aiming preview. Applies to Automation.',
  diffraction:'Intercepts the entire interior of deployed and permanent micro-drone orbits. Touching a drone or laser is unnecessary.',
  rank:'Rank {rank} → {next}.',
  forceSWP:'Increase SWP damage and maximum path length. Width stays unchanged; milestone recasts follow the same paths.'
 },
 cards:{
  BLK_force:{extends:['weaponRank','force'],body:''},SLC_force:{extends:['weaponRank','force'],body:'Improve route damage and the destination explosion.'},SWP_force:{extends:['weaponRank','forceSWP'],body:''},NAM_force:{extends:['weaponRank','force'],body:'Both base collapse and captured-mass damage increase.'},DRN_force:{extends:['weaponRank','force'],body:'Improve the shared drone damage source.'},CLR_force:{extends:['weaponRank','force'],body:'Improve fan damage, reach and angle.'},
  BLK_multi:{extends:['weaponRank','multi'],body:'Add rifle projectiles, up to eight.'},SLC_multi:{extends:['weaponRank','multi'],body:'Increase SLC damage and reduce charge recovery time. This does not grant Legion shadows.'},SWP_multi:{extends:['weaponRank','multi'],body:'Increase SWP damage and reduce recharge time.'},NAM_multi:{extends:['weaponRank','multi'],body:'Add simultaneous NAM cores, up to twelve.'},DRN_multi:{extends:['weaponRank','multi'],body:'Add drones, up to twenty-four.'},CLR_multi:{extends:['weaponRank','multi'],body:'Add follow-up ruptures, up to twelve. Charge time is a separate milestone effect.'},
  precision:{extends:['universal'],body:'Increase shared critical chance and critical damage for every weapon.'},vitality:{extends:['universal'],body:'Increase maximum vitality and regeneration, and restore vitality immediately.'},plating:{extends:['universal'],body:'Increase flat damage guard and percentage damage reduction.'},mobility:{extends:['universal'],body:'Increase player movement speed.'},assimilation:{extends:['universal'],body:'Increase experience gained from collected crystals.'},accumulation:{extends:['universal'],body:'Increase experience collection radius. Purchase {next} of 5.'},precognition:{extends:['universal'],body:'Improve relative weights toward higher ordinary card rarities. Purchase {next} of 10; this does not guarantee a particular tier.'},convergence:{extends:['universal'],body:'Increase every weapon’s damage, including NAM captured-mass damage.'},
  shortDivision:{extends:['rank','shortDivision'],ranks:['Create 2 children at 25% parent damage. Children cannot split.','Create 3 children at 50% parent damage. Children may split for 1 additional generation.','Create 5 children at 75% parent damage. Children may split for 2 additional generations.']},
  longGoodbye:{body:'Double SLC range and gain a second charge. Charges recover individually.'},terminalBloom:{body:'Increase destination explosion damage by 5% for each enemy inside that explosion’s radius.'},
  refraction:{extends:['rank','refraction'],ranks:['Split SWP into 3 total paths. Additional paths deal 33.3% source damage.','Split SWP into 5 total paths. Additional paths deal 66.6% source damage.','Split SWP into 7 total paths. Additional paths deal 100% source damage.']},
  tidalLock:{body:'NAM captures hostile projectiles. Each captured projectile increases its radius and subsequent damage by 1%. Applies to Automation.'},
  eventHorizon:{extends:['rank'],ranks:['Double NAM radius relative to its pre-Legendary radius. Applies to Automation.','Triple NAM radius relative to its pre-Legendary radius, replacing the previous double-radius effect. Applies to Automation.']},
  diffraction:{extends:['rank','diffraction'],ranks:['Nullify incoming hostile projectiles.','Reflect incoming hostile projectiles instead of nullifying them.']},
  deltaP:{body:'Breaking a shield with CLR transfers fracture pressure to nearby shields and damages exposed units. The transfer does not recurse.'},
  swpAutomation:{extends:['automation'],body:'Automatically sweep random enemy positions at 25% source damage, with reduced geometry. Same-path recasts and Refraction apply.'},
  namAutomation:{extends:['automation'],body:'Automatically place NAM at the densest nearby enemy cluster at 25% source damage, with reduced geometry. Event Horizon and Tidal Lock apply.'},
  drnAutomation:{extends:['automation'],body:'Maintain a smaller orbit of micro-drones that laser the terrain at 50% source damage continuously. Does not gain the manual activation’s 0.25-second protection window.'},
  postcognition:{extends:['mythic'],body:'An offset copy of the BLK rifle replays your shots toward their original aim directions after 0.35 seconds. Both rifles deal 150% damage.'},
  legion:{extends:['mythic'],body:'Each manual SLC creates 12 shadows that travel in random directions and explode with the upgraded SLC destination damage. Interdict blocks shadows.'},
  sunshard:{extends:['mythic'],body:'Replace Refraction’s 7-path pattern with 12 paths at full source damage each. Double SWP damage and maximum range. Recasts and Automation inherit the new pattern.'},
  singularity:{extends:['mythic'],body:'Double NAM damage. Each core collapses 3 times at its original position, retaining captured mass and expanding between collapses.'},
  lightcrown:{extends:['mythic'],body:'Deploy 3 concentric manual drone formations. Triple drone count, up to twenty-four, and double drone damage. Extra orbits apply to all deployed formations.'},
  culmination:{extends:['mythic'],body:'CLR executes 2 additional same-strength ruptures after the initial activation. Ordinary follow-up ruptures remain separate.'},
  dysonSwarm:{extends:['universal'],body:'Add 1 card choice at each level-up. Stacks with Possibility and Dyson Sphere. One acquisition.'},
  dysonSphere:{extends:['universal'],body:'Requires Dyson Swarm. Add 1 further card choice at each level-up. Stacks with Possibility and Dyson Swarm. One acquisition.'},
  accumulationLegend:{extends:['universal'],body:'Requires 5 Accumulation upgrades. Double the current experience collection radius. One acquisition.'},
  arenaCollection:{extends:['universal'],body:'Requires Distant Accumulation. Attract experience crystals across the entire arena until collected. One acquisition.'},
  acquire_SWP:{body:'Equip Orbital Sweep. Hold RMB, point a direction and release to strike the full available path.'},
  acquire_NAM:{body:'Equip NAM. Hold Q to aim and release to throw a core that captures enemies before a mass-powered collapse.'},
  acquire_DRN:{body:'Equip Drone Array. Passive sniper shots target the highest-health nearby enemy. Press R to deploy two ground-laser orbits and nullify projectiles for 0.25 seconds.'},
  acquire_CLR:{body:'Equip CLR. Double-click LMB, hold the second click and release a shield-breaking fan. Base full charge takes 1.50 seconds.'}
 },
 milestones:{BLK:['Gain +1 pierce.','Gain +1 pierce.','Gain +1 pierce.'],SLC:['Destination hits refund 1% cooldown per enemy hit.','Destination hits refund 2% cooldown per enemy hit.','Destination hits refund 3% cooldown per enemy hit.'],SWP:['Gain 1 same-path recast.','Gain another same-path recast (2 total).','Gain another same-path recast (3 total).'],NAM:['Add 0.33 seconds of gravitational pull.','Add another 0.33 seconds of gravitational pull.','Add another 0.33 seconds of gravitational pull.'],DRN:['Orbit 3 times instead of 2.','Orbit 4 times instead of 3.','Orbit 5 times instead of 4.'],CLR:['Full charge takes 1.17 seconds instead of 1.50.','Full charge takes 0.84 seconds instead of 1.17.','Full charge takes 0.50 seconds instead of 0.84.']}
};
function cardCopyEntry(u){return CARD_COPY.cards[u.id]||CARD_COPY.cards['acquire_'+u.weapon];}
function cardCopyRank(u,s=p){return u.weaponLegend?(s.legendRanks?.[u.id]||0):u.weapon&&u.family?(s.weaponRanks?.[u.weapon]||0):(s.familyRanks?.[u.key]||0);}
function cardCopyText(u,s=p){const entry=cardCopyEntry(u);if(!entry)return u.description||'';const rank=cardCopyRank(u,s),values={weapon:u.weapon||'',rank,next:rank+1},chunks=(entry.extends||[]).map(k=>CARD_COPY.shared[k]);chunks.push(entry.ranks?.[rank]||entry.body||'');if(u.weapon&&u.family){const next=rank+1;if([3,6,9].includes(next))chunks.push('MILESTONE: '+CARD_COPY.milestones[u.weapon][next/3-1]);if(next===10)chunks.push(CARD_COPY.shared.capstone);}return chunks.filter(Boolean).join(' ').replace(/\{(weapon|rank|next)\}/g,(_,k)=>values[k]);}
/* Compact face copy follows v32 density. Full inherited text remains in review/detail copy. */
const CARD_FACE={force:'Increase damage, width and reach.',forceSWP:'Increase path damage and maximum range.',forceSLC:'Strengthen the cut and arrival blast; increase width and reach.',multiBLK:'More rifle projectiles and faster fire.',multiSLC:'Stronger cut and arrival blast; faster charge recovery.',multiSWP:'Stronger sweeps and faster recharge.',multiNAM:'More simultaneous cores and faster recharge.',multiDRN:'More drones and faster recharge.',multiCLR:'More follow-up ruptures and faster recharge.'};
function cardFaceText(u){const entry=cardCopyEntry(u),rank=cardCopyRank(u);let text;if(u.weapon&&u.family){text=u.family==='force'?CARD_FACE[u.weapon==='SWP'?'forceSWP':u.weapon==='SLC'?'forceSLC':'force']:CARD_FACE['multi'+u.weapon];const next=rank+1;if([3,6,9].includes(next))text+=' '+CARD_COPY.milestones[u.weapon][next/3-1];if(next===10)text+=' Capstone: triple normal gains.';}else text=entry?.ranks?.[rank]||entry?.body||u.description||'';return text.replace(/\{(rank|next|weapon)\}/g,(_,key)=>({rank,next:rank+1,weapon:u.weapon||''})[key]);}
const CARD_FACE_NAMED={
 shortDivision:['2 children at 25% parent damage. Children cannot split.','3 children at 50% parent damage; 1 further child generation.','5 children at 75% parent damage; 2 further child generations.'],
 refraction:['3 paths; additional paths deal 33.3% damage. Includes Automation.','5 paths; additional paths deal 66.6% damage. Includes Automation.','7 paths; additional paths deal full damage. Includes Automation.'],
 eventHorizon:['Double NAM radius. Includes Automation.','Triple base NAM radius, replacing 2×. Includes Automation.'],
 diffraction:['Nullify projectiles inside manual and micro-drone orbits.','Reflect projectiles inside manual and micro-drone orbits.'],
 longGoodbye:'Double SLC range and gain a second charge.',terminalBloom:'+5% arrival-blast damage per enemy inside the blast radius.',tidalLock:'Captured projectiles each add 1% NAM radius and damage.',deltaP:'Broken shields relay 45% CLR pressure to nearby shields and units.',
 swpAutomation:'Automatically sweep enemy positions at 25% source damage.',namAutomation:'Automatically target the densest nearby cluster at 25% source damage.',drnAutomation:'Permanent micro-drones deal 50% damage. No activation protection window.',
 postcognition:'A second rifle repeats your shots after 0.35s. Both deal 150% damage.',legion:'Manual SLC releases 12 random shadows with your arrival-blast power.',sunshard:'12 full-strength paths. Double SWP range and damage.',singularity:'Double damage. Each core collapses 3 times in place, retaining mass.',lightcrown:'3 manual formations; triple drone count and double damage.',culmination:'Repeat CLR 2 more times at the original release strength.',
 dysonSwarm:'+1 card choice at every level-up. Stacks with Possibility and Dyson Sphere.',dysonSphere:'Requires Dyson Swarm. Add 1 further card choice at every level-up.',accumulationLegend:'After 5 Accumulation upgrades, double collection radius.',arenaCollection:'Attract experience across the entire arena until collected.',
 acquire_SWP:'Hold RMB, point and release to sweep the full available path.',acquire_NAM:'Hold Q, aim and release a mass-capturing gravitational core.',acquire_DRN:'Passive sniper shots. Press R for laser orbits and 0.25s projectile protection.',acquire_CLR:'Double LMB, hold and release a shield-breaking fan. Full charge: 1.50s.'
};
const expandedFaceText=cardFaceText;
cardFaceText=function(u){const brief=CARD_FACE_NAMED[u.id]||u.unlock&&CARD_FACE_NAMED['acquire_'+u.weapon];return brief?(Array.isArray(brief)?brief[cardCopyRank(u)]:brief):expandedFaceText(u);};
