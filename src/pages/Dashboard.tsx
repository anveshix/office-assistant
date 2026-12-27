import { useLoad } from '../api.ts';
import { KINDS } from '../shared/presets.ts';
import type { DocRow, FileRow, InwardRow } from '../shared/types.ts';
import { daysBetween, dmy } from '../shared/util.ts';
import { Due, Empty, Loading, PageHead, Problem, bi, can, useOffice } from '../ui.tsx';

interface Board {
  counts: Record<'open' | 'overdue' | 'mine' | 'submitted' | 'approved' | 'returned' | 'awaiting' | 'receivedToday' | 'sentToday' | 'review', number>;
  due: InwardRow[]; replies: DocRow[]; stuck: FileRow[]; sections: { section: string; open: number; overdue: number; oldest: string }[];
}

export default function Dashboard() {
  const { office, today, user } = useOffice(), { data, error, reload } = useLoad<Board>('/dashboard', true);
  if (error && !data) return <Problem text={error} retry={reload} />;
  if (!data) return <Loading />;
  const c = data.counts, admin = can(user, 'admin'), sec = (s: string) => office.sections.find(x => x.code === s);
  const act: [number, string, string, string, boolean?][] = [
    [c.overdue, 'Overdue letters', 'समय-सीमा पार पत्र', 'inward?overdue=1', true], [c.mine, 'Marked to me', 'मुझे आवंटित', 'inward?mine=1&status=open'],
    [c.submitted, 'Awaiting approval', 'अनुमोदन हेतु लंबित', 'documents?status=submitted'], [c.returned, 'Returned to me', 'सुधार हेतु वापस', 'documents?status=returned'],
    [c.approved, 'Ready to dispatch', 'निर्गत हेतु तैयार', 'documents?status=approved'], [c.awaiting, 'Replies overdue', 'उत्तर अप्राप्त', 'outward?awaiting=late', true],
  ];
  const empty = !c.open && !c.sentToday && !c.receivedToday && act.every(a => !a[0]);
  return <>
    <PageHead en="Today" hi={dmy(today)}><span className="self-center text-sm text-slate-600">Received {c.receivedToday}, dispatched {c.sentToday}, pending {c.open} (आज आगत {c.receivedToday}, निर्गत {c.sentToday}, लंबित {c.open})</span></PageHead>
    <div className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 md:grid-cols-3 xl:grid-cols-6">{act.map(([n, en, hi, to, bad]) => <a key={en} href={'#/' + to} className="bg-white p-4 hover:bg-slate-50"><span className={`block text-3xl font-semibold tabular-nums ${n && bad ? 'text-red-700' : n ? 'text-ink' : 'text-slate-400'}`}>{n}</span><span className="block text-sm font-semibold">{en}</span><span className="text-xs text-slate-500">{hi}</span></a>)}</div>
    {empty && can(user, 'write') && <Empty><p className="mb-4">Nothing is pending. {admin ? "New office? Set the running numbers first, then enter today's first letter. (कुछ लंबित नहीं। नया कार्यालय हो तो पहले चालू क्रम संख्या दें)" : "Enter the next letter when it comes. (कुछ लंबित नहीं, अगला पत्र आने पर दर्ज करें)"}</p>{admin && <a className="btn mr-2" href="#/settings?tab=numbers">Set running numbers (क्रम संख्या)</a>}<a className="btn-main" href="#/inward?new=1">Enter a letter (पत्र दर्ज करें)</a></Empty>}
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-2">
      {data.due.length > 0 && <section className="card xl:col-span-2"><h2 className="mb-3 font-semibold">Due within 7 days or late (7 दिनों में देय / विलंबित)</h2><div className="relative overflow-x-auto"><table className="reg"><thead><tr><th>Diary no. (डायरी सं०)</th><th>Subject and sender (विषय एवं प्रेषक)</th><th>Kind (प्रकार)</th><th>Marked to (आवंटित)</th><th>Due (देय तिथि)</th></tr></thead><tbody>{data.due.map(x => <tr key={x.id}><td className="whitespace-nowrap"><a className="font-semibold text-ink-2 underline" href={`#/inward/${x.id}`}>{x.diary_no}/{x.year}</a></td><td>{x.subject}<br /><span className="text-slate-500">{x.sender}</span></td><td>{bi(KINDS[x.kind])}</td><td>{x.assignee || sec(x.section)?.en || x.section}</td><td><Due date={x.due_date} /></td></tr>)}</tbody></table></div></section>}
      {data.sections.length > 0 && <section className="card"><h2 className="mb-3 font-semibold">Pending by section (शाखावार लंबित)</h2><table className="reg"><thead><tr><th>Section (शाखा)</th><th className="text-right!">Pending (लंबित)</th><th className="text-right!">Late (विलंबित)</th><th>Oldest (सबसे पुराना)</th></tr></thead><tbody>{data.sections.map(s => <tr key={s.section}><td><a className="text-ink-2 underline" href={`#/inward?status=open&section=${encodeURIComponent(s.section)}`}>{sec(s.section) ? bi(sec(s.section)) : s.section}</a></td><td className="text-right tabular-nums">{s.open}</td><td className={`text-right tabular-nums ${s.overdue ? 'font-semibold text-red-700' : ''}`}>{s.overdue}</td><td>{daysBetween(s.oldest, today)} days (दिन)</td></tr>)}</tbody></table></section>}
      {data.replies.length > 0 && <section className="card"><h2 className="mb-3 font-semibold">Send a reminder (स्मार पत्र भेजें)</h2><ul className="divide-y divide-slate-200 text-sm">{data.replies.map(x => <li key={x.id} className="flex items-start justify-between gap-3 py-2"><span className="min-w-0"><a className="font-semibold text-ink-2 underline" href={`#/document/${x.id}`}>{x.letter_no}, {dmy(x.dispatch_date)}</a><br />{x.subject}<br /><span className="text-slate-500">{x.recipient}</span></span><span className="shrink-0 text-right"><Due date={x.reply_due} />{can(user, 'write') && <><br /><a className="text-ink-2 underline" href={`#/new?remind=${x.id}`}>Write reminder (स्मार)</a></>}</span></li>)}</ul></section>}
      {data.stuck.length > 0 && <section className="card"><h2 className="mb-3 font-semibold">Files at one desk for 7 days or more (7 दिनों से एक ही टेबल पर)</h2><ul className="divide-y divide-slate-200 text-sm">{data.stuck.map(f => <li key={f.id} className="flex justify-between gap-3 py-2"><span><a className="font-semibold text-ink-2 underline" href={`#/files/${f.id}`}>{f.file_no}</a> {f.subject}</span><span className="shrink-0 text-right">{f.holder}<br /><b className="text-amber-700">{daysBetween(f.held_since, today)} days (दिन)</b></span></li>)}</ul></section>}
      {c.review > 0 && <section className="card"><h2 className="font-semibold">Records due for review (समीक्षा योग्य अभिलेख)</h2><p className="mt-2 text-sm">{c.review} closed file(s) have completed their retention period. An officer must review them before weeding. (छँटाई से पूर्व पदाधिकारी की समीक्षा आवश्यक) <a className="text-ink-2 underline" href="#/files?review=1">See the list (सूची देखें)</a></p></section>}
    </div>
  </>;
}
