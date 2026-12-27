import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Camera, CheckCircle, FileText, Loader, Mic, PenLine, Save, Send, X } from 'lucide-react';
import { FILE_TYPES, CLERK_DESKS } from '../constants';
import { generateNoteSheet, transcribeAudio } from '../services/geminiService';
import { AssociatedLetter, SavedFile, UserProfile, LearnedFormat } from '../types';
import { Btn, Dialog, errText, Field, readImage, toast } from '../ui';
import { getItem, setItem, useStored } from '../lib/store';
import { checkDraft } from '../studio/check';
import { fromAssociated, fromGenerated } from '../studio/convert';
import { DEFAULT_LAYOUT, type Layout, type LetterDraft, type LetterPad, type Signatory } from '../studio/model';
import { DEFAULT_PADS, DEFAULT_SIGNATORIES } from '../studio/Setup';
import Pages from '../studio/Pages';

interface CreateFileProps {
  currentUser: UserProfile;
  onSave: (file: SavedFile) => void;
  savedFiles: SavedFile[];
  onOpenStudio: (d: LetterDraft) => void;
  aiReady: boolean;
  initialDesk?: string;
}
interface FileDraft { fileType: string; inputText: string; photoPreview: string | null }

const NO_FORMATS: LearnedFormat[] = [];
const card = 'bg-white rounded-xl p-5 border border-gray-200';

export default function CreateFile({ currentUser, onSave, savedFiles, onOpenStudio, aiReady, initialDesk = 'all' }: CreateFileProps) {
  const [saved] = useState(() => getItem<FileDraft | null>('file_draft', null));
  const [desk, setDesk] = useState(initialDesk in CLERK_DESKS ? initialDesk : 'all');
  const [fileType, setFileType] = useState(saved?.fileType && FILE_TYPES[saved.fileType] ? saved.fileType : 'teacher_transfer');
  const [text, setText] = useState(saved?.inputText ?? '');
  const [photo, setPhoto] = useState<string | null>(saved?.photoPreview ?? null);
  const [mode, setMode] = useState<'text' | 'voice' | 'photo'>(saved?.photoPreview ? 'photo' : 'text');
  const [busy, setBusy] = useState(false);
  const [doc, setDoc] = useState<SavedFile | null>(null);
  const [lang, setLang] = useState<'hi' | 'en'>('hi');
  const [formatId, setFormatId] = useState('');
  const [feedback, setFeedback] = useState('');
  const [consent, setConsent] = useState(false);
  const [rec, setRec] = useState(false);
  const [secs, setSecs] = useState(0);
  const [formats] = useStored<LearnedFormat[]>('learned_formats', NO_FORMATS);
  const [pads] = useStored<LetterPad[]>('pads', DEFAULT_PADS);
  const [sgs] = useStored<Signatory[]>('signatories', DEFAULT_SIGNATORIES);
  const [layout] = useStored<Layout>('layout', DEFAULT_LAYOUT);
  const fileRef = useRef<HTMLInputElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  const types = Object.entries(FILE_TYPES).filter(([, c]) => desk === 'all' || c.clerkDesk === desk);
  useEffect(() => { if (types.length && !types.some(([k]) => k === fileType)) setFileType(types[0][0]); }, [desk]);
  useEffect(() => { const t = setTimeout(() => setItem<FileDraft | null>('file_draft', text || photo ? { fileType, inputText: text, photoPreview: photo } : null), 600); return () => clearTimeout(t); }, [fileType, text, photo]);
  useEffect(() => { if (!rec) return; const t = setInterval(() => setSecs(s => s + 1), 1000); return () => clearInterval(t); }, [rec]);
  useEffect(() => () => { const r = recorder.current; if (r) { r.onstop = null; r.stream.getTracks().forEach(t => t.stop()); } }, []);

  const startRec = async () => {
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { toast('माइक की अनुमति नहीं मिली (microphone unavailable: allow it in the browser)', true); return; }
    const chunks: Blob[] = [];
    const r = new MediaRecorder(stream);
    recorder.current = r;
    r.ondataavailable = e => chunks.push(e.data);
    r.onstop = async () => {
      stream.getTracks().forEach(t => t.stop());
      setBusy(true);
      try {
        const blob = new Blob(chunks, { type: r.mimeType });
        const url = await new Promise<string>((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result as string); f.onerror = () => rej(f.error); f.readAsDataURL(blob); });
        // Browsers report e.g. "audio/webm;codecs=opus"; the API wants the bare type.
        const heard = await transcribeAudio(url.slice(url.indexOf(',') + 1), (r.mimeType || 'audio/webm').split(';')[0]);
        setText(p => (p ? p + '\n' : '') + heard);
      } catch (e) { toast(errText(e), true); }
      setBusy(false);
    };
    r.start(); setSecs(0); setRec(true);
  };

  const generate = async () => {
    setConsent(false); setBusy(true);
    try {
      const cfg = FILE_TYPES[fileType];
      const body = (f: SavedFile) => (f.documentCategory === 'letter' ? f.letterContent : f.noteSheet);
      const past = savedFiles.filter(f => f.type === fileType && f.parts).slice(-2).map(f => `Subject: ${f.subject}\nHindi: ${body(f)?.hindi}\nEnglish: ${body(f)?.english}`).join('\n\n---\n\n');
      const d = CLERK_DESKS[(cfg.clerkDesk || 'general') as keyof typeof CLERK_DESKS] ?? CLERK_DESKS.general;
      const r = await generateNoteSheet(text, photo, cfg, currentUser, {
        learnedFormatContext: formats.find(f => f.id === formatId)?.structureContext, pastExamples: past,
        feedbackContext: getItem<string[]>('ai_global_feedback', []).join('\n'), clerkDeskContext: `Desk Name: ${d.name}\nResponsibilities: ${d.roles}`,
      });
      setDoc({ id: Date.now(), type: fileType, typeName: cfg.name, icon: cfg.icon, department: cfg.department, createdAt: new Date().toISOString(), createdBy: currentUser.name, status: 'draft', priority: cfg.priority, inputMode: mode, originalInput: text, ...r });
    } catch (e) { toast(errText(e), true); }
    setBusy(false);
  };

  const draft = useMemo(() => (doc ? { ...fromGenerated(doc, pads[0], sgs[0], layout), mode: lang } : null), [doc, pads, sgs, layout, lang]);
  const issues = useMemo(() => (draft ? checkDraft({ ...draft, mode: 'both' }, pads[0], sgs[0]) : []), [draft]);
  const clear = () => { setDoc(null); setText(''); setPhoto(null); setFeedback(''); };
  const save = () => {
    if (!doc) return;
    if (feedback.trim()) setItem('ai_global_feedback', [...getItem<string[]>('ai_global_feedback', []), feedback.trim()].slice(-5));
    onSave({ ...doc, savedAt: new Date().toISOString() });
    toast('फ़ाइल ट्रैकर में सहेजी गई (saved to File Tracker)');
  };
  const list = (title: string, xs?: string[]) => (xs?.length ? <section><h3 className="text-sm font-bold mb-1">{title}</h3><ul className="list-disc pl-5 text-sm space-y-1">{xs.map((x, i) => <li key={i}>{x}</li>)}</ul></section> : null);

  return (
    <div className="space-y-6">
      {!aiReady && <p className="text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3">AI सर्वर कॉन्फ़िगर नहीं है। “पत्र स्टूडियो” के प्रारूप बिना AI के उपलब्ध हैं। (AI is not configured on the server. Letter Studio templates work without it.)</p>}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="space-y-4">
          <div className={`${card} space-y-3`}>
            <Field label="प्रभाग (Desk)"><select value={desk} onChange={e => setDesk(e.target.value)}><option value="all">सभी प्रभाग (All desks)</option>{Object.values(CLERK_DESKS).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
            <Field label="फ़ाइल प्रकार (File type)" hint={`आवश्यक विवरण (Details needed): ${FILE_TYPES[fileType].fields.join(', ')}`}><select value={fileType} onChange={e => setFileType(e.target.value)}>{types.map(([k, c]) => <option key={k} value={k}>{c.name}</option>)}</select></Field>
          </div>
          <div className={`${card} space-y-3`}>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Input method">{([['text', 'लिखें (Text)', FileText], ['voice', 'बोलें (Voice)', Mic], ['photo', 'फ़ोटो (Photo)', Camera]] as const).map(([k, l, I]) => <Btn key={k} small aria-pressed={mode === k} kind={mode === k ? 'primary' : 'plain'} onClick={() => setMode(k)}><I className="w-4 h-4" />{l}</Btn>)}</div>
            {mode === 'voice' && <Btn kind={rec ? 'danger' : 'plain'} className="w-full" disabled={busy || !aiReady} onClick={() => { if (rec) { recorder.current?.stop(); setRec(false); } else void startRec(); }}><Mic className="w-4 h-4" />{rec ? `रोकें (Stop) ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : 'रिकॉर्ड करें (Record)'}</Btn>}
            {mode === 'photo' && <>
              {photo && <img src={photo} alt="Selected document" className="w-full rounded-lg border border-gray-200" />}
              <div className="flex gap-2"><Btn className="flex-1" onClick={() => fileRef.current?.click()}><Camera className="w-4 h-4" />{photo ? 'बदलें (Change)' : 'फ़ोटो चुनें (Choose photo)'}</Btn>{photo && <Btn kind="danger" onClick={() => setPhoto(null)}>हटाएँ (Remove)</Btn>}</div>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" aria-label="Document photo" className="hidden" onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) try { setPhoto(await readImage(f, 1800)); } catch (x) { toast(errText(x), true); } }} />
            </>}
            <Field label="विवरण (Details)" hint="जो तथ्य न दें, वे [कोष्ठक] में रिक्त रहेंगे (facts you leave out stay as [placeholders])"><textarea rows={8} value={text} onChange={e => setText(e.target.value)} /></Field>
            {formats.length > 0 && <Field label="सीखा हुआ प्रारूप (Learned format)"><select value={formatId} onChange={e => setFormatId(e.target.value)}><option value="">मानक (Default)</option>{formats.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Field>}
            <Btn kind="primary" className="w-full !py-3" disabled={busy || rec || !aiReady || (!text.trim() && !photo)} onClick={() => (photo ? setConsent(true) : void generate())}>{busy ? <><Loader className="w-4 h-4 animate-spin" />तैयार हो रहा है… (Working…)</> : <><Send className="w-4 h-4" />मसौदा बनाएँ (Generate draft)</>}</Btn>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-4">
          {!doc || !draft ? <div className={`${card} !p-12 text-center border-dashed`}><FileText className="w-12 h-12 text-gray-400 mx-auto mb-3" /><p className="font-semibold">मसौदा यहाँ दिखेगा (Your draft will appear here)</p></div> : <>
            <div className={`${card} flex flex-wrap items-center gap-2`}>
              <Btn kind="primary" onClick={() => onOpenStudio(draft)}><PenLine className="w-4 h-4" />पत्र स्टूडियो में खोलें (Open in Letter Studio)</Btn>
              <Btn onClick={save}><Save className="w-4 h-4" />ट्रैकर में सहेजें (Save to tracker)</Btn>
              <Btn onClick={clear}><X className="w-4 h-4" />साफ़ करें (Clear)</Btn>
              <div className="ml-auto flex gap-1">{(['hi', 'en'] as const).map(q => <Btn key={q} small aria-pressed={lang === q} kind={lang === q ? 'primary' : 'plain'} onClick={() => setLang(q)}>{q === 'hi' ? 'हिंदी' : 'English'}</Btn>)}</div>
            </div>
            <div className={`${card} text-sm`}>
              <p className="font-bold flex items-center gap-2">{issues.length ? <AlertTriangle className="w-4 h-4 text-amber-600" /> : <CheckCircle className="w-4 h-4 text-green-700" />}{issues.length ? `${issues.length} बिंदु देखें (points to review)` : 'स्वचालित जाँच में कोई समस्या नहीं (automatic checks found nothing)'}</p>
              <ul className="mt-1 max-h-32 overflow-y-auto text-xs space-y-1">{issues.map(i => <li key={i.id} className={i.level === 'error' ? 'text-red-800' : 'text-gray-700'}>• {i.msg}</li>)}</ul>
              <p className="text-xs text-gray-600 mt-2">AI का मसौदा है: तथ्य, नियम-संख्या और राशि मूल अभिलेख से मिलाएँ। (AI draft: check facts, rule numbers and amounts against the records.)</p>
            </div>
            <div className="bg-gray-300 rounded-xl p-4 overflow-auto max-h-[80vh]" tabIndex={0} role="region" aria-label="A4 preview"><div style={{ zoom: 0.8 }} className="flex flex-col items-center gap-6 w-max mx-auto [&_.a4]:shadow-lg"><Pages draft={draft} pad={pads[0]} sg={sgs[0]} /></div></div>
            {!!doc.associatedLetters?.length && <section className={card}><h3 className="text-sm font-bold mb-2">संबद्ध पत्र (Associated letters)</h3><ul className="divide-y divide-gray-200">{doc.associatedLetters.map((l: AssociatedLetter, i) => <li key={i} className="py-2 flex items-center gap-3"><span className="flex-1 text-sm"><b>{l.recipient}</b><br />{l.subject}</span><Btn small onClick={() => onOpenStudio(fromAssociated(l, pads[0], sgs[0], layout))}>खोलें (Open)</Btn></li>)}</ul></section>}
            <div className={`${card} space-y-4`}>
              {list('मार्ग (Routing)', doc.routing)}{list('आवश्यक दस्तावेज़ (Documents required)', doc.requiredDocuments)}{list('कार्य बिंदु (Action points)', doc.actionPoints)}{list('सुझाव (Suggestions)', doc.smartSuggestions)}
              {list('AI द्वारा उल्लिखित नियम — पुष्टि करें (Rules named by AI: unverified)', doc.policyReferences)}
              {!!doc.policySources?.length && <section><h3 className="text-sm font-bold mb-1">खोज स्रोत (Search sources)</h3><ul className="list-disc pl-5 text-sm">{doc.policySources.map(s => <li key={s.uri}><a className="text-blue-800 underline break-words" href={s.uri} target="_blank" rel="noopener noreferrer">{s.title}</a></li>)}</ul></section>}
              <Field label="अगली बार के लिए निर्देश (Instruction for next time)" hint="“ट्रैकर में सहेजें” पर याद रखा जाएगा (remembered when you save)"><textarea rows={2} value={feedback} onChange={e => setFeedback(e.target.value)} /></Field>
            </div>
          </>}
        </div>
      </div>
      {consent && <Dialog title="फ़ोटो भेजने से पहले (Before sending the photo)" onClose={() => setConsent(false)}>
        <p className="text-sm">फ़ोटो Google Gemini को जैसी है वैसी भेजी जाएगी। उसमें दिख रहे आधार, खाता संख्या या हस्ताक्षर ढके नहीं जाते। (The photo goes to Google Gemini as it is. Aadhaar, account numbers or signatures visible in it are not masked.)</p>
        <Btn kind="primary" className="w-full" onClick={() => void generate()}>भेजें और मसौदा बनाएँ (Send and generate)</Btn>
      </Dialog>}
    </div>
  );
}
