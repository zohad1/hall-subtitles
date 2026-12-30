import { type Info, open, type Sealed, Sheet, type Shown } from '@hall/wire';
import { useEffect, useState } from 'react';
import { now, setClock } from './clock.ts';

/** Opens the stream of a hall and checks who wrote each note. */
export function follow(
  code: string,
  query: { lang?: string | undefined; also?: string | undefined },
  on: {
    note(note: NonNullable<Awaited<ReturnType<typeof open>>>, writer: string): void;
    readers?(readers: Record<string, number>): void;
    state?(isOnline: boolean): void;
  },
): () => void {
  const words = Object.entries(query).filter(([, value]) => value) as [string, string][];
  let source: EventSource;
  let again: ReturnType<typeof setTimeout> | undefined;
  // One after the other, so that they stay in order.
  let queue = Promise.resolve();
  const connect = () => {
    source = new EventSource(`/api/halls/${code}/stream?${new URLSearchParams(words)}`);
    source.addEventListener('hello', ({ data }) => {
      setClock(JSON.parse(data).now);
      on.state?.(true);
    });
    source.addEventListener('readers', ({ data }) => on.readers?.(JSON.parse(data)));
    source.addEventListener('note', ({ data }) => {
      const sealed: Sealed = JSON.parse(data);
      queue = queue
        .then(() => open(sealed, code, now()))
        .then((note) => note && on.note(note, sealed.key))
        .catch(() => {});
    });
    source.addEventListener('error', () => {
      on.state?.(false);
      // The browser tries again by itself, but not after an answer such as "the hall is full".
      if (source.readyState === EventSource.CLOSED) again = setTimeout(connect, 3000);
    });
  };
  connect();
  return () => {
    clearTimeout(again);
    source.close();
  };
}

export interface Page {
  info: Info | undefined;
  lines: Shown[];
  isOnline: boolean;
  /** True if these are the words of the speaker, because nobody translates yet. */
  isOriginal: boolean;
}

/** The lines of a hall in one language. Without one, it shows the words of the speaker. */
export function usePage(code: string, lang?: string): Page {
  const [info, setInfo] = useState<Info>();
  const [page, setPage] = useState<{ key: string; lines: Shown[] }>({ key: '', lines: [] });
  const [isOnline, setOnline] = useState(true);
  const isReady = !lang || !info || info.langs.includes(lang);
  const shown = (isReady && lang) || (info?.spoken ?? '');
  const key = `${code} ${shown}`;
  useEffect(() => {
    const sheet = new Sheet(shown);
    let late: ReturnType<typeof setTimeout> | undefined;
    const stop = follow(
      code,
      { lang, also: !lang || shown === lang ? undefined : shown },
      {
        note: (note, writer) => {
          if (!sheet.take(note, writer)) return;
          if (note.kind === 'info') setInfo(note);
          setPage({ key: `${code} ${shown}`, lines: sheet.lines });
        },
        // A stream ends every few minutes. That is not worth a word.
        state: (isGood) => {
          clearTimeout(late);
          if (isGood) setOnline(true);
          else late = setTimeout(() => setOnline(false), 4000);
        },
      },
    );
    return () => {
      clearTimeout(late);
      stop();
    };
  }, [code, lang, shown]);
  return { info, lines: page.key === key ? page.lines : [], isOnline, isOriginal: !isReady };
}
