import type { Text } from './notes.ts';

const two = (n: number, digits = 2) => String(Math.floor(n)).padStart(digits, '0');
const stamp = (ms: number) =>
  `${two(ms / 3_600_000)}:${two((ms / 60_000) % 60)}:${two((ms / 1000) % 60)},${two(ms % 1000, 3)}`;

/** Subtitles as a file, to put under a video of the talk. The first line is at `start`. */
export function toSrt(lines: readonly Text[], start = lines[0]?.at ?? 0): string {
  return lines
    .map(({ at, text }, i) => {
      const next = lines[i + 1]?.at ?? Number.POSITIVE_INFINITY;
      const end = Math.max(at + 500, Math.min(next - 20, at + 7000));
      return `${i + 1}\n${stamp(Math.max(0, at - start))} --> ${stamp(Math.max(0, end - start))}\n${text}\n`;
    })
    .join('\n');
}
