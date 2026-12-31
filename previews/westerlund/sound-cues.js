// Which sound plays when. Data only; show-sound.js plays it. The seconds are the seconds of the film (its own clock, also where the film shows slow time), measured in the running films.
// One line for each film, parts split by ';'. One sound: "second name level pan <length". A bed that goes on: "from-to name level pan". A '~' after the name: the sound inside the hull (world A). Without it: the film sound (world B).
// A film that brings its own list (view.cues, see show-sound.js) does not use the line here.
// Rule: one sound for a whole salvo, never one for each round. Many small sounds close together make a rattle, and no sound here may rattle.

import { WORLD, WORLD_FILMS, WORLD_LEAD, WORLD_SHIPS } from './sound-world.js';
// name -> file (sound.version), level of this file
const FILE = {
  // first list: tools/music/westerlund_sfx.py
  rail: ['railgun-fire.1'], rail2: ['railgun-fire.2'], rail3: ['railgun-fire.3'], auto: ['autocannon-burst.3', .8], laser: ['laser-beam.1', .6], launch: ['missile-launch.2'], cold: ['missile-launch.1'], volley: ['missile-launch.4'],
  boom: ['missile-impact.2'], boom2: ['missile-impact.3'], inside: ['missile-impact.3', .9], hit: ['armor-hit.4'], slab: ['armor-hit.1'], glance: ['armor-hit.2', .8], shield: ['shield-hit.1'], shield2: ['shield-hit.3'], down: ['shield-collapse.1'], down2: ['shield-collapse.3'],
  shear: ['module-break.1'], snap: ['module-break.3'], seize: ['power-failure.3'], vent: ['hull-breach-venting.1'], leak: ['hull-breach-venting.2'], buckle: ['hull-breach-venting.3'], broken: ['ship-death.1'], chain: ['mine.3'], reactor: ['ship-death.3'],
  breach: ['folder-drive-breach.1'], breach2: ['folder-drive-breach.2'], breach3: ['folder-drive-breach.3'], jump: ['folder-jump.2'], xeno: ['xenoform-attack.1'], xeno2: ['xenoform-take.3'], xeno3: ['gravity-fire.3'],
  // second list: tools/music/westerlund_sfx_arms.py. A third value is the beat of a bed in seconds, so that its loop keeps time
  charge: ['capacitor-charge.1'], fieldup: ['capacitor-charge.2'], beamup: ['capacitor-charge.3'], hot: ['capacitor-charge.2', .8], spine: ['spine-railgun.1'], pd: ['point-defense-laser.1', .6], heat: ['heat-lance.1'], heat2: ['heat-lance.2'], heatx: ['heat-lance.3'], lance: ['plasma.1', .8], plasma: ['plasma.2'], plasma2: ['plasma.3'],
  particle: ['particle-beam.1', .9], particle2: ['particle-beam.2'], pulse: ['pulse-antenna.1'], emp: ['pulse-antenna.1'], pulse2: ['pulse-antenna.2'], gcharge: ['gravity-charge.1'], gcharge2: ['gravity-charge.2'], gcharge3: ['gravity-charge.3'], gfire: ['gravity-fire.1'], gfire2: ['gravity-fire.2'], gfirex: ['gravity-fire.3'], xenofire: ['gravity-fire.3'],
  gpull: ['gravity-pull.1', .8], bend: ['gravity-pull.2', .8], gpullx: ['gravity-pull.3', .8], collapse: ['gravity-collapse.1'], mine: ['mine.1'], needles: ['mine.2'], take: ['xenoform-take.1'], xtake2: ['xenoform-take.2'], takeoffx: ['space-fold.3'], worldhit: ['world-impact.1'], rumble: ['world-impact.3', .7],
  flak: ['flak-battery.1', .7, 1.3333], flak2: ['flak-battery.2', .7, 1], pop: ['intercept.1'], pop2: ['intercept.2'], sand: ['sand-screen.1'], spray: ['sand-screen.2'], scales: ['scale-close.1'], scales2: ['scale-close.2'], bone: ['scale-close.3'], scalehit: ['scale-hit.1'], scalehit2: ['scale-hit.2'], scalehit3: ['scale-hit.3'], scaleout: ['scale-fail.2'],
  overload: ['shield-overload.1'], over: ['shield-overcharge.1'], back: ['shield-return.1'], harpoon: ['tether-hit.1'], spring: ['tether-hit.2'], dart: ['tether-hit.3'], strain: ['tether-strain.1', .8], strain2: ['tether-strain.2', .8], strain3: ['tether-strain.3', .9, 1.2], strain1: ['tether-strain.1'], cut: ['tether-cut.1'], cut2: ['tether-cut.2'], cord: ['tether-cut.3'],
  ram: ['boarding-ram.1'], ram2: ['boarding-ram.2'], seal: ['silent-seal.1'], knockx: ['silent-seal.3'], cutter: ['hull-cutter.1', .8], cutter2: ['hull-cutter.2', .8, 1.4286], bonecut: ['hull-cutter.3', .9, 1.2], bonecut1: ['hull-cutter.3'], spear: ['bone-spear.1'], hatch: ['hatch-blown.1'], hatchturn: ['hatch-blown.2'], boots: ['boots-inside.1'], fight: ['boots-inside.2'], boot: ['boots-inside.3'], step1: ['boots-inside.3'],
  frost: ['reactor-cold.3'], power: ['power-failure.1'], power2: ['power-failure.2'], emergency: ['emergency-power.1'], start: ['emergency-power.3'], crank: ['emergency-power.2'], first: ['first-power.1'], bendhull: ['hull-bend.1'], rain: ['hull-bend.3'], collide: ['ship-collision.1'], clamp: ['docking-clamp.1'], clampoff: ['docking-clamp.2'], pods: ['docking-clamp.3'], thunk: ['docking-clamp.1'], bay: ['bay-door.1'], crane: ['crane-cargo.1'],
  gate: ['gate-idle.1'], gatehum: ['gate-idle.1'], gatehum2: ['gate-idle.3', 1, 1.5], gateopen: ['gate-open.1'], gateopen2: ['gate-open.2'], gateshut: ['gate-open.3'], notch: ['plate-set.1', .6], pass: ['gate-pass.1'], foldfail: ['folder-small.2'], foldfail2: ['folder-small.2'], foldup: ['folder-small.3'], jump1: ['folder-small.1'], jumpbig: ['folder-large.1'], strange: ['space-fold.1'], strange2: ['space-fold.2'],
  mlaser: ['mining-laser.1'], mlaser2: ['mining-laser.2'], handcut: ['mining-laser.3'], drill: ['rock-break.2', .7], rockcrack: ['rock-break.1'], bendrock: ['rock-break.2'], rock: ['rock-break.1'], weld: ['weld.1'], plate: ['plate-set.1'], dark: ['xenoform-presence.1'], hotx: ['xenoform-presence.1'], swarm: ['xenoform-presence.2'], mendx: ['xenoform-presence.3'],
  push: ['missile-launch.2', .5], air: ['hull-breach-venting.2', .4], select: ['ui-select.1'], ack: ['ui-confirm.1'], cannot: ['ui-cannot.1'], warn: ['ui-warning.1'], fitted: ['ui-fitted.1'], removed: ['ui-removed.1'], research: ['ui-research.1'], decoy: ['decoys.1'], flares: ['decoys.2'], falseecho: ['decoys.3'],
};

const FILMS = {
  // ---------- guns and lasers
  'guns-c1': '1.5 rail 1 -.2; 7.13 hit .35; 10-13.4 laser .7',
  'guns-c2': '1.3 rail~ 1; 6.45 hit .4; 9-12.7 laser~ .8 -.1',
  'guns-c3': '2.7 rail3 1 .1; 4.4-7.6 laser .5; 8.03 inside 1 .2',
  'guns-l1': '1.6 rail .8 .5; 1.95 hit .7 -.4; 2.45 slab .45 -.4; 4.93 rail .8 -.6; 5-7.4 laser .5 -.4; 5.25 hit .75 -.2; 5.8 slab .5 -.1; 8.23 rail .6; 8.55 hit .5 .4; 9.1 slab .35 .4',
  'guns-l2': '.7 charge .8; .8-4.03 laser .5; 4.07 spine 1 .15; 5.77 inside 1; 6.2 vent .5',
  'guns-l3': '1.07 rail .5 .7; 1.4 glance .9 -.1; 2.6-7 laser .8 -.1; 6.73 rail .5 .7; 7.07 inside 1 -.2; 7.7 vent .5 -.2',
  'guns-a1': '1.8 rail .9; 2.65 strange .8; 6 strange2 .5',
  'guns-a2': '1.4 rail .8 -.2; 2.4-4.2 laser .5; 5.6 take 1 -.1; 8.5 dark .6',
  'guns-a3': '1.6 rail .8; 3.33 glance .8 -.1; 4.2 xeno2 .7 -.1; 7.5 dark .7',
  // ---------- missiles
  'missiles-c1': '1.13 launch .9; 9.5 launch .4; 10.4-12.7 flak .3 .2; 12.73 boom2 1 -.1',
  'missiles-c2': '.63 volley .3; 2.9 launch .2; 6.9-9.5 flak~ .9 .3; 7.4 pop .3; 8 pop .4; 8.5 pop2 .45; 9.05 pop .6 .1; 9.6 pop2 .8',
  'missiles-c3': '.7 cold .8; 1.45 cold .5 .2; 2.2 cold .5 -.2; 5.83 volley 1',
  'missiles-l1': '.53 volley .8; 1.6 launch .6 .2; 2.5 volley .5 -.2; 4.4-9 flak .6 .2; 5.75 pop .5 -.4; 6.8 pop2 .5 -.3; 7.45 pop .5; 8.45 pop2 .5 -.3; 10.1 boom 1 .1',
  'missiles-l2': '0 launch .8; 2.8-8.6 flak .5 -.4; 4.6 glance .3; 6.4 glance .4; 8.63 slab .9; 9.93 chain .8',
  'reach-c1': '1 dart .8; 1.5 dart .6 .2; 3 bone .5; 4.2 cord .4; 6.4-16.5 strain3 .9; 7.6-9.4 laser .6; 9.4 cord .8; 10.6 cord .7; 10.7-11.7 flak .5; 11.6 cord .8 .2; 12.6 shear .6; 14.5 power .7; 15.6 snap .7',
  'reach-l1': '2.2 plasma .8; 4.2 plasma .8; 6.6 hit 1; 6.7 cord .8; 9.2-12.8 strain3 .6; 15.4 plasma .8; 17.2 plasma .8',
  'reach-a1': '4.6-9 strain3 .3; 10.6 bone .4; 12 bone .5; 14-18 strain3 .4; 18.9 rail .8; 19.2 hit .9 .2',
  'missiles-l3': '.83 volley .4 -.4; 2.6 volley .5 .4; 4.73 volley .7; 7.4-9.6 flak .5; 9.25 pop .6 -.3; 9.63 boom 1 -.3; 9.85 boom2 .8 .2',
  'missiles-a1': '1.2 swarm .7; 3-9.9 flak .6; 5.2 swarm .6 .2; 9.23 take .9; 10.2 xeno2 .6',
  'missiles-a2': '2-7.4 flak .5 -.2; 5.1 strange .7 .3; 6.77 boom2 .9 -.3; 7.4 boom .9 -.1; 7.92 boom2 .8 .2',
  'missiles-a3': '.6 volley .8; 4.8 dark .4; 6.6 strange2 .7; 8.25 volley .5; 10-12.6 flak .8 -.3; 11.43 boom2 .9; 12.07 boom .9 -.1; 12.65 boom2 1 -.1',
  // ---------- shields
  'shields-l1': '2.3 shield .8 .2; 2.87 shield2 .7 -.2; 3.4 shield .8 -.3; 7.63 shield .7 .3; 8.33 shield2 .7 .2; 8.85 shield 1',
  'shields-l2': '2.2 shield2 .9 .3; 3.03 shield .7 .3; 7.53 shield2 .8 .3; 8.2 shield .7 .3; 8.83 shield2 .7 .3; 9.97 hit 1 .1',
  'shields-l3': '1.5 shield .4 -.2; 2.4 shield2 .4; 3.25 shield .5 .1; 4.05 shield2 .5; 4.87 shield .6; 6.63 down 1 -.1; 7.83 inside 1; 8.4 vent .4',
  'shields-a2': '1.7 scales .8 .2; 2.6 scalehit 1 .2; 4.5 scales .6; 5.43 scalehit .8; 5.93 scalehit .7 .3; 7.5 scales .6; 8.43 scalehit 1 .2',
  // ---------- scale shields
  'scales-c1': '1.2 scales .9; 2.2 scales2 .7; 5.9 rail~ .4 -.5; 7 scalehit2 .8; 7.34 scalehit .6; 7.62 scalehit3 .7; 7.86 scalehit2 .6; 8.12 scalehit .7; 8.9 scales2 .8; 9.9 hit 1; 10 scaleout .9; 12.2 scales .7; 14.6 scales2 .8',
  'scales-c2': '.6 scales2 .8; 2.33 scalehit2 .9 .1; 3.97 scalehit2 .7; 4.6 scalehit .6; 5.23 scalehit2 .7 -.1; 6.3 scaleout .5; 7.37 hit 1 .1',
  'scales-c3': '.1 scales .7; .95 rail2 1 .5; 1.92 scaleout 1; 2.16 scalehit2 .8; 2.55 scalehit .7; 3.4 scalehit3 .6; 4.1 strain1 .3; 7.9 scales .7; 9.9 scales2 .8',
  'rocks-c1': '.8 scales2 .8; 3 scales .6 .1; 5.2 rock .9 .2; 5.3 scaleout 1 .2; 6.1 scalehit2 .6 .2; 7.1 shear .5 .2; 10.1 hit .7 -.3; 10.55 slab .7 -.3; 11 hit .6 -.4',
  'scales-a1': '2.07 rail .4 .7; 2.6 scales .9; 3.7 strange .6; 4.93 hit .9 -.1; 9.07 rail .4 .7; 9.87 rail2 .35 .7; 9.4 scales .6; 10.33 hit 1 .2',
  'scales-a2': '.53 volley .5; 2.2 scales 1; 5 dark .5; 8.4 strange2 .6; 12.43 scaleout 1 -.5',
  'scales-a3': '1.6 scales .9; 3.4 gate .4; 4-10.5 laser .4; 10.6 scales .6; 12.1-13.4 laser .7 .5; 12.83 hit .9 .5',
  // ---------- gravity weapons
  'gravity-l1': '1.5 launch .9 .1; 1.95 launch .9 .2; 5 flak .3; 6 flak2 .3; 6.75 boom .8 .2; 8.3 flak .5; 9.2 hit .9; 10.5-12.9 gpull .7; 11.4 shear .6 -.1; 12.2 snap .5 .1; 13 collapse .9; 13.3 broken .5; 13.9 power .5; 17.3 rail .4; 18.25 rail2 .4; 19.2 rail3 .4',
  'gravity-a1': '3.8-16.4 gpullx .8; 4 xeno3 .5; 6.65 shear .5 .4; 9.5 buckle .5 .2; 12.35 shear .5 -.1; 14.25 snap .5 -.3; 16.63 collapse .9',
  'gravity-c2': '1.6 clampoff .5 .3; 6.1 gfire 1 .1; 7.2-11.7 gpull .8; 8.3 shear .6 -.1; 9.5 snap .5; 10.7 shear .6 -.2; 11.9 collapse 1; 12.6 broken .5',
  'gravity-l2': '2.7 rail~ 1; 6.3 hit .9; 8.1-11.5 gpull .8; 9.6 shear .7; 11.7 collapse 1; 12.4 broken .7',
  'gravity-c3': '3.6-13 bend .7; 5.1 strange .3 .3; 5.5 strange2 .3 .3; 6.07 hit .5 -.4; 6.47 hit .5 -.4; 7.6 strange .3 .4; 8.57 hit .7 -.5; 9 hit .7 -.5; 9.8 hit .8 -.5; 10.2 hit .9 -.5; 13.4 power .5',
  // ---------- mines that pull
  'mines-c1': '1.2 clampoff .7; 5.2 gcharge .7 -.2; 5.6-13.3 bend .7 -.1; 8.2 snap .5; 9 shear .5 -.1; 11 hit .8 .1; 13.4 collapse 1',
  'mines-c2': '4.6 gcharge .8; 5-14.5 bend .8; 7.2 snap .5 -.2; 8.6 shear .6 -.2; 10.4 strain2 .6 .2; 14.6 collapse 1; 15.4 broken .6',
  'mines-c3': '6.4 gcharge .6 -.2; 6.8-15.9 bend .7; 9.5 snap .7; 10.4 shear .6 .1; 11.6 snap .6 -.1; 16 collapse .9 -.2; 16.5 collapse .8; 17 collapse .9 .2',
  'mines-l1': '1.6 dark .5; 4 bone .8; 4.9 cord .8; 5.2 dart .9 .1; 7-12.2 strain3 .8; 9.4 buckle .6; 12.3 hit 1; 13.7 chain 1; 14.4 broken .8',
  'mines-l2': '4.2 dark .4 -.2; 5.6 bone .7 -.2; 6.4 dart .8 .2; 7.4 dart .6 .3; 8-11.2 strain3 .7; 11.25 boom 1 .1; 12.05 boom2 .9; 12.5 boom .8 .1; 13.05 chain .8; 13.8 broken .6',
  'mines-l3': '1.2 bone .8 -.3; 2 dart .9; 3.7-10.6 flak .5 .2; 3.2-14.2 strain3 .6; 5.1 cut .8 .2; 6.3 cut2 .7; 7.1 cut .7 -.1; 8.3 cut2 .7; 9.1 cut .7; 10 cut2 .8; 14.4 chain 1 .1',
  // ---------- weapons that disable
  'disable-c1': '1.8 fieldup .8 -.2; 4.55 pulse 1; 5.3 power .8 .1; 9.5 crank .8; 12.7 start .7 .2',
  'disable-l1': '1.7-3.5 flak .5 .3; 3.53 pop .5 -.2; 4.95 ram .6 .1; 5.65-9.2 cutter .7; 9.3 hatch .9; 10.3 boots .8; 12.4 power .5',
  'disable-l2': '2.77 bone .8 -.4; 3.9 bone .6 .1; 5.4-11.8 bonecut .7; 9.15 vent .7; 9.75 leak .5 .2; 13 power .7',
  'disable-a2': '2 rail~ .9 .5; 4.13 rail~ .8 .5; 6.6 cannot .6; 13.97 rail3 .8; 14.37 hit .7',
  'disable-c3': '.5 rail2 .5 -.2; .72 hit .5 .2; 1.2-5.8 laser .4 -.1; 2.3 hit .5 .2; 2.6-5.6 flak .3 -.3; 3.93 hit .4 .4; 4.7 pulse2 1; 5.6 power .8; 13.3 start .6; 15 start .5',
  'disable-l3': '4.12 boot~ .7; 4.96 boot~ .5 .2; 5.8 boot~ .4 -.2; 8.5 hatchturn~ .9; 12.9 clamp~ .6; 13.6 power2 .7; 15.6 start .7',
  'disable-a3': '2.5 rail .8 -.2; 3.25 strange .7; 3.43 rail .7 -.2; 4.2 strange2 .7; 7.7 dark .7 -.3; 11.6 xeno3 .6 -.3; 14.2 power 1',
  // ---------- weapons that hold
  'hold-c1': '5.8 warn .7; 6.7 warn .7; 7.6 warn .7; 8.25 mine 1; 9.27 spray .7 .3; 10.53 needles 1 -.4; 11.05 hit .7 .1; 11.53 boom .9; 12.63 boom2 .8 .1',
  'hold-l1': '1.3 harpoon .9; 2.2 clamp .5; 6-15.4 strain .7; 10.4 buckle .5; 15.9 foldfail .9; 18.2 power .7',
  'hold-a1': '.4-15.6 cutter .35 .1; 3.4 clamp .3; 7.6 snap .3; 11.2 clamp .3 -.1',
  'hold-c2': '2.2 bay .8; 5 clampoff .6; 8.73-10.1 flak .5; 9.47 pop .6 .4; 10.57 boom 1 .2; 11.13 boom2 1; 12.07 chain .9 -.2',
  'hold-l2': '1 spring .8; 8.6-15.6 strain2 .7; 9.97 slab .5 -.1; 11.7 slab .4; 13.2 buckle .5 -.1; 15.9 foldfail2 .9; 18.4 power .7',
  'hold-a2': '2.5-3.7 flak .5 .1; 3.1 pop .5; 4-5.3 flak .5 .1; 4.8 dart .9; 5.5-12 bonecut .8; 8.2 xeno2 .6 .2; 12.13 inside .9; 12.73 shear .7; 14 vent .5',
  'hold-c3': '1 seize .4; 4.4 charge .9; 8.7 spine .9 .1; 10.47 inside 1 .4; 11.17 snap .8 .2; 12.17 shear .6',
  'hold-l3': '2 dart .8; 4.4-14.4 strain3 .8; 7.4 cord .6; 8.6 cord .5 .2; 9.93 buckle .7 -.2; 11.3 cord .6; 11.83 shear .6 -.1; 13.23 snap .6; 14.33 shear .7 .1; 15 power .6',
  // ---------- weapons that break
  'smash-c1': '1 beamup .7; 4.6-11.4 particle .9; 5.2 warn~ .4; 11.4 particle2 .5; 14.4 power .6; 17.4 start .5',
  'smash-l1': '3.5 charge .6; 5.3-9.5 lance .9; 7.33 boom .7 .2; 8.23 vent .6 .1; 9.05 boom2 .7; 10.33 boom .8 -.1; 10.73 broken .9; 12.33 boom2 .7 -.2',
  'smash-a1': '.6 launch .6; 10.35 worldhit 1; 11.03 chain .7 .2; 12.93 worldhit .8; 13.53 broken .8; 15.5 chain .6 -.2',
  'smash-c2': '1 beamup .7; 3.9 thunk .8; 5-8 warn~ .3; 8.1 particle2~ 1; 8.6 power2~ .7; 15.4 start~ .5',
  'smash-l2': '1.4 charge .5; 5.7 plasma .8; 9.3 plasma 1; 11.33 boom .8; 12.55 boom2 .7 -.1; 13.33 broken 1; 14.23 boom .8 .3',
  'smash-a2': '6 rail .5; 7.4 rockcrack .8; 11.03 worldhit .8 -.3; 12.27 boom .7 -.2; 13.2 worldhit .8; 14.45 chain .5; 15.23 worldhit .8 .1; 17.6 boom .7',
  'smash-a3': '.6 launch .7; 5.83 snap .5 -.1; 7 push .6; 13-18 rumble .5; 20 ack .3',
  // ---------- heat lance
  'heat-c1': '.6 hot .8; 6.1 heat 1; 8.13 boom2 .7 .1; 8.93 vent .5 .1; 9.93 snap .6 .1; 10.53 boom .7; 12.6 power .5',
  'heat-l1': '1.03 shield .5; 1.97 shield2 .5 .3; 2.9 shield .6 .3; 3.83 shield2 .6 .2; 4.77 shield .7 .4; 5.73 shield2 .7 .3; 6.67 shield .8 .3; 7.6 over .9; 8.8 heat2 1; 10.33 boom 1 .2; 11.73 broken .9; 13.43 boom2 .7 .2',
  'heat-a1': '1 hotx .7; 6 heatx 1; 7.53 boom .7 .2; 8.93 shear .6; 9.23 chain .8 .1; 12.8 frost .8',
  // ---------- boarding
  'board-l1': '3 volley .6; 4.6-10 flak .5; 6.33 pop .5 .2; 8.13 pop2 .5 -.2; 10.1 ram 1 .3; 10.6 ram2 .8 -.2; 15.3 power .6; 17.4 pods .6',
  'board-a1': '1 dark~ .5; 5.6-15.4 knockx~ .7; 6 power2~ .4; 16 takeoffx~ .7; 20.2 strange2 .4',
  'board-c2': '4.4 clamp .8; 5.3-10.1 cutter2 .8; 10.23 thunk 1; 12.2 bay .5; 13.7 boots .6; 14.4 power2 .6; 18.6 start .6; 20 ack .4',
  'board-l2': '1.4-6.4 flak .6; 2.6 glance .4; 4.3 glance .5; 6.8 ram 1; 7.2 vent .4; 9.2 fight .7; 12 fight .5; 16.8 start .4',
  'board-c3': '2.6-6.4 flak .5 .1; 4.63 pop .5 .2; 7.25 ram .7; 8.6 clamp .7 -.4; 9.7 boots .6; 12.03 clampoff .8; 12.4 crane .5; 16 clampoff .5',
  'board-l3': '3.6-9.5 flak .5 .3; 6.23 pop .4 -.2; 8.27 spear 1; 10.7 spear .8 -.4; 12.1 spear .6 -.3; 12.8 leak .5; 14 power .7; 17 xeno3 .3; 20.5 power2 .7',
  // ---------- module damage
  'modules-c1': '1.6 hit .9 .1; 2 leak .9 .1; 6.4 leak .5 .1; 11 bendhull .5',
  'modules-l1': '1.4 inside .9; 2.3 hit 1; 3.23 inside 1; 4.63 broken 1; 6.6 bendhull .6',
  'modules-a1': '3.03 take 1 .3; 6.23 take .9; 9.83 take 1 -.2; 11.6 dark .7',
  'modules-c2': '1.5 boom2~ 1; 2 leak~ .7; 6 bendhull~ .7; 11 leak~ .4',
  'modules-l2': '.4 select .5; 2 hit 1 .1; 2.93 snap .7 .1; 3.6 select .5; 5.03 hit 1; 5.93 snap .7; 6.6 select .5; 8.03 hit 1 -.2; 8.93 shear .8 -.2; 10.5 power .6',
  'modules-c3': '1.2 boom .9 .1; 2.1 boom2 1; 3.03 inside .8 -.2; 6.03 power .8; 10.2 bendhull .5; 14.6 hush .4',
  'modules-l3': '1.6 boom2 .8 .1; 3.23 boom2 .8 .2; 4.43 boom 1 -.2; 5 warn .4; 6.43 boom2 .7; 8.03 boom 1 -.4; 8.6 broken .8; 10.6 power .7',
  // ---------- explosions
  'blasts-c1': '2.4 inside 1; 2.9 vent .8',
  'blasts-l1': '1.5 boom .8 .1; 2.93 boom2 .9; 3.63 boom .7; 4.93 inside .8; 5.53 boom 1; 6.93 broken .7; 7.93 boom2 .8; 9.93 chain 1 -.1',
  'blasts-a1': '1.6 boom .8; 2.6 warn .3; 2.93 breach 1; 8 dark .5',
  'blasts-c2': '3.63 reactor~ .8 -.2; 9 rain~ .7',
  'blasts-a2': '1.6 boom .8; 3.4 breach3 1; 8 gate .5; 10 xeno3 .6',
  'blasts-l3': '1.6 boom .8; 2.5 boom2 .8; 3.63 boom .8 .1; 5.23 chain 1 -.1; 8 bendhull .6; 11.67 collide 1 .1; 12.4 broken .8 .1',
  // ---------- combat camera: the same exchange, nine times
  'camera-c1': '2-3.1 laser~ .9; 2.9 down .5; 4.1 volley~ .8; 6.43 boom2 .5; 6.97 boom .5; 7.73 hit~ 1 .3; 9.4 rail~ .8; 9.53 inside .5; 10.33 boom .5; 11.83 chain .5',
  'camera-c2': '2-3.1 laser .3; 2.95 down .3; 4.1 volley .3; 6.43 boom2 .4; 6.97 boom .35; 7.73 hit .4; 9.35 rail .35; 9.53 inside .5; 10.33 boom .4; 11.83 chain .4',
  'camera-l2': '2-3.1 laser .8; 2.95 down .8; 4.1 volley .8; 6.43 boom2 .9 -.1; 6.97 boom .8; 7.73 slab .5 -.5; 9.35 rail .6; 9.53 inside 1; 10.33 boom .8; 11 snap .6; 11.83 chain .7',
  'camera-a2': '2-3.1 laser .5; 2.95 down .7; 6.43 boom2~ .9; 6.97 boom2~ .9 .3; 9.53 inside~ 1; 9.65 shear~ .9; 10.33 boom~ .8 .2; 11.83 chain~ .8 .4',
  'camera-c3': '2-3.1 laser~ .8; 2.9 down .4; 4.1 volley~ .9; 6.43 boom2 .4; 6.97 boom .4; 7.73 hit~ 1; 8 warn~ .4; 9.35 rail~ .9; 9.53 inside .4; 11.83 chain .4',
  // ---------- Precursor Gates
  'gates-l1': '0-48 gatehum .5; 4.6 gateopen2 1; 15 pass .8; 19.5 pass .8 -.1; 23.7 pass .8 .1; 29.1 pass 1; 34 gateshut .8',
  'gates-l2': '0-46 gatehum2 .4; 5.2 gateopen2 .9; 13 rail2 .3 .3; 17 rail2 .3 -.3; 21.05 pass 1; 23.6 gateshut 1',
  'gates-c3': '5.7 gateopen .7 .3; 6.3 foldup .6 -.3; 8.6 jump1 .8 -.3; 11.7 pass .9 .3; 14.3 foldup .6 -.3; 16.6 jump1 .8 -.3; 22.3 foldup .6 -.3; 24.6 jump1 .8 -.3',
  'gates-l3': '0-48 gatehum .4; 6.5 notch .6; 8.6 notch .65; 10.7 notch .7; 12.8 notch .75; 14.9 notch .8; 23.4 pass 1; 29.5 notch .6; 31.2 notch .6; 32.9 notch .6; 34.6 notch .6; 36.3 gateshut 1',
  'gates-a3': '0-48 gatehum2 .4; 4.2 gateopen2 .7; 12.5 pass 1; 18.5 dark .4; 30.5 pass 1; 34.5 gateshut .7',
  // ---------- boarding suits at work (show-arms-raid.js) and mining with laser and suit (show-sky-dig.js)
  'raid-c1': '1 ack .4; 9.6 clamp .5; 10.1 clamp .4 -.4; 10.6 clamp .4 .4; 13.6-17 cutter .4; 16.5 leak .3; 18.4 power2 .6',
  'raid-c2': '7 auto .5 .5; 7.5 shield .4; 9.2 cutter2 .6 .3; 12.2-16.6 cutter2 .8; 17.2 thunk .8; 19.4 crane .4; 21.4 power2 .6; 25.4 start .5',
  'raid-c3': '5.2 clamp .7 -.3; 5.9 clamp .6 .3; 6.7 clamp .5; 9.9-11.25 cutter .8; 11.7-13.05 cutter .8; 13.5-14.85 cutter .8; 15.3-16.65 cutter .8; 18.8 clamp .9; 20.2 power2 .4; 22.4 takeoffx .5; 23-26 flak .5 .4',
  'raid-l1': '6.7 laser .5 .3; 8.9 laser .5 .3; 10.8 clamp .8; 12-17.3 cutter .8; 17.7 hatch .8; 19 boots .8; 26 ack .4',
  'raid-l2': '7.2 bone .8; 8.4 bone .6 -.4; 9.2 bone .6 .4; 12-16 bonecut .8; 16.3 hatch .7; 18.8 power .6; 21 xeno3 .4; 30.4 takeoffx .4',
  'raid-l3': '1 ack~ .4; 5 ram~ 1; 6.8 bay~ .6; 9.4 boots~ .8; 11.4-19 fight~ .5; 20.6 boot~ .8; 21.4 boot~ .8; 25.6 power2~ .4',
  'raid-a1': '8-14.7 cutter2 .8; 15.1 hatch .6; 15.6-17.6 fight .6; 19.5 thunk .4; 26.4 ack .5',
  'raid-a2': '4 thunk~ .4; 20.6 beamup~ .5; 24.2 power2~ .5; 25 ack .4',
  'raid-a3': '6 knockx~ .8; 9.4-13.2 bonecut~ .8; 13.3 hatch~ .8; 14-22 fight~ .5; 25.4 start~ .5',
  'dig-c1': '3-50 mlaser~ .7; 14 rockcrack~ .7; 30 rockcrack~ .5',
  'dig-c2': '2.5-52 mlaser2~ .6; 16 rockcrack~ .6; 34 rockcrack~ .5',
  'dig-c3': '3-50 mlaser2~ .9; 15 rockcrack~ .8; 32 bendrock~ .6',
  'dig-l1': '2 step1~ .4; 4 step1~ .4; 6 step1~ .4; 10-38 handcut~ .7',
  'dig-l2': '1 clamp~ .3; 3 clamp~ .3; 5 clamp~ .3; 7 clamp~ .3; 9 clamp~ .5; 11-40 handcut~ .7',
  'dig-l3': '1 clamp~ .4; 4 clamp~ .4; 7 clamp~ .4; 11-40 mlaser~ .7; 25 rockcrack~ .4',
  'dig-a1': '10-38 mlaser2~ .5', 'dig-a2': '3 bone~ .4; 6 bone~ .4; 9 bone~ .5; 11-38 bonecut~ .6', 'dig-a3': '2 bay~ .4; 9 clamp~ .5; 11-40 mlaser~ .6',
  // ---------- mining
  'mining-c1': '3-16.5 mlaser~ .8; 8 bendrock~ .5; 15 rockcrack~ 1; 22 ack .3',
  'mining-l1': '3.6 warn~ .3; 4-18 mlaser2~ .9; 10 bendrock~ .6; 16 rockcrack~ 1; 24 push .5',
  'mining-a1': '0-50 air~ .3; 28 knockx~ .5; 47 power2~ .5',
  'mining-c2': '4 step1~ .5; 8 step1~ .5; 12 step1~ .5; 16 step1~ .5; 20 step1~ .5; 24 step1~ .5; 28 step1~ .5; 32 step1~ .5; 37-53 handcut~ .7',
  'mining-l2': '1.5-9 drill~ .7; 13.5-21 drill~ .7; 25.5-33 drill~ .7; 37.5-45 drill~ .7; 10 crane .4 .4; 34 crane .4 .4',
  'mining-a2': '4-7.2 mlaser~ .8; 8 rockcrack~ .6; 8.3 power2~ .6; 9 mendx .7; 20 dark .6; 44 mendx .4',
  'mining-c3': '22-40 drill~ .7; 40 snap~ .7',
  'mining-l3': '14 harpoon~ .9; 17.7 clamp~ .7; 20.2 strain1~ .7; 24.3 push~ .6; 34 bendrock~ .4',
  'mining-a3': '4-26 handcut~ .7; 27.5 dark~ .6; 42 step1~ .5; 46 step1~ .4',
  // ---------- capital colonies: quiet work in the distance
  'capital-c1': '2 clamp .3 .2; 9 crane .25 -.3; 16 weld .25 .2; 23 clamp .3 -.2; 31 crane .25 .3',
  'capital-l1': '2 bay .3 .2; 9 clamp .3 -.3; 16 weld .25 .2; 24 crane .3 -.2; 31 clampoff .3 .3',
  'capital-a1': '3 bone .3 -.2; 11 bonecut1 .3 .3; 20 dark .3; 29 bone .3 .2',
  // ---------- campaign
  'campaign-c1': '4.4 crank~ .3; 6.7 crane~ .6; 11.6 clamp~ .5; 12.2 clampoff~ 1; 15.5 push~ .4; 28.6 push .7',
  'campaign-l1': '7.6 warn~ .3; 8 rail2 .4 .3; 9.6 rail2 .35 -.3; 11.4 rail2 .4 .2; 13 rail2 .35 -.2; 14.6 broken .7; 16 warn~ .5; 21 xenofire .9; 25.2 hit~ 1; 26 power~ .8; 28.8 emergency~ .7; 31.4-35.5 mlaser~ .8; 35.6 snap~ .6; 40 over .7; 43.4 overload 1; 50 xtake2 1; 51.4 scales .7; 56 push .4; 63 clamp~ .7',
  'campaign-a1': '32.4 clamp~ .7; 34.6 crane~ .7; 38 crane~ .5; 41.6 plate~ .9; 43 weld~ .5; 45 fitted .7; 49 start .6; 54 ack .5',
  // ---------- films that were made again
  'camera-l1': '2-3.1 laser .8; 2.95 down .8; 4.1 volley .8; 6.43 boom2 .9; 6.97 boom .7; 7.73 hit 1 .1; 9.35 rail .8; 9.53 inside 1 .1; 10.33 boom .7; 11 snap .6 .1; 11.83 chain .7',
  'camera-l3': '.3 select .4; 2-3.1 laser .8; 2.95 down .8; 4.1 volley .8; 6.43 boom2 .9; 6.97 boom .7 -.1; 7.73 slab .5 .5; 9.35 rail .7; 9.53 inside 1; 10.33 boom .7; 11.83 chain .7 -.1; 13.4 ack .4',
  'camera-a1': '1 xeno3 .3; 2-3.1 laser .8; 2.95 down2 .7; 4.1 volley .5; 6.43 boom2 .8; 6.97 boom .7 .1; 7.73 hit .8; 9.53 inside 1; 9.7 xeno .5; 10.33 boom .7; 11.83 chain .7 -.2',
  'gravity-c1': '.7 gcharge .5; 3 power .3; 3.6 gcharge 1; 7 gfire 1; 7.3 scalehit .9; 7.5-12.2 gpull .8; 8.7 shear .5 -.1; 10 snap .5; 11.2 shear .6 .2; 12.4 collapse 1; 12.7 shear .7; 13.5 broken .8; 18.7 power .5',
  'gravity-a3': '2.4-11.4 gpullx .8; 3 xeno3 .4; 8.8 boom .8 -.2; 9.37 boom2 .8 .2; 9.93 slab .7; 10.57 boom .7 .1; 11.17 reactor 1',
  'scales-l1': '1.9 bone .8 -.2; 2.93 hit .9 -.2; 4.7 bone .7 .2; 5.63 scalehit3 1 .2; 8.3 bone .4 .2; 9.23 hit 1 .2; 9.3 inside .7 .2',
  'scales-l2': '1.9-3.4 laser .6 -.2; 2.6 cord .6; 3.4 vent .5; 4.1-8.3 strain3 1; 8.2 bone .5; 10.23-11.2 laser .6 -.2; 10.7 cord .8; 11.1 vent .8 .2',
  'disable-a1': '1.7 rail2 .3; 1.8 strange2 .4 .2; 3.7 rail2 .3; 7.2 rail2 .5; 7.3 strange .7; 12.3 rail .8 .4; 14.23-15.9 flak .3 -.4; 14.53-15.9 laser .6; 14.87 slab .8',
  'disable-c2': '1.03-2.2 flak .4 -.5; 2.2 pop .6 .4; 3.43 slab .5; 4.2 power .6; 6.03 slab .5; 6.8 power2 .6; 8.93 slab .5; 10 power .6; 14.2 ack .5',
  'board-a2': '1.6-6.9 flak~ .7 .3; 3.93 pop .5 -.3; 5.03 pop .6 -.1; 6.97 ram 1 .1; 11.4-14.5 air~ 1; 11.6 bendhull~ .7; 14.57 hatch 1 .1; 14.7 vent .8 .2',
  'board-a3': '2.42 slab~ .4 .5; 4.2 slab~ .5 -.4; 6.5 ram~ 1; 6.8-9.2 air~ 1.6; 9.2 seal~ .7; 10 power~ .7; 11.6 hatchturn~ .9; 14.6 boots~ 1; 17.6 boots~ .5',
};

// ---------- ships under fire and living ports: one sound for each thing that the simulation reports. rest: shortest pause in seconds between two of them
const SHIPS = {
  rail: ['rail', .9, .12], missile: ['launch', .7, .25], torpedo: ['cold', .8, .3], siege: ['launch', .9, .3],
  pop: ['boom inside hit', .7, .22], tank: ['boom', .85, .4], magazine: ['chain', .9, .8], reactor: ['reactor', 1, 2], breach: ['breach2', 1, 2], death: ['broken', .95, 1.5], part: ['shear snap', .8, .5], bend: ['bendhull', .55, 1.6], mod: ['seize', .45, .7],
  cargo: ['clampoff', .8, .8], alarm: ['warn', .5, 3], dark: ['power', .8, 2], vent: ['vent leak', .5, 1.4], pod: ['pods', .5, .7],
  fold: ['jump1', .45, 2], clamp: ['clamp', .5, .6], unclamp: ['clampoff', .45, .6], stuck: ['cannot', .3, 1], shuttle: ['thunk', .3, 1],
};

// seconds from the start of a file to its main moment. A cue names the moment, so the player starts these files earlier (not xeno3: that cue names the start)
const LEAD = { 'gravity-fire.1': .6, 'gravity-fire.2': 1.7, 'gravity-fire.3': 2.6, 'gravity-collapse.1': .9, 'world-impact.1': .9, 'space-fold.2': 1.45, 'gate-pass.1': 1.95, 'folder-small.1': .7, 'folder-large.1': 1.55, 'boarding-ram.1': .48, 'docking-clamp.1': .84, 'shield-overload.1': 1.45, 'tether-cut.3': .9, 'xenoform-take.1': .2, 'scale-hit.3': .38 };

Object.assign(FILE, WORLD); Object.assign(FILMS, WORLD_FILMS); Object.assign(LEAD, WORLD_LEAD); Object.assign(SHIPS, WORLD_SHIPS);

// ---------- text -> lists for the player. A name without a file is left out
const file = (n) => { const a = n.endsWith('~'), q = FILE[a ? n.slice(0, -1) : n]; if (!q) return null; const [s, v] = q[0].split('.'); return [`${s}.${a ? 'A' : 'B'}.${v}`, q[1] ?? 1]; };
export const NAMES = () => { const seen = new Set(Object.values(FILMS).flatMap((l) => l.split(';').map((x) => x.trim().split(' ')[1].replace('~', '')))); for (const [f] of Object.values(SHIPS)) f.split(' ').forEach((n) => seen.add(n)); return { used: [...seen], free: [...seen].filter((n) => !FILE[n]), idle: Object.keys(FILE).filter((n) => !seen.has(n)) }; };
export const read = (line) => {
  const c = [], l = [];
  for (const x of line.split(';')) { const [w, n = '', level = '1', ...r] = x.trim().split(/\s+/), q = file(n); if (!q) continue; const [a, b] = w.split('-').map(Number), end = r.find((y) => y[0] === '<'), pan = Number(r.find((y) => y[0] !== '<') || 0), v = Number(level) * q[1]; if (b) l.push([a, b, q[0], v, pan]); else c.push([Math.max(0, a - (/^xeno3/.test(n) ? 0 : LEAD[q[0].replace(/\.[AB]\./, '.')] || 0)), q[0], v, pan, end ? Number(end.slice(1)) : 0]); }
  return { c: c.sort((p, q) => p[0] - q[0]), l };
};
export const one = (name) => file(name);
export const CUES = Object.fromEntries(Object.entries(FILMS).map(([k, line]) => [k, read(line)]));
export const SHIP = Object.fromEntries(Object.entries(SHIPS).map(([k, [names, level, rest]]) => [k, { f: names.split(' ').map(file).filter(Boolean).map((q) => q[0]), level, rest }]).filter(([, q]) => q.f.length));
export const BEAT = Object.fromEntries(Object.values(FILE).filter((q) => q[2]).map((q) => [q[0], q[2]]));
