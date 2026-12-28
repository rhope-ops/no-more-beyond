// What the sound board holds, and what a key means. No page and no sound in here, so that a test can read it (ears.test.mjs).
// A moment: [id, name, today's words, { version: [name, one line] }]. The files are sounds/<id>.<version>.mp3 (tools/music/westerlund_storm.py, storm_fight.py, westerlund_storm_score.py).
export const ROUND = 'storm-1';
export const MOMENTS = [
  ['gun', 'Autocannon', { A: ['Beside the barrels', 'Each round hits your chest. The barrels scream.'], B: ['Down range', 'The sky rips first. The growl comes after.'], C: ['The hull howls', 'The burst shakes the frame until it roars.'] }],
  ['rail', 'Great railgun', { A: ['Lightning', 'A snap, a sheet of sound, thunder down the barrel.'], B: ['The keel', 'It loads, it slams, and the whole ship rings.'], C: ['Held breath', 'All sound is sucked out. Then one shock.'] }],
  ['missiles', 'Missile ripple', { A: ['Hot launch', 'Each one lights beside you and tears away.'], B: ['Cold launch', 'Gas throws them out. Then the engines light.'], C: ['Howlers', 'Motors that scream like a siren made of wind.'] }],
  ['beam', 'Beam through a hull', { A: ['Plasma cutter', 'It strikes, spits, and burns through.'], B: ['Waterjet', 'A white wall of pressure. The plate sings, then gives.'], C: ['Lance', 'A furnace below, a hiss on top. Steel parts.'] }],
  ['shield', 'Shield, until it fails', { A: ['Lake of ice', 'Hits run through it as cracks. Then it breaks.'], B: ['Overloaded field', 'The hum climbs. Arcs, a bang, nothing.'], C: ['Storm wall', 'Each hit is louder. It tears, and the wind comes in.'] }],
  ['hull', 'Rounds on your hull', { A: ['Tin roof', 'Drops, a shower, a downpour on thin steel.'], B: ['Armour', 'Heavy hail on a tank. You sit in it.'], C: ['Pierced', 'Rounds punch through. Air screams out.'] }],
  ['death', 'A ship dies', { A: ['Storm', 'Pops, each louder and sooner. Then thunder rolls.'], B: ['Along the keel', 'Blasts walk through it. Then the reactor.'], C: ['Silence first', 'One blow. Its pieces rain on your hull.'] }],
  ['fight', 'The whole fight, 40 seconds', { A: ['From outside', 'Like a film, with music.'], B: ['Through your hull', 'The same fight from your seat, with music.'], C: ['No music', 'The film version without it.'] }],
];
export const MUSIC = [['music-battle', 'Battle music', 'Drums as large as rooms, a torn bass, four low horns.'], ['music-flight', 'Near flight music', 'One low note that opens like light, and a slow cello.']];
export const VERSIONS = ['today', 'A', 'B', 'C'];
// the keyboard is the board: one row for each version, one place for each moment. By the place of the key, so other keyboards work too
const ROWS = { today: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'], A: ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI'], B: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK'], C: ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma'] };
export const KEYS = new Map([...VERSIONS.flatMap((v) => ROWS[v].map((code, i) => [code, `${MOMENTS[i][0]}.${v}`])), ['Digit9', MUSIC[0][0]], ['Digit0', MUSIC[1][0]]]);
const CAP = new Map([...KEYS].map(([code, id]) => [id, code === 'Comma' ? ',' : code.replace(/Key|Digit/, '')]));
export const cap = (id) => CAP.get(id);
export const IDS = [...KEYS.values()];
export const fileOf = (id) => `sounds/${id}.mp3`;
// what a key press asks for: a sound, 'stop', or nothing. Not while a field has the focus, not while a key is held down, not with Ctrl or Command
export function asks(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return null;
  const t = e.target, tag = t?.tagName; if (tag === 'TEXTAREA' || (tag === 'INPUT' && t.type !== 'range' && t.type !== 'radio')) return null;
  if (e.code === 'Space' && t?.type === 'radio') return null; // there it means: pick this one
  return e.code === 'Space' ? 'stop' : KEYS.get(e.code) ?? null;
}
// sixty bars that show the shape of a sound
export function shape(data, bars = 60) {
  const n = Math.max(1, Math.floor(data.length / bars)), out = [];
  for (let i = 0; i < bars; i++) { let m = 0; for (let k = i * n, z = Math.min(data.length, k + n); k < z; k += 4) m = Math.max(m, Math.abs(data[k])); out.push(m); }
  const top = Math.max(...out, 1e-6); return out.map((x) => x / top);
}
