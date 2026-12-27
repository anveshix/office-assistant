import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { blockHtml, buildBlocks, paginate, type Art, type Block } from './blocks';
import { L, langsOf, type Lang, type Layout, type LetterDraft, type LetterPad, type Signatory } from './model';
import { shortCode } from './register';
import './letter.css';

const vars = (ly: Layout): React.CSSProperties => ({
  fontFamily: `'${ly.fontEn}','${ly.fontHi}','Nirmala UI','Mangal',serif`,
  '--fs': `${ly.size}pt`, '--lh': ly.line, '--gap': `${ly.paraGap}mm`, '--ind': `${ly.indent}mm`, '--al': ly.align,
} as React.CSSProperties);

const wrap = (b: Block) => `<div class="b">${blockHtml(b)}</div>`;

function layoutPages(blocks: Block[], ly: Layout, firstTop: number): Block[][] {
  const host = document.createElement('div');
  host.className = 'sheet';
  Object.assign(host.style, { position: 'absolute', visibility: 'hidden', left: '0', top: '0', width: `${210 - ly.left - ly.right}mm`, fontFamily: vars(ly).fontFamily });
  for (const [k, v] of Object.entries(vars(ly))) if (k.startsWith('--')) host.style.setProperty(k, String(v));
  const ruler = document.createElement('div');
  ruler.style.cssText = 'position:absolute;visibility:hidden;width:100mm;height:0';
  document.body.append(ruler, host);
  const px = ruler.getBoundingClientRect().width / 100;
  const memo = new Map<string, number>();
  const h = (b: Block) => {
    const html = wrap(b);
    let v = memo.get(html);
    if (v === undefined) { host.innerHTML = html; v = host.getBoundingClientRect().height / px; memo.set(html, v); }
    return v;
  };
  // Half a millimetre of slack absorbs rounding differences between screen and printer.
  const pages = paginate(blocks, h, 297 - firstTop - ly.bottom - 0.5, 297 - ly.top - ly.bottom - 0.5);
  ruler.remove(); host.remove();
  return pages;
}

export interface PagesProps { draft: LetterDraft; pad: LetterPad; sg?: Signatory; art?: Art; guides?: boolean; cancelled?: boolean; onCount?: (n: number) => void }

export default function Pages({ draft: d, pad, sg, art, guides, cancelled, onCount }: PagesProps) {
  const [fonts, setFonts] = useState(0);
  const [qr, setQr] = useState('');
  const { fontEn, fontHi } = d.layout;
  useEffect(() => {
    let live = true;
    Promise.all([400, 700].flatMap(w => [document.fonts.load(`${w} 12pt "${fontEn}"`, 'A₹'), document.fonts.load(`${w} 12pt "${fontHi}"`, 'अ')])).catch(() => {}).then(() => { if (live) setFonts(x => x + 1); });
    return () => { live = false; };
  }, [fontEn, fontHi]);
  useEffect(() => {
    let live = true;
    if (!d.hash) { setQr(''); return; }
    QRCode.toDataURL(`${d.number}|${d.date}|${shortCode(d.hash)}`, { margin: 0, width: 220, errorCorrectionLevel: 'M' }).then(u => { if (live) setQr(u); }).catch(() => {});
    return () => { live = false; };
  }, [d.hash, d.number, d.date]);

  const firstTop = pad.style === 'none' ? d.layout.top : pad.headerTop + (d.security !== 'none' || d.urgency !== 'none' ? 4 : 0);
  const docs = useMemo(
    () => langsOf(d.mode).map(lang => ({ lang, pages: layoutPages(buildBlocks(d, lang, pad, sg, art), d.layout, firstTop) })),
    [d, pad, sg, art, fonts, firstTop],
  );
  const total = docs.reduce((s, x) => s + x.pages.length, 0);
  useEffect(() => onCount?.(total), [total]);

  const ly = d.layout;
  const tag = (lang: Lang) => [d.security !== 'none' && L[lang][d.security], d.urgency !== 'none' && L[lang][d.urgency]].filter(Boolean).join('  •  ');
  const mark = cancelled ? 'रद्द / CANCELLED' : d.status === 'draft' ? 'प्रारूप / DRAFT' : '';
  return (
    <>
      {docs.flatMap(({ lang, pages }) => pages.map((bs, i) => {
        const top = i ? ly.top : firstTop;
        return (
          <div key={lang + i} lang={lang} className={`a4 sheet${guides ? ' guides' : ''}`} style={vars(ly)}>
            {tag(lang) && <div className="tag" style={{ top: '5mm' }}>{tag(lang)}</div>}
            <div className="content" style={{ top: `${top}mm`, left: `${ly.left}mm`, width: `${210 - ly.left - ly.right}mm`, height: `${297 - top - ly.bottom}mm` }} dangerouslySetInnerHTML={{ __html: bs.map(wrap).join('') }} />
            <div className="foot">
              {pad.style !== 'preprinted' && pad.style !== 'none' && pad.footer && <div>{pad.footer}</div>}
              {ly.pageNumbers && pages.length > 1 && <div>{L[lang].page} {i + 1} / {pages.length}</div>}
            </div>
            {qr && d.hash && i === pages.length - 1 && <div className="code"><img alt="" src={qr} />{shortCode(d.hash)}</div>}
            {mark && <div className="wm">{mark}</div>}
          </div>
        );
      }))}
    </>
  );
}

/** Prints the sheets inside `el`. The browser's own “Save as PDF” gives a PDF with selectable Hindi. */
export function printFrom(el: HTMLElement | null, title: string, selector = '.a4') {
  if (!el) return;
  document.getElementById('print-root')?.remove();
  const root = document.createElement('div');
  root.id = 'print-root';
  el.querySelectorAll(selector).forEach(p => root.append(p.cloneNode(true)));
  document.body.append(root);
  const old = document.title;
  document.title = title.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 100);
  const done = () => { root.remove(); document.title = old; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  window.print();
}
