import type { Info, Note, Text } from './notes.ts';

export interface Shown extends Text {
  key: string;
  by: 'voice' | 'machine' | 'helper';
}

/** So many lines stay on a phone. */
const KEEP = 400;

/** What one phone shows. Notes may come twice, too late, or not at all. */
export class Sheet {
  readonly #lang: string;
  #last = new Map<string, number>();
  #lines = new Map<string, Shown>();
  info: Info | undefined;

  constructor(lang: string) {
    this.#lang = lang;
  }

  /** Returns false if nothing is new. `writer` is the key that signed the note. */
  take(note: Note, writer: string): boolean {
    const stream = `${writer} ${note.kind}`;
    if (note.n <= (this.#last.get(stream) ?? -1)) return false;
    this.#last.set(stream, note.n);
    if (note.kind === 'info') {
      this.info = note;
      return true;
    }
    if (note.lang !== this.#lang) return false;
    const name = (id: number) => `${writer.slice(0, 24)}:${id}`;
    if (note.whole) {
      // Unfinished lines that are not there any more were taken back.
      const has = new Set(note.lines.map(({ id }) => name(id)));
      for (const [key, line] of this.#lines) {
        if (!line.done && key.startsWith(writer.slice(0, 24)) && !has.has(key))
          this.#lines.delete(key);
      }
    }
    for (const line of note.lines) {
      const key = name(line.id);
      if (!line.text) this.#lines.delete(key);
      // What people have read does not change.
      else if (!this.#lines.get(key)?.done) this.#lines.set(key, { ...line, key, by: note.by });
    }
    if (this.#lines.size > KEEP) {
      const old = this.lines.slice(0, this.#lines.size - KEEP);
      for (const { key } of old) this.#lines.delete(key);
    }
    return true;
  }

  get lines(): Shown[] {
    const removed = new Set(this.info?.removed.map((key) => key.slice(0, 24)));
    return [...this.#lines.values()]
      .filter(({ key }) => !removed.has(key.slice(0, 24)))
      .sort((a, b) => a.at - b.at || a.id - b.id);
  }
}
