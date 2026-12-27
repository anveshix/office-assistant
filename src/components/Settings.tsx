import React, { useRef, useState } from 'react';
import { UserProfile, SavedFile } from '../types';
import TemplateManager from './TemplateManager';
import { Btn, download, errText, Field, toast } from '../ui';
import { dumpStore, replaceStore, useStored } from '../lib/store';
import { cryptoAvailable, seal, unseal, type Sealed } from '../lib/vault';
import { todayISO } from '../lib/hindi';
import { PadEditor, SignatoryEditor } from '../studio/Setup';
import { lockAll } from '../studio/signer';
import { may, useOffice } from '../studio/office';
import { Account, ImportLocal, Users } from '../studio/OfficeGate';
import type { Health } from '../services/geminiService';

interface SettingsProps {
  currentUser: UserProfile;
  onUpdateUser: (user: UserProfile) => void;
  savedFiles: SavedFile[];
  onClearData: () => void;
  health: Health;
}

const card = 'bg-white rounded-xl p-6 border border-gray-200 space-y-4';
const SECRET = ['office_code'];

export default function Settings({ currentUser, onUpdateUser, savedFiles, onClearData, health }: SettingsProps) {
  const [code, setCode] = useStored('office_code', '');
  const [last, setLast] = useStored('last_backup', '');
  const [pass, setPass] = useState(''); const [busy, setBusy] = useState(false);
  const office = useOffice();
  const file = useRef<HTMLInputElement>(null);
  const up = (k: keyof UserProfile, label: string) => <Field label={label}><input value={currentUser[k]} onChange={e => onUpdateUser({ ...currentUser, [k]: e.target.value })} /></Field>;
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { toast(errText(e), true); } setBusy(false); };

  const backup = () => run(async () => {
    if (pass.length < 10) throw new Error('पासफ़्रेज़ कम से कम 10 अक्षर का रखें (use at least 10 characters)');
    const data = Object.fromEntries(Object.entries(dumpStore()).filter(([k]) => !SECRET.includes(k)));
    const sealed = await seal(JSON.stringify({ app: 'office-assistant', at: new Date().toISOString(), data }), pass);
    download(JSON.stringify(sealed), `office-backup-${todayISO()}.oabk`, 'application/json');
    setLast(todayISO()); setPass('');
    toast('बैकअप बना। पासफ़्रेज़ सुरक्षित रखें, इसके बिना फ़ाइल नहीं खुलेगी (backup saved: it cannot be opened without the passphrase)');
  });
  const restore = (f: File) => run(async () => {
    let sealed: Sealed;
    try { sealed = JSON.parse(await f.text()); } catch { throw new Error('यह बैकअप फ़ाइल नहीं है (not a backup file)'); }
    const b = JSON.parse(await unseal(sealed, pass));
    if (b?.app !== 'office-assistant' || typeof b.data !== 'object') throw new Error('यह बैकअप फ़ाइल नहीं है (not a backup file)');
    if (!confirm(`${new Date(b.at).toLocaleString('en-IN')} का बैकअप लगाएँ? इस ब्राउज़र का मौजूदा सारा डेटा बदल जाएगा। (Restore this backup? It replaces everything now in this browser.)`)) return;
    lockAll();
    await replaceStore({ ...b.data, office_code: code });
    location.reload();
  });

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="grid md:grid-cols-2 gap-6 items-start">
        <section className={card}>
          <h2 className="text-lg font-bold">उपयोगकर्ता (User)</h2>
          {!office.on && up('name', 'नाम (Name)')}{up('office', 'कार्यालय (Office)')}{up('role', 'पद (Role)')}
          <div className="border-t border-gray-200 pt-4 space-y-3">
            <p className="text-sm">AI: <b className={health.ai ? 'text-green-800' : 'text-gray-700'}>{health.ai ? 'चालू (on)' : 'बंद (off)'}</b> {!health.ai && <span className="text-gray-600">— सर्वर पर GEMINI_API_KEY सेट करें (set it on the server). पत्र स्टूडियो बिना AI के चलता है (Letter Studio works without it).</span>}</p>
            {health.codeRequired && <Field label="कार्यालय एक्सेस कोड (Office access code)"><input type="password" autoComplete="off" value={code} onChange={e => setCode(e.target.value)} /></Field>}
          </div>
        </section>
        {office.on ? <Account /> : <section className={card}>
          <h2 className="text-lg font-bold">बैकअप (Backup)</h2>
          <p className="text-sm text-gray-700">सारे पत्र, पंजी, पैड और सेटिंग्स इसी ब्राउज़र में हैं। ब्राउज़र डेटा मिटाने पर ये चले जाएँगे। (Everything is stored in this browser only; clearing browser data deletes it.)</p>
          <p className="text-sm">पिछला बैकअप (Last backup): <b>{last || 'कभी नहीं (never)'}</b> · {savedFiles.length} AI फ़ाइलें (files)</p>
          {cryptoAvailable() ? <>
            <Field label="पासफ़्रेज़ (Passphrase)"><input type="password" autoComplete="new-password" value={pass} onChange={e => setPass(e.target.value)} /></Field>
            <div className="flex flex-wrap gap-2">
              <Btn kind="primary" disabled={busy || !pass} onClick={backup}>एन्क्रिप्टेड बैकअप लें (Download backup)</Btn>
              <Btn disabled={busy || !pass} onClick={() => file.current?.click()}>पुनर्स्थापित करें (Restore)</Btn>
            </div>
            <input ref={file} type="file" accept=".oabk,application/json" aria-label="Backup file" className="hidden" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void restore(f); }} />
          </> : <p className="text-sm text-red-700">बैकअप हेतु HTTPS या localhost आवश्यक है (backup needs HTTPS or localhost).</p>}
          <Btn kind="danger" onClick={() => { if (confirm('सभी AI फ़ाइलें हटाएँ? पंजी और निर्गत पत्र नहीं हटेंगे। (Delete all AI-generated files? Registers and issued letters stay.)')) { onClearData(); toast('AI फ़ाइलें हटाई गईं (deleted)'); } }}>AI फ़ाइलें हटाएँ (Delete AI files)</Btn>
        </section>}
      </div>
      {office.on && may.admin(office) && <><Users /><ImportLocal /></>}
      <section className={card}><h2 className="text-lg font-bold">लेटर पैड एवं पत्रांक (Letter pad and numbering)</h2><PadEditor /></section>
      <section className={card}><h2 className="text-lg font-bold">हस्ताक्षरकर्ता (Signatories)</h2><SignatoryEditor /></section>
      <TemplateManager />
      <section className={card}>
        <h2 className="text-lg font-bold">डेटा कहाँ जाता है (Where your data goes)</h2>
        <ul className="list-disc pl-5 text-sm space-y-1 text-gray-800">
          <li>{office.on ? 'पत्र और पंजी: कार्यालय के अपने सर्वर पर, रोज़ बैकअप सहित। हस्ताक्षर चित्र: पिन से एन्क्रिप्टेड (letters and registers: on the office’s own server, with a daily backup; signature images: encrypted with the PIN).' : 'पत्र, पंजी, हस्ताक्षर: केवल इसी डिवाइस पर (letters, registers, signatures: this device only).'}</li>
          <li>AI बनाएँ, AI सहायता, चैट, आवाज़ और फ़ोटो: Google Gemini को जाते हैं। लिखे पाठ में पहचान संख्याएँ ढकी जाती हैं; फ़ोटो और आवाज़ में नहीं (AI features send content to Google Gemini. ID numbers are masked in typed text, not in photos or voice).</li>
          <li>गोपनीय सामग्री AI में न डालें (do not put classified material into AI features).</li>
          {office.on && <li>AI मसौदे और फ़ाइलें इसी ब्राउज़र में रहती हैं (AI drafts and files stay in this browser).</li>}
          <li>इस ब्राउज़र को खोल सकने वाला व्यक्ति पत्र पढ़ सकता है। साझा कंप्यूटर पर अलग Windows/Chrome प्रोफ़ाइल रखें (anyone who can open this browser can read the letters: use a separate profile on shared computers).</li>
        </ul>
      </section>
    </div>
  );
}
