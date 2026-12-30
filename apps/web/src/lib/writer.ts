import { type Info, LIMITS, type Note, type Pen, seal, type Text, type Words } from '@hall/wire';
import { isSet, now } from './clock.ts';

/** Not more often than this. A line that is still changing does not need more. */
const PAUSE = 900;
/** So often, everything on the page goes out again, for phones that came late or missed a line. */
const PAGE = 6000;
const LINES = 20;

interface Feed {
  by: Words['by'];
  lines: readonly Text[];
  /** What the phones have already. */
  sent: Map<number, string>;
}

type About = Pick<Info, 'title' | 'spoken' | 'langs' | 'removed' | 'over'>;

const print = ({ text, done }: Text) => `${done ? '.' : ' '}${text}`;

/** Sends lines to the server, signed, and not too often. */
export class Writer {
  readonly #code: string;
  readonly #pen: Pen;
  readonly #onState: (isOnline: boolean) => void;
  #feeds = new Map<string, Feed>();
  #about: About | undefined;
  #n = 0;
  #last = 0;
  #page = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #isSending = false;
  #isNew = false;
  #isOver = false;

  constructor(code: string, pen: Pen, onState: (isOnline: boolean) => void) {
    this.#code = code;
    this.#pen = pen;
    this.#onState = onState;
    this.#plan();
  }

  about(about: About) {
    this.#about = about;
    this.#page = 0;
    this.#plan();
  }

  /** The last lines of one language, as they are now. */
  write(lang: string, by: Words['by'], lines: readonly Text[]) {
    const feed = this.#feeds.get(lang);
    if (feed) Object.assign(feed, { by, lines: lines.slice(-LINES) });
    else this.#feeds.set(lang, { by, lines: lines.slice(-LINES), sent: new Map() });
    this.#plan();
  }

  /** Nothing of this language any more. */
  drop(lang: string) {
    this.#feeds.delete(lang);
  }

  /** Sends what is left, and stops. */
  async close() {
    this.#isOver = true;
    clearTimeout(this.#timer);
    this.#page = 0;
    for (let i = 0; i < 5 && !(await this.#send()); i++)
      await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  #plan() {
    this.#isNew = true;
    if (this.#isSending || this.#isOver) return;
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.#loop(), Math.max(0, this.#last + PAUSE - Date.now()));
  }

  async #loop() {
    this.#isSending = true;
    this.#isNew = false;
    await isSet;
    const isGood = await this.#send();
    this.#onState(isGood);
    this.#isSending = false;
    if (this.#isNew || this.#isOver) return this.#plan();
    this.#timer = setTimeout(() => this.#loop(), isGood ? PAGE : 2000);
  }

  async #send(): Promise<boolean> {
    const isPage = Date.now() - this.#page >= PAGE - 100;
    const notes = this.#notes(isPage);
    if (!notes.length) return true;
    this.#last = Date.now();
    if (isPage) this.#page = this.#last;
    try {
      const response = await fetch(`/api/halls/${this.#code}/notes`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ notes: await Promise.all(notes.map((n) => seal(n, this.#pen))) }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error(String(response.status));
      return true;
    } catch {
      // The next one brings everything again.
      this.#page = 0;
      return false;
    }
  }

  #common() {
    const at = now();
    // Counts on after this page was closed and opened again.
    this.#n = Math.max(this.#n + 1, at);
    return { hall: this.#code, n: this.#n, at };
  }

  #notes(isPage: boolean): Note[] {
    const notes: Note[] = [];
    if (isPage && this.#about) notes.push({ ...this.#common(), kind: 'info', ...this.#about });
    for (const [lang, feed] of this.#feeds) {
      const fresh = feed.lines.filter((line) => feed.sent.get(line.id) !== print(line));
      const has = new Set(feed.lines.map(({ id }) => id));
      const first = feed.lines[0]?.id ?? 0;
      const gone = [...feed.sent.keys()].filter((id) => id >= first && !has.has(id));
      if (!isPage && !fresh.length && !gone.length) continue;
      const lines = [
        ...(isPage ? feed.lines : fresh),
        ...gone.map((id) => ({ id, at: 0, text: '', done: true })),
      ].map((line) => ({ ...line, text: line.text.slice(0, LIMITS.text) }));
      feed.sent = new Map(feed.lines.map((line) => [line.id, print(line)]));
      notes.push({ ...this.#common(), kind: 'words', lang, by: feed.by, whole: isPage, lines });
    }
    return notes;
  }
}
