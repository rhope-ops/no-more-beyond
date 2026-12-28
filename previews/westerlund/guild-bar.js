// The bar of Market Street: who sits there, what they say, and what your answers change. Pure. Plan: docs/plans/2026-12-28-westerlund-bar.md
//   const b = new Bar(visit);   b.hears(id) -> { says: [[name, text]], asks: [{ id, text, sub, off }] }   b.answer(id, ask) -> ok   b.turn(id)      somebody turns to this person anew
// What the answers leave behind stands in visit.bar and is met again elsewhere: visit.bill() (a night crew of your own), visit.rank() (a guide), the crew hall and the office
// feel: -1, 0 or 1 for a leader. When a real crew comes here, each step is 4 of 100 in loyal.js
import { HANDS } from './guild-data.js'; import { FAVOR, HELP } from './guild-port.js'; import { num } from './ff-kit.js';
// pin: the id for people.js and traits.js that gives this name and these traits (picked by hand; a test compares them)
export const FOLK = {
  tamune: { name: 'Tamune Sternow', job: 'your gunnery chief', home: 'exu', pin: 23, traits: ['proud'] },
  brenwyn: { name: 'Brenwyn Lowby', job: 'runs your damage control', home: 'exu', pin: 7, traits: ['careful', 'stubborn'] },
  raein: { name: 'Raein Tacklock', job: 'looks for a ship' },
  koa: { name: 'Koa Cablelock', job: 'keeps to the dark corner', home: 'spc', pin: 24 },
};
export const SECTION = { guns: ['Tamune’s gunners', 'bow guns'], rads: ['Brenwyn’s people', 'radiators'] };
const RAEIN = HANDS.find((h) => h.id === 'raein'), cr = (n) => `${num(n)} credits`;

export class Bar {
  constructor(visit) { this.G = visit; this.step = {}; this.last = {}; this.met = {}; }
  get b() { return this.G.bar; }
  // who is in the room
  here() { return Object.keys(FOLK).filter((id) => id !== 'koa' || !['aboard', 'gone'].includes(this.b.koa)); }
  // a new look at somebody: what was said a moment ago is over, what is still open stays open
  turn(id) { this.last[id] = null; this.met[id] = (this.met[id] || 0) + 1; }
  // the small line under a name
  job(id) { return id === 'raein' && this.G.hired.includes('raein') ? 'comes with you' : id === 'koa' && !this.step.koa ? 'has looked at you twice' : FOLK[id].job; }
  hears(id) { const l = this.last[id], q = this[id](); return { says: l || q.says, asks: q.asks || [] }; }
  answer(id, ask) {
    const q = this[id]().asks?.find((x) => x.id === ask); if (!q || q.off) return false; const r = this.done(ask); if (!r) return false; this.last[id] = r; return true;
  }
  // a night crew of your own can work on this place
  can(place) { return !this.b.team && this.G.place(place).hurt > 0; }
  offer(place, skip) { const p = this.G.bill(place).cr; return [{ id: `send|${place}`, text: 'Send them over to the yard', sub: `the ${SECTION[place][1]} cost ${cr(Math.round(p * HELP / 10) * 10)}, not ${num(p)}. Only one crew can go` }, { id: skip, text: 'No, let them sleep' }]; }

  // ---- the gunnery chief. They held fire because you said so, and the radiator burned
  tamune() {
    const { b, G } = this, me = 'Tamune', s = this.step.tamune, own = [{ id: 'wrong', text: '“That was my call, and I got it wrong.”' }, { id: 'right', text: '“It was the right call. I’d make it again.”' }];
    if (!b.truth) return s === 'saw' ? { says: [[me, 'So. Was I wrong to wait?']], asks: own } : { says: [[me, this.met.tamune > 1 ? 'So? Say something.' : `There you are. I had a shot. In that fight, I had a clean shot at them for nine seconds, and you said hold fire. So I held. And they burned half our radiators off.${G.place('rads').hurt ? '' : ' I know you’ve had them fixed. I don’t care.'}`]], asks: [...own, { id: 'saw', text: '“What did you see out there?”' }] };
    if (b.truth === 'right') return { says: [[me, 'Not now, captain.']] };
    if (!this.step.guns) return this.can('guns') ? { says: [[me, 'My people would still go over and help with the bow guns. Tonight, I mean.']], asks: this.offer('guns', 'sleep|guns') } : { says: [[me, b.team === 'rads' ? 'Brenwyn’s people got the yard? Damn. Mine wanted it.' : 'This stuff’s awful. You want one?']] };
    return { says: [[me, b.koa === 'aboard' && this.step.told ? 'You took that one from the corner with us? Good. I’ve got questions about that third ship.' : b.team === 'guns' ? 'They’re in the yard, shouting at the Castellanes. They’re having a great time.' : 'They’re asleep. All of them. I checked.']] };
  }
  // ---- damage control, and somebody who does the same job
  brenwyn() {
    const { b, G } = this, me = 'Brenwyn', free = G.beds() > 0, bed = 'you have no free bed', s = this.step.brenwyn;
    if (!b.raein) {
      const ask = [...(s === 'no' ? [] : [{ id: 'under', text: '“Raein could work for you.”', sub: free ? `${cr(RAEIN.fee)} now, and one bed` : bed, off: !free || G.credits < RAEIN.fee }]), { id: 'lead', text: '“I want Raein to run damage control.”', sub: free ? 'Raein asks no fee for that. One bed' : bed, off: !free }, { id: 'none', text: '“I’ve got you. I don’t need two.”' }];
      return { says: [[me, s === 'no' ? 'So does Raein stay or go?' : `${b.truth === 'wrong' ? 'The gunners say you told them it was your mistake. I wish you’d told me first, because now my people are asking me about it. Anyway. ' : ''}This is Raein Tacklock, who does what I do. Raein’s last two ships burned, and everybody got off them alive, both times. So, yes, Raein’s good. I’m only saying it because you’d find out anyway.`]], asks: ask };
    }
    if (b.raein === 'lead') return { says: [[me, 'You’d have to ask Raein about that, captain. I don’t run it any more.']] };
    if (!this.step.rads) { if (this.can('rads')) return { says: [[me, 'And there’s the radiators. I don’t like us sitting here with the radiators like that. If my people help tonight, it’ll be cheaper, and I’ll know it’s been done right.']], asks: this.offer('rads', 'sleep|rads') }; if (b.team === 'guns') return { says: [[me, 'So the gunners got the yard. The radiators are still bad, captain. I did say.']] }; }
    return { says: [[me, b.team === 'rads' ? 'They’re in the yard. I’ll go over in an hour and look at the welds myself.' : b.raein === 'under' ? 'It’s going fine with Raein. We’ve made a list of everything that’s wrong with the ship. It’s long.' : 'Nothing new from me. The third pump’s still loud, but you know about that one.']] };
  }
  raein() { const r = this.b.raein; return { says: [['Raein', r === 'under' ? 'I start in the morning, captain. Thank you.' : r === 'lead' ? 'I’ll talk to Brenwyn, captain. I’d be angry too.' : r === 'none' ? 'That’s all right. The Vargas usually have something for me.' : 'I’d like to come, captain. But it’s Brenwyn’s section. I think you two should talk first.']] }; }
  // ---- the stranger. The Guild has no prison: it stops opening doors
  koa() {
    const { b, G } = this, me = 'Koa', free = G.beds() > 0;
    if (b.koa) return { says: [[me, 'Please. People are looking.']] };
    if (!this.step.koa) return { says: [[me, `${G.job ? 'You took that job, right? The ship that’s adrift, Half Share? Okay. Okay, listen.' : 'You’ve got a ship, right? They’re going to ask you to help one that’s adrift. Half Share. In the office, they’ll ask you.'} Don’t go in the way they tell you. ${G.told ? 'You know there’s somebody else out there? They’re waiting for you. That’s all it is, it’s a trap.' : 'It’s a trap, somebody’s sitting there waiting.'}`]], asks: [{ id: 'how', text: '“How do you know about that?”' }] };
    return { says: [[me, 'That’s all I know. I swear. What are you going to do?']], asks: [{ id: 'take', text: '“Come with us, and show me the way in.”', sub: free ? 'one bed' : 'you have no free bed', off: !free }, { id: 'tell', text: 'Tell the Hallorans who’s sitting here', sub: 'they’d owe you a favor, and throw Koa off the station' }, { id: 'quiet', text: '“I never saw you.”' }] };
  }

  // ---- what an answer does, and what people say to it at once
  done(ask) {
    const { b, G } = this, T = (t) => [['Tamune', t]], B = (t) => [['Brenwyn', t]], K = (t) => [['Koa', t]], [what, place] = ask.split('|');
    switch (what) {
      case 'saw': this.step.tamune = 'saw'; this.step.told = true; return T('Two of them shooting, and one more that wasn’t. It just sat there with its engines cold. I think it was waiting to see who’d come and help us. It’s in my report. You didn’t read it, did you? So. Was I wrong to wait?');
      case 'wrong': b.truth = 'wrong'; b.feel.tamune = 1; return T(`Oh. I thought you’d argue. All right. I’m telling my people that, because they think it’s their fault.${this.can('guns') ? ' And let them do something tonight. Let them help with the bow guns in the yard. It’ll be cheaper for you, too.' : ''}`);
      case 'right': b.truth = 'right'; b.feel.tamune = -1; return T('You’d do it again. Great. No, that’s great, captain. Good to know.');
      case 'send': b.team = place; this.step[place] = true; return place === 'guns' ? T('Good. I’ll go and get them. You stay here, they’ll want to complain about you.') : B('Thank you. I’ll tell them to start with the left one, that’s the worse one.');
      case 'sleep': this.step[place] = true; return place === 'guns' ? T('Fine by me. They look terrible.') : B('All right. They are tired, I’ll give you that. But don’t leave the radiators too long.');
      case 'under': if (b.truth === 'wrong') { this.step.brenwyn = 'no'; return B('No, I’m sorry, captain. My people are nervous enough after what you told the gunners. I can’t put somebody new in front of them now. So does Raein stay or go?'); } if (!G.hire('raein').ok) return null; b.raein = 'under'; b.feel.brenwyn = 1; return [...B('Oh. Yes, I could use the help, to be honest. The third pump’s been loud since spring, we can start there.'), ['Raein', 'Loud how? Never mind, I’ll have a look.']];
      case 'lead': if (!G.hire('raein', false, 0).ok) return null; b.raein = 'lead'; b.feel.brenwyn = -1; return [...B('You want… I’ve done this for you for six years, captain. I don’t know what to say.'), ['Raein', 'I didn’t ask for that. I want you to know that, Brenwyn.']];
      case 'none': b.raein = 'none'; b.feel.brenwyn = 1; return B('Good. I mean, I’m sorry for Raein. But good.');
      case 'how': this.step.koa = 'how'; return K('I was on the ship that does it. They leave the radio, so people can call for help, and then they wait for whoever comes. I got off nine days ago. I never hurt anybody, okay? But if the Guild finds out, that’s it, nobody here’ll even sell me food.');
      case 'take': b.koa = 'aboard'; G.crew++; return K('Really? Okay. Okay. I’ve only got a bag. Which berth? No, I know which berth.');
      case 'tell': b.koa = 'gone'; G.tab.Halloran += FAVOR; return K('No, wait. Wait, please, I only told you because… Please don’t.');
      case 'quiet': b.koa = 'quiet'; return K('Okay. Thank you. Just don’t use the main lane, okay?');
      default: return null;
    }
  }
  // what the office says about the one mission because of Koa
  static office(G) { const k = G.bar.koa; return k === 'aboard' ? `Koa: “They only watch the main lane. If we come in from below with the engines off, they won’t see us. I don’t think they’ll see us.”` : k === 'gone' ? 'Maud Halloran: “Your friend’s off the station. We don’t want people like that here, so we owe you one. But I don’t believe that about a trap. Koa would’ve said anything.”' : k === 'quiet' ? 'Koa in the bar says it’s a trap, and that you should stay off the main lane.' : ''; }
}
