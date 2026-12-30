/** Cuts a text into words. Chinese, Japanese and Thai are written without spaces, so there a letter counts. */
export function wordsOf(text: string): string[] {
  return (
    text.match(
      /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Thai}]\p{M}*|[^\s\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Thai}]+/gu,
    ) ?? []
  );
}

const CLOSE = /^[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Thai}]/u;

/** The other way round. */
export function textOf(words: readonly string[]): string {
  let text = '';
  for (const word of words) {
    text += text && !(CLOSE.test(word) && CLOSE.test(text.at(-1) ?? '')) ? ` ${word}` : word;
  }
  return text;
}

const plain = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** 1 for the same word, less for one that sounds or looks like it, 0 for another one. */
export function likeness(a: string, b: string): number {
  const [p, q] = [plain(a), plain(b)];
  if (p === q) return 1;
  const longest = Math.max(p.length, q.length);
  if (longest < 4) return 0;
  // How many letters must change?
  let row = Array.from({ length: q.length + 1 }, (_, j) => j);
  for (let i = 1; i <= p.length; i++) {
    const next = [i];
    for (let j = 1; j <= q.length; j++) {
      const same = (row[j - 1] as number) + (p[i - 1] === q[j - 1] ? 0 : 1);
      next.push(Math.min(same, (row[j] as number) + 1, (next[j - 1] as number) + 1));
    }
    row = next;
  }
  const alike = 1 - (row[q.length] as number) / longest;
  return alike >= 0.6 ? alike : 0;
}
