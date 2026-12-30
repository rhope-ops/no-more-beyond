// It comes: the minutes from the first sign until a thing without heat is here. Pure. Used by the page of the hex and by the page of the wreck, because it can come at both places.
//   const v = new Visit({ min: 10, person }); v.choices() -> [{ id, text, note, why }]; v.act(id) -> { text, min }: one minute or none goes by. v.spend(min); v.out() -> what the log keeps
export const SIGN = 'A star goes dark, like something just passed in front of it. Then there’s a dot with no heat. It’s coming this way.', FOLDS = 2; // FOLDS: minutes until the folder is ready. A turn of the fight is one minute, see FOLD.spool in duel-law.js
export class Visit {
  constructor({ min = 10, person = [], ...o } = {}) { Object.assign(this, { min, person, jump: null, listened: false, scanned: false, hailed: false, stayed: false }, o); }
  spend(n) { const m = Math.min(n, this.min); this.min -= m; if (this.jump != null) this.jump += m; return m; }
  choices() {
    const c = (id, text, note, why = '') => ({ id, text, note, why }); return [c('jump', 'Charge the Folder Engine', `It gets you out of here. Takes ${FOLDS} minutes, and everyone will see it`, this.jump != null ? this.jump >= FOLDS ? 'It’s ready' : `Ready in ${Math.ceil(FOLDS - this.jump)} min` : this.min <= 0 ? 'Too late' : ''), c('listen', 'Listen in', '1 minute. It won’t notice', this.listened ? 'Done' : ''), c('scan', 'Scan it', '1 minute. Then it knows you’re here', this.scanned ? 'Done' : ''), c('hail', 'Try to talk to it', '1 minute. Then it knows you’re here', this.hailed ? 'Done' : ''), ...(this.person.includes('curious') ? [c('look', 'Keep every sensor on it', '2 minutes, and you learn how it moves. You’re the curious type', this.stayed ? 'Done' : this.listened ? '' : 'Listen first')] : [])];
  }
  act(id) {
    const q = this.choices().find((c) => c.id === id); if (!q || q.why || this.min <= 0) return null; const say = (n, text) => ({ min: this.spend(n), text }); switch (id) {
      case 'jump': this.jump = 0; return { min: 0, text: `The Folder Engine’s charging. Give it ${FOLDS} minutes and you can fold out of here.` };
      case 'listen': this.listened = true; return say(1, 'You listen in. No reactor, no radio, no voices. Something inside it ticks, exactly every nine seconds.');
      case 'scan': this.scanned = true; return say(1, 'The scan comes back clean, like you’d pinged a mirror. A second later something scans you back, on the exact same signal.');
      case 'hail': this.hailed = true; return say(1, 'You try every channel. Nobody picks up.');
      default: this.stayed = true; return say(2, 'It doesn’t slow down. It’s there, and then it’s somewhere else. No burn, no flare.');
    }
  }
  out() { return { min: this.min, jump: this.jump, listened: this.listened, scanned: this.scanned, stayed: this.stayed, hailed: this.hailed }; }
}
