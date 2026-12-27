import { Fragment, useEffect, useRef, useState } from 'react';
import { layout, type Block, type LayoutContext } from './shared/layout.ts';
import type { DocBody } from './shared/types.ts';

const Marked = ({ s }: { s: string }) => <>{s.split(/(\[\[[^\]]+\]\])/).map((x, i) => x.startsWith('[[') ? <span key={i} className="blank">{x.slice(1, -1)}</span> : <Fragment key={i}>{x}</Fragment>)}</>;

function View({ b }: { b: Block }) {
  if (b.k === 'rule') return <hr style={{ border: 0, borderTop: '1.5px solid #000', margin: '2mm 0 3mm' }} />;
  if (b.k === 'lr') return <div className="keep" style={{ display: 'flex', justifyContent: 'space-between', gap: '5mm', fontWeight: 700, marginTop: b.gap ? '7mm' : 0 }}><span>{b.left}</span><span>{b.right}</span></div>;
  if (b.k === 'table') return <table><thead><tr>{b.head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{b.rows.map((r, i) => <tr key={i}>{b.head.map((_, j) => <td key={j} style={{ whiteSpace: 'pre-wrap' }}><Marked s={r[j] || ''} /></td>)}</tr>)}</tbody></table>;
  if (b.k === 'sign') return <div style={{ display: 'flex', justifyContent: b.side === 'right' ? 'flex-end' : 'flex-start', breakInside: 'avoid' }}><div style={{ textAlign: 'center', paddingTop: '14mm', maxWidth: '95mm', fontWeight: 700 }}>{b.lines.map((l, i) => <div key={i}><Marked s={l} /></div>)}</div></div>;
  const style: React.CSSProperties = { textAlign: b.align, fontWeight: b.bold && !b.label ? 700 : undefined, textDecoration: b.underline ? 'underline' : undefined, fontSize: b.size === 'lg' ? '14pt' : b.size === 'sm' ? '9.5pt' : undefined, marginTop: b.gap ? '3mm' : 0, textIndent: b.indent === 'first' ? '12mm' : undefined, paddingLeft: b.indent === 'block' ? '12mm' : undefined };
  if (b.indent === 'hang') return <div style={{ display: 'flex', marginTop: style.marginTop }}><b style={{ flex: '0 0 26mm' }}>{b.label}</b><p style={{ fontWeight: b.bold ? 700 : undefined, flex: 1 }}><Marked s={b.text} /></p></div>;
  return <p className={b.keep ? 'keep' : ''} style={style}><Marked s={b.text} /></p>;
}

export default function Paper({ body, ctx, draft }: { body: DocBody; ctx: LayoutContext; draft?: boolean }) {
  const box = useRef<HTMLDivElement>(null), [zoom, setZoom] = useState(1);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setZoom(Math.min(1, e.contentRect.width / 794)));
    o.observe(box.current!);
    return () => o.disconnect();
  }, []);
  return <div ref={box} className="w-full"><article lang={body.lang} className={`paper mx-auto shadow-md ${body.form === 'note' ? 'note' : ''}`} style={{ zoom }}>
    {draft && <div className="draft-mark" aria-hidden><span>{body.lang === 'hi' ? 'प्रारूप' : 'DRAFT'}</span></div>}
    {layout(body, ctx).map((b, i) => <View key={i} b={b} />)}
  </article></div>;
}
