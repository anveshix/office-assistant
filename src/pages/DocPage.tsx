import { CircleAlert, FileDown, Mic, Plus, Printer, Sparkles, Square, Trash2, TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, download, go, toBase64, useLoad } from '../api.ts';
import Paper from '../Paper.tsx';
import Scans from '../Scans.tsx';
import { checkDoc, type Finding } from '../shared/layout.ts';
import { FORMS, MODES, PRIORITIES } from '../shared/presets.ts';
import { DESKS, TEMPLATES, buildDoc, emptyDoc, replySeed, templateById, type Template } from '../shared/templates.ts';
import { TABLE_MARK, type DocBody, type DocRow, type Entry, type FileRow, type InwardRow, type Lang, type Priority } from '../shared/types.ts';
import { dmy } from '../shared/util.ts';
import { Ask, Dialog, Field, History, Loading, PageHead, Problem, Select, Tag, Urgent, bi, can, useAction, useOffice } from '../ui.tsx';
import { FilePick } from './Files.tsx';
import { sections } from './Inward.tsx';
import { DispatchFields } from './Outward.tsx';

const lines = (s: string) => s.split('\n');

function Findings({ list }: { list: Finding[] }) {
  if (!list.length) return <p className="text-sm text-emerald-800">Format checks passed. Read it once more for facts and names. (प्रारूप जाँच पूर्ण, तथ्य स्वयं जाँचें)</p>;
  return <ul className="space-y-1.5 text-sm">{list.map(f => <li key={f.en} className={`flex gap-2 ${f.level === 'error' ? 'text-red-800' : 'text-amber-900'}`}>{f.level === 'error' ? <CircleAlert size={16} className="mt-0.5 shrink-0" aria-label="Must fix" /> : <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-label="Check" />}<span>{f.en} ({f.hi})</span></li>)}</ul>;
}

function Gallery({ lang, setLang, pick }: { lang: Lang; setLang: (l: Lang) => void; pick: (t: Template | DocBody) => void }) {
  const { office, user, toast } = useOffice(), own = useLoad<{ id: number; name: string; body: DocBody }[]>('/templates'), [q, setQ] = useState(''), s = q.trim().toLowerCase();
  const hit = (t: Template) => !s || `${t.hi} ${t.en} ${bi(FORMS[t.form])} ${bi(DESKS[t.desk])}`.toLowerCase().includes(s);
  const blank = (['letter', 'do', 'om', 'order', 'circular', 'notice', 'note', 'endorsement', 'minutes', 'certificate'] as const);
  return <>
    <PageHead en="What do you want to write?" hi="क्या लिखना है?"><div className="flex rounded-md border border-slate-300 bg-white p-0.5" role="group" aria-label="Language of the letter (पत्र की भाषा)">{(['hi', 'en'] as const).map(l => <button key={l} aria-pressed={lang === l} className={`rounded px-4 py-1.5 text-sm font-semibold ${lang === l ? 'bg-ink-2 text-white' : ''}`} onClick={() => setLang(l)}>{l === 'hi' ? 'हिंदी' : 'English'}</button>)}</div></PageHead>
    <input type="search" className="inp mb-6 max-w-xl" autoFocus aria-label="Find a format (प्रारूप खोजें)" placeholder="Transfer, RTI, reminder, allotment (स्थानांतरण, स्मार)" value={q} onChange={e => setQ(e.target.value)} />
    {!!own.data?.length && !s && <section className="mb-6"><h2 className="mb-2 font-semibold">Your office's own formats (कार्यालय के अपने प्रारूप)</h2><div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{own.data.map(o => <div key={o.id} className="flex rounded-md border border-slate-200 bg-white"><button className="min-w-0 flex-1 px-4 py-3 text-left hover:bg-slate-50" onClick={() => pick(o.body)}><b className="font-semibold">{o.name}</b><span className="block text-xs text-slate-500">{bi(FORMS[o.body.form])}</span></button>{can(user, 'approve') && <button className="btn-icon m-1" aria-label={`Delete format ${o.name} (हटाएँ)`} onClick={() => confirm(`Delete the format "${o.name}"? (प्रारूप हटाएँ?)`) && api('DELETE', `/templates/${o.id}`).then(own.reload, e => toast(e.message, true))}><Trash2 size={15} /></button>}</div>)}</div></section>}
    {Object.entries(DESKS).map(([d, name]) => { const list = TEMPLATES.filter(t => t.desk === d && hit(t)); return list.length > 0 && <section key={d} className="mb-6"><h2 className="mb-2 font-semibold">{bi(name)}</h2><div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{list.map(t => <button key={t.id} className="rounded-md border border-slate-200 bg-white px-4 py-3 text-left hover:border-ink-2" onClick={() => pick(t)}><b className="font-semibold">{t.en}</b><span className="block text-sm text-slate-600">{t.hi}</span></button>)}</div></section>; })}
    {!TEMPLATES.some(hit) && <p className="mb-6 text-slate-600">No ready format for this. Start from a blank form below. (तैयार प्रारूप नहीं है, नीचे से रिक्त प्रपत्र चुनें)</p>}
    <section><h2 className="mb-2 font-semibold">Blank forms (रिक्त प्रपत्र)</h2><div className="flex flex-wrap gap-2">{blank.map(f => <button key={f} className="btn" onClick={() => pick(emptyDoc(f, lang, office))}>{bi(FORMS[f])}</button>)}</div></section>
  </>;
}

function TableEdit({ table, onChange }: { table: NonNullable<DocBody['table']>; onChange: (t: NonNullable<DocBody['table']>) => void }) {
  const set = (i: number, j: number, v: string) => onChange({ ...table, rows: table.rows.map((r, a) => (a === i ? table.head.map((_, b) => (b === j ? v : r[b] || '')) : r)) });
  const add = () => { const n = Number(table.rows.at(-1)?.[0]); onChange({ ...table, rows: [...table.rows, table.head.map((_, i) => (i === 0 && (n || !table.rows.length) ? String((n || 0) + 1) : ''))] }); };
  return <div><div className="relative overflow-x-auto"><table className="w-full min-w-[34rem] text-sm"><thead><tr>{table.head.map((h, i) => <th key={i} className="p-1 text-left"><input className="w-full rounded border border-transparent bg-slate-100 px-2 py-1 font-semibold" aria-label={`Column ${i + 1} heading`} value={h} onChange={e => onChange({ ...table, head: table.head.map((x, j) => (j === i ? e.target.value : x)) })} /></th>)}<th className="w-9"><span className="sr-only">Remove</span></th></tr></thead><tbody>{table.rows.map((r, i) => <tr key={i}>{table.head.map((h, j) => <td key={j} className={`p-1 align-top ${j === 0 ? 'w-16' : ''}`}><textarea rows={1} className="field-sizing-content w-full resize-none rounded border border-slate-300 px-2 py-1" aria-label={`${h}, row ${i + 1}`} value={r[j] || ''} onChange={e => set(i, j, e.target.value)} onPaste={e => {
    // Rows copied from Excel fill the table from this cell onwards.
    const t = e.clipboardData.getData('text/plain'); if (!t.includes('\t')) return;
    e.preventDefault(); const rows = table.rows.map(x => [...x]);
    t.replace(/\r/g, '').replace(/\n$/, '').split('\n').forEach((l, a) => { rows[i + a] ??= table.head.map(() => ''); l.split('\t').forEach((c, b) => { if (j + b < table.head.length) rows[i + a][j + b] = c.trim(); }); });
    onChange({ ...table, rows });
  }} /></td>)}<td className="align-top"><button type="button" className="btn-icon" aria-label={`Remove row ${i + 1} (पंक्ति हटाएँ)`} onClick={() => onChange({ ...table, rows: table.rows.filter((_, a) => a !== i) })}><Trash2 size={15} /></button></td></tr>)}</tbody></table></div><button type="button" className="btn mt-2" onClick={add}><Plus size={15} />Add row (पंक्ति जोड़ें)</button><span className="ml-3 text-xs text-slate-500">You can paste rows from Excel (Excel से पेस्ट करें)</span></div>;
}

function Assist({ body, onDone }: { body: DocBody; onDone: (x: { subject: string; paras: string[] }) => void }) {
  const [text, setText] = useState(''), [verify, setVerify] = useState<string[]>([]), [rec, setRec] = useState(false), a = useAction(), mr = useRef<MediaRecorder | null>(null), { toast } = useOffice();
  useEffect(() => () => { if (mr.current?.state === 'recording') { mr.current.onstop = null; mr.current.stop(); mr.current.stream.getTracks().forEach(t => t.stop()); } }, []);
  const dictate = async () => {
    if (rec) { mr.current?.stop(); return; }
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { toast('The microphone is blocked. Allow it in the browser; it also needs https. (माइक की अनुमति दें)', true); return; }
    const chunks: Blob[] = [], m = new MediaRecorder(stream); mr.current = m;
    m.ondataavailable = e => chunks.push(e.data);
    m.onstop = () => { setRec(false); stream.getTracks().forEach(t => t.stop()); a.run(async () => { const mime = (m.mimeType || 'audio/webm').split(';')[0]; const r = await api<{ text: string }>('POST', '/ai/transcribe', { mime, data: await toBase64(new Blob(chunks)) }); setText(t => (t ? t + '\n' : '') + r.text); }); };
    m.start(); setRec(true);
  };
  return <section className="rounded-md border border-slate-200 bg-slate-50 p-4"><Field label="Tell the AI what to write or change (ए.आई. को निर्देश)" hint="Phone, Aadhaar, bank numbers and e-mail are hidden before sending. Names are not. Do not use for confidential papers. (नाम नहीं छिपते, गोपनीय पत्र हेतु प्रयोग न करें)"><textarea className="inp h-24" value={text} onChange={e => setText(e.target.value)} placeholder="Example: make it firmer and ask for the report in 3 days (उदाहरण: 3 दिनों में प्रतिवेदन माँगें)" /></Field>
    <div className="mt-2 flex flex-wrap gap-2"><button type="button" className="btn" disabled={a.busy && !rec} onClick={dictate}>{rec ? <><Square size={15} />Stop (रोकें)</> : <><Mic size={15} />Dictate (बोलकर लिखें)</>}</button><button type="button" className="btn-main" disabled={a.busy || rec || !text.trim()} onClick={() => a.run(async () => { const r = await api<{ subject: string; paras: string[]; verify: string[] }>('POST', '/ai/draft', { form: body.form, lang: body.lang, instruction: text, subject: body.subject, paras: body.paras }); setVerify(r.verify); onDone(r); }, 'Text updated. Check the facts (तथ्य जाँच लें)')}><Sparkles size={15} />{a.busy ? 'Writing (लिखा जा रहा है)…' : 'Write (लिखें)'}</button></div>
    {verify.length > 0 && <div className="mt-3 text-sm"><b>Check before you cite (उद्धृत करने से पहले जाँचें)</b><ul className="list-disc pl-5">{verify.map(v => <li key={v}>{v}</li>)}</ul></div>}</section>;
}

interface Meta { section: string; priority: Priority; confidential: boolean; file_id: number | null; inward_id: number | null }

/** False while the text is still exactly what the details produce. */
const editedByHand = (b: DocBody, t: Template | undefined, o: Parameters<typeof buildDoc>[3]) => {
  if (!t) return true;
  const n = buildDoc(t, b.fields, b.lang, o);
  return (['title', 'subject', 'refs', 'to', 'salutation', 'paras', 'close', 'enclosures', 'copyTo'] as const).some(k => JSON.stringify(n[k]) !== JSON.stringify(b[k]));
};

function Editor({ start, meta: m0, row, fileNo, diary, onSaved }: { start: DocBody; meta: Meta; row?: DocRow; fileNo?: string | null; diary?: string | null; onSaved: (id: number, then?: string) => void }) {
  const { office, me, user, today } = useOffice(), a = useAction();
  const t = start.templateId ? templateById(start.templateId) : undefined;
  const [body, setBody] = useState(start), [meta, setMeta] = useState(m0), [tab, setTab] = useState<'fields' | 'text'>(t && t.fields.length && !editedByHand(start, t, office) ? 'fields' : 'text');
  const [signer, setSigner] = useState(0), [touched, setTouched] = useState(() => editedByHand(start, t, office)), [dirty, setDirty] = useState(!row), saved = useRef({ id: row?.id, version: row?.version });
  useEffect(() => { window.unsaved = dirty; const f = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); }; addEventListener('beforeunload', f); return () => { removeEventListener('beforeunload', f); window.unsaved = false; }; }, [dirty]);
  const edit = (x: Partial<DocBody>) => { setBody(b => ({ ...b, ...x })); setTouched(true); setDirty(true); };
  const rebuild = (fields: Record<string, string>, lang = body.lang, s = signer) => { const n = buildDoc(t!, fields, lang, office, s); setBody({ ...n, table: lang === body.lang ? body.table : n.table && body.table ? { ...n.table, rows: body.table.rows } : n.table }); setDirty(true); };
  const pickSigner = (i: number) => { setSigner(i); const s = office.signatories[i]; setBody(b => ({ ...b, signName: s.name[b.lang], signDesig: s.desig[b.lang] })); setDirty(true); };
  const save = (then?: string) => a.run(async () => {
    const b = { body, ...meta };
    const r = saved.current.id ? await api<{ id: number; version: number }>('PUT', `/documents/${saved.current.id}`, { ...b, version: saved.current.version }) : await api<{ id: number; version: number }>('POST', '/documents', b);
    saved.current = r; setDirty(false); window.unsaved = false;
    if (then === 'submit') await api('POST', `/documents/${r.id}/submit`);
    onSaved(r.id, then);
  }, then ? 'Sent for approval (अनुमोदन हेतु भेजा गया)' : 'Saved (सहेजा गया)');
  const saveRef = useRef(save); saveRef.current = save;
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); saveRef.current(); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  const findings = checkDoc(body), T = (k: 'subject' | 'title' | 'salutation' | 'close' | 'signName', label: string) => <Field label={label}><input className="inp" value={body[k]} onChange={e => edit({ [k]: e.target.value })} /></Field>;
  const L = (k: 'refs' | 'enclosures' | 'copyTo', label: string) => <Field label={label} hint="One per line (प्रति पंक्ति एक)"><textarea className="inp field-sizing-content min-h-16" value={body[k].join('\n')} onChange={e => edit({ [k]: e.target.value ? lines(e.target.value) : [] })} /></Field>;
  return <>
    <PageHead en={t?.en || FORMS[body.form].en} hi={t?.hi || FORMS[body.form].hi}>{row && <a className="btn" href={`#/document/${row.id}`}>View (देखें)</a>}<button className="btn" disabled={a.busy} onClick={() => save()}>Save draft (सहेजें)</button>{row?.status !== 'submitted' && <button className="btn-main" disabled={a.busy || findings.some(f => f.level === 'error')} title={findings.find(f => f.level === 'error')?.en} onClick={() => save('submit')}>Send for approval (अनुमोदन हेतु भेजें)</button>}</PageHead>
    {row?.status === 'returned' && row.remark && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-900"><b>Returned with this remark (वापसी टिप्पणी):</b> {row.remark}</div>}
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="no-print space-y-5">
        <div className="card space-y-4">
          {t && t.fields.length > 0 && <div className="flex flex-wrap gap-1 border-b border-slate-200" role="tablist">{([['fields', '1. Fill details (विवरण भरें)'], ['text', '2. Edit the text (पाठ संपादन)']] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${tab === k ? 'border-ink-2 text-ink-2' : 'border-transparent text-slate-500'}`} onClick={() => setTab(k)}>{l}</button>)}</div>}
          {t?.tip && <p className="rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-900">{t.tip}</p>}
          {tab === 'fields' && t ? <>
            {touched && <div className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">You have edited the text by hand. Changing a detail here will not alter it. (पाठ हाथ से बदला गया है, यहाँ का बदलाव उसमें नहीं जाएगा) <button className="font-semibold underline" onClick={() => { if (confirm('Rebuild the text from these details? Your edits to the text will be lost. (पाठ पुनः बनाएँ?)')) { rebuild(body.fields); setTouched(false); } }}>Rebuild the text (पुनः बनाएँ)</button></div>}
            {t.fields.map(f => { const set = (v: string) => { const fields = { ...body.fields, [f.k]: v }; if (touched) { setBody({ ...body, fields }); setDirty(true); } else rebuild(fields); }; const v = body.fields[f.k] || '';
              return <Field key={f.k} label={bi(f)} hint={f.t === 'amount' ? 'Figures only; words are added (केवल अंक लिखें)' : f.optional ? 'Leave blank if there is none (न हो तो रिक्त छोड़ें)' : undefined}>{f.t === 'area' ? <textarea className="inp field-sizing-content min-h-20" value={v} onChange={e => set(e.target.value)} /> : <input type={f.t === 'date' ? 'date' : 'text'} inputMode={f.t === 'amount' ? 'decimal' : undefined} className="inp" value={v} onChange={e => set(e.target.value)} />}</Field>; })}
          </> : <>
            {FORMS[body.form].title || body.title ? T('title', 'Heading (शीर्षक)') : null}
            {body.form !== 'note' && <Field label={body.form === 'endorsement' ? 'Copy to, one per line (प्रतिलिपि)' : 'To (सेवा में)'}><textarea className="inp field-sizing-content min-h-20" value={body.to} onChange={e => edit({ to: e.target.value })} /></Field>}
            <Field label="Subject (विषय)"><textarea className="inp field-sizing-content min-h-14" value={body.subject} onChange={e => edit({ subject: e.target.value })} /></Field>{L('refs', 'Reference (प्रसंग)')}
            {['letter', 'do', 'circular'].includes(body.form) && T('salutation', 'Salutation (संबोधन)')}
            <fieldset className="min-w-0"><legend className="lbl">Paragraphs (कंडिका)</legend><p className="mb-2 text-xs text-slate-500">Numbers from para 2 are added by themselves (क्रम संख्या स्वतः लगेगी)</p>{body.paras.map((p, i) => <div key={i} className="mb-2 flex gap-1">{p === TABLE_MARK ? <div className="flex-1 rounded-md border border-dashed border-slate-400 px-3 py-2 text-sm text-slate-600">The table comes here (यहाँ तालिका)</div> : <textarea className="inp field-sizing-content min-h-20" aria-label={`Paragraph ${i + 1} (कंडिका ${i + 1})`} value={p} onChange={e => edit({ paras: body.paras.map((x, j) => (j === i ? e.target.value : x)) })} />}<button type="button" className="btn-icon shrink-0" aria-label={`Remove paragraph ${i + 1} (हटाएँ)`} onClick={() => edit({ paras: body.paras.filter((_, j) => j !== i), ...(p === TABLE_MARK ? { table: null } : {}) })}><Trash2 size={15} /></button></div>)}
              <div className="flex gap-2"><button type="button" className="btn" onClick={() => edit({ paras: [...body.paras, ''] })}><Plus size={15} />Paragraph (कंडिका)</button>{!body.table && <button type="button" className="btn" onClick={() => edit({ paras: [...body.paras, TABLE_MARK], table: { head: body.lang === 'hi' ? ['क्र०', 'विवरण', 'अभ्युक्ति'] : ['Sl.', 'Particulars', 'Remarks'], rows: [['1', '', '']] } })}><Plus size={15} />Table (तालिका)</button>}</div></fieldset>
            {['letter', 'do', 'circular', 'note'].includes(body.form) && T('close', 'Closing words (समापन)')}{T('signName', 'Signed by, name (हस्ताक्षरकर्ता का नाम)')}<Field label="Designation (पदनाम)"><textarea className="inp field-sizing-content min-h-10" value={body.signDesig} onChange={e => edit({ signDesig: e.target.value })} /></Field>
            {L('enclosures', 'Enclosures (अनुलग्नक)')}{!['endorsement', 'note'].includes(body.form) && L('copyTo', 'Copy to (प्रतिलिपि)')}
            {me.ai && !meta.confidential && <Assist body={body} onDone={r => edit({ subject: r.subject || body.subject, paras: body.table && !r.paras.includes(TABLE_MARK) ? [...r.paras, TABLE_MARK] : r.paras })} />}
          </>}
          {body.table && <div><p className="lbl">Table (तालिका)</p><TableEdit table={body.table} onChange={table => { setBody(b => ({ ...b, table })); setDirty(true); }} /></div>}
        </div>
        <div className="card grid grid-cols-1 gap-4 sm:grid-cols-2">
          {office.signatories.length > 1 && body.form !== 'note' && <Field className="sm:col-span-2" label="Signatory (हस्ताक्षरकर्ता)"><Select value={String(signer)} onChange={x => pickSigner(+x)} options={office.signatories.map((s, i): [string, string] => [String(i), [s.name.en, s.desig.en].filter(Boolean).join(', ')])} /></Field>}
          <Field label="Section (शाखा)"><Select value={meta.section} onChange={x => { setMeta({ ...meta, section: x }); setDirty(true); }} options={sections(office)} /></Field><Field label="Priority (प्राथमिकता)"><Select value={meta.priority} onChange={x => { setMeta({ ...meta, priority: x as Priority }); setDirty(true); }} options={PRIORITIES} /></Field>
          <Field className="sm:col-span-2" label="File (संचिका)"><FilePick value={meta.file_id} label={fileNo} onChange={x => { setMeta({ ...meta, file_id: x }); setDirty(true); }} /></Field>
          {meta.inward_id && <p className="text-sm sm:col-span-2">Reply to diary no. <a className="font-semibold text-ink-2 underline" href={`#/inward/${meta.inward_id}`}>{diary}</a> (के उत्तर में)</p>}
          <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" className="size-4" checked={meta.confidential} onChange={e => { setMeta({ ...meta, confidential: e.target.checked }); setDirty(true); }} />Confidential (गोपनीय)</label>
        </div>
      </div>
      <div className="space-y-4 xl:sticky xl:top-20"><div className="card no-print"><Findings list={findings} /></div><div className="xl:max-h-[calc(100vh-13rem)] xl:overflow-y-auto print:max-h-none! print:overflow-visible!"><Paper draft body={body} ctx={{ office, fileNo, date: body.form === 'note' ? today : null }} /></div></div>
    </div>
    <span className="sr-only" aria-live="polite">{dirty ? '' : 'Saved'}</span>{user.role === 'viewer' && <Problem text="View only (केवल अवलोकन)" />}
  </>;
}

function View({ d, reload }: { d: DocRow & { history: Entry[] }; reload: () => void }) {
  const { office, user, today, toast } = useOffice(), a = useAction(), [box, setBox] = useState(''), w = can(user, 'write'), ok = can(user, 'approve');
  const ctx = { office, letterNo: d.letter_no, date: d.dispatch_date || (d.form === 'note' ? d.approved_date || d.created_at.slice(0, 10) : null), fileNo: d.file_no };
  const post = (p: string, b?: unknown) => api<{ letter_no: string; dispatch_date: string }>('POST', `/documents/${d.id}/${p}`, b);
  const [dis, setDis] = useState({ mode: 'dak', tracking: '', postage: '', reply_due: '', dispose: !!d.inward_id });
  const [paper, setPaper] = useState({ by: [office.signatories[0].name.hi, office.signatories[0].desig.hi].filter(Boolean).join(', '), date: today });
  const word = () => a.run(async () => { const { toWord } = await import('../word.ts'); download(`${(d.letter_no || d.subject).replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 60)}.docx`, await toWord(d.body, ctx), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'); });
  const live = ['draft', 'returned', 'submitted'].includes(d.status);
  return <>
    <PageHead en={d.letter_no ? `Letter no. ${d.letter_no}` : FORMS[d.form].en} hi={FORMS[d.form].hi}>
      {d.form !== 'external' && <><button className="btn" onClick={() => print()}><Printer size={16} />Print / PDF (मुद्रण)</button><button className="btn" disabled={a.busy} onClick={word}><FileDown size={16} />Word</button></>}
      {w && live && (d.status !== 'submitted' || ok) && <button className="btn" onClick={() => go(`/document/${d.id}?edit=1`)}>Edit (संपादन)</button>}
      {w && live && (ok || office.physicalApproval) && <button className="btn" onClick={() => setBox('paper')}>Signed on paper (कागज पर हस्ताक्षरित)</button>}
      {ok && ['submitted', 'approved'].includes(d.status) && <button className="btn" onClick={() => setBox('return')}>Return (वापस करें)</button>}
      {ok && live && <button className="btn-main" disabled={a.busy || checkDoc(d.body).some(f => f.level === 'error')} onClick={() => a.run(() => post('approve', {}).then(reload), 'Approved (अनुमोदित)')}>Approve (अनुमोदन करें)</button>}
      {w && d.status === 'approved' && d.form !== 'note' && <button className="btn-main" onClick={() => setBox('dispatch')}>Dispatch (निर्गत करें)</button>}
      {w && d.status === 'dispatched' && d.reply_due && !d.replied_on && <><a className="btn" href={`#/inward?new=1&replyTo=${d.id}&sender=${encodeURIComponent(d.recipient)}`}>Enter their reply (उत्तर दर्ज करें)</a><a className="btn-main" href={`#/new?remind=${d.id}`}>Write reminder (स्मार पत्र)</a></>}
    </PageHead>
    {box === '' && d.status === 'approved' && d.form !== 'note' && <p className="no-print mb-4 rounded-lg bg-sky-50 px-4 py-3 text-sm text-sky-900">Print it for signature, then dispatch. The letter number is given at dispatch; print the final copy after that. (हस्ताक्षर हेतु मुद्रित करें, पत्रांक निर्गत करते समय मिलेगा)</p>}
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
      {d.form === 'external' ? <div className="card"><h2 className="text-lg font-semibold">{d.subject}</h2><p className="mt-2">{d.recipient}</p><p className="mt-4 text-sm text-slate-600">This letter was typed outside the system. Attach the signed copy. (हस्ताक्षरित प्रति संलग्न करें)</p></div> : <Paper body={d.body} ctx={ctx} draft={live} />}
      <div className="no-print space-y-5">
        <section className="card space-y-2 text-sm"><div className="flex flex-wrap gap-2"><Tag s={d.status} /><Urgent p={d.priority} />{!!d.confidential && <span className="tag bg-slate-800 text-white">Confidential (गोपनीय)</span>}</div>
          {d.approved_name && <p>{d.approval_mode === 'paper' ? 'Signed on paper by (कागज पर हस्ताक्षर)' : 'Approved by (अनुमोदन)'}: <b>{d.approved_name}</b>, {dmy(d.approved_date)}</p>}{d.dispatch_date && <p>Dispatched (निर्गत): {dmy(d.dispatch_date)}, {bi(MODES[d.mode!])} {d.tracking}</p>}{d.reply_due && <p>Reply due (उत्तर देय): {dmy(d.reply_due)}{d.replied_on && `, received ${dmy(d.replied_on)}`}</p>}{d.remark && <p>Remark (टिप्पणी): {d.remark}</p>}{d.file_id && <p>File (संचिका): <a className="text-ink-2 underline" href={`#/files/${d.file_id}`}>{d.file_no}</a></p>}{d.inward_id && <p>Reply to (के उत्तर में): <a className="text-ink-2 underline" href={`#/inward/${d.inward_id}`}>{d.diary}</a></p>}</section>
        {live && <section className="card"><Findings list={checkDoc(d.body)} /></section>}
        <section className="card"><h2 className="mb-3 font-semibold">Signed copy and scans (हस्ताक्षरित प्रति)</h2><Scans kind="documents" id={d.id} /></section>
        <section className="card"><h2 className="mb-3 font-semibold">History (इतिहास)</h2><History rows={d.history} /></section>
        {w && d.form !== 'external' && <div className="flex flex-wrap gap-2"><a className="btn" href={`#/new?copy=${d.id}`}>Use as a new letter (प्रतिलिपि बनाएँ)</a><button className="btn" onClick={() => setBox('format')}>Save as office format (प्रारूप सहेजें)</button></div>}
        <div className="flex flex-wrap gap-2">{w && ['draft', 'returned'].includes(d.status) && (ok || d.created_by === user.id) && <button className="btn-red" onClick={() => confirm('Delete this draft? This cannot be undone. (प्रारूप हटाएँ?)') && a.run(async () => { await api('DELETE', `/documents/${d.id}`); go('/documents'); }, 'Draft deleted (हटाया गया)')}>Delete draft (हटाएँ)</button>}{ok && ['submitted', 'approved', 'dispatched'].includes(d.status) && <button className="btn-red" onClick={() => setBox('cancel')}>Cancel letter (पत्र रद्द करें)</button>}</div>
      </div>
    </div>
    {box === 'return' && <Ask title="Return for correction (सुधार हेतु वापस)" label="What should be corrected? (क्या सुधार करना है?)" action="Return (वापस करें)" onClose={() => setBox('')} onDone={r => post('return', { remark: r }).then(reload)} />}
    {box === 'cancel' && <Ask title="Cancel this letter (पत्र रद्द करें)" label="Reason. The number stays in the register as cancelled. (कारण)" action="Cancel letter (रद्द करें)" onClose={() => setBox('')} onDone={r => post('cancel', { remark: r }).then(reload)} />}
    {box === 'format' && <Ask title="Save as office format (कार्यालय प्रारूप)" label="Name of the format (प्रारूप का नाम). Remove personal details from it later." action="Save format (सहेजें)" onClose={() => setBox('')} onDone={n => api('POST', '/templates', { name: n, body: d.body }).then(() => toast('Format saved (प्रारूप सहेजा गया)'))} />}
    {box === 'paper' && <Dialog title="Record approval given on paper (कागजी अनुमोदन की प्रविष्टि)" onClose={() => setBox('')}><form className="space-y-4" onSubmit={e => { e.preventDefault(); a.run(async () => { await post('approve', { paper: true, ...paper }); setBox(''); reload(); }, 'Approval recorded (अनुमोदन दर्ज)'); }}><p className="text-sm text-slate-600">Only if the officer has already signed. Your name is recorded with this entry. (केवल हस्ताक्षर हो जाने पर)</p><Field label="Signed by (हस्ताक्षरकर्ता)"><input className="inp" required value={paper.by} onChange={e => setPaper({ ...paper, by: e.target.value })} /></Field><Field label="Date (तिथि)"><input type="date" className="inp" required max={today} value={paper.date} onChange={e => setPaper({ ...paper, date: e.target.value })} /></Field><div className="flex justify-end gap-2"><button type="button" className="btn" onClick={() => setBox('')}>Go back (वापस)</button><button className="btn-main" disabled={a.busy}>Record approval (दर्ज करें)</button></div></form></Dialog>}
    {box === 'dispatch' && <Dialog title="Dispatch and give number (पत्रांक देकर निर्गत करें)" onClose={() => setBox('')}><form className="grid grid-cols-1 gap-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); a.run(async () => { const r = await post('dispatch', { ...dis, postage: Number(dis.postage) || 0 }); toast(`Letter number ${r.letter_no}, ${dmy(r.dispatch_date)} (पत्रांक ${r.letter_no})`); setBox(''); reload(); }); }}><DispatchFields v={dis} set={x => setDis({ ...dis, ...x })} />{d.inward_id && <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" className="size-4" checked={dis.dispose} onChange={e => setDis({ ...dis, dispose: e.target.checked })} />This finally disposes of diary no. {d.diary}. Untick for an interim reply. (आगत पत्र निष्पादित)</label>}<p className="text-sm text-slate-600 sm:col-span-2">After this the letter cannot be changed. (इसके बाद पत्र बदला नहीं जा सकेगा)</p><div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn" onClick={() => setBox('')}>Go back (वापस)</button><button className="btn-main" disabled={a.busy}>Dispatch (निर्गत करें)</button></div></form></Dialog>}
  </>;
}

export default function DocPage({ id, params }: { id?: number; params: Record<string, string> }) {
  const { office, user } = useOffice();
  const from = params.copy || params.remind;
  const doc = useLoad<DocRow & { history: Entry[] }>(id ? `/documents/${id}` : from ? `/documents/${from}` : null);
  const inw = useLoad<InwardRow>(params.reply ? `/inward/${params.reply}` : null), file = useLoad<FileRow>(params.file ? `/files/${params.file}` : null);
  const [lang, setLang] = useState<Lang>('hi'), [picked, setPicked] = useState<DocBody | null>(null);
  const error = doc.error || inw.error || file.error;
  if (error) return <Problem text={error} />;
  if (id) {
    if (!doc.data) return <Loading />;
    const d = doc.data;
    if (params.edit && can(user, 'write') && (['draft', 'returned'].includes(d.status) || (d.status === 'submitted' && can(user, 'approve')))) return <Editor row={d} start={d.body} fileNo={d.file_no} diary={d.diary} meta={{ section: d.section, priority: d.priority, confidential: !!d.confidential, file_id: d.file_id, inward_id: d.inward_id }} onSaved={(_n, then) => { if (then) go(`/document/${d.id}`); }} />;
    return <View key={d.version} d={d} reload={doc.reload} />;
  }
  if (!can(user, 'write')) return <Problem text="Your role is view only (केवल अवलोकन)" />;
  if ((from && !doc.data) || (params.reply && !inw.data) || (params.file && !file.data)) return <Loading />;
  const src = doc.data, i = inw.data, f = file.data;
  const meta: Meta = { section: src?.section || i?.section || f?.section || user.section || office.sections[0].code, priority: i?.priority || 'normal', confidential: !!(src?.confidential || i?.confidential), file_id: src?.file_id || i?.file_id || f?.id || null, inward_id: i?.id || null };
  let start = picked;
  if (!start && params.copy && src) start = src.body;
  if (!start && params.remind && src) {
    const b = src.body, l = b.lang;
    start = buildDoc(templateById('reminder')!, { to: src.body.to, subject: src.subject, ref: l === 'hi' ? `पत्रांक ${src.letter_no}, दिनांक ${dmy(src.dispatch_date)}` : `letter no. ${src.letter_no} dated ${dmy(src.dispatch_date)}` }, l, office);
  }
  if (!start && params.t && templateById(params.t)) start = buildDoc(templateById(params.t)!, {}, lang, office);
  if (!start) return <>{i && <p className="mb-4 rounded-lg bg-sky-50 px-4 py-3 text-sm text-sky-900">Replying to diary no. {i.diary_no}/{i.year}: {i.subject}. <button className="font-semibold underline" onClick={() => { const s = replySeed(i, lang); setPicked(buildDoc(templateById(s.template)!, s.fields, lang, office)); }}>Use the suggested format: {bi(templateById(replySeed(i, lang).template))}</button></p>}<Gallery lang={lang} setLang={setLang} pick={t => setPicked('text' in t ? buildDoc(t, i ? replySeed(i, lang).fields : {}, lang, office) : t)} /></>;
  return <Editor start={start} meta={meta} fileNo={src?.file_no || i?.file_no || f?.file_no} diary={i ? `${i.diary_no}/${i.year}` : null} onSaved={(n, then) => { window.unsaved = false; go(`/document/${n}${then ? '' : '?edit=1'}`); }} />;
}
