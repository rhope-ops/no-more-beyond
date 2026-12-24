// Pure rules for rivals who remember: deeds -> feelings -> scenes -> choices.
// Plan: docs/tasks/westerlund-rivals.md. No drawing, no Math.random, no Date. Every number is a sample.
export const RIVAL = { max: 12, gapDays: 20, firstDays: 15, dropDays: 365, nearHex: 3, maxPast: 6, maxLog: 20, payCost: 1000 };
export const TRAITS = ['kind', 'honest', 'proud', 'cold', 'bold', 'careful', 'greedy', 'loyal'];
export const DEED_FEEL = {
  spared:  { debt: 2, grudge: 0, respect: 1, verb: 'spared me' },
  beat:    { debt: 0, grudge: 2, respect: 1, verb: 'broke my ship' },
  robbed:  { debt: 0, grudge: 2, respect: 0, verb: 'robbed me' },
  rescued: { debt: 3, grudge: 0, respect: 0, verb: 'pulled us from the dark' },
  passed:  { debt: 0, grudge: 2, respect: -1, verb: 'left my call unanswered' },
  lied:    { debt: 0, grudge: 1, respect: 0, verb: 'lied to me' },
  paid:    { debt: 1, grudge: 0, respect: 1, verb: 'kept your word' },
  former:  { debt: 0, grudge: 1, respect: 1, verb: 'parted ways with my crew' },
};
export const SCENES = {
  debt: [
    { kind: 'warn', line: 'A warning on your route: someone waits ahead.', choices: ['take', 'more', 'friend'] },
    { kind: 'distract', line: 'I will draw a hunter away from you.', choices: ['take', 'more', 'friend'] },
    { kind: 'sell', line: 'I have cargo nobody else will sell you.', choices: ['take', 'more', 'friend'] },
    { kind: 'gift', line: 'Take this from my hold. We are closer to even.', choices: ['take', 'more', 'friend'] },
  ],
  grudge: [
    { kind: 'ambush', line: 'I waited here for your drive signature.', choices: ['fight', 'pay', 'sorry'] },
    { kind: 'report', line: 'The local law will hear what you did.', choices: ['fight', 'pay', 'sorry'] },
    { kind: 'spoil', line: 'I spoiled your standing at this port.', choices: ['fight', 'pay', 'sorry'] },
    { kind: 'duel', line: 'One ship against one. Settle it.', choices: ['fight', 'pay', 'sorry'] },
  ],
  respect: [
    { kind: 'job', line: 'I have a job worthy of your hull.', choices: ['hire', 'share', 'refuse'] },
    { kind: 'news', line: 'Let us trade what we have seen out there.', choices: ['hire', 'share', 'refuse'] },
    { kind: 'serve', line: 'I would rather fly beside you than against you.', choices: ['hire', 'share', 'refuse'] },
  ],
  even: [
    { kind: 'even', line: 'We are even after this.', choices: ['end', 'friend'] },
  ],
};
const NAMES_A = ['Mara', 'Toma', 'Dax', 'Reni', 'Sola', 'Vek', 'Oren', 'Kael', 'Nila', 'Bram'];
const NAMES_B = ['Voss', 'Hald', 'Kerr', 'Morn', 'Sane', 'Lusk', 'Tarn', 'Brin', 'Cale', 'Dorn'];
export const nameFor = (r) => `${NAMES_A[Math.floor(r() * NAMES_A.length)]} ${NAMES_B[Math.floor(r() * NAMES_B.length)]}`;
export const pickTraits = (r) => {
  const a = TRAITS[Math.floor(r() * TRAITS.length)];
  let b = TRAITS[Math.floor(r() * TRAITS.length)];
  if (b === a) b = TRAITS[(TRAITS.indexOf(a) + 1) % TRAITS.length];
  return [a, b];
};
export function applyDeed(rival, what, day, at) {
  const d = DEED_FEEL[what]; if (!d) return rival;
  const T = rival.traits || [];
  const cold = T.includes('cold');
  const debtMul = cold ? 0 : (T.includes('kind') || T.includes('honest') ? 2 : 1);
  const grudgeMul = cold ? 0 : (T.includes('proud') ? 2 : 1);
  rival.feel.debt += d.debt * debtMul;
  rival.feel.grudge += d.grudge * grudgeMul;
  rival.feel.respect += d.respect + (what === 'lied' && T.includes('bold') ? 1 : 0);
  rival.past.unshift({ day, what, at: at || 'open space' });
  if (rival.past.length > RIVAL.maxPast) rival.past.length = RIVAL.maxPast;
  rival.last = day;
  return rival;
}
export function moodOf(feel) {
  const d = feel?.debt || 0, g = feel?.grudge || 0, r = feel?.respect || 0;
  if (d > 0 && g > 0 && Math.abs(d - g) <= 1) return 'even';
  if (g >= d && g > 0) return 'grudge';
  if (d > 0) return 'debt';
  if (r > 0) return 'respect';
  return null;
}
export function wordOf(feel) {
  const m = moodOf(feel);
  if (m === 'debt') return 'owes you';
  if (m === 'grudge') return 'holds a grudge';
  if (m === 'respect') return 'respects you';
  if (m === 'even') return 'mixed';
  return 'watches you';
}
export function whySentence(rival, placeName) {
  const p = rival.past?.[0];
  if (!p) return `You crossed paths with ${rival.name}.`;
  const verb = DEED_FEEL[p.what]?.verb || 'met me';
  const where = placeName || p.at || 'open space';
  return `You ${verb} at ${where} on day ${p.day}.`;
}
export const skillMod = (rival) => Math.max(-.1, Math.min(.1, ((rival.level || 0) * .025) - ((rival.scar || 0) * .03)));
export const feelingPower = (r) => Math.abs(r.feel.debt) + Math.abs(r.feel.grudge) + Math.abs(r.feel.respect);
export function pickScene(rival, r) {
  const m = moodOf(rival.feel);
  if (!m) return null;
  const list = SCENES[m];
  const tpl = list[Math.floor(r() * list.length)];
  return { mood: m, ...tpl };
}
