/**
 * Rebuilds what a browser sent from known fields only. In office mode one person's data is shown on
 * another person's screen, so nothing of unknown shape, type or size may be stored.
 */
import { DEFAULT_LAYOUT, DEFAULT_PAD, EMPTY_TEXT, FORMS, HINDI_FONTS, ENGLISH_FONTS, type Layout, type LetterDraft, type LetterPad, type LetterText, type Signatory } from '../src/studio/model';
import type { DispatchEntry, FileEntry, ReceiptEntry } from '../src/studio/register';
import type { NewDispatch, NewReceipt } from '../src/studio/ops';
import type { Sealed } from '../src/lib/vault';

export class BadInput extends Error {}
type Any = Record<string, any>;
const obj = (v: unknown, name: string): Any => { if (!v || typeof v !== 'object' || Array.isArray(v)) throw new BadInput(`${name}: invalid`); return v as Any; };
export const text = (v: unknown, name: string, max = 2000): string => {
  if (v === undefined || v === null) return '';
  if (typeof v !== 'string') throw new BadInput(`${name} must be text`);
  if (v.length > max) throw new BadInput(`${name} is too long (बहुत लंबा है)`);
  return v;
};
export const id = (v: unknown): string => { if (typeof v !== 'string' || !/^[\w-]{1,64}$/.test(v)) throw new BadInput('Invalid id'); return v; };
const day = (v: unknown, name: string) => { const s = text(v, name, 10); if (s && !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new BadInput(`${name}: invalid date`); return s; };
const stamp = (v: unknown, name: string) => { const s = text(v, name, 40); if (s && !/^[\d:.TZ+-]+$/.test(s)) throw new BadInput(`${name}: invalid time`); return s; };
const num = (v: unknown, name: string, min: number, max: number): number => { if (typeof v !== 'number' || !Number.isFinite(v)) throw new BadInput(`${name} must be a number`); return Math.min(max, Math.max(min, v)); };
const pick = <T extends string>(v: unknown, all: readonly T[], name: string): T => { if (!all.includes(v as T)) throw new BadInput(`${name}: invalid choice`); return v as T; };
const image = (v: unknown, name: string): string | undefined => {
  if (!v) return undefined;
  const s = text(v, name, 3_000_000);
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s)) throw new BadInput(`${name}: PNG, JPG or WebP only`);
  return s;
};

function layout(v: unknown): Layout {
  const l = obj(v, 'layout');
  const n = (k: keyof Layout, min: number, max: number) => num(l[k] ?? DEFAULT_LAYOUT[k], k, min, max);
  return {
    top: n('top', 0, 120), bottom: n('bottom', 0, 120), left: n('left', 0, 90), right: n('right', 0, 90), size: n('size', 6, 30), line: n('line', 0.8, 4), paraGap: n('paraGap', 0, 30), indent: n('indent', 0, 60),
    fontHi: pick(l.fontHi, HINDI_FONTS.map(f => f.id), 'fontHi'), fontEn: pick(l.fontEn, ENGLISH_FONTS.map(f => f.id), 'fontEn'),
    align: pick(l.align, ['justify', 'left'], 'align'), numbering: pick(l.numbering, ['from2', 'all', 'none'], 'numbering'),
    dateStyle: pick(l.dateStyle, ['dot', 'long'], 'dateStyle'), devDigits: !!l.devDigits, pageNumbers: l.pageNumbers !== false,
  };
}
const letterText = (v: unknown): LetterText => { const t = obj(v, 'text'); return Object.fromEntries(Object.keys(EMPTY_TEXT).map(k => [k, text(t[k], k, k === 'body' ? 200_000 : 10_000)])) as unknown as LetterText; };

export function letter(v: unknown): LetterDraft {
  const d = obj(v, 'letter'), t = obj(d.text, 'text');
  return {
    id: id(d.id), templateId: text(d.templateId, 'templateId', 80), name: text(d.name, 'name', 500), form: pick(d.form, Object.keys(FORMS) as LetterDraft['form'][], 'form'), mode: pick(d.mode, ['hi', 'en', 'both'], 'mode'),
    padId: text(d.padId, 'padId', 64), signatoryId: text(d.signatoryId, 'signatoryId', 64), status: 'draft', number: '', fileNo: text(d.fileNo, 'fileNo', 200), date: day(d.date, 'date'),
    security: pick(d.security, ['none', 'confidential', 'secret'], 'security'), urgency: pick(d.urgency, ['none', 'immediate', 'most_immediate'], 'urgency'), dispatchMode: text(d.dispatchMode, 'dispatchMode', 200),
    layout: layout(d.layout), text: { hi: letterText(t.hi), en: letterText(t.en) }, signed: false, createdAt: stamp(d.createdAt, 'createdAt'), updatedAt: stamp(d.updatedAt, 'updatedAt'),
  };
}
/** A letter from another browser's store, with its approval or issue record. Administrators only. */
export function importedLetter(v: unknown): LetterDraft {
  const d = obj(v, 'letter'), out = letter(v);
  const status = pick(d.status, ['draft', 'approved', 'issued'], 'status');
  if (status === 'draft') return out;
  const f = obj(d.frozen, 'frozen');
  return {
    ...out, status, signed: !!d.signed, number: text(d.number, 'number', 300), hash: d.hash ? text(d.hash, 'hash', 64) : undefined, approvedAt: stamp(d.approvedAt, 'approvedAt') || undefined, issuedAt: stamp(d.issuedAt, 'issuedAt') || undefined,
    frozen: { pad: pad(f.pad), signatory: f.signatory ? { ...signatory(f.signatory), art: undefined } : undefined },
  };
}

export function pad(v: unknown): LetterPad {
  const p = obj(v, 'pad');
  const t = (k: keyof LetterPad) => text(p[k], k, 500);
  return {
    id: id(p.id), name: t('name'), style: pick(p.style, ['center', 'left', 'split', 'preprinted', 'none'], 'style'),
    govHi: t('govHi'), govEn: t('govEn'), officeHi: t('officeHi'), officeEn: t('officeEn'), subHi: t('subHi'), subEn: t('subEn'), addrHi: t('addrHi'), addrEn: t('addrEn'), contact: t('contact'), footer: t('footer'),
    color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : DEFAULT_PAD.color, rule: pick(p.rule, ['double', 'single', 'thick', 'none'], 'rule'), logo: image(p.logo, 'logo'), logo2: image(p.logo2, 'logo2'),
    logoMm: num(p.logoMm, 'logoMm', 5, 60), preprintedMm: num(p.preprintedMm, 'preprintedMm', 0, 150), headerTop: num(p.headerTop, 'headerTop', 0, 60),
    officeCode: t('officeCode'), section: t('section'), numberPattern: t('numberPattern'), serialReset: pick(p.serialReset, ['calendar', 'financial'], 'serialReset'),
  };
}

const sealed = (v: unknown): Sealed | undefined => {
  if (!v) return undefined;
  const s = obj(v, 'art');
  if (s.v !== 1) throw new BadInput('art: invalid');
  return { v: 1, iter: num(s.iter, 'iter', 100_000, 2_000_000), salt: text(s.salt, 'salt', 100), iv: text(s.iv, 'iv', 100), ct: text(s.ct, 'ct', 6_000_000) };
};
export function signatory(v: unknown): Signatory {
  const s = obj(v, 'signatory');
  const t = (k: keyof Signatory) => text(s[k], k, 500);
  return { id: id(s.id), nameHi: t('nameHi'), nameEn: t('nameEn'), desigHi: t('desigHi'), desigEn: t('desigEn'), placeHi: t('placeHi'), placeEn: t('placeEn'), art: sealed(s.art) };
}

export function newDispatch(v: unknown): NewDispatch {
  const e = obj(v, 'entry');
  return { date: day(e.date, 'date'), to: text(e.to, 'to'), subject: text(e.subject, 'subject'), fileNo: text(e.fileNo, 'fileNo', 200), mode: text(e.mode, 'mode', 200), enclosures: num(e.enclosures, 'enclosures', 0, 9999), remarks: text(e.remarks, 'remarks') };
}
export function newReceipt(v: unknown): NewReceipt {
  const e = obj(v, 'entry');
  return { receivedOn: day(e.receivedOn, 'receivedOn'), letterNo: text(e.letterNo, 'letterNo', 300), letterDate: day(e.letterDate, 'letterDate'), from: text(e.from, 'from'), subject: text(e.subject, 'subject'), markedTo: text(e.markedTo, 'markedTo'), fileNo: text(e.fileNo, 'fileNo', 200), dueOn: day(e.dueOn, 'dueOn'), remarks: text(e.remarks, 'remarks') };
}
const serial = (e: Any) => ({ id: id(e.id), serial: num(e.serial, 'serial', 1, 1e9), period: text(e.period, 'period', 20), createdAt: stamp(e.createdAt, 'createdAt'), ...(e.cancelled ? { cancelled: text(e.cancelled, 'cancelled') } : {}) });
export function importedDispatch(v: unknown): DispatchEntry {
  const e = obj(v, 'entry');
  return { ...newDispatch(v), ...serial(e), series: text(e.series, 'series', 1001), number: text(e.number, 'number', 300), ...(e.letterId ? { letterId: id(e.letterId), hash: text(e.hash, 'hash', 64) } : {}), ...(e.secret ? { secret: true } : {}) };
}
export function importedReceipt(v: unknown): ReceiptEntry {
  const e = obj(v, 'entry');
  return { ...newReceipt(v), ...serial(e), disposedOn: day(e.disposedOn, 'disposedOn'), disposal: text(e.disposal, 'disposal') };
}
export function file(v: unknown): FileEntry {
  const f = obj(v, 'file');
  const t = (k: keyof FileEntry) => text(f[k], k);
  return { id: id(f.id), fileNo: text(f.fileNo, 'fileNo', 200), title: t('title'), section: t('section'), head: t('head'), subHead: t('subHead'), keywords: t('keywords'), openedOn: day(f.openedOn, 'openedOn'), closedOn: day(f.closedOn, 'closedOn'), retention: t('retention'), reviewYear: t('reviewYear'), location: t('location'), notePages: t('notePages'), corrPages: t('corrPages'), remarks: t('remarks'), createdAt: stamp(f.createdAt, 'createdAt') };
}
