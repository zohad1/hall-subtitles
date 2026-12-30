import { randomUUID } from 'node:crypto';
import { type Note, open, type Sealed } from '../../../packages/wire/src/index.ts';
import type { Bus, Message } from './bus.ts';

/** A phone, or the laptop of the speaker, that gets notes as soon as they come. */
export interface Reader {
  /** One language, or all of them for the laptop. */
  lang: string | undefined;
  /** The language of the speaker, while nobody translates yet. */
  also?: string | undefined;
  send(event: 'note' | 'readers', data: unknown): void;
}

interface Hall {
  readers: Set<Reader>;
  info: Sealed | undefined;
  /** For each writer and language: the last whole page, and what came after it. */
  pages: Map<string, { lang: string; notes: Sealed[] }>;
  /** Phones at the other copies of the server. */
  elsewhere: Map<string, { at: number; readers: Record<string, number> }>;
  used: number;
  leave: () => void;
}

/** A copy that has not said anything for so long is gone. */
const GONE = 45_000;
const FORGET = 10 * 60_000;
const MANY = 60;

const wants = ({ lang, also }: Reader, of: string) => !lang || lang === of || also === of;

export class Halls {
  readonly #bus: Bus;
  readonly #name = randomUUID();
  #halls = new Map<string, Hall>();
  #changed = new Set<string>();
  #timers: NodeJS.Timeout[];
  #size = 0;

  constructor(bus: Bus) {
    this.#bus = bus;
    this.#timers = [
      // Not at each phone that comes: two hundred of them open the page in the same minute.
      setInterval(() => this.#tellChanges(), 2000).unref(),
      setInterval(() => this.#tidy(), 15_000).unref(),
    ];
  }

  /** All open streams of this copy. */
  get size() {
    return this.#size;
  }

  sizeOf(code: string) {
    return this.#halls.get(code)?.readers.size ?? 0;
  }

  /** Checks notes and passes them on. Returns false if one of them is not from this hall. */
  async publish(code: string, notes: Sealed[]): Promise<boolean> {
    const opened = await Promise.all(notes.map((sealed) => open(sealed, code, Date.now())));
    if (opened.some((note) => !note)) return false;
    const hall = this.#get(code);
    notes.forEach((sealed, i) => {
      this.#deliver(hall, sealed, opened[i] as Note);
    });
    await this.#bus.publish(code, { type: 'notes', notes });
    return true;
  }

  /** Returns a function to leave again. It is finished when the other copies know it. */
  join(code: string, reader: Reader): () => Promise<void> {
    const hall = this.#get(code);
    hall.readers.add(reader);
    this.#size++;
    if (hall.info) reader.send('note', hall.info);
    for (const { lang, notes } of hall.pages.values()) {
      if (wants(reader, lang)) for (const one of notes) reader.send('note', one);
    }
    if (!reader.lang) reader.send('readers', this.#count(hall));
    this.#changed.add(code);
    return async () => {
      if (!hall.readers.delete(reader)) return;
      this.#size--;
      this.#changed.add(code);
      // A provider freezes a copy without visitors at once, and then it cannot tell it any more.
      if (!hall.readers.size) await this.#send(code, hall);
    };
  }

  close() {
    for (const timer of this.#timers) clearInterval(timer);
    for (const { leave } of this.#halls.values()) leave();
    this.#halls.clear();
  }

  #get(code: string): Hall {
    let hall = this.#halls.get(code);
    if (!hall) {
      hall = {
        readers: new Set(),
        info: undefined,
        pages: new Map(),
        elsewhere: new Map(),
        used: 0,
        leave: this.#bus.subscribe(code, (message) => void this.#hear(code, message)),
      };
      this.#halls.set(code, hall);
    }
    hall.used = Date.now();
    return hall;
  }

  async #hear(code: string, message: Message) {
    const hall = this.#halls.get(code);
    if (!hall) return;
    if (message.type === 'readers') {
      hall.elsewhere.set(message.from, { at: Date.now(), readers: message.readers });
      this.#tellStage(hall);
      return;
    }
    for (const sealed of message.notes) {
      const note = await open(sealed, code, Date.now());
      if (note) this.#deliver(hall, sealed, note);
    }
  }

  #deliver(hall: Hall, sealed: Sealed, note: Note) {
    hall.used = Date.now();
    if (note.kind === 'info') hall.info = sealed;
    else {
      const name = `${sealed.key} ${note.lang}`;
      const page = hall.pages.get(name);
      if (note.whole || !page) hall.pages.set(name, { lang: note.lang, notes: [sealed] });
      else if (page.notes.push(sealed) > MANY) page.notes.splice(1, 1);
    }
    for (const reader of hall.readers) {
      if (note.kind === 'info' || wants(reader, note.lang)) reader.send('note', sealed);
    }
  }

  #here(hall: Hall) {
    const readers: Record<string, number> = {};
    for (const { lang } of hall.readers) if (lang) readers[lang] = (readers[lang] ?? 0) + 1;
    return readers;
  }

  #count(hall: Hall) {
    const sum = this.#here(hall);
    for (const { readers } of hall.elsewhere.values()) {
      for (const [lang, n] of Object.entries(readers)) sum[lang] = (sum[lang] ?? 0) + n;
    }
    return sum;
  }

  #tellStage(hall: Hall) {
    const readers = this.#count(hall);
    for (const reader of hall.readers) if (!reader.lang) reader.send('readers', readers);
  }

  #tellChanges() {
    for (const code of this.#changed) {
      const hall = this.#halls.get(code);
      if (!hall) continue;
      this.#tellStage(hall);
      void this.#send(code, hall);
    }
    this.#changed.clear();
  }

  async #send(code: string, hall: Hall) {
    const message = { type: 'readers', from: this.#name, readers: this.#here(hall) } as const;
    await this.#bus.publish(code, message).catch(() => {});
  }

  #tidy() {
    const now = Date.now();
    for (const [code, hall] of this.#halls) {
      let isLess = false;
      for (const [name, { at }] of hall.elsewhere) {
        if (now - at > GONE) isLess = hall.elsewhere.delete(name);
      }
      if (isLess) this.#tellStage(hall);
      if (hall.readers.size) void this.#send(code, hall);
      else if (now - hall.used > FORGET) {
        hall.leave();
        this.#halls.delete(code);
      }
    }
  }
}
