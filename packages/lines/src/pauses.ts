/** Quieter than this is always silence, also for a very bad microphone. */
const SILENT = 0.0006;

/**
 * Finds pauses in how loud it is. A hall is never quiet: fans, children, an echo. So it learns
 * how loud the quiet moments of the last seconds are, and how loud the voice is.
 */
export class Pauses {
  #floor = 0.002;
  #voice = 0.03;
  #quietSince: number | undefined = 0;
  #loudSince: number | undefined;
  /** When there was speech for the last time. */
  lastVoice = Number.NEGATIVE_INFINITY;

  /** Takes the loudness (root mean square, 0 to 1) of one moment. */
  hear(loudness: number, at: number): void {
    // The floor goes down at once and up slowly, the voice the other way round.
    this.#floor +=
      (loudness - this.#floor) *
      (loudness < this.#floor ? 0.2 : loudness < this.#line ? 0.01 : 0.001);
    this.#voice += (loudness - this.#voice) * (loudness > this.#voice ? 0.2 : 0.002);
    if (loudness > this.#line) {
      this.#loudSince ??= at;
      // A cough or a chair is shorter than a word.
      if (at - this.#loudSince >= 0.06) {
        this.#quietSince = undefined;
        this.lastVoice = at;
      }
    } else {
      this.#loudSince = undefined;
      this.#quietSince ??= at;
    }
  }

  get #line() {
    return Math.max(SILENT, this.#floor * 2.2, this.#voice * 0.12);
  }

  /** How long it has been quiet. */
  quiet(at: number): number {
    return this.#quietSince === undefined ? 0 : at - this.#quietSince;
  }
}
