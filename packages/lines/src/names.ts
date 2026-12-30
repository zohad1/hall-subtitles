/** What a machine hears, and what it should write. */
export interface Name {
  heard: string;
  right: string;
}

const literally = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Puts names right, but only whole words: "Ali" is not in "quality". */
export function withNames(text: string, names: readonly Name[]): string {
  let out = text;
  // Longer ones first, so that "Bilal Khan" is found before "Bilal".
  for (const { heard, right } of [...names].sort((a, b) => b.heard.length - a.heard.length)) {
    const words = heard.trim().split(/\s+/).map(literally).join('\\s+');
    if (!words) continue;
    out = out.replace(
      new RegExp(`(?<![\\p{L}\\p{N}])${words}(?![\\p{L}\\p{N}])`, 'giu'),
      () => right,
    );
  }
  return out;
}
