/**
 * Every change to letters and registers, written once. Browser-only mode runs these inside one
 * IndexedDB transaction (office.ts); office mode runs them inside one SQLite transaction (server/office.ts).
 */
import { formatNumber, letterHash, nextSerial, periodOf, seriesOf, type DispatchEntry, type FileEntry, type ReceiptEntry } from './register';
import { checkDraft } from './check';
import { langsOf, type LetterDraft, type LetterPad, type Signatory } from './model';

export interface Colls { letters: LetterDraft; dispatch: DispatchEntry; receipts: ReceiptEntry; files: FileEntry; pads: LetterPad; signatories: Signatory }
export type Coll = keyof Colls;
export interface Tx {
  now: string;
  id(): string;
  list<K extends Coll>(c: K): Colls[K][];
  get<K extends Coll>(c: K, id: string): Colls[K] | undefined;
  put<K extends Coll>(c: K, item: Colls[K]): void;
  del(c: Coll, id: string): void;
  log(what: string): void;
}
export class Conflict extends Error { name = 'Conflict'; }

const must = <T,>(v: T | undefined, what: string): T => { if (v === undefined) throw new Error(`${what} नहीं मिला (not found)`); return v; };

/** `base` is the updatedAt this editor last saw; a different stored value means someone else saved in between. */
export function saveLetter(t: Tx, d: LetterDraft, base?: string): LetterDraft {
  const cur = t.get('letters', d.id);
  if (cur && cur.status !== 'draft') throw new Conflict('यह पत्र लॉक हो चुका है (this letter has been locked)');
  if (cur && cur.updatedAt !== base) throw new Conflict('इस पत्र को किसी और ने बदल दिया है (someone else has changed this letter)');
  if (!cur && base) throw new Conflict('यह पत्र हटाया जा चुका है (this letter was deleted)');
  const out: LetterDraft = { ...d, status: 'draft', signed: false, number: '', hash: undefined, frozen: undefined, approvedAt: undefined, issuedAt: undefined };
  t.put('letters', out);
  return out;
}

export function deleteLetter(t: Tx, id: string) {
  const cur = must(t.get('letters', id), 'पत्र');
  if (cur.status === 'issued') throw new Error('निर्गत पत्र हटाया नहीं जा सकता (an issued letter cannot be deleted)');
  t.del('letters', id);
  t.log(`DELETE-DRAFT ${id}`);
}

export function approve(t: Tx, d: LetterDraft, pad: LetterPad, sg: Signatory | undefined, signed: boolean): LetterDraft {
  if (t.get('letters', d.id)?.status === 'issued') throw new Error('यह पत्र पहले ही निर्गत है (already issued)');
  const bad = checkDraft(d, pad, sg).filter(i => i.level === 'error');
  if (bad.length) throw new Error(bad.slice(0, 3).map(i => i.msg).join('; '));
  const out: LetterDraft = { ...d, status: 'approved', signed, frozen: { pad, signatory: sg && { ...sg, art: undefined } }, approvedAt: t.now, updatedAt: t.now };
  t.put('letters', out);
  t.log(`${signed ? 'APPROVE+SIGN' : 'APPROVE'} ${d.id}`);
  return out;
}

export function reopen(t: Tx, id: string): LetterDraft {
  const cur = must(t.get('letters', id), 'पत्र');
  if (cur.status !== 'approved') throw new Error('केवल अनुमोदित पत्र खोला जा सकता है (only an approved letter can be reopened)');
  const out: LetterDraft = { ...cur, status: 'draft', signed: false, frozen: undefined, approvedAt: undefined, approvedBy: undefined, updatedAt: t.now };
  t.put('letters', out);
  t.log(`REOPEN ${id}`);
  return out;
}

function allocate(t: Tx, pad: LetterPad, date: string, fileNo: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('दिनांक भरें (enter the date)');
  const reg = t.list('dispatch');
  const period = periodOf(date, pad.serialReset);
  const series = seriesOf(pad);
  const serial = nextSerial(reg, period, series);
  const number = formatNumber(pad, serial, date, fileNo);
  if (reg.some(e => e.number === number)) throw new Error(`पत्रांक पहले से पंजी में है (number already in register): ${number}. Add {YEAR} or {FY} to the number pattern.`);
  return { period, series, serial, number };
}

/** Allocates the number, locks the letter and writes the register together. Cancelled numbers are never reused. */
export function issue(t: Tx, d: LetterDraft, pad: LetterPad, sg: Signatory | undefined): LetterDraft {
  const cur = t.get('letters', d.id);
  if (cur?.status === 'issued') throw new Error(`पहले ही निर्गत (already issued): ${cur.number}`);
  if (d.status !== 'approved') throw new Error('पहले अनुमोदन करें (approve the letter first)');
  if (d.form === 'note') throw new Error('टिप्पणी निर्गत नहीं होती (a note sheet is not issued)');
  const n = allocate(t, pad, d.date, d.fileNo);
  const frozenSg = sg && { ...sg, art: undefined };
  const out: LetterDraft = { ...d, number: n.number, status: 'issued', issuedAt: t.now, updatedAt: t.now, frozen: { pad, signatory: frozenSg } };
  out.hash = letterHash(out, pad, frozenSg);
  const x = d.text[langsOf(d.mode)[0]];
  t.put('letters', out);
  t.put('dispatch', {
    id: t.id(), ...n, date: d.date, to: x.recipient.split('\n').filter(Boolean).join(', ') || x.copyTo.split('\n')[0] || '—', subject: x.subject || x.title, fileNo: d.fileNo,
    mode: d.dispatchMode, enclosures: x.enclosures.split('\n').filter(s => s.trim()).length, letterId: d.id, hash: out.hash, remarks: '', createdAt: t.now,
    ...(d.security !== 'none' ? { secret: true } : {}),
  });
  t.log(`ISSUE ${n.number} ${out.hash.slice(0, 16)}`);
  return out;
}

export type NewDispatch = Pick<DispatchEntry, 'date' | 'to' | 'subject' | 'fileNo' | 'mode' | 'enclosures' | 'remarks'>;
export function addDispatch(t: Tx, r: NewDispatch, pad: LetterPad): DispatchEntry {
  const e: DispatchEntry = { ...r, id: t.id(), ...allocate(t, pad, r.date, r.fileNo), createdAt: t.now };
  t.put('dispatch', e);
  t.log(`DISPATCH ${e.number}`);
  return e;
}

export type NewReceipt = Omit<ReceiptEntry, 'id' | 'serial' | 'period' | 'createdAt' | 'disposedOn' | 'disposal' | 'cancelled'>;
export function addReceipt(t: Tx, r: NewReceipt): ReceiptEntry {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.receivedOn)) throw new Error('प्राप्ति तिथि भरें (enter the date received)');
  const period = r.receivedOn.slice(0, 4);
  const e: ReceiptEntry = { ...r, disposedOn: '', disposal: '', id: t.id(), period, serial: nextSerial(t.list('receipts'), period), createdAt: t.now };
  t.put('receipts', e);
  t.log(`RECEIPT ${e.serial}/${period}`);
  return e;
}

export function cancelEntry(t: Tx, kind: 'dispatch' | 'receipts', id: string, why: string) {
  if (!why.trim()) throw new Error('कारण लिखें (give a reason)');
  const e = must<DispatchEntry | ReceiptEntry>(t.get(kind, id), 'प्रविष्टि');
  if (e.cancelled) throw new Error('पहले ही रद्द है (already cancelled)');
  t.put(kind, { ...e, cancelled: why } as never);
  t.log(`CANCEL ${'number' in e ? e.number : `${e.serial}/${e.period}`}: ${why}`);
}

export function dispose(t: Tx, id: string, disposedOn: string, disposal: string) {
  const e = must(t.get('receipts', id), 'प्रविष्टि');
  if (e.cancelled || e.disposedOn) throw new Error('यह प्रविष्टि पहले ही बंद है (this entry is already closed)');
  t.put('receipts', { ...e, disposedOn, disposal });
  t.log(`DISPOSE ${e.serial}/${e.period}`);
}

export function saveFile(t: Tx, f: FileEntry) {
  if (!f.fileNo.trim()) throw new Error('संचिका संख्या भरें (enter the file number)');
  if (t.list('files').some(x => x.fileNo.trim() === f.fileNo.trim() && x.id !== f.id)) throw new Error('यह संचिका संख्या पहले से है (this file number already exists)');
  const old = t.get('files', f.id);
  t.put('files', { ...f, createdAt: old?.createdAt ?? t.now });
  t.log(`${old ? 'FILE-EDIT' : 'FILE-ADD'} ${f.fileNo}`);
}
