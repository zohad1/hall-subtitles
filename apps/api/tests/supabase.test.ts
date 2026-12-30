import type { AddressInfo } from 'node:net';
import { afterEach, expect, it, vi } from 'vitest';
import { type WebSocket, WebSocketServer } from 'ws';
import type { Message } from '../src/bus.ts';
import { SupabaseBus } from '../src/supabase.ts';

/** A broadcast goes in as a frame of kind 3 and comes out as one of kind 4, with fewer fields. */
function forward(raw: Buffer) {
  const [kind, join = 0, ref = 0, topic = 0, event = 0, meta = 0, encoding = 0] = raw;
  expect(kind).toBe(3);
  const from = 7 + join + ref;
  const rest = raw.subarray(from);
  return {
    topic: rest.subarray(0, topic).toString(),
    frame: Buffer.concat([Buffer.from([4, topic, event, meta, encoding]), rest]),
  };
}

/** Speaks as much of the protocol of Supabase Realtime as a broadcast needs. */
async function fakeRealtime() {
  const server = new WebSocketServer({ port: 0, host: '127.0.0.1' });
  await new Promise((resolve) => server.once('listening', resolve));
  const joined = new Map<WebSocket, Set<string>>();
  const keys: (string | null)[] = [];
  server.on('connection', (socket, request) => {
    keys.push(new URL(request.url ?? '', 'http://x').searchParams.get('apikey'));
    joined.set(socket, new Set());
    socket.on('close', () => joined.delete(socket));
    socket.on('message', (raw: Buffer, isBinary) => {
      if (isBinary) {
        const { topic, frame } = forward(raw);
        for (const [other, topics] of joined)
          if (other !== socket && topics.has(topic)) other.send(frame);
        return;
      }
      const [join, ref, topic, event] = JSON.parse(String(raw));
      const reply = { status: 'ok', response: { postgres_changes: [] } };
      if (event === 'phx_join') joined.get(socket)?.add(topic);
      if (event === 'phx_leave') joined.get(socket)?.delete(topic);
      socket.send(JSON.stringify([join, ref, topic, 'phx_reply', reply]));
    });
  });
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { url, keys, joined, close: () => server.close() };
}

const open: (() => unknown)[] = [];
afterEach(async () => {
  for (const close of open.splice(0)) await close();
});

it('carries messages between two copies of the server, but not back', async () => {
  const realtime = await fakeRealtime();
  const [one, two] = [new SupabaseBus(realtime.url, 'k'), new SupabaseBus(realtime.url, 'k')];
  open.push(
    () => one.close(),
    () => two.close(),
    realtime.close,
  );
  const heard: Record<string, Message[]> = { one: [], two: [], other: [] };
  one.subscribe('a', (message) => heard.one?.push(message));
  const leave = two.subscribe('a', (message) => heard.two?.push(message));
  two.subscribe('b', (message) => heard.other?.push(message));
  await vi.waitFor(
    () => expect([...realtime.joined.values()].map((s) => s.size).sort()).toEqual([1, 2]),
    4000,
  );
  const message: Message = { type: 'readers', from: 'one', readers: { ur: 3 } };
  await one.publish('a', message);
  await vi.waitFor(() => expect(heard.two).toEqual([message]));
  expect(heard.one).toEqual([]);
  expect(heard.other).toEqual([]);
  expect(realtime.keys).toEqual(['k', 'k']);
  leave();
  await vi.waitFor(() => expect([...realtime.joined.values()].map((s) => s.size)).toEqual([1, 1]));
});
