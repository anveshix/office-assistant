import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, FileDown, FilePlus2, FolderOpen, Info, Lock, PenLine, Printer, Send, Sparkles, Trash2, Type, XCircle } from 'lucide-react';
import { Btn, Dialog, download, errText, Field, inputCls, toast } from '../ui';
import { getItem, setItem, useStored } from '../lib/store';
import { newId } from '../lib/id';
import { cryptoAvailable } from '../lib/vault';
import { amountPhrase, formatDate, krutiDevToUnicode, romanToHindi, todayISO } from '../lib/hindi';
import { assist } from '../services/geminiService';
import { DEFAULT_LAYOUT, ENGLISH_FONTS, FORMS, HINDI_FONTS, langsOf, MARGIN_PRESETS, type FormId, type Lang, type Layout, type LetterDraft, type LetterPad, type LetterText, type Signatory } from './model';
import { GLOSSARY, PHRASES, TEMPLATES } from './templates';
import { checkDraft, fieldsOf } from './check';
import { fromTemplate } from './convert';
import { DISPATCH_MODES, matches, NONE, type DispatchEntry } from './register';
import { approveLetter, deleteLetter, issueLetter, may, opened, reopenLetter, saveLetter, saving, settled, useOffice } from './office';
import { DEFAULT_PADS, DEFAULT_SIGNATORIES, PadEditor, SignatoryEditor } from './Setup';
import { unlock, useOpenArt } from './signer';
import Pages, { printFrom } from './Pages';

const LABEL: Record<keyof LetterText, string> = {
  title: 'शीर्षक (Title)', sender: 'प्रेषक (From)', recipient: 'सेवा में (To)', subject: 'विषय (Subject)', reference: 'प्रसंग (Reference)', salutation: 'संबोधन (Salutation)',
  body: 'मुख्य भाग (Body)', close: 'समापन (Close)', enclosures: 'संलग्नक — प्रति पंक्ति एक (Enclosures, one per line)', copyTo: 'प्रतिलिपि — प्रति पंक्ति एक (Copy to, one per line)',
};
const ROWS: Partial<Record<keyof LetterText, number>> = { sender: 2, recipient: 3, subject: 2, reference: 2, body: 12, enclosures: 2, copyTo: 3 };
const STATUS = { draft: ['प्रारूप (Draft)', 'bg-gray-200 text-gray-800'], approved: ['अनुमोदित (Approved)', 'bg-blue-100 text-blue-900'], issued: ['निर्गत (Issued)', 'bg-green-100 text-green-900'] } as const;

/** An issued letter in storage is final: a stale tab must not write an old draft over it. */
const ONLY_SIGNATORY = 'केवल इस पत्र के हस्ताक्षरकर्ता (only the signatory of this letter)';

interface Props { incoming: LetterDraft | null; onTaken: () => void; userName: string; aiReady: boolean }

export default function Studio({ incoming, onTaken, userName, aiReady }: Props) {
  const [pads] = useStored<LetterPad[]>('pads', DEFAULT_PADS);
  const [sgs] = useStored<Signatory[]>('signatories', DEFAULT_SIGNATORIES);
  const [letters] = useStored<LetterDraft[]>('letters', NONE);
  const [dispatch] = useStored<DispatchEntry[]>('dispatch', NONE);
  const [layoutPref] = useStored<Layout>('layout', DEFAULT_LAYOUT);
  const [d, setD] = useState<LetterDraft>(() => incoming ?? letters.find(l => l.id === getItem('current_letter', '')) ?? fromTemplate(TEMPLATES[0], pads[0], sgs[0], layoutPref));
  const [lang, setLang] = useState<Lang>('hi');
  const [dlg, setDlg] = useState<'' | 'new' | 'open' | 'pad' | 'sign' | 'approve' | 'issue' | 'insert' | 'ai'>('');
  const [zoom, setZoom] = useState(0.75);
  const [guides, setGuides] = useState(false);
  const [roman, setRoman] = useState(false);
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState(1);
  const sheets = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const focus = useRef<{ field: keyof LetterText; el: HTMLTextAreaElement } | null>(null);
  const dirty = useRef(false);
  const live = useRef(d); live.current = d;
  const [unsaved, setUnsaved] = useState(false);
  const office = useOffice();

  const persist = (x: LetterDraft): Promise<boolean> => {
    if (x.status !== 'draft') return Promise.resolve(true);
    return saveLetter(x, userName).then(() => { setUnsaved(false); return true; }, e => {
      if ((e as Error).name === 'Conflict') {
        // Never lose either person's text: this one continues as a separate draft.
        if (live.current.id !== x.id) { toast(errText(e), true); return false; }
        const copy: LetterDraft = { ...live.current, id: newId(), status: 'draft', updatedAt: new Date().toISOString() };
        dirty.current = false; setD(copy);
        toast(`${errText(e)}। आपका पाठ नई प्रति में है (your text is kept in a new copy)`, true);
        return persist(copy).then(() => false);
      }
      setUnsaved(true);
      if (live.current.id === x.id) { dirty.current = true; clearTimeout(retry.current); retry.current = setTimeout(flush, 5000); }
      toast(errText(e), true);
      return false;
    });
  };
  const retry = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Before a locking step the server must hold exactly the text on screen. */
  const saveNow = async () => { flush(); await settled(); if (dirty.current || live.current.id !== d.id) throw new Error('पत्र अभी सहेजा नहीं गया (the letter is not saved yet)'); };

  useEffect(() => { if (incoming) { flush(); setD(incoming); void persist(incoming); if (incoming.status !== 'draft' || letters.some(l => l.id === incoming.id)) opened(incoming); onTaken(); } }, [incoming]);
  useEffect(() => { if (letters.some(l => l.id === d.id && l.updatedAt === d.updatedAt)) opened(d); }, [d.id]);
  useEffect(() => {
    // Someone else (or another tab) changed the letter that is open here.
    const s = letters.find(l => l.id === d.id);
    if (s && s.updatedAt !== d.updatedAt && !dirty.current && !saving) { opened(s); setD(s); }
  }, [letters]);
  useEffect(() => {
    const f = (e: BeforeUnloadEvent) => { if (office.on && (dirty.current || saving)) e.preventDefault(); };
    window.addEventListener('beforeunload', f); return () => window.removeEventListener('beforeunload', f);
  }, [office.on]);
  useEffect(() => { setItem('current_letter', d.id); if (!langsOf(d.mode).includes(lang)) setLang(langsOf(d.mode)[0]); }, [d.id, d.mode]);
  const flush = () => { if (dirty.current) { dirty.current = false; void persist(live.current); } };
  useEffect(() => { if (!dirty.current) return; const t = setTimeout(flush, 600); return () => clearTimeout(t); }, [d]);
  useEffect(() => {
    const f = () => flush();
    window.addEventListener('pagehide', f); document.addEventListener('visibilitychange', f);
    return () => { f(); window.removeEventListener('pagehide', f); document.removeEventListener('visibilitychange', f); };
  }, []);
  useEffect(() => {
    const fit = () => { const w = pane.current?.clientWidth ?? 0; if (w) setZoom(Math.min(1, Math.max(0.35, (w - 32) / 794))); };
    fit(); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit);
  }, [view]);

  const locked = d.status !== 'draft';
  const pad = d.frozen?.pad ?? pads.find(p => p.id === d.padId) ?? pads[0];
  const sg = d.frozen ? d.frozen.signatory : sgs.find(s => s.id === d.signatoryId) ?? sgs[0];
  const openArt = useOpenArt()[sg?.id ?? ''];
  const art = d.signed && locked ? openArt : undefined;
  const cancelled = dispatch.some(e => e.letterId === d.id && e.cancelled);
  const issues = useMemo(() => checkDraft(d, pad, sg), [d, pad, sg]);
  const canApprove = may.approve(office, sg?.id);
  const errors = issues.filter(i => i.level === 'error').length;
  const t = d.text[lang];
  const f = FORMS[d.form];

  const change = useCallback((o: Partial<LetterDraft>) => { dirty.current = true; setD(p => ({ ...p, ...o, updatedAt: new Date().toISOString() })); }, []);
  const setText = (k: keyof LetterText, v: string, q: Lang = lang) => { dirty.current = true; setD(p => ({ ...p, updatedAt: new Date().toISOString(), text: { ...p.text, [q]: { ...p.text[q], [k]: v } } })); };
  const setLayout = (o: Partial<Layout>) => { const layout = { ...d.layout, ...o }; change({ layout }); if (d.form !== 'note') setItem('layout', { ...layout, numbering: 'from2' }); };
  const load = (x: LetterDraft) => { flush(); setD(x); void persist(x); setDlg(''); };
  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } catch (e) { toast(errText(e), true); } setBusy(false); };

  /** Goes through the browser's edit history, so Ctrl+Z undoes it. */
  const insert = (s: string, from?: number, to?: number) => {
    const x = focus.current;
    if (!x || locked || !x.el.isConnected) { toast('पहले किसी पाठ-क्षेत्र में क्लिक करें (click in a text field first)', true); return; }
    x.el.focus();
    if (from !== undefined) x.el.setSelectionRange(from, to!);
    if (!document.execCommand('insertText', false, s)) { x.el.setRangeText(s, x.el.selectionStart, x.el.selectionEnd, 'end'); setText(x.field, x.el.value); }
  };
  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!roman || lang !== 'hi' || e.ctrlKey || e.metaKey || e.nativeEvent.isComposing || !/^( |Enter|[.,;:!?)|-])$/.test(e.key)) return;
    const el = e.currentTarget, at = el.selectionStart;
    if (at !== el.selectionEnd) return;
    const w = /[A-Za-z]+$/.exec(el.value.slice(0, at));
    if (!w) return;
    e.preventDefault();
    insert(romanToHindi(w[0]) + (e.key === 'Enter' ? '\n' : e.key === '.' ? '।' : e.key), at - w[0].length, at);
  };
  const convert = (fn: (s: string) => string) => {
    const x = focus.current;
    if (!x || locked) { toast('पहले पाठ-क्षेत्र चुनें (select a text field first)', true); return; }
    const { selectionStart: a, selectionEnd: b, value } = x.el;
    if (a !== b) insert(fn(value.slice(a, b)), a, b); else insert(fn(value), 0, value.length);
  };

  const fileName = d.number || t.subject || d.name || 'letter';
  const exportWord = () => run(async () => {
    if (d.signed && !openArt && !confirm('हस्ताक्षर लॉक है, इसलिए Word फ़ाइल में हस्ताक्षर नहीं होगा। जारी रखें? (The signature is locked and will be left out. Continue?)')) return;
    const { docxBlob } = await import('./docx');
    download(await docxBlob(d, pad, sg, art), `${fileName}.docx`);
  });
  const print = () => {
    if (d.signed && !openArt && !confirm('हस्ताक्षर लॉक है, इसलिए छपाई में हस्ताक्षर नहीं होगा। जारी रखें? (The signature is locked and will not print. Continue?)')) return;
    printFrom(sheets.current, fileName);
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') { e.preventDefault(); print(); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });

  const ly = d.layout;
  const sel = (label: string, value: string, on: (v: string) => void, opts: [string, string][]) => <Field label={label}><select disabled={locked} value={value} onChange={e => on(e.target.value)}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>;
  const num = (k: 'top' | 'bottom' | 'left' | 'right' | 'size' | 'line' | 'paraGap' | 'indent', label: string, min: number, max: number, step: number) =>
    <Field label={label}><input type="number" disabled={locked} min={min} max={max} step={step} value={ly[k]} onChange={e => { const v = Number(e.target.value); if (e.target.value !== '' && Number.isFinite(v)) setLayout({ [k]: Math.min(max, v) }); }} onBlur={e => setLayout({ [k]: Math.max(min, Number(e.target.value) || min) })} /></Field>;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-gray-200 p-3 flex flex-wrap items-center gap-2">
        <Btn onClick={() => setDlg('new')}><FilePlus2 className="w-4 h-4" />नया (New)</Btn>
        <Btn onClick={() => setDlg('open')}><FolderOpen className="w-4 h-4" />मेरे पत्र (My letters)</Btn>
        <Btn onClick={() => setDlg('pad')}>लेटर पैड (Letter pad)</Btn>
        <Btn onClick={() => setDlg('sign')}><PenLine className="w-4 h-4" />हस्ताक्षर (Signature)</Btn>
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${cancelled ? 'bg-red-100 text-red-900' : STATUS[d.status][1]}`}>{cancelled ? 'रद्द (Cancelled)' : STATUS[d.status][0]}{d.number && ` · ${d.number}`}</span>
        {unsaved && <span role="status" className="text-xs font-bold px-2.5 py-1 rounded-full bg-red-100 text-red-900">सहेजा नहीं गया (Not saved)</span>}
        {office.on && d.by && <span className="text-xs text-gray-600">लेखक (By): {d.by}{d.approvedBy && ` · अनुमोदन (Approved): ${d.approvedBy}`}</span>}
        <div className="flex flex-wrap gap-2 md:ml-auto">
          {d.status === 'draft' && <Btn kind="primary" disabled={errors > 0 || !canApprove} title={errors ? `${errors} त्रुटि ठीक करें (fix errors first)` : canApprove ? '' : ONLY_SIGNATORY} onClick={() => setDlg('approve')}><CheckCircle2 className="w-4 h-4" />अनुमोदित करें (Approve)</Btn>}
          {d.status === 'approved' && <>
            <Btn disabled={busy || !canApprove} title={canApprove ? '' : ONLY_SIGNATORY} onClick={() => run(async () => setD(await reopenLetter(d.id, userName)))}>संपादन हेतु खोलें (Reopen)</Btn>
            {d.form !== 'note' && <Btn kind="good" onClick={() => setDlg('issue')}><Send className="w-4 h-4" />निर्गत करें (Issue)</Btn>}
          </>}
          {d.status === 'issued' && <Btn onClick={() => load({ ...d, id: newId(), status: 'draft', number: '', signed: false, hash: undefined, frozen: undefined, approvedAt: undefined, issuedAt: undefined, date: todayISO(), createdAt: new Date().toISOString() })}><Copy className="w-4 h-4" />नई प्रति (Duplicate)</Btn>}
          <Btn onClick={print}><Printer className="w-4 h-4" />प्रिंट / PDF</Btn>
          <Btn disabled={busy} onClick={exportWord}><FileDown className="w-4 h-4" />Word</Btn>
        </div>
      </div>

      <div className="flex lg:hidden gap-2">{(['edit', 'preview'] as const).map(v => <Btn key={v} kind={view === v ? 'primary' : 'plain'} className="flex-1" aria-pressed={view === v} onClick={() => setView(v)}>{v === 'edit' ? 'संपादन (Edit)' : 'पूर्वावलोकन (Preview)'}</Btn>)}</div>

      <div className="grid lg:grid-cols-2 gap-4 items-start">
        <div className={`space-y-4 ${view === 'preview' ? 'hidden lg:block' : ''}`}>
          {locked && <p className="flex items-center gap-2 text-sm bg-blue-50 border border-blue-200 rounded-lg p-3 text-blue-900"><Lock className="w-4 h-4 shrink-0" />{d.status === 'issued' ? 'निर्गत पत्र बदला नहीं जा सकता। संशोधन हेतु शुद्धि-पत्र जारी करें। (An issued letter is locked: issue a corrigendum to amend it.)' : 'अनुमोदित पत्र लॉक है। बदलने पर हस्ताक्षर हट जाएगा। (Approved and locked: reopening removes the signature.)'}</p>}
          <section className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              {sel('प्रपत्र (Form)', d.form, v => change({ form: v as FormId, layout: { ...ly, numbering: FORMS[v as FormId].numbering } }), Object.entries(FORMS).map(([k, v]) => [k, v.name]))}
              {sel('भाषा (Language)', d.mode, v => change({ mode: v as LetterDraft['mode'] }), [['hi', 'हिंदी (Hindi)'], ['en', 'English'], ['both', 'द्विभाषी — अलग पृष्ठ (Bilingual)']])}
              {sel('लेटर पैड (Letter pad)', pad.id, v => change({ padId: v }), pads.map(p => [p.id, p.name]))}
              {sel('हस्ताक्षरकर्ता (Signatory)', sg?.id ?? '', v => change({ signatoryId: v }), sgs.map((s, i) => [s.id, s.desigHi || s.desigEn || `अधिकारी ${i + 1}`]))}
              <Field label="दिनांक (Date)"><input type="date" disabled={locked} value={d.date} onChange={e => change({ date: e.target.value })} /></Field>
              <Field label="संचिका संख्या (File no.)"><input disabled={locked} value={d.fileNo} onChange={e => change({ fileNo: e.target.value })} list="file-nos" /></Field>
              <datalist id="file-nos">{getItem<{ id: string; fileNo: string }[]>('files', []).map(x => <option key={x.id} value={x.fileNo} />)}</datalist>
              {sel('प्राथमिकता (Urgency)', d.urgency, v => change({ urgency: v as LetterDraft['urgency'] }), [['none', 'सामान्य (Normal)'], ['immediate', 'तत्काल (Immediate)'], ['most_immediate', 'अति तत्काल (Most immediate)']])}
              {sel('गोपनीयता (Classification)', d.security, v => change({ security: v as LetterDraft['security'] }), [['none', 'सामान्य (None)'], ['confidential', 'गोपनीय (Confidential)'], ['secret', 'गुप्त (Secret)']])}
            </div>
            {d.security !== 'none' && <p className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg p-2">वर्गीकृत पत्र पर AI बंद है। ऐसे पत्र केवल अनुमत प्रणाली पर ही तैयार करें। (AI is off for classified letters; prepare them only on an authorised system.)</p>}
          </section>

          <section className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {d.mode === 'both' && (['hi', 'en'] as const).map(q => <Btn key={q} small kind={lang === q ? 'primary' : 'plain'} aria-pressed={lang === q} onClick={() => setLang(q)}>{q === 'hi' ? 'हिंदी पाठ' : 'English text'}</Btn>)}
              {!locked && <>
                {lang === 'hi' && <Btn small kind={roman ? 'primary' : 'plain'} aria-pressed={roman} title="mahoday + Space → महोदय" onClick={() => setRoman(!roman)}><Type className="w-3.5 h-3.5" />Roman→हिंदी</Btn>}
                {lang === 'hi' && <Btn small onMouseDown={e => e.preventDefault()} onClick={() => convert(krutiDevToUnicode)}>Kruti Dev→यूनिकोड</Btn>}
                <Btn small onMouseDown={e => e.preventDefault()} onClick={() => setDlg('insert')}>जोड़ें (Insert)</Btn>
                <Btn small disabled={!aiReady || d.security !== 'none'} title={aiReady ? '' : 'AI सर्वर कॉन्फ़िगर नहीं है (AI not configured)'} onClick={() => setDlg('ai')}><Sparkles className="w-3.5 h-3.5" />AI सहायता (Assist)</Btn>
              </>}
            </div>
            {fieldsOf(d).map(k => (
              <Field key={lang + k} label={LABEL[k]} hint={k === 'body' && !locked ? 'खाली पंक्ति = नया अनुच्छेद; क्रमांक स्वतः लगता है। **मोटा**, __रेखांकित__, | तालिका |, ~ = बिना क्रमांक (blank line starts a new paragraph)' : undefined}>
                <textarea lang={lang} rows={ROWS[k] ?? 1} disabled={locked} value={t[k]} spellCheck={lang === 'en'} className="leading-relaxed" onFocus={e => { focus.current = { field: k, el: e.currentTarget }; }} onKeyDown={onKey} onChange={e => setText(k, e.target.value)} />
              </Field>
            ))}
          </section>

          <details className="bg-white rounded-xl border border-gray-200 p-4">
            <summary className="font-bold text-sm cursor-pointer">पृष्ठ एवं फ़ॉन्ट (A4 page, margins and fonts)</summary>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
              <div className="col-span-2 sm:col-span-4">{sel('हाशिया (Margins)', Object.entries(MARGIN_PRESETS).find(([, m]) => m.top === ly.top && m.left === ly.left && m.right === ly.right && m.bottom === ly.bottom)?.[0] ?? '', v => { if (v) { const { label: _, ...m } = MARGIN_PRESETS[v]; setLayout(m); } }, [['', 'अपना (Custom)'], ...Object.entries(MARGIN_PRESETS).map(([k, m]): [string, string] => [k, m.label])])}</div>
              {num('left', 'बायाँ (Left), mm', 10, 70, 0.5)}{num('right', 'दायाँ (Right), mm', 8, 50, 0.5)}{num('top', 'ऊपर (Top), mm', 8, 80, 0.5)}{num('bottom', 'नीचे (Bottom), mm', 15, 60, 0.5)}
              <div className="col-span-2">{sel('हिंदी फ़ॉन्ट (Hindi font)', ly.fontHi, v => setLayout({ fontHi: v }), HINDI_FONTS.map(x => [x.id, x.label]))}</div>
              <div className="col-span-2">{sel('अंग्रेज़ी फ़ॉन्ट (English font)', ly.fontEn, v => setLayout({ fontEn: v }), ENGLISH_FONTS.map(x => [x.id, x.label]))}</div>
              {num('size', 'आकार (Size), pt', 9, 18, 0.5)}{num('line', 'पंक्ति अंतर (Line)', 1.1, 2.5, 0.05)}{num('paraGap', 'अनुच्छेद अंतर, mm', 0, 10, 0.5)}{num('indent', 'इंडेंट (Indent), mm', 0, 25, 1)}
              {sel('संरेखण (Align)', ly.align, v => setLayout({ align: v as Layout['align'] }), [['justify', 'दोनों ओर (Justify)'], ['left', 'बाएँ (Left)']])}
              {sel('अनुच्छेद क्रमांक (Numbering)', ly.numbering, v => change({ layout: { ...ly, numbering: v as Layout['numbering'] } }), [['from2', 'दूसरे से (From 2)'], ['all', 'सभी (All)'], ['none', 'नहीं (None)']])}
              {sel('हिंदी अंक (Numerals)', ly.devDigits ? 'd' : 'i', v => setLayout({ devDigits: v === 'd' }), [['i', '0123 (International)'], ['d', '०१२३ (देवनागरी)']])}
              {sel('दिनांक शैली (Date style)', ly.dateStyle, v => setLayout({ dateStyle: v as Layout['dateStyle'] }), (['dot', 'long'] as const).map(x => [x, formatDate(d.date || todayISO(), 'hi', x)]))}
            </div>
          </details>
        </div>

        <div className={`space-y-4 lg:sticky lg:top-36 ${view === 'edit' ? 'hidden lg:block' : ''}`} >
          <section className="bg-white rounded-xl border border-gray-200 p-3" aria-label="Checks">
            <h2 className="text-sm font-bold flex items-center gap-2">{errors ? <XCircle className="w-4 h-4 text-red-700" /> : issues.length ? <AlertTriangle className="w-4 h-4 text-amber-600" /> : <CheckCircle2 className="w-4 h-4 text-green-700" />}
              जाँच (Checks): {errors ? `${errors} त्रुटि (errors)` : issues.length ? `${issues.length} सुझाव (suggestions)` : 'कोई समस्या नहीं (no issues)'}</h2>
            {issues.length > 0 && <ul className="mt-2 space-y-1 max-h-36 overflow-y-auto text-xs">{issues.map(i => (
              <li key={i.id} className={`flex items-start gap-2 ${i.level === 'error' ? 'text-red-800' : i.level === 'warn' ? 'text-amber-900' : 'text-gray-700'}`}>
                {i.level === 'info' ? <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" /> : <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />}<span className="flex-1">{i.msg}</span>
                {i.fix && i.field && i.lang && !locked && <button type="button" className="underline font-semibold shrink-0" onClick={() => setText(i.field!, i.fix!.apply(d.text[i.lang!][i.field!]), i.lang)}>{i.fix.label}</button>}
              </li>))}</ul>}
            <p className="text-xs text-gray-500 mt-2">स्वचालित जाँच तथ्य, नियम-संख्या या सक्षमता की पुष्टि नहीं करती। (Automatic checks do not confirm facts, rule numbers or authority.)</p>
          </section>
          <div className="flex items-center gap-2 text-xs text-gray-700">
            <label className="flex items-center gap-2">ज़ूम (Zoom)<input type="range" min={0.35} max={1.5} step={0.05} value={zoom} onChange={e => setZoom(Number(e.target.value))} /></label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={guides} onChange={e => setGuides(e.target.checked)} />हाशिया दिखाएँ (Margins)</label>
            <span className="ml-auto">A4 · {count} पृष्ठ (pages)</span>
          </div>
          <div ref={pane} className="bg-gray-300 rounded-xl overflow-auto max-h-[calc(100vh-15rem)] min-h-96 p-4" tabIndex={0} role="region" aria-label="A4 preview">
            <div ref={sheets} style={{ zoom }} className="flex flex-col items-center gap-6 w-max mx-auto [&_.a4]:shadow-lg">
              <Pages draft={d} pad={pad} sg={sg} art={art} guides={guides} cancelled={cancelled} onCount={setCount} />
            </div>
          </div>
        </div>
      </div>

      {dlg === 'new' && <TemplatePicker onClose={() => setDlg('')} onPick={x => { const n = fromTemplate(x, pads.find(p => p.id === d.padId) ?? pads[0], sgs.find(s => s.id === d.signatoryId) ?? sgs[0], layoutPref); load({ ...n, mode: d.mode }); }} />}
      {dlg === 'open' && <LetterList userName={userName} letters={letters} currentId={d.id} onClose={() => setDlg('')} onOpen={x => { flush(); opened(x); setD(x); setDlg(''); }} />}
      {dlg === 'pad' && <Dialog wide title="लेटर पैड (Letter pad)" onClose={() => setDlg('')}><PadEditor /></Dialog>}
      {dlg === 'sign' && <Dialog wide title="हस्ताक्षरकर्ता (Signatories)" onClose={() => setDlg('')}><SignatoryEditor /></Dialog>}
      {dlg === 'approve' && <ApproveDialog sg={sg} warnings={issues.length} onClose={() => setDlg('')} onApprove={signed => run(async () => { await saveNow(); setD(await approveLetter(live.current, pad, sg, signed, userName)); setDlg(''); })} />}
      {dlg === 'issue' && <IssueDialog busy={busy} mode={d.dispatchMode} onClose={() => setDlg('')} onIssue={m => run(async () => { const out = await issueLetter({ ...d, dispatchMode: m }, pad, sg, userName); setD(out); setDlg(''); toast(`निर्गत: ${out.number} — पंजी में दर्ज (entered in the dispatch register)`); })} />}
      {dlg === 'insert' && <InsertDialog lang={lang} date={d.date} onClose={() => setDlg('')} onInsert={s => { setDlg(''); setTimeout(() => insert(s)); }} />}
      {dlg === 'ai' && <AiDialog draft={d} lang={lang} onClose={() => setDlg('')} onUse={(k, s, q) => setText(k, s, q)} onBoth={() => change({ mode: 'both' })} />}
    </div>
  );
}

function TemplatePicker({ onPick, onClose }: { onPick: (t: (typeof TEMPLATES)[number]) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const hit = TEMPLATES.filter(t => matches(q, t.hiName, t.enName, t.cat));
  return (
    <Dialog wide title="प्रारूप चुनें (Choose a template)" onClose={onClose}>
      <Field label="खोजें (Search)"><input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="RTI, स्थानांतरण, sanction" /></Field>
      {[...new Set(hit.map(t => t.cat))].map(c => (
        <section key={c}><h3 className="text-xs font-bold text-gray-600 mb-2">{c}</h3>
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2">{hit.filter(t => t.cat === c).map(t => (
            <button key={t.id} type="button" onClick={() => onPick(t)} className="text-left border border-gray-300 rounded-lg p-3 hover:border-blue-600 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-600"><span className="block font-semibold text-sm">{t.hiName}</span><span className="block text-xs text-gray-600">{t.enName}</span></button>))}</div>
        </section>))}
      {!hit.length && <p className="text-sm text-gray-600">कोई प्रारूप नहीं मिला (no template matches).</p>}
    </Dialog>
  );
}

function LetterList({ userName, letters, currentId, onOpen, onClose }: { userName: string; letters: LetterDraft[]; currentId: string; onOpen: (d: LetterDraft) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const hit = letters.filter(l => matches(q, l.number, l.fileNo, l.name, l.text.hi.subject, l.text.en.subject, l.text.hi.recipient, l.text.en.recipient, l.text.hi.body, l.text.en.body));
  return (
    <Dialog wide title={`मेरे पत्र (My letters) — ${letters.length}`} onClose={onClose}>
      <Field label="खोजें: पत्रांक, विषय, प्राप्तकर्ता, पाठ (Search)"><input autoFocus value={q} onChange={e => setQ(e.target.value)} /></Field>
      <ul className="divide-y divide-gray-200">{hit.slice(0, 200).map(l => (
        <li key={l.id} className="flex items-center gap-3 py-2">
          <button type="button" className="flex-1 text-left min-w-0 hover:underline" onClick={() => onOpen(l)}>
            <span className="block text-sm font-semibold truncate">{l.text.hi.subject || l.text.en.subject || l.text.hi.title || l.name || '—'}</span>
            <span className="block text-xs text-gray-600">{l.number || 'संख्या रहित (no number)'} · {formatDate(l.date, 'hi')} · {STATUS[l.status][0]}{l.by && ` · ${l.by}`}</span>
          </button>
          {l.status !== 'issued' && l.id !== currentId && <Btn small kind="danger" aria-label="Delete draft" onClick={() => { if (confirm('यह प्रारूप हटाएँ? (Delete this draft?)')) deleteLetter(l.id, userName).catch(e => toast(errText(e), true)); }}><Trash2 className="w-3.5 h-3.5" /></Btn>}
        </li>))}</ul>
      {!hit.length && <p className="text-sm text-gray-600">कोई पत्र नहीं मिला (no letters found).</p>}
    </Dialog>
  );
}

function ApproveDialog({ sg, warnings, onApprove, onClose }: { sg?: Signatory; warnings: number; onApprove: (signed: boolean) => void; onClose: () => void }) {
  const [pin, setPin] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  return (
    <Dialog title="अनुमोदन (Approval)" onClose={onClose}>
      <p className="text-sm">अनुमोदन के बाद पाठ लॉक हो जाएगा और “प्रारूप” चिह्न हट जाएगा। (The text will be locked and the DRAFT mark removed.)</p>
      {warnings > 0 && <p className="text-sm text-amber-900">{warnings} सुझाव शेष हैं (suggestions remain).</p>}
      <Btn kind="primary" className="w-full" onClick={() => onApprove(false)}>स्याही से हस्ताक्षर करूँगा (Approve, sign in ink)</Btn>
      {sg?.art && cryptoAvailable() ? <form className="border-t border-gray-200 pt-4 space-y-3" onSubmit={async e => { e.preventDefault(); setBusy(true); setErr(''); try { await unlock(sg, pin); onApprove(true); } catch (x) { setErr(errText(x)); setBusy(false); } }}>
        <Field label={`${sg.desigHi || sg.desigEn} का पिन (signatory’s PIN)`} hint="केवल हस्ताक्षरकर्ता स्वयं पिन डालें (only the signatory should enter this)"><input type="password" autoComplete="off" value={pin} onChange={e => setPin(e.target.value)} /></Field>
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
        <Btn type="submit" className="w-full" disabled={!pin || busy}><PenLine className="w-4 h-4" />हस्ताक्षर चित्र लगाकर अनुमोदित करें (Approve with signature image)</Btn>
      </form> : <p className="text-xs text-gray-600">हस्ताक्षर चित्र लगाने हेतु पहले “हस्ताक्षर” में चित्र सहेजें (save an image under Signature to affix it).</p>}
    </Dialog>
  );
}

function IssueDialog({ mode, busy, onIssue, onClose }: { mode: string; busy: boolean; onIssue: (m: string) => void; onClose: () => void }) {
  const [m, setM] = useState(mode || DISPATCH_MODES[0]);
  return (
    <Dialog title="पत्र निर्गत करें (Issue letter)" onClose={onClose}>
      <p className="text-sm">पंजी से अगला पत्रांक आवंटित होगा और पत्र स्थायी रूप से लॉक हो जाएगा। (The next number is taken from the register and the letter is locked for good.)</p>
      <Field label="प्रेषण माध्यम (Mode of dispatch)"><select value={m} onChange={e => setM(e.target.value)}>{DISPATCH_MODES.map(x => <option key={x}>{x}</option>)}</select></Field>
      <Btn kind="good" className="w-full" disabled={busy} onClick={() => onIssue(m)}><Send className="w-4 h-4" />पत्रांक लेकर निर्गत करें (Take number and issue)</Btn>
    </Dialog>
  );
}

function InsertDialog({ lang, date, onInsert, onClose }: { lang: Lang; date: string; onInsert: (s: string) => void; onClose: () => void }) {
  const [q, setQ] = useState(''); const [amt, setAmt] = useState('');
  const n = Number(amt.replace(/,/g, ''));
  const phrase = amt.trim() && Number.isFinite(n) ? amountPhrase(n, lang) : '';
  const i = lang === 'hi' ? 0 : 1;
  const item = (x: [string, string]) => <button key={x[0]} type="button" onClick={() => onInsert(x[i])} className="w-full text-left px-3 py-2 rounded-lg hover:bg-blue-50 text-sm focus-visible:outline-2 focus-visible:outline-blue-600"><b>{x[i]}</b> <span className="text-gray-600">— {x[1 - i]}</span></button>;
  return (
    <Dialog title="जोड़ें (Insert)" onClose={onClose}>
      <Field label="राशि अंक एवं शब्दों में (Amount in figures and words)"><input inputMode="decimal" value={amt} onChange={e => setAmt(e.target.value)} placeholder="125000" /></Field>
      {phrase && <Btn className="w-full" onClick={() => onInsert(phrase)}>{phrase}</Btn>}
      <div className="flex flex-wrap gap-2">
        <Btn small onClick={() => onInsert(formatDate(date || todayISO(), lang, 'long'))}>दिनांक (Date)</Btn>
        <Btn small onClick={() => onInsert(lang === 'hi' ? '\n\n| क्र. | विवरण | अभ्युक्ति |\n|---|---|---|\n| 1 |  |  |\n\n' : '\n\n| No. | Particulars | Remarks |\n|---|---|---|\n| 1 |  |  |\n\n')}>तालिका (Table)</Btn>
      </div>
      <Field label="वाक्यांश एवं शब्दावली (Phrases and glossary)"><input value={q} onChange={e => setQ(e.target.value)} placeholder="sanction, अनुपालन" /></Field>
      <div className="max-h-64 overflow-y-auto">{PHRASES.filter(x => matches(q, ...x)).map(item)}{GLOSSARY.filter(x => matches(q, ...x)).map(item)}</div>
    </Dialog>
  );
}

const TASKS = [['formal', 'औपचारिक बनाएँ (Make formal)'], ['proof', 'वर्तनी/व्याकरण (Proofread)'], ['shorten', 'संक्षिप्त करें (Shorten)']] as const;
function AiDialog({ draft, lang, onUse, onBoth, onClose }: { draft: LetterDraft; lang: Lang; onUse: (k: keyof LetterText, s: string, q: Lang) => void; onBoth: () => void; onClose: () => void }) {
  const [busy, setBusy] = useState(false); const [out, setOut] = useState(''); const [err, setErr] = useState('');
  const other: Lang = lang === 'hi' ? 'en' : 'hi';
  const go = async (f: () => Promise<void>) => { setBusy(true); setErr(''); setOut(''); try { await f(); } catch (e) { setErr(errText(e)); } setBusy(false); };
  const translate = () => go(async () => {
    const keys = fieldsOf(draft).filter(k => draft.text[lang][k].trim() && !['salutation', 'close', 'sender', 'title'].includes(k));
    if (keys.some(k => draft.text[other][k].trim() && !/^\s*\[/.test(draft.text[other][k])) && !confirm('दूसरी भाषा का मौजूदा पाठ बदल जाएगा। जारी रखें? (Existing text in the other language will be replaced. Continue?)')) return;
    const res = await Promise.all(keys.map(k => assist(other === 'en' ? 'toEnglish' : 'toHindi', draft.text[lang][k])));
    keys.forEach((k, i) => onUse(k, res[i], other));
    onBoth(); toast('अनुवाद तैयार — अनुमोदन से पहले मिलान करें (translated: compare before approving)'); onClose();
  });
  return (
    <Dialog wide title="AI सहायता (AI assist)" onClose={onClose}>
      <p className="text-xs text-gray-700 bg-gray-50 border border-gray-200 rounded-lg p-3">पाठ Google Gemini को भेजा जाता है। आधार, पैन, मोबाइल, ई-मेल और खाता संख्या भेजने से पहले ढक दी जाती हैं; नाम और पते नहीं। (Text goes to Google Gemini. ID, phone, e-mail and account numbers are masked first; names and addresses are not.)</p>
      <div className="flex flex-wrap gap-2">
        {TASKS.map(([k, l]) => <Btn key={k} disabled={busy || !draft.text[lang].body} onClick={() => go(async () => setOut(await assist(k, draft.text[lang].body)))}>{l}</Btn>)}
        <Btn disabled={busy || !draft.text[lang].body} onClick={translate}>{lang === 'hi' ? 'अंग्रेज़ी अनुवाद जोड़ें (Add English version)' : 'हिंदी अनुवाद जोड़ें (Add Hindi version)'}</Btn>
      </div>
      {busy && <p role="status" className="text-sm">तैयार हो रहा है… (Working…)</p>}
      {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
      {out && <div className="grid md:grid-cols-2 gap-3">
        <div><h3 className="text-xs font-bold mb-1">वर्तमान (Current)</h3><div className={`${inputCls} whitespace-pre-wrap`}>{draft.text[lang].body}</div></div>
        <div><h3 className="text-xs font-bold mb-1">सुझाव (Suggested)</h3><textarea aria-label="Suggested text" className={inputCls} rows={14} value={out} onChange={e => setOut(e.target.value)} /></div>
        <Btn kind="primary" className="md:col-span-2" onClick={() => { onUse('body', out, lang); onClose(); }}>यह पाठ लें (Use this text)</Btn>
      </div>}
    </Dialog>
  );
}
