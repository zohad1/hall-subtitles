import { describe, expect, it } from 'vitest';
import { Pauses, Turns } from '../src/index.ts';

/** A hall with a speaker, and listeners that go deaf like those of Chrome. */
function hall({ seconds = 180, deafAfter = 42, alone = false, offline = false } = {}) {
  const alive = new Map<number, number>();
  const words: string[] = [];
  let most = 0;
  let started = 0;
  let at = 0;
  const texts = new Map<number, string>();
  const turns: Turns = new Turns(
    {
      start: (id) => {
        started++;
        if (offline) queueMicrotask(() => turns.ended(id, at));
        else alive.set(id, at);
        most = Math.max(most, alive.size);
      },
      stop: (id) => {
        alive.delete(id);
        turns.ended(id, at);
      },
      text: (_, text) => words.push(...text.split(' ')),
    },
    alone,
  );
  const run = async () => {
    for (let k = 0; k < seconds * 10; k++) {
      at = k / 10;
      // Each fourth second is a pause.
      const quiet = at % 4 >= 3 ? (at % 4) - 3 : 0;
      if (k % 5 === 0 && !quiet) {
        for (const [id, since] of [...alive]) {
          if (at - since > deafAfter) continue;
          const text = `${texts.get(id) ?? ''} ${k / 5}`.trim();
          texts.set(id, text);
          turns.heard(id, text, at);
        }
      }
      turns.tick(at, quiet);
      if (offline) await Promise.resolve();
    }
    return { heard: new Set(words.map(Number)), most, started, turns };
  };
  return run();
}
const spoken = (seconds: number) =>
  Array.from({ length: seconds * 2 }, (_, i) => i).filter((i) => (i / 2) % 4 < 3);

describe('Turns', () => {
  it('loses no word, although each listener goes deaf', async () => {
    const { heard, most } = await hall();
    // The first tick starts the first listener.
    expect(spoken(180).filter((i) => i > 0 && !heard.has(i))).toEqual([]);
    expect(most).toBe(2);
  });

  it('notices one that goes deaf much too early', async () => {
    const { heard } = await hall({ deafAfter: 8 });
    const missing = spoken(180).filter((i) => !heard.has(i)).length;
    // Without a replacement, 95 of 100 would be missing.
    expect(missing).toBeLessThan(spoken(180).length * 0.4);
  });

  it('manages with one listener at a time', async () => {
    const { heard, most } = await hall({ alone: true });
    expect(most).toBe(1);
    expect(spoken(180).filter((i) => i > 0 && !heard.has(i)).length).toBeLessThan(12);
  });

  it('does not try a hundred times each second without internet', async () => {
    const { started, turns } = await hall({ seconds: 60, offline: true });
    expect(turns.inTrouble).toBe(true);
    expect(started).toBeLessThan(15);
  });
});

describe('Pauses', () => {
  const listen = (noise: number, voice: number) => {
    const pauses = new Pauses();
    const quiet: number[] = [];
    for (let k = 0; k < 1500; k++) {
      const at = k / 50;
      const speaks = at % 4 < 3;
      // Syllables go up and down.
      const wave = 0.6 + 0.4 * Math.sin(k);
      pauses.hear(noise * (0.8 + 0.2 * Math.sin(k * 7)) + (speaks ? voice * wave : 0), at);
      if (at > 8) quiet.push(speaks === pauses.quiet(at) < 0.1 ? 1 : 0);
    }
    return quiet.reduce((sum, right) => sum + right, 0) / quiet.length;
  };
  it.each([
    ['a silent room', 0.0005, 0.08],
    ['a fan', 0.01, 0.08],
    ['a quiet voice', 0.001, 0.012],
    ['a loud hall', 0.03, 0.12],
  ])('finds them in %s', (_, noise, voice) => {
    expect(listen(noise, voice)).toBeGreaterThan(0.9);
  });
});
