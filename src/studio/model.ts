import type { Sealed } from '../lib/vault';

export type Lang = 'hi' | 'en';
export type LangMode = Lang | 'both';
export type FormId = 'letter' | 'do' | 'om' | 'order' | 'notice' | 'note' | 'certificate' | 'plain';
export type Status = 'draft' | 'approved' | 'issued';

export interface LetterText {
  title: string;
  sender: string;
  recipient: string;
  subject: string;
  reference: string;
  salutation: string;
  /** Paragraphs separated by a blank line. **bold**, __underline__, and | table | rows |. */
  body: string;
  close: string;
  enclosures: string;
  copyTo: string;
}

export interface Layout {
  top: number; bottom: number; left: number; right: number; // mm
  fontHi: string; fontEn: string;
  size: number; // pt
  line: number;
  paraGap: number; // mm
  indent: number; // mm
  align: 'justify' | 'left';
  numbering: 'from2' | 'all' | 'none';
  devDigits: boolean;
  dateStyle: 'dot' | 'long';
  pageNumbers: boolean;
}

export interface LetterPad {
  id: string;
  name: string;
  style: 'center' | 'left' | 'split' | 'preprinted' | 'none';
  govHi: string; govEn: string;
  officeHi: string; officeEn: string;
  subHi: string; subEn: string;
  addrHi: string; addrEn: string;
  contact: string;
  footer: string;
  color: string;
  rule: 'double' | 'single' | 'thick' | 'none';
  logo?: string; logo2?: string;
  logoMm: number;
  /** Blank space left at the top of page 1 for pre-printed stationery. */
  preprintedMm: number;
  headerTop: number;
  officeCode: string;
  section: string;
  numberPattern: string;
  serialReset: 'calendar' | 'financial';
}

export interface Signatory {
  id: string;
  nameHi: string; nameEn: string;
  desigHi: string; desigEn: string;
  placeHi: string; placeEn: string;
  /** Encrypted {sign, seal} data-URLs. Never stored in clear. */
  art?: Sealed;
}

export interface LetterDraft {
  id: string;
  templateId: string;
  name: string;
  form: FormId;
  mode: LangMode;
  padId: string;
  signatoryId: string;
  status: Status;
  number: string;
  fileNo: string;
  date: string;
  security: 'none' | 'confidential' | 'secret';
  urgency: 'none' | 'immediate' | 'most_immediate';
  dispatchMode: string;
  layout: Layout;
  text: Record<Lang, LetterText>;
  /** Signature image was affixed at approval, for this signatory. */
  signed: boolean;
  approvedAt?: string;
  /** Office mode only, set by the server: login names of the drafter and the approver. */
  by?: string;
  approvedBy?: string;
  issuedAt?: string;
  hash?: string;
  /** Letterhead and signatory exactly as issued: later settings edits must not change an issued letter. */
  frozen?: { pad: LetterPad; signatory?: Signatory };
  createdAt: string;
  updatedAt: string;
}

export const HINDI_FONTS = [
  { id: 'Noto Serif Devanagari', label: 'Noto Serif Devanagari — औपचारिक (formal)', word: 'Kokila' },
  { id: 'Noto Sans Devanagari', label: 'Noto Sans Devanagari — स्पष्ट (clear)', word: 'Nirmala UI' },
  { id: 'Tiro Devanagari Hindi', label: 'Tiro Devanagari Hindi — पारंपरिक (classic)', word: 'Kokila' },
  { id: 'Mukta', label: 'Mukta — आधुनिक (modern)', word: 'Nirmala UI' },
  { id: 'Hind', label: 'Hind — सघन (compact)', word: 'Mangal' },
] as const;
export const ENGLISH_FONTS = [
  { id: 'Tinos', label: 'Tinos — Times New Roman metrics', word: 'Times New Roman' },
  { id: 'Arimo', label: 'Arimo — Arial metrics', word: 'Arial' },
] as const;

export const MARGIN_PRESETS: Record<string, { label: string; top: number; bottom: number; left: number; right: number }> = {
  filing: { label: 'Filing margin (नस्ती हाशिया) — left 38 mm / 1.5″', top: 20, bottom: 25, left: 38, right: 20 },
  standard: { label: 'Standard (मानक) — 25.4 mm / 1″ all sides', top: 25.4, bottom: 25.4, left: 25.4, right: 25.4 },
  compact: { label: 'One-page (सघन) — 20 mm', top: 15, bottom: 20, left: 20, right: 15 },
  note: { label: 'Note-sheet (टिप्पणी) — left 50 mm', top: 20, bottom: 25, left: 50, right: 15 },
};

export const DEFAULT_LAYOUT: Layout = {
  top: 20, bottom: 25, left: 38, right: 20, fontHi: 'Noto Serif Devanagari', fontEn: 'Tinos', size: 12, line: 1.5,
  paraGap: 2.5, indent: 12, align: 'justify', numbering: 'from2', devDigits: false, dateStyle: 'dot', pageNumbers: true,
};

export const DEFAULT_PAD: LetterPad = {
  id: 'default', name: 'मुख्य लेटर पैड (Main)', style: 'center',
  govHi: '', govEn: '', officeHi: 'कार्यालय का नाम', officeEn: 'Name of the Office', subHi: '', subEn: '', addrHi: '', addrEn: '',
  contact: '', footer: '', color: '#111827', rule: 'double', logoMm: 20, preprintedMm: 45, headerTop: 10,
  officeCode: 'OFFICE', section: '', numberPattern: '{OFFICE}/{SECTION}/{SERIAL}/{YEAR}', serialReset: 'calendar',
};
export const DEFAULT_SIGNATORY: Signatory = {
  id: 'default', nameHi: '', nameEn: '', desigHi: '', desigEn: '', placeHi: '', placeEn: '',
};

export const EMPTY_TEXT: LetterText = { title: '', sender: '', recipient: '', subject: '', reference: '', salutation: '', body: '', close: '', enclosures: '', copyTo: '' };

export interface FormSpec {
  name: string;
  showSender: boolean;
  /** 'below' = addressee printed bottom-left, after the signature. */
  to: 'top' | 'below' | 'none';
  showSubject: boolean;
  salutation: boolean;
  numbering: Layout['numbering'];
  titled: boolean;
}
export const FORMS: Record<FormId, FormSpec> = {
  letter: { name: 'सरकारी पत्र (Official letter)', showSender: true, to: 'top', showSubject: true, salutation: true, numbering: 'from2', titled: false },
  do: { name: 'अर्ध-सरकारी पत्र (Demi-official letter)', showSender: false, to: 'below', showSubject: false, salutation: true, numbering: 'from2', titled: false },
  om: { name: 'कार्यालय ज्ञापन (Office memorandum)', showSender: false, to: 'below', showSubject: true, salutation: false, numbering: 'from2', titled: true },
  order: { name: 'आदेश / अधिसूचना (Order / notification)', showSender: false, to: 'none', showSubject: true, salutation: false, numbering: 'from2', titled: true },
  notice: { name: 'सूचना / परिपत्र (Notice / circular)', showSender: false, to: 'below', showSubject: true, salutation: false, numbering: 'from2', titled: true },
  note: { name: 'टिप्पणी (Note sheet)', showSender: false, to: 'none', showSubject: true, salutation: false, numbering: 'from2', titled: true },
  certificate: { name: 'प्रमाण-पत्र (Certificate)', showSender: false, to: 'none', showSubject: false, salutation: false, numbering: 'none', titled: true },
  plain: { name: 'मुक्त प्रारूप (Free format)', showSender: false, to: 'none', showSubject: true, salutation: false, numbering: 'none', titled: true },
};

export const L = {
  hi: { no: 'पत्रांक', file: 'संचिका सं.', date: 'दिनांक', from: 'प्रेषक,', to: 'सेवा में,', sub: 'विषय', ref: 'प्रसंग', encl: 'संलग्नक', memo: 'ज्ञापांक', copy: 'प्रतिलिपि', page: 'पृष्ठ', memoNo: 'संख्या',
    confidential: 'गोपनीय', secret: 'गुप्त', immediate: 'तत्काल', most_immediate: 'अति तत्काल' },
  en: { no: 'Letter No.', file: 'File No.', date: 'Date', from: 'From,', to: 'To,', sub: 'Subject', ref: 'Reference', encl: 'Enclosure(s)', memo: 'Memo No.', copy: 'Copy to', page: 'Page', memoNo: 'No.',
    confidential: 'CONFIDENTIAL', secret: 'SECRET', immediate: 'IMMEDIATE', most_immediate: 'MOST IMMEDIATE' },
} as const;

export const lines = (s: string) => s.split('\n').map(x => x.trimEnd()).filter(x => x.trim());
export const langsOf = (m: LangMode): Lang[] => (m === 'both' ? ['hi', 'en'] : [m]);
