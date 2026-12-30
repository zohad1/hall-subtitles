import { describe, expect, it } from 'vitest';
import { Captions, overlap, withNames, wordsOf } from '../src/index.ts';
import { replay } from './replay.ts';

const w = (text: string) => wordsOf(text);

describe('lines from a real recording of Chrome', () => {
  it('ends where the sentences end, one second later', () => {
    const lines = replay('track', 0);
    expect(lines.map(({ text }) => text).slice(0, 6)).toEqual([
      'good evening everybody and thank you for coming to our school tonight',
      'I teach Biology in the upper classes',
      'before we begin please switch your phone to silent but do not put the mobile',
      'tonight your phone will show you every word that I say in the language that you read best',
      'let me start with the simple question',
      'how much water did you drink today',
    ]);
    // "…to our school tonight." is over after 3.98 seconds.
    expect(lines[0]?.to).toBeLessThan(5);
    expect(lines.map(({ id }) => id)).toEqual(lines.map((_, i) => i));
  });
});

describe('two runs of the whole program with real Chrome', () => {
  it.each(['live-1', 'live-2'])(
    '%s has no line twice, although the text of Chrome jumps',
    (name) => {
      const lines = replay(name).map(({ text }) => text);
      expect(lines.length).toBeGreaterThan(11);
      expect(lines).toContain('last year we ask 200 and 40 families in this town hall');
      const threes = lines.flatMap((line) => {
        const words = w(line);
        return words.slice(2).map((_, i) => words.slice(i, i + 3).join(' '));
      });
      expect(threes.length - new Set(threes).size).toBe(0);
    },
  );
});

describe('Captions', () => {
  const says = (captions: Captions, text: string, from: number, session = 0) => {
    const words = text.split(' ');
    words.forEach((_, i) => {
      captions.hear(session, words.slice(0, i + 1).join(' '), from + i * 0.3);
    });
    return from + words.length * 0.3;
  };

  it('does not change a line that is done, even if the text changes', () => {
    const captions = new Captions();
    const at = says(captions, 'we asked 240 families here', 0);
    expect(captions.look(at + 1, 1)).toMatchObject([{ text: 'we asked 240 families here' }]);
    captions.hear(0, 'we asked two hundred and forty families here and they', at + 1.5);
    expect(captions.open?.text).toBe('and they');
  });

  it('waits for the words that are still on their way', () => {
    const captions = new Captions();
    const at = says(captions, 'this is the whole', 0);
    expect(captions.look(at, 0.6)).toEqual([]);
    captions.hear(0, 'this is the whole sentence', at + 0.2);
    expect(captions.look(at + 0.4, 1)).toMatchObject([{ text: 'this is the whole sentence' }]);
  });

  it('ends a line for somebody who never breathes', () => {
    const captions = new Captions();
    const lines = [];
    for (let i = 1; i <= 60; i++) {
      captions.hear(0, Array.from({ length: i }, (_, k) => `word${k}`).join(' '), i * 0.3);
      lines.push(...captions.look(i * 0.3, 0));
    }
    expect(lines.length).toBeGreaterThan(1);
    for (const { text } of lines) expect(text.split(' ').length).toBeLessThanOrEqual(23);
    const all = [...lines.map(({ text }) => text), captions.open?.text].join(' ');
    expect(all).toBe(Array.from({ length: 60 }, (_, k) => `word${k}`).join(' '));
  });

  it('gives a single word after a long silence', () => {
    const captions = new Captions();
    captions.hear(0, 'Welcome', 1);
    expect(captions.look(2.5, 1.2)).toEqual([]);
    expect(captions.look(3.8, 2.5)).toMatchObject([{ text: 'Welcome' }]);
  });

  it('ends lines although the microphone is too weak to notice the voice', () => {
    const captions = new Captions();
    const lines = [];
    for (let tick = 0; tick < 100; tick++) {
      const at = tick / 10;
      if (tick === 50) captions.hear(0, 'can you hear me', at);
      lines.push(...captions.look(at, at));
    }
    expect(lines).toMatchObject([{ text: 'can you hear me' }]);
  });

  it('goes on with the next listener without repeating or losing words', () => {
    const captions = new Captions();
    let at = says(captions, 'clean the bucket once a week with hot water', 0);
    // The second one began in the middle, and heard one word wrong.
    at = says(captions, 'bucket ones a week with hot water and a little lemon', at, 1);
    expect(captions.look(at + 1, 1)).toMatchObject([
      { text: 'clean the bucket once a week with hot water and a little lemon' },
    ]);
  });

  it('waits a moment when the text jumps, and keeps what it had', () => {
    const captions = new Captions();
    const at = says(captions, 'they keep it in open buckets', 0);
    captions.hear(0, 'in the sun', at);
    expect(captions.open?.text).toBe('they keep it in open buckets');
    // It was only for a moment.
    captions.hear(0, 'they keep it in open buckets in summer', at + 0.2);
    expect(captions.open?.text).toBe('they keep it in open buckets in summer');
    // This time the beginning does not come back.
    captions.hear(0, 'water becomes warm', at + 1);
    captions.look(at + 1.8, 0);
    captions.hear(0, 'water becomes warm soon', at + 1.9);
    expect(captions.open?.text).toBe(
      'they keep it in open buckets in summer water becomes warm soon',
    );
  });

  it('writes Urdu and Chinese as they are written', () => {
    const captions = new Captions();
    captions.hear(0, 'سب کو السلام علیکم', 0);
    expect(captions.end(1)).toMatchObject([{ text: 'سب کو السلام علیکم' }]);
    captions.hear(0, 'سب کو السلام علیکم 大家好 欢迎', 2);
    expect(captions.end(3)).toMatchObject([{ text: '大家好欢迎' }]);
  });
});

describe('overlap', () => {
  it.each([
    ['one two three four', 'three four five', 2],
    ['my name is Sara and I teach biology in', 'teach myology in the upper classes', 3],
    ['we asked families', 'something else entirely', 0],
    ['', 'good evening', 0],
    ['the water is warm', 'the water is warm', 4],
    // One word is missing in the second text.
    ['clean the bucket once a week with', 'bucket a week with hot water', 4],
  ])('%s | %s', (before, fresh, words) => {
    expect(overlap(w(before), w(fresh))).toBe(words);
  });
});

describe('withNames', () => {
  const names = [
    { heard: 'isra', right: 'Sara' },
    { heard: 'maryam be b', right: 'Maryam Bibi' },
    { heard: 'ali', right: 'Ali' },
  ];
  it('puts whole words right', () => {
    expect(withNames('my name Isra and maryam  be b likes quality', names)).toBe(
      'my name Sara and Maryam Bibi likes quality',
    );
  });
  it('takes signs as they are', () => {
    expect(withNames('c++ costs $1', [{ heard: 'c++', right: '$& C' }])).toBe('$& C costs $1');
  });
});
