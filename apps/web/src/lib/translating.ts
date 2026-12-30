interface Translator {
  translate(text: string): Promise<string>;
  destroy(): void;
}
interface Pair {
  sourceLanguage: string;
  targetLanguage: string;
}
interface TranslatorFactory {
  availability(pair: Pair): Promise<'unavailable' | 'downloadable' | 'downloading' | 'available'>;
  create(options: Pair & { monitor?: (monitor: EventTarget) => void }): Promise<Translator>;
}

const factory = (globalThis as unknown as { Translator?: TranslatorFactory }).Translator;

export const hasTranslator = () => Boolean(factory);

/** Can it start without asking? Otherwise it first has to download a language, after a click. */
export async function isAtHand(from: string, to: string): Promise<boolean> {
  const pair = { sourceLanguage: from, targetLanguage: to };
  return (await factory?.availability(pair).catch(() => undefined)) === 'available';
}

/** Translates one line after the other on this computer. Nothing goes over the internet. */
export class Translating {
  readonly #translator: Translator;
  #queue: Promise<unknown> = Promise.resolve();
  #waiting = 0;

  private constructor(translator: Translator) {
    this.#translator = translator;
  }

  static async start(from: string, to: string, onProgress: (part: number) => void) {
    if (!factory) throw new Error('This browser has no translator.');
    const translator = await factory.create({
      sourceLanguage: from,
      targetLanguage: to,
      monitor: (monitor) =>
        monitor.addEventListener('downloadprogress', (event) =>
          onProgress((event as ProgressEvent).loaded),
        ),
    });
    return new Translating(translator);
  }

  /** Undefined if it did not work. Then the line is missing, but the next one comes. */
  translate(text: string): Promise<string | undefined> {
    this.#waiting++;
    const result = this.#queue.then(() => this.#translator.translate(text)).catch(() => undefined);
    this.#queue = result.finally(() => this.#waiting--);
    return result;
  }

  /** Lines that are not translated yet. */
  get waiting() {
    return this.#waiting;
  }

  stop() {
    this.#translator.destroy();
  }
}
