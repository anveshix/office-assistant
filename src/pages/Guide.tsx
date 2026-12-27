import { Copy, ExternalLink, Search } from 'lucide-react';
import { useState } from 'react';
import Markdown from 'react-markdown';
import { api } from '../api.ts';
import { DESK_GUIDE } from '../data/desks.ts';
import { Field, PageHead, useAction, useOffice } from '../ui.tsx';

const WHEN: [string, string][] = [
  ['Official letter (सरकारी पत्र)', 'To other offices, the public and subordinate offices. Has a salutation and "विश्वासभाजन / Yours faithfully".'],
  ['D.O. letter (अर्द्ध-सरकारी पत्र)', 'To draw an officer\'s personal attention to a delayed or important matter. Addressed by name, first person.'],
  ['Office memorandum (कार्यालय ज्ञाप)', 'Between departments or to staff. Third person, no salutation, no complimentary close.'],
  ['Office order (कार्यालय आदेश)', 'Internal administration: leave, posting, work allocation, deputation.'],
  ['Circular (परिपत्र)', 'The same instruction to many offices.'],
  ['Endorsement (पृष्ठांकन)', 'To forward a paper, or send copies "for information" or "for necessary action".'],
  ['Note (टिप्पणी)', 'Inside the file: facts, rule, precedent, proposal, then "आदेशार्थ प्रस्तुत". It is never dispatched.'],
];
const CLOCK: [string, string, string][] = [
  ['RTI application (आर.टी.आई. आवेदन)', '30 days; 48 hours for life or liberty', 'RTI Act 2005, s. 7(1)'], ['Transfer to the right authority (अंतरण)', '5 days', 'RTI Act 2005, s. 6(3)'],
  ['RTI first appeal by applicant (प्रथम अपील)', '30 days from the reply', 'RTI Act 2005, s. 19(1)'], ['Decision on first appeal (अपील का निर्णय)', '30 days, at most 45 with recorded reasons', 'RTI Act 2005, s. 19(6)'],
  ['Public grievance on CPGRAMS (जन शिकायत)', '21 days; interim reply if it needs longer', 'DARPG guidelines, 23 Aug 2024'],
];
const PHRASES: [string, string][] = [
  ['आदेशार्थ प्रस्तुत', 'Submitted for orders'], ['अवलोकनार्थ प्रस्तुत', 'Submitted for perusal'], ['प्रारूप अनुमोदनार्थ प्रस्तुत', 'Draft submitted for approval'], ['यथाप्रस्तावित', 'As proposed'], ['चर्चा करें', 'Please speak / discuss'], ['कृपया शीघ्र निष्पादन करें', 'Please expedite'], ['संचिका के साथ उपस्थापित करें', 'Put up with the file'], ['पूर्व पत्र प्रस्तुत करें', 'Put up previous papers'], ['अनुपालन प्रतिवेदन भेजें', 'Send a compliance report'], ['नियमानुसार आवश्यक कार्रवाई करें', 'Take necessary action as per rules'], ['सूचनार्थ एवं आवश्यक कार्रवाई हेतु प्रेषित', 'Forwarded for information and necessary action'], ['एतद्द्वारा सूचित किया जाता है', 'It is hereby informed'], ['अधोहस्ताक्षरी', 'The undersigned'], ['उपर्युक्त विषय के संबंध में', 'On the subject cited above'], ['सक्षम प्राधिकार', 'Competent authority'], ['स्मारित किया जाता है', 'You are reminded'], ['संचिकास्त करें', 'File it'], ['तदनुसार सूचित करें', 'Inform accordingly'], ['कार्योत्तर स्वीकृति', 'Ex post facto sanction'], ['प्रशासनिक स्वीकृति', 'Administrative approval'],
];

function AskRules() {
  const [q, setQ] = useState(''), [r, setR] = useState<{ text: string; sources: { title: string; url: string }[] } | null>(null), a = useAction();
  return <section className="card mb-6"><form onSubmit={e => { e.preventDefault(); a.run(async () => setR(await api('POST', '/ai/ask', { question: q }))); }}><Field label="Find a rule or procedure (नियम खोजें)" hint="Searches the web through Google Gemini. Open the source before you cite it. (उद्धृत करने से पहले स्रोत देखें)"><textarea className="inp h-20" required minLength={2} value={q} onChange={e => setQ(e.target.value)} placeholder="Example: Who can sanction child care leave? (उदाहरण: शिशु देखभाल अवकाश कौन स्वीकृत करेगा?)" /></Field><button className="btn-main mt-3" disabled={a.busy}><Search size={16} />{a.busy ? 'Searching (खोज जारी)…' : 'Search (खोजें)'}</button></form>
    {r && <div className="mt-4 border-t border-slate-200 pt-4"><div className="space-y-2 [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"><Markdown>{r.text}</Markdown></div>{r.sources.length ? <ul className="mt-3 text-sm">{r.sources.map(s => <li key={s.url}><a className="inline-flex items-center gap-1 text-ink-2 underline" target="_blank" rel="noreferrer" href={s.url}>{s.title}<ExternalLink size={13} /></a></li>)}</ul> : <p className="mt-3 text-sm font-semibold text-amber-800">No source was found. Do not rely on this answer. (स्रोत नहीं मिला)</p>}</div>}</section>;
}

export default function Guide() {
  const { me, toast } = useOffice(), [d, setD] = useState(DESK_GUIDE[0].id), desk = DESK_GUIDE.find(x => x.id === d)!;
  const copy = (s: string) => navigator.clipboard ? navigator.clipboard.writeText(s).then(() => toast('Copied (कॉपी हुआ)')) : toast('Copying needs https. Select the text and press Ctrl+C.', true);
  return <><PageHead en="Rules and guide" hi="नियम एवं मार्गदर्शिका" />{me.ai && <AskRules />}
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-2">
      <section className="card"><h2 className="mb-3 font-semibold">Which form to use (कौन-सा प्रपत्र)</h2><dl className="space-y-3 text-sm">{WHEN.map(([a, b]) => <div key={a}><dt className="font-semibold">{a}</dt><dd className="text-slate-600">{b}</dd></div>)}</dl></section>
      <section className="card"><h2 className="mb-3 font-semibold">Time limits (समय-सीमा)</h2><table className="reg"><tbody>{CLOCK.map(([a, b, c]) => <tr key={a}><td>{a}</td><td><b>{b}</b><br /><span className="text-xs text-slate-500">{c}</span></td></tr>)}</tbody></table><p className="mt-3 text-sm text-slate-600">State rules, court orders and the date in the letter itself may set a shorter limit. (राज्य नियम अथवा पत्र में अंकित तिथि को प्राथमिकता दें)</p></section>
      <section className="card"><h2 className="mb-3 font-semibold">Office phrases (कार्यालयी वाक्यांश)</h2><ul className="divide-y divide-slate-100 text-sm">{PHRASES.map(([h, e]) => <li key={h} className="flex items-center gap-2 py-1"><span className="flex-1"><b className="font-semibold">{h}</b> <span className="text-slate-600">{e}</span></span><button className="btn-icon" aria-label={`Copy ${h}`} onClick={() => copy(h)}><Copy size={14} /></button></li>)}</ul></section>
      <section className="card"><h2 className="mb-3 font-semibold">By desk (शाखावार)</h2><select className="inp mb-4" aria-label="Desk (शाखा)" value={d} onChange={e => setD(e.target.value)}>{DESK_GUIDE.map(x => <option key={x.id} value={x.id}>{x.en} ({x.hi})</option>)}</select>{([['Rules to look at (संबंधित नियम)', desk.rules], ['Points to check (ध्यान दें)', desk.tips], ['Model sentences (आदर्श वाक्य)', desk.phrases]] as const).map(([h, l]) => <div key={h} className="mb-4 text-sm"><h3 className="mb-1 font-semibold">{h}</h3><ul className="list-disc space-y-1 pl-5">{l.map(x => <li key={x}>{x}</li>)}</ul></div>)}</section>
    </div></>;
}
