import { devDigitsInProse, formatDate, isDevanagari } from '../lib/hindi';
import { FORMS, L, lines, type Lang, type LetterDraft, type LetterPad, type Signatory } from './model';

/** One document model drives the A4 preview, print/PDF and Word, so they cannot disagree. */
export type Block = { keep?: boolean } & (
  | { k: 'letterhead'; lang: Lang; pad: LetterPad }
  | { k: 'row'; left: string; right: string }
  | { k: 'title'; text: string }
  | { k: 'address'; label: string; lines: string[] }
  | { k: 'subject'; label: string; text: string }
  | { k: 'para'; text: string; num?: string; flush?: boolean; cont?: boolean }
  | { k: 'table'; rows: string[][]; head: boolean }
  | { k: 'item'; label?: string; num: string; text: string }
  | { k: 'sign'; close: string; name: string; desig: string; place: string; img?: string; seal?: string }
  | { k: 'rule' }
);

export interface Art { sign?: string; seal?: string }

const NUMBERED = /^\s*(?:[0-9०-९]{1,3}[.)]|\([0-9०-९a-zA-Zक-ह]{1,3}\))\s/;
const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());

export function parseBody(body: string, numbering: 'from2' | 'all' | 'none', dev: boolean): Block[] {
  const out: Block[] = [];
  const chunks = body.replace(/\r/g, '').split(/\n\s*\n/).map(c => c.replace(/^\n+|\s+$/g, '')).filter(c => c.trim());
  const prose = chunks.filter(c => !c.trim().startsWith('|')).length;
  let n = 0;
  for (const c of chunks) {
    if (c.trim().startsWith('|')) {
      const rows = c.split('\n').filter(l => l.trim().startsWith('|')).map(cells);
      const head = rows.length > 1 && rows[1].every(x => /^:?-{2,}:?$/.test(x));
      const data = head ? [rows[0], ...rows.slice(2)] : rows;
      const w = Math.max(...data.map(r => r.length));
      out.push({ k: 'table', head, rows: data.map(r => [...r, ...Array(w - r.length).fill('')]) });
      continue;
    }
    if (c.startsWith('~')) { out.push({ k: 'para', text: c.slice(1).trim(), flush: true }); continue; }
    n++;
    const auto = numbering !== 'none' && prose > 1 && !NUMBERED.test(c) && (numbering === 'all' || n > 1);
    const num = auto ? `${n}.` : undefined;
    out.push({ k: 'para', text: c, num: num && dev ? devDigitsInProse(num) : num });
  }
  return out;
}

export function buildBlocks(d: LetterDraft, lang: Lang, pad: LetterPad, sg: Signatory | undefined, art: Art = {}): Block[] {
  const t = d.text[lang];
  const f = FORMS[d.form];
  const l = L[lang];
  const dev = lang === 'hi' && d.layout.devDigits;
  const x = (s: string) => (dev ? devDigitsInProse(s) : s);
  const date = d.date ? x(formatDate(d.date, lang, d.layout.dateStyle)) : '..................';
  const number = d.number || '..............................';
  const b: Block[] = [];
  if (pad.style !== 'none') b.push({ k: 'letterhead', lang, pad });

  if (d.form === 'note') b.push({ k: 'row', left: `${l.file}: ${d.fileNo || '....................'}`, right: `${l.date}: ${date}` });
  else if (d.form !== 'plain' || d.number) {
    b.push({ k: 'row', left: `${d.form === 'letter' || d.form === 'do' ? l.no : l.memoNo}: ${number}`, right: `${l.date}: ${date}` });
    if (d.fileNo) b.push({ k: 'row', left: `${l.file}: ${d.fileNo}`, right: '' });
  }
  if (f.titled && t.title) b.push({ k: 'title', text: t.title, keep: true });
  if (f.showSender && t.sender) b.push({ k: 'address', label: l.from, lines: lines(x(t.sender)) });
  if (f.to === 'top' && t.recipient) b.push({ k: 'address', label: l.to, lines: lines(x(t.recipient)) });
  if (f.showSubject && t.subject) b.push({ k: 'subject', label: l.sub, text: x(t.subject), keep: true });
  if (t.reference) b.push({ k: 'subject', label: l.ref, text: x(t.reference), keep: true });
  if (f.salutation && t.salutation) b.push({ k: 'para', text: t.salutation, flush: true, keep: true });

  const body = parseBody(x(t.body), d.layout.numbering, dev);
  if (body.length) body[body.length - 1].keep = true;
  b.push(...body);

  const sign: Block = {
    k: 'sign', close: f.salutation ? t.close : '', img: art.sign, seal: art.seal,
    name: (lang === 'hi' ? sg?.nameHi : sg?.nameEn) ?? '', desig: (lang === 'hi' ? sg?.desigHi : sg?.desigEn) ?? '', place: (lang === 'hi' ? sg?.placeHi : sg?.placeEn) ?? '',
  };
  b.push(sign);
  if (f.to === 'below' && t.recipient) b.push({ k: 'address', label: l.to, lines: lines(x(t.recipient)) });

  const list = (label: string, items: string[]) => items.forEach((s, i) => {
    const own = /^\s*[0-9०-९]{1,2}[.)]\s*(.*)$/.exec(s);
    b.push({ k: 'item', label: i ? undefined : label, num: x(`${i + 1}.`), text: x(own ? own[1] : s.trim()), keep: i === 0 && items.length > 1 });
  });
  const encl = lines(t.enclosures);
  if (encl.length) list(l.encl, encl);
  const copies = lines(t.copyTo);
  if (copies.length) {
    b.push({ k: 'rule', keep: true });
    b.push({ k: 'row', left: `${l.memo}: ${number}`, right: `${l.date}: ${date}`, keep: true });
    list(l.copy, copies);
    b[b.length - 1].keep = true;
    b.push({ ...sign, close: '' });
  }
  return b;
}

// ─── HTML (every user string passes through esc) ────────────────────────────
export const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const safeImg = (u?: string) => (u && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(u) ? u : '');
export const safeColor = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#111827');

export interface Run { text: string; b?: boolean; u?: boolean }
export function runs(s: string): Run[] {
  const out: Run[] = [];
  const re = /\*\*([^*\n]+)\*\*|__([^_\n]+)__/g;
  let i = 0;
  for (let m; (m = re.exec(s));) {
    if (m.index > i) out.push({ text: s.slice(i, m.index) });
    out.push(m[1] ? { text: m[1], b: true } : { text: m[2], u: true });
    i = re.lastIndex;
  }
  if (i < s.length) out.push({ text: s.slice(i) });
  return out;
}
export const inline = (s: string) =>
  runs(s).map(r => { const e = esc(r.text).replace(/\n/g, '<br>'); return r.b ? `<b>${e}</b>` : r.u ? `<u>${e}</u>` : e; }).join('');

export interface HeadLine { text: string; role: 'gov' | 'office' | 'sub' | 'addr'; lang: Lang }
export function headLines(p: LetterPad, lang: Lang): HeadLine[] {
  const o: Lang = lang === 'hi' ? 'en' : 'hi';
  const g = (base: 'gov' | 'office' | 'sub' | 'addr', q: Lang) => ({ text: String(p[`${base}${q === 'hi' ? 'Hi' : 'En'}` as keyof LetterPad] ?? ''), role: base, lang: q });
  const own = (['gov', 'office', 'sub', 'addr'] as const).map(r => (g(r, lang).text ? g(r, lang) : g(r, o)));
  return own.filter(x => x.text);
}

function letterhead(p: LetterPad, lang: Lang): string {
  if (p.style === 'preprinted') return `<div style="height:${Math.max(0, p.preprintedMm - p.headerTop)}mm"></div>`;
  const img = (u?: string) => (safeImg(u) ? `<img alt="" src="${safeImg(u)}" style="height:${p.logoMm}mm;max-width:${p.logoMm * 1.8}mm">` : '');
  const col = safeColor(p.color);
  const text = (ls: HeadLine[]) => ls.map(h => `<div class="lh-${h.role}">${esc(h.text)}</div>`).join('');
  const contact = p.contact ? `<div class="lh-contact">${esc(p.contact)}</div>` : '';
  let core: string;
  if (p.style === 'split') {
    const only = (q: Lang) => (['gov', 'office', 'sub', 'addr'] as const).map(r => ({ role: r, lang: q, text: String(p[`${r}${q === 'hi' ? 'Hi' : 'En'}` as keyof LetterPad] ?? '') })).filter(h => h.text);
    core = `<div class="lh-split"><div>${text(only('hi'))}</div>${img(p.logo)}<div>${text(only('en'))}</div></div>${contact}`;
  } else if (p.style === 'left') {
    core = `<div class="lh-left">${img(p.logo)}<div class="lh-t">${text(headLines(p, lang))}${contact}</div>${img(p.logo2)}</div>`;
  } else {
    const logos = img(p.logo) + img(p.logo2);
    core = `${logos && `<div class="lh-logos">${logos}</div>`}<div class="lh-c">${text(headLines(p, lang))}${contact}</div>`;
  }
  return `<div class="lh lh-rule-${p.rule}" style="color:${col};border-color:${col}">${core}</div>`;
}

export function blockHtml(b: Block): string {
  switch (b.k) {
    case 'letterhead': return letterhead(b.pad, b.lang);
    case 'row': return `<div class="row"><span>${esc(b.left)}</span><span>${esc(b.right)}</span></div>`;
    case 'title': return `<div class="title">${esc(b.text)}</div>`;
    case 'address': return `<div class="addr"><div>${esc(b.label)}</div>${b.lines.map(x => `<div class="in">${inline(x)}</div>`).join('')}</div>`;
    case 'subject': return `<div class="subj"><span>${esc(b.label)}:&nbsp;</span><span>${inline(b.text)}</span></div>`;
    case 'para': return `<div class="para${b.flush || b.cont ? ' flush' : ''}">${b.num ? `<span class="num">${esc(b.num)}</span>` : ''}${inline(b.text)}</div>`;
    case 'table': return `<table>${b.rows.map((r, i) => `<tr>${r.map(c => (b.head && !i ? `<th>${inline(c)}</th>` : `<td>${inline(c)}</td>`)).join('')}</tr>`).join('')}</table>`;
    case 'item': return `<div class="item">${b.label ? `<div class="lab">${esc(b.label)}:</div>` : ''}<div class="it"><span>${esc(b.num)}</span><span>${inline(b.text)}</span></div></div>`;
    case 'rule': return '<div class="hr"></div>';
    case 'sign': return `<div class="sign"><div>${b.close ? `<div>${esc(b.close)}</div>` : ''}<div class="ink">${safeImg(b.seal) ? `<img alt="" class="seal" src="${b.seal}">` : ''}${safeImg(b.img) ? `<img alt="" class="sig" src="${b.img}">` : ''}</div>${b.name ? `<div>(${esc(b.name)})</div>` : ''}${b.desig ? `<div>${esc(b.desig)}</div>` : ''}${b.place ? lines(b.place).map(p => `<div>${esc(p)}</div>`).join('') : ''}</div></div>`;
  }
}

// ─── Pagination ─────────────────────────────────────────────────────────────
export type Measure = (b: Block) => number; // mm, including the gap after the block

/** Split so that `head` fits in `avail`; null when no useful split exists. */
export function splitBlock(b: Block, avail: number, h: Measure): [Block, Block] | null {
  if (b.k === 'table') {
    const first = b.head ? 1 : 0;
    let n = 0;
    for (let i = first + 1; i < b.rows.length; i++) if (h({ ...b, rows: b.rows.slice(0, i) }) <= avail) n = i; else break;
    return n ? [{ ...b, keep: false, rows: b.rows.slice(0, n) }, { ...b, rows: [...(b.head ? [b.rows[0]] : []), ...b.rows.slice(n)] }] : null;
  }
  if (b.k !== 'para') return null;
  const toks = b.text.split(/(\s+)/);
  const cut = (n: number): [string, string] => {
    let a = toks.slice(0, n).join('').trimEnd();
    let c = toks.slice(n).join('').trimStart();
    for (const m of ['**', '__']) if ((a.split(m).length - 1) % 2) { a += m; c = m + c; }
    return [a, c];
  };
  const head = (n: number): Block => ({ ...b, keep: false, text: cut(n)[0] });
  let lo = 0, hi = toks.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (h(head(mid)) <= avail) lo = mid; else hi = mid - 1; }
  if (lo < 1) return null;
  const line = h({ k: 'para', text: isDevanagari(b.text) ? 'क' : 'x', flush: true });
  const [a, c] = cut(lo);
  // No widows/orphans: at least two lines on each side (heights include one paragraph gap).
  if (h(head(lo)) < line * 1.6 || !c) return null;
  const tail: Block = { ...b, text: c, num: undefined, cont: true };
  if (h(tail) < line * 1.6) {
    const back = splitAtTail(b, h, line, cut);
    return back && h(back[0]) <= avail && h(back[0]) >= line * 1.6 ? back : null;
  }
  return [{ ...b, keep: false, text: a }, tail];
}
function splitAtTail(b: Extract<Block, { k: 'para' }>, h: Measure, line: number, cut: (n: number) => [string, string]): [Block, Block] | null {
  for (let n = b.text.split(/(\s+)/).length - 2; n > 0; n--) {
    const [a, c] = cut(n);
    const tail: Block = { ...b, text: c, num: undefined, cont: true };
    if (h(tail) >= line * 1.6) return [{ ...b, keep: false, text: a }, tail];
  }
  return null;
}

export function paginate(blocks: Block[], h: Measure, firstH: number, restH: number): Block[][] {
  const pages: Block[][] = [[]];
  let used = 0;
  const cap = () => (pages.length === 1 ? firstH : restH);
  const next = () => { pages.push([]); used = 0; };
  const put = (b: Block) => { pages[pages.length - 1].push(b); used += h(b); };
  const q = [...blocks];
  while (q.length) {
    // A chain is a run of blocks glued to what follows (subject→body, last para→signature).
    let end = 0;
    while (q[end].keep && end < q.length - 1) end++;
    const chain = q.slice(0, end + 1);
    const total = chain.reduce((s, b) => s + h(b), 0);
    if (used + total <= cap() + 0.01) { chain.forEach(put); q.splice(0, end + 1); continue; }

    // Doesn't fit: break inside the first splittable block of the chain.
    const i = chain.findIndex(b => b.k === 'para' && !b.flush || b.k === 'table');
    if (i >= 0) {
      const before = chain.slice(0, i).reduce((s, b) => s + h(b), 0);
      const own = h(chain[i]);
      const avail = cap() - used - before;
      const parts = avail > 0 ? splitBlock(chain[i], Math.min(avail, own - 0.5), h) : null;
      if (parts) {
        chain.slice(0, i).forEach(put); put(parts[0]);
        q.splice(0, i + 1, parts[1]);
        next(); continue;
      }
    }
    if (pages[pages.length - 1].length) { next(); continue; }
    // Alone on a fresh page and still too tall: place it rather than loop for ever.
    put(chain[0]); q.shift();
  }
  return pages;
}
