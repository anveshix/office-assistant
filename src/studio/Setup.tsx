import React, { useRef, useState } from 'react';
import { Copy, Lock, Plus, Trash2, Unlock } from 'lucide-react';
import { Btn, errText, Field, readImage, toast } from '../ui';
import { useStored } from '../lib/store';
import { newId } from '../lib/id';
import { cryptoAvailable, seal } from '../lib/vault';
import { todayISO } from '../lib/hindi';
import { DEFAULT_PAD, DEFAULT_SIGNATORY, type LetterPad, type Signatory } from './model';
import { formatNumber } from './register';
import { lockAll, unlock, useOpenArt } from './signer';
import type { Art } from './blocks';
import { may, useOffice } from './office';

export const DEFAULT_PADS = [DEFAULT_PAD];
export const DEFAULT_SIGNATORIES = [DEFAULT_SIGNATORY];

function ImagePick({ label, value, onPick, onClear, max, clear }: { label: string; value?: string; onPick: (u: string) => void; onClear: () => void; max: number; clear?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div>
      <div className="text-xs font-semibold text-gray-700 mb-1">{label}</div>
      <div className="flex items-center gap-2">
        <div className="w-24 h-16 border border-gray-300 rounded-lg bg-white flex items-center justify-center overflow-hidden shrink-0">
          {value ? <img src={value} alt={label} className="max-w-full max-h-full" /> : <span className="text-xs text-gray-500">रिक्त (None)</span>}
        </div>
        <Btn small onClick={() => ref.current?.click()}>चुनें (Choose)</Btn>
        {value && <Btn small kind="danger" onClick={onClear}>हटाएँ (Remove)</Btn>}
      </div>
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" aria-label={label} onChange={async e => {
        const f = e.target.files?.[0]; e.target.value = '';
        if (f) try { onPick(await readImage(f, max, clear)); } catch (x) { toast(errText(x), true); }
      }} />
    </div>
  );
}

export function PadEditor() {
  const [pads, setPads] = useStored<LetterPad[]>('pads', DEFAULT_PADS);
  const [id, setId] = useState(pads[0].id);
  const p = pads.find(x => x.id === id) ?? pads[0];
  const up = (o: Partial<LetterPad>) => setPads(ps => ps.map(x => (x.id === p.id ? { ...x, ...o } : x)));
  const txt = (k: keyof LetterPad, label: string, hint?: string) => <Field label={label} hint={hint}><input value={String(p[k] ?? '')} onChange={e => up({ [k]: e.target.value })} /></Field>;
  const num = (k: keyof LetterPad, label: string, min: number, max: number) => <Field label={label}><input type="number" min={min} max={max} value={Number(p[k])} onChange={e => up({ [k]: Math.min(max, Math.max(min, Number(e.target.value) || min)) })} /></Field>;
  const office = useOffice(); const admin = may.admin(office);
  return (
    <fieldset disabled={!admin} className="space-y-4">
      {!admin && <p className="text-sm text-gray-700">लेटर पैड केवल प्रशासक बदल सकते हैं (only an administrator can change letter pads).</p>}
      <div className="flex flex-wrap items-end gap-2">
        <Field label="लेटर पैड (Letter pad)" className="flex-1 min-w-48"><select value={p.id} onChange={e => setId(e.target.value)}>{pads.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
        <Btn onClick={() => { const n = { ...p, id: newId(), name: `${p.name} (2)` }; setPads(ps => [...ps, n]); setId(n.id); }}><Copy className="w-4 h-4" />प्रति बनाएँ (Duplicate)</Btn>
        {pads.length > 1 && <Btn kind="danger" onClick={() => { if (confirm(`“${p.name}” हटाएँ? (Delete this letter pad?)`)) { setPads(ps => ps.filter(x => x.id !== p.id)); setId(pads.find(x => x.id !== p.id)!.id); } }}><Trash2 className="w-4 h-4" />हटाएँ (Delete)</Btn>}
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {txt('name', 'पैड का नाम (Pad name)')}
        <Field label="शैली (Style)"><select value={p.style} onChange={e => up({ style: e.target.value as LetterPad['style'] })}>
          <option value="center">मध्य (Centred)</option><option value="left">चिह्न बाएँ (Emblem left)</option><option value="split">द्विभाषी आमने-सामने (Hindi | English)</option><option value="preprinted">छपा हुआ पैड (Pre-printed stationery)</option><option value="none">बिना पैड (None)</option>
        </select></Field>
        {p.style === 'preprinted' ? num('preprintedMm', 'ऊपर खाली स्थान, मिमी (Blank space at top, mm)', 10, 120) : p.style !== 'none' && <>
          {txt('govHi', 'शासन/विभाग — हिंदी', 'उदा. झारखंड सरकार')}{txt('govEn', 'Government/Department — English')}
          {txt('officeHi', 'कार्यालय — हिंदी')}{txt('officeEn', 'Office — English')}
          {txt('subHi', 'शाखा/उप-शीर्ष — हिंदी')}{txt('subEn', 'Section/sub-heading — English')}
          {txt('addrHi', 'पता — हिंदी')}{txt('addrEn', 'Address — English')}
          {txt('contact', 'दूरभाष, ई-मेल, वेबसाइट (Contact line)')}{txt('footer', 'पाद टिप्पणी (Footer)')}
          <ImagePick label="प्रतीक/लोगो 1 (Emblem/logo 1)" value={p.logo} max={600} onPick={u => up({ logo: u })} onClear={() => up({ logo: undefined })} />
          <ImagePick label="लोगो 2 (Logo 2)" value={p.logo2} max={600} onPick={u => up({ logo2: u })} onClear={() => up({ logo2: undefined })} />
          {num('logoMm', 'लोगो ऊँचाई, मिमी (Logo height, mm)', 8, 40)}
          {num('headerTop', 'पृष्ठ के ऊपर से दूरी, मिमी (Distance from top, mm)', 5, 40)}
          <Field label="रंग (Colour)"><input type="color" className="h-10 !p-1" value={p.color} onChange={e => up({ color: e.target.value })} /></Field>
          <Field label="रेखा (Rule)"><select value={p.rule} onChange={e => up({ rule: e.target.value as LetterPad['rule'] })}><option value="double">दोहरी (Double)</option><option value="single">एकल (Single)</option><option value="thick">मोटी (Thick)</option><option value="none">नहीं (None)</option></select></Field>
        </>}
      </div>
      {p.style !== 'preprinted' && p.style !== 'none' && <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3">भारत के राज्य प्रतीक का उपयोग केवल वही प्राधिकारी कर सकते हैं जिन्हें State Emblem of India (Regulation of Use) Rules, 2007 में अनुमति है। इसलिए ऐप में प्रतीक नहीं दिया गया है। (Only authorities permitted by the 2007 Rules may use the State Emblem, so none is bundled: upload your office’s authorised emblem.)</p>}
      <fieldset className="border border-gray-200 rounded-lg p-3 space-y-3">
        <legend className="text-sm font-bold px-1">पत्रांक श्रृंखला (Letter numbering)</legend>
        <div className="grid sm:grid-cols-2 gap-3">
          {txt('officeCode', 'कार्यालय कोड (Office code)')}{txt('section', 'शाखा कोड (Section code)', office.on ? 'हर शाखा का अलग कोड (a different code for each section)' : 'हर कंप्यूटर/शाखा का अलग कोड रखें (use a different code on each computer)')}
          {txt('numberPattern', 'प्रारूप (Pattern)', '{OFFICE} {SECTION} {SERIAL} {SERIAL4} {YEAR} {FY} {FILE}')}
          <Field label="क्रमांक पुनः आरंभ (Serial restarts)"><select value={p.serialReset} onChange={e => up({ serialReset: e.target.value as LetterPad['serialReset'] })}><option value="calendar">1 जनवरी (January)</option><option value="financial">1 अप्रैल (April, financial year)</option></select></Field>
        </div>
        <p className="text-xs text-gray-600">उदाहरण (Example): <b>{formatNumber(p, 42, todayISO(), 'F-1')}</b></p>
      </fieldset>
    </fieldset>
  );
}

function SignaturePad({ onDone }: { onDone: (u: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<[number, number] | null>(null);
  const [ink, setInk] = useState(false);
  const pt = (e: React.PointerEvent): [number, number] => { const r = ref.current!.getBoundingClientRect(); return [(e.clientX - r.left) * (900 / r.width), (e.clientY - r.top) * (300 / r.height)]; };
  const clear = () => { ref.current!.getContext('2d')!.clearRect(0, 0, 900, 300); setInk(false); };
  return (
    <div>
      <div className="text-xs font-semibold text-gray-700 mb-1">यहाँ हस्ताक्षर करें (Sign here)</div>
      <canvas ref={ref} width={900} height={300} aria-label="Signature drawing area" className="w-full border border-gray-400 rounded-lg bg-white touch-none cursor-crosshair"
        onPointerDown={e => { ref.current!.setPointerCapture(e.pointerId); last.current = pt(e); }}
        onPointerMove={e => {
          if (!last.current) return;
          const p = pt(e), g = ref.current!.getContext('2d')!;
          g.lineWidth = 6; g.lineCap = 'round'; g.strokeStyle = '#1e2a78'; g.beginPath(); g.moveTo(...last.current); g.lineTo(...p); g.stroke(); last.current = p; setInk(true);
        }} onPointerUp={() => { last.current = null; }} onPointerCancel={() => { last.current = null; }} />
      <div className="flex gap-2 mt-2"><Btn small disabled={!ink} onClick={() => onDone(ref.current!.toDataURL('image/png'))}>यही हस्ताक्षर लें (Use this)</Btn><Btn small onClick={clear}>मिटाएँ (Clear)</Btn></div>
    </div>
  );
}

export function SignatoryEditor() {
  const [list, setList] = useStored<Signatory[]>('signatories', DEFAULT_SIGNATORIES);
  const [id, setId] = useState(list[0].id);
  const s = list.find(x => x.id === id) ?? list[0];
  const open = useOpenArt()[s.id];
  const [edit, setEdit] = useState<Art | null>(null);
  const [pin, setPin] = useState(''); const [pin2, setPin2] = useState(''); const [busy, setBusy] = useState(false);
  const office = useOffice(); const admin = may.admin(office); const mine = may.sign(office, s.id);
  const reset = () => { setEdit(null); setPin(''); setPin2(''); };
  const up = (o: Partial<Signatory>) => setList(l => l.map(x => (x.id === s.id ? { ...x, ...o } : x)));
  const txt = (k: 'nameHi' | 'nameEn' | 'desigHi' | 'desigEn', label: string) => <Field label={label}><input value={s[k]} onChange={e => up({ [k]: e.target.value })} /></Field>;
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { toast(errText(e), true); } setBusy(false); };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <Field label="हस्ताक्षरकर्ता (Signatory)" className="flex-1 min-w-48"><select value={s.id} onChange={e => { setId(e.target.value); reset(); }}>{list.map((x, i) => <option key={x.id} value={x.id}>{x.desigHi || x.desigEn || x.nameHi || x.nameEn || `अधिकारी ${i + 1} (Officer)`}</option>)}</select></Field>
        {admin && <Btn onClick={() => { const n = { ...DEFAULT_SIGNATORY, id: newId() }; setList(l => [...l, n]); setId(n.id); reset(); }}><Plus className="w-4 h-4" />जोड़ें (Add)</Btn>}
        {admin && list.length > 1 && <Btn kind="danger" onClick={() => { if (confirm('इस हस्ताक्षरकर्ता को हटाएँ? (Delete this signatory?)')) { setList(l => l.filter(x => x.id !== s.id)); setId(list.find(x => x.id !== s.id)!.id); reset(); } }}><Trash2 className="w-4 h-4" />हटाएँ (Delete)</Btn>}
      </div>
      <fieldset disabled={!admin} className="grid sm:grid-cols-2 gap-3">
        {txt('nameHi', 'नाम — हिंदी')}{txt('nameEn', 'Name — English')}{txt('desigHi', 'पदनाम — हिंदी')}{txt('desigEn', 'Designation — English')}
        <Field label="कार्यालय/स्थान — हिंदी"><textarea rows={2} value={s.placeHi} onChange={e => up({ placeHi: e.target.value })} /></Field>
        <Field label="Office/place — English"><textarea rows={2} value={s.placeEn} onChange={e => up({ placeEn: e.target.value })} /></Field>
      </fieldset>
      <fieldset className="border border-gray-200 rounded-lg p-3 space-y-3">
        <legend className="text-sm font-bold px-1">हस्ताक्षर एवं मुहर चित्र (Signature and seal image)</legend>
        {!mine ? <p className="text-sm text-gray-700">हस्ताक्षर चित्र केवल इस पद से जुड़े अधिकारी अपने लॉगिन से जोड़ सकते हैं (only the officer linked to this post can add the image, from their own login).</p> : !cryptoAvailable() ? <p className="text-sm text-red-700">यह सुविधा केवल HTTPS या localhost पर उपलब्ध है (available only over HTTPS or localhost).</p> : edit ? <>
          <div className="grid sm:grid-cols-2 gap-3">
            <ImagePick label="हस्ताक्षर (Signature)" value={edit.sign} max={700} clear onPick={u => setEdit({ ...edit, sign: u })} onClear={() => setEdit({ ...edit, sign: undefined })} />
            <ImagePick label="मुहर (Seal)" value={edit.seal} max={600} clear onPick={u => setEdit({ ...edit, seal: u })} onClear={() => setEdit({ ...edit, seal: undefined })} />
          </div>
          <SignaturePad onDone={u => setEdit({ ...edit, sign: u })} />
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="नया पिन (New PIN)" hint="कम से कम 6 अक्षर। केवल हस्ताक्षरकर्ता जाने (at least 6 characters, known only to the signatory)"><input type="password" autoComplete="new-password" value={pin} onChange={e => setPin(e.target.value)} /></Field>
            <Field label="पिन दोबारा (Repeat PIN)"><input type="password" autoComplete="new-password" value={pin2} onChange={e => setPin2(e.target.value)} /></Field>
          </div>
          <div className="flex gap-2">
            <Btn kind="primary" disabled={busy || !(edit.sign || edit.seal)} onClick={() => run(async () => {
              if (pin.length < 6) throw new Error('पिन कम से कम 6 अक्षर का रखें (use at least 6 characters)');
              if (pin !== pin2) throw new Error('दोनों पिन मेल नहीं खाते (the PINs do not match)');
              const art = await seal(JSON.stringify(edit), pin); lockAll(); up({ art }); reset(); toast('एन्क्रिप्ट कर सहेजा गया (encrypted and saved)');
            })}><Lock className="w-4 h-4" />एन्क्रिप्ट कर सहेजें (Encrypt and save)</Btn>
            <Btn onClick={reset}>रद्द करें (Cancel)</Btn>
          </div>
        </> : s.art && !open ? <div className="flex flex-wrap items-end gap-2">
          <Field label="पिन (PIN)" className="w-48"><input type="password" autoComplete="off" value={pin} onChange={e => setPin(e.target.value)} /></Field>
          <Btn disabled={!pin || busy} onClick={() => run(async () => { await unlock(s, pin); setPin(''); })}><Unlock className="w-4 h-4" />खोलें (Unlock)</Btn>
          <Btn kind="danger" onClick={() => { if (confirm('सहेजा हस्ताक्षर चित्र हटाएँ? पिन भूलने पर यही उपाय है। (Delete the saved image?)')) up({ art: undefined }); }}>चित्र हटाएँ (Delete image)</Btn>
        </div> : <div className="flex flex-wrap items-center gap-2">
          {open?.sign && <img src={open.sign} alt="Signature" className="h-14 border border-gray-200 rounded bg-white" />}{open?.seal && <img src={open.seal} alt="Seal" className="h-14 border border-gray-200 rounded bg-white" />}
          <Btn onClick={() => setEdit(open ? { ...open } : {})}>{open ? 'बदलें (Change)' : 'हस्ताक्षर जोड़ें (Add signature)'}</Btn>
          {open && <Btn onClick={lockAll}><Lock className="w-4 h-4" />लॉक करें (Lock)</Btn>}
        </div>}
        <p className="text-xs text-gray-600">चित्र वाला हस्ताक्षर डिजिटल हस्ताक्षर (DSC/eSign) नहीं है। जहाँ विधिक इलेक्ट्रॉनिक हस्ताक्षर चाहिए, वहाँ PDF पर अलग से DSC लगाएँ। (A signature image is not a digital signature: where one is legally needed, apply a DSC to the PDF.)</p>
      </fieldset>
    </div>
  );
}
