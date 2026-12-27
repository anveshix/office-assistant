/**
 * One entry point for changes to letters and registers. In browser-only mode they run in IndexedDB;
 * in office mode the server runs them, because only it can allot numbers and check who may approve.
 */
import { useSyncExternalStore } from 'react';
import { getItem, goRemote, putCache, transact } from '../lib/store';
import { newId } from '../lib/id';
import { errText, toast } from '../ui';
import { appendAudit, type AuditEntry, type DispatchEntry, type FileEntry, type ReceiptEntry } from './register';
import * as ops from './ops';
import type { Coll, NewDispatch, NewReceipt, Tx } from './ops';
import type { LetterDraft, LetterPad, Signatory } from './model';

export type Role = 'clerk' | 'officer' | 'admin';
export interface OfficeUser { id: string; username: string; name: string; role: Role; signatoryId: string; active: boolean }
interface State { on: boolean; user: OfficeUser | null; expired: boolean; offline: boolean }

let st: State = { on: false, user: null, expired: false, offline: false };
const subs = new Set<() => void>();
const set = (o: Partial<State>) => { if (Object.entries(o).every(([k, v]) => st[k as keyof State] === v)) return; st = { ...st, ...o }; subs.forEach(f => f()); };
export const useOffice = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => st);
export const officeOn = () => st.on;

/** What the signed-in person may do. The server checks the same rules; this only decides which buttons to show. */
export const may = {
  approve: (s: State, sgId?: string) => !s.on || (!!s.user && s.user.role !== 'clerk' && !!sgId && s.user.signatoryId === sgId),
  cancel: (s: State) => !s.on || s.user?.role === 'officer' || s.user?.role === 'admin',
  admin: (s: State) => !s.on || s.user?.role === 'admin',
  sign: (s: State, sgId: string) => !s.on || s.user?.signatoryId === sgId,
};

// ─── Server connection ──────────────────────────────────────────────────────
let rev = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
interface Delta { rev: number; items: { c: Coll; id: string; v: any }[]; audit: AuditEntry[] }

export async function api<T>(path: string, body?: unknown): Promise<T> {
  let r: Response;
  const json = body === undefined ? undefined : JSON.stringify(body);
  try {
    // keepalive lets the last save finish while the tab is closing; browsers cap it at 64 KB.
    r = await fetch(`api/office/${path}`, json === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: json, keepalive: json.length < 20_000 });
  } catch {
    set({ offline: true });
    throw new Error('कार्यालय सर्वर से संपर्क नहीं (cannot reach the office server)');
  }
  set({ offline: false });
  const j = await r.json().catch(() => null);
  if (r.status === 401 && st.user) set({ expired: true });
  if (r.status === 409) throw new ops.Conflict(j?.error);
  if (!r.ok || !j) throw new Error(j?.error ?? `Server error ${r.status}`);
  return j as T;
}

const by = (f: (x: any) => string, dir = 1) => (a: any, b: any) => dir * f(a).localeCompare(f(b));
const ORDER: Partial<Record<Coll, (a: any, b: any) => number>> = { letters: by(x => x.updatedAt, -1), dispatch: by(x => x.createdAt), receipts: by(x => x.createdAt) };
/** Pads and signatories typed here but not yet accepted by the server: a poll must not undo the typing. */
const pending = new Map<string, ReturnType<typeof setTimeout>>();

function apply(d: Delta) {
  if (d.rev <= rev && rev) return;
  const puts: Record<string, unknown> = {};
  for (const c of new Set(d.items.map(i => i.c))) {
    const m = new Map(getItem<{ id: string }[]>(c, []).map(x => [x.id, x]));
    for (const i of d.items) if (i.c === c && !pending.has(c + i.id)) { if (i.v) m.set(i.id, i.v); else m.delete(i.id); }
    const list = [...m.values()];
    if (ORDER[c]) list.sort(ORDER[c]);
    // An empty list would leave the editors with nothing to show.
    if (list.length || (c !== 'pads' && c !== 'signatories')) puts[c] = list;
  }
  if (d.audit.length) puts.audit = [...getItem<AuditEntry[]>('audit', []), ...d.audit];
  rev = d.rev;
  if (Object.keys(puts).length) putCache(puts);
}

// Syncs run one after another: overlapping ones could each append the same audit lines.
let line: Promise<unknown> = Promise.resolve();
const queue = <T,>(f: () => Promise<T>): Promise<T> => { const p = line.then(f, f); line = p.catch(() => {}); return p; };
export const sync = () => queue(async () => apply(await api<Delta>(`sync?since=${rev}`)));
const op = <T,>(name: string, args: Record<string, unknown>): Promise<T> => queue(async () => {
  const r = await api<{ result: T; delta: Delta }>(`op/${name}`, { ...args, since: rev });
  apply(r.delta);
  return r.result;
});

const poll = async () => {
  clearTimeout(timer);
  if (document.visibilityState === 'visible' && !st.expired) await sync().catch(() => {});
  timer = setTimeout(poll, 8000);
};

export const enterOffice = () => set({ on: true });
let started: Promise<void> | null = null;
export const startOffice = (user: OfficeUser) => (started ??= begin(user).catch(e => { started = null; throw e; }));
async function begin(user: OfficeUser) {
  goRemote(onSharedWrite);
  rev = 0;
  await sync();
  set({ user, expired: false });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void poll(); });
  timer = setTimeout(poll, 8000);
}
export function resume(user: OfficeUser) {
  if (user.id !== st.user?.id) { location.reload(); return; }
  set({ user, expired: false });
  void poll();
}

/** The pad and signatory editors write whole lists on every keystroke; send only what changed, once typing pauses. */
function onSharedWrite(key: string, prev: { id: string }[] = [], next: { id: string }[] = []) {
  if (key !== 'pads' && key !== 'signatories') throw new Error(`${key} changes only through an operation`);
  const send = (id: string, ms: number, f: () => Promise<unknown>) => {
    clearTimeout(pending.get(key + id));
    pending.set(key + id, setTimeout(() => {
      f().then(() => pending.delete(key + id), e => {
        pending.delete(key + id);
        toast(`सहेजा नहीं गया (not saved): ${errText(e)}`, true);
        // Reload everything, so the screen shows what the server really holds.
        void queue(async () => { const d = await api<Delta>('sync?since=0'); rev = 0; putCache({ audit: [] }); apply(d); }).catch(() => {});
      });
    }, ms));
  };
  const old = new Map(prev.map(x => [x.id, x]));
  for (const x of next) if (old.get(x.id) !== x) send(x.id, 500, () => op('saveSetup', { coll: key, item: getItem<{ id: string }[]>(key, []).find(y => y.id === x.id) ?? x }));
  for (const x of prev) if (!next.some(y => y.id === x.id)) send(x.id, 0, () => op('deleteSetup', { coll: key, id: x.id }));
}

// ─── Browser-only runner ────────────────────────────────────────────────────
function local<R>(who: string, f: (t: Tx) => R): Promise<R> {
  return transact(['letters', 'dispatch', 'receipts', 'files', 'audit'], v => {
    const puts: Record<string, any> = {};
    const list = (c: Coll): any[] => puts[c] ?? v[c] ?? [];
    const now = new Date().toISOString();
    const result = f({
      now, id: newId, list: list as Tx['list'],
      get: ((c: Coll, id: string) => list(c).find(x => x.id === id)) as Tx['get'],
      put: (c, item) => {
        const l = list(c), i = l.findIndex(x => x.id === item.id);
        puts[c] = c === 'letters' ? [item, ...l.filter(x => x.id !== item.id)] : i < 0 ? [...l, item] : l.map((x, j) => (j === i ? item : x));
      },
      del: (c, id) => { puts[c] = list(c).filter(x => x.id !== id); },
      log: what => { puts.audit = appendAudit(puts.audit ?? v.audit, who, what, now); },
    });
    return { puts, result };
  });
}

// ─── Operations used by the screens ─────────────────────────────────────────
/** updatedAt of each letter as this tab last loaded or saved it. */
const known = new Map<string, string>();
export let saving = 0;
export const opened = (d: LetterDraft) => { known.set(d.id, d.updatedAt); };
const done = (d: LetterDraft) => { opened(d); return d; };

// Saves run in order, so each one sees the version the previous one wrote.
let saves: Promise<unknown> = Promise.resolve();
export function saveLetter(d: LetterDraft, who: string): Promise<void> {
  saving++;
  const run = async () => {
    try {
      const cur = getItem<LetterDraft[]>('letters', []).find(x => x.id === d.id);
      if (cur?.updatedAt === d.updatedAt) { opened(d); return; }
      const base = known.get(d.id);
      done(await (st.on ? op<LetterDraft>('saveLetter', { letter: d, base }) : local(who, t => ops.saveLetter(t, d, base))));
    } finally { saving--; }
  };
  const p = saves.then(run, run);
  saves = p.catch(() => {});
  return p;
}
export const settled = () => saves;

export const deleteLetter = (id: string, who: string) => (st.on ? op<void>('deleteLetter', { id }) : local(who, t => ops.deleteLetter(t, id)));
export const approveLetter = async (d: LetterDraft, pad: LetterPad, sg: Signatory | undefined, signed: boolean, who: string) =>
  done(await (st.on ? op<LetterDraft>('approve', { id: d.id, base: d.updatedAt, signed }) : local(who, t => ops.approve(t, d, pad, sg, signed))));
export const reopenLetter = async (id: string, who: string) => done(await (st.on ? op<LetterDraft>('reopen', { id }) : local(who, t => ops.reopen(t, id))));
export const issueLetter = async (d: LetterDraft, pad: LetterPad, sg: Signatory | undefined, who: string) =>
  done(await (st.on ? op<LetterDraft>('issue', { id: d.id, mode: d.dispatchMode }) : local(who, t => ops.issue(t, d, pad, sg))));
export const addDispatch = (r: NewDispatch, pad: LetterPad, who: string) => (st.on ? op<DispatchEntry>('addDispatch', { entry: r, padId: pad.id }) : local(who, t => ops.addDispatch(t, r, pad)));
export const addReceipt = (r: NewReceipt, who: string) => (st.on ? op<ReceiptEntry>('addReceipt', { entry: r }) : local(who, t => ops.addReceipt(t, r)));
export const cancelEntry = (kind: 'dispatch' | 'receipts', id: string, why: string, who: string) => (st.on ? op<void>('cancel', { kind, id, why }) : local(who, t => ops.cancelEntry(t, kind, id, why)));
export const dispose = (id: string, on: string, what: string, who: string) => (st.on ? op<void>('dispose', { id, disposedOn: on, disposal: what }) : local(who, t => ops.dispose(t, id, on, what)));
export const saveFile = (f: FileEntry, who: string) => (st.on ? op<void>('saveFile', { file: f }) : local(who, t => ops.saveFile(t, f)));
