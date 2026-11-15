/* Gameplay registry: stable IDs/nicknames and tunable counts for rapid iteration. */
const GAME = {
  version: 64,
  weaponLabels:{BLK:'BMR'}, // player-facing names where an internal key differs (BMR = Block Materiel Rifle; internal id stays BLK until a save migration)
  // Tactical Neon HUD (hud-ring.js; docs/art-style.md §5a/§5b). Ring angles are ground degrees; R/w in ground units at ring.zoom (fixed on screen at every camera zoom).
  // The OVR bubble radius = bubbleRatio x the ring's on-screen radius, centred on the ring (art-style §9a: 66 vs 44).
  hud:{ring:{R:44,w:2.6,zoom:1.6,levelTextGap:12,slcGap:6.6,slcTextGap:12.5, // slcGap/slcTextGap: SLC charge track and its label, ground units outside VIT's centre line (reference art-style.html: 4.2 / 9; T11 widened so the track clears VIT's ticks)
   V:[-100,0],N:[90,190],O:[25,65],L:[-160,-112],S:[-26,-4]},bubbleRatio:1.5,notices:{life:3,step:13,rightStart:23,leftStart:37},critical:{life:3.6,hold:1.5},damageArc:{life:1.1,gap:11,span:16,width:2.4},
    phases:[[0,'CONTACT'],[240,'ENCIRCLEMENT'],[480,'REVELATION'],[720,'DISCHARGE']]},
  enclosure:{nick:'The Enclosing Machine',radius:1280,wall:1380,revealAt:720,auraLimit:8,auraCell:256,shadowBudget:28,numberBudget:64},
  compoundDraft:{families:['PWR','Multiplicity','Precision','Vitality','Plating','Mobility','Assimilation','Precognition'],weaponVariants:16,sharedVariants:5,hybrids:4,mythics:6,legendaries:12,affinityPerCard:.2,affinityMaximum:3},
  commandAuras:{bossOnly:['Interdict'],nick:'Command Fields',ordinaryGap:[75,95],ordinaryNearbyLimit:2,hybridAt:480,kinds:['Anchor','Frenzy','Sanctum','Null'],sanctumBreakSeconds:5},
  camera:{nick:'Beyond View',dpsWindow:1.2,minZoom:.42,damageScale:500,zoomStrength:.6,peakDps:100000000,peakTime:720},
  swarmTuning:{speedMultiplier:1.3,separationGap:5,maximumCasts:8,clrAngle:40,clrMaxAngle:170},
  weaponThresholds:[10000,100000,1000000,100000000,10000000000,1000000000000],
  round:{duration:900,watcherAt:600,finaleSeconds:11},
  // Sound effects (system-sfx.js): voices = concurrent cap per category (oldest stolen), perFrame = triggers per ~16.7 ms frame.
  sfx:{base:'audio/sfx/',categories:{weapon:{voices:10,perFrame:3},hit:{voices:6,perFrame:2},blast:{voices:4,perFrame:1},enemy:{voices:6,perFrame:2},
   death:{voices:6,perFrame:2},alert:{voices:2,perFrame:1},time:{voices:3,perFrame:2},ui:{voices:3,perFrame:2}},
   hover:'hoverGlass',ui:true,trim:.35, // SFX bus trim on top of the player's slider: -9 dB. the Administrator, Nov 3: effects sat 6.1 dB over the music while BMR fires (-17.4 vs -23.5 dB RMS); now music sits ~2 dB over
   densityPerShot:10,densityHighPass:320, // BMR/hit density: level / sqrt(1 + rate/10); bus high-pass 60 Hz -> 380 Hz as fire rate climbs
   namFullSize:40}, // NVN siphoned for the largest NAM detonation sound
  // Music signals (system-music.js -> named modifier curves in each manifest). Inputs are normalized 0..1.
  music:{aggressionRelease:40, // s for music intensity to fall the full 0..1 range after gameplay aggression drops; rises follow at once
    decodeConcurrency:1, // decodes at a time; 1 keeps a core free for the game (2-core: load spikes 467-733 -> 117-217 ms)
   killBurstFull:30,killBurstDecay:1.6, // kills/s that reads as a full burst; seconds for the burst to fall to 37%
   elitesFull:4,eliteSpawnHold:5, // elites alive for a full 'elites' signal; seconds an elite spawn holds 'elite-spawn' high
   bossApproachAt:890, // run seconds when the boss score fades in: 14:50, the DELEGATION: NULL alert (the Administrator, Nov 2)
   menuFadeSeconds:1.5},
  powerCurve:[[0,250],[180,1000],[360,6000],[540,30000],[720,200000],[900,1000000]],
  giants:{limit:48,monolithScale:8,colossusScale:16,monolithHp:80,colossusHp:350},
  dpsTiers:[{name:'BASE',at:0},{name:'KILO',at:1000},{name:'MEGA',at:1000000},{name:'GIGA',at:1000000000},{name:'TERA',at:1000000000000},{name:'PETA',at:1000000000000000},{name:'EXA',at:1000000000000000000}],
  presentation:{nick:'Signal',hostileGlowLimit:600,hostileCore:.3,hostileTail:{min:3,sniper:27,other:9}, // tail length behind each round: min at aggression 0 (a dot), up to sniper/other at full aggression (the Administrator, Nov 7)
  pilotScale:.22,flourishSwarm:1500,distantSpirePixels:55,palette:{thermal:'#53d5e3',phase:'#73dce9',channel:'#53cddd',hostile:'#e29b90'}},
  // Tactical Neon palette (docs/art-style.md): every colour has one owner.
  palette:{sys:'#41e6ff',sysDeep:'#0e5f6b',danger:'#ff4d1f',dangerCore:'#fff1e8',bone:'#e8dcc8',violet:'#a98bff',obsidian:'#0b0d12',obsidianLit:'#171b24',obsidianHi:'#1f2530',
    ground:'#44464a',vit:'#5cf2b0',ovr:'#8fb7ff',nvn:'#c8a6ff',nvnText:'#ead8ff',lvl:'#dfe6ff',omni:'#f6fbff',innate:['#f6a2ac','#f4d48c','#ace4ba','#9cdce6','#c3b0ed','#f6a2ac']},
  // Enemy art families: probe id -> drawer in neon-art.js FAMILY and its role colour (bone: comes at you, violet: shoots you).
  // Add a family by adding a drawer there and an entry here; unknown ids fall back to default.
  // probeSize: on-screen size of a probe = factor x hitbox radius (sqrt of visible w*h at zoom 1), so size reads threat as on main; giants run smaller relative to their hitbox, as on main.
  // spireWidth: NEON.drawSpire unit s as a fraction of the spire's collision radius (base matches main's footprint, ~3r wide).
  art:{nick:'Ashen Relic / Obsidian Array',pilotFacings:8,probeTypes:8,spireStages:4,blackHoleFrames:16,crawlerDraw:128,plateDebrisDraw:36,openingZoom:2.35,
    playerSize:9,probeSize:{normal:3.5,giant:2.5},spireWidth:{normal:.69,boss:.66},
    // Enemy art (Visual Tuner v1 defaults, approved by the Administrator Nov 3). Probe id -> family drawer in neon-art.js; role colour comes from GAME.art.enemies[family].role.
    // Mapping until GPT's roster work adds dedicated ids: Shard->Shiver, Skitter->Scythe, Prism->Rampart, Watcher->Hierarch, Seer->Lancer, Dart->Vector, Conclave->Hierarch, Battery->Torrent.
    families:{0:{art:'shiver'},1:{art:'scythe'},2:{art:'rampart'},3:{art:'hierarch'},4:{art:'lancer'},5:{art:'vector'},6:{art:'hierarch'},7:{art:'torrent'},default:{art:'shiver'}},
    enemies:{shiver:{role:'bone',size:1,height:2.5,width:1,rim:1,facet:1,eye:1},scythe:{role:'bone',size:1,height:1.25,width:1.5,rim:1,facet:1,eye:1,flair:0.45},vector:{role:'bone',size:1,height:5.4,width:1,rim:1,facet:1,eye:1,fin:1,sweep:0.9},stalker:{role:'violet',size:1,height:2.2,width:1.05,rim:1,facet:1,eye:1,notch:0.3,claw:0.5},lancer:{role:'violet',size:1.05,height:2.3,width:1,rim:1,facet:1,eye:1,lance:1.2,visor:0.8},hierarch:{role:'violet',size:1.15,height:2.4,width:1,rim:1,facet:1,eye:1,tiers:2,crown:1.05,spread:0.55,node:1,linkAlpha:0.55},monolith:{role:'bone',size:1.8,height:2,width:1.5,rim:1,facet:1,eye:1,arc:2.9,reach:1.8,dist:1.1,field:0.55},rampart:{role:'bone',size:1.3,height:1.9,width:1,rim:1,facet:1,eye:1,plateW:1.35,plateT:0.5,dip:0.7,plateY:0.15},torrent:{role:'violet',size:1,height:2.2,width:0.85,rim:1,facet:1,eye:1,prong:0.9,gap:0.35}},
    // Live enemy overlays: rank ring (Prime), Hierarch eye-halo by links, external NVN glow, NVN shield outline. Budgets bound the per-frame cost.
    states:Object.assign({s1:1.12,s2:1.25,s3:1.4,outerGap:0.2,outerAlpha:0.6,ringAlpha:0.8,ringTicks2:12,ringSpeed2:0.35,ringTicks3:24,ringSpeed3:0.7,flareLen:0.4,flareGlow:0.2,core:1,motes:7,moteSpeed:0.6,dotZoom:4,shieldCol:'#2f7bff',shell:0.85,shellGap:0.14,haloSize:1.05,haloLift:0.32,hgBase:0.35,hgPer:0.055,hgSize:0.025,hgPulse:0.4,hgRate:0.02,haloGlow:0.45},{overlayBudget:96,dotBudget:600})},
  // Weapon presentation (Visual Tuner v1 defaults). Drawing only; gameplay values stay in GAME.abilities.
  fx:{swp:{overlay:.45,glow:.45,blastLife:.28,glowLimit:120,
   // T16 (the Administrator approved tuner v10 defaults, Nov 4): baked body/trail stamps, ballistic arc, launch puff, aim preview
   body:{len:11,width:2.6,nose:.3,fins:.7,band:.8,outline:.7},exhaust:{trail:24,trailW:1.6,flame:4,flicker:.45,glow:.35},
   launch:{puffs:6,puffSize:9,puffLife:.4,flash:.6,ascent:.12,pack:18},path:{apex:380,enter:.72,fan:.4,cone:6,margin:40},preview:{count:6,loop:1,alpha:.55,arc:.35}},ovr:{echoes:3,spread:0.025,desat:0.55,freeze:0.35},slc:{shimmer:0.6,width:5,after:5,glow:0.5},drn:{hover:8,linkW:1.6,linkHue:0.35,shimmer:0.5,glow:0.35},bmr:{len:9,width:2,core:0.6,trail:26,glow:0.35,glowLimit:120},clr:{angle:32,charge:1,ticks:1,ladder:2.4,minor:20,markLen:11,flash:0.9,carry:0.8,vapor:14,glow:0.65,life:0.45},nam:{radius:95,swirl:2.2,motes:90,edgeGlow:0.75,edgeW:0.16,ripples:3,rippleSpeed:0.9,teeth:26,arcs:0.75,blast:120,shards:18,flash:0.8,glow:0.55},chrono:{desat:0.45,cool:0.22,vignette:0.45,ringR:46,ringTicks:60,ringAlpha:0.55,trail:0.5,ease:0.12}},
  // Level terrain (design §10, O-51): hybrid no-repeat construction, one biome for now (the Administrator: Claude's pick). zoomNear/zoomFar map camera zoom to the machinery reveal.
  terrain:{biome:'volcanic',zoomNear:1.2,zoomFar:.42,chunkLimit:64,bakesPerFrame:1,warmRadius:520,nearZoom:.55,seam:.6,volcanic:{low:'#312e2b',high:'#5e5953',variation:0.75,grit:0.5,ash:'#9a9690',crustCover:0.55,crack:2.6,sulfur:8,sulfurCol:'#b9ae6a',ember:'#b2522c',emberGlow:0.32,emberCover:0.35,macroA:'#141210',macroB:'#8d8780',macro:0.34,flows:5,cones:6,coneSize:1,pits:4,fissures:6,mach:'#4f4b48',hexSeam:0.35,machBase:0.05,machZoom:0.5,machRun:0.28,machMax:0.72,edge:'#4a4440',edgeOrganic:0.75,edgeGlow:0.18,haze:0.05,hazeCol:'#6b5f58',seed:11}},
  progression:{xpModel:'kill-earned',killReward:{base:.18,atEnd:.32},
   // Level curve (user, 2026-10-30): about LVL 60 at 15:00 (raised from 50), fast early, slowing past the halfway mark.
   // Total EXP to reach level L = finalXp * ((L-1)/(level-1))^exponent; fitted to simulated EXP income (x1.5).
   levelCurve:{level:60,finalXp:626000,exponent:3.88,minimum:2}, // minimum 2 EXP: LVL 2 after about 11 kills
   // Echo income (T26, Nov 5): time-led. Immortal bots kill 35k-190k by 8:00 and 70k-543k by 15:00 depending on the seed, so kills
   // pay 1 per 20,000 and at most echoKillCap per run. A run to 8:00 banks 14-21, a 15:00 victory 36-41 (tools/echo_income.py, docs/audit/t26).
   nick:'Echoes',startingCurrency:3,targetLevel:100,bankHotkey:'C',firstLegendary:240,firstMythic:480,initialXp:12,killsPerEcho:20000,echoKillCap:8,secondsPerEcho:36,victoryBonus:8,historyLimit:50,mutationHistoryLimit:100,legacyEchoBonus:{memory:.1,salvage:.2},skillRanks:1,skillNodes:107,skillClusters:7,treeSchema:34},
  // Permanent-node gains, one per node id (T25; design.md Appendix A "T24 roster"). Merged nodes hold the summed legacy value.
  // T25b: every branch node is wired. NVN roots (D24): permanentNodes.roots. Capstone, Scorch Trace and Second Wind values are in permanentNodes.effects.
  permanentNodes:{gains:{
    blkDenseRounds:.15,blkBroadRounds:.25,blkImpactMass:.15,blkCycleRate:.05,blkPiercingThought:1,blkRapidCycling:.05,blkLongBarrel:.15,blkMuzzleEnergy:.15,blkThroughput:.10,blkExtendedBallistics:.20,
    slcArrivalForce:.15,slcBlastEnvelope:.20,slcCuttingEdge:.35,slcTerminalForce:.35,slcLongVector:.10,slcWiderCut:.10,slcFarReach:.15,slcQuickRecovery:.05,slcRecoveryRate:.05,
    slcLeanVector:.10,slcPhaseArrival:.4,
    swpWarhead:.15,swpFocusedWarhead:.35,swpFastAlignment:.05,swpRapidRetargeting:.05,
    swpBlastShaping:.10,swpLongMeridian:.25,swpSecondRack:4,swpFastReturn:.10,swpFarIncision:.15,swpSupportYield:.10,swpWideBracket:.20, // Support Yield waits for SWP's NVN cost (root, O-41)
    namCollapseForce:.15,namCorePressure:.35,namPullField:.10,namPersistentPull:.15,namExpandedHorizon:.10,namQuickDeployment:.05,namLongThrow:.15,namSupportRecovery:.05,
    namDenseCore:.20,namDeepSiphon:.15,namCleanBurn:.10,
    drnSniperEnergy:.15,drnWallEnergy:.15,drnHeavyPayload:.15,drnLongshotArray:.20,drnQuickShot:.05,drnOrbitRadius:.10,drnRapidAcquisition:.05,drnLongSight:.15,drnDeployAgain:.05,
    drnLowDrain:.10,drnPersistentArray:.15,
    clrRuptureEnergy:.15,clrReleaseEnergy:.10,clrPressureGain:.35,clrLongRupture:.15,clrWideRupture:.10,clrFarRupture:.15,clrBroadFront:.10,clrReadyRupture:.05,clrShieldPressure:.15,clrFractureGain:.15,
    clrProjectionMastery:.20,
    utilityPossibility:1,utilityRevision:1,utilityErasure:1,utilityPlatedFrame:1,utilityVitalFrame:.10,utilityReinforcedFrame:.10,utilityRecoveryCycle:.25,
    utilityAssimilationReserve:.05,utilityExperienceReserve:.05,utilityCollectionReach:.10,utilityLightFrame:.05,utilityForesight:.10,
    utilityStartingReserve:.10,utilityPassiveRecovery:.1,utilityActiveRecovery:.05, // D18, provisional: share of capacity, NVN per simulation second, share per pickup (per rank)
  },
  // T25b capstones and timed node effects (design.md Appendix A "T24 roster"; capstones provisional, D16).
  effects:{
    blkMaterielBreach:{damage:.5}, // a round past its pierce keeps flying at 50% damage
    slcVectorSeam:{damage:.5,life:2,limit:3}, // share of route damage, seconds, live seams
    swpClusterWarheads:{count:3,damage:.25,blast:6,delay:.12}, // bomblets per impact; delay = scatter-to-blast seconds (presentation timing, not in the roster)
    swpScorchTrace:{damage:.15,life:1,tick:.25,limit:96}, // Scorch Trace node: total share over life, damage tick, live zones
    namEventHorizon:{life:2,strength:.5}, // post-explosion pull: seconds, share of pull speed and slow
    drnKillBox:{damage:.25}, // damage taken inside the active perimeter
    clrOverpressure:{life:3,damage:.30}, // broken-shield hold and damage taken
    utilitySecondWind:{vit:1,immune:2} // once per run
  },
  // NVN roots (D24, the Administrator Nov 4). D24a: once a root is bought the enhanced form replaces the base form; it always pays,
  // and without enough NVN the cast does not happen. Without the root the base form is free. Costs: GAME.nevenite.costs.
  roots:{
    blkActivation:{damage:.10,armorPen:.10}, // D24f: +10% damage, ignores 10% of the target's armor (relative); BMR never pays NVN
    slcActivation:{granted:true,firstRunDash:false}, // D24b: SLC root granted to every save until the opening/first-run DSH ships; flip firstRunDash with it
    swpActivation:{damage:2,blast:18}, // D24c / T27: x2 missile damage, blast 18 (base 12); Blast Shaping and Support Yield apply on top
    namActivation:{}, // D24d: base form (throw, delay, explosion; no pull or siphon) is free; enhanced = siphon form at GAME.nevenite.costs.NAM
    drnActivation:{}, // D24e / T31: enhanced perimeter = toggled, GAME.nevenite.costs.DRN activation + GAME.abilities.drone.drain per second, 280 DPS + slow, destroys ordinary rounds
    clrActivation:{nvnFirst:1,nvnStep:.25,limit:48} // D24g: destroys external NVN; 100% on the first enemy in the sector, -25 points per successive enemy (cards later lower the step to 5% / 0%)
  },utility:{
    glancingImpactFactor:.9, // utilityGlancingImpact
    failsafeShell:{duration:1,rankDuration:.25,cooldown:30}, // utilityFailsafeShell
    collection:{pulsePeriod:30,xpPulseSpeed:1500,xpArenaSpeed:620,xpArenaReach:1.1,
      transitMultiplier:1.2,transitPerRank:.20,arenaTransitPerRank:.10,
      nvnBaseSpeed:620,nvnArenaBonus:400,playerSpeedFactor:1.5,acceleration:2200} // utilityCollectionPulse, utilityCrystalTransit, utilityCollectionReach
  }},
  rarityNicks:['Common','Uncommon','Rare','Epic','Legendary','Mythic'],
  abilities: {
    // DRN Drone Array (T31; design.md section 6, O-44 values). Perimeter = closed polygon of `drones` drones on a circle of `radius`.
    drone:{name:'DRN',nick:'DRN',range:190,width:5,damage:42, // range = sniper search base, width = link half-width, damage = card-scaling reference (p.drnDamage / damage)
     cooldown:10,duration:5,shutdownCooldown:1, // conventional: 5 s up, 10 s recharge from the end. Enhanced: 1 s after shutdown
     drones:3,radius:150,grow:.4,angle:-Math.PI/2,spin:1.6,drawLimit:24, // spin: polygon turn rate, rad per simulation second (the Administrator, Nov 8, Node Previewer look; replaces D42e fixed polygon)
     // base drone count and circle radius; grow-in seconds; polygon rotation (fixed, no tracking lag); count cap
     dps:140,enhancedDps:280,hitInterval:.1,slow:.25, // damage per second while a link touches an enemy (before shared scaling); per-enemy hit interval; enhanced slow while touching
     drain:4,searchPad:60,slowStepLimit:4, // enhanced NVN per simulation second (activation = nevenite.costs.DRN); grid search padding; largest step (in speed x dt) the slow may undo
     sniper:{range:1.7,speed:1000,maxLife:1.5,lifePad:50,damage:5,orbit:28,spin:.5, // passive sniper shots from the idle drones
      interval:14}, // sniper pace (design.js): max(0.35, 0.18 x interval x p.drnCooldown/cooldown x Quick Shot/Rapid Acquisition) = 2.52 s with no cards; the old cooldown base keeps the pre-T31 pace
     intercept:{pad:6,reflect:{speed:460,life:1.5,limit:1800}}, // enhanced links destroy ordinary rounds; Diffraction rank 2 reflects them
     ovrCollapse:.25, // seconds (real time) for the drones to collapse onto the player when OVR starts (design.md section 7)
     convergentOrbit:{damage:.35,life:.3}, // D42b (the Administrator, Nov 7): closing pulse = one hit interval of perimeter damage x 35%
     fireDuration:3},
    block: {name:'BLK',nick:'BLK',damage:32,interval:.085,projectiles:1,
     speed:720,life:.65,maxVolley:16,widthScale:.45,maxWidth:2.5,spreadPerRound:.055,maxSpread:.5, // volley shape
     railDamage:2.5,railPierce:2,muzzleFlash:.045,penetratorDamage:1.2, // Vector Rail charge, Penetrator node
     echo:{offset:13,flash:.07}, // Postcognition echo rounds fire from beside the pilot
     ricochet:{radius:250,damage:.35,life:.4}, // Ricochet Lattice node
     fragments:{limit:1600,perFrame:120,spread:.32,life:.5}}, // Short Division children (budgeted per frame)
    sweep: {name:'SWP',nick:'SWP',range:600,width:14,cooldown:9,energy:100,
      counters:{pool:3,recovery:6,travel:.2,amber:.2,green:.2,minLand:3}, // T54 passive counter-missiles (design §6 SWP, D36; Nov 8 patch rule): base pool, shared recovery s, interceptor travel s (sim time), amber/green flash s, sites that always land
      
     missiles:16,damage:60,blast:12,enhancedBlast:18,enhancedDamage:2,enhancedCost:25,
     footMin:45,footMax:180,footSides:[8,12,16,24,32,48],returnTime:1,
     // Compatibility data for saved orbital node IDs; no automatic enemy casts.
     auto:{cooldown:18,links:4,firstDelay:.35}},
    slice: {name:'SLC',nick:'SLC',range:300,width:5,cooldown:5,damage:470,blastRadius:85,blastDamage:280,
     minRecharge:.10,maxRefund:.9,invulnerable:.8,effectLife:.4, // recharge floor and refund cap (Recurrence milestones), i-frames after a cast
     returnVector:{damage:.25,window:.6}, // Return Vector node: free recast back along the path within the window
     shadows:{limit:64,minRange:.6,rangeSpread:.4,duration:.45,durationSpread:.25}}, // shadow cuts: range/duration as fraction of dash range / seconds
    path:{name:'CLR',nick:'CLR',range:360,width:65,damage:640,cooldown:9,duration:5, // cone angle: GAME.swarmTuning.clrAngle at this width, capped at clrMaxAngle
     minStrength:.08,baseDamage:.35,beamLife:.6, // release needs 8% charge; damage scales from 35% (no charge) to 100% (full)
     doubleClick:{window:.3,distance:40}, // seconds, pixels between the two clicks
     aftershock:{limit:12,damage:.65,delay:.17},mythicRepeats:2, // mythic repeats hit at full damage before the aftershocks
     pressureLance:{fullCharge:.99,length:1.25,width:3,damage:.25}, // Pressure Lance node: full-charge line past the cone
     field:{grow:.45,push:6}}, // legacy path field: grows over 0.45 s, pushes enemies 6 px past its edge
    nab: {name:'NAM',nick:'NAM',range:260,radius:110,cooldown:14,damage:18,damagePerUnit:1.8,flight:.55,pullDuration:2,xpReduction:0,
     massDamage:8,massExponent:.5,captureTick:.05, // detonation = damage + captured^massExponent * massDamage * perUnit
     castLimit:12,coresPerSide:16,wallInset:4,manualSpread:{angle:2.399,maxRadius:.9,step:.45}, // multi-cast placement (golden angle)
     knock:{captured:{offset:24,speed:540,time:.65},nearby:{speed:420,time:.5}}, // survivors are thrown out of the vortex
     burst:{life:.6,limit:8},shake:{manual:22,auto:5},
     resonance:{max:20,duration:2}, // NAM crit stacks
     mythic:{cycles:2,radius:1.12,delay:.2}, // NAM mythic: the vortex re-forms twice
     tidalWake:{radius:1.25,damage:.20}, // Tidal Wake node: final detonation adds a wider ring
     repeat:{age:1.45,radiusCap:1.5}, // re-formed vortex: starts at this age, radius capped at x nabRadius
     thermalJets:{count:3,width:22,duration:4,damage:40}}
  },
  shared: {chrono:{nick:'Chrono',scale:.005},xp:{nick:'Fragments',pickupRadius:120,normal:1,heavy:3,boss:30},overcharge:{nick:'Over',duration:12,multiplier:2},limits:{primeLimit:16,formationLimit:28,artilleryLimit:32,sweepLimit:48,echoLimit:128,bossLimit:4,coreLimit:32,shotLimit:1600,breachBatch:32,critOverflow:.1,enemies:60000,particles:180,fxPerFrame:40,powerups:4,crawlersPerHive:100,birthsPerFrame:120,loot:768,lootCell:16,deathCleanupPerFrame:768}},
  powerupPacing:{firstDropAfter:15,earlyFactor:.4,rampSeconds:120,earlyGap:18,lateGap:10,jitter:8},
  powerups:[{id:'mending',nick:'MENDING',color:'#a8d8bd',duration:8},{id:'overcharge',nick:'OVERCHARGE',color:'#ead4a1',duration:10},{id:'magnet',nick:'MAGNET',color:'#8bcedd',duration:0},{id:'surge',nick:'REACTOR SURGE',color:'#b1badd',duration:6}],
  ranks:['Standard','Numeral','Innumeral','Prime','Indivisible'],
  automation:{damage:.25,NAM:{radius:.55,reach:.5},SWP:{geometry:.6},DRN:{reach:.7},CLR:{reach:.65,arc:.7}},
  probes: [
    {id:0,nick:'Shiver',name:'Worker probe',weight:.44,unlock:0,radius:8,hp:20,speed:100,color:'#253335',role:'Relentless baseline pursuit'},
    {id:1,nick:'Scythe',name:'Scout probe',weight:.34,unlock:0,radius:6,hp:14,speed:128,color:'#303735',role:'Small, faster pursuer'},
    {id:2,nick:'Rampart',name:'Armored probe',weight:.18,unlock:0,radius:11,hp:55,speed:74,color:'#3b3335',role:'Slow, durable body'},
    {id:3,nick:'The Watcher',name:'Command probe',weight:0,unlock:600,radius:40,hp:2100,speed:109,color:'#46343f',role:'Ten-minute command threat; does not end the run'},
    {id:4,nick:'Lancer',name:'Emitter probe',weight:.045,unlock:12,radius:9,hp:30,speed:90,color:'#322c42',role:'Ranged probe; circles and fires'},
    {id:5,nick:'Vector',name:'Interceptor probe',weight:.16,unlock:20,radius:7,hp:22,speed:160,color:'#3c2b32',role:'Intermittent bursts of speed'}
  ],
  bosses:[{id:0,nick:'Breaker',hp:2200,speed:105,radius:38,role:'Locked crimson lane charge',windup:.95},{id:1,nick:'Crown',hp:2900,speed:48,radius:44,role:'Annular siege blast and radial emitters',windup:1.2},{id:2,nick:'Weaver',hp:2500,speed:67,radius:42,role:'Probe replication and converging red faultlines',windup:1.45}],
  probeHealth:{min:.75,max:1.3,clock:'schedule',base:1.76}, // PROVISIONAL D28 (T35; the Administrator Nov 7: lower the base): HP growth reads the T13 spawn clock s(t), 'run' = real run time (pre-T35); base = HP multiplier in power.js enemyHealthScale, 1.76 = -20% vs the pre-D28 2.2 (value provisional, T38 playtest)
  
  elites:{nick:'Numeral',unlockKills:null,chance:.025,stepKills:120,chanceStep:.004,maxChance:.07,health:4,scale:1.35,threshold:5000,hold:10,smoothing:3,chancePerDoubling:.01},
  spireTypes:[{nick:'Basalt Hive',type:-1,color:'#eb7842',shape:0},{nick:'Shiver Foundry',type:0,color:'#8de5ce',shape:1},{nick:'Scythe Needle',type:1,color:'#dcdf7d',shape:2},{nick:'Prism Forge',type:2,color:'#e5a977',shape:3},{nick:'Vector Crucible',type:5,color:'#ed8172',shape:4}],
  spires:{maxLive:24,liveEvery:45,healthSeconds:240,minimumSustain:18,rubbleSeconds:6,nick:'Needle',firstKillThreshold:25,baseThresholdStep:35,stepPerHive:15,riseTime:3,hatchInterval:.08,hatchBatch:40,megaAt:180,
   schedule:[[0,0],[60,60],[300,180],[600,600]], // Normal: spawn age, not combat/stat/reward age
   earlyTorrents:{first:90,until:180,interval:20,min:3,max:6,limit:27},
   spawn:{densityStart:10,densitySeconds:110,densityGain:4,
    pulseMin:.3,pulseBase:1.1,pulseDecay:.007,pulseMax:24,pulseBaseSize:3,pulseGrowth:.12,pendingLimit:500,
    hatchBase:2,hatchGain:8,hatchLateGain:3,hatchLateStart:240,hatchLateSeconds:480}},
  upgradeNicks:{'Longer sweep':'SWP Reach','Broad sweep':'SWP Width','Orbital relay':'SWP Tempo','Longer slice':'SLC Reach','Wider incision':'SLC Width','Rapid convergence':'SLC Tempo','Heavy thought':'BMR Power','Nervous system':'BMR Tempo','Split intention':'BMR Split','Hollow point':'BMR Pierce','Longer stride':'Stride','Borrowed body':'Vitality','Gravity of grief':'Magnet','Quiet repair':'Regen','Bone lattice':'Armor','Cruel precision':'Crit','Long arc':'NAM Reach','Event horizon':'NAM Horizon','Fast reactor':'NAM Tempo','Critical mass':'NAM Power'}
};

GAME.nevenite={capacity:100,starting:0,costs:{SLC:30,CLR:50,NAM:75,SWP:25,DRN:20,OVR:100},lootLimit:384,dropProbability:1,lifetime:10,mergeCell:48,shimmerStart:.4,shimmerHz:1,shimmerEndHz:6,manualNAM:true}; // starting 0 (D31/T51, the Administrator Nov 7); dropProbability 1 = every ordinary kill drops its 0.5 internal NVN (D29, the Administrator Nov 8: ~150 kills per NAM early, docs/tasks/master-plan.md Log). costs provisional: design doc: Resources, NVN; open item O-04

// Approved OVR resource and timing contract.
GAME.abilities.overdrive={name:"Overdrive",nick:"OVR",key:"O",capacity:2,nvnCost:100,rechargeRatio:3,minWorldSpeed:.01,rampExponent:8}; // aiming speed is GAME.shared.chrono.scale. the OVR bubble (radius GAME.hud.bubbleRatio x the HUD ring) both draws the Time Echo edge and decides what is slowed (live-interface.js liveBubbleContains)

// Legendary per-rank tables, indexed by rank (index 0 = not owned).
// Enemy attacks and swarm movement (system-world.js). Separation gap is GAME.swarmTuning.separationGap.
GAME.enemyCombat={
 contactDamage:{normal:14,elite:24,prime:28,giant:40},contactInvulnerable:.65,contactShake:10,
 fireRange:780,hostileLimit:1800, // enemies only shoot inside this distance; hostile shot budget
 sniper:{speed:205,life:4,interval:2.8,jitter:.1}, // Seer (type 4) shots
 conclave:{interval:3.4,formationInterval:3.8,minInterval:.2}, // type 6
 // type 7, synchronized volleys (design §11, O-34 provisional). B = live Batteries in fire range. One shared beat; one hex field centred on the player.
 // walk: safe pocket at walkBase + floor(B/walkEvery) cells along a meandering route, capped at walkReach x the distance walked during the telegraph.
 // pocket: SLC-only pocket at pocketBase + floor(B/pocketEvery) cells, every cell before it dangerous, capped at the player's SLC range. Warnings stay red.
 artillery:{interval:10,intervalIntelligence:2,range:880,bandMin:704,retreatSpeed:.9,spacing:220,swarmRadius:300,swarmCount:3,planInterval:.1,plansPerFrame:16,telegraph:1.5,impact:.35,hex:19,ringsBase:2,densityBase:.3,densityPerBattery:.06,densityCap:.97,
   walkBase:3,walkEvery:3,walkReach:.7,pocketBase:7,pocketEvery:4,damage:27,invulnerable:.6,alertAt:6,cellLimit:4096},
 orbitRange:{4:390,6:330}, // ranged types circle the player inside this distance
 separationForce:4,knockDrag:3,
 commanders:{max:2,earlyInterval:75,lateInterval:55,lateAt:240,jitter:20}, // command-field elites
 shields:{regenDelay:3,regenRate:.12,rebuildEvery:.25},primeTick:.1
};
// Player damage model: taken = max(raw x minDamage, (raw - armor) x (1 - min(reductionCap, reductions))).
// Armor percent is capped at GAME.families.plating.percentCap.
GAME.player={minDamage:.12,reductionCap:.75,dpsRise:.20,dpsFall:.625}; // DPS readout eases up over 0.2 s, down over 0.625 s
// Shared (non-weapon) card families: gain per rarity-power unit, and the rank cap for each family.
GAME.families={
 precision:{critPerPower:.02,critDamagePerPower:.20,baseCrit:.05,baseCritDamage:2,critCap:1},
 assimilation:{xpPerPower:.07},
 accumulation:{baseMagnet:120,maxBonus:2.4,rate:.32}, // magnet = base x (1 + maxBonus x (1 - e^(-ranks x rate)))
 fortune:{luckPerPower:.12},
 mobility:{speedPerPower:.065},
 vitality:{maxPerPower:25,regenPerPower:.45,healPerPower:40},
 plating:{armorPerPower:.9,percentPerPower:.035,percentCap:.55},
 overflow:{powerPerPower:.08}, // all weapon power, offered once a path is mastered
 rankCaps:{precision:10,accumulation:5,fortune:10,vitality:6,plating:5,mobility:4,assimilation:10}
};
// Offer pacing and one-off card effects.
GAME.drafting={specialEvery:3, // a Legendary/Mythic/Automation card is forced into the offer every 3 drafts when eligible
 rarity:{earlyLevel:12,midLevel:25,earlyCap:2,midCap:3,lateCap:4,ordinaryCap:3},
 offerWeight:{max:3,perRank:.2,guidedPerRank:.35,shared:1.15}, // weapon cards weigh more as the weapon is invested in
 automationFirstDelay:.1,accumulationLegendRank:5,accumulationLegendMagnet:2,arenaCollectionRadius:3}; // radius in arena radii
// Mythic card effects per weapon.
GAME.mythics={BLK:{damage:1.5},SLC:{shadows:12},SWP:{autoPower:2,range:2},NAM:{damage:2,perUnit:2},DRN:{count:3,countCap:24,damage:2}};
// Cross-weapon hybrid cards.
GAME.hybrids={
 orbitalCage:{rings:2,radius:1.4,radiusStep:.45,autoScale:.7,damage:4,delay:.12,delayStep:.18}, // SWP through the DRN wall: DRN rings
 tidalShear:{width:1.6} // manual SWP through a NAM vortex detonates it along the path
};
GAME.legends={
 terminalBloom:{blastPerEnemy:.05},
 longGoodbye:{range:2,charges:2}, // SLC range x2 and a second charge
 eventHorizon:{radiusGain:[2,1.5]}, // NAM radius x2 at rank 1, then x1.5 more at rank 2
 tidalLock:{growthPerProjectile:.01}, // NAM radius and damage +1% per captured hostile projectile
 refraction:{paths:[1,3,5,7],secondary:[1,.333,.666,1],mythicPaths:12,targets:2,delay:.12,stagger:.1,power:.65}, // SWP fan; shield refracts to 2 targets // SLC blast +5% per enemy inside it
 shortDivision:{children:[0,2,3,5],parentDamage:[0,.25,.5,.75],extraGenerations:[0,0,1,2]}
};

// Three-path weapon upgrades (design doc: Weapon rules, Upgrade paths). Each weapon has Force, Generation and
// Recurrence, each ranked 1-10. Gains scale with card rarity power; rank 10 is a capstone (x3).
// Numbers come from the pre-split code or explicit design/editor text. A path set to null is not
// offered until its values are specified (see design doc open items O-07 and O-13).
GAME.paths={
 ranks:10,milestoneRanks:[3,6,9],capstone:3,
 order:['force','generation','recurrence'],
 force:{power:.20,reach:.045,width:.05,slcBlast:.04,namPerUnit:.20}, // never count or speed
 generation:{ // count only
  BLK:{stat:'count'},NAM:{stat:'namCasts'},DRN:{stat:'drnCount'},CLR:{stat:'clrAftershocks'}, // no count caps (user, 2026-10-30); engine budgets still apply
  SLC:{milestoneOnly:true}, // PLACEHOLDER (O-07): arrival echoes at ranks 3/6/9 only
  SWP:{milestoneOnly:true}  // PLACEHOLDER (O-13): same-path recasts at ranks 3/6/9 only
 },
 recurrence:{tempo:.94}, // cycle x0.94 per rarity-power unit, floored at the weapon minimum
 milestones:{ // effects at path ranks 3, 6 and 9
  BLK:{force:{pierce:[1,1,1]},recurrence:{extraRoundEvery:[20,12,8]}},
  SLC:{force:{nvnCostCut:[.05,.05,.05]},generation:{echoes:[1,2,3]},recurrence:{refundPerEnemy:[.01,.02,.03]}},
  SWP:{generation:{recasts:[1,2,3]},recurrence:{charges:[2,3,4]}},
  NAM:{recurrence:{pull:[.33,.33,.33]}},
  DRN:{recurrence:{orbits:[3,4,5]}},
  CLR:{recurrence:{chargeTime:[1.17,.84,.5]}}
 },
 // Rank 10 on these paths unlocks the Legendary. Legendaries not listed, or whose path is not
 // offered yet, fall back to the time gate (GAME.progression.firstLegendary).
 legendaryUnlock:{longGoodbye:['SLC','generation'],refraction:['SWP','generation'],eventHorizon:['NAM','force'],tidalLock:['NAM','generation'],diffraction:['DRN','generation'],deltaP:['CLR','force']},
 baseChargeTime:1.5,
 postcognitionDelay:.33, // Card Editor: Postcognition repeats shots after 0.33 s
 slcEcho:{damage:.5,delay:.15} // PLACEHOLDER (O-07): each echo repeats the arrival blast at 50%
};

// PROVISIONAL O-37/O-38 playtest values. These are base-system tuning, not Card Editor values.
GAME.response={
 names:['VERY LOW','LOW','MEDIUM','HIGH','VERY HIGH','EXTREME','CRITICAL'],thresholds:[0,.5,1,1.5,2.2,3.2,4.5],
 rise:4,fall:1.2,killWindow:3,velocityWindow:.25,expectedKills:6,killGrowthSeconds:120,scoreHeadroom:1.3,
 extraSpawns:18,spawnGrowthSeconds:120,spawnGrowthExponent:1.5,birthsPerFrame:8,maintenance:128,rangedLimit:128,screenDistance:70,armorCap:.8,armor:[0,.35,0,0,.45,.35,0,.65],counters:[null,'DRN','CLR',null,'SWP','DRN','NAM','SWP'],rewardBonus:.18,eventInterval:32,eventFrequency:2,eventSize:12,eventSizeGain:2,eventTypes:[1,4,6,7],flank:.55,scatter:.4,interceptLead:.7,
 nvn:{internal:.5,eliteInternal:2.5,bossInternal:12.5,conclave:15,eliteExternal:6,primeExternal:17.5,bossExternal:40,link:3,internalRate:.08,externalRate:24,regen:5,regenDelay:4,siphonHold:.12},
 nam:{pullSpeed:160,smallRadius:6,slow:.75,eliteResistance:.65,primeResistance:.97,bossResistance:.99,damagePerNVN:6,radiusPerNVN:.012,maxExplosionScale:2.5},
 conclave:{initial:6,initialWindow:1,ageSeconds:12,linksPerSecond:2,brainGrowth:1.1,growthExponent:1.6,capacityLimit:96,brainLimit:60000,depth:8,range:400,scan:16,cellScans:32,thinkInterval:.2,recovery:4,health:1.12,damage:1.25,orbit:70,fluidity:2,drawLinks:96},
 shield:{vulnerabilities:{2:'CLR'},normalDegrees:120,eliteDegrees:210,primeDegrees:280,turn:1.4,intelligenceTurn:8,regenDelay:3,regenFraction:.35,broken:3},
 elite:{limit:24,fireRate:1.25,damageMultiplier:1.3,armorBonus:.1,speedMultiplier:1.12,range:650,interval:7,prediction:.3,warning:1.2,speed:1.5,radius:42,slamRadius:85,damage:24,invulnerable:.5,fade:.3},
 artillery:{escapeWarning:1.2,reactionTime:.3,probeDelay:.35,prediction:.65,fastWarning:.45,highIntelligence:2/3,learningRate:.15,damageScale:3},
 boss:{highIntelligence:.5,healthIntelligence:1.5,deadline:180,contraction:.65,grace:30,pulseInterval:8,damageFraction:.04},
 ovr:{damage:140,innerRatio:.88,outerRatio:1.12}
};

// Normal door timing: Tuner T17 (the Administrator, Nov 4, option a): seam slices .45 s, holds .2 s, doors retract .5 s. Boss/Mega are provisional ominous variants (O-36).
GAME.spires.doors={normal:{split:.45,hold:.2,retract:.5},boss:{split:.45,hold:.4,retract:.9},mega:{split:.8,hold:.6,retract:1.4},exitDuration:.65};
// Needle emergence look (Visual Tuner fx-needle, T17): smoke puffs and debris chips at the base while rising only; seam glow on the arch; shake while rising. budget = smoke+chip draws per frame across all Needles.
GAME.art.needle={smoke:30,smokeSize:1.8,smokeLife:1.3,smokeAlpha:.7,debris:12,debrisKick:1,seamGlow:.6,shake:.35,budget:160};

// Boss attack geometry is shared by damage and warnings. Existing defaults, not balance changes.
GAME.bossCombat={initialDelay:2,spawnX:80,spawnY:65,emergeSeconds:2.4,noticeSeconds:2.5,crownShield:2.2,shield:1.5,initialShieldLastHit:-20,
 chargeHitRadius:.65,annulusInner:95,annulusOuter:245,faultCount:3,faultRange:350,faultHalfWidth:17,chargeDamage:34,fieldDamage:28,attackInvulnerable:.7,hitShake:8,
 crownStandOff:300,standOff:160,collisionRadius:.6,attackRange:650,chargeRange:520,chargeStrikeSeconds:.4,strikeSeconds:.28,chargeRecovery:1.9,recovery:2.2,huntDelay:1.6,
 radialShots:12,radialOrigin:60,radialSpeed:190,radialLife:5,replicationCount:28,replicationAngle:2.399,replicationRadius:80,contactDamage:24,contactInvulnerable:.65,
 escortLimit:48,escortBase:16,escortGrowthSeconds:90,escortGrowth:4,escortTypes:[0,1,2,4,6,7],primeEscorts:3,primeEscortSeconds:240,escortRadius:100,escortSpacing:20};
