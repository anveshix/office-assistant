import { useSyncExternalStore } from 'react';
import { unseal } from '../lib/vault';
import type { Art } from './blocks';
import type { Signatory } from './model';

/** Decrypted signature images: memory only, dropped after 10 idle minutes or on reload. */
const LOCK_MS = 10 * 60_000;
let open: Record<string, Art> = {};
let timer: ReturnType<typeof setTimeout> | undefined;
const subs = new Set<() => void>();
const set = (v: Record<string, Art>) => { open = v; subs.forEach(s => s()); };
const touch = () => { clearTimeout(timer); timer = setTimeout(lockAll, LOCK_MS); };

export const lockAll = () => { clearTimeout(timer); set({}); };
export async function unlock(s: Signatory, pin: string): Promise<Art> {
  if (!s.art) throw new Error('हस्ताक्षर चित्र सहेजा नहीं है (no signature image saved)');
  const art = JSON.parse(await unseal(s.art, pin)) as Art;
  set({ ...open, [s.id]: art });
  touch();
  return art;
}
export const useOpenArt = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => open);
