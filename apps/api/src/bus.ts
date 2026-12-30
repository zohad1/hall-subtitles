import type { Sealed } from '../../../packages/wire/src/index.ts';

/** What the copies of the server tell each other. */
export type Message =
  | { type: 'notes'; notes: Sealed[] }
  /** How many phones read which language at the copy `from`. */
  | { type: 'readers'; from: string; readers: Record<string, number> };

/**
 * Connects the copies of the server. A provider may run more than one of them, and then the laptop
 * and a phone are perhaps not at the same one.
 */
export interface Bus {
  /** Sends to all other copies, not to this one. */
  publish(hall: string, message: Message): Promise<void>;
  /** Returns a function that ends it. */
  subscribe(hall: string, listener: (message: Message) => void): () => void;
  close(): Promise<void>;
}

/** For one copy, and for tests with several of them in one program. */
export class LocalBus implements Bus {
  static #shared = new Set<LocalBus>();
  #listeners = new Map<string, (message: Message) => void>();
  readonly #others: Set<LocalBus>;

  constructor(others: Set<LocalBus> = LocalBus.#shared) {
    this.#others = others.add(this);
  }

  async publish(hall: string, message: Message) {
    for (const bus of this.#others) if (bus !== this) bus.#listeners.get(hall)?.(message);
  }

  subscribe(hall: string, listener: (message: Message) => void) {
    this.#listeners.set(hall, listener);
    return () => void this.#listeners.delete(hall);
  }

  async close() {
    this.#others.delete(this);
  }
}
