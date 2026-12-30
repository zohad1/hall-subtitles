import type { Bus } from './bus.ts';
import { SupabaseBus } from './supabase.ts';

const { SUPABASE_URL, SUPABASE_KEY } = process.env;

export const config = {
  port: Number(process.env.PORT ?? 3005),
  host: process.env.HOST ?? '127.0.0.1',
  requestsPerMinute: Number(process.env.REQUESTS_PER_MINUTE ?? 1500),
  /** A function on Vercel may run for 300 seconds. */
  streamSeconds: Number(process.env.STREAM_SECONDS ?? 280),
};

/** Only needed if more than one copy of the server runs. */
export const bus: Bus | undefined =
  SUPABASE_URL && SUPABASE_KEY ? new SupabaseBus(SUPABASE_URL, SUPABASE_KEY) : undefined;
