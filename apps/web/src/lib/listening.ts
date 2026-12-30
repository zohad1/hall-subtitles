import { Captions, type Line, type Name, Pauses, Turns, withNames } from '@hall/lines';
import { speechTag } from './languages.ts';

export type Trouble = 'unsupported' | 'microphone' | 'language' | 'internet';

interface Options {
  lang: string;
  device?: string | undefined;
  names?: readonly Name[];
  /** Lines that are done, and the one that is not. */
  onLines(done: Line[], open: Line | undefined): void;
  onTrouble(trouble: Trouble | undefined): void;
}

interface Recognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(track?: MediaStreamTrack): void;
  stop(): void;
  abort(): void;
}
type RecognitionResults = Event & { results: ArrayLike<ArrayLike<{ transcript: string }>> };

const scope = globalThis as unknown as {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
const Recognizer = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;

export const canListen = () => Boolean(Recognizer && navigator.mediaDevices);

/** From version 135 on, Chrome can listen to one microphone two times at once. */
function canShare() {
  const version = /Chrome\/(\d+)/.exec(navigator.userAgent)?.[1];
  return Number(version) >= 135 && !isPhone();
}
/** On a phone, only one program can use the microphone. */
const isPhone = () => /Android|iPhone|iPad/.test(navigator.userAgent);

const ERRORS: Record<string, Trouble> = {
  'not-allowed': 'microphone',
  'audio-capture': 'microphone',
  'service-not-allowed': 'unsupported',
  'language-not-supported': 'language',
};

/** Listens to a microphone until it is stopped, and gives calm lines. */
export class Listening {
  /** From 0 to 1, for the picture of the microphone. */
  loudness = 0;
  readonly #options: Options;
  readonly #isAlone = !canShare();
  readonly #captions: Captions;
  readonly #turns: Turns;
  readonly #pauses = new Pauses();
  readonly #start = performance.now();
  #sessions = new Map<number, Recognition>();
  #stream: MediaStream | undefined;
  #audio: AudioContext | undefined;
  #timer: ReturnType<typeof setInterval> | undefined;
  #heard = 0;
  #shown = '';
  #trouble: Trouble | undefined;
  #isOver = false;

  constructor(options: Options) {
    this.#options = options;
    this.#captions = new Captions(!this.#isAlone);
    this.#turns = new Turns(
      {
        start: (id) => this.#begin(id),
        stop: (id) => this.#sessions.get(id)?.stop(),
        text: (id, text, at) => this.#captions.hear(id, text, at),
      },
      this.#isAlone,
    );
  }

  async start(): Promise<void> {
    if (!Recognizer) return this.#tell('unsupported');
    if (isPhone()) {
      // No loudness here. Nobody speaks if no word comes.
      this.#timer = setInterval(() => {
        const quiet = Math.max(0, this.#now - this.#heard - 0.7);
        this.loudness = quiet ? 0 : 0.5;
        this.#tick(quiet);
      }, 100);
      return;
    }
    const { device } = this.#options;
    try {
      this.#stream = await navigator.mediaDevices.getUserMedia({
        audio: { ...(device && { deviceId: { exact: device } }), autoGainControl: true },
      });
    } catch {
      return this.#tell('microphone');
    }
    if (this.#isOver) return this.stop();
    this.#audio = new AudioContext();
    await this.#audio.audioWorklet.addModule('/loudness.js');
    const meter = new AudioWorkletNode(this.#audio, 'loudness', { numberOfOutputs: 0 });
    let count = 0;
    meter.port.onmessage = ({ data }: MessageEvent<number>) => {
      this.#pauses.hear(data, this.#now);
      this.loudness += (Math.min(1, data * 6) - this.loudness) * 0.3;
      if (++count % 5 === 0) this.#tick(this.#pauses.quiet(this.#now));
    };
    this.#audio.createMediaStreamSource(this.#stream).connect(meter);
    // Somebody pulls the cable of the microphone.
    this.#stream.getAudioTracks()[0]?.addEventListener('ended', () => this.#tell('microphone'));
  }

  stop(): void {
    if (!this.#isOver) this.#options.onLines(this.#named(this.#captions.end(this.#now)), undefined);
    this.#isOver = true;
    clearInterval(this.#timer);
    for (const session of this.#sessions.values()) session.abort();
    this.#sessions.clear();
    for (const track of this.#stream?.getTracks() ?? []) track.stop();
    void this.#audio?.close();
    this.#audio = undefined;
  }

  /** Seconds, also in the lines. */
  get #now() {
    return (performance.now() - this.#start) / 1000;
  }

  #named(lines: Line[]) {
    const { names = [] } = this.#options;
    return lines.map((line) => ({ ...line, text: withNames(line.text, names) }));
  }

  #tick(quiet: number) {
    if (this.#isOver) return;
    this.#turns.tick(this.#now, quiet);
    const done = this.#captions.look(this.#now, quiet);
    const { open } = this.#captions;
    const shown = `${open?.id} ${open?.text}`;
    if (done.length || shown !== this.#shown) {
      this.#shown = shown;
      this.#options.onLines(this.#named(done), open && this.#named([open])[0]);
    }
    if (!this.#trouble || this.#trouble === 'internet')
      this.#tell(this.#turns.inTrouble ? 'internet' : undefined);
  }

  #begin(id: number) {
    if (!Recognizer) return;
    const session = new Recognizer();
    session.lang = speechTag(this.#options.lang);
    // On Android, long sessions say everything twice.
    session.continuous = !isPhone();
    session.interimResults = true;
    session.addEventListener('result', (event) => {
      const results = Array.from((event as RecognitionResults).results);
      this.#heard = this.#now;
      this.#turns.heard(id, results.map((one) => one[0]?.transcript ?? '').join(' '), this.#now);
    });
    session.addEventListener('error', (event) => {
      const trouble = ERRORS[(event as Event & { error: string }).error];
      if (trouble) this.#tell(trouble);
    });
    const end = () => {
      if (this.#sessions.delete(id) && !this.#isOver) this.#turns.ended(id, this.#now);
    };
    session.addEventListener('end', end);
    this.#sessions.set(id, session);
    try {
      const track = this.#isAlone ? undefined : this.#stream?.getAudioTracks()[0];
      if (track) session.start(track);
      else session.start();
    } catch {
      setTimeout(end);
    }
  }

  #tell(trouble: Trouble | undefined) {
    if (trouble === this.#trouble) return;
    this.#trouble = trouble;
    this.#options.onTrouble(trouble);
    if (trouble && trouble !== 'internet') this.stop();
  }
}
