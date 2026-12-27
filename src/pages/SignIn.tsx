import { useState } from 'react';
import { api } from '../api.ts';
import { OFFICE_TYPES, presetSettings } from '../shared/presets.ts';
import { Field, Problem, Select } from '../ui.tsx';

export default function SignIn({ setup, again, done }: { setup: boolean; again?: boolean; done: () => void }) {
  const [v, setV] = useState<Record<string, string>>({ type: 'deo', stateHi: 'झारखंड सरकार', stateEn: 'Government of Jharkhand' }), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const t = (k: string, label: string, x: React.InputHTMLAttributes<HTMLInputElement> & { hint?: string } = {}) => { const { hint, ...rest } = x; return <Field label={label} hint={hint}><input className="inp" required value={v[k] || ''} onChange={e => setV({ ...v, [k]: e.target.value })} {...rest} /></Field>; };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      await api('POST', setup ? '/setup' : '/login', setup ? { code: v.code, username: v.username, password: v.password, name: v.name, designation: v.designation || '', settings: presetSettings(v.type, { hi: v.stateHi, en: v.stateEn }, { hi: v.placeHi.trim(), en: v.placeEn.trim() }) } : { username: v.username, password: v.password });
      done();
    } catch (x) { setError((x as Error).message); } finally { setBusy(false); }
  };
  return <div className="flex min-h-screen items-center justify-center bg-ink p-4"><form onSubmit={submit} className={`w-full space-y-4 rounded-lg bg-white p-7 ${setup ? 'max-w-2xl' : 'max-w-sm'}`}>
    <h1 className="text-xl font-semibold">{setup ? 'Set up your office (कार्यालय सेटअप)' : 'Sign in (लॉग-इन)'}</h1>
    {again && <p className="text-sm text-slate-600">Your sign-in has ended. Sign in to go on from where you were. (लॉग-इन समाप्त हो गया, पुनः लॉग-इन कर कार्य जारी रखें)</p>}
    {error && <Problem text={error} />}
    {setup ? <>
      {t('code', 'Setup code (सेटअप कोड)', { hint: 'Printed in the server window when it starts, or the SETUP_CODE you set (सर्वर विंडो में दिखेगा)', autoComplete: 'off' })}
      <Field label="Office (कार्यालय)"><Select value={v.type} onChange={x => setV({ ...v, type: x })} options={Object.fromEntries(Object.entries(OFFICE_TYPES).map(([k, o]) => [k, o.label]))} /></Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{t('stateHi', 'Government, in Hindi (सरकार)')}{t('stateEn', 'Government, in English')}{t('placeHi', 'District, in Hindi (जिला)', { placeholder: 'दुमका' })}{t('placeEn', 'District, in English', { placeholder: 'Dumka' })}{t('name', 'Your name (आपका नाम)')}{t('designation', 'Your designation (पदनाम)', { required: false })}
        {t('username', 'User name (यूजर नाम)', { hint: 'English letters and digits (अंग्रेजी अक्षर एवं अंक)', autoComplete: 'username' })}{t('password', 'Password (पासवर्ड)', { type: 'password', minLength: 10, hint: 'At least 10 characters (कम से कम 10 अक्षर)', autoComplete: 'new-password' })}</div>
    </> : <>{t('username', 'User name (यूजर नाम)', { autoFocus: true, autoComplete: 'username' })}{t('password', 'Password (पासवर्ड)', { type: 'password', autoComplete: 'current-password' })}</>}
    <button className="btn-main w-full" disabled={busy}>{setup ? 'Create office (कार्यालय बनाएँ)' : 'Sign in (लॉग-इन करें)'}</button>
    {!setup && <p className="text-xs text-slate-500">Forgot the password? The administrator can set a new one in Settings, Users. (पासवर्ड भूल गए हों तो व्यवस्थापक से नया लें)</p>}
  </form></div>;
}
