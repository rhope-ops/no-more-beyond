// Names of the sounds in the Sounds tab. Short names from the files become words: 'cng shot, heavy' is 'The Congress: shot', 'map c2, heavy' is 'System map, version Cold Frontier 2'
const WHO = { exu: 'Union', jsn: 'Jovian Navy', spc: 'Spacers Guild', nmb: 'No More Beyond', uic: 'UIC', gfd: 'Golden Federation', mma: 'The Reach', cng: 'The Congress', asi: 'ASI', fly: 'Fighters', bounce: 'Debris hits', order: 'Order', torn: 'Ship torn apart', load: 'Gun loads', tap: 'Screen touch', grip: 'Grip on', go: 'Choice', intel: 'Intelligence' };
const FILM = { hub: 'Ship Hub', hex: 'Hex grid', map: 'System map', dock: 'Station dock', sky: 'Sky', planets: 'Planets and moons', wild: 'Endless space' }, WAY = { c: 'Cold Frontier', l: 'Line of Battle', a: 'The Aberrant' };
const BED = { con: 'Console', cab: 'Cabin of a ship', far: 'Far space' };
const OWN = { auto: 'Autocannon', back: 'Shield comes back', bend: 'Hull bends', mlaser: 'Mining laser', gpull: 'Gravity pull', gcharge: 'Gravity weapon charges', heat: 'Heat lance', heatx: 'Heat lance, no hit', gpullx: 'Gravity pull on a large hull', over: 'Shield overcharged', first: 'First power', take: 'Module is taken', cold: 'Missile, cold launch', takeoffx: 'Part removed', xeno: 'Xenoform attack', xtake: 'Xenoforms take a piece', foldup: 'Folder engine starts', foldfail: 'Folder engine fails', fieldup: 'Field starts', beamup: 'Beam starts', gatehum: 'Gate hums', gateopen: 'Gate opens', gateshut: 'Gate shuts', bonecut: 'Bone cuts the hull', scalehit: 'Scale shield is hit', scaleout: 'Scale shield fails', scales: 'Scale shield', worldhit: 'A rock hits a world', knockx: 'Knock on the hull', mendx: 'Repair', falseecho: 'False echo', handcut: 'Hand cutter', hatchturn: 'Hatch turns', cutter: 'Cutter', breach: 'Hull breach', bendrock: 'Rock bends' };
const cap = (s) => s[0].toUpperCase() + s.slice(1);
export function soundName(title) {
  const bed = / \(bed\)$/.test(title), far = /, far away/.test(title), steady = /, steady/.test(title), n = title.replace(/ \(bed\)$/, '').replace(/, (far away|steady|heavy)/g, ''), end = (far ? ', far away' : '') + (bed || steady ? ', continuous' : '');
  let m = n.match(/^([a-z]+) ([cla])(\d)$/); if (m && FILM[m[1]]) return `${FILM[m[1]]}, version ${WAY[m[2]]} ${m[3]}${end}`;
  m = n.match(/^(con|cab|far)([cla])$/); if (m) return `${BED[m[1]]}, ${WAY[m[2]]}${end}`;
  m = n.match(/^([A-Za-z]+):? (.+)$/); if (m && WHO[m[1].toLowerCase()] && (m[1] === m[1].toLowerCase() || n.includes(':')) ) return `${WHO[m[1].toLowerCase()]}: ${m[2].replace(/(\D)(\d)$/, '$1 $2')}${end}`;
  m = n.match(/^([a-z]+?)(\d?)$/); if (m && OWN[m[1]]) return OWN[m[1]] + (m[2] ? ` ${m[2]}` : '') + end;
  return cap(n.replace(/([a-z])(\d)$/, '$1 $2')) + end;
}
