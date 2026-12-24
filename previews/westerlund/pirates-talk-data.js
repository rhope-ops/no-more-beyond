// Numbers and words of a talk with pirates (pirates-talk.js). Data only. Every number is a sample. Plan: docs/tasks/westerlund-pirates-meeting.md
export const REST = 15;                          // days until the same group asks again
export const SHARE = [.08, .25];                 // what they ask for, as a share of what they think is there
export const PURSE = [30000, 90000, 300000, 0];  // cr that they expect on a ship of this size. They cannot see an account
export const LEAST = 400, LOW = 2;               // cr and kg of nevenite under which a demand makes no sense
export const FUEL = .2;                          // chance that they want nevenite, when the player has more than the way to a port needs
export const HAGGLE = { rounds: 2, chance: .45, skill: .25, known: .08, greed: .3, again: .2, less: .75, more: 1.25 };
export const BLUFF = { facts: .8, none: .2, careful: .12, bold: -.12, skill: .1, deaf: .25, poor: .4, grow: 1.5, shots: .15 }; // poor: share of the demand that is left when they believe that the ship is empty. shots: chance that a lie that they see ends the talk
export const RUN = { base: .64, size: .1, load: .5, wear: .5, theirs: .45, cover: .25, more: .04, skill: .05, caught: .72, grow: 1.25, fuel: .35 }; // caught: chance that they talk again when they have caught the player. fuel: share of the nevenite of a full jump. load counts more than its mass does: a sample, not a law
export const REFUSE = { attack: .6, dare: 1, cold: .2 };
export const NEAR = 12;                          // hexes in which a fleet or a station counts as near
export const FAKE = { chance: .8, sign: .7, wrong: .1 }; // a weak ship that asks as if it were strong; how often a good sensor crew sees it; how often it is wrong about an honest one
export const AT = { talk: 14500, theirs: 10000, caught: 8000 }; // m between the ships when a fight starts: the player opens it, they open it, they have caught the player
export const CLAIMS = {
  fleet: { say: 'Friends of ours are close. They hear every word.', fact: 'friends' },
  flag: { say: 'This ship flies for its faction. Look at who is near.', fact: 'flag' },
  empty: { say: 'The hold is empty. There is nothing for you here.', fact: 'empty' },
};
export const WORDS = {
  goods: 'Cut your drive. We take {kg} tonnes of your {good}, and you fly on.', fuel: 'Cut your drive. We need {kg} kilograms of your nevenite. You keep enough for a port.', credits: 'Cut your drive. {cr} credits, and we never met.', nothing: 'They look at your ship for a long time, and fly on.',
  less: 'All right. A little less. Do not try it again.', more: 'We are not at a market. Now it is more.', believed: 'They turn away without a word.', cheap: 'Then we take a little money for the way.', lie: 'They do not believe you. Now it costs more.', liar: 'They do not believe you, and they are tired of talk. They fire.', away: 'You are gone before their drives are warm.', caught: 'They stay behind you. The next offer is worse.', shots: 'They fire.', go: 'They wait. Then they go.', paid: 'They take it and go. Nobody fires.',
  sign: 'Your sensor crew has a doubt: this ship is weaker than it says.', fine: 'Your sensor crew sees nothing strange.',
};
export const ODDS = [[.2, 'hardly'], [.4, 'perhaps'], [.6, 'as likely as not'], [.8, 'probably'], [Infinity, 'almost surely']];
