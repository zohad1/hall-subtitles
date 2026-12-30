import { useEffect, useRef, useState } from 'react';
import { saveText } from '../../lib/files.ts';
import { usePage } from '../../lib/following.ts';
import { LANGUAGES, languageOf, ownLanguage } from '../../lib/languages.ts';
import { phrasesIn } from '../../lib/phrases.ts';
import styles from './Reader.module.css';
import { useReading } from './useReading.ts';

const SIZES = [1.25, 1.6, 2.1, 2.8, 3.8];
const read = (name: string, other: string) => {
  try {
    return localStorage.getItem(`hall-${name}`) ?? other;
  } catch {
    return other;
  }
};
const keep = (name: string, value: string) => {
  try {
    localStorage.setItem(`hall-${name}`, value);
  } catch {
    // Then it is asked again the next time.
  }
};

/** What everybody in the hall has in their hand. */
export function ReaderPage({ code }: { code: string }) {
  const [lang, setLang] = useState(() => read('lang', ownLanguage()));
  const [size, setSize] = useState(() => Number(read('size', '1')));
  const [isBright, setBright] = useState(() => read('bright', '') === 'yes');
  const [isAsking, setAsking] = useState(() => !read('lang', ''));
  const { info, lines, isOnline, isOriginal } = usePage(code, lang);
  const [isFollowing, setFollowing] = useState(true);
  const reading = useReading(lines, isOriginal ? (info?.spoken ?? lang) : lang);
  const page = useRef<HTMLDivElement>(null);
  const words = phrasesIn(lang);
  const shown = isOriginal ? (info?.spoken ?? lang) : lang;

  useEffect(() => {
    if (isFollowing) page.current?.scrollTo({ top: page.current.scrollHeight });
  }, [lines, size, isFollowing, isAsking]);
  useEffect(() => {
    // The lock is lost when somebody looks at another program for a moment.
    let lock: WakeLockSentinel | undefined;
    const hold = async () => {
      if (document.visibilityState === 'visible')
        lock = await navigator.wakeLock?.request('screen').catch(() => undefined);
    };
    void hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      document.removeEventListener('visibilitychange', hold);
      void lock?.release();
    };
  }, []);
  useEffect(() => {
    document.title = info?.title ?? 'Hall Subtitles';
    return () => {
      document.title = 'Hall Subtitles';
    };
  }, [info?.title]);

  const choose = (code: string) => {
    setLang(code);
    keep('lang', code);
    setAsking(false);
    setFollowing(true);
  };
  const resize = (by: number) => {
    const next = Math.max(0, Math.min(SIZES.length - 1, size + by));
    setSize(next);
    keep('size', String(next));
  };

  return (
    <div className={styles.reader} data-bright={isBright}>
      <header className={styles.top}>
        <button
          className={styles.lang}
          type="button"
          aria-expanded={isAsking}
          onClick={() => setAsking(!isAsking)}
        >
          <span className="hidden" lang={words.lang}>
            {words.language}:{' '}
          </span>
          <span lang={lang}>{languageOf(lang).name}</span>
        </button>
        <div className={styles.tools}>
          <button
            type="button"
            aria-label="A− Smaller"
            disabled={size === 0}
            onClick={() => resize(-1)}
          >
            A<small>−</small>
          </button>
          <button
            type="button"
            aria-label="A+ Larger"
            disabled={size === SIZES.length - 1}
            onClick={() => resize(1)}
          >
            A<small>+</small>
          </button>
          <button
            type="button"
            aria-label="Bright page"
            aria-pressed={isBright}
            onClick={() => {
              setBright(!isBright);
              keep('bright', isBright ? 'no' : 'yes');
            }}
          >
            ◐
          </button>
          {reading.isPossible && (
            <button
              type="button"
              aria-label="Read aloud"
              aria-pressed={reading.isOn}
              onClick={reading.toggle}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M4 9v6h4l5 4V5L8 9H4zm12-1a5 5 0 0 1 0 8m2.5-10.5a9 9 0 0 1 0 13"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          )}
        </div>
      </header>
      {isAsking ? (
        <main className={styles.choose}>
          <h1 lang={words.lang} dir="auto">
            {words.language}
          </h1>
          <ul>
            {[...LANGUAGES]
              .sort((a, b) => Number(has(b.code)) - Number(has(a.code)))
              .map(({ code, name, english }) => (
                <li key={code}>
                  <button
                    type="button"
                    data-ready={has(code)}
                    aria-current={code === lang}
                    onClick={() => choose(code)}
                  >
                    <span lang={code} dir="auto">
                      {name}
                    </span>
                    {name !== english && <small>{english}</small>}
                  </button>
                </li>
              ))}
          </ul>
        </main>
      ) : (
        <main className={styles.hall}>
          {isOriginal && (
            <p className={styles.notice} lang={words.lang} dir="auto" role="status">
              {words.nobody}
            </p>
          )}
          <h1 className="hidden">{info?.title ?? 'Hall Subtitles'}</h1>
          <div
            className={styles.page}
            ref={page}
            lang={shown}
            dir={languageOf(shown).isRightToLeft ? 'rtl' : 'ltr'}
            style={{ fontSize: `${SIZES[size]}rem` }}
            // biome-ignore lint/a11y/noNoninteractiveTabindex: it has to scroll without a mouse.
            tabIndex={0}
            role="log"
            aria-label={info?.title ?? 'Hall Subtitles'}
            onScroll={({ currentTarget: { scrollHeight, scrollTop, clientHeight } }) =>
              setFollowing(scrollHeight - scrollTop - clientHeight < 80)
            }
          >
            {lines.length === 0 && (
              <p className={styles.waiting} lang={words.lang} dir="auto">
                {words.waiting}
              </p>
            )}
            {lines.map(({ key, text, done }) => (
              <p key={key} data-done={done}>
                {text}
              </p>
            ))}
          </div>
          {!isFollowing && (
            <button
              className={`button main ${styles.newest}`}
              type="button"
              lang={words.lang}
              onClick={() => setFollowing(true)}
            >
              ↓ {words.newest}
            </button>
          )}
          {!isOnline && !info?.over && (
            <p className={styles.notice} lang={words.lang} dir="auto" role="status">
              {words.offline}
            </p>
          )}
          {info?.over && (
            <div className={styles.over} lang={words.lang} dir="auto">
              <p role="status">{words.over}</p>
              {lines.length > 0 && (
                <button
                  className="button main"
                  type="button"
                  onClick={() => saveText(info.title, shown, lines)}
                >
                  {words.save}
                </button>
              )}
            </div>
          )}
        </main>
      )}
    </div>
  );

  function has(code: string) {
    return info?.langs.includes(code) ?? false;
  }
}
