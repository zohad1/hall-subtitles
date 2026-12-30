import { likeness } from './words.ts';

/** More words than two listeners can hear at the same time. */
const REACH = 24;

/**
 * Two listeners heard the same seconds. How many of the first words of the second one has the first
 * one written down already? Both make mistakes, so words may differ, be missing or be too many.
 */
export function overlap(before: readonly string[], fresh: readonly string[]): number {
  const old = before.slice(-REACH);
  const next = fresh.slice(0, REACH + 6);
  // best[i][j]: how well the end of the old words up to i fits the first j new words.
  let row = Array.from({ length: next.length + 1 }, (_, j) => -0.6 * j);
  for (const word of old) {
    // The new words may begin anywhere in the old ones, for free.
    const line = [0];
    for (let j = 1; j <= next.length; j++) {
      const alike = likeness(word, next[j - 1] as string);
      const both = (row[j - 1] as number) + (alike ? alike : -0.9);
      line.push(Math.max(both, (row[j] as number) - 0.6, (line[j - 1] as number) - 0.6));
    }
    row = line;
  }
  let [best, at] = [1.5, 0];
  row.forEach((value, j) => {
    // If two places are as good, the longer one repeats less.
    if (j && value >= best) [best, at] = [value, j];
  });
  // One word is enough if it is exactly at the seam.
  const [last, first] = [old.at(-1), next[0]];
  return at || (last && first && likeness(last, first) === 1 ? 1 : 0);
}
