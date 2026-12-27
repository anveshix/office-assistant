import { Download, Plus, Printer } from 'lucide-react';
import { useState } from 'react';
import { api } from '../api.ts';
import { FORMS, MODES } from '../shared/presets.ts';
import type { DocRow } from '../shared/types.ts';
import { dmy } from '../shared/util.ts';
import { Dialog, Due, Empty, Field, Loading, PageHead, Pager, Problem, Select, Tag, Urgent, bi, can, useAction, useOffice } from '../ui.tsx';
import { FilePick } from './Files.tsx';
import { sections, toCsv, useRegister } from './Inward.tsx';

export function DocumentList({ params }: { params: Record<string, string> }) {
  const { user, office } = useOffice(), r = useRegister<DocRow>('/documents', { status: params.status || 'draft,returned,submitted,approved' });
  const tabs: [string, string][] = [['draft,returned,submitted,approved', 'All in progress (सभी)'], ['draft', 'Drafts (प्रारूप)'], ['submitted', 'Awaiting approval (अनुमोदनार्थ)'], ['returned', 'Returned (वापस)'], ['approved', 'Approved (अनुमोदित)']];
  return <>
    <PageHead en="Drafts and approval" hi="प्रारूप एवं अनुमोदन" />
    <div className="mb-4 flex flex-wrap items-center gap-2">{tabs.map(([k, l]) => <button key={k} aria-pressed={r.f.status === k} className={r.f.status === k ? 'btn-main' : 'btn'} onClick={() => r.set({ status: k })}>{l}</button>)}<input type="search" className="inp min-w-48 flex-1" aria-label="Search drafts (खोजें)" placeholder="Search (खोजें)" value={r.term} onChange={e => r.setTerm(e.target.value)} /></div>
    {r.error ? <Problem text={r.error} retry={r.reload} /> : !r.data ? <Loading /> : !r.data.total ? <Empty><p className="mb-4">No papers here (यहाँ कोई पत्र नहीं)</p>{can(user, 'write') && <a className="btn-main" href="#/new">Write a letter (पत्र लिखें)</a>}</Empty> : <>
      <div className="relative overflow-x-auto rounded-lg border border-slate-200 bg-white"><table className="reg"><thead><tr><th>Subject (विषय)</th><th>Form (प्रकार)</th><th>To (प्राप्तकर्ता)</th><th>Section, by (शाखा, लेखक)</th><th>Changed (अद्यतन)</th><th>Status (स्थिति)</th></tr></thead><tbody>{r.data.rows.map(d => <tr key={d.id}><td className="min-w-60"><a className="font-semibold text-ink-2 underline" href={`#/document/${d.id}`}>{d.subject || 'No subject (विषय रिक्त)'}</a> <Urgent p={d.priority} /></td><td>{bi(FORMS[d.form])}</td><td className="max-w-56">{d.recipient}</td><td>{office.sections.find(s => s.code === d.section)?.en || d.section}<br /><span className="text-slate-500">{d.creator}</span></td><td className="whitespace-nowrap">{dmy(d.updated_at.slice(0, 10))}</td><td><Tag s={d.status} />{d.status === 'returned' && <div className="mt-1 max-w-56 text-xs text-red-800">{d.remark}</div>}</td></tr>)}</tbody></table></div>
      <Pager total={r.data.total} offset={r.offset} size={r.size} set={r.setOffset} /></>}
  </>;
}

function Direct({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { office, user, toast } = useOffice(), a = useAction();
  const [v, setV] = useState({ subject: '', to: '', section: user.section || office.sections[0].code, by: office.signatories[0].desig.hi, mode: 'dak', tracking: '', postage: '', reply_due: '', file_id: null as number | null, confidential: false });
  const set = (x: Partial<typeof v>) => setV({ ...v, ...x });
  return <Dialog title="Give a number to a signed letter (हस्ताक्षरित पत्र को पत्रांक)" onClose={onClose}><form className="grid grid-cols-1 gap-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); a.run(async () => { const r = await api<{ letter_no: string; dispatch_date: string }>('POST', '/documents/direct', { ...v, postage: Number(v.postage) || 0 }); toast(`Letter number ${r.letter_no}, ${dmy(r.dispatch_date)} (पत्रांक ${r.letter_no})`); onDone(); }); }}>
    <p className="text-sm text-slate-600 sm:col-span-2">Use this for a letter typed outside this system and already signed. (बाहर टंकित एवं हस्ताक्षरित पत्र हेतु)</p>
    <Field className="sm:col-span-2" label="Subject (विषय)"><textarea className="inp h-16" required value={v.subject} onChange={e => set({ subject: e.target.value })} /></Field><Field className="sm:col-span-2" label="To (प्राप्तकर्ता)"><textarea className="inp h-16" required value={v.to} onChange={e => set({ to: e.target.value })} /></Field>
    <Field label="Section (शाखा)"><Select value={v.section} onChange={x => set({ section: x })} options={sections(office)} /></Field><Field label="Signed by (हस्ताक्षरकर्ता)"><input className="inp" required value={v.by} onChange={e => set({ by: e.target.value })} /></Field>
    <DispatchFields v={v} set={set} /><Field label="File (संचिका)"><FilePick value={v.file_id} onChange={x => set({ file_id: x })} /></Field>
    <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" className="size-4" checked={v.confidential} onChange={e => set({ confidential: e.target.checked })} />Confidential (गोपनीय)</label>
    <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn" onClick={onClose}>Go back (वापस)</button><button className="btn-main" disabled={a.busy}>Give number (पत्रांक दें)</button></div></form></Dialog>;
}
export function DispatchFields({ v, set }: { v: { mode: string; tracking: string; postage: string; reply_due: string }; set: (x: Partial<{ mode: string; tracking: string; postage: string; reply_due: string }>) => void }) {
  return <><Field label="Sent by (प्रेषण माध्यम)"><Select value={v.mode} onChange={x => set({ mode: x })} options={MODES} /></Field><Field label="Tracking / receipt no. (ट्रैकिंग सं०)"><input className="inp" value={v.tracking} onChange={e => set({ tracking: e.target.value })} /></Field><Field label="Postage, ₹ (डाक व्यय)"><input type="number" min="0" step="0.01" className="inp" value={v.postage} onChange={e => set({ postage: e.target.value })} /></Field><Field label="Reply expected by (उत्तर की तिथि)" hint="The dashboard will prompt a reminder (तिथि बीतने पर स्मार की सूचना मिलेगी)"><input type="date" className="inp" value={v.reply_due} onChange={e => set({ reply_due: e.target.value })} /></Field></>;
}

export function OutwardRegister({ params }: { params: Record<string, string> }) {
  const { user, office, today, toast } = useOffice(), r = useRegister<DocRow>('/documents', { register: '1', ...params }), a = useAction(), [adding, setAdding] = useState(false);
  return <>
    <PageHead en="Dispatch register" hi="निर्गत पंजी">
      <button className="btn" onClick={() => a.run(async () => { const all = await r.all(); toCsv(`outward-${today}.csv`, ['No.', 'Letter no.', 'Date', 'To', 'Subject', 'Form', 'Section', 'Approved by', 'Sent by', 'Tracking', 'Postage', 'File', 'Reply due', 'Replied', 'Status'], all.rows.map(d => [`${d.seq}/${d.year}`, d.letter_no, dmy(d.dispatch_date), d.recipient, d.subject, FORMS[d.form].en, d.section, d.approved_name, MODES[d.mode!]?.en, d.tracking, d.postage, d.file_no, dmy(d.reply_due), dmy(d.replied_on), d.status])); if (all.total > 5000) toast('Only the latest 5000 entries were exported. Choose a shorter period.', true); })}><Download size={16} />Excel (CSV)</button>
      <button className="btn" disabled={!r.data?.total} onClick={r.print}><Printer size={16} />Print (मुद्रण)</button>{can(user, 'write') && <button className="btn-main" onClick={() => setAdding(true)}><Plus size={16} />Number a signed letter (पत्रांक दें)</button>}
    </PageHead>
    <div className="no-print mb-4 grid grid-cols-2 gap-3 md:grid-cols-6"><input type="search" className="inp col-span-2" aria-label="Search the register (पंजी में खोजें)" placeholder="Search (खोजें)" value={r.term} onChange={e => r.setTerm(e.target.value)} />
      <Select aria-label="Show (दिखाएँ)" any="All letters (सभी पत्र)" value={r.f.awaiting || ''} onChange={x => r.set({ awaiting: x })} options={[['1', 'Reply awaited (उत्तर प्रतीक्षित)'], ['late', 'Reply overdue (उत्तर विलंबित)']]} /><Select aria-label="Section (शाखा)" any="All sections (सभी शाखा)" value={r.f.section || ''} onChange={x => r.set({ section: x })} options={sections(office)} />
      <label><span className="sr-only">From date (तिथि से)</span><input type="date" className="inp" title="From date (तिथि से)" value={r.f.from || ''} onChange={e => r.set({ from: e.target.value })} /></label><label><span className="sr-only">To date (तिथि तक)</span><input type="date" className="inp" title="To date (तिथि तक)" value={r.f.to || ''} onChange={e => r.set({ to: e.target.value })} /></label></div>
    {r.error ? <Problem text={r.error} retry={r.reload} /> : !r.data ? <Loading /> : !r.data.total ? <Empty>No dispatched letters match (कोई निर्गत पत्र नहीं मिला)</Empty> : <>
      <h2 className="mb-2 hidden text-center font-semibold print:block">{office.office.hi}: निर्गत पंजी</h2>
      <div className="print-register overflow-x-auto rounded-lg border border-slate-200 bg-white"><table className="reg"><thead><tr><th>Letter no. (पत्रांक)</th><th>Date (दिनांक)</th><th>To (प्राप्तकर्ता)</th><th>Subject (विषय)</th><th>Sent by (माध्यम)</th><th className="text-right!">Postage ₹ (डाक व्यय)</th><th>Reply (उत्तर)</th></tr></thead><tbody>{r.data.rows.map(d => <tr key={d.id} className={d.status === 'cancelled' ? 'text-slate-500' : ''}><td className="whitespace-nowrap"><a className="font-semibold text-ink-2 underline" href={`#/document/${d.id}`}>{d.letter_no}</a><br /><span className="text-xs text-slate-500">{d.year}</span></td><td className="whitespace-nowrap">{dmy(d.dispatch_date)}</td><td className="max-w-60">{d.recipient}</td><td className="min-w-56">{d.subject}{d.status === 'cancelled' && <div><Tag s="cancelled" /></div>}</td><td>{bi(MODES[d.mode!])}<br /><span className="text-slate-500">{d.tracking}</span></td><td className="text-right tabular-nums">{d.postage ? d.postage.toFixed(2) : ''}</td><td>{d.replied_on ? `Received ${dmy(d.replied_on)} (प्राप्त)` : d.reply_due && d.status === 'dispatched' ? <Due date={d.reply_due} /> : '-'}</td></tr>)}</tbody></table></div>
      <p className="mt-2 text-sm">Total postage of this list: <b>₹{(r.data.postage || 0).toFixed(2)}</b> (कुल डाक व्यय)</p><Pager total={r.data.total} offset={r.offset} size={r.size} set={r.setOffset} /></>}
    {adding && <Direct onClose={() => setAdding(false)} onDone={() => { setAdding(false); r.reload(); }} />}
  </>;
}
