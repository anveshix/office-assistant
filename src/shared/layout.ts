import { FORMS } from './presets.ts';
import { TABLE_MARK, type DocBody, type OfficeSettings } from './types.ts';
import { AADHAAR, BLANK, dmy } from './util.ts';

/** One description of the page, used by the screen preview, print and the Word export. */
export type Block =
  | { k: 'p'; text: string; align?: 'center' | 'right' | 'justify'; bold?: boolean; underline?: boolean; indent?: 'first' | 'hang' | 'block'; size?: 'lg' | 'sm'; gap?: boolean; label?: string; keep?: boolean }
  | { k: 'lr'; left: string; right: string; gap?: boolean }
  | { k: 'table'; head: string[]; rows: string[][] }
  | { k: 'sign'; lines: string[]; side: 'left' | 'right' }
  | { k: 'rule' };

export interface LayoutContext { office: OfficeSettings; letterNo?: string | null; date?: string | null; fileNo?: string | null }

const L = {
  hi: { no: 'पत्रांक', memo: 'ज्ञापांक', date: 'दिनांक', from: 'प्रेषक,', to: 'सेवा में,', sub: 'विषय :- ', ref: 'प्रसंग :- ', encl: 'अनुलग्नक :- ', copy: 'प्रतिलिपि :- ', file: 'संचिका संख्या', phone: 'दूरभाष', email: 'ई-मेल' },
  en: { no: 'Letter No.', memo: 'Memo No.', date: 'Date', from: 'From,', to: 'To,', sub: 'Subject: ', ref: 'Reference: ', encl: 'Enclosure: ', copy: 'Copy forwarded to: ', file: 'File No.', phone: 'Phone', email: 'E-mail' },
};
const lines = (s: string) => s.split('\n').map(x => x.trim()).filter(Boolean);

/** Rows that hold only a serial number are left out of the letter. */
export const filledRows = (b: DocBody) => (b.table?.head.length ? b.table.rows.filter(r => r.some((x, i) => x.trim() && (i > 0 || !/^\d+$/.test(x.trim())))) : []);

export function layout(b: DocBody, c: LayoutContext): Block[] {
  const t = L[b.lang], o = c.office, g = b.lang, out: Block[] = [];
  const P = (text: string, x: Partial<Extract<Block, { k: 'p' }>> = {}) => { if (text.trim()) out.push({ k: 'p', text, ...x }); };
  const num = (label: string) => `${label} :- ${c.letterNo || '....................'}`;
  const date = `${t.date} :- ${c.date ? dmy(c.date) : '....................'}`;
  const list = (label: string, items: string[]) => items.filter(x => x.trim()).forEach((x, i, all) =>
    P(all.length > 1 ? `${i + 1}. ${x}` : x, { label: i ? '' : label, indent: 'hang', gap: !i }));
  const sign = (side: 'left' | 'right' = 'right') =>
    out.push({ k: 'sign', side, lines: [b.signName.trim() && `(${b.signName.trim()})`, ...lines(b.signDesig)].filter(Boolean) as string[] });

  // Letterhead
  if (o.govt[g]) P(o.govt[g], { align: 'center', bold: true });
  P(o.office[g], { align: 'center', bold: true, size: 'lg' });
  const contact = [o.address, o.phone && `${t.phone}: ${o.phone}`, o.email && `${t.email}: ${o.email}`].filter(Boolean).join(' | ');
  if (b.form !== 'note') P(contact, { align: 'center', size: 'sm' });
  out.push({ k: 'rule' });

  const isMemo = ['order', 'om', 'circular', 'notice', 'endorsement', 'minutes', 'certificate'].includes(b.form);
  if (b.form === 'note') out.push({ k: 'lr', left: `${t.file} :- ${c.fileNo || '....................'}`, right: c.date ? date : '' });
  else out.push({ k: 'lr', left: num(isMemo ? t.memo : t.no), right: date });

  const title = b.title.trim() || FORMS[b.form].title?.[g] || '';
  if (title) P(title, { align: 'center', bold: true, underline: true, size: 'lg', gap: true });

  const to = (head: string) => { P(head, { gap: true, keep: true }); lines(b.to).forEach(x => P(x, { indent: 'block' })); };
  if (b.form === 'letter') {
    P(t.from, { gap: true });
    lines(b.signDesig).forEach(x => P(x, { indent: 'block' }));
  }
  if (b.form === 'letter' || b.form === 'circular' || b.form === 'notice') { if (b.to.trim()) to(t.to); }
  if (b.subject.trim()) P(b.subject, { label: t.sub, bold: true, indent: 'hang', gap: true });
  list(t.ref, b.refs);
  if (b.form === 'letter' || b.form === 'do' || b.form === 'circular') P(b.salutation, { gap: true });

  const paras = b.paras.filter(p => p.trim());
  const rows = filledRows(b);
  const table = b.table && rows.length ? { head: b.table.head, rows } : null;
  const text = paras.filter(p => p.trim() !== TABLE_MARK);
  // Convention: the first paragraph carries no number, later ones are numbered from 2.
  const numbered = !['do', 'certificate', 'notice'].includes(b.form) && text.length > 1;
  let n = 0, placed = false;
  for (const p of paras) {
    if (p.trim() === TABLE_MARK) { if (table && !placed) { out.push({ k: 'table', ...table }); placed = true; } continue; }
    n++;
    p.split('\n').forEach((x, i) => P((i === 0 && numbered && n > 1 ? `${n}. ` : '') + x, { align: 'justify', indent: i ? 'block' : 'first', gap: i === 0 }));
  }
  if (table && !placed) out.push({ k: 'table', ...table });

  if (b.form === 'note') { P(b.close, { gap: true, keep: true }); sign('left'); return out; }
  if (['letter', 'do', 'circular'].includes(b.form)) P(b.close, { align: 'right', gap: true, keep: true });
  sign();
  if (['do', 'om', 'order'].includes(b.form) && b.to.trim()) to(b.form === 'do' ? '' : t.to);
  if (b.form === 'endorsement' && b.to.trim()) list(t.copy, lines(b.to));
  list(t.encl, b.enclosures);

  if (b.copyTo.some(x => x.trim()) && b.form !== 'endorsement') {
    if (b.form === 'letter' || b.form === 'circular') out.push({ k: 'lr', left: num(t.memo), right: date, gap: true });
    list(t.copy, b.copyTo);
    sign();
  }
  return out;
}

export const blanksIn = (b: DocBody) => {
  const all = [b.title, b.subject, b.to, b.salutation, b.close, b.signName, b.signDesig, ...b.refs, ...b.paras, ...b.enclosures, ...b.copyTo, ...(b.table ? [...b.table.head, ...b.table.rows.flat()] : [])].join('\n');
  return [...new Set([...all.matchAll(BLANK)].map(m => m[1]))];
};

export interface Finding { level: 'error' | 'warn'; hi: string; en: string }

/** Checks before issue. An error stops approval and dispatch; a warning only informs. */
export function checkDoc(b: DocBody): Finding[] {
  const f: Finding[] = [];
  const err = (en: string, hi: string) => f.push({ level: 'error', en, hi });
  const warn = (en: string, hi: string) => f.push({ level: 'warn', en, hi });
  const body = b.paras.join('\n');
  const all = [b.subject, body, b.to, ...b.refs, ...(b.table?.rows.flat() || [])].join('\n');
  if (!b.subject.trim()) err('Subject is empty', 'विषय रिक्त है');
  if (!b.paras.some(p => p.trim() && p.trim() !== TABLE_MARK)) err('The body has no text', 'मूल पाठ रिक्त है');
  if (['letter', 'do', 'endorsement'].includes(b.form) && !b.to.trim()) err('Recipient is missing', 'प्राप्तकर्ता अंकित नहीं है');
  if (!b.signDesig.trim()) err('Signatory designation is missing', 'हस्ताक्षरकर्ता का पदनाम रिक्त है');
  if (b.table && !filledRows(b).length) err('The table is empty', 'तालिका रिक्त है');
  const blanks = blanksIn(b);
  if (blanks.length) err(`Blanks to fill: ${blanks.slice(0, 4).join(', ')}${blanks.length > 4 ? ` and ${blanks.length - 4} more` : ''}`, `${blanks.length} रिक्त स्थान भरें`);
  if (AADHAAR.test(all)) warn('A 12-digit number looks like Aadhaar. Show only the last four digits', 'आधार संख्या के केवल अंतिम चार अंक लिखें');
  if (b.subject.trim().split(/\s+/).length > 30) warn('Subject is long. Keep it to one or two lines', 'विषय संक्षिप्त रखें');
  if (b.form === 'note' && !/प्रस्तुत|आदेशार्थ|submitted|orders/i.test(body + b.close)) warn('The note does not ask for an order', "टिप्पणी के अंत में 'आदेशार्थ प्रस्तुत' नहीं है");
  if (/संलग्न|enclosed|attached/i.test(body) && !b.enclosures.some(x => x.trim())) warn('The text mentions an enclosure, but none is listed', 'पाठ में संलग्नक का उल्लेख है, सूची रिक्त है');
  if (b.templateId === 'rti_reply' && !/19\s*\(1\)/.test(body)) warn('Tell the applicant about the first appeal under section 19(1)', 'धारा 19(1) के अंतर्गत प्रथम अपील की जानकारी दें');
  if (b.templateId === 'show_cause' && !/दिन|days|hours|घंटे|तक|by /i.test(body)) warn('Give a time limit for the reply', 'उत्तर की समय-सीमा अंकित करें');
  if (['order', 'circular'].includes(b.form) && !b.copyTo.some(x => x.trim())) warn('No copy is endorsed to anyone', 'प्रतिलिपि सूची रिक्त है');
  return f;
}
