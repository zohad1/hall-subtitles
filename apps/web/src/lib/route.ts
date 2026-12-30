import { useSyncExternalStore } from 'react';

const subscribe = (watcher: () => void) => {
  addEventListener('hashchange', watcher);
  return () => removeEventListener('hashchange', watcher);
};

/** The parts of the address after "#/". The server never sees them, so keys may be in there. */
export function useRoute(): string[] {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  return hash.replace(/^#\/?/, '').split('/');
}

export const go = (path: string) => {
  location.hash = `/${path}`;
};

/** What people type: with spaces, capital letters, or the whole address. */
export function codeFrom(text: string): string | undefined {
  const code = (/h\/([a-z0-9]+)/i.exec(text)?.[1] ?? text).toLowerCase().replace(/[^a-z0-9]/g, '');
  return /^[a-hj-km-np-z2-9]{16}$/.test(code) ? code : undefined;
}

export const inFours = (code: string) => code.match(/.{1,4}/g)?.join(' ') ?? code;
export const hallLink = (code: string) => `${location.origin}/#/h/${code}`;
/** Phones cannot open an address that only this computer knows. */
export const isOnlyHere = () => /^(localhost|127\.|\[::1\])/.test(location.hostname);
