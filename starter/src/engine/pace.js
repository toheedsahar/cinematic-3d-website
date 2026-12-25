// pace.js - keeps the page smooth. It watches how long frames take and makes the picture softer or sharper to match.
export class Pace {
  // set(share): draw at this many device pixels per CSS pixel. drop(): switch off something expensive, return false when nothing is left.
  constructor({ max, min = 0.6, set, drop }) {
    Object.assign(this, { max, min, set, drop, now: max, cap: max, sum: 0, n: 0, wait: 2, calm: 0, stuck: 0, last: 0 });
  }
  frame(ms) {
    if (ms > 220) return; // the tab was asleep
    this.sum += ms;
    if (++this.n < 40) return;
    const a = this.sum / this.n;
    this.sum = this.n = 0;
    if (this.wait-- > 0) return; // the first seconds are not typical
    if (a > 21) {
      // below about 48 pictures a second
      this.calm = 0;
      // softening did not help last time? Then it is not the pixels: drop a whole feature instead
      if (this.last && a > this.last * 0.92 && ++this.stuck > 1) {
        this.stuck = 0;
        if (this.drop()) {
          this.last = 0;
          return;
        }
      }
      this.last = a;
      if (this.now > this.min) this.change(this.now * (a > 34 ? 0.78 : 0.88));
      else this.drop();
      this.cap = Math.min(this.cap, this.now * 1.13);
    } else {
      this.last = this.stuck = 0;
      if (a < 17.5 && this.now < Math.min(this.max, this.cap) - 0.01 && ++this.calm > 5) {
        this.calm = 0;
        this.change(this.now * 1.12);
      }
    }
  }
  change(v) {
    this.now = Math.max(this.min, Math.min(this.max, v));
    this.set(this.now);
  }
}
