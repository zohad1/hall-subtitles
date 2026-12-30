import { type RealtimeChannel, RealtimeClient } from '@supabase/realtime-js';
import type { Bus, Message } from './bus.ts';

const EVENT = 'hall';

/**
 * Uses the broadcast of Supabase Realtime. Only the server knows the key. Nothing is stored there,
 * and each message is signed, so it does not have to be trusted either.
 */
export class SupabaseBus implements Bus {
  readonly #client: RealtimeClient;
  #channels = new Map<string, { channel: RealtimeChannel; ready: Promise<void>; uses: number }>();

  constructor(url: string, key: string) {
    this.#client = new RealtimeClient(`${url.replace(/^http/, 'ws')}/realtime/v1`, {
      params: { apikey: key },
    });
  }

  #open(hall: string) {
    let entry = this.#channels.get(hall);
    if (!entry) {
      const channel = this.#client.channel(`hall:${hall}`, {
        config: { broadcast: { self: false } },
      });
      const { promise: ready, resolve } = Promise.withResolvers<void>();
      entry = { channel, ready, uses: 0 };
      this.#channels.set(hall, entry);
      // Listeners have to be there before it joins.
      queueMicrotask(() => channel.subscribe((status) => status === 'SUBSCRIBED' && resolve()));
    }
    entry.uses++;
    return entry;
  }

  #close(hall: string) {
    const entry = this.#channels.get(hall);
    if (!entry || --entry.uses > 0) return;
    this.#channels.delete(hall);
    void this.#client.removeChannel(entry.channel);
  }

  async publish(hall: string, message: Message) {
    const { channel, ready } = this.#open(hall);
    try {
      // A lost message is not a disaster: the whole page comes again some seconds later.
      await Promise.race([ready, new Promise((resolve) => setTimeout(resolve, 3000).unref())]);
      await channel.send({ type: 'broadcast', event: EVENT, payload: message });
    } finally {
      // The next one comes soon. Until then the channel stays open.
      setTimeout(() => this.#close(hall), 60_000).unref();
    }
  }

  subscribe(hall: string, listener: (message: Message) => void) {
    const { channel } = this.#open(hall);
    channel.on('broadcast', { event: EVENT }, ({ payload }) => listener(payload as Message));
    return () => this.#close(hall);
  }

  async close() {
    await this.#client.removeAllChannels();
    await this.#client.disconnect();
  }
}
