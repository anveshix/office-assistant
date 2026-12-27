import { sha256 } from '../lib/sha256';
import { newId } from '../lib/id';
import { financialYear } from '../lib/hindi';
import { transact } from '../lib/store';
import { blockHtml, buildBlocks } from './blocks';
import { langsOf, type LetterDraft, type LetterPad, type Signatory } from './model';

export interface DispatchEntry {
  id: string; serial: number; period: string; series: string; number: string; date: string; to: string; subject: string; fileNo: string;
  mode: string; enclosures: number; letterId?: string; hash?: string; remarks: string; cancelled?: string; createdAt: string;
}
export interface ReceiptEntry {
  id: string; serial: number; period: string; receivedOn: string; letterNo: string; letterDate: string; from: string; subject: string;
  markedTo: string; fileNo: string; dueOn: string; disposedOn: string; disposal: string; remarks: string; cancelled?: string; createdAt: string;
}
export interface FileEntry {
  id: string; fileNo: string; title: string; section: string; head: string; subHead: string; keywords: string; openedOn: string; closedOn: string;
  retention: string; reviewYear: string; location: string; notePages: string; corrPages: string; remarks: string; createdAt: string;
}
export interface AuditEntry { at: string; who: string; what: string; prev: string; hash: string }

export const NONE: never[] = [];

/** Retention labels are editable text; confirm periods against your department's own schedule. */
export const RETENTION = ['स्थायी (Permanent)', '10 वर्ष (years)', '5 वर्ष (years)', '3 वर्ष (years)', '1 वर्ष (year)'];
export const DISPATCH_MODES = ['हस्त (By hand)', 'साधारण डाक (Ordinary post)', 'पंजीकृत/स्पीड पोस्ट (Registered/Speed post)', 'ई-मेल (E-mail)', 'e-Office', 'विशेष दूत (Special messenger)'];

export const periodOf = (iso: string, reset: LetterPad['serialReset']) => (reset === 'financial' ? financialYear(iso) : iso.slice(0, 4));
export const seriesOf = (p: LetterPad) => `${p.officeCode}|${p.section}`;

/** Cancelled numbers are never reused, so the register has no unexplained gap. */
export function nextSerial(reg: { serial: number; period: string; series?: string }[], period: string, series?: string): number {
  return reg.filter(e => e.period === period && (series === undefined || e.series === series)).reduce((m, e) => Math.max(m, e.serial), 0) + 1;
}

export function formatNumber(p: LetterPad, serial: number, date: string, fileNo: string): string {
  const v: Record<string, string> = { OFFICE: p.officeCode, SECTION: p.section, SERIAL: String(serial), SERIAL4: String(serial).padStart(4, '0'), YEAR: date.slice(0, 4), FY: financialYear(date), FILE: fileNo };
  const pattern = /\{SERIAL4?\}/.test(p.numberPattern) ? p.numberPattern : p.numberPattern + '/{SERIAL}';
  return pattern.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)).replace(/\/{2,}/g, '/').replace(/^\/|\/$/g, '');
}

/** Fingerprint of everything printed on the letter except signature images. */
export function letterHash(d: LetterDraft, pad: LetterPad, sg?: Signatory): string {
  const plainPad = { ...pad, logo: undefined, logo2: undefined };
  const html = langsOf(d.mode).map(l => buildBlocks(d, l, plainPad, sg).map(blockHtml).join('')).join('\f');
  return sha256(`${d.security}|${d.urgency}|${html}`);
}
export const shortCode = (h: string) => h.slice(0, 16).toUpperCase().match(/.{4}/g)!.join('-');

export function appendAudit(log: AuditEntry[] = [], who: string, what: string, at = new Date().toISOString()): AuditEntry[] {
  const prev = log.length ? log[log.length - 1].hash : '';
  return [...log, { at, who, what, prev, hash: sha256(`${prev}|${at}|${who}|${what}`) }];
}
/** Index of the first altered entry, or -1. Detects edits; it cannot stop someone rebuilding the whole log. */
export function verifyAudit(log: AuditEntry[]): number {
  return log.findIndex((e, i) => e.prev !== (i ? log[i - 1].hash : '') || e.hash !== sha256(`${e.prev}|${e.at}|${e.who}|${e.what}`));
}

export const audit = (who: string, what: string) =>
  transact(['audit'], v => ({ puts: { audit: appendAudit(v.audit, who, what) }, result: undefined }));

/** Allocates the number, locks the letter and writes the register in a single transaction. */
export function issueLetter(d: LetterDraft, pad: LetterPad, sg: Signatory | undefined, who: string): Promise<LetterDraft> {
  return transact(['dispatch', 'letters', 'audit'], v => {
    const reg: DispatchEntry[] = v.dispatch ?? [];
    const letters: LetterDraft[] = v.letters ?? [];
    const stored = letters.find(l => l.id === d.id);
    if (stored?.status === 'issued') throw new Error(`पहले ही निर्गत (already issued): ${stored.number}`);
    if (d.status !== 'approved') throw new Error('पहले अनुमोदन करें (approve the letter first)');
    const period = periodOf(d.date, pad.serialReset);
    const series = seriesOf(pad);
    const serial = nextSerial(reg, period, series);
    const number = formatNumber(pad, serial, d.date, d.fileNo);
    if (reg.some(e => e.number === number)) throw new Error(`पत्रांक पहले से पंजी में है (number already in register): ${number}. Add {YEAR} or {FY} to the number pattern.`);
    const now = new Date().toISOString();
    const frozenSg = sg && { ...sg, art: undefined };
    const out: LetterDraft = { ...d, number, status: 'issued', issuedAt: now, updatedAt: now, frozen: { pad, signatory: frozenSg } };
    out.hash = letterHash(out, pad, frozenSg);
    const t = d.text[langsOf(d.mode)[0]];
    const entry: DispatchEntry = {
      id: newId(), serial, period, series, number, date: d.date, to: t.recipient.split('\n').filter(Boolean).join(', ') || t.copyTo.split('\n')[0] || '—', subject: t.subject || t.title, fileNo: d.fileNo,
      mode: d.dispatchMode, enclosures: t.enclosures.split('\n').filter(x => x.trim()).length, letterId: d.id, hash: out.hash, remarks: '', createdAt: now,
    };
    return { puts: { dispatch: [...reg, entry], letters: [out, ...letters.filter(l => l.id !== d.id)], audit: appendAudit(v.audit, who, `ISSUE ${number} ${out.hash.slice(0, 16)}`, now) }, result: out };
  });
}

export function addReceipt(r: Omit<ReceiptEntry, 'id' | 'serial' | 'period' | 'createdAt'>, who: string): Promise<ReceiptEntry> {
  return transact(['receipts', 'audit'], v => {
    const reg: ReceiptEntry[] = v.receipts ?? [];
    const period = r.receivedOn.slice(0, 4);
    const e = { ...r, id: newId(), period, serial: nextSerial(reg, period), createdAt: new Date().toISOString() };
    return { puts: { receipts: [...reg, e], audit: appendAudit(v.audit, who, `RECEIPT ${e.serial}/${period}`) }, result: e };
  });
}

export function addDispatch(r: Pick<DispatchEntry, 'date' | 'to' | 'subject' | 'fileNo' | 'mode' | 'enclosures' | 'remarks'>, pad: LetterPad, who: string): Promise<DispatchEntry> {
  return transact(['dispatch', 'audit'], v => {
    const reg: DispatchEntry[] = v.dispatch ?? [];
    const period = periodOf(r.date, pad.serialReset);
    const series = seriesOf(pad);
    const serial = nextSerial(reg, period, series);
    const number = formatNumber(pad, serial, r.date, r.fileNo);
    if (reg.some(e => e.number === number)) throw new Error(`पत्रांक पहले से पंजी में है (number already in register): ${number}`);
    const e: DispatchEntry = { ...r, id: newId(), serial, period, series, number, createdAt: new Date().toISOString() };
    return { puts: { dispatch: [...reg, e], audit: appendAudit(v.audit, who, `DISPATCH ${number}`) }, result: e };
  });
}

/** CSV that Excel opens as Hindi (BOM) and cannot execute as a formula. */
export function toCsv(head: string[], rows: (string | number | undefined)[][]): string {
  const c = (v: string | number | undefined) => {
    let s = String(v ?? '');
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  return '\uFEFF' + [head, ...rows].map(r => r.map(c).join(',')).join('\r\n');
}

/** Case-insensitive, all-words search that treats decomposed and precomposed nukta letters alike. */
export function matches(q: string, ...hay: (string | undefined)[]): boolean {
  const n = (s: string) => s.normalize('NFC').toLowerCase();
  const h = n(hay.filter(Boolean).join(' '));
  return n(q).split(/\s+/).every(w => h.includes(w));
}
