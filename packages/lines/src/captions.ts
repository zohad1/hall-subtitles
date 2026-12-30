import { overlap } from './overlap.ts';
import { likeness, textOf, wordsOf } from './words.ts';

export interface Line {
  id: number;
  text: string;
  /** False while words may still change. */
  done: boolean;
  /** Seconds since the start. */
  from: number;
  to: number;
}

/** So long after a pause began, all words before it have arrived. Measured: 0.5 to 0.8 seconds. */
const ARRIVES = 0.9;
/** A pause between sentences. Shorter ones are commas. */
const LONG = 0.55;
const SHORT = 0.25;
/** From here on, a comma is enough to end a line, and from there on nothing is needed. */
const ENOUGH = 12;
const TOO_MANY = 22;
/** Words that have been there so long do not change any more. */
const SETTLED = 1.2;
/** A line with fewer words is held back, in the hope that it goes on. */
const FEW = 3;
/** So long a strange text has to stay until it is taken seriously. */
const MOMENT = 0.6;
/** After this, nobody is going on. */
const SILENCE = 2.2;

interface Heard {
  word: string;
  at: number;
}

/**
 * Makes calm lines out of what a speech recognition says. It gives whole texts that change all the
 * time, without full stops. A line that is done never changes again, because people have read it.
 */
export class Captions {
  /** Everything that is in lines that are done, to find the place in a text that has changed. */
  #written: string[] = [];
  #open: Heard[] = [];
  /** Words from the listener before this one that the new one did not hear. */
  #kept: Heard[] = [];
  #session: number | undefined;
  #text: readonly string[] = [];
  #textAt = 0;
  /** A text that does not go on where the last one was. */
  #odd: { since: number; words: readonly string[] } | undefined;
  /** How many of the words of this listener are used up. */
  #used = 0;
  #joined = true;
  #id = 0;
  #from: number | undefined;
  /** True if two listeners hear the same seconds when they change. */
  readonly #isCommon: boolean;
  #pauses: { from: number; length: number }[] = [];

  constructor(isCommon = true) {
    this.#isCommon = isCommon;
  }

  /** The whole text that this listener has so far. */
  hear(session: number, text: string, at: number): void {
    const words = wordsOf(text);
    if (session !== this.#session) {
      if (this.#session !== undefined && session < this.#session) return;
      if (words.length === 0) return;
      const isFirst = this.#session === undefined || !this.#isCommon;
      this.#session = session;
      this.#begin(words, at, !isFirst);
    } else if (this.#goesOn(words, at)) this.#odd = undefined;
    else {
      // Chrome sometimes shows only the end of its text for a moment. And sometimes it has
      // forgotten the beginning for good, but we have not.
      this.#odd = { since: this.#odd?.since ?? at, words };
      this.#settle(at);
      return;
    }
    this.#read(words, at);
  }

  #settle(at: number) {
    if (!this.#odd || at - this.#odd.since < MOMENT) return;
    const { words } = this.#odd;
    this.#begin(words, at, true);
    this.#read(words, at);
  }

  /** Is this still the same text, perhaps longer or with some other words? */
  #goesOn(words: readonly string[], at: number): boolean {
    const before = this.#text;
    if (before.length < 3 && at - this.#textAt < 1) return true;
    // Everything up to here is used, so the last words tell more than the first ones.
    if (this.#used > 2 && this.#isPlace(words)) return true;
    const n = Math.min(6, before.length, words.length);
    let alike = 0;
    for (let i = 0; i < n; i++) if (likeness(before[i] as string, words[i] as string)) alike++;
    return n > 0 && alike >= n / 2;
  }

  /** From here on it is another text. What was open stays. */
  #begin(words: readonly string[], at: number, isRepeating: boolean) {
    this.#odd = undefined;
    this.#used = 0;
    this.#kept = [...this.#open];
    this.#joined = !isRepeating;
    // The old text ends in the middle of a word: "ton" and then "tonight".
    const last = this.#kept.at(-1);
    const first = words[0] ?? '';
    const isPart = last && last.word.length > 1 && first.length > last.word.length;
    if (isRepeating && isPart && at - last.at < 2 && first.startsWith(last.word)) this.#kept.pop();
  }

  #read(words: readonly string[], at: number) {
    if (!this.#joined) {
      // Listeners take turns with some seconds in common. The new one repeats the old one.
      const before = [...this.#written, ...this.#kept.map(({ word }) => word)];
      this.#used = overlap(before, words);
      // With so many new words, the place where they join is certain.
      if (words.length > 10) this.#joined = true;
    } else if (this.#used > 0) {
      this.#used = this.#place(words);
    }
    const fresh = words.slice(this.#used);
    const old = this.#open.slice(this.#kept.length);
    this.#open = [
      ...this.#kept,
      // A word that is still the same keeps its time.
      ...fresh.map((word, i) => (old[i]?.word === word ? (old[i] as Heard) : { word, at })),
    ];
    this.#text = words;
    this.#textAt = at;
    if (this.#open.length) this.#from ??= at;
  }

  /** Do the last finished words come again near the same place? */
  #isPlace(words: readonly string[]): boolean {
    const end = this.#place(words);
    const last = this.#written.slice(-2);
    return end > 2 && last.every((word, i) => word === words[end - last.length + i]);
  }

  /** "240" can become "two hundred and forty" later. Then the place in the text moves. */
  #place(words: readonly string[]): number {
    let [best, place] = [0, Math.min(this.#used, words.length)];
    for (const by of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) {
      const end = this.#used + by;
      let same = 0;
      while (same < 6 && end - same > 0 && this.#written.at(-1 - same) === words[end - 1 - same])
        same++;
      if (same > best) [best, place] = [same, end];
    }
    return place;
  }

  /** Looks whether a line is done. `quiet` is for how many seconds nobody has spoken. */
  look(at: number, quiet: number): Line[] {
    this.#settle(at);
    if (quiet > 0) {
      const last = this.#pauses.at(-1);
      if (last && Math.abs(last.from - (at - quiet)) < 0.05) last.length = quiet;
      else this.#pauses.push({ from: at - quiet, length: quiet });
    }
    // The words from before a pause are not all here when it begins.
    while (this.#pauses[0] && at - this.#pauses[0].from >= ARRIVES) {
      const { from, length } = this.#pauses[0];
      const still = this.#pauses.length === 1 && quiet > 0;
      // The microphone is too weak to notice that somebody speaks. But the words are here.
      const isWeak = still && length >= SILENCE && at - (this.#open.at(-1)?.at ?? at) >= SETTLED;
      const end = isWeak
        ? this.#open.length
        : this.#open.filter(({ at: came }) => came <= from + ARRIVES).length;
      const enough =
        still && length >= SILENCE ? 1 : length >= LONG ? FEW : length >= SHORT ? ENOUGH : TOO_MANY;
      if (end >= enough) {
        this.#pauses.shift();
        return [this.#finish(end, at)];
      }
      if (still) break;
      this.#pauses.shift();
    }
    // Some people never breathe.
    if (this.#open.length > TOO_MANY) {
      const moving = this.#open.findIndex(({ at: came }) => at - came < SETTLED);
      const end = moving < 0 ? this.#open.length : moving;
      if (end > ENOUGH) return [this.#finish(end, at)];
    }
    return [];
  }

  /** The words that are not in a finished line yet. */
  get open(): Line | undefined {
    const last = this.#open.at(-1);
    if (!last) return undefined;
    const text = textOf(this.#open.map(({ word }) => word));
    return { id: this.#id, text, done: false, from: this.#from ?? last.at, to: last.at };
  }

  /** The speaker is finished. */
  end(at: number): Line[] {
    return this.#open.length ? [this.#finish(this.#open.length, at)] : [];
  }

  #finish(end: number, at: number): Line {
    const words = this.#open.slice(0, end).map(({ word }) => word);
    const from = this.#from ?? at;
    this.#open = this.#open.slice(end);
    const kept = Math.min(end, this.#kept.length);
    this.#kept = this.#kept.slice(kept);
    this.#used += end - kept;
    if (end > kept) this.#joined = true;
    this.#written = [...this.#written, ...words].slice(-60);
    this.#from = this.#open[0]?.at;
    return { id: this.#id++, text: textOf(words), done: true, from, to: at };
  }
}
