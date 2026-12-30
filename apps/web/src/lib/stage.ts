import type { Line, Name } from '@hall/lines';
import { allow, codeOf, type Keys, newKeys, type Text } from '@hall/wire';
import { now } from './clock.ts';
import { follow } from './following.ts';
import { canTranslate } from './languages.ts';
import { Listening, type Trouble } from './listening.ts';
import { isAtHand, Translating } from './translating.ts';
import { Writer } from './writer.ts';

const SHELF = 'hall-subtitles';
/** A helper sends something at least every six seconds. */
const AWAY = 20_000;

export interface Helper {
  lang: string;
  /** Its public key. */
  key: string;
  link: string;
}

export interface Talk {
  title: string;
  spoken: string;
  names: Name[];
  device?: string | undefined;
}

/** What has to survive if somebody closes the page by mistake. */
interface Saved {
  keys: Keys;
  talk: Talk;
  texts: Record<string, Text[]>;
  helpers: Helper[];
  removed: string[];
  at: number;
}

/** A translation that runs on this computer. The number says how much is downloaded. */
export type Machine = 'ready' | 'failed' | number;

export interface StageState {
  isListening: boolean;
  isOver: boolean;
  isOnline: boolean;
  trouble: Trouble | undefined;
  open: string;
  texts: Record<string, Text[]>;
  readers: Record<string, number>;
  machines: Record<string, Machine>;
  /** Languages that can start without a click. */
  atHand: string[];
  helpers: Helper[];
  /** Keys of the helpers that are writing. */
  active: string[];
}

export function savedTalk(): Talk | undefined {
  try {
    const saved: Saved = JSON.parse(localStorage.getItem(SHELF) ?? '');
    return Date.now() - saved.at < 12 * 3600_000 ? saved.talk : undefined;
  } catch {
    return undefined;
  }
}
export const forgetTalk = () => localStorage.removeItem(SHELF);

/** One talk on the laptop of the speaker: listens, translates and sends. */
export class Stage {
  readonly code: string;
  readonly talk: Talk;
  #saved: Saved;
  #writer: Writer | undefined;
  #listening: Listening | undefined;
  #translating = new Map<string, Translating>();
  #heardOf = new Map<string, number>();
  #timer: ReturnType<typeof setInterval> | undefined;
  #unfollow: (() => void) | undefined;
  #watchers = new Set<() => void>();
  state: StageState;

  static async open(talk?: Talk): Promise<Stage> {
    let saved: Saved;
    if (talk) {
      saved = { keys: await newKeys(), talk, texts: {}, helpers: [], removed: [], at: Date.now() };
    } else saved = JSON.parse(localStorage.getItem(SHELF) ?? '');
    return new Stage(saved, await codeOf(saved.keys.public));
  }

  private constructor(saved: Saved, code: string) {
    this.code = code;
    this.talk = saved.talk;
    this.#saved = saved;
    this.state = {
      isListening: false,
      isOver: false,
      isOnline: true,
      trouble: undefined,
      open: '',
      texts: saved.texts,
      readers: {},
      machines: {},
      atHand: [],
      helpers: saved.helpers,
      active: [],
    };
  }

  /** Goes on the air. */
  begin() {
    if (this.#writer) return;
    this.#writer = new Writer(this.code, { keys: this.#saved.keys }, (isOnline) => {
      if (isOnline !== this.state.isOnline) this.#set({ isOnline });
    });
    this.#unfollow = follow(
      this.code,
      {},
      {
        readers: (readers) => {
          this.#set({ readers });
          void this.#lookAhead();
        },
        note: (note, writer) => {
          if (note.kind !== 'words' || note.by !== 'helper') return;
          if (this.#saved.removed.includes(writer)) return;
          this.#hearHelper(note.lang, writer, note.lines);
        },
      },
    );
    this.#timer = setInterval(() => this.#lookAfterHelpers(), 5000);
    this.#about();
    for (const [lang, texts] of Object.entries(this.state.texts)) {
      if (lang === this.talk.spoken) this.#writer?.write(lang, 'voice', texts);
    }
    this.#save();
  }

  subscribe = (watcher: () => void) => {
    this.#watchers.add(watcher);
    return () => void this.#watchers.delete(watcher);
  };
  snapshot = () => this.state;

  get loudness() {
    return this.#listening?.loudness ?? 0;
  }

  async listen() {
    this.pause();
    this.#set({ isListening: true, trouble: undefined });
    // The lines begin again at 0, but on the phones the numbers go on.
    const first = (this.state.texts[this.talk.spoken]?.at(-1)?.id ?? -1) + 1;
    const start = now();
    this.#listening = new Listening({
      lang: this.talk.spoken,
      device: this.talk.device,
      names: this.talk.names,
      onLines: (done, open) => this.#hear(first, start, done, open),
      onTrouble: (trouble) =>
        this.#set({ trouble, ...(trouble && trouble !== 'internet' && { isListening: false }) }),
    });
    await this.#listening.start();
  }

  pause() {
    this.#listening?.stop();
    this.#listening = undefined;
    this.#set({ isListening: false });
  }

  /** Ends the talk for everybody. */
  async finish() {
    this.pause();
    this.#set({ isOver: true });
    // The last line may still be on its way to other languages.
    await Promise.race([
      Promise.all([...this.#translating.values()].map((one) => one.translate(''))),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);
    this.#about();
    await this.#writer?.close();
    this.#writer = undefined;
    this.close();
    forgetTalk();
  }

  /** Leaves the page. The talk can go on later. */
  close() {
    this.#listening?.stop();
    this.#listening = undefined;
    clearInterval(this.#timer);
    this.#unfollow?.();
    void this.#writer?.close();
    this.#writer = undefined;
    for (const one of this.#translating.values()) one.stop();
    this.#translating.clear();
    if (!this.state.isOver) this.#set({ machines: {}, atHand: [], active: [] });
  }

  /** Lets this computer translate. The browser wants a click for this if it has to download. */
  async translate(lang: string) {
    if (lang in this.state.machines && this.state.machines[lang] !== 'failed') return;
    const set = (machine: Machine) =>
      this.#set({ machines: { ...this.state.machines, [lang]: machine } });
    set(0);
    try {
      const translating = await Translating.start(this.talk.spoken, lang, (part) => {
        if (this.state.machines[lang] !== 'ready') set(part);
      });
      this.#translating.set(lang, translating);
      set('ready');
      this.#about();
      // Who comes late wants to know what it is about.
      for (const text of (this.state.texts[this.talk.spoken] ?? []).slice(-8))
        void this.#translateLine(lang, text);
    } catch {
      set('failed');
    }
  }

  /** A link for somebody who speaks both languages. */
  async invite(lang: string): Promise<Helper> {
    const old = this.state.helpers.find((helper) => helper.lang === lang);
    if (old) return old;
    const keys = await newKeys();
    const { public: hall } = this.#saved.keys;
    const grant = await allow(this.#saved.keys, lang, keys.public);
    const link = `${location.origin}/#/help/${[lang, hall, keys.public, keys.secret, grant].join('/')}`;
    const helper = { lang, key: keys.public, link };
    this.#set({ helpers: [...this.state.helpers, helper] });
    this.#save();
    return helper;
  }

  /** The link does not work any more, and the words of this helper disappear. */
  remove(helper: Helper) {
    this.#saved.removed.push(helper.key);
    this.#heardOf.delete(helper.key);
    const { [helper.lang]: _, ...texts } = this.state.texts;
    this.#set({
      texts,
      helpers: this.state.helpers.filter(({ key }) => key !== helper.key),
      active: this.state.active.filter((key) => key !== helper.key),
    });
    this.#about();
    this.#save();
  }

  /** All languages that phones can read now. */
  get langs(): string[] {
    const { machines, helpers, active } = this.state;
    const people = helpers.filter(({ key }) => active.includes(key)).map(({ lang }) => lang);
    const ready = Object.keys(machines).filter((lang) => machines[lang] === 'ready');
    return [...new Set([this.talk.spoken, ...ready, ...people])];
  }

  #hear(first: number, start: number, done: Line[], open: Line | undefined) {
    const { spoken } = this.talk;
    const text = (line: Line): Text => ({
      id: first + line.id,
      at: Math.round(start + line.from * 1000),
      text: line.text,
      done: line.done,
    });
    const fresh = done.map(text);
    const all = [...(this.state.texts[spoken] ?? []), ...fresh];
    this.#set({ open: open?.text ?? '', texts: { ...this.state.texts, [spoken]: all } });
    this.#writer?.write(spoken, 'voice', open ? [...all, text(open)] : all);
    if (!fresh.length) return;
    this.#save();
    const people = this.#helped;
    for (const lang of this.#translating.keys()) {
      // A person is better than a machine.
      if (!people.has(lang)) for (const line of fresh) void this.#translateLine(lang, line);
    }
  }

  get #helped() {
    const { helpers, active } = this.state;
    return new Set(helpers.filter(({ key }) => active.includes(key)).map(({ lang }) => lang));
  }

  async #translateLine(lang: string, line: Text) {
    const translated = await this.#translating.get(lang)?.translate(line.text);
    if (!translated) return;
    const others = (this.state.texts[lang] ?? []).filter(({ id }) => id !== line.id);
    const texts = [...others, { ...line, text: translated }].sort((a, b) => a.at - b.at);
    this.#set({ texts: { ...this.state.texts, [lang]: texts } });
    this.#writer?.write(
      lang,
      'machine',
      texts.filter(({ id, at }) => id !== at),
    );
    this.#save();
  }

  #hearHelper(lang: string, key: string, lines: readonly Text[]) {
    this.#heardOf.set(key, Date.now());
    const known = new Map((this.state.texts[lang] ?? []).map((line) => [line.id, line]));
    // The numbers of a helper are not ours. Nobody says two things in the same millisecond.
    for (const line of lines)
      if (line.done && line.text) known.set(line.at, { ...line, id: line.at });
    const texts = [...known.values()].sort((a, b) => a.at - b.at);
    const isNew = !this.state.active.includes(key);
    this.#set({
      texts: { ...this.state.texts, [lang]: texts },
      ...(isNew && { active: [...this.state.active, key] }),
    });
    if (!isNew) return;
    this.#writer?.drop(lang);
    this.#about();
  }

  #lookAfterHelpers() {
    const active = this.state.active.filter(
      (key) => Date.now() - (this.#heardOf.get(key) ?? 0) < AWAY,
    );
    if (active.length === this.state.active.length) return;
    this.#set({ active });
    this.#about();
  }

  /** Starts translations that somebody wants and that are already on this computer. */
  async #lookAhead() {
    for (const lang of Object.keys(this.state.readers)) {
      if (lang === this.talk.spoken || lang in this.state.machines || !canTranslate(lang)) continue;
      if (this.state.atHand.includes(lang) || !(await isAtHand(this.talk.spoken, lang))) continue;
      this.#set({ atHand: [...this.state.atHand, lang] });
      await this.translate(lang);
    }
  }

  #about() {
    const { title, spoken } = this.talk;
    const { removed } = this.#saved;
    this.#writer?.about({ title, spoken, langs: this.langs, removed, over: this.state.isOver });
  }

  #set(change: Partial<StageState>) {
    this.state = { ...this.state, ...change };
    for (const watcher of this.#watchers) watcher();
  }

  #save() {
    const { texts, helpers } = this.state;
    const saved: Saved = { ...this.#saved, texts, helpers, at: Date.now() };
    this.#saved = saved;
    try {
      localStorage.setItem(SHELF, JSON.stringify(saved));
    } catch {
      // Full or forbidden: then the talk only lives as long as the page.
    }
  }
}
