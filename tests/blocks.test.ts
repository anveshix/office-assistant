import { describe, expect, it } from 'vitest';
import { blockHtml, buildBlocks, inline, paginate, parseBody, splitBlock, type Block } from '../src/studio/blocks';
import { DEFAULT_LAYOUT, DEFAULT_PAD, EMPTY_TEXT, type LetterDraft } from '../src/studio/model';

export const draft = (o: Partial<LetterDraft> = {}): LetterDraft => ({
  id: '1', templateId: 't', name: '', form: 'letter', mode: 'hi', padId: 'default', signatoryId: 'default', status: 'draft', number: '', fileNo: '', date: '2026-12-27',
  security: 'none', urgency: 'none', dispatchMode: '', layout: DEFAULT_LAYOUT, text: { hi: { ...EMPTY_TEXT }, en: { ...EMPTY_TEXT } }, signed: false, createdAt: '', updatedAt: '', ...o,
});
// 60 characters a line, 5 mm a line, 2 mm gap.
const h = (b: Block): number => (b.k === 'para' ? Math.max(1, Math.ceil(b.text.replace(/\*\*/g, '').length / 60)) * 5 + 2 : b.k === 'table' ? b.rows.length * 6 : b.k === 'sign' ? 35 : 7);
const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(' ');
const P = (text: string, keep = false): Block => ({ k: 'para', text, keep });

describe('body', () => {
  it('leaves para 1 unnumbered and numbers from 2', () => {
    expect(parseBody('एक\n\nदो\n\nतीन', 'from2', false).map(b => (b as any).num)).toEqual([undefined, '2.', '3.']);
    expect(parseBody('एक\n\nदो', 'from2', true).map(b => (b as any).num)).toEqual([undefined, '२.']);
  });
  it('does not number single, ~, or already-numbered paragraphs', () => {
    expect((parseBody('only', 'all', false)[0] as any).num).toBeUndefined();
    expect(parseBody('a\n\n2. b\n\n~c', 'from2', false).map(b => (b as any).num)).toEqual([undefined, undefined, undefined]);
  });
  it('parses tables with uneven rows', () => {
    const [t] = parseBody('| a | b |\n|---|---|\n| 1 |', 'none', false) as any;
    expect(t).toMatchObject({ head: true, rows: [['a', 'b'], ['1', '']] });
  });
});

describe('html safety', () => {
  const evil = '<img src=x onerror=alert(1)>"\'';
  it('escapes every field', () => {
    const t = Object.fromEntries(Object.keys(EMPTY_TEXT).map(k => [k, evil])) as any;
    const pad = { ...DEFAULT_PAD, officeHi: evil, color: 'red;}"><script>', logo: 'javascript:alert(1)' };
    const sg = { id: '', nameHi: evil, nameEn: '', desigHi: evil, desigEn: '', placeHi: evil, placeEn: '' };
    for (const form of ['letter', 'do', 'om', 'note', 'certificate', 'plain'] as const) {
      const html = buildBlocks(draft({ form, text: { hi: t, en: t }, number: evil, fileNo: evil }), 'hi', pad, sg, { sign: 'https://x/y.png' }).map(blockHtml).join('');
      expect(html).not.toMatch(/<img|<script|javascript:|https:/);
    }
  });
  it('formats bold and underline', () => expect(inline('a **b** __c__ <')).toBe('a <b>b</b> <u>c</u> &lt;'));
});

describe('pagination', () => {
  it('loses and repeats nothing', () => {
    for (const n of [10, 200, 900, 5000]) {
      const pages = paginate([P(words(n)), P(words(77)), P(words(n), true), { k: 'sign' } as Block], h, 150, 200);
      const text = pages.flat().filter(b => b.k === 'para').map(b => (b as any).text).join(' ').split(' ');
      expect(text.length).toBe(n * 2 + 77);
      pages.forEach((p, i) => expect(p.reduce((s, b) => s + h(b), 0)).toBeLessThanOrEqual((i ? 200 : 150) + 0.01));
      expect(pages.every(p => p.length)).toBe(true);
    }
  });
  it('never leaves the signature alone on a page', () => {
    for (let n = 50; n < 700; n += 7) {
      const pages = paginate([P(words(n)), P(words(60), true), { k: 'sign' } as Block], h, 150, 200);
      const last = pages[pages.length - 1];
      if (last.some(b => b.k === 'sign')) expect(last.some(b => b.k === 'para'), `n=${n}`).toBe(true);
    }
  });
  it('repeats table headings across pages', () => {
    const rows = [['H'], ...Array.from({ length: 80 }, (_, i) => [String(i)])];
    const pages = paginate([{ k: 'table', head: true, rows }], h, 150, 200) as any[][];
    expect(pages.length).toBeGreaterThan(2);
    pages.forEach(p => expect(p[0].rows[0]).toEqual(['H']));
    expect(pages.flatMap(p => p[0].rows.slice(1)).length).toBe(80);
  });
  it('keeps bold balanced across a split', () => {
    const r = splitBlock(P(`**${words(200)}**`), 40, h)!;
    for (const b of r) expect(((b as any).text.split('**').length - 1) % 2).toBe(0);
  });
  it('terminates when a block is taller than a page', () => expect(paginate([{ k: 'sign' } as Block, { k: 'sign' } as Block], h, 10, 10).length).toBe(2));
});
