import { sha256 } from '../lib/sha256';
import { financialYear } from '../lib/hindi';
import { blockHtml, buildBlocks } from './blocks';
import { langsOf, type LetterDraft, type LetterPad, type Signatory } from './model';

export interface DispatchEntry {
  id: string; serial: number; period: string; series: string; number: string; date: string; to: string; subject: string; fileNo: string;
  mode: string; enclosures: number; letterId?: string; hash?: string; remarks: string; cancelled?: string; createdAt: string;
  /** The letter is classified: office mode hides its subject from staff who may not open it. */
  secret?: boolean;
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
