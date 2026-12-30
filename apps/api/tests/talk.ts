import type { AddressInfo } from 'node:net';
import type { FastifyInstance } from 'fastify';
import {
  codeOf,
  type Note,
  newKeys,
  type Pen,
  type Sealed,
  seal,
} from '../../../packages/wire/src/index.ts';

/** A phone: collects everything that a stream sends. */
export async function read(app: FastifyInstance, code: string, lang?: string) {
  const { port } = app.server.address() as AddressInfo;
  const stop = new AbortController();
  const query = lang ? `?lang=${lang}` : '';
  const response = await fetch(`http://127.0.0.1:${port}/api/halls/${code}/stream${query}`, {
    signal: stop.signal,
  });
  const events: { event: string; data: unknown }[] = [];
  let isOver = false;
  const pump = async () => {
    const decoder = new TextDecoder();
    let rest = '';
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      const parts = (rest + decoder.decode(chunk, { stream: true })).split('\n\n');
      rest = parts.pop() ?? '';
      for (const part of parts) {
        const event = /^event: (.*)$/m.exec(part)?.[1];
        const data = /^data: (.*)$/m.exec(part)?.[1];
        if (event && data) events.push({ event, data: JSON.parse(data) });
      }
    }
  };
  pump()
    .catch(() => {})
    .finally(() => {
      isOver = true;
    });
  return {
    status: response.status,
    events,
    texts: () =>
      events
        .filter(({ event }) => event === 'note')
        .map(({ data }) => JSON.parse((data as Sealed).body) as Note)
        .flatMap((note) =>
          note.kind === 'words' ? note.lines.map(({ text }) => text) : [note.title],
        ),
    isOver: () => isOver,
    stop: () => stop.abort(),
  };
}

/** The laptop of a speaker. */
export async function speaker() {
  const keys = await newKeys();
  const code = await codeOf(keys.public);
  let n = 0;
  const common = () => ({ hall: code, n: ++n, at: Date.now() });
  const say = (text: string, lang = 'en', whole = false): Note => ({
    ...common(),
    kind: 'words',
    lang,
    by: 'voice',
    whole,
    lines: [{ id: n, at: Date.now(), text, done: true }],
  });
  const about = (title: string): Note => ({
    ...common(),
    kind: 'info',
    title,
    spoken: 'en',
    langs: ['en', 'ur'],
    removed: [],
    over: false,
  });
  const send = async (app: FastifyInstance, notes: Note[], pen: Pen = { keys }) =>
    app.inject({
      method: 'POST',
      url: `/api/halls/${code}/notes`,
      payload: { notes: await Promise.all(notes.map((note) => seal(note, pen))) },
    });
  return { keys, code, say, about, send };
}
