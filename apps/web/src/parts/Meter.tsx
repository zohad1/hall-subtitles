import { useEffect, useRef } from 'react';
import styles from './Meter.module.css';

/** Shows that the microphone hears something, without drawing the whole page again. */
export function Meter({ level }: { level: () => number }) {
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const timer = setInterval(() => {
      bar.current?.style.setProperty('--level', String(Math.sqrt(level())));
    }, 80);
    return () => clearInterval(timer);
  }, [level]);
  return (
    <span className={styles.meter} aria-hidden="true">
      <span ref={bar} />
    </span>
  );
}
