import { type FormEvent, useEffect, useState } from 'react';
import { languageOf } from '../../lib/languages.ts';
import { codeFrom, go } from '../../lib/route.ts';
import { savedTalk } from '../../lib/stage.ts';
import { Logo } from '../../parts/Logo.tsx';
import styles from './Home.module.css';

/** One sentence, as the phones in the hall would show it. */
const TITLES: [lang: string, text: string][] = [
  ['es', 'Buenas noches a todos.'],
  ['ur', 'سب کو شام بخیر۔'],
  ['fr', 'Bonsoir à tous.'],
  ['ar', 'مساء الخير جميعًا.'],
  ['hi', 'सबको शुभ संध्या।'],
  ['de', 'Guten Abend zusammen.'],
  ['zh', '大家晚上好。'],
  ['tr', 'Herkese iyi akşamlar.'],
];
/** Seats with a phone in the hand: which seat, which sentence. */
const PHONES = new Map([
  [2, 1],
  [5, 0],
  [9, 6],
  [13, 3],
  [16, 2],
  [20, 4],
  [24, 5],
  [27, 7],
]);

export function Home({ isWrongCode }: { isWrongCode: boolean }) {
  const [turn, setTurn] = useState(0);
  const [typed, setTyped] = useState('');
  const [isWrong, setWrong] = useState(isWrongCode);
  const old = savedTalk();
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setTurn((n) => (n + 1) % TITLES.length), 2600);
    return () => clearInterval(timer);
  }, []);
  const [lang, text] = TITLES[turn] ?? ['en', ''];
  const join = (event: FormEvent) => {
    event.preventDefault();
    const code = codeFrom(typed);
    if (code) go(`h/${code}`);
    else setWrong(true);
  };
  return (
    <div className={styles.home}>
      <header className={styles.top}>
        <Logo />
        <a href="https://github.com/zohad1/hall-subtitles">Code on GitHub</a>
      </header>
      <main>
        <section className={styles.hero}>
          <h1>
            One speaks. <span>Everybody reads.</span>
          </h1>
          <div className={styles.titles} aria-hidden="true">
            <p>Good evening everybody.</p>
            <p key={turn} lang={lang} dir="auto">
              {text}
            </p>
            <small>{languageOf(lang).english}</small>
          </div>
          <div className={styles.seats} aria-hidden="true">
            {Array.from({ length: 30 }, (_, i) => {
              const [lang, text] = TITLES[PHONES.get(i) ?? -1] ?? [];
              return (
                <i key={i}>
                  {text && (
                    <b lang={lang} dir="auto">
                      {text}
                    </b>
                  )}
                </i>
              );
            })}
          </div>
        </section>
        <section className={styles.start}>
          <div>
            <p className={styles.lead}>
              Live subtitles for a school, a wedding, a mosque, a church or a conference. People
              scan a code and read along on their own phone, in their own language. No app, no
              account.
            </p>
            <div className={styles.row}>
              <a className="button main" href="#/stage">
                {old ? 'Go on with your talk' : 'Start a talk'}
              </a>
              <span>{old ? old.title : 'On a computer with Chrome'}</span>
            </div>
          </div>
          <form onSubmit={join} noValidate>
            <label className="field" htmlFor="code">
              Are you in the hall?
              <small>Scan the code on the wall, or type it here.</small>
            </label>
            <div className={styles.join}>
              <input
                id="code"
                value={typed}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="abcd efgh jkmn pqrs"
                aria-invalid={isWrong}
                aria-describedby={isWrong ? 'wrong' : undefined}
                onChange={({ target }) => {
                  setTyped(target.value);
                  setWrong(false);
                }}
              />
              <button className="button" type="submit">
                Read along
              </button>
            </div>
            {isWrong && (
              <p id="wrong" role="alert">
                This code is not complete. It has 16 letters and numbers.
              </p>
            )}
          </form>
        </section>
        <section className={styles.how}>
          <h2>How an evening goes</h2>
          <ol>
            <li>
              <h3>Put the laptop near the speaker</h3>
              <p>
                Chrome listens and writes. The laptop makes calm lines out of it that do not jump
                around.
              </p>
            </li>
            <li>
              <h3>Show the code on the wall</h3>
              <p>
                Everybody opens the page and chooses a language. You see how many people read in
                which one.
              </p>
            </li>
            <li>
              <h3>Two ways into another language</h3>
              <p>
                The laptop can translate into 38 languages by itself. For Urdu, Pashto and others,
                somebody who speaks both helps with their own phone.
              </p>
            </li>
          </ol>
        </section>
        <section className={styles.know}>
          <h2>Good to know</h2>
          <ul>
            <li>
              <b>The sound goes to Google.</b> Chrome sends it there to turn it into words. Tell
              your audience, and do not use it for secrets.
            </li>
            <li>
              <b>Machines make mistakes,</b> most of all with names and numbers. For a doctor, a
              court or a contract you need a real interpreter.
            </li>
            <li>
              <b>Nothing is kept.</b> The server only passes lines on. The text stays on the laptop
              until the talk ends, and on the phones of those who keep it.
            </li>
          </ul>
        </section>
      </main>
    </div>
  );
}
