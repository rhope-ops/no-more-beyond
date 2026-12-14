export function createRng(seed) {
  let s = (seed >>> 0) || 1;
  const fn = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  fn.getState = () => s >>> 0;
  fn.setState = (next) => { s = (next >>> 0) || 1; };
  return fn;
}

export function createRngStreams(seed) {
  const base = (seed >>> 0) || 1;
  return {
    world: createRng((base ^ 0x9E3779B9) >>> 0),
    improv: createRng((base ^ 0x85EBCA6B) >>> 0),
    combat: createRng((base ^ 0xC2B2AE35) >>> 0),
    swarm: createRng((base ^ 0x27D4EB2F) >>> 0),
    weather: createRng((base ^ 0x165667B1) >>> 0),
    draft: createRng((base ^ 0xA24BAED5) >>> 0),
    space: createRng((base ^ 0xD1B54A35) >>> 0),
    // Phase A.5 (M2.5) named RNG streams appended after Phase A's 7 streams (R44)
    myco: createRng((base ^ 0x517CC1B7) >>> 0),
    spore: createRng((base ^ 0x7F4A7C15) >>> 0),
    plasmid: createRng((base ^ 0x94D049BB) >>> 0),
    // Phase C (M4) dedicated eclipse RNG substream (R97: leaves rng.world untouched)
    eclipse: createRng((base ^ 0xA5A5F00D) >>> 0)
  };
}

