// It comes: the minutes from the first sign until a thing without heat is here. Pure. Used by the page of the hex and by the page of the wreck, because it can come at both places.
//   const v = new Visit({ min: 10, person }); v.choices() -> [{ id, text, note, why }]; v.act(id) -> { text, min }: one minute or none goes by. v.spend(min); v.out() -> what the log keeps
export const SIGN = 'A star goes out behind a rock. Then a point without heat. It comes here.', FOLDS = 2; // FOLDS: minutes until the folder is ready. A turn of the fight is one minute, see FOLD.spool in duel-law.js
export class Visit {
  constructor({ min = 10, person = [], ...o } = {}) { Object.assign(this, { min, person, jump: null, listened: false, scanned: false, hailed: false, stayed: false }, o); }
  spend(n) { const m = Math.min(n, this.min); this.min -= m; if (this.jump != null) this.jump += m; return m; }
  choices() {
    const c = (id, text, note, why = '') => ({ id, text, note, why }); return [c('jump', 'Charge the folder', `The engine that takes you far away at once. ${FOLDS} minutes, and everybody sees it`, this.jump != null ? this.jump >= FOLDS ? 'It is ready' : `Ready in ${Math.ceil(FOLDS - this.jump)} min` : ''), c('listen', 'Listen to it', '1 minute. It does not notice', this.listened ? 'You did' : ''), c('scan', 'Scan it', '1 minute. Then it knows you', this.scanned ? 'You did' : ''), c('hail', 'Call it', '1 minute', this.hailed ? 'You did' : ''), ...(this.person.includes('curious') ? [c('look', 'Stay on it with every sensor', 'Curious. 2 minutes, and you learn how it moves', this.stayed ? 'You did' : this.listened ? '' : 'Listen first')] : [])];
  }
  act(id) {
    const q = this.choices().find((c) => c.id === id); if (!q || q.why || this.min <= 0 && id !== 'jump') return null; const say = (n, text) => ({ min: this.spend(n), text }); switch (id) {
      case 'jump': this.jump = 0; return { min: 0, text: `The folder charges. In ${FOLDS} minutes your ship can fold away from it.` };
      case 'listen': this.listened = true; return say(1, 'You listen. No reactor, no radio, no voices. Something in it turns, once every nine seconds, and it is always the same nine seconds.');
      case 'scan': this.scanned = true; return say(1, 'The scan comes back clean, as if from a polished wall. One second later something scans you, with the same wave.');
      case 'hail': this.hailed = true; return say(1, 'You call it on every channel. Nobody answers.');
      default: this.stayed = true; return say(2, 'It does not brake like a ship. It stops, and then it is somewhere else, and there is no flame between.');
    }
  }
  out() { return { min: this.min, jump: this.jump, listened: this.listened, scanned: this.scanned, stayed: this.stayed, hailed: this.hailed }; }
}
