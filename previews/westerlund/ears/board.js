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
// The full set: 4 kinds of weapon x 3 sizes x a standard and ten makers. The files are sounds/<kind>-<maker>-<S|M|L>.mp3 (tools/music/storm_arms.py; the words are the same there).
export const SIZES = ['S', 'M', 'L'];
export const ARMS = [
  ['gun', 'Autocannons', ['Small', 'Point defence'], ['Medium', 'Main autocannon'], ['Large', 'Heavy autocannon']],
  ['rail', 'Railguns', ['Small', 'Light railgun'], ['Medium', 'Railgun'], ['Large', 'Spine gun']],
  ['missiles', 'Missiles', ['Small', 'Swarm'], ['Medium', 'Ripple'], ['Large', 'Torpedoes']],
  ['beam', 'Beams', ['Small', 'Laser'], ['Medium', 'Cutting beam'], ['Large', 'Great beam']],
];
export const MAKERS = [
  ['std', 'Standard', 'The plain weapon, as any yard would sell it.'],
  ['exu', 'Extrasolar Union', 'Four barrels fire as a bundle, and the echo is as large as a state.'],
  ['jsn', 'Jovian Systems Navy', 'A door opens, a dark dry blow, the door shuts.'],
  ['spc', 'Spacers Guild', 'Made from what there was: uneven, torn, and the frame groans.'],
  ['nmb', 'No More Beyond', 'Air is sucked in, the scream climbs, and something answers.'],
  ['uic', 'UIC', 'Exact as an instrument. Cracks run away like through clear ice.'],
  ['gfd', 'Golden Federation', 'Everything twice, like an order and its echo. Bronze rings on.'],
  ['mma', "Perdition's Reach", 'A throat opens. It roars, wet and close, and bones crack.'],
  ['cng', 'The Congress', 'Five tips, one thought. It stops as if cut with a knife.'],
  ['asi', 'ASI', 'No warning. A razor that changes its own rhythm, then the floor drops.'],
  ['xft', 'Xenoforms', 'You hear it before it happens. The rhythm is wrong, and the air bends.'],
];
export const armsOf = (kind) => MAKERS.flatMap(([m]) => SIZES.map((s) => `${kind}-${m}-${s}`));
// the arrow keys walk through one kind: three sizes across, eleven makers down. Returns the next place, or null
export function step(i, code, n = MAKERS.length * 3) { const to = { ArrowLeft: i % 3 ? i - 1 : -1, ArrowRight: i % 3 < 2 ? i + 1 : -1, ArrowUp: i - 3, ArrowDown: i + 3 }[code]; return to >= 0 && to < n ? to : null; }
// [id, title, one line, 'battle' or 'flight']; the first two are from the first round (tools/music/westerlund_storm_score.py)
export const MUSIC = [
  ['music-battle', 'Nothing Between Us', 'Drums as large as rooms, a torn bass, four low horns.', 'battle'],
  ['music-no-quarter', 'No Quarter', 'Fast and cold. A broken beat, and a bass that talks between the drums.', 'battle'],
  ['music-black-doors', 'Black Doors', 'Slow and heavy. Something very large walks, and brass answers.', 'battle'],
  ['music-teeth', 'Teeth', 'For enemies that are not human. A limping beat and a throat that speaks.', 'battle'],
  ['music-every-gun', 'Every Gun', 'The whole line fires. Horns and a choir climb over drums that never rest.', 'battle'],
  ['music-blackout-run', 'Blackout Run', 'Run dark, run fast. A synth engine that never lets go.', 'battle'],
  ['music-flight', 'Through the Dust', 'One low note that opens like light, and a slow cello.', 'flight'],
  ['music-twilight-lane', 'Twilight Lane', 'Soft plucks that echo, and one gliding voice above them.', 'flight'],
  ['music-the-long-way-down', 'The Long Way Down', 'Voices in a space without walls, and a piano that drops one note at a time.', 'flight'],
  ['music-hull-song', 'Hull Song', 'The ship hums to itself: two cellos, close and dark, and far bells.', 'flight'],
  ['music-gold-and-dust', 'Gold and Dust', 'The star comes up through the dust. Far horns over slow strings.', 'flight'],
  ['music-far-from-every-star', 'Far From Every Star', 'Almost nothing: a slow heart, one low string, a tone that bends.', 'flight'],
];
export const VERSIONS = ['today', 'A', 'B', 'C'];
// the keyboard is the board: one row for each version, one place for each moment. By the place of the key, so other keyboards work too
const ROWS = { today: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'], A: ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI'], B: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK'], C: ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma'] };
export const KEYS = new Map([...VERSIONS.flatMap((v) => ROWS[v].map((code, i) => [code, `${MOMENTS[i][0]}.${v}`])), ['Digit9', 'music-battle'], ['Digit0', 'music-flight']]);
const CAP = new Map([...KEYS].map(([code, id]) => [id, code === 'Comma' ? ',' : code.replace(/Key|Digit/, '')]));
export const cap = (id) => CAP.get(id);
export const IDS = [...new Set([...KEYS.values(), ...ARMS.flatMap(([k]) => armsOf(k)), ...MUSIC.map(([m]) => m)])];
export const fileOf = (id) => `sounds/${id}.mp3`;
// what a key press asks for: a sound, 'stop', or nothing. Not while a field has the focus, not while a key is held down, not with Ctrl or Command
export function asks(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return null;
  const t = e.target, tag = t?.tagName; if (tag === 'TEXTAREA' || (tag === 'INPUT' && t.type !== 'range' && t.type !== 'radio')) return null;
  if (e.code === 'Space' && (t?.type === 'radio' || (tag === 'BUTTON' && !t.dataset?.id && t.id !== 'stop'))) return null; // there it means: press this one (on a sound it means stop, and Enter plays)
  return e.code === 'Space' ? 'stop' : KEYS.get(e.code) ?? null;
}
// sixty bars that show the shape of a sound
export function shape(data, bars = 60) {
  const n = Math.max(1, Math.floor(data.length / bars)), out = [];
  for (let i = 0; i < bars; i++) { let m = 0; for (let k = i * n, z = Math.min(data.length, k + n); k < z; k += 4) m = Math.max(m, Math.abs(data[k])); out.push(m); }
  const top = Math.max(...out, 1e-6); return out.map((x) => x / top);
}
