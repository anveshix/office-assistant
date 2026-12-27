/**
 * IndexedDB key-value store with an in-memory cache. localStorage caps at ~5 MB, which a
 * dispatch register with letterhead images outgrows. Existing localStorage keys migrate once.
 */
import { useCallback, useSyncExternalStore } from 'react';

const DB = 'office-assistant';
const cache = new Map<string, unknown>();
const listeners = new Set<() => void>();
let db: IDBDatabase | null = null;
let channel: BroadcastChannel | null = null;
let onError: (msg: string) => void = m => console.error(m);

/** Office mode: these keys come from the server, so the browser's own copies are neither shown nor changed. */
export const SHARED = ['letters', 'dispatch', 'receipts', 'files', 'pads', 'signatories', 'audit'];
let remote: ((key: string, prev: any, next: any) => void) | null = null;
const isRemote = (k: string) => !!remote && SHARED.includes(k);
export function goRemote(onWrite: NonNullable<typeof remote>) { remote = onWrite; SHARED.forEach(k => cache.delete(k)); notify(); }
export function putCache(vals: Record<string, unknown>) { Object.entries(vals).forEach(([k, v]) => cache.set(k, v)); notify(); }
/** What this browser itself holds, for a one-time move to the office server. */
export const localValue = <T,>(key: string): Promise<T | undefined> => tx('readonly', s => s.get(key));

const LEGACY = ['current_user', 'saved_files', 'learned_formats', 'ai_global_feedback', 'file_draft'];
export const setStoreErrorHandler = (f: (msg: string) => void) => { onError = f; };
const notify = () => listeners.forEach(l => l());

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((res, rej) => {
    if (!db) return rej(new Error('Storage unavailable'));
    const t = db.transaction('kv', mode);
    const r = fn(t.objectStore('kv'));
    t.oncomplete = () => res(r.result);
    t.onerror = t.onabort = () => rej(t.error);
  });
}

export async function initStore() {
  db = await open();
  const [keys, vals] = await Promise.all([tx('readonly', s => s.getAllKeys()), tx('readonly', s => s.getAll())]);
  keys.forEach((k, i) => cache.set(String(k), vals[i]));
  for (const k of LEGACY) {
    const raw = localStorage.getItem(k);
    if (raw === null || cache.has(k)) continue;
    try {
      const v = JSON.parse(raw);
      await tx('readwrite', s => s.put(v, k));
      cache.set(k, v);
      localStorage.removeItem(k);
    } catch { /* damaged legacy value: leave it where it is */ }
  }
  void navigator.storage?.persist?.();
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(DB);
    channel.onmessage = async e => {
      if (isRemote(e.data)) return;
      cache.set(e.data, await tx('readonly', s => s.get(e.data)));
      notify();
    };
  }
}

export const getItem = <T,>(key: string, fallback: T): T => (cache.has(key) ? (cache.get(key) as T) : fallback);

export function setItem<T>(key: string, value: T): void {
  const prev = cache.get(key);
  cache.set(key, value);
  notify();
  if (isRemote(key)) return remote!(key, prev, value);
  tx('readwrite', s => s.put(value, key))
    .then(() => channel?.postMessage(key))
    .catch(e => onError(`Not saved — storage error (सहेजा नहीं गया): ${e?.message ?? e}`));
}

/**
 * Atomic read-modify-write on several keys in ONE transaction, reading from disk and not from
 * the cache: two tabs issuing at the same moment can never take the same dispatch number.
 */
export function transact<R>(keys: string[], fn: (vals: Record<string, any>) => { puts: Record<string, unknown>; result: R }): Promise<R> {
  return new Promise((res, rej) => {
    if (!db) return rej(new Error('Storage unavailable'));
    if (keys.some(isRemote)) return rej(new Error('Shared data changes only through the server'));
    const t = db.transaction('kv', 'readwrite');
    const s = t.objectStore('kv');
    const vals: Record<string, any> = {};
    let left = keys.length;
    let out: { puts: Record<string, unknown>; result: R };
    let failure: unknown;
    keys.forEach(k => {
      const r = s.get(k);
      r.onsuccess = () => {
        vals[k] = r.result;
        if (--left) return;
        try {
          out = fn(vals);
          for (const [pk, pv] of Object.entries(out.puts)) s.put(pv, pk);
        } catch (e) { failure = e; t.abort(); }
      };
    });
    t.oncomplete = () => {
      for (const [k, v] of Object.entries(out.puts)) { cache.set(k, v); channel?.postMessage(k); }
      notify();
      res(out.result);
    };
    t.onabort = t.onerror = () => rej(failure ?? t.error);
  });
}

export function useStored<T>(key: string, fallback: T): [T, (v: T | ((p: T) => T)) => void] {
  const val = useSyncExternalStore(
    l => { listeners.add(l); return () => listeners.delete(l); },
    () => (cache.has(key) ? (cache.get(key) as T) : fallback),
  );
  const set = useCallback((v: T | ((p: T) => T)) => {
    const prev = cache.has(key) ? (cache.get(key) as T) : fallback;
    setItem(key, typeof v === 'function' ? (v as (p: T) => T)(prev) : v);
  }, [key]);
  return [val, set];
}

export const dumpStore = () => Object.fromEntries(cache);
export async function replaceStore(data: Record<string, unknown>) {
  await new Promise<void>((res, rej) => {
    const t = db!.transaction('kv', 'readwrite');
    const s = t.objectStore('kv');
    s.clear();
    for (const [k, v] of Object.entries(data)) s.put(v, k);
    t.oncomplete = () => res();
    t.onerror = t.onabort = () => rej(t.error);
  });
  cache.clear();
  Object.entries(data).forEach(([k, v]) => { cache.set(k, v); channel?.postMessage(k); });
  notify();
}
