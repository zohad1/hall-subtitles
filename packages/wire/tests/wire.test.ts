import { beforeAll, describe, expect, it } from 'vitest';
import {
  allow,
  codeOf,
  type Info,
  type Keys,
  newKeys,
  open,
  parseNote,
  Sheet,
  seal,
  toSrt,
  type Words,
} from '../src/index.ts';

const NOW = 1_800_000_000_000;
let hall: Keys;
let stranger: Keys;
let code: string;
beforeAll(async () => {
  [hall, stranger] = [await newKeys(), await newKeys()];
  code = await codeOf(hall.public);
});

const words = (extra: Partial<Words> = {}): Words => ({
  hall: code,
  n: 1,
  at: NOW,
  kind: 'words',
  lang: 'en',
  by: 'voice',
  whole: false,
  lines: [{ id: 0, at: NOW, text: 'Good evening', done: true }],
  ...extra,
});
const info = (extra: Partial<Info> = {}): Info => ({
  hall: code,
  n: 1,
  at: NOW,
  kind: 'info',
  title: 'Clean water',
  spoken: 'en',
  langs: ['en', 'ur'],
  removed: [],
  over: false,
  ...extra,
});

describe('who may write', () => {
  it('has a code that people can type', () => {
    expect(code).toMatch(/^[a-hj-km-np-z2-9]{16}$/);
  });

  it('takes a note of the hall', async () => {
    expect(await open(await seal(words(), { keys: hall }), code, NOW)).toEqual(words());
  });

  it('refuses a stranger, a changed text and a copied signature', async () => {
    const good = await seal(words(), { keys: hall });
    const changed = { ...good, body: good.body.replace('evening', 'morning') };
    expect(await open(changed, code, NOW)).toBeUndefined();
    expect(await open(await seal(words(), { keys: stranger }), code, NOW)).toBeUndefined();
    const signed = await seal(words(), { keys: stranger });
    expect(await open({ ...signed, key: hall.public }, code, NOW)).toBeUndefined();
    expect(await open({ ...signed, hall: hall.public }, code, NOW)).toBeUndefined();
  });

  it('refuses a note from another talk or from yesterday', async () => {
    const good = await seal(words(), { keys: hall });
    expect(await open(good, await codeOf(stranger.public), NOW)).toBeUndefined();
    expect(await open(good, code, NOW + 24 * 3600_000)).toBeUndefined();
  });

  it('lets a helper write in one language only', async () => {
    const helper = await newKeys();
    const pen = { keys: helper, hall: hall.public, grant: await allow(hall, 'ur', helper.public) };
    const check = async (note: Words | Info) =>
      Boolean(await open(await seal(note, pen), code, NOW));
    expect(await check(words({ lang: 'ur', by: 'helper' }))).toBe(true);
    expect(await check(words({ lang: 'en', by: 'helper' }))).toBe(false);
    expect(await check(words({ lang: 'ur', by: 'voice' }))).toBe(false);
    expect(await check(info())).toBe(false);
  });

  it('survives nonsense', async () => {
    for (const body of ['', '{', 'null', '[]', '{"hall":1}', '"x"', 'x'.repeat(50_000)])
      expect(parseNote(body)).toBeUndefined();
    for (const lines of [{}, [null], [{ id: 0 }], [{ id: -1, at: 1, text: '', done: true }]])
      expect(parseNote(JSON.stringify(words({ lines: lines as never })))).toBeUndefined();
    expect(parseNote(JSON.stringify(words({ lang: '<b>' })))).toBeUndefined();
    const junk = { key: '!', body: JSON.stringify(words()), sig: '?' };
    expect(await open(junk, code, NOW)).toBeUndefined();
    expect(await open(undefined as never, code, NOW)).toBeUndefined();
  });
});

describe('Sheet', () => {
  const line = (id: number, text: string, done = true, at = NOW + id) => ({ id, text, done, at });
  const texts = (sheet: Sheet) => sheet.lines.map(({ text }) => text);

  it('keeps the order, although notes come twice or late', () => {
    const sheet = new Sheet('en');
    sheet.take(words({ n: 2, lines: [line(1, 'two')] }), 'a');
    expect(sheet.take(words({ n: 1, lines: [line(0, 'one')] }), 'a')).toBe(false);
    expect(texts(sheet)).toEqual(['two']);
    // The next whole page brings what is missing.
    sheet.take(words({ n: 3, whole: true, lines: [line(0, 'one'), line(1, 'two')] }), 'a');
    expect(texts(sheet)).toEqual(['one', 'two']);
  });

  it('changes a line until it is done', () => {
    const sheet = new Sheet('en');
    sheet.take(words({ n: 1, lines: [line(0, 'good', false)] }), 'a');
    sheet.take(words({ n: 2, lines: [line(0, 'good evening')] }), 'a');
    sheet.take(words({ n: 3, lines: [line(0, 'something else')] }), 'a');
    expect(texts(sheet)).toEqual(['good evening']);
  });

  it('mixes the machine and a helper by time, and hides a removed helper', () => {
    const sheet = new Sheet('ur');
    const note = { lang: 'ur' } as const;
    sheet.take(
      words({ ...note, by: 'machine', lines: [line(0, 'machine', true, NOW)] }),
      'a'.repeat(30),
    );
    sheet.take(
      words({ ...note, by: 'helper', lines: [line(0, 'person', true, NOW + 5)] }),
      'b'.repeat(30),
    );
    expect(texts(sheet)).toEqual(['machine', 'person']);
    sheet.take(info({ removed: ['b'.repeat(30)] }), 'a'.repeat(30));
    expect(texts(sheet)).toEqual(['machine']);
  });

  it('does not grow for ever', () => {
    const sheet = new Sheet('en');
    for (let i = 0; i < 600; i++) sheet.take(words({ n: i, lines: [line(i, `${i}`)] }), 'a');
    expect(sheet.lines.length).toBe(400);
    expect(texts(sheet).at(-1)).toBe('599');
  });
});

describe('toSrt', () => {
  it('writes the times that a video player expects', () => {
    const at = 1_800_000_000_000;
    const line = (id: number, after: number, text: string) => ({
      id,
      at: at + after,
      text,
      done: true,
    });
    expect(toSrt([line(0, 0, 'Good evening'), line(1, 3_661_250, 'Thank you')])).toBe(
      '1\n00:00:00,000 --> 00:00:07,000\nGood evening\n\n2\n01:01:01,250 --> 01:01:08,250\nThank you\n',
    );
  });
});
