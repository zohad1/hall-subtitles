import { codeOf, isSigned, type Keys, sign } from './keys.ts';

/** One line on the phones. */
export interface Text {
  id: number;
  /** When it was said, in milliseconds since 1970. */
  at: number;
  text: string;
  /** False while words may still change. */
  done: boolean;
}

interface Common {
  hall: string;
  /** Counts up, so that an old note is never shown after a new one. */
  n: number;
  at: number;
}

/** About the talk itself. */
export interface Info extends Common {
  kind: 'info';
  title: string;
  /** The language of the speaker. */
  spoken: string;
  /** All languages that a phone can choose. */
  langs: string[];
  /** Keys of helpers that must not write any more. */
  removed: string[];
  over: boolean;
}

/** New lines in one language. */
export interface Words extends Common {
  kind: 'words';
  lang: string;
  by: 'voice' | 'machine' | 'helper';
  /** The last lines all together, for phones that came late or missed something. */
  whole: boolean;
  lines: Text[];
}

export type Note = Info | Words;

/** A note with the proof of who wrote it. */
export interface Sealed {
  key: string;
  body: string;
  sig: string;
  /** Only from a helper: the key of the hall, and its signature that allows this. */
  hall?: string;
  grant?: string;
}

export interface Pen {
  keys: Keys;
  hall?: string;
  grant?: string;
}

export const LIMITS = { text: 600, lines: 40, title: 120, langs: 45, body: 40_000 } as const;
/** Older notes are not taken, so nobody can play an old talk again. */
const MAX_AGE = 120_000;

const right = (code: string, lang: string, helper: string) => `helper ${code} ${lang} ${helper}`;

/** Allows a helper to write in one language. */
export async function allow(hall: Keys, lang: string, helper: string): Promise<string> {
  return sign(right(await codeOf(hall.public), lang, helper), hall);
}

export async function seal(note: Note, pen: Pen): Promise<Sealed> {
  const body = JSON.stringify(note);
  const sealed: Sealed = { key: pen.keys.public, body, sig: await sign(body, pen.keys) };
  if (pen.hall && pen.grant) Object.assign(sealed, { hall: pen.hall, grant: pen.grant });
  return sealed;
}

const isText = (value: unknown, most: number): value is string =>
  typeof value === 'string' && value.length <= most;
const isNumber = (value: unknown): value is number =>
  Number.isSafeInteger(value) && Number(value) >= 0;
const isLang = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(value);
const isList = <T>(value: unknown, most: number, is: (one: unknown) => one is T): value is T[] =>
  Array.isArray(value) && value.length <= most && value.every(is);
const isLine = (value: unknown): value is Text => {
  const line = value as Text;
  return (
    typeof line === 'object' &&
    line !== null &&
    isNumber(line.id) &&
    isNumber(line.at) &&
    isText(line.text, LIMITS.text) &&
    typeof line.done === 'boolean'
  );
};

/** Reads a note and trusts nothing in it. */
export function parseNote(body: string): Note | undefined {
  if (body.length > LIMITS.body) return undefined;
  let note: Note;
  try {
    note = JSON.parse(body);
  } catch {
    return undefined;
  }
  if (typeof note !== 'object' || note === null) return undefined;
  if (!isText(note.hall, 16) || !isNumber(note.n) || !isNumber(note.at)) return undefined;
  const isGood =
    note.kind === 'info'
      ? isText(note.title, LIMITS.title) &&
        isLang(note.spoken) &&
        isList(note.langs, LIMITS.langs, isLang) &&
        isList(note.removed, 50, (one): one is string => isText(one, 100)) &&
        typeof note.over === 'boolean'
      : note.kind === 'words' &&
        isLang(note.lang) &&
        ['voice', 'machine', 'helper'].includes(note.by) &&
        typeof note.whole === 'boolean' &&
        isList(note.lines, LIMITS.lines, isLine);
  return isGood ? note : undefined;
}

/** Gives the note if it really comes from this hall, or from a helper of it. */
export async function open(sealed: Sealed, code: string, now: number): Promise<Note | undefined> {
  const { key, body, sig, hall, grant } = sealed ?? {};
  if (![key, body, sig].every((part) => typeof part === 'string')) return undefined;
  const note = parseNote(body);
  if (!note || note.hall !== code || Math.abs(now - note.at) > MAX_AGE) return undefined;
  const owner = hall ?? key;
  if (typeof owner !== 'string' || (await codeOf(owner).catch(() => '')) !== code) return undefined;
  if (owner !== key) {
    // A helper writes words in one language, nothing else.
    if (note.kind !== 'words' || note.by !== 'helper' || typeof grant !== 'string')
      return undefined;
    if (!(await isSigned(right(code, note.lang, key), grant, owner))) return undefined;
  }
  return (await isSigned(body, sig, key)) ? note : undefined;
}
