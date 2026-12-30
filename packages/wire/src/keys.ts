const CURVE = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const SIGN = { name: 'ECDSA', hash: 'SHA-256' } as const;
/** Without letters that look alike, because people may have to type it. */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';

export function toText(bytes: ArrayBuffer | Uint8Array): string {
  let raw = '';
  for (const byte of new Uint8Array(bytes)) raw += String.fromCharCode(byte);
  return btoa(raw).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function toBytes(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
    c.charCodeAt(0),
  );
}

/** Whoever has this may speak. The secret part never leaves the device, except in a helper link. */
export interface Keys {
  public: string;
  secret: string;
}

export async function newKeys(): Promise<Keys> {
  const pair = await crypto.subtle.generateKey(CURVE, true, ['sign', 'verify']);
  const { d } = await crypto.subtle.exportKey('jwk', pair.privateKey);
  return {
    public: toText(await crypto.subtle.exportKey('raw', pair.publicKey)),
    secret: d as string,
  };
}

/** The code of a hall is made from its key. So nobody can have the same code with another key. */
export async function codeOf(publicKey: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', toBytes(publicKey)));
  return Array.from(hash.subarray(0, 16), (byte) => LETTERS[byte % LETTERS.length]).join('');
}

const encode = (text: string) => new TextEncoder().encode(text);

export async function sign(text: string, keys: Keys): Promise<string> {
  const raw = toBytes(keys.public);
  const jwk = {
    kty: 'EC',
    crv: 'P-256',
    x: toText(raw.subarray(1, 33)),
    y: toText(raw.subarray(33, 65)),
    d: keys.secret,
  };
  const key = await crypto.subtle.importKey('jwk', jwk, CURVE, false, ['sign']);
  return toText(await crypto.subtle.sign(SIGN, key, encode(text)));
}

/** A phone checks many messages of the same key. */
const known = new Map<string, Promise<CryptoKey>>();

export async function isSigned(text: string, signature: string, publicKey: string) {
  try {
    let key = known.get(publicKey);
    if (!key) {
      if (known.size > 500) known.clear();
      key = crypto.subtle.importKey('raw', toBytes(publicKey), CURVE, false, ['verify']);
      known.set(publicKey, key);
    }
    return await crypto.subtle.verify(SIGN, await key, toBytes(signature), encode(text));
  } catch {
    return false;
  }
}
