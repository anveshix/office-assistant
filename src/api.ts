import { useCallback, useEffect, useState } from 'react';
import type { OfficeSettings, User } from './shared/types.ts';

export interface Me { setup: boolean; user: User | null; settings: OfficeSettings | null; ai: boolean; today: string }

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  const raw = body instanceof Blob;
  let r: Response;
  try {
    r = await fetch('/api' + path, { method, headers: { 'x-office': '1', ...(body === undefined ? {} : { 'content-type': raw ? 'application/octet-stream' : 'application/json' }) }, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) });
  } catch { throw new Error('The office server cannot be reached. Check the network and try again (सर्वर से संपर्क नहीं हो रहा)'); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && !/^\/(login|me)/.test(path)) window.dispatchEvent(new Event('signed-out'));
  if (!r.ok) throw new Error(j.error || `Error ${r.status}`);
  return j;
}

/** With refresh, loads again every minute and when the user comes back to the window. */
export function useLoad<T>(path: string | null, refresh = false) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [n, setN] = useState(0), reload = useCallback(() => setN(x => x + 1), []);
  useEffect(() => {
    if (!path) return;
    let live = true;
    api<T>('GET', path).then(d => { if (live) { setData(d); setError(''); } }, e => live && setError(e.message));
    return () => { live = false; };
  }, [path, n]);
  useEffect(() => {
    if (!error) return;
    window.addEventListener('signed-in', reload);
    return () => window.removeEventListener('signed-in', reload);
  }, [error, reload]);
  useEffect(() => {
    if (!refresh) return;
    const f = () => { if (!document.hidden) reload(); }, t = setInterval(f, 60_000);
    window.addEventListener('focus', f);
    return () => { clearInterval(t); window.removeEventListener('focus', f); };
  }, [refresh, reload]);
  return { data, error, reload };
}

export const qs = (o: Record<string, string | number | boolean | undefined>) => '?' + new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined && v !== false).map(([k, v]) => [k, v === true ? '1' : String(v)])).toString();
export const go = (h: string) => { location.hash = h; };

export function download(name: string, data: BlobPart, type: string) {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([data], { type }));
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export const toBase64 = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok((r.result as string).split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(b); });
