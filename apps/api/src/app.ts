import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance } from 'fastify';
import type { Sealed } from '../../../packages/wire/src/index.ts';
import { type Bus, LocalBus } from './bus.ts';
import { Halls } from './halls.ts';

interface Options {
  /** From one address. All phones of a school have the same one. */
  requestsPerMinute: number;
  /** Seconds until a phone has to connect again. */
  streamSeconds: number;
  bus?: Bus;
  logger?: boolean;
  /** Takes the address of a visitor from the header that the proxy sets. */
  isBehindProxy?: boolean;
}

const CODE = '^[a-hj-km-np-z2-9]{16}$';
const LANG = '^[a-z]{2,3}(-[A-Za-z]{2,4})?$';
/** Phones at one hall, and at one copy of the server. */
const [HALL, ALL] = [1000, 4000];
/** A phone that does not take its data any more must not fill the memory. */
const STUCK = 256 * 1024;

const text = { type: 'string', maxLength: 120 } as const;
const sealed = {
  type: 'object',
  additionalProperties: false,
  required: ['key', 'body', 'sig'],
  properties: {
    key: text,
    body: { type: 'string', maxLength: 40_000 },
    sig: text,
    hall: text,
    grant: text,
  },
} as const;

export async function createApp(options: Options): Promise<FastifyInstance> {
  const { requestsPerMinute, streamSeconds, logger = false, isBehindProxy = false } = options;
  const { bus = new LocalBus() } = options;
  const app = Fastify({
    trustProxy: isBehindProxy,
    // The code of a hall is not written down, and neither is who asked.
    logger: logger
      ? { serializers: { req: ({ method, routeOptions }) => ({ method, url: routeOptions?.url }) } }
      : false,
    bodyLimit: 240_000,
    forceCloseConnections: true,
    // Wrong fields are refused, not silently dropped.
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false } },
  });
  await app.register(rateLimit, { max: requestsPerMinute, timeWindow: '1 minute' });
  const halls = new Halls(bus);
  app.addHook('onClose', async () => {
    halls.close();
    await bus.close();
  });

  app.setErrorHandler((error: Error & { statusCode?: number }, request, reply) => {
    const status = error.statusCode ?? 500;
    if (status >= 500) request.log.error(error);
    const message = status === 500 ? 'The server is not available.' : error.message;
    return reply.code(status).send({ error: { message } });
  });
  const refuse = (status: number, message: string) =>
    Object.assign(new Error(message), { statusCode: status });

  app.get('/api/health', async () => ({ status: 'ok' }));

  const params = {
    type: 'object',
    properties: { code: { type: 'string', pattern: CODE } },
  } as const;

  /** The laptop, or a helper, sends new lines. */
  app.post<{ Params: { code: string }; Body: { notes: Sealed[] } }>(
    '/api/halls/:code/notes',
    {
      schema: {
        params,
        body: {
          type: 'object',
          additionalProperties: false,
          required: ['notes'],
          properties: { notes: { type: 'array', minItems: 1, maxItems: 50, items: sealed } },
        },
      },
    },
    async ({ params: { code }, body }) => {
      if (!(await halls.publish(code, body.notes)))
        throw refuse(403, 'This does not come from the speaker of this hall.');
      return { now: Date.now() };
    },
  );

  /** A stream of lines. Without a language it is for the laptop, which wants to see all of them. */
  app.get<{ Params: { code: string }; Querystring: { lang?: string; also?: string } }>(
    '/api/halls/:code/stream',
    {
      schema: {
        params,
        querystring: {
          type: 'object',
          additionalProperties: false,
          properties: {
            lang: { type: 'string', pattern: LANG },
            also: { type: 'string', pattern: LANG },
          },
        },
      },
    },
    ({ params: { code }, query, raw }, reply) => {
      if (halls.size >= ALL || halls.sizeOf(code) >= HALL)
        throw refuse(503, 'This hall is full. Try again in a minute.');
      reply.hijack();
      const response = reply.raw;
      response.writeHead(200, {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-cache, no-transform',
        'x-accel-buffering': 'no',
      });
      const send = (event: string, data: unknown) => {
        if (response.writableLength > STUCK) response.destroy();
        else response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      };
      // Phones with a wrong clock can still tell which notes are new.
      response.write(`retry: ${500 + Math.round(Math.random() * 1500)}\n`);
      send('hello', { now: Date.now() });
      const leave = halls.join(code, { ...query, lang: query.lang, send });
      const beat = setInterval(() => response.write(':\n\n'), 20_000);
      // Not all at the same moment.
      const life = streamSeconds * (0.85 + Math.random() * 0.15);
      const end = setTimeout(stop, life * 1000);
      raw.on('close', stop);
      response.on('close', stop);
      // On Vercel, a phone that leaves is an error of the request, and the answer stays open
      // until we end it.
      raw.on('error', stop);
      function stop() {
        clearInterval(beat);
        clearTimeout(end);
        void leave().then(() => {
          if (!response.writableEnded) response.end();
        });
      }
    },
  );

  return app;
}
