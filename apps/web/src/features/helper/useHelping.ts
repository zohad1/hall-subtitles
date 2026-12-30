import type { Line } from '@hall/lines';
import { codeOf, type Text } from '@hall/wire';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { now } from '../../lib/clock.ts';
import { Listening, type Trouble } from '../../lib/listening.ts';
import { Writer } from '../../lib/writer.ts';

/** What is in the link of a helper. */
export function readLink([lang, hall, key, secret, grant]: string[]) {
  if (!lang || !hall || !key || !secret || !grant) return undefined;
  return { lang, hall, keys: { public: key, secret }, grant };
}
export type Link = NonNullable<ReturnType<typeof readLink>>;

/** Which hall it is follows from its key. */
export function useCode(link: Link | undefined) {
  const [code, setCode] = useState<string>();
  const hall = link?.hall;
  useEffect(() => {
    if (hall) codeOf(hall).then(setCode, () => {});
  }, [hall]);
  return code;
}

/** Sends the words of a helper, spoken or typed. */
export function useHelping(code: string, link: Link) {
  const [lines, setLines] = useState<Text[]>([]);
  const [open, setOpen] = useState('');
  const [isListening, setListening] = useState(false);
  const [isOnline, setOnline] = useState(true);
  const [trouble, setTrouble] = useState<Trouble>();
  const [writer, setWriter] = useState<Writer>();
  const listening = useRef<Listening>(undefined);
  const all = useRef<Text[]>([]);
  const { lang, hall, grant, keys } = link;

  // Nobody knows about this helper until the first line.
  const isBusy = isListening || lines.length > 0;
  useEffect(() => {
    if (!isBusy) return;
    const one = new Writer(code, { keys, hall, grant }, setOnline);
    one.write(lang, 'helper', all.current);
    setWriter(one);
    return () => void one.close();
  }, [isBusy, code, lang, hall, grant, keys]);
  useEffect(() => () => listening.current?.stop(), []);

  const show = useCallback(
    (done: Text[], moving?: Text) => {
      all.current = [...all.current, ...done];
      setLines(all.current);
      setOpen(moving?.text ?? '');
      writer?.write(lang, 'helper', moving ? [...all.current, moving] : all.current);
    },
    [writer, lang],
  );
  const latest = useRef(show);
  latest.current = show;

  const listen = useCallback(() => {
    // Numbers go on after the page was opened again.
    const first = Math.max(now(), (all.current.at(-1)?.id ?? 0) + 1);
    const start = now();
    const text = (line: Line): Text => ({
      id: first + line.id,
      at: Math.round(start + line.from * 1000),
      text: line.text,
      done: line.done,
    });
    setTrouble(undefined);
    setListening(true);
    listening.current = new Listening({
      lang,
      onLines: (done, moving) => latest.current(done.map(text), moving && text(moving)),
      onTrouble: (one) => {
        setTrouble(one);
        if (one && one !== 'internet') setListening(false);
      },
    });
    void listening.current.start();
  }, [lang]);
  const pause = useCallback(() => {
    listening.current?.stop();
    listening.current = undefined;
    setListening(false);
  }, []);
  const type = useCallback((words: string) => {
    const at = Math.max(now(), (all.current.at(-1)?.id ?? 0) + 1);
    latest.current([{ id: at, at, text: words, done: true }]);
  }, []);
  const level = useCallback(() => listening.current?.loudness ?? 0, []);
  return useMemo(
    () => ({ lines, open, isListening, isOnline, trouble, listen, pause, type, level }),
    [lines, open, isListening, isOnline, trouble, listen, pause, type, level],
  );
}
