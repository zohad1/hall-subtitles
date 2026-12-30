/** What a browser has to do for the listeners. */
export interface Ears {
  start(id: number): void;
  /** Asks for the last words. `ended` has to be called afterwards. */
  stop(id: number): void;
  /** The whole text of the listener whose turn it is. */
  text(id: number, text: string, at: number): void;
}

/** After this time the next pause is a good moment for a change. */
const TIRED = 15;
/** Chrome goes silent after 40 to 55 seconds, without saying so. */
const OLD = 28;
/** For so long two of them listen at the same time. */
const COMMON = 3;
/** Somebody speaks, and no word has come for so long: this one does not hear any more. */
const DEAF = 4;

interface Listener {
  id: number;
  since: number;
  text: string;
  stopped?: number;
}

/**
 * A speech recognition does not last. So listeners take turns: before one gets old, the next one
 * begins, and for some seconds both listen. No word falls into a gap.
 */
export class Turns {
  readonly #ears: Ears;
  /** Some browsers allow only one listener. Then there is a small gap instead. */
  readonly #alone: boolean;
  #now: Listener | undefined;
  #next: Listener | undefined;
  #id = 0;
  #spoken = 0;
  /** The one whose turn it is does not hear any more. */
  #deaf = false;
  #last = 0;
  #waitUntil = 0;
  #failures = 0;

  constructor(ears: Ears, alone = false) {
    this.#ears = ears;
    this.#alone = alone;
  }

  /** To be called some times each second. `quiet` is for how many seconds nobody has spoken. */
  tick(at: number, quiet: number): void {
    const passed = Math.min(1, at - this.#last);
    this.#last = at;
    if (quiet === 0) this.#spoken += passed;
    const now = this.#now;
    if (!now) {
      if (at >= this.#waitUntil) this.#now = this.#begin(at);
      return;
    }
    if (now.stopped !== undefined) {
      if (at - now.stopped > 1.5) this.ended(now.id, at);
      return;
    }
    const age = at - now.since;
    if (this.#spoken > DEAF) this.#deaf = true;
    const deaf = this.#deaf;
    if (this.#next) {
      const common = at - this.#next.since;
      // One that hears nothing is replaced as soon as the next one hears something.
      if (common >= COMMON || (deaf && this.#next.text)) this.#stop(now, at);
    } else if (deaf || age > OLD || (age > TIRED && quiet > 0.3)) {
      if (this.#alone) this.#stop(now, at);
      else this.#next = this.#begin(at);
      this.#spoken = 0;
    }
  }

  heard(id: number, text: string, at: number): void {
    const one = [this.#now, this.#next].find((listener) => listener?.id === id);
    if (!one || one.text === text) return;
    one.text = text;
    this.#failures = 0;
    if (one !== this.#now) return;
    this.#spoken = 0;
    this.#deaf = false;
    this.#ears.text(id, text, at);
  }

  /** A listener is gone, because it was asked to or by itself. */
  ended(id: number, at: number): void {
    if (this.#next?.id === id) this.#next = undefined;
    if (this.#now?.id !== id) return;
    const { since, text } = this.#now;
    this.#now = this.#next;
    this.#next = undefined;
    this.#deaf = false;
    if (this.#now) {
      this.#spoken = 0;
      if (this.#now.text) this.#ears.text(this.#now.id, this.#now.text, at);
      return;
    }
    // Without internet it would end and begin a hundred times each second.
    if (!text && at - since < 2) {
      this.#failures++;
      this.#waitUntil = at + Math.min(8, 0.25 * 2 ** this.#failures);
    } else this.#now = this.#begin(at);
  }

  /** True if it tries again and again without success. */
  get inTrouble(): boolean {
    return this.#failures >= 3;
  }

  #begin(at: number): Listener {
    const id = this.#id++;
    this.#ears.start(id);
    return { id, since: at, text: '' };
  }

  #stop(listener: Listener, at: number) {
    listener.stopped = at;
    this.#ears.stop(listener.id);
  }
}
