import type { Name } from '@hall/lines';
import { LIMITS } from '@hall/wire';
import { type FormEvent, useEffect, useState } from 'react';
import { ownLanguage } from '../../lib/languages.ts';
import { canListen } from '../../lib/listening.ts';
import type { Talk } from '../../lib/stage.ts';
import { LanguageSelect } from '../../parts/LanguageSelect.tsx';
import { Logo } from '../../parts/Logo.tsx';
import styles from './Setup.module.css';

interface Props {
  old: Talk | undefined;
  onStart(talk: Talk): void;
  onGoOn(): void;
  onForget(): void;
}

/** "isra = Sara", one on each line. */
function namesFrom(text: string): Name[] {
  return text
    .split('\n')
    .map((line) => line.split('=').map((part) => part.trim()))
    .flatMap(([heard, right]) => (heard && right ? [{ heard, right }] : []))
    .slice(0, 100);
}

export function Setup({ old, onStart, onGoOn, onForget }: Props) {
  const [title, setTitle] = useState('');
  const [spoken, setSpoken] = useState(ownLanguage);
  const [names, setNames] = useState('');
  const [device, setDevice] = useState('');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  useEffect(() => {
    const look = async () => {
      const all = (await navigator.mediaDevices?.enumerateDevices().catch(() => [])) ?? [];
      // Without permission they have no names yet.
      setDevices(all.filter(({ kind, label }) => kind === 'audioinput' && label));
    };
    void look();
    navigator.mediaDevices?.addEventListener('devicechange', look);
    return () => navigator.mediaDevices?.removeEventListener('devicechange', look);
  }, []);
  const start = (event: FormEvent) => {
    event.preventDefault();
    onStart({
      title: title.trim() || 'Talk',
      spoken,
      names: namesFrom(names),
      device: device || undefined,
    });
  };
  return (
    <div className={styles.setup}>
      <header>
        <Logo />
      </header>
      <main>
        <h1>Your talk</h1>
        {!canListen() && (
          <p className={styles.warning} role="alert">
            This browser cannot turn speech into words. Open this page in Chrome on a computer.
          </p>
        )}
        {old && (
          <section className={styles.old}>
            <p>
              You were in the middle of <b>{old.title}</b>. The code on the wall still works.
            </p>
            <div>
              <button className="button main" type="button" onClick={onGoOn}>
                Go on
              </button>
              <button className="button" type="button" onClick={onForget}>
                Throw it away
              </button>
            </div>
          </section>
        )}
        <form onSubmit={start}>
          <label className="field">
            What is it about?
            <input
              value={title}
              maxLength={LIMITS.title}
              placeholder="Clean water at home"
              onChange={({ target }) => setTitle(target.value)}
            />
          </label>
          <label className="field" htmlFor="spoken">
            Which language does the speaker speak?
            <LanguageSelect id="spoken" value={spoken} onChange={setSpoken} />
          </label>
          {devices.length > 1 && (
            <label className="field">
              Microphone
              <select value={device} onChange={({ target }) => setDevice(target.value)}>
                <option value="">The usual one</option>
                {devices
                  .filter(({ deviceId }) => deviceId !== 'default' && deviceId !== 'communications')
                  .map(({ deviceId, label }) => (
                    <option key={deviceId} value={deviceId}>
                      {label}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <details>
            <summary>Names that are often written wrong</summary>
            <label className="field">
              What is heard = what is right
              <small>One on each line. Say them once before the talk and see what comes.</small>
              <textarea
                rows={4}
                value={names}
                spellCheck={false}
                placeholder={'isra = Sara\nmaryam be b = Maryam Bibi'}
                onChange={({ target }) => setNames(target.value)}
              />
            </label>
          </details>
          <button className="button main" type="submit">
            Open the hall
          </button>
          <p className={styles.note}>
            Nobody hears anything yet. The microphone begins when you say so. Chrome then sends the
            sound to Google to turn it into words.
          </p>
        </form>
      </main>
    </div>
  );
}
