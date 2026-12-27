import 'fake-indexeddb/auto';
import { beforeAll, describe, expect, it } from 'vitest';
import { TEMPLATES } from '../src/studio/templates';
import { amountMismatches, checkDraft } from '../src/studio/check';
import { buildBlocks } from '../src/studio/blocks';
import { DEFAULT_LAYOUT, DEFAULT_PAD, DEFAULT_SIGNATORY, EMPTY_TEXT, FORMS, type LetterDraft } from '../src/studio/model';
import { addDispatch, issueLetter } from '../src/studio/office';
import { appendAudit, formatNumber, letterHash, matches, nextSerial, toCsv, verifyAudit } from '../src/studio/register';
import { getItem, initStore } from '../src/lib/store';

const pad = { ...DEFAULT_PAD, officeHi: 'कार्यालय', officeCode: 'DEO', section: 'EST' };
const sg = { ...DEFAULT_SIGNATORY, desigHi: 'अधिकारी', desigEn: 'Officer', nameHi: 'क', nameEn: 'K' };
const mk = (o: Partial<LetterDraft> = {}): LetterDraft => ({
  id: 'x', templateId: '', name: '', form: 'letter', mode: 'hi', padId: '', signatoryId: '', status: 'draft', number: '', fileNo: '', date: '2026-12-27', security: 'none', urgency: 'none', dispatchMode: '',
  layout: DEFAULT_LAYOUT, text: { hi: { ...EMPTY_TEXT, recipient: 'प्राचार्य', subject: 'जाँच', salutation: 'महोदय,', body: 'पाठ।', close: 'भवदीय,' }, en: { ...EMPTY_TEXT } }, signed: false, createdAt: '', updatedAt: '', ...o,
});

describe('templates', () => {
  it('ids are unique and both languages have the same parts and tables', () => {
    expect(new Set(TEMPLATES.map(t => t.id)).size).toBe(TEMPLATES.length);
    for (const t of TEMPLATES) {
      expect(Object.keys(t.hi).sort(), t.id).toEqual(Object.keys(t.en).sort());
      const shape = (b: string) => b.split(/\n\n/).map(p => (p.startsWith('|') ? 'T' + p.split('\n').map(r => r.split('|').length).join() : 'P')).join(' ');
      expect(shape(t.hi.body!), t.id).toBe(shape(t.en.body!));
      expect(t.en.body, t.id).not.toMatch(/[\u0900-\u097F]/);
    }
  });
  it('cannot be approved unfilled, and pass proofing themselves', () => {
    for (const t of TEMPLATES) for (const mode of ['hi', 'en'] as const) {
      const issues = checkDraft(mk({ form: t.form, mode, text: { hi: { ...EMPTY_TEXT, ...t.hi }, en: { ...EMPTY_TEXT, ...t.en } } }), pad, sg);
      expect(issues.some(i => i.id.startsWith('ph-')), t.id).toBe(true);
      expect(issues.filter(i => i.id.startsWith('pf-') || i.id.startsWith('kd-') || i.id.startsWith('encl')), t.id + mode).toEqual([]);
      if (FORMS[t.form].titled) expect(t[mode].title, t.id).toBeTruthy();
    }
  });
});

describe('checker', () => {
  const ids = (d: LetterDraft) => checkDraft(d, pad, sg).map(i => i.id);
  it('passes a complete letter', () => expect(checkDraft(mk(), pad, sg)).toEqual([]));
  it('catches amount mismatch in both languages', () => {
    expect(amountMismatches('₹1,25,000/- (रुपये एक लाख पच्चीस हजार मात्र)')).toEqual([]);
    expect(amountMismatches('₹1,25,000/- (रुपये एक लाख पंद्रह हज़ार मात्र)')).toHaveLength(1);
    expect(amountMismatches('Rs. 5,000 (Rupees Five Thousand only)')).toEqual([]);
    expect(amountMismatches('Rs. 5,000 (Rupees Fifty Thousand only)')).toHaveLength(1);
  });
  it('flags legacy text, unlisted enclosure and language drift', () => {
    const base = mk().text.hi;
    expect(ids(mk({ text: { hi: { ...base, body: "ftyk f'k{kk inkf/kdkjh dk;kZy;" }, en: EMPTY_TEXT } }))).toContain('kd-hi-body');
    expect(ids(mk({ text: { hi: { ...base, body: 'सूची संलग्न है।' }, en: EMPTY_TEXT } }))).toContain('encl-hi');
    expect(ids(mk({ mode: 'both', text: { hi: { ...base, body: 'दिनांक १२.०५.२०२६ तक' }, en: { ...base, body: 'by 13.05.2026' } } }))).toContain('xlang');
    expect(ids(mk({ mode: 'both', text: { hi: { ...base, body: 'दिनांक १२.०५.२०२६ तक' }, en: { ...base, body: 'by 12.05.2026' } } }))).not.toContain('xlang');
  });
});

describe('form layout', () => {
  it('prints the signature again under the endorsement', () => {
    const d = mk(); d.text.hi.copyTo = 'क\nख';
    expect(buildBlocks(d, 'hi', pad, sg).filter(b => b.k === 'sign').length).toBe(2);
  });
  it('memorandum has no salutation or close and addressee is below', () => {
    const d = mk({ form: 'om' }); d.text.hi.title = 'ज्ञापन';
    const b = buildBlocks(d, 'hi', pad, sg);
    expect(JSON.stringify(b)).not.toMatch(/महोदय|भवदीय/);
    expect(b.findIndex(x => x.k === 'address')).toBeGreaterThan(b.findIndex(x => x.k === 'sign'));
  });
});

describe('register', () => {
  beforeAll(async () => { (globalThis as any).localStorage = { getItem: () => null }; await initStore(); });
  it('numbers by pattern and never reuses a cancelled serial', () => {
    expect(formatNumber(pad, 7, '2027-01-05', '')).toBe('DEO/EST/7/2027');
    expect(formatNumber({ ...pad, section: '', numberPattern: '{OFFICE}/{SECTION}/{SERIAL4}/{FY}' }, 7, '2027-01-05', '')).toBe('DEO/0007/2026-27');
    expect(formatNumber({ ...pad, numberPattern: 'X' }, 7, '2027-01-05', '')).toBe('X/7');
    expect(nextSerial([{ serial: 1, period: '2026' }, { serial: 2, period: '2026' }, { serial: 9, period: '2025' }], '2026')).toBe(3);
  });
  it('gives distinct numbers under simultaneous issue', async () => {
    const r = await Promise.all(Array.from({ length: 12 }, (_, i) => issueLetter(mk({ id: `L${i}`, status: 'approved' }), pad, sg, 'me')));
    expect(new Set(r.map(x => x.number)).size).toBe(12);
    expect(getItem<any[]>('dispatch', []).length).toBe(12);
    expect(verifyAudit(getItem<any[]>('audit', []))).toBe(-1);
    expect((await addDispatch({ date: '2026-12-28', to: '', subject: '', fileNo: '', mode: '', enclosures: 0, remarks: '' }, pad, 'me')).serial).toBe(13);
  });
  it('refuses unapproved and repeated issue', async () => {
    await expect(issueLetter(mk({ id: 'N' }), pad, sg, 'me')).rejects.toThrow(/approve/);
    await expect(issueLetter(mk({ id: 'L0', status: 'approved' }), pad, sg, 'me')).rejects.toThrow(/already issued/);
  });
  it('hash changes with any printed word', () => {
    const a = mk(); const b = mk({ text: { ...a.text, hi: { ...a.text.hi, body: 'पाठ' } } });
    expect(letterHash(a, pad, sg)).not.toBe(letterHash(b, pad, sg));
  });
  it('audit chain exposes edits and deletions', () => {
    let log = appendAudit([], 'a', '1'); log = appendAudit(log, 'a', '2'); log = appendAudit(log, 'a', '3');
    expect(verifyAudit(log)).toBe(-1);
    expect(verifyAudit(log.map((e, i) => (i === 1 ? { ...e, what: 'x' } : e)))).toBe(1);
    expect(verifyAudit([log[0], log[2]])).toBe(1);
  });
  it('csv neutralises formulas; search spans fields', () => {
    expect(toCsv(['a'], [['=HYPERLINK("x")'], ['a"b'], [5]])).toBe('\uFEFF"a"\r\n"\'=HYPERLINK(""x"")"\r\n"a""b"\r\n"5"');
    expect(matches('जाँच 2026', 'विभागीय जाँच', 'DEO/1/2026')).toBe(true);
    expect(matches('बजट', 'जाँच')).toBe(false);
  });
});
