import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { saveSubtitles, saveText } from '../../lib/files.ts';
import { languageOf } from '../../lib/languages.ts';
import type { Trouble } from '../../lib/listening.ts';
import { hallLink, inFours, isOnlyHere } from '../../lib/route.ts';
import type { Helper, Stage } from '../../lib/stage.ts';
import { Logo } from '../../parts/Logo.tsx';
import { Meter } from '../../parts/Meter.tsx';
import { Qr } from '../../parts/Qr.tsx';
import styles from './Console.module.css';
import { InviteDialog } from './InviteDialog.tsx';
import { Languages } from './Languages.tsx';

const TROUBLES: Record<Trouble, string> = {
  unsupported: 'This browser cannot turn speech into words. Use Chrome on a computer.',
  microphone: 'The microphone does not work. Allow it in the browser, and look at the cable.',
  language: 'Chrome cannot listen to this language.',
  internet: 'Chrome does not reach its speech service. Is the internet working? It keeps trying.',
};

export function Console({ stage }: { stage: Stage }) {
  const state = useSyncExternalStore(stage.subscribe, stage.snapshot);
  const { code, talk } = stage;
  const [helper, setHelper] = useState<Helper>();
  const [isSure, setSure] = useState(false);
  const level = useCallback(() => stage.loudness, [stage]);
  const lines = state.texts[talk.spoken] ?? [];
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    page.current?.scrollTo({ top: page.current.scrollHeight });
  }, [lines.length, state.open]);
  useEffect(() => {
    if (!state.isListening) return;
    const lock = navigator.wakeLock?.request('screen').catch(() => undefined);
    return () => void lock?.then((one) => one?.release());
  }, [state.isListening]);
  const language = languageOf(talk.spoken);

  return (
    <div className={styles.console}>
      <header className={styles.top}>
        <Logo />
        <h1>{talk.title}</h1>
        {!state.isOver && (
          <a className="button small" href={`#/wall/${code}`} target="_blank" rel="noreferrer">
            Show on the wall
          </a>
        )}
      </header>
      <main className={styles.main}>
        <section className={styles.words} aria-label="What the phones show">
          <div className={styles.page} ref={page} lang={talk.spoken} dir="auto">
            {lines.length === 0 && !state.open && (
              <p className={styles.empty} lang="en">
                {state.isListening ? 'Say something.' : 'The hall is open. Nobody hears you yet.'}
              </p>
            )}
            {lines.slice(-60).map(({ id, text }) => (
              <p key={id}>{text}</p>
            ))}
            {state.open && <p className={styles.open}>{state.open}</p>}
          </div>
          {state.trouble && (
            <p className={styles.trouble} role="alert">
              {TROUBLES[state.trouble]}
            </p>
          )}
          {!state.isOnline && (
            <p className={styles.trouble} role="alert">
              The phones get nothing at the moment. The lines are kept and go out as soon as the
              server answers.
            </p>
          )}
          {state.isOver ? (
            <div className={styles.controls}>
              <p>The talk is over.</p>
            </div>
          ) : (
            <div className={styles.controls}>
              {state.isListening ? (
                <button className="button" type="button" onClick={() => stage.pause()}>
                  Pause
                </button>
              ) : (
                <button className="button main" type="button" onClick={() => stage.listen()}>
                  {lines.length ? 'Listen again' : 'Start to listen'}
                </button>
              )}
              <Meter level={level} />
              <span className={styles.status} role="status">
                {state.isListening ? 'Listening' : 'Microphone off'}
              </span>
              {isSure ? (
                <span className={styles.sure}>
                  End it for everybody?
                  <button
                    className="button small main"
                    type="button"
                    onClick={() => stage.finish()}
                  >
                    Yes, end it
                  </button>
                  <button className="button small" type="button" onClick={() => setSure(false)}>
                    No
                  </button>
                </span>
              ) : (
                <button
                  className={`button ${styles.end}`}
                  type="button"
                  onClick={() => setSure(true)}
                >
                  End the talk
                </button>
              )}
            </div>
          )}
        </section>
        <aside className={styles.side}>
          {!state.isOver && (
            <section className={styles.ticket}>
              <Qr text={hallLink(code)} label="Code to read along" />
              <div>
                <h2>Scan to read along</h2>
                <p className={styles.code}>{inFours(code)}</p>
                {isOnlyHere() && (
                  <p className={styles.here}>
                    Only this computer can open this address. Phones need the website on the
                    internet.
                  </p>
                )}
              </div>
            </section>
          )}
          <Languages
            stage={stage}
            state={state}
            onInvite={async (lang) => setHelper(await stage.invite(lang))}
            onShow={setHelper}
          />
          {Object.values(state.texts).some((texts) => texts.length > 0) && (
            <section className={styles.keep}>
              <h2>Keep the text</h2>
              <ul>
                {Object.entries(state.texts)
                  .filter(([, texts]) => texts.length > 0)
                  .map(([lang, texts]) => (
                    <li key={lang}>
                      <span>{languageOf(lang).english}</span>
                      <button
                        className="button small"
                        type="button"
                        aria-label={`Text in ${languageOf(lang).english}`}
                        onClick={() => saveText(talk.title, lang, texts)}
                      >
                        Text
                      </button>
                      <button
                        className="button small"
                        type="button"
                        aria-label={`Subtitles for a video in ${languageOf(lang).english}`}
                        onClick={() => saveSubtitles(talk.title, lang, texts, lines[0]?.at)}
                      >
                        For a video
                      </button>
                    </li>
                  ))}
              </ul>
            </section>
          )}
        </aside>
      </main>
      {helper && (
        <InviteDialog
          helper={helper}
          spoken={language.english}
          onClose={() => setHelper(undefined)}
          onRemove={() => {
            stage.remove(helper);
            setHelper(undefined);
          }}
        />
      )}
    </div>
  );
}
