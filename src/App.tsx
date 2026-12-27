import { BarChart3, BookOpen, FilePen, FolderOpen, Inbox, LogOut, Menu, Search, Send, Settings as Cog, X } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { api, go, useLoad, type Me } from './api.ts';
import Dashboard from './pages/Dashboard.tsx';
import Inward from './pages/Inward.tsx';
import { DocumentList, OutwardRegister } from './pages/Outward.tsx';
import Files from './pages/Files.tsx';
import SignIn from './pages/SignIn.tsx';
import { Ctx, Loading, Problem, bi, can } from './ui.tsx';
import { ROLES } from './shared/presets.ts';
import type { DocRow, FileRow, InwardRow } from './shared/types.ts';

const DocPage = lazy(() => import('./pages/DocPage.tsx'));
const Guide = lazy(() => import('./pages/Guide.tsx'));
const Settings = lazy(() => import('./pages/Settings.tsx'));

const NAV = [
  ['', 'Dashboard', 'मुख्य पृष्ठ', BarChart3], ['inward', 'Letters received', 'आगत पंजी', Inbox], ['documents', 'Drafts and approval', 'प्रारूप एवं अनुमोदन', FilePen],
  ['outward', 'Dispatch register', 'निर्गत पंजी', Send], ['files', 'Files', 'संचिका पंजी', FolderOpen], ['guide', 'Rules and guide', 'नियम एवं मार्गदर्शिका', BookOpen], ['settings', 'Settings', 'सेटिंग', Cog],
] as const;

function SearchBox() {
  const [q, setQ] = useState(''), [term, setTerm] = useState(''), box = useRef<HTMLDivElement>(null);
  useEffect(() => { const t = setTimeout(() => setTerm(q.trim()), 250); return () => clearTimeout(t); }, [q]);
  useEffect(() => { const f = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setQ(''); }, k = (e: KeyboardEvent) => { if (e.key === 'Escape') setQ(''); }; document.addEventListener('mousedown', f); document.addEventListener('keydown', k); return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', k); }; }, []);
  const { data } = useLoad<{ inward: InwardRow[]; documents: DocRow[]; files: FileRow[] }>(term.length > 1 ? `/search?q=${encodeURIComponent(term)}` : null);
  const groups = data ? [
    ['Letters received (आगत)', data.inward.map(x => [`inward/${x.id}`, `${x.diary_no}/${x.year}`, x.subject, x.sender])],
    ['Documents (दस्तावेज)', data.documents.map(x => [`document/${x.id}`, x.letter_no || x.status, x.subject, x.recipient])],
    ['Files (संचिका)', data.files.map(x => [`files/${x.id}`, x.file_no, x.subject, x.holder])],
  ] as [string, string[][]][] : [];
  return <div ref={box} className="relative max-w-xl flex-1">
    <Search size={17} className="absolute left-3 top-3 text-slate-400" aria-hidden />
    <input type="search" className="inp pl-9" aria-label="Search all registers (सभी पंजियों में खोजें)" placeholder="Number, subject or name (संख्या, विषय या नाम)" value={q} onChange={e => setQ(e.target.value)} />
    {q.trim().length > 1 && data && <div className="absolute inset-x-0 top-12 z-30 max-h-[70vh] overflow-y-auto rounded-lg border border-slate-200 bg-white p-2 shadow-lg">
      {groups.every(g => !g[1].length) && <p className="p-3 text-sm text-slate-500">Nothing found (कुछ नहीं मिला)</p>}
      {groups.map(([h, rows]) => rows.length > 0 && <div key={h} className="mb-1"><p className="px-2 py-1 text-xs font-semibold text-slate-500">{h}</p>{rows.map(r => <a key={r[0]} href={'#/' + r[0]} onClick={() => setQ('')} className="block rounded px-2 py-1.5 text-sm hover:bg-slate-100"><b>{r[1]}</b> {r[2]} <span className="text-slate-500">{r[3]}</span></a>)}</div>)}
    </div>}
  </div>;
}

/** Covers the page, and any open form, until someone signs in. */
function SignInAgain({ done }: { done: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; d.showModal(); return () => d.close(); }, []);
  return <dialog ref={ref} aria-label="Sign in again (पुनः लॉग-इन करें)" onCancel={e => e.preventDefault()} onClose={() => { if (ref.current && !ref.current.open) ref.current.showModal(); }} className="m-0 h-dvh max-h-none w-screen max-w-none p-0"><SignIn setup={false} again done={done} /></dialog>;
}

export default function App() {
  const [me, setMe] = useState<Me | null>(null), [error, setError] = useState(''), [hash, setHash] = useState(location.hash);
  const [msg, setMsg] = useState<{ m: string; bad?: boolean } | null>(null), [menu, setMenu] = useState(false), [expired, setExpired] = useState(false);
  const loadMe = useCallback(() => { api<Me>('GET', '/me').then(x => { setMe(x); setError(''); }, e => setError(e.message)); }, []);
  const toast = useCallback((m: string, bad?: boolean) => setMsg({ m, bad }), []);
  useEffect(() => {
    loadMe();
    // The page stays open under the sign-in box, so a letter being written is not lost.
    const out = () => setExpired(true);
    // A computer left on overnight must not keep yesterday's date.
    const day = setInterval(() => { api<Me>('GET', '/me').then(x => setMe(o => (o && x.user && x.today !== o.today ? { ...o, today: x.today } : o)), () => {}); }, 5 * 60_000);
    // An editor with unsaved text can stop a change of page.
    let last = location.hash;
    const nav = () => { if (location.hash === last) return; if (window.unsaved && !confirm('Leave without saving? Your changes will be lost. (बिना सहेजे छोड़ें?)')) { history.replaceState(null, '', last || '#/'); return; } window.unsaved = false; last = location.hash; setHash(last); setMenu(false); window.scrollTo(0, 0); };
    window.addEventListener('signed-out', out); window.addEventListener('hashchange', nav);
    return () => { clearInterval(day); window.removeEventListener('signed-out', out); window.removeEventListener('hashchange', nav); };
  }, [loadMe]);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), msg.bad ? 9000 : 4000); return () => clearTimeout(t); }, [msg]);

  if (error && !me) return <div className="mx-auto max-w-lg p-10"><Problem text={error} retry={loadMe} /></div>;
  if (!me) return <Loading />;
  if (me.setup || !me.user || !me.settings) return <SignIn setup={me.setup} done={loadMe} />;

  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?'), [page = '', arg = ''] = path.split('/'), params = Object.fromEntries(new URLSearchParams(query));
  const active = page === 'document' || page === 'new' ? 'documents' : page;
  return <Ctx.Provider value={{ me, user: me.user, office: me.settings, today: me.today, msg, reloadMe: loadMe, toast }}>
    <div key={me.user.id} className="min-h-screen lg:flex">
      <aside className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-ink text-slate-200 lg:sticky lg:top-0 lg:h-screen lg:shrink-0 ${menu ? '' : 'max-lg:hidden'}`}>
        <div className="border-b border-white/15 px-5 py-4"><p className="font-semibold leading-snug text-white">{me.settings.office.hi}</p><p className="mt-1 text-xs leading-snug text-slate-300">{me.settings.office.en}</p></div>
        <nav className="flex-1 overflow-y-auto p-3" aria-label="Main (मुख्य)">{NAV.map(([k, en, hi, Icon]) => <a key={k} href={'#/' + k} aria-current={active === k ? 'page' : undefined} className={`mb-1 flex items-center gap-3 rounded-md px-3 py-2 text-sm ${active === k ? 'bg-white font-semibold text-ink' : 'hover:bg-white/10'}`}><Icon size={18} aria-hidden /><span>{en}<span className={`block text-xs font-normal ${active === k ? 'text-slate-600' : 'text-slate-300'}`}>{hi}</span></span></a>)}</nav>
        <div className="flex items-center justify-between border-t border-white/15 px-5 py-3 text-sm"><span className="min-w-0"><b className="block truncate font-semibold text-white">{me.user.name}</b><span className="text-xs text-slate-300">{bi(ROLES[me.user.role])}</span></span><button className="rounded p-2 hover:bg-white/10" title="Sign out (लॉग-आउट)" aria-label="Sign out (लॉग-आउट)" onClick={() => { if (window.unsaved && !confirm('Sign out without saving? (बिना सहेजे लॉग-आउट करें?)')) return; window.unsaved = false; api('POST', '/logout').finally(() => { go('/'); loadMe(); }); }}><LogOut size={18} /></button></div>
      </aside>
      {menu && <button type="button" aria-label="Close the menu (मेनू बंद करें)" className="no-print fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={() => setMenu(false)} />}
      <div className="min-w-0 flex-1">
        <header className="no-print sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:px-8">
          <button className="btn-icon lg:hidden" aria-label="Menu (मेनू)" onClick={() => setMenu(!menu)}>{menu ? <X size={20} /> : <Menu size={20} />}</button>
          <SearchBox />
          {can(me.user, 'write') && <a className="btn-main shrink-0" href="#/new"><FilePen size={16} aria-hidden /><span className="max-sm:sr-only">Write a letter (पत्र लिखें)</span></a>}
        </header>
        <main className="p-4 lg:p-8"><Suspense fallback={<Loading />}>
          {page === '' ? <Dashboard /> : page === 'inward' ? <Inward key={query} id={+arg || undefined} params={params} /> : page === 'documents' ? <DocumentList key={query} params={params} /> : page === 'outward' ? <OutwardRegister key={query} params={params} />
            : page === 'new' ? <DocPage key={'n' + query} params={params} /> : page === 'document' && +arg ? <DocPage key={arg + (params.edit || '')} id={+arg} params={params} /> : page === 'files' ? <Files key={query} id={+arg || undefined} params={params} /> : page === 'guide' ? <Guide /> : page === 'settings' ? <Settings key={query} params={params} />
              : <Problem text="Page not found (पृष्ठ नहीं मिला)" />}
        </Suspense></main>
      </div>
    </div>
    <div aria-live="polite" className="no-print fixed bottom-4 right-4 z-50 max-w-md">{msg && <div className={`flex items-start gap-3 rounded-lg px-4 py-3 text-sm text-white shadow-lg ${msg.bad ? 'bg-red-800' : 'bg-emerald-800'}`}><span className="flex-1">{msg.m}</span><button aria-label="Dismiss (हटाएँ)" onClick={() => setMsg(null)}><X size={16} /></button></div>}</div>
    {expired && <SignInAgain done={() => { setExpired(false); loadMe(); window.dispatchEvent(new Event('signed-in')); }} />}
  </Ctx.Provider>;
}
