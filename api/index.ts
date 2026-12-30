import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../apps/api/src/app.ts';
import { bus, config } from '../apps/api/src/config.ts';

/**
 * The same server as `apps/api`, as one function on Vercel.
 *
 * Vercel compiles each file to JavaScript, but a package of this repository still points to its
 * TypeScript. So everything that runs here is imported by its path, not by the name of the package.
 */
const { requestsPerMinute, streamSeconds } = config;
const options = { requestsPerMinute, streamSeconds, logger: true, isBehindProxy: true };
const app = await createApp({ ...options, bus });
await app.ready();

export default (request: IncomingMessage, response: ServerResponse) => {
  app.server.emit('request', request, response);
};
