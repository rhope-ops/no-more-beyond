// A wall that looks ahead (4 ms), for lock-ears.js: however much sounds at once, nothing goes over .89. It turns all of it down together for a moment and never bends a wave.
class Wall extends AudioWorkletProcessor {
  constructor() { super(); this.n = Math.round(sampleRate * .004); this.d = [new Float32Array(this.n), new Float32Array(this.n)]; this.need = new Float32Array(this.n).fill(1); this.i = 0; this.g = 1; this.sum = this.n; this.low = new Float32Array(this.n).fill(1); this.up = 1 - Math.exp(-1 / (sampleRate * .16)); }
  process([x], [y]) {
    const a = x[0], b = x[1] || a, [L, R] = this.d, { n } = this; for (let k = 0; k < y[0].length; k++) {
      const l = a ? a[k] : 0, r = b ? b[k] : 0, p = Math.max(Math.abs(l), Math.abs(r)); this.need[this.i] = p > .89 ? .89 / p : 1;
      let m = 1; for (let j = 0; j < n; j++) if (this.need[j] < m) m = this.need[j]; // the least of the next 4 ms, let go slowly, and then the mean of 4 ms: it is down before the peak comes
      this.g = m < this.g ? m : this.g + (m - this.g) * this.up; this.sum += this.g - this.low[this.i]; this.low[this.i] = this.g; const g = this.sum / n, o = (this.i + 1) % n, q0 = L[o], q1 = R[o]; L[this.i] = l; R[this.i] = r; this.i = o; y[0][k] = q0 * g; if (y[1]) y[1][k] = q1 * g;
    } return true;
  }
}
registerProcessor('wall', Wall);
