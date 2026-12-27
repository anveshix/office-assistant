/** Passphrase encryption (PBKDF2-SHA256 → AES-256-GCM) for signature images and backups. */
export interface Sealed { v: 1; iter: number; salt: string; iv: string; ct: string }

const ITER = 310_000;
const b64 = (u: Uint8Array) => {
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export const cryptoAvailable = () => !!globalThis.crypto?.subtle;

async function deriveKey(pass: string, salt: Uint8Array, iterations: number) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}

export async function seal(plain: string, pass: string): Promise<Sealed> {
  if (!cryptoAvailable()) throw new Error('Encryption needs HTTPS or localhost (एन्क्रिप्शन हेतु HTTPS आवश्यक)');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pass, salt, ITER);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain));
  return { v: 1, iter: ITER, salt: b64(salt), iv: b64(iv), ct: b64(new Uint8Array(ct)) };
}

export async function unseal(s: Sealed, pass: string): Promise<string> {
  if (!cryptoAvailable()) throw new Error('Decryption needs HTTPS or localhost (डिक्रिप्शन हेतु HTTPS आवश्यक)');
  // A tampered file must not be able to hang the browser or weaken the key.
  if (s?.v !== 1 || !(s.iter >= 100_000 && s.iter <= 2_000_000)) throw new Error('Unsupported encrypted data (असमर्थित डेटा)');
  try {
    const key = await deriveKey(pass, unb64(s.salt), s.iter);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(s.iv) }, key, unb64(s.ct));
    return new TextDecoder().decode(pt);
  } catch {
    throw new Error('Wrong PIN/passphrase, or the data is damaged (गलत पिन/पासफ़्रेज़ या क्षतिग्रस्त डेटा)');
  }
}
