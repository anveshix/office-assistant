import { Paperclip, Trash2 } from 'lucide-react';
import { api, qs, useLoad } from './api.ts';
import type { Attachment } from './shared/types.ts';
import { can, useAction, useOffice } from './ui.tsx';

export default function Scans({ kind, id }: { kind: 'inward' | 'documents' | 'files'; id: number }) {
  const { user } = useOffice(), { data, reload } = useLoad<Attachment[]>(`/${kind}/${id}/attachments`), a = useAction();
  return <div>
    <ul className="space-y-1 text-sm">{data?.map(x => <li key={x.id} className="flex items-center gap-2"><Paperclip size={14} className="shrink-0 text-slate-500" /><a className="min-w-0 truncate text-ink-2 underline" target="_blank" rel="noreferrer" href={`/api/attachments/${x.id}`}>{x.name}</a><span className="shrink-0 text-slate-500">{Math.ceil(x.size / 1024)} KB</span>
      {can(user, 'approve') && <button className="btn-icon ml-auto" aria-label={`Remove ${x.name} (हटाएँ)`} onClick={() => confirm(`Remove the scan "${x.name}"? This cannot be undone. (स्कैन हटाएँ?)`) && a.run(() => api('DELETE', `/attachments/${x.id}`).then(reload))}><Trash2 size={15} /></button>}</li>)}</ul>
    {data?.length === 0 && <p className="text-sm text-slate-500">No scan attached yet (कोई स्कैन संलग्न नहीं)</p>}
    {can(user, 'write') && <label className="btn mt-3">{a.busy ? 'Uploading (अपलोड हो रहा है)…' : 'Attach a scan (स्कैन जोड़ें)'}<input type="file" className="sr-only" disabled={a.busy} multiple accept="application/pdf,image/png,image/jpeg" onChange={e => {
      const files = [...(e.target.files || [])]; e.target.value = '';
      a.run(async () => { for (const f of files) { if (f.size > 15 * 1024 * 1024) throw new Error(`${f.name} is larger than 15 MB (15 MB से बड़ी)`); await api('POST', `/${kind}/${id}/attachments${qs({ name: f.name })}`, f); } reload(); });
    }} /></label>}
  </div>;
}
