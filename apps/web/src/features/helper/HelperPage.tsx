import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { usePage } from '../../lib/following.ts';
import { languageOf } from '../../lib/languages.ts';
import { canListen, type Trouble } from '../../lib/listening.ts';
import { Logo } from '../../parts/Logo.tsx';
import { Meter } from '../../parts/Meter.tsx';
import styles from './Helper.module.css';
import { type Link, readLink, useCode, useHelping } from './useHelping.ts';

const TROUBLES: Record<Trouble, string> = {
  unsupported: 'This browser cannot turn speech into words. You can type instead.',
  microphone: 'The microphone does not work. Allow it in the browser, or type instead.',
  language: 'This phone cannot listen to this language. You can type instead.',
  internet: 'The speech service does not answer. You can type instead.',
};

export function HelperPage({ parts }: { parts: string[] }) {
  const link = useMemo(() => readLink(parts), [parts]);
  const code = useCode(link);
  if (!link || !code) return null;
  return <Helping link={link} code={code} />;
}

/** For somebody in the hall who speaks both languages. */
function Helping({ link, code }: { link: Link; code: string }) {
  const { english, isRightToLeft } = languageOf(link.lang);
  const { info, lines: speaker } = usePage(code);
  const helping = useHelping(code, link);
  const [typed, setTyped] = useState('');
  const [page, own] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  useEffect(() => {
    page.current?.scrollTo({ top: page.current.scrollHeight });
    own.current?.scrollTo({ top: own.current.scrollHeight });
  }, [speaker, helping.lines, helping.open]);
  const isRemoved = info?.removed.includes(link.keys.public) ?? false;
  const send = (event: FormEvent) => {
    event.preventDefault();
    if (typed.trim()) helping.type(typed.trim());
    setTyped('');
  };
  const isOver = info?.over || isRemoved;
  useEffect(() => {
    if (isOver) helping.pause();
  }, [isOver]);
  return (
    <div className={styles.helper}>
      <header className={styles.top}>
        <Logo />
        <h1>You help in {english}</h1>
      </header>
      <main>
        <section className={styles.speaker} aria-label="The speaker">
          <h2>{info?.title ?? 'The speaker'}</h2>
          <div ref={page} lang={info?.spoken} dir="auto">
            {speaker.length === 0 && <p lang="en">The words of the speaker appear here.</p>}
            {speaker.slice(-30).map(({ key, text }) => (
              <p key={key}>{text}</p>
            ))}
          </div>
        </section>
        <section className={styles.own} aria-label="Your words">
          <h2>Your words</h2>
          <div ref={own} lang={link.lang} dir={isRightToLeft ? 'rtl' : 'ltr'}>
            {helping.lines.length === 0 && !helping.open && (
              <p lang="en" dir="ltr">
                Listen to the speaker and say it again in {english}. Make a short pause after each
                sentence. Hold the phone near your mouth and speak quietly.
              </p>
            )}
            {helping.lines.slice(-30).map(({ id, text }) => (
              <p key={id}>{text}</p>
            ))}
            {helping.open && <p className={styles.open}>{helping.open}</p>}
          </div>
        </section>
        {isOver ? (
          <p className={styles.end} role="status">
            {isRemoved ? 'The speaker has taken this link back.' : 'The talk is over. Thank you.'}
          </p>
        ) : (
          <section className={styles.controls} aria-label="Speak or type">
            {helping.trouble && <p role="alert">{TROUBLES[helping.trouble]}</p>}
            {!helping.isOnline && (
              <p role="alert">No connection. Your words go out as soon as it is back.</p>
            )}
            {canListen() && (
              <div className={styles.speak}>
                <button
                  className={`button ${helping.isListening ? '' : 'main'}`}
                  type="button"
                  onClick={helping.isListening ? helping.pause : helping.listen}
                >
                  {helping.isListening ? 'Pause' : 'Start to speak'}
                </button>
                <Meter level={helping.level} />
              </div>
            )}
            <form onSubmit={send}>
              <input
                aria-label={`Type in ${english}`}
                placeholder={`Or type in ${english}`}
                lang={link.lang}
                dir="auto"
                maxLength={500}
                value={typed}
                onChange={({ target }) => setTyped(target.value)}
              />
              <button className="button" type="submit">
                Send
              </button>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
