import React, { useMemo, useRef, useState } from 'react';
import { FileSpreadsheet, Plus, Printer, ShieldCheck } from 'lucide-react';
import { Btn, Dialog, download, errText, Field, inputCls, toast } from '../ui';
import { transact, useStored } from '../lib/store';
import { newId } from '../lib/id';
import { addDaysISO, formatDate, todayISO } from '../lib/hindi';
import type { LetterDraft, LetterPad } from './model';
import { addDispatch, addReceipt, appendAudit, DISPATCH_MODES, letterHash, matches, NONE, RETENTION, shortCode, toCsv, verifyAudit, type AuditEntry, type DispatchEntry, type FileEntry, type ReceiptEntry } from './register';
import { DEFAULT_PADS } from './Setup';
import { printFrom } from './Pages';

type Tab = 'dispatch' | 'receipts' | 'files' | 'audit';
const TABS: [Tab, string][] = [['dispatch', 'निर्गत पंजी (Dispatch)'], ['receipts', 'आवक पंजी (Diary)'], ['files', 'संचिका सूची (File index)'], ['audit', 'लेखा-चिह्न (Audit trail)']];
const dt = (s: string) => (s ? formatDate(s, 'hi') : '');

export default function Registers({ userName, onOpen }: { userName: string; onOpen: (d: LetterDraft) => void }) {
  const [tab, setTab] = useState<Tab>('dispatch');
  const [q, setQ] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const [dispatch] = useStored<DispatchEntry[]>('dispatch', NONE);
  const [receipts] = useStored<ReceiptEntry[]>('receipts', NONE);
  const [files, setFiles] = useStored<FileEntry[]>('files', NONE);
  const [log] = useStored<AuditEntry[]>('audit', NONE);
  const [letters] = useStored<LetterDraft[]>('letters', NONE);
  const [pads] = useStored<LetterPad[]>('pads', DEFAULT_PADS);
  const [dlg, setDlg] = useState<'' | 'dispatch' | 'receipts' | 'files' | 'verify'>('');
  const [editFile, setEditFile] = useState<FileEntry | null>(null);
  const [dispose, setDispose] = useState<ReceiptEntry | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const today = todayISO();
  const inRange = (d: string) => (!from || d >= from) && (!to || d <= to);
  const overdue = (r: ReceiptEntry) => !r.disposedOn && !r.cancelled && !!r.dueOn && r.dueOn < today;
  const late = receipts.filter(overdue).length;

  const cancel = (kind: 'dispatch' | 'receipts', id: string, label: string) => {
    const why = prompt(`${label} रद्द करने का कारण (reason for cancelling):`)?.trim();
    if (!why) return;
    transact([kind, 'audit'], v => ({ puts: { [kind]: v[kind].map((e: { id: string }) => (e.id === id ? { ...e, cancelled: why } : e)), audit: appendAudit(v.audit, userName, `CANCEL ${label}: ${why}`) }, result: 0 })).catch(e => toast(errText(e), true));
  };

  const view = useMemo(() => {
    if (tab === 'dispatch') {
      const r = dispatch.filter(e => inRange(e.date) && matches(q, e.number, e.to, e.subject, e.fileNo, e.remarks, e.mode)).slice().reverse();
      return { head: ['क्र. (No.)', 'पत्रांक (Letter no.)', 'दिनांक (Date)', 'प्राप्तकर्ता (To)', 'विषय (Subject)', 'संचिका (File)', 'माध्यम (Mode)', 'संलग्न (Encl.)', 'अभ्युक्ति (Remarks)'], rows: r.map(e => [e.serial, e.number, dt(e.date), e.to, e.subject, e.fileNo, e.mode, e.enclosures, e.cancelled ? `रद्द (Cancelled): ${e.cancelled}` : e.remarks]), items: r };
    }
    if (tab === 'receipts') {
      const r = receipts.filter(e => inRange(e.receivedOn) && matches(q, String(e.serial), e.letterNo, e.from, e.subject, e.markedTo, e.fileNo, e.disposal, e.remarks)).slice().reverse();
      return { head: ['डायरी सं. (Diary no.)', 'प्राप्ति (Received)', 'पत्रांक व दिनांक (Letter no., date)', 'प्रेषक (From)', 'विषय (Subject)', 'अंकित (Marked to)', 'संचिका (File)', 'देय तिथि (Due)', 'निष्पादन (Disposal)'], rows: r.map(e => [`${e.serial}/${e.period}`, dt(e.receivedOn), [e.letterNo, dt(e.letterDate)].filter(Boolean).join(', '), e.from, e.subject, e.markedTo, e.fileNo, dt(e.dueOn), e.cancelled ? `रद्द (Cancelled): ${e.cancelled}` : e.disposedOn ? `${dt(e.disposedOn)} — ${e.disposal}` : '']), items: r };
    }
    if (tab === 'files') {
      const r = files.filter(e => inRange(e.openedOn) && matches(q, e.fileNo, e.title, e.section, e.head, e.subHead, e.keywords, e.location, e.remarks)).slice().sort((a, b) => a.fileNo.localeCompare(b.fileNo, 'hi', { numeric: true }));
      return { head: ['संचिका सं. (File no.)', 'शीर्षक (Title)', 'शाखा (Section)', 'मुख्य/उप शीर्ष (Head / sub-head)', 'खोली गई (Opened)', 'बंद (Closed)', 'पृष्ठ: टि./प. (Pages N/C)', 'संधारण (Retention)', 'स्थान (Location)'], rows: r.map(e => [e.fileNo, e.title, e.section, [e.head, e.subHead].filter(Boolean).join(' / '), dt(e.openedOn), dt(e.closedOn), [e.notePages, e.corrPages].filter(Boolean).join(' / '), [e.retention, e.reviewYear && `समीक्षा (review) ${e.reviewYear}`].filter(Boolean).join(', '), e.location]), items: r };
    }
    const r = log.filter(e => inRange(e.at.slice(0, 10)) && matches(q, e.who, e.what)).slice().reverse();
    return { head: ['समय (Time)', 'उपयोगकर्ता (User)', 'क्रिया (Action)', 'हैश (Hash)'], rows: r.map(e => [new Date(e.at).toLocaleString('en-IN'), e.who, e.what, e.hash.slice(0, 12)]), items: r };
  }, [tab, q, from, to, dispatch, receipts, files, log]);

  const title = TABS.find(t => t[0] === tab)![1];
  const linked = (no: string) => dispatch.filter(e => e.fileNo === no).length + receipts.filter(e => e.fileNo === no).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Registers">{TABS.map(([k, l]) => <Btn key={k} kind={tab === k ? 'primary' : 'plain'} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</Btn>)}</div>
      {late > 0 && tab === 'receipts' && <p className="text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg p-3">{late} पत्र देय तिथि पार कर चुके हैं (letters are overdue).</p>}
      <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap items-end gap-3">
        <Field label="खोजें (Search)" className="flex-1 min-w-48"><input value={q} onChange={e => setQ(e.target.value)} /></Field>
        <Field label="से (From)"><input type="date" value={from} onChange={e => setFrom(e.target.value)} /></Field>
        <Field label="तक (To)"><input type="date" value={to} onChange={e => setTo(e.target.value)} /></Field>
        {tab !== 'audit' && <Btn kind="primary" onClick={() => { setEditFile(null); setDlg(tab); }}><Plus className="w-4 h-4" />प्रविष्टि जोड़ें (Add entry)</Btn>}
        {(tab === 'dispatch' || tab === 'audit') && <Btn onClick={() => setDlg('verify')}><ShieldCheck className="w-4 h-4" />सत्यापित करें (Verify)</Btn>}
        <Btn onClick={() => download(toCsv(view.head, view.rows), `${tab}-${today}.csv`, 'text/csv;charset=utf-8')}><FileSpreadsheet className="w-4 h-4" />Excel (CSV)</Btn>
        <Btn onClick={() => printFrom(area.current, `${tab}-${today}`, '.reg')}><Printer className="w-4 h-4" />प्रिंट (Print)</Btn>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs text-gray-700"><tr>{view.head.map(h => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}<th className="px-3 py-2"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody className="divide-y divide-gray-200">{view.rows.slice(0, 500).map((r, i) => {
            const e = view.items[i] as any;
            return (
              <tr key={e.id ?? e.hash} className={e.cancelled ? 'text-gray-500 line-through' : tab === 'receipts' && overdue(e) ? 'bg-red-50' : ''}>
                {r.map((c, j) => <td key={j} className="px-3 py-2 align-top min-w-20 max-w-72 break-words">{c}</td>)}
                <td className="px-3 py-2 align-top"><div className="flex gap-1.5 justify-end">
                  {tab === 'dispatch' && letters.some(l => l.id === e.letterId) && <Btn small onClick={() => onOpen(letters.find(l => l.id === e.letterId)!)}>खोलें (Open)</Btn>}
                  {tab === 'receipts' && !e.disposedOn && !e.cancelled && <Btn small onClick={() => setDispose(e)}>निष्पादित (Dispose)</Btn>}
                  {(tab === 'dispatch' || tab === 'receipts') && !e.cancelled && <Btn small kind="danger" onClick={() => cancel(tab, e.id, tab === 'dispatch' ? e.number : `${e.serial}/${e.period}`)}>रद्द (Cancel)</Btn>}
                  {tab === 'files' && <><Btn small onClick={() => { setQ(e.fileNo); setTab('dispatch'); }}>{linked(e.fileNo)} पत्र (letters)</Btn><Btn small onClick={() => { setEditFile(e); setDlg('files'); }}>संपादित (Edit)</Btn></>}
                </div></td>
              </tr>);
          })}</tbody>
        </table>
        {!view.rows.length && <p className="p-8 text-center text-sm text-gray-600">{q || from || to ? 'इस खोज से कोई प्रविष्टि नहीं मिली (nothing matches this search).' : 'अभी कोई प्रविष्टि नहीं है (no entries yet).'}</p>}
        {view.rows.length > 500 && <p className="p-3 text-xs text-gray-600">पहली 500 दिखाई गई हैं; CSV और प्रिंट में सभी {view.rows.length} हैं (first 500 shown; CSV and print include all).</p>}
      </div>
      <p className="text-xs text-gray-600">पंजी इसी ब्राउज़र में रहती है। नियमित बैकअप लें (सेटिंग्स)। संख्या कभी हटती नहीं, केवल रद्द होती है। (Registers live in this browser: back up regularly from Settings. Numbers are cancelled, never deleted.)</p>

      <div ref={area} hidden><div className="reg"><h1>{pads[0].officeHi || pads[0].officeEn}<br />{title}{from || to ? ` — ${dt(from) || '…'} से ${dt(to) || '…'}` : ''}</h1>
        <table><thead><tr>{view.head.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{view.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div></div>

      {dlg === 'dispatch' && <EntryForm title="निर्गत प्रविष्टि (Dispatch entry)" onClose={() => setDlg('')} init={{ date: today, to: '', subject: '', fileNo: '', mode: DISPATCH_MODES[0], enclosures: '0', remarks: '', pad: pads[0].id }}
        fields={[['date', 'दिनांक (Date)', 'date', true], ['pad', 'श्रृंखला (Series)', pads.map(p => [p.id, p.name] as [string, string]), true], ['to', 'प्राप्तकर्ता (To)', 'text', true], ['subject', 'विषय (Subject)', 'text', true], ['fileNo', 'संचिका सं. (File no.)', 'text'], ['mode', 'माध्यम (Mode)', DISPATCH_MODES.map(x => [x, x] as [string, string])], ['enclosures', 'संलग्नक संख्या (Enclosures)', 'number'], ['remarks', 'अभ्युक्ति (Remarks)', 'text']]}
        onSave={async v => { const { pad, enclosures, ...r } = v; const e = await addDispatch({ ...(r as any), enclosures: Number(enclosures) || 0 }, pads.find(p => p.id === pad)!, userName); toast(`पत्रांक (No.): ${e.number}`); }} />}
      {dlg === 'receipts' && <EntryForm title="आवक प्रविष्टि (Diary entry)" onClose={() => setDlg('')} init={{ receivedOn: today, letterNo: '', letterDate: '', from: '', subject: '', markedTo: '', fileNo: '', dueOn: addDaysISO(today, 7), remarks: '' }}
        fields={[['receivedOn', 'प्राप्ति तिथि (Received on)', 'date', true], ['from', 'प्रेषक (From)', 'text', true], ['letterNo', 'पत्रांक (Letter no.)', 'text'], ['letterDate', 'पत्र दिनांक (Letter date)', 'date'], ['subject', 'विषय (Subject)', 'text', true], ['markedTo', 'अंकित (Marked to)', 'text'], ['fileNo', 'संचिका सं. (File no.)', 'text'], ['dueOn', 'देय तिथि (Due date)', 'date'], ['remarks', 'अभ्युक्ति (Remarks)', 'text']]}
        onSave={async v => { const e = await addReceipt({ ...(v as any), disposedOn: '', disposal: '' }, userName); toast(`डायरी सं. (Diary no.): ${e.serial}/${e.period}`); }} />}
      {dlg === 'files' && <EntryForm title="संचिका (File)" onClose={() => setDlg('')} init={editFile ? (Object.fromEntries(Object.entries(editFile).map(([k, v]) => [k, String(v ?? '')])) as Record<string, string>) : { fileNo: '', title: '', section: '', head: '', subHead: '', keywords: '', openedOn: today, closedOn: '', retention: RETENTION[1], reviewYear: '', location: '', notePages: '', corrPages: '', remarks: '' }}
        fields={[['fileNo', 'संचिका सं. (File no.)', 'text', true], ['title', 'शीर्षक (Title)', 'text', true], ['section', 'शाखा (Section)', 'text'], ['head', 'मुख्य शीर्ष (Head)', 'text'], ['subHead', 'उप-शीर्ष (Sub-head)', 'text'], ['keywords', 'खोज शब्द (Index keywords)', 'text'], ['openedOn', 'खोलने की तिथि (Opened)', 'date'], ['closedOn', 'बंद करने की तिथि (Closed)', 'date'], ['retention', 'संधारण अवधि (Retention)', RETENTION.map(x => [x, x] as [string, string])], ['reviewYear', 'समीक्षा वर्ष (Review year)', 'number'], ['notePages', 'टिप्पणी पृष्ठ (Note pages)', 'text'], ['corrPages', 'पत्राचार पृष्ठ (Correspondence pages)', 'text'], ['location', 'अलमारी/रैक (Location)', 'text'], ['remarks', 'अभ्युक्ति (Remarks)', 'text']]}
        onSave={async v => {
          if (files.some(x => x.fileNo.trim() === v.fileNo.trim() && x.id !== editFile?.id)) throw new Error('यह संचिका संख्या पहले से है (this file number already exists)');
          const e = { ...(v as any), id: editFile?.id ?? newId(), createdAt: editFile?.createdAt ?? new Date().toISOString() } as FileEntry;
          setFiles(p => (editFile ? p.map(x => (x.id === e.id ? e : x)) : [...p, e]));
        }} />}
      {dispose && <EntryForm title={`निष्पादन: ${dispose.serial}/${dispose.period} (Disposal)`} onClose={() => setDispose(null)} init={{ disposedOn: today, disposal: '' }} fields={[['disposedOn', 'तिथि (Date)', 'date', true], ['disposal', 'कृत कार्रवाई / पत्रांक (Action taken / letter no.)', 'text', true]]}
        onSave={async v => { await transact(['receipts', 'audit'], s => ({ puts: { receipts: s.receipts.map((x: ReceiptEntry) => (x.id === dispose.id ? { ...x, ...v } : x)), audit: appendAudit(s.audit, userName, `DISPOSE ${dispose.serial}/${dispose.period}`) }, result: 0 })); }} />}
      {dlg === 'verify' && <Verify dispatch={dispatch} letters={letters} log={log} onClose={() => setDlg('')} />}
    </div>
  );
}

type FieldDef = [key: string, label: string, type: 'text' | 'date' | 'number' | [string, string][], required?: boolean];
function EntryForm({ title, init, fields, onSave, onClose }: { title: string; init: Record<string, string>; fields: FieldDef[]; onSave: (v: Record<string, string>) => Promise<void>; onClose: () => void }) {
  const [v, setV] = useState(init); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  return (
    <Dialog title={title} onClose={onClose}>
      <form className="space-y-3" onSubmit={async e => { e.preventDefault(); if (busy) return; setBusy(true); setErr(''); try { await onSave(v); onClose(); } catch (x) { setErr(errText(x)); setBusy(false); } }}>
        <div className="grid sm:grid-cols-2 gap-3">{fields.map(([k, l, t, req]) => (
          <Field key={k} label={req ? `${l} *` : l}>{Array.isArray(t)
            ? <select value={v[k]} onChange={e => setV({ ...v, [k]: e.target.value })}>{t.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>
            : <input type={t} required={req} min={t === 'number' ? 0 : undefined} value={v[k]} onChange={e => setV({ ...v, [k]: e.target.value })} />}</Field>))}</div>
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
        <Btn type="submit" kind="primary" disabled={busy} className="w-full">सहेजें (Save)</Btn>
      </form>
    </Dialog>
  );
}

function Verify({ dispatch, letters, log, onClose }: { dispatch: DispatchEntry[]; letters: LetterDraft[]; log: AuditEntry[]; onClose: () => void }) {
  const [code, setCode] = useState('');
  const bad = useMemo(() => dispatch.filter(e => { const l = letters.find(x => x.id === e.letterId); return e.letterId && (!l?.frozen || letterHash(l, l.frozen.pad, l.frozen.signatory) !== e.hash); }), [dispatch, letters]);
  const broken = useMemo(() => verifyAudit(log), [log]);
  // The QR holds number|date|code, so a scanned string can be pasted whole.
  const c = (code.split('|').pop() ?? '').toUpperCase().replace(/[^0-9A-F]/g, '');
  const hit = c.length === 16 ? dispatch.find(e => e.hash && shortCode(e.hash).replace(/-/g, '') === c) : undefined;
  return (
    <Dialog title="सत्यापन (Verification)" onClose={onClose}>
      <Field label="पत्र पर छपा कोड या QR का पाठ (Code printed on the letter, or QR text)"><input autoFocus value={code} onChange={e => setCode(e.target.value)} placeholder="A1B2-C3D4-E5F6-7890" /></Field>
      {c.length === 16 && (hit ? <div className={`${inputCls} ${hit.cancelled ? '!bg-red-50' : '!bg-green-50'}`}><b>{hit.cancelled ? 'रद्द पत्र (Cancelled letter)' : 'पंजी में दर्ज है (Found in register)'}</b><br />{hit.number} · {dt(hit.date)}<br />{hit.to}<br />{hit.subject}<br /><span className="text-xs">कागज़ का पाठ इससे मिलाएँ (compare the paper with this entry).</span></div>
        : <p role="alert" className="text-sm text-red-700">यह कोड इस पंजी में नहीं है (this code is not in this register).</p>)}
      <ul className="text-sm space-y-2 border-t border-gray-200 pt-3">
        <li>{bad.length ? `❌ ${bad.length} निर्गत पत्र पंजी से मेल नहीं खाते (issued letters do not match the register): ${bad.slice(0, 10).map(b => b.number).join(', ')}` : '✓ सभी निर्गत पत्र पंजी से मेल खाते हैं (all issued letters match the register)'}</li>
        <li>{broken >= 0 ? `❌ लेखा-चिह्न प्रविष्टि ${broken + 1} पर टूटा है (audit trail altered at entry ${broken + 1})` : `✓ लेखा-चिह्न अखंड है (audit trail intact): ${log.length}`}</li>
      </ul>
      <p className="text-xs text-gray-600">यह इसी पंजी की आंतरिक जाँच है, विधिक डिजिटल हस्ताक्षर का विकल्प नहीं। (An internal check against this register, not a substitute for a legal digital signature.)</p>
    </Dialog>
  );
}
