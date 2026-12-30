import { createApp } from './app.ts';
import { bus, config } from './config.ts';

const { port, host, ...options } = config;
const app = await createApp({ ...options, bus, logger: true });
await app.listen({ port, host });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    process.exit(0);
  });
}
