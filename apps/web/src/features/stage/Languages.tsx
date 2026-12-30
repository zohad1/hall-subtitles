import { useState } from 'react';
import { canTranslate, languageOf } from '../../lib/languages.ts';
import type { Helper, Stage, StageState } from '../../lib/stage.ts';
import { hasTranslator } from '../../lib/translating.ts';
import { LanguageSelect } from '../../parts/LanguageSelect.tsx';
import styles from './Languages.module.css';

interface Props {
  stage: Stage;
  state: StageState;
  onInvite(lang: string): void;
  onShow(helper: Helper): void;
}

/** Who reads in which language, and who brings the words into it. */
export function Languages({ stage, state, onInvite, onShow }: Props) {
  const { spoken } = stage.talk;
  const { readers, machines, helpers, active, isOver } = state;
  const [more, setMore] = useState('ur');
  const [added, setAdded] = useState<string[]>([]);
  const all = new Set([
    spoken,
    ...Object.keys(readers),
    ...Object.keys(machines),
    ...helpers.map(({ lang }) => lang),
    ...added,
  ]);
  const rows = [...all].sort((a, b) => (readers[b] ?? 0) - (readers[a] ?? 0));
  const count = Object.values(readers).reduce((sum, n) => sum + n, 0);

  const by = (lang: string) => {
    if (lang === spoken) return <span className={styles.good}>Your own words</span>;
    const helper = helpers.find((one) => one.lang === lang);
    const machine = machines[lang];
    if (isOver) return null;
    return (
      <>
        {helper && active.includes(helper.key) ? (
          <span className={styles.good}>A helper translates</span>
        ) : machine === 'ready' ? (
          <span className={styles.good}>This laptop translates</span>
        ) : typeof machine === 'number' ? (
          <span role="status">Getting the language… {Math.round(machine * 100)}%</span>
        ) : machine === 'failed' ? (
          <span>The translator did not start.</span>
        ) : (
          !helper && <span className={styles.missing}>Nobody translates</span>
        )}
        {machine === undefined && canTranslate(lang) && hasTranslator() && (
          <button className="button small" type="button" onClick={() => stage.translate(lang)}>
            Let the laptop do it
          </button>
        )}
        {helper ? (
          <button className="button small" type="button" onClick={() => onShow(helper)}>
            {active.includes(helper.key) ? 'Helper' : 'Waiting for the helper'}
          </button>
        ) : (
          <button className="button small" type="button" onClick={() => onInvite(lang)}>
            Ask a helper
          </button>
        )}
      </>
    );
  };

  return (
    <section className={styles.languages}>
      <h2>{count === 1 ? '1 person reads along' : `${count} people read along`}</h2>
      <ul>
        {rows.map((lang) => {
          const n = readers[lang] ?? 0;
          return (
            <li key={lang}>
              <h3>
                {languageOf(lang).english} <span>{n}</span>
              </h3>
              <div className={styles.seats} aria-hidden="true">
                {Array.from({ length: Math.max(12, Math.min(n, 60)) }, (_, i) => (
                  <i key={i} data-taken={i < n} />
                ))}
              </div>
              <div className={styles.by}>{by(lang)}</div>
            </li>
          );
        })}
      </ul>
      {!isOver && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setAdded([...added, more]);
          }}
        >
          <label className="field" htmlFor="more">
            Prepare another language
          </label>
          <div className={styles.more}>
            <LanguageSelect id="more" value={more} onChange={setMore} />
            <button className="button small" type="submit" disabled={all.has(more)}>
              Add
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
