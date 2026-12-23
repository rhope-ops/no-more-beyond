// The small fights of the choice screen, away from the thread that draws. in: { id, ships, seed, n, skill, at: where the fight on the screen starts }. out: { how, row } for each fight that ends (play-choice.js)
import { trial, turns } from './play-choice.js';
onmessage = ({ data: { id, ships, seed, n, skill, at } }) => { for (let i = 0; i < n; i++) for (const how of ['auto', 'flee']) postMessage({ how, row: turns(trial(id, ships, how, { seed: seed + i * 13, at, ...(skill && { skill }) })) }); postMessage({ end: true }); };
