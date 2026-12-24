// Which acts of the player a leader can judge. Small on purpose: the page reads it without the world. How they are judged: foresee.js
// the acts that somebody can judge. news: a report, that they may know already. then: what must come first. end: what the mission says when it is done
export const ACTS = {
  trade: { buy: {}, sell: {}, ship: {} }, supply: { unload: {}, help: {} }, research: { bring: {} }, yard: { hand: {}, trade: {}, sell: {} },
  me: { attack: {}, fight: {}, rob: {}, leave: {}, talk: {}, help: { who: true } },
  quests: { take: { end: true, if: 'when it is done' }, drop: {}, do: {} }, run: { give: {} },
  leaders: { report: { news: 'to' }, sell: { news: 'to' }, give: { news: 'to' }, part: {}, gift: {}, repay: {}, supply: {}, back: {}, expose: {}, incite: {}, take: {}, leave: {} },
  crew: { free: {}, answer: {} }, rescue: { answer: {}, repay: {}, abandon: {}, silent: {}, refuse: {} }, salvage: { bodies: {}, back: {}, board: {}, cut: {}, cast: {} },
  life: { share: { news: 'faction', small: true } }, rivals: { answer: {} }, holdings: { flag: {}, answer: {} },
  kilo: { bring: {}, invest: {}, sabotage: {}, steal: {}, sell: {}, hijack: {}, claim: {} }, pirates: { inform: {}, ransom: {}, amnesty: {}, dispose: {}, den: {}, take: {}, trade: {} },
};
export const judged = (system, act) => !!(Object.hasOwn(ACTS, system) && Object.hasOwn(ACTS[system], act));
