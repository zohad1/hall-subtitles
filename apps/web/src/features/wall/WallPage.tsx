import { usePage } from '../../lib/following.ts';
import { languageOf } from '../../lib/languages.ts';
import { hallLink, inFours } from '../../lib/route.ts';
import { Qr } from '../../parts/Qr.tsx';
import styles from './Wall.module.css';

/** For the projector: the code, and the last lines in the language of the speaker. */
export function WallPage({ code }: { code: string }) {
  const { info, lines } = usePage(code);
  const spoken = info?.spoken ?? 'en';
  const last = lines.slice(-3);
  return (
    <main className={styles.wall} data-quiet={last.length === 0}>
      <h1>{info?.title ?? 'Hall Subtitles'}</h1>
      <div className={styles.join}>
        <Qr text={hallLink(code)} label="Code to read along" />
        <div>
          <p>Read along on your phone</p>
          <p className={styles.address}>
            {location.host}
            <b>{inFours(code)}</b>
          </p>
        </div>
      </div>
      <div
        className={styles.titles}
        lang={spoken}
        dir={languageOf(spoken).isRightToLeft ? 'rtl' : 'ltr'}
        role="log"
        aria-label="Subtitles"
      >
        {info?.over ? (
          <p lang="en">Thank you.</p>
        ) : (
          last.map(({ key, text }) => <p key={key}>{text}</p>)
        )}
      </div>
    </main>
  );
}
