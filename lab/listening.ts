import { readFileSync } from 'node:fs';
import { likeness, wordsOf } from '../packages/lines/src/index.ts';
import { replay } from '../packages/lines/tests/replay.ts';

/** How many of the spoken words reach the phones, and how many are there twice or wrong? */
const talk = wordsOf(
  readFileSync(new URL('../packages/lines/tests/recorded/talk.txt', import.meta.url), 'utf8'),
);

/** The longest common row of words. Similar ones count, because the machine writes them so. */
function common(a: readonly string[], b: readonly string[]) {
  let row = new Array<number>(b.length + 1).fill(0);
  let [best, end] = [0, 0];
  a.forEach((word, i) => {
    const next = [0];
    b.forEach((other, j) => {
      const both = (row[j] as number) + (likeness(word, other) ? 1 : 0);
      next.push(Math.max(both, row[j + 1] as number, next[j] as number));
    });
    row = next;
    if ((row.at(-1) as number) > best) [best, end] = [row.at(-1) as number, i + 1];
  });
  return { found: best, of: end };
}

for (const [name, only] of [
  ['track', 0],
  ['two', 1],
  ['relay', undefined],
  ['live-1', undefined],
  ['live-2', undefined],
] as const) {
  const lines = replay(name, only);
  const words = lines.flatMap(({ text }) => wordsOf(text));
  const { found, of } = common(talk, words);
  console.log(`${name}: ${found} of ${of} words, ${words.length - found} too many`);
  if (process.argv.includes('--lines')) for (const { text } of lines) console.log(`  ${text}`);
}
