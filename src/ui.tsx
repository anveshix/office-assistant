import { X } from 'lucide-react';
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { Me } from './api.ts';
import { PRIORITIES, STATUSES, actionName } from './shared/presets.ts';
import type { Bi, Entry, OfficeSettings, User } from './shared/types.ts';
import { daysBetween, dmy } from './shared/util.ts';

export const Ctx = createContext<{ me: Me; user: User; office: OfficeSettings; today: string; msg: { m: string; bad?: boolean } | null; reloadMe: () => void; toast: (m: string, bad?: boolean) => void }>(null!);
export const useOffice = () => useContext(Ctx);
export const can = (u: User, what: 'write' | 'approve' | 'admin') => what === 'admin' ? u.role === 'admin' : what === 'approve' ? ['admin', 'officer'].includes(u.role) : u.role !== 'viewer';

/** English first, Hindi in brackets. */
export const bi = (x?: Bi | null) => (x ? `${x.en} (${x.hi})` : '');

export function Field({ label, hint, children, className = '' }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return <label className={`block ${className}`}><span className="lbl">{label}</span>{children}{hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}</label>;
}
export function Select({ value, onChange, options, any, ...rest }: { value: string; onChange: (v: string) => void; options: Record<string, Bi> | [string, string][]; any?: string } & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value'>) {
  const list = Array.isArray(options) ? options : Object.entries(options).map(([k, v]) => [k, bi(v)] as [string, string]);
  return <select className="inp" value={value} onChange={e => onChange(e.target.value)} {...rest}>{any !== undefined && <option value="">{any}</option>}{list.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>;
}
export function Tag({ s }: { s: string }) {
  const c: Record<string, string> = { submitted: 'bg-amber-100 text-amber-900', returned: 'bg-red-100 text-red-800', approved: 'bg-sky-100 text-sky-900', dispatched: 'bg-emerald-100 text-emerald-900', disposed: 'bg-emerald-100 text-emerald-900', open: 'bg-amber-100 text-amber-900', cancelled: 'bg-slate-200 text-slate-600 line-through', closed: 'bg-slate-200 text-slate-700' };
  const extra: Record<string, Bi> = { open: { en: 'Pending', hi: 'लंबित' }, active: { en: 'Open', hi: 'चालू' }, disposed: { en: 'Disposed', hi: 'निष्पादित' }, closed: { en: 'Closed', hi: 'बंद' } };
  return <span className={`tag ${c[s] || 'bg-slate-100 text-slate-700'}`}>{bi(STATUSES[s] || extra[s])}</span>;
}
export const Urgent = ({ p }: { p: string }) => (p === 'normal' ? null : <span className="tag bg-red-700 text-white">{bi(PRIORITIES[p as 'urgent'])}</span>);
export function Due({ date }: { date?: string | null }) {
  const { today } = useOffice();
  if (!date) return <span className="text-slate-400">-</span>;
  const n = daysBetween(today, date);
  return <span className="whitespace-nowrap">{dmy(date)}<br /><b className={n < 0 ? 'text-red-700' : n <= 3 ? 'text-amber-700' : 'font-normal text-slate-500'}>{n < 0 ? `${-n} day${n < -1 ? 's' : ''} late (विलंब)` : n === 0 ? 'Today (आज)' : `${n} day${n > 1 ? 's' : ''} left (शेष)`}</b></span>;
}

export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId(), typed = useRef(false), { msg } = useOffice(), [before] = useState(msg);
  const leave = () => { if (!typed.current || confirm('Close without saving what you typed? (बिना सहेजे बंद करें?)')) onClose(); };
  useEffect(() => { const d = ref.current!; d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onInput={() => { typed.current = true; }} onCancel={e => { if (e.target !== ref.current) return; e.preventDefault(); leave(); }} onClose={() => { if (ref.current && !ref.current.open) onClose(); }} className={`m-auto w-[calc(100vw-2rem)] rounded-lg p-0 shadow-xl backdrop:bg-slate-900/50 ${wide ? 'max-w-4xl' : 'max-w-lg'}`}>
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3"><h2 id={id} className="text-base font-semibold">{title}</h2><button type="button" className="btn-icon" aria-label="Close (बंद करें)" onClick={leave}><X size={18} /></button></div>
      {/* A message at the corner of the page lies behind an open dialog. */}
      {msg?.bad && msg !== before && <p role="alert" className="border-b border-red-200 bg-red-50 px-5 py-3 text-sm text-red-800">{msg.m}</p>}
      <div className="max-h-[75vh] overflow-y-auto p-5">{children}</div>
    </dialog>
  );
}

/** Runs an action once, shows its error, and blocks a double click. */
export function useAction() {
  const { toast } = useOffice(), [busy, setBusy] = useState(false), lock = useRef(false);
  return { busy, run: async (fn: () => Promise<unknown>, done?: string) => {
    if (lock.current) return false;
    lock.current = true; setBusy(true);
    try { await fn(); if (done) toast(done); return true; } catch (e) { toast((e as Error).message, true); return false; } finally { lock.current = false; setBusy(false); }
  } };
}
export function Ask({ title, label, action, required = true, onClose, onDone, type = 'text', initial = '' }: { title: string; label: string; action: string; required?: boolean; onClose: () => void; onDone: (v: string) => Promise<unknown>; type?: string; initial?: string }) {
  const [v, setV] = useState(initial), a = useAction();
  return <Dialog title={title} onClose={onClose}><form onSubmit={async e => { e.preventDefault(); if (await a.run(() => onDone(v))) onClose(); }}>
    <Field label={label}>{type === 'text' ? <textarea className="inp h-24" autoFocus required={required} value={v} onChange={e => setV(e.target.value)} /> : <input type={type} className="inp" autoFocus required={required} value={v} onChange={e => setV(e.target.value)} />}</Field>
    <div className="mt-4 flex justify-end gap-2"><button type="button" className="btn" onClick={onClose}>Go back (वापस)</button><button className="btn-main" disabled={a.busy}>{action}</button></div></form></Dialog>;
}

export const PageHead = ({ en, hi, children }: { en: string; hi: string; children?: ReactNode }) => (
  <div className="no-print mb-5 flex flex-wrap items-end justify-between gap-3"><h1 className="text-2xl font-semibold text-slate-900">{en} <span className="text-lg font-normal text-slate-500">({hi})</span></h1><div className="flex flex-wrap gap-2">{children}</div></div>
);
export const Empty = ({ children }: { children: ReactNode }) => <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-slate-600">{children}</div>;
export const Problem = ({ text, retry }: { text: string; retry?: () => void }) => <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">{text} {retry && <button className="ml-2 underline" onClick={retry}>Try again (पुनः प्रयास)</button>}</div>;
export const Loading = () => <p className="py-10 text-center text-slate-500">Loading (लोड हो रहा है)…</p>;
export function Pager({ total, offset, size, set }: { total: number; offset: number; size: number; set: (n: number) => void }) {
  return <div className="no-print mt-3 flex items-center justify-between text-sm text-slate-600"><span>{total ? `${offset + 1}-${Math.min(offset + size, total)} of ${total} (कुल ${total})` : ''}</span>{total > size && <span className="flex gap-2"><button className="btn" disabled={!offset} onClick={() => set(offset - size)}>Previous (पिछला)</button><button className="btn" disabled={offset + size >= total} onClick={() => set(offset + size)}>Next (अगला)</button></span>}</div>;
}
export function History({ rows }: { rows: Entry[] }) {
  return <ol className="space-y-2 text-sm">{rows.map((h, i) => <li key={i} className="border-l-2 border-slate-200 pl-3"><b className="font-medium">{actionName(h.action)}</b> <span className="text-slate-500">{h.user_name}, {new Date(h.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })}</span>{h.detail && <div className="break-words text-slate-600">{h.detail}</div>}</li>)}</ol>;
}
