import React, { useEffect, useState } from 'react';
import { Building2, KeyRound, LogOut, UserPlus } from 'lucide-react';
import { Btn, Dialog, errText, Field, toast } from '../ui';
import { getItem, localValue, setItem, useStored } from '../lib/store';
import { api, enterOffice, resume, settled, startOffice, sync, useOffice, type OfficeUser, type Role } from './office';
import type { Signatory } from './model';
import { DEFAULT_SIGNATORIES } from './Setup';

export const ROLE: Record<Role, string> = { clerk: 'लिपिक (Clerk)', officer: 'अधिकारी (Officer)', admin: 'प्रशासक (Administrator)' };
const card = 'bg-white rounded-xl p-6 border border-gray-200 space-y-4';

function useForm(init: Record<string, string>, send: (v: Record<string, string>) => Promise<void>) {
  const [v, setV] = useState(init); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const field = (k: string, label: string, type = 'text', auto = 'off', hint?: string) => <Field key={k} label={label} hint={hint}><input required type={type} autoComplete={auto} value={v[k]} onChange={e => setV({ ...v, [k]: e.target.value })} /></Field>;
  const submit = async (e: React.FormEvent) => { e.preventDefault(); if (busy) return; setBusy(true); setErr(''); try { await send(v); setV(init); } catch (x) { setErr(errText(x)); } setBusy(false); };
  return { field, submit, busy, error: err && <p role="alert" className="text-sm text-red-700">{err}</p> };
}

function Login({ onUser }: { onUser: (u: OfficeUser) => void | Promise<void> }) {
  const f = useForm({ username: '', password: '' }, async v => { await onUser((await api<{ user: OfficeUser }>('login', v)).user); });
  return <form onSubmit={f.submit} className="space-y-4">{f.field('username', 'यूज़रनेम (User name)', 'text', 'username')}{f.field('password', 'पासवर्ड (Password)', 'password', 'current-password')}{f.error}<Btn type="submit" kind="primary" className="w-full" disabled={f.busy}>लॉगिन करें (Sign in)</Btn></form>;
}
function FirstAdmin({ onUser }: { onUser: (u: OfficeUser) => Promise<void> }) {
  const f = useForm({ code: '', name: '', username: '', password: '' }, async v => { await onUser((await api<{ user: OfficeUser }>('setup', v)).user); });
  return <form onSubmit={f.submit} className="space-y-4"><p className="text-sm text-gray-700">पहला प्रशासक बनाएँ। कोड सर्वर की विंडो में छपा है। (Create the first administrator. The code is printed in the server window.)</p>
    {f.field('code', 'सेट-अप कोड (Set-up code)')}{f.field('name', 'आपका नाम (Your name)', 'text', 'name')}{f.field('username', 'यूज़रनेम (User name)', 'text', 'username', 'a-z 0-9 . _ -')}{f.field('password', 'पासवर्ड (Password)', 'password', 'new-password', 'कम से कम 10 अक्षर (at least 10 characters)')}{f.error}<Btn type="submit" kind="primary" className="w-full" disabled={f.busy}>प्रशासक बनाएँ (Create administrator)</Btn></form>;
}

/** Shows the app only after sign-in in office mode. A browser that once used an office server never falls back to its own register. */
export function OfficeGate({ children }: { children: React.ReactNode }) {
  const o = useOffice();
  const [phase, setPhase] = useState<'wait' | 'local' | 'down' | 'login' | 'setup' | 'in'>('wait');
  const start = async (u: OfficeUser) => { await startOffice(u); setPhase('in'); };
  const boot = async () => {
    setPhase('wait');
    try {
      const h = await fetch('api/health', { cache: 'no-store' }).then(r => (r.ok ? r.json() : Promise.reject(new Error())));
      if (!h.office) { if (getItem('office_mode', false)) setItem('office_mode', false); setPhase('local'); return; }
      setItem('office_mode', true); enterOffice();
      const s = await api<{ setup: boolean; user: OfficeUser | null }>('state');
      if (s.user) await start(s.user); else setPhase(s.setup ? 'setup' : 'login');
    } catch { setPhase(getItem('office_mode', false) ? 'down' : 'local'); }
  };
  useEffect(() => { void boot(); }, []);
  if (phase === 'local' || phase === 'in') return <>
    {o.offline && <p role="alert" className="sticky top-0 z-50 bg-red-700 text-white text-sm text-center p-2">कार्यालय सर्वर से संपर्क नहीं। बदलाव सहेजे नहीं जा रहे। (Office server unreachable: changes are not being saved.)</p>}
    {children}
    {o.expired && <Dialog title="दोबारा लॉगिन करें (Sign in again)" onClose={() => {}}><p className="text-sm text-gray-700">आपका खुला पत्र सुरक्षित है। (Your open letter is still here.)</p><Login onUser={resume} /></Dialog>}
  </>;
  if (phase === 'wait') return <p role="status" className="p-8 text-sm text-gray-600">खुल रहा है… (Loading…)</p>;
  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-gray-200 rounded-xl p-6 space-y-4">
        <h1 className="text-xl font-bold flex items-center gap-2"><Building2 className="w-6 h-6 text-blue-700" />कार्यालय सहायक (Office AIsistant)</h1>
        {phase === 'down' ? <><p role="alert" className="text-sm text-red-700">कार्यालय सर्वर से संपर्क नहीं (cannot reach the office server).</p><Btn onClick={boot}>फिर प्रयास करें (Try again)</Btn></> : phase === 'setup' ? <FirstAdmin onUser={start} /> : <Login onUser={start} />}
      </div>
    </main>
  );
}

export function Account() {
  const { user } = useOffice();
  const f = useForm({ old: '', password: '' }, async v => { await api('password', v); toast('पासवर्ड बदला गया (password changed)'); });
  if (!user) return null;
  return (
    <section className={card}>
      <h2 className="text-lg font-bold">मेरा खाता (My account)</h2>
      <p className="text-sm"><b>{user.name}</b> · {user.username} · {ROLE[user.role]}</p>
      <Btn onClick={async () => { try { await settled(); await api('logout', {}); location.reload(); } catch (e) { toast(errText(e), true); } }}><LogOut className="w-4 h-4" />लॉगआउट (Sign out)</Btn>
      <form onSubmit={f.submit} className="space-y-3 border-t border-gray-200 pt-4">{f.field('old', 'वर्तमान पासवर्ड (Current password)', 'password', 'current-password')}{f.field('password', 'नया पासवर्ड (New password)', 'password', 'new-password', 'कम से कम 10 अक्षर (at least 10 characters)')}{f.error}<Btn type="submit" disabled={f.busy}><KeyRound className="w-4 h-4" />पासवर्ड बदलें (Change password)</Btn></form>
    </section>
  );
}

export function Users() {
  const [list, setList] = useState<OfficeUser[]>([]);
  const [edit, setEdit] = useState<Partial<OfficeUser> | null>(null);
  const [sgs] = useStored<Signatory[]>('signatories', DEFAULT_SIGNATORIES);
  const load = () => api<{ users: OfficeUser[] }>('users').then(r => setList(r.users), e => toast(errText(e), true));
  useEffect(() => { void load(); }, []);
  const post = (id: string) => { const s = sgs.find(x => x.id === id); return s ? s.desigHi || s.desigEn || s.nameHi || s.nameEn || 'अधिकारी 1 (Officer)' : '—'; };
  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">उपयोगकर्ता (Users)</h2><Btn kind="primary" onClick={() => setEdit({ role: 'clerk', active: true, signatoryId: '' })}><UserPlus className="w-4 h-4" />जोड़ें (Add user)</Btn></div>
      <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-xs text-gray-700 bg-gray-50"><tr>{['नाम (Name)', 'यूज़रनेम (User name)', 'भूमिका (Role)', 'हस्ताक्षरकर्ता (Signatory)', 'स्थिति (Status)', ''].map(h => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-gray-200">{list.map(u => <tr key={u.id}><td className="px-3 py-2">{u.name}</td><td className="px-3 py-2">{u.username}</td><td className="px-3 py-2">{ROLE[u.role]}</td><td className="px-3 py-2">{post(u.signatoryId)}</td><td className="px-3 py-2">{u.active ? 'सक्रिय (Active)' : 'बंद (Disabled)'}</td><td className="px-3 py-2 text-right"><Btn small onClick={() => setEdit(u)}>संपादित (Edit)</Btn></td></tr>)}</tbody></table></div>
      <p className="text-xs text-gray-600">लिपिक: लिखना, निर्गत, आवक। अधिकारी: रद्द करना, गोपनीय पत्र, और जुड़े पद के पत्रों का अनुमोदन। प्रशासक: उपयोगकर्ता व लेटर पैड। (Clerks draft, issue and diarise. Officers also cancel, open classified letters and approve letters of the post they are linked to. Administrators manage users and letter pads.)</p>
      {edit && <UserForm user={edit} sgs={sgs} post={post} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); void load(); void sync().catch(() => {}); }} />}
    </section>
  );
}
function UserForm({ user, sgs, post, onClose, onSaved }: { user: Partial<OfficeUser>; sgs: Signatory[]; post: (id: string) => string; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState({ name: '', username: '', ...user, password: '' }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const up = (o: Partial<typeof v>) => setV({ ...v, ...o });
  return (
    <Dialog title={user.id ? 'उपयोगकर्ता बदलें (Edit user)' : 'नया उपयोगकर्ता (New user)'} onClose={onClose}>
      <form className="space-y-3" onSubmit={async e => { e.preventDefault(); if (busy) return; setBusy(true); setErr(''); try { await api('users', v); toast('सहेजा गया (saved)'); onSaved(); } catch (x) { setErr(errText(x)); setBusy(false); } }}>
        <Field label="नाम (Name)"><input required value={v.name} onChange={e => up({ name: e.target.value })} /></Field>
        <Field label="यूज़रनेम (User name)" hint="a-z 0-9 . _ -"><input required disabled={!!user.id} autoComplete="off" value={v.username} onChange={e => up({ username: e.target.value })} /></Field>
        <Field label={user.id ? 'नया पासवर्ड, यदि बदलना हो (New password, only to reset)' : 'आरंभिक पासवर्ड (First password)'} hint="कम से कम 10 अक्षर (at least 10 characters)"><input type="password" required={!user.id} autoComplete="new-password" value={v.password} onChange={e => up({ password: e.target.value })} /></Field>
        <Field label="भूमिका (Role)"><select value={v.role} onChange={e => up({ role: e.target.value as Role })}>{Object.entries(ROLE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="किस पद के पत्र अनुमोदित करेंगे (Approves letters of)" hint="नया अधिकारी जुड़ते ही पुराना हस्ताक्षर चित्र हट जाता है (linking a new officer removes the earlier signature image)"><select value={v.signatoryId} onChange={e => up({ signatoryId: e.target.value })}><option value="">— कोई नहीं (none)</option>{sgs.map(s => <option key={s.id} value={s.id}>{post(s.id)}</option>)}</select></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.active !== false} onChange={e => up({ active: e.target.checked })} />सक्रिय (Active)</label>
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
        <Btn type="submit" kind="primary" className="w-full" disabled={busy}>सहेजें (Save)</Btn>
      </form>
    </Dialog>
  );
}

/** Moves the register this browser kept before office mode was switched on. */
export function ImportLocal() {
  const [n, setN] = useState(0); const [busy, setBusy] = useState(false);
  useEffect(() => { void Promise.all(['letters', 'dispatch', 'receipts', 'files'].map(k => localValue<unknown[]>(k))).then(v => setN(v.reduce<number>((s, x) => s + (x?.length ?? 0), 0))); }, []);
  if (!n) return null;
  return (
    <section className={card}>
      <h2 className="text-lg font-bold">इस ब्राउज़र की पुरानी पंजी (This browser’s earlier register)</h2>
      <p className="text-sm text-gray-700">{n} प्रविष्टियाँ और पत्र केवल इस ब्राउज़र में हैं। आयात से वे साझा पंजी में जुड़ेंगे; यहाँ की प्रति बनी रहेगी। हस्ताक्षर चित्र नहीं जाते। (Entries and letters held only here. Importing copies them to the shared register; signature images are not copied.)</p>
      <Btn disabled={busy} onClick={async () => {
        setBusy(true);
        try {
          const [letters = [], dispatch, receipts, files, pads, signatories] = await Promise.all(['letters', 'dispatch', 'receipts', 'files', 'pads', 'signatories'].map(k => localValue<any[]>(k)));
          let added = (await api<{ added: number }>('import', { dispatch, receipts, files, pads, signatories })).added;
          for (let i = 0; i < letters.length; i += 10) added += (await api<{ added: number }>('import', { letters: letters.slice(i, i + 10) })).added;
          await sync(); toast(`${added} जोड़े गए (added)`);
        } catch (e) { toast(errText(e), true); }
        setBusy(false);
      }}>साझा पंजी में आयात करें (Import)</Btn>
    </section>
  );
}
