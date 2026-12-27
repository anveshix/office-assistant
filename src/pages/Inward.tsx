import { Download, Plus, Printer, ScanText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, download, go, qs, toBase64, useLoad } from '../api.ts';
import Scans from '../Scans.tsx';
import { KINDS, MODES, PRIORITIES } from '../shared/presets.ts';
import type { DocRow, Entry, InwardKind, InwardRow, User } from '../shared/types.ts';
import { addDays, csvCell, dmy, isDate } from '../shared/util.ts';
import { Ask, Dialog, Due, Empty, Field, History, Loading, PageHead, Pager, Problem, Select, Tag, Urgent, bi, can, useAction, useOffice } from '../ui.tsx';
import { FilePick } from './Files.tsx';

export const sections = (o: { sections: { code: string; hi: string; en: string }[] }) => o.sections.map(s => [s.code, `${s.en} (${s.hi})`] as [string, string]);

export function InwardForm({ row, seed, onClose, onDone }: { row?: InwardRow; seed?: Partial<InwardRow>; onClose: () => void; onDone: (id: number) => void }) {
  const { office, user, today, me, toast } = useOffice(), a = useAction(), users = useLoad<User[]>('/users').data;
  const [v, setV] = useState(() => ({ received_date: today, kind: 'general' as InwardKind, sender: '', sender_ref: '', sender_date: '', subject: '', mode: 'dak', section: user.section || office.sections[0].code, assigned_to: null as number | null, priority: 'normal', file_id: null as number | null, in_reply_to: null as number | null, ...seed, ...row, due_date: row?.due_date ?? seed?.due_date ?? '', confidential: !!row?.confidential }));
  const [scan, setScan] = useState<File | null>(null);
  const set = (x: Partial<typeof v>) => setV(o => ({ ...o, ...x })), k = KINDS[v.kind];
  const read = () => scan && a.run(async () => {
    const r = await api<Record<'sender' | 'sender_ref' | 'sender_date' | 'subject' | 'kind' | 'due_date', string>>('POST', '/ai/read', { mime: scan.type, data: await toBase64(scan) });
    set({ sender: r.sender || v.sender, sender_ref: r.sender_ref || v.sender_ref, sender_date: isDate(r.sender_date) ? r.sender_date : v.sender_date, subject: r.subject || v.subject, kind: r.kind in KINDS ? (r.kind as InwardKind) : v.kind, due_date: isDate(r.due_date) ? r.due_date : v.due_date });
  }, 'Filled from the scan. Check every entry (सभी प्रविष्टियाँ जाँच लें)');
  return <Dialog wide title={row ? `Change entry ${row.diary_no}/${row.year} (प्रविष्टि संशोधन)` : 'Enter a letter received (आगत पत्र प्रविष्टि)'} onClose={onClose}><form className="grid grid-cols-1 gap-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); a.run(async () => {
    const b = { ...v, due_date: v.due_date || null };
    if (row) { await api('PATCH', `/inward/${row.id}`, b); onDone(row.id); return; }
    const r = await api<{ id: number; diary: string }>('POST', '/inward', b);
    toast(`Diary number ${r.diary} (डायरी संख्या ${r.diary})`);
    if (scan) await api('POST', `/inward/${r.id}/attachments${qs({ name: scan.name })}`, scan).catch(x => toast(`The entry is saved, but the scan is not: ${x.message}`, true));
    onDone(r.id);
  }); }}>
    {!row && <div className="rounded-md bg-slate-50 p-3 sm:col-span-2"><Field label="Scan or photo of the letter (पत्र का स्कैन)" hint={me.ai ? 'Reading with AI sends this scan to Google Gemini. Do not use it for confidential letters. (स्कैन Google Gemini को जाएगा, गोपनीय पत्र हेतु प्रयोग न करें)' : undefined}><input type="file" className="inp" accept="application/pdf,image/png,image/jpeg" onChange={e => setScan(e.target.files?.[0] || null)} /></Field>{me.ai && scan && !v.confidential && <button type="button" className="btn mt-2" disabled={a.busy} onClick={read}><ScanText size={16} />Fill the form from the scan (स्कैन से भरें)</button>}</div>}
    <Field label="Received on (प्राप्ति तिथि)"><input type="date" className="inp" required disabled={!!row} max={today} value={v.received_date} onChange={e => set({ received_date: e.target.value })} /></Field>
    <Field label="Kind of letter (पत्र का प्रकार)"><Select value={v.kind} onChange={x => set({ kind: x as InwardKind })} options={KINDS} /></Field>
    <Field className="sm:col-span-2" label="From (प्रेषक का नाम / कार्यालय)"><textarea className="inp h-16" required value={v.sender} onChange={e => set({ sender: e.target.value })} /></Field>
    <Field label="Their letter no. (प्रेषक का पत्रांक)"><input className="inp" value={v.sender_ref} onChange={e => set({ sender_ref: e.target.value })} /></Field>
    <Field label="Their letter date (पत्र की तिथि)"><input type="date" className="inp" max={today} value={v.sender_date} onChange={e => set({ sender_date: e.target.value })} /></Field>
    <Field className="sm:col-span-2" label="Subject (विषय)"><textarea className="inp h-16" required value={v.subject} onChange={e => set({ subject: e.target.value })} /></Field>
    <Field label="Section (शाखा)"><Select value={v.section} onChange={x => set({ section: x })} options={sections(office)} /></Field>
    <Field label="Marked to (आवंटित कर्मी)"><Select any="Section only (केवल शाखा)" value={String(v.assigned_to || '')} onChange={x => set({ assigned_to: +x || null })} options={(users || []).filter(u => (u.active && u.role !== 'viewer') || u.id === v.assigned_to).map((u): [string, string] => [String(u.id), u.name])} /></Field>
    <Field label="Received by (प्राप्ति माध्यम)"><Select value={v.mode} onChange={x => set({ mode: x })} options={MODES} /></Field>
    <Field label="Priority (प्राथमिकता)"><Select value={v.priority} onChange={x => set({ priority: x as 'normal' })} options={PRIORITIES} /></Field>
    <Field label="Reply due by (निष्पादन की अंतिम तिथि)" hint={k.days && !v.due_date && isDate(v.received_date) ? `Blank means (रिक्त रहने पर) ${dmy(addDays(v.received_date, k.days))}. ${k.basis}` : k.basis}><input type="date" className="inp" value={v.due_date || ''} onChange={e => set({ due_date: e.target.value })} /></Field>
    <Field label="File (संचिका)"><FilePick value={v.file_id} label={row?.file_no} onChange={x => set({ file_id: x })} /></Field>
    <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" className="size-4" checked={v.confidential} onChange={e => set({ confidential: e.target.checked })} />Confidential: visible to officers, the entry clerk and the person marked (गोपनीय)</label>
    <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn" onClick={onClose}>Go back (वापस)</button><button className="btn-main" disabled={a.busy}>{row ? 'Save changes (सहेजें)' : 'Enter in register (पंजी में दर्ज करें)'}</button></div>
  </form></Dialog>;
}

function Detail({ id }: { id: number }) {
  const { user, office } = useOffice(), { data: x, error, reload } = useLoad<InwardRow & { documents: DocRow[]; history: Entry[] }>(`/inward/${id}`), [box, setBox] = useState('');
  if (error) return <Problem text={error} />; if (!x) return <Loading />;
  const s = office.sections.find(s => s.code === x.section), w = can(user, 'write');
  const rows: [string, React.ReactNode][] = [['From (प्रेषक)', x.sender], ['Letter no. and date (पत्रांक, दिनांक)', [x.sender_ref, dmy(x.sender_date)].filter(Boolean).join(', ') || '-'], ['Received (प्राप्ति)', `${dmy(x.received_date)}, ${bi(MODES[x.mode])}`], ['Kind (प्रकार)', bi(KINDS[x.kind])], ['Section (शाखा)', s ? bi(s) : x.section], ['Marked to (आवंटित)', x.assignee || '-'], ['Due (देय तिथि)', x.status === 'open' ? <Due date={x.due_date} /> : dmy(x.due_date) || '-'], ['File (संचिका)', x.file_id ? <a className="text-ink-2 underline" href={`#/files/${x.file_id}`}>{x.file_no}</a> : '-']];
  if (x.in_reply_to) rows.push(['In reply to (उत्तर में)', <a className="text-ink-2 underline" href={`#/document/${x.in_reply_to}`}>Our letter (हमारा पत्र)</a>]);
  if (x.disposal) rows.push(['Disposal (निष्पादन)', `${x.disposal} (${dmy(x.disposed_date)})`]);
  return <>
    <PageHead en={`Diary no. ${x.diary_no}/${x.year}`} hi="आगत पत्र">
      <a className="btn" href="#/inward">Register (पंजी)</a>
      {w && x.status === 'open' && <><button className="btn" onClick={() => setBox('edit')}>Change entry (संशोधन)</button><button className="btn" onClick={() => setBox('dispose')}>Dispose (निष्पादित करें)</button><a className="btn-main" href={`#/new?reply=${x.id}`}>Write reply (उत्तर लिखें)</a></>}
      {w && x.status === 'disposed' && <button className="btn" onClick={() => setBox('reopen')}>Reopen (पुनः खोलें)</button>}
    </PageHead>
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[2fr_1fr]">
      <section className="card"><div className="mb-3 flex flex-wrap gap-2"><Tag s={x.status} /><Urgent p={x.priority} />{!!x.confidential && <span className="tag bg-slate-800 text-white">Confidential (गोपनीय)</span>}</div><h2 className="mb-4 text-lg font-semibold">{x.subject}</h2><dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">{rows.map(([k, v]) => <div key={k}><dt className="text-xs font-semibold text-slate-500">{k}</dt><dd>{v}</dd></div>)}</dl></section>
      <section className="card"><h2 className="mb-3 font-semibold">Scans (स्कैन)</h2><Scans kind="inward" id={x.id} /></section>
      <section className="card"><h2 className="mb-3 font-semibold">Replies and notes (उत्तर एवं टिप्पणी)</h2>{x.documents.length ? <ul className="space-y-2 text-sm">{x.documents.map(d => <li key={d.id}><a className="text-ink-2 underline" href={`#/document/${d.id}`}>{d.letter_no || `#${d.id}`} {d.subject}</a> <Tag s={d.status} /></li>)}</ul> : <p className="text-sm text-slate-500">Nothing written yet (अभी कुछ नहीं लिखा गया)</p>}</section>
      <section className="card"><h2 className="mb-3 font-semibold">History (इतिहास)</h2><History rows={x.history} /></section>
    </div>
    {box === 'edit' && <InwardForm row={x} onClose={() => setBox('')} onDone={() => { setBox(''); reload(); }} />}
    {(box === 'dispose' || box === 'reopen') && <Ask title={box === 'dispose' ? 'Dispose of this letter (पत्र का निष्पादन)' : 'Reopen this letter (पुनः खोलें)'} label={box === 'dispose' ? 'How was it disposed of? (निष्पादन का विवरण)' : 'Reason (कारण)'} action={box === 'dispose' ? 'Mark disposed (निष्पादित)' : 'Reopen (पुनः खोलें)'} onClose={() => setBox('')} onDone={r => api('POST', `/inward/${id}/${box}`, { remark: r }).then(reload)} />}
  </>;
}

const SIZE = 50;
export function useRegister<T>(path: string, init: Record<string, string>) {
  const [f, setF] = useState<Record<string, string>>(init), [term, setTerm] = useState(init.q || ''), [offset, setOffset] = useState(0);
  useEffect(() => { const t = setTimeout(() => setF(o => (o.q === term || (!o.q && !term) ? o : (setOffset(0), { ...o, q: term }))), 300); return () => clearTimeout(t); }, [term]);
  const [printing, setPrinting] = useState(false);
  const load = useLoad<{ total: number; rows: T[]; postage?: number }>(path + qs({ ...f, limit: printing ? 5000 : SIZE, offset: printing ? 0 : offset }));
  // Printing needs every row of the list, not only the page on the screen.
  useEffect(() => { if (printing && load.data && load.data.rows.length === Math.min(load.data.total, 5000)) { print(); setPrinting(false); } }, [printing, load.data]);
  return { ...load, f, print: () => setPrinting(true), set: (x: Record<string, string>) => { setOffset(0); setF({ ...f, ...x }); }, term, setTerm, offset, setOffset, size: SIZE, all: () => api<{ rows: T[]; total: number }>('GET', path + qs({ ...f, limit: 5000 })) };
}
export function toCsv(name: string, head: string[], rows: unknown[][]) { download(name, '\ufeff' + [head, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8'); }

export default function Inward({ id, params }: { id?: number; params: Record<string, string> }) {
  const { office, user, today, toast } = useOffice(), { new: isNew, ...init } = params;
  const r = useRegister<InwardRow>('/inward', init), [adding, setAdding] = useState(!!isNew && can(user, 'write')), a = useAction();
  if (id) return <Detail id={id} />;
  return <>
    <PageHead en="Letters received" hi="आगत पंजी">
      <button className="btn" onClick={() => a.run(async () => { const all = await r.all(); toCsv(`inward-${today}.csv`, ['Diary no.', 'Received', 'From', 'Letter no.', 'Letter date', 'Subject', 'Kind', 'Section', 'Marked to', 'Due', 'File', 'Status', 'Disposal'], all.rows.map(x => [`${x.diary_no}/${x.year}`, dmy(x.received_date), x.sender, x.sender_ref, dmy(x.sender_date), x.subject, KINDS[x.kind].en, x.section, x.assignee, dmy(x.due_date), x.file_no, x.status, x.disposal])); if (all.total > 5000) toast('Only the latest 5000 entries were exported. Choose a shorter period.', true); })}><Download size={16} />Excel (CSV)</button>
      <button className="btn" disabled={!r.data?.total} onClick={r.print}><Printer size={16} />Print (मुद्रण)</button>
      {can(user, 'write') && <button className="btn-main" onClick={() => setAdding(true)}><Plus size={16} />Enter a letter (पत्र दर्ज करें)</button>}
    </PageHead>
    <div className="no-print mb-4 grid grid-cols-2 gap-3 md:grid-cols-6"><input type="search" className="inp col-span-2" aria-label="Search the register (पंजी में खोजें)" placeholder="Search (खोजें)" value={r.term} onChange={e => r.setTerm(e.target.value)} />
      <Select aria-label="Status (स्थिति)" any="All (सभी)" value={r.f.overdue ? 'late' : r.f.status || ''} onChange={x => r.set(x === 'late' ? { overdue: '1', status: '' } : { overdue: '', status: x })} options={[['open', 'Pending (लंबित)'], ['late', 'Late (विलंबित)'], ['disposed', 'Disposed (निष्पादित)']]} />
      <Select aria-label="Section (शाखा)" any="All sections (सभी शाखा)" value={r.f.section || ''} onChange={x => r.set({ section: x })} options={sections(office)} />
      <label><span className="sr-only">From date (तिथि से)</span><input type="date" className="inp" title="From date (तिथि से)" value={r.f.from || ''} onChange={e => r.set({ from: e.target.value })} /></label><label><span className="sr-only">To date (तिथि तक)</span><input type="date" className="inp" title="To date (तिथि तक)" value={r.f.to || ''} onChange={e => r.set({ to: e.target.value })} /></label></div>
    {r.error ? <Problem text={r.error} retry={r.reload} /> : !r.data ? <Loading /> : !r.data.total ? <Empty>No letters match (कोई पत्र नहीं मिला). {Object.values(r.f).some(Boolean) && <button className="underline" onClick={() => { r.setTerm(''); r.set(Object.fromEntries(Object.keys(r.f).map(k => [k, '']))); }}>Clear filters (फिल्टर हटाएँ)</button>}</Empty> : <>
      <h2 className="mb-2 hidden text-center font-semibold print:block">{office.office.hi}: आगत पंजी</h2>
      <div className="print-register overflow-x-auto rounded-lg border border-slate-200 bg-white"><table className="reg"><thead><tr><th>Diary no. (डायरी सं०)</th><th>Received (प्राप्ति)</th><th>From (प्रेषक)</th><th>Letter no., date (पत्रांक)</th><th>Subject (विषय)</th><th>Section (शाखा)</th><th>Due (देय)</th><th>Status (स्थिति)</th></tr></thead>
        <tbody>{r.data.rows.map(x => <tr key={x.id}><td className="whitespace-nowrap"><a className="font-semibold text-ink-2 underline" href={`#/inward/${x.id}`}>{x.diary_no}/{x.year}</a></td><td className="whitespace-nowrap">{dmy(x.received_date)}</td><td className="max-w-56">{x.sender}</td><td>{x.sender_ref}<br />{dmy(x.sender_date)}</td><td className="min-w-56">{x.subject} <Urgent p={x.priority} />{!!x.confidential && <span className="tag bg-slate-800 text-white">गोपनीय</span>}{x.kind !== 'general' && <div className="text-xs text-slate-500">{bi(KINDS[x.kind])}</div>}</td><td>{x.section}<br /><span className="text-slate-500">{x.assignee}</span></td><td>{x.status === 'open' ? <Due date={x.due_date} /> : dmy(x.due_date) || '-'}</td><td><Tag s={x.status} />{x.disposal && <div className="mt-1 max-w-48 text-xs text-slate-600">{x.disposal}</div>}</td></tr>)}</tbody></table></div>
      <Pager total={r.data.total} offset={r.offset} size={r.size} set={r.setOffset} /></>}
    {adding && <InwardForm seed={params.replyTo ? { in_reply_to: +params.replyTo, sender: params.sender || '' } : undefined} onClose={() => setAdding(false)} onDone={n => { setAdding(false); go(`/inward/${n}`); }} />}
  </>;
}
