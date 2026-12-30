import { useEffect, useRef, useState } from 'react';
import { languageOf } from '../../lib/languages.ts';
import type { Helper } from '../../lib/stage.ts';
import { Qr } from '../../parts/Qr.tsx';
import styles from './InviteDialog.module.css';

interface Props {
  helper: Helper;
  spoken: string;
  onClose(): void;
  onRemove(): void;
}

export function InviteDialog({ helper, spoken, onClose, onRemove }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [isCopied, setCopied] = useState(false);
  const { english } = languageOf(helper.lang);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog ref={dialog} className={styles.invite} onClose={onClose} aria-labelledby="invite">
      <h2 id="invite">A helper for {english}</h2>
      <Qr text={helper.link} label={`Code for the helper in ${english}`} />
      <p>
        Show this only to somebody who speaks {spoken} and {english}. They sit in a quiet corner,
        listen to you, and say it again in {english} into their own phone.
      </p>
      <div className={styles.row}>
        <button
          className="button"
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(helper.link);
            setCopied(true);
          }}
        >
          {isCopied ? 'Copied' : 'Copy the link'}
        </button>
        <button className="button" type="button" onClick={onRemove}>
          Take the link back
        </button>
        <button className="button main" type="button" onClick={() => dialog.current?.close()}>
          Done
        </button>
      </div>
    </dialog>
  );
}
