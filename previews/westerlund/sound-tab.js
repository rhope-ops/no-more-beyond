// The Sounds tab: one row for each sound. First the new sounds (sound-yard.js), then what nothing has replaced yet, with its older versions, then the archive.
// A sound has two to four takes (the game never plays the same take twice in a row). The rating stands for all of them.
import { SOUNDS } from './data.js';
import { soundName } from './sound-names.js';
import { KINDS, kindOf, newTable } from './sound-yard.js';

// sound -> the versions that it replaced, '<sound>.<version>' in audio/pack.json. A gun of one faction replaced the common gun of all factions
export const WAS = {
  'rail': 'railgun-fire.1 railgun-fire.2 railgun-fire.3', 'auto': 'autocannon-burst.3', 'laser': 'laser-beam.1', 'launch': 'missile-launch.2 missile-launch.4', 'cold': 'missile-launch.1',
  'impact': 'missile-impact.2 missile-impact.3', 'hull': 'armor-hit.4 armor-hit.1 armor-hit-new.1', 'glance': 'armor-hit.2', 'shield': 'shield-hit.1 shield-hit.3', 'fall': 'shield-collapse.1 shield-collapse.3',
  'tear': 'module-break.1 module-break.3 hull-breach-venting.3', 'poweroff': 'power-failure.3 power-failure.1 power-failure.2', 'vent': 'hull-breach-venting.1', 'leak': 'hull-breach-venting.2',
  'death': 'ship-death.1 mine.3', 'reactor': 'ship-death.3', 'breach': 'folder-drive-breach.1', 'breach2': 'folder-drive-breach.2', 'breach3': 'folder-drive-breach.3',
  'jump': 'folder-jump.2 folder-small.1 folder-large.1', 'xeno': 'xenoform-attack.1', 'xeno2': 'xenoform-take.3', 'xeno3': 'gravity-fire.3', 'charge': 'capacitor-charge.1', 'fieldup': 'capacitor-charge.2',
  'beamup': 'capacitor-charge.3', 'spine': 'spine-railgun.1', 'pd': 'point-defense-laser.1 intercept.1 intercept.2', 'siege': 'heat-lance.1 particle-beam.1 particle-beam.2', 'heat2': 'heat-lance.2',
  'heatx': 'heat-lance.3', 'lance': 'plasma.1', 'plasma': 'plasma.2 plasma.3', 'pulse': 'pulse-antenna.1', 'pulse2': 'pulse-antenna.2', 'gcharge': 'gravity-charge.1', 'gcharge2': 'gravity-charge.2',
  'gcharge3': 'gravity-charge.3', 'gravity': 'gravity-fire.1 gravity-fire.2', 'gpull': 'gravity-pull.1', 'bend': 'gravity-pull.2', 'gpullx': 'gravity-pull.3', 'collapse': 'gravity-collapse.1', 'mine': 'mine.1',
  'needles': 'mine.2', 'take': 'xenoform-take.1', 'xtake2': 'xenoform-take.2', 'takeoffx': 'space-fold.3', 'worldhit': 'world-impact.1', 'rumble': 'world-impact.3', 'flak': 'flak-battery.1 flak-battery.2',
  'sand': 'sand-screen.1', 'spray': 'sand-screen.2', 'scales': 'scale-close.1', 'scales2': 'scale-close.2', 'bone': 'scale-close.3', 'scalehit': 'scale-hit.1', 'scalehit2': 'scale-hit.2',
  'scalehit3': 'scale-hit.3', 'scaleout': 'scale-fail.2', 'overload': 'shield-overload.1', 'over': 'shield-overcharge.1', 'back': 'shield-return.1', 'harpoon': 'tether-hit.1', 'spring': 'tether-hit.2',
  'dart': 'tether-hit.3', 'strain': 'tether-strain.1', 'strain2': 'tether-strain.2', 'strain3': 'tether-strain.3', 'line': 'tether-cut.1 tether-cut.2', 'cord': 'tether-cut.3',
  'ram': 'boarding-ram.1 boarding-ram.2', 'seal': 'silent-seal.1', 'knockx': 'silent-seal.3', 'cutter': 'hull-cutter.1', 'cutter2': 'hull-cutter.2', 'bonecut': 'hull-cutter.3', 'spear': 'bone-spear.1',
  'hatch': 'hatch-blown.1', 'hatchturn': 'hatch-blown.2', 'boots': 'boots-inside.1', 'fight': 'boots-inside.2', 'boot': 'boots-inside.3', 'frost': 'reactor-cold.3', 'emergency': 'emergency-power.1',
  'start': 'emergency-power.3', 'crank': 'emergency-power.2', 'first': 'first-power.1', 'keel': 'hull-bend.1', 'rain': 'hull-bend.3', 'collide': 'ship-collision.1', 'clamp': 'docking-clamp.1',
  'unclamp': 'docking-clamp.2', 'pods': 'docking-clamp.3', 'bay': 'bay-door.1', 'crane': 'crane-cargo.1', 'gate': 'gate-idle.1', 'gatehum2': 'gate-idle.3', 'gateopen': 'gate-open.1', 'gateopen2': 'gate-open.2',
  'gateshut': 'gate-open.3', 'plate': 'plate-set.1', 'pass': 'gate-pass.1', 'foldfail': 'folder-small.2', 'foldup': 'folder-small.3', 'strange': 'space-fold.1', 'strange2': 'space-fold.2',
  'mlaser': 'mining-laser.1', 'mlaser2': 'mining-laser.2', 'handcut': 'mining-laser.3', 'bendrock': 'rock-break.2', 'rock': 'rock-break.1', 'weld': 'weld.1', 'dark': 'xenoform-presence.1',
  'swarm': 'xenoform-presence.2', 'mendx': 'xenoform-presence.3', 'push': 'missile-launch.2', 'uiselect': 'ui-select.1', 'uiconfirm': 'ui-confirm.1', 'uicannot': 'ui-cannot.1', 'uiwarning': 'ui-warning.1',
  'fitted': 'ui-fitted.1', 'removed': 'ui-removed.1', 'research': 'ui-research.1', 'decoy': 'decoys.1', 'flares': 'decoys.2', 'falseecho': 'decoys.3', 'skyc1': 'sky.1', 'skyc2': 'sky.2', 'skyc3': 'sky.3',
  'skyl1': 'sky.4', 'skyl2': 'sky.5', 'skyl3': 'sky.6', 'skya1': 'sky.7', 'skya2': 'sky.8', 'skya3': 'sky.9', 'planetsc1': 'planets.1', 'planetsc2': 'planets.2', 'planetsc3': 'planets.3', 'planetsl1': 'planets.4',
  'planetsl2': 'planets.5', 'planetsl3': 'planets.6', 'planetsa1': 'planets.7', 'planetsa2': 'planets.8', 'planetsa3': 'planets.9', 'wildc1': 'wild.1', 'wildc2': 'wild.2', 'wildc3': 'wild.3', 'wildl1': 'wild.4',
  'wildl2': 'wild.5', 'wildl3': 'wild.6', 'wilda1': 'wild.7', 'wilda2': 'wild.8', 'wilda3': 'wild.9', 'hexc1': 'hex.1', 'hexc2': 'hex.2', 'hexc3': 'hex.3', 'hexl1': 'hex.4', 'hexl2': 'hex.5', 'hexl3': 'hex.6',
  'hexa1': 'hex.7', 'hexa2': 'hex.8', 'hexa3': 'hex.9', 'mapc1': 'map.1', 'mapc2': 'map.2', 'mapc3': 'map.3', 'mapl1': 'map.4', 'mapl2': 'map.5', 'mapl3': 'map.6', 'mapa1': 'map.7', 'mapa2': 'map.8',
  'mapa3': 'map.9', 'hubc1': 'hub.1', 'hubc2': 'hub.2', 'hubc3': 'hub.3', 'hubl1': 'hub.4', 'hubl2': 'hub.5', 'hubl3': 'hub.6', 'huba1': 'hub.7', 'huba2': 'hub.8', 'huba3': 'hub.9', 'dockc1': 'dock.1',
  'dockc2': 'dock.2', 'dockc3': 'dock.3', 'dockl1': 'dock.4', 'dockl2': 'dock.5', 'dockl3': 'dock.6', 'docka1': 'dock.7', 'docka2': 'dock.8', 'docka3': 'dock.9', 'cabc': 'bed-ship.1', 'cabl': 'bed-ship.2',
  'caba': 'bed-ship.3', 'conc': 'bed-console.1', 'conl': 'bed-console.2', 'cona': 'bed-console.3', 'farc': 'bed-far.1', 'farl': 'bed-far.2', 'fara': 'bed-far.3', 'cngweapon': 'congress-weapon.1',
  'cngweapon2': 'congress-weapon.2', 'cngweapon3': 'congress-weapon.3', 'cngcharge': 'congress-charge.1', 'cngcharge2': 'congress-charge.2', 'cngcharge3': 'congress-charge.3', 'cngopen': 'congress-slit.1',
  'cngshut': 'congress-slit.2', 'cngmouth': 'congress-slit.3', 'cngshot': 'congress-shot.1', 'cngslug': 'congress-shot.2', 'cngrays': 'congress-shot.3', 'cngpulse': 'congress-pulse.1',
  'cngpulse2': 'congress-pulse.2', 'cngpulse3': 'congress-pulse.3', 'cngrelay': 'congress-relay.1', 'cngpass': 'congress-relay.2', 'cnglimp': 'congress-relay.3', 'cngdrive': 'congress-drive.1',
  'cngtower': 'congress-drive.2', 'cngsprint': 'congress-drive.3', 'cngmarch': 'congress-bodies.1', 'cngwake': 'congress-bodies.2', 'cngturn': 'congress-bodies.3', 'cngdock': 'congress-dock.1',
  'cngcross': 'congress-dock.2', 'cngleave': 'congress-dock.3', 'flylaunch1': 'fighter-launch.1', 'flylaunch2': 'fighter-launch.2', 'flylaunch3': 'fighter-launch.3', 'flylaunch4': 'fighter-launch.4',
  'flypass1': 'fighter-pass.1', 'flypass2': 'fighter-pass.2', 'flypass3': 'fighter-pass.3', 'flypass4': 'fighter-pass.4', 'flyswarm1': 'fighter-swarm.1', 'flyswarm2': 'fighter-swarm.2',
  'flyswarm3': 'fighter-swarm.3', 'flyswarm4': 'fighter-swarm.4', 'flyland1': 'fighter-landing.1', 'flyland2': 'fighter-landing.2', 'flyland3': 'fighter-landing.3', 'flyland4': 'fighter-landing.4',
  'griprock': 'legs-grip.1', 'griphull': 'legs-grip.2', 'gripflesh': 'legs-grip.3', 'cutrock': 'crew-laser.1', 'cutplate': 'crew-laser.2', 'cutpack': 'crew-laser.3', 'tornpulled': 'module-torn.1',
  'torncut': 'module-torn.2', 'torneaten': 'module-torn.3', 'jsnlid': 'navy-lid-open.1', 'jsnslit': 'navy-lid-open.2', 'jsnopen': 'navy-lid-open.3', 'jsnlidshut': 'navy-lid-shut.1',
  'jsnslitshut': 'navy-lid-shut.2', 'jsnshut': 'navy-lid-shut.3', 'orderdodge': 'defense-order.1', 'orderroll': 'defense-order.2', 'orderovercharge': 'defense-order.3', 'orderbarrage': 'defense-order.4',
  'orderdecoy': 'defense-order.5', 'ordersand': 'defense-order.6', 'ordervent': 'defense-order.7', 'orderdrop': 'defense-order.8', 'orderraise': 'defense-order.9', 'orderseal': 'defense-order.10',
  'gofight': 'fight-state.1', 'goauto': 'fight-state.2', 'goflee': 'fight-state.3', 'timeruns': 'fight-state.4', 'timestops': 'fight-state.5', 'victory': 'fight-state.6', 'defeat': 'fight-state.7',
  'insight': 'fight-state.8', 'loadrail': 'gun-load.1', 'loadlaser': 'gun-load.2', 'loadspine': 'gun-load.3', 'loadbeam': 'gun-load.4', 'bounceplate': 'debris-bounce.1', 'bounceframe': 'debris-bounce.2',
  'bouncepipe': 'debris-bounce.3', 'bouncelarge': 'debris-bounce.4', 'intelreport': 'intel-desk.1', 'intelrefit': 'intel-desk.2', 'intelhunt': 'intel-desk.3', 'intellie': 'intel-desk.4',
  'tapbuild': 'screen-tap.1', 'tapresearch': 'screen-tap.2', 'tapcrew': 'screen-tap.3', 'tapfleet': 'screen-tap.4', 'tapmenu': 'screen-tap.5', 'tapflight': 'screen-tap.6', 'tapcombat': 'screen-tap.7',
  'uicpulse': 'uic-weapon.1', 'uiclance': 'uic-weapon.2', 'uicrail': 'uic-weapon.3', 'uicidle': 'uic-engine.1', 'uicburn': 'uic-engine.2', 'uicsurvey': 'uic-engine.3', 'uicbeam': 'uic-arms.1',
  'uicspine': 'uic-arms.2', 'uiccells': 'uic-arms.3', 'uicguard': 'uic-arms.4', 'uiccutter': 'uic-arms.5', 'uicjump': 'uic-drive.1', 'uicprobe': 'uic-drive.2', 'uicattention': 'uic-alarm.1',
  'uicdanger': 'uic-alarm.2', 'uicclear': 'uic-alarm.3', 'asineedle': 'asi-weapon.1', 'asicut': 'asi-weapon.2', 'asivolley': 'asi-weapon.3', 'asistrike': 'asi-weapon.4', 'asiidle': 'asi-engine.1',
  'asiturn': 'asi-engine.2', 'asinear': 'asi-engine.3', 'asioffer': 'asi-alarm.1', 'asitarget': 'asi-alarm.2', 'asiverdict': 'asi-alarm.3', 'exurail': 'railgun-fire.1', 'exuspine': 'spine-railgun.1',
  'exulaser': 'laser-beam.1', 'exubeam': 'particle-beam.1', 'exucells': 'missile-launch.2', 'jsnrail': 'railgun-fire.1', 'jsnspine': 'spine-railgun.1', 'jsnlaser': 'laser-beam.1', 'jsnbeam': 'particle-beam.1',
  'jsncells': 'missile-launch.2', 'spcrail': 'railgun-fire.1', 'spcspine': 'spine-railgun.1', 'spclaser': 'laser-beam.1', 'spcbeam': 'particle-beam.1', 'spccells': 'missile-launch.2', 'nmbrail': 'railgun-fire.1',
  'nmbspine': 'spine-railgun.1', 'nmblaser': 'laser-beam.1', 'nmbbeam': 'particle-beam.1', 'nmbcells': 'missile-launch.2', 'uiclaser': 'laser-beam.1', 'gfdrail': 'railgun-fire.1', 'gfdspine': 'spine-railgun.1',
  'gfdlaser': 'laser-beam.1', 'gfdbeam': 'particle-beam.1', 'gfdcells': 'missile-launch.2', 'mmarail': 'railgun-fire.1', 'mmaspine': 'spine-railgun.1', 'mmalaser': 'laser-beam.1', 'mmabeam': 'particle-beam.1',
  'mmacells': 'missile-launch.2', 'cngrail': 'railgun-fire.1', 'cngspine': 'spine-railgun.1', 'cnglaser': 'laser-beam.1', 'cngbeam': 'particle-beam.1', 'cngcells': 'missile-launch.2',
};
// names of older sounds that said too little (the Administrator, 2026-12-30: serious names)
const PLAIN = { 'The air goes': 'Air escapes', 'A line parts': 'Cable breaks', 'The power goes': 'Power failure', 'The shield falls': 'Shield fails', 'The keel bends': 'Hull bends under load', Strange: 'Folded space', 'Strange 2': 'Folded space 2', Dark: 'Xenoform nearby', Swarm: 'Xenoform swarm', Push: 'Engine push', Rain: 'Debris on the hull', Frost: 'Reactor goes cold', Start: 'Reactor starts', Pass: 'Ship passes a gate', Pods: 'Docking of pods', Crank: 'Manual start', Emergency: 'Emergency power', Bone: 'Bone plates', Seal: 'Silent docking seal', Cord: 'Living cable', Spring: 'Cable under tension', Spear: 'Bone spear', Dart: 'Boarding dart', Strain: 'Cable strain', 'Strain 2': 'Cable strain 2', 'Strain 3': 'Cable strain 3', Boots: 'Soldiers on board', Boot: 'Step on the hull', Fight: 'Fight on board', 'In sight': 'Enemy in sight', 'The Congress: limp': 'The Congress: relay destroyed', 'The Congress: tower': 'The Congress: Sovereign drive', 'The Congress: march': 'The Congress: bodies march', 'The Congress: wake': 'The Congress: bodies start', 'The Congress: turn': 'The Congress: bodies turn', 'The Congress: cross': 'The Congress: bodies board', 'The Congress: mouth': 'The Congress: gun port opens', 'ASI: verdict': 'ASI: decision', 'Intelligence: lie': 'Intelligence: false report' };
const NAME = /-(far|hold)$/, STILL = 'From before December 28 and still in use.';
// X: the rows of audio/pack.json. inside: true = what you hear inside your own ship. now: the old files that a new sound replaces (sound-now.js)
// Gives [{ head, note, open, rows: [{ key, name, idea, now: [[label, files]], old: [[label, files]] or null }] }]: the new sounds, then the sounds that nothing has replaced yet, then the archive. The key of a mark never changes
export function soundTable(X, inside = false, now = {}) {
  const want = inside ? 'A' : 'B', at = new Map(X.map((x) => [`${x.sound}.${x.world}.${x.version}`, x])), gone = new Set(Object.keys(now).map((f) => f.split('.')[0]));
  const find = (s, v = 1) => at.get(`${s}.${want}.${v}`) || at.get(`${s}.${inside ? 'B' : 'A'}.${v}`);
  const row = (s, late) => {
    const x = find(s), far = find(`${s}-far`), hold = find(`${s}-hold`), old = (WAS[s.slice(6)] || '').split(' ').filter(Boolean).map((o) => find(...o.split('.'))).filter(Boolean);
    return { key: `sfx-${s}-${x.world}1`, name: PLAIN[soundName(x.title)] || soundName(x.title), idea: '', now: [[late || 'Now', [x.file]], ...(hold ? [['Continuous', [hold.file]]] : []), ...(far ? [['Far away', [far.file]]] : [])], old: old.map((o, n) => [old.length > 1 ? `Older ${n + 1}` : 'Older', [o.file]]) };
  };
  const names = (g) => [...new Set(X.filter((x) => (!g || x.group === g) && x.sound.startsWith('heavy-') && !NAME.test(x.sound)).map((x) => x.sound))];
  return [...newTable(X), ...SOUNDS.flatMap(([g, head]) => { const l = names(g).filter((s) => !gone.has(s)), by = g === 'heavy' ? [...KINDS.map((q) => q[0]), 'Films: other sounds'].map((h) => [h, l.filter((s) => kindOf(s.slice(6)) === h)]) : [[head, l]]; return by.map(([h, m]) => ({ head: h, note: STILL, rows: m.map((s) => row(s)) })); }),
    { head: 'Archive: replaced sounds', note: 'The films and ships on this page no longer play these. Your marks are still on them.', rows: names().filter((s) => gone.has(s)).map((s) => row(s, 'Until December 28')) }].filter((q) => q.rows.length);
}
