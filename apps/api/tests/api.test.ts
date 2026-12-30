import type { IncomingMessage } from 'node:http';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newKeys } from '../../../packages/wire/src/index.ts';
import { createApp } from '../src/app.ts';
import { LocalBus } from '../src/bus.ts';
import { read, speaker } from './talk.ts';

const apps: FastifyInstance[] = [];
async function start(options: Partial<Parameters<typeof createApp>[0]> = {}) {
  const bus = options.bus ?? new LocalBus(new Set());
  const app = await createApp({ requestsPerMinute: 100_000, streamSeconds: 60, ...options, bus });
  await app.listen({ port: 0, host: '127.0.0.1' });
  apps.push(app);
  return app;
}
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

describe('a talk', () => {
  it('reaches the phones of its language, and the laptop sees all', async () => {
    const app = await start();
    const { code, say, about, send } = await speaker();
    const [english, urdu, laptop] = await Promise.all([
      read(app, code, 'en'),
      read(app, code, 'ur'),
      read(app, code),
    ]);
    const { statusCode } = await send(app, [
      about('Clean water'),
      say('Good evening'),
      say('شام بخیر', 'ur'),
    ]);
    expect(statusCode).toBe(200);
    await vi.waitFor(() =>
      expect(laptop.texts()).toEqual(['Clean water', 'Good evening', 'شام بخیر']),
    );
    await vi.waitFor(() => expect(english.texts()).toEqual(['Clean water', 'Good evening']));
    await vi.waitFor(() => expect(urdu.texts()).toEqual(['Clean water', 'شام بخیر']));
    await vi.waitFor(
      () =>
        expect(laptop.events.findLast(({ event }) => event === 'readers')?.data).toEqual({
          en: 1,
          ur: 1,
        }),
      4000,
    );
  });

  it('gives the last page to a phone that comes late', async () => {
    const app = await start();
    const { code, say, about, send } = await speaker();
    await send(app, [about('Clean water'), say('old')]);
    await send(app, [say('the whole page', 'en', true)]);
    await send(app, [say('and one more')]);
    const late = await read(app, code, 'en');
    await vi.waitFor(() =>
      expect(late.texts()).toEqual(['Clean water', 'the whole page', 'and one more']),
    );
  });

  it('works if the laptop and the phone are at different copies of the server', async () => {
    const others = new Set<LocalBus>();
    const [one, two] = [
      await start({ bus: new LocalBus(others) }),
      await start({ bus: new LocalBus(others) }),
    ];
    const { code, say, send } = await speaker();
    const [phone, laptop] = [await read(two, code, 'en'), await read(one, code)];
    await send(one, [say('Good evening')]);
    await vi.waitFor(() => expect(phone.texts()).toEqual(['Good evening']));
    await vi.waitFor(
      () =>
        expect(laptop.events.findLast(({ event }) => event === 'readers')?.data).toEqual({ en: 1 }),
      4000,
    );
  });

  it('takes nothing from a stranger, not even over the bus', async () => {
    const others = new Set<LocalBus>();
    const app = await start({ bus: new LocalBus(others) });
    const { code, say, send } = await speaker();
    const phone = await read(app, code, 'en');
    const { statusCode, body } = await send(app, [say('Buy my watch')], { keys: await newKeys() });
    expect(statusCode).toBe(403);
    expect(JSON.parse(body).error.message).toBe(
      'This does not come from the speaker of this hall.',
    );
    const outside = new LocalBus(others);
    await outside.publish(code, { type: 'notes', notes: [{ key: 'x', body: '{}', sig: 'y' }] });
    await send(app, [say('Good evening')]);
    await vi.waitFor(() => expect(phone.texts()).toEqual(['Good evening']));
  });

  it('refuses wrong requests', async () => {
    const app = await start();
    const { code, say, send } = await speaker();
    const post = (payload: object) =>
      app.inject({ method: 'POST', url: `/api/halls/${code}/notes`, payload });
    expect((await post({})).statusCode).toBe(400);
    expect((await post({ notes: [] })).statusCode).toBe(400);
    expect((await post({ notes: [{ key: 1, body: '', sig: '' }] })).statusCode).toBe(400);
    expect((await post({ notes: [{ key: '', body: '', sig: '', more: 1 }] })).statusCode).toBe(400);
    expect(
      (
        await send(
          app,
          Array.from({ length: 51 }, () => say('x')),
        )
      ).statusCode,
    ).toBe(400);
    expect((await app.inject('/api/halls/nothing/stream')).statusCode).toBe(400);
    expect((await app.inject(`/api/halls/${code}/stream?lang=<b>`)).statusCode).toBe(400);
  });

  it('limits how often one address may ask', async () => {
    const app = await start({ requestsPerMinute: 2 });
    const codes = [];
    for (let i = 0; i < 3; i++) codes.push((await app.inject('/api/health')).statusCode);
    expect(codes).toEqual([200, 200, 429]);
  });

  it('forgets a phone that leaves, if the provider only reports an error', async () => {
    const app = await start();
    const requests: IncomingMessage[] = [];
    app.server.on('request', (request) => requests.push(request));
    const { code } = await speaker();
    const laptop = await read(app, code);
    const phone = await read(app, code, 'en');
    const readers = () => laptop.events.filter(({ event }) => event === 'readers').at(-1)?.data;
    await vi.waitFor(() => expect(readers()).toEqual({ en: 1 }), 5000);
    requests.find(({ url }) => url?.endsWith('lang=en'))?.emit('error', new Error('aborted'));
    await vi.waitFor(() => expect(phone.isOver()).toBe(true));
    await vi.waitFor(() => expect(readers()).toEqual({}), 5000);
  });

  it('tells the other copies that its last phone is gone, before the answer ends', async () => {
    const buses = new Set<LocalBus>();
    const [one, two] = [
      await start({ bus: new LocalBus(buses) }),
      await start({ bus: new LocalBus(buses) }),
    ];
    const { code } = await speaker();
    const laptop = await read(one, code);
    const phone = await read(two, code, 'en');
    const readers = () => laptop.events.filter(({ event }) => event === 'readers').at(-1)?.data;
    await vi.waitFor(() => expect(readers()).toEqual({ en: 1 }), 5000);
    const before = Date.now();
    phone.stop();
    await vi.waitFor(() => expect(readers()).toEqual({}));
    // Not only with the next round, two seconds later.
    expect(Date.now() - before).toBeLessThan(900);
  });

  it('ends a stream before the provider does, and forgets the phone', async () => {
    const app = await start({ streamSeconds: 1 });
    const { code } = await speaker();
    const phone = await read(app, code, 'en');
    await vi.waitFor(() => expect(phone.isOver()).toBe(true), 3000);
  });
});
