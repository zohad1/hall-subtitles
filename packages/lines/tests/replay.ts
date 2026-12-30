import { readFileSync } from 'node:fs';
import { Captions, type Line, Pauses } from '../src/index.ts';

/** Milliseconds, which listener, and its whole text. True and false are its start and its end. */
type Event = [number, number, string | boolean];

const load = (name: string) =>
  JSON.parse(readFileSync(new URL(`./recorded/${name}.json`, import.meta.url), 'utf8'));

/**
 * Plays what the speech recognition of Chrome really said to a talk of 60 seconds. The loudness of
 * the talk was measured every 0.02 seconds.
 */
export function replay(name: string, only?: number) {
  const events: Event[] = load(name);
  const loudness: number[] = load('loudness');
  const captions = new Captions();
  const pauses = new Pauses();
  const lines: Line[] = [];
  /** As in Turns: a listener keeps its turn until it ends, then the next one takes over. */
  const texts = new Map<number, string>();
  let turn = only ?? 0;
  let next = 0;
  for (let tick = 0; tick < loudness.length; tick++) {
    const at = tick * 0.02;
    pauses.hear(loudness[tick] as number, at);
    for (; next < events.length && (events[next] as Event)[0] <= at * 1000; next++) {
      const [, id, text] = events[next] as Event;
      if (typeof text === 'string') texts.set(id, text);
      const isEnd = text === false && id === turn && only === undefined;
      if (isEnd) turn++;
      const now = texts.get(turn);
      if (now && (id === turn || isEnd)) captions.hear(turn, now, at);
    }
    if (tick % 5 === 0) lines.push(...captions.look(at, pauses.quiet(at)));
  }
  lines.push(...captions.end(loudness.length * 0.02));
  return lines;
}
