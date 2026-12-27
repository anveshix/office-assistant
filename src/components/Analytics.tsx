import React from 'react';
import { SavedFile } from '../types';
import { useStored } from '../lib/store';
import { todayISO } from '../lib/hindi';
import { NONE, type DispatchEntry, type ReceiptEntry } from '../studio/register';

/** Counts taken from the registers. No estimated or assumed "time saved" figures. */
export default function Analytics({ savedFiles }: { savedFiles: SavedFile[] }) {
  const [dispatch] = useStored<DispatchEntry[]>('dispatch', NONE);
  const [receipts] = useStored<ReceiptEntry[]>('receipts', NONE);
  const today = todayISO();
  const sent = dispatch.filter(e => !e.cancelled), got = receipts.filter(e => !e.cancelled);
  const open = got.filter(e => !e.disposedOn);
  const late = open.filter(e => e.dueOn && e.dueOn < today);
  const done = got.filter(e => e.disposedOn);
  const days = done.map(e => Math.max(0, (Date.parse(e.disposedOn) - Date.parse(e.receivedOn)) / 86_400_000));
  const avg = days.length ? (days.reduce((a, b) => a + b, 0) / days.length).toFixed(1) : '—';
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(+today.slice(0, 4), +today.slice(5, 7) - 1 - i, 1); return todayISO(d).slice(0, 7); }).reverse();
  const top = (xs: string[]) => Object.entries(xs.filter(Boolean).reduce<Record<string, number>>((m, x) => ({ ...m, [x]: (m[x] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const stat = (n: number | string, l: string, bad = false) => <div className="bg-white rounded-xl border border-gray-200 p-5"><div className={`text-3xl font-bold tabular-nums ${bad ? 'text-red-700' : 'text-gray-900'}`}>{n}</div><div className="text-sm text-gray-700 mt-1">{l}</div></div>;
  const table = (title: string, head: string[], rows: (string | number)[][]) => (
    <section className="bg-white rounded-xl border border-gray-200 p-5"><h2 className="font-bold mb-3">{title}</h2>
      {rows.length ? <table className="w-full text-sm"><thead><tr className="text-left text-xs text-gray-600">{head.map(h => <th key={h} className="py-1 pr-3">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-gray-200">{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="py-1.5 pr-3 tabular-nums">{c}</td>)}</tr>)}</tbody></table> : <p className="text-sm text-gray-600">अभी डेटा नहीं है (no data yet).</p>}
    </section>);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {stat(sent.length, 'निर्गत पत्र (Letters issued)')}{stat(got.length, 'प्राप्त पत्र (Letters received)')}{stat(open.length, 'लंबित (Pending)')}{stat(late.length, 'देय तिथि पार (Overdue)', late.length > 0)}{stat(avg, 'औसत निष्पादन दिन (Average days to dispose)')}
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
        {table('पिछले 6 माह (Last 6 months)', ['माह (Month)', 'निर्गत (Issued)', 'प्राप्त (Received)', 'निष्पादित (Disposed)'], months.map(m => [`${m.slice(5)}/${m.slice(0, 4)}`, sent.filter(e => e.date.startsWith(m)).length, got.filter(e => e.receivedOn.startsWith(m)).length, done.filter(e => e.disposedOn.startsWith(m)).length]))}
        {table('किसके पास लंबित (Pending by desk)', ['अंकित (Marked to)', 'संख्या (Count)'], top(open.map(e => e.markedTo || 'अंकित नहीं (not marked)')))}
        {table('AI फ़ाइलें — विभागवार (AI files by department)', ['विभाग (Department)', 'संख्या (Count)'], top(savedFiles.map(f => f.department)))}
        {table('AI फ़ाइलें — स्थिति (AI files by status)', ['स्थिति (Status)', 'संख्या (Count)'], top(savedFiles.map(f => f.status)))}
      </div>
    </div>
  );
}
