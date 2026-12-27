import React, { useEffect, useId, useRef, useState } from 'react';

type Toast = { id: number; msg: string; bad?: boolean };
let push: (t: Toast) => void = () => {};
let n = 0;
export const toast = (msg: string, bad = false) => push({ id: ++n, msg, bad });
export const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function Toaster() {
  const [items, set] = useState<Toast[]>([]);
  push = t => { set(p => [...p.slice(-3), t]); setTimeout(() => set(p => p.filter(x => x.id !== t.id)), t.bad ? 9000 : 4000); };
  return (
    <div aria-live="polite" className="fixed bottom-4 left-4 z-[100] space-y-2 max-w-sm">
      {items.map(t => <div key={t.id} role={t.bad ? 'alert' : 'status'} className={`rounded-lg px-4 py-3 text-sm text-white shadow-lg ${t.bad ? 'bg-red-700' : 'bg-gray-900'}`}>{t.msg}</div>)}
    </div>
  );
}

export const inputCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:text-gray-600';

export function Field({ label, hint, children, className = '' }: { label: string; hint?: string; children: React.ReactElement<any>; className?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-xs font-semibold text-gray-700 mb-1">{label}</label>
      {React.cloneElement(children, { id, className: `${inputCls} ${children.props.className ?? ''}` })}
      {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
    </div>
  );
}

const tone = {
  primary: 'bg-blue-700 text-white hover:bg-blue-800 border-blue-700', good: 'bg-green-700 text-white hover:bg-green-800 border-green-700',
  plain: 'bg-white text-gray-800 hover:bg-gray-50 border-gray-300', danger: 'bg-white text-red-700 hover:bg-red-50 border-red-300',
};
export function Btn({ kind = 'plain', small, className = '', ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { kind?: keyof typeof tone; small?: boolean }) {
  return <button type="button" {...p} className={`inline-flex items-center justify-center gap-1.5 border rounded-lg font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50 disabled:cursor-not-allowed ${small ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-sm'} ${tone[kind]} ${className}`} />;
}

/** Native <dialog>: focus trap, Esc and focus restore come from the browser. */
export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={e => { e.preventDefault(); onClose(); }} className={`m-auto rounded-xl p-0 shadow-2xl backdrop:bg-black/40 w-[calc(100%-2rem)] ${wide ? 'max-w-4xl' : 'max-w-lg'}`}>
      <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200">
        <h2 className="font-bold text-gray-900">{title}</h2>
        <Btn small onClick={onClose}>बंद करें (Close)</Btn>
      </div>
      <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">{children}</div>
    </dialog>
  );
}

export function download(data: Blob | string, name: string, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(typeof data === 'string' ? new Blob([data], { type }) : data);
  const a = document.createElement('a');
  a.href = url;
  a.download = name.replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 120);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Re-encodes an upload to PNG: strips EXIF/location, refuses SVG scripts, limits the size. */
export async function readImage(file: File, maxPx: number, clearPaper = false): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('PNG, JPG या WebP चित्र चुनें (choose a PNG, JPG or WebP image)');
  const bmp = await createImageBitmap(file).catch(() => { throw new Error('चित्र पढ़ा नहीं जा सका (the image could not be read)'); });
  const k = Math.min(1, maxPx / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  const g = c.getContext('2d')!;
  g.drawImage(bmp, 0, 0, c.width, c.height);
  if (clearPaper) {
    const im = g.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < im.data.length; i += 4) {
      const lum = Math.min(im.data[i], im.data[i + 1], im.data[i + 2]);
      if (lum > 165) im.data[i + 3] = lum > 205 ? 0 : Math.round(im.data[i + 3] * (205 - lum) / 40);
    }
    g.putImageData(im, 0, 0);
  }
  return c.toDataURL('image/png');
}
