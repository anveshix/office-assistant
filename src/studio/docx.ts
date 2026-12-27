import { AlignmentType, BorderStyle, Document, Footer, Header, ImageRun, LineRuleType, Packer, PageNumber, Paragraph, SectionType, Table, TableCell, TableRow, TabStopType, TextRun, VerticalAlign, WidthType, type IRunOptions, type ISectionOptions } from 'docx';
import { ENGLISH_FONTS, HINDI_FONTS, L, langsOf, type Lang, type LetterDraft, type LetterPad, type Signatory } from './model';
import { buildBlocks, headLines, runs, safeColor, type Art, type Block } from './blocks';

const tw = (mm: number) => Math.round(mm * 56.6929);
const NOB = { style: BorderStyle.NONE, size: 0, color: 'auto' } as const;
const NOBORDERS = { top: NOB, bottom: NOB, left: NOB, right: NOB, insideHorizontal: NOB, insideVertical: NOB };

type Img = { type: 'png' | 'jpg'; data: Uint8Array; w: number; h: number };
/** Reads the pixel size from the file itself, so this also runs outside a browser. */
export function decodeImage(url?: string): Img | null {
  const m = /^data:image\/(png|jpeg);base64,(.+)$/.exec(url ?? '');
  if (!m) return null;
  const data = Uint8Array.from(atob(m[2]), c => c.charCodeAt(0));
  const v = new DataView(data.buffer);
  if (m[1] === 'png') return { type: 'png', data, w: v.getUint32(16), h: v.getUint32(20) };
  for (let i = 2; i + 9 < data.length;) {
    if (data[i] !== 0xff) return null;
    const k = data[i + 1];
    if (k >= 0xc0 && k <= 0xcf && k !== 0xc4 && k !== 0xc8 && k !== 0xcc) return { type: 'jpg', data, h: v.getUint16(i + 5), w: v.getUint16(i + 7) };
    i += 2 + v.getUint16(i + 2);
  }
  return null;
}
const imageRun = (url: string | undefined, hMm: number, maxW = 60): ImageRun[] => {
  const i = decodeImage(url);
  if (!i || !i.w || !i.h) return [];
  const k = Math.min(hMm / i.h, maxW / i.w);
  const px = (mm: number) => Math.round((mm / 25.4) * 96);
  return [new ImageRun({ type: i.type, data: i.data, transformation: { width: px(i.w * k), height: px(i.h * k) } })];
};

export function buildDocx(d: LetterDraft, pad: LetterPad, sg: Signatory | undefined, art: Art = {}): Document {
  const ly = d.layout;
  const font = {
    ascii: ENGLISH_FONTS.find(f => f.id === ly.fontEn)?.word ?? 'Times New Roman', hAnsi: ENGLISH_FONTS.find(f => f.id === ly.fontEn)?.word ?? 'Times New Roman',
    cs: HINDI_FONTS.find(f => f.id === ly.fontHi)?.word ?? 'Nirmala UI', eastAsia: 'Times New Roman',
  };
  const contentW = 210 - ly.left - ly.right;
  // Word shapes Devanagari from the complex-script (cs) font only when the run says so.
  const run = (text: string, o: IRunOptions = {}): TextRun[] => text.split('\n').flatMap((t, i) => (t || i ? [new TextRun({ font, text: t, ...(i ? { break: 1 } : {}), ...o })] : []));
  const rich = (s: string, o: IRunOptions = {}) => runs(s).flatMap(r => run(r.text, { ...o, ...(r.b ? { bold: true } : {}), ...(r.u ? { underline: {} } : {}) }));
  const line = { line: Math.round(ly.line * 240), lineRule: LineRuleType.AUTO };
  const gap = tw(ly.paraGap);
  const justify = ly.align === 'justify' ? AlignmentType.JUSTIFIED : AlignmentType.LEFT;

  const letterhead = (lang: Lang): (Paragraph | Table)[] => {
    if (pad.style === 'none') return [new Paragraph('')];
    if (pad.style === 'preprinted') return [new Paragraph({ spacing: { before: tw(Math.max(0, pad.preprintedMm - pad.headerTop)) }, children: [] })];
    const color = safeColor(pad.color).slice(1);
    const size = { gov: 24, office: 36, sub: 24, addr: 20 };
    const border = pad.rule === 'none' ? undefined : { bottom: { style: pad.rule === 'double' ? BorderStyle.DOUBLE : BorderStyle.SINGLE, size: pad.rule === 'thick' ? 18 : 8, color, space: 4 } };
    const t = (ls: { text: string; role: keyof typeof size }[], al: (typeof AlignmentType)[keyof typeof AlignmentType], scale = 1) =>
      ls.map(h => new Paragraph({ alignment: al, children: run(h.text, { size: Math.round(size[h.role] * scale), bold: h.role === 'office' || h.role === 'gov', color }) }));
    const contact = new Paragraph({ alignment: AlignmentType.CENTER, border, spacing: { after: 60 }, children: pad.contact ? run(pad.contact, { size: 18, color }) : [] });
    const cell = (children: Paragraph[], wMm: number) => new TableCell({ children: children.length ? children : [new Paragraph('')], width: { size: tw(wMm), type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER });
    const row = (cs: [Paragraph[], number][]) => new Table({ borders: NOBORDERS, width: { size: tw(contentW), type: WidthType.DXA }, columnWidths: cs.map(c => tw(c[1])), rows: [new TableRow({ children: cs.map(c => cell(...c)) })] });
    const logo = (u: string | undefined, al: (typeof AlignmentType)[keyof typeof AlignmentType]) => new Paragraph({ alignment: al, children: imageRun(u, pad.logoMm, pad.logoMm * 1.8) });
    if (pad.style === 'split') {
      const side = (q: 'Hi' | 'En') => (['gov', 'office', 'sub', 'addr'] as const).map(role => ({ role, text: String(pad[`${role}${q}`] ?? '') })).filter(x => x.text);
      const mid = pad.logo ? pad.logoMm * 1.3 : 4;
      return [row([[t(side('Hi'), AlignmentType.LEFT, 0.8), (contentW - mid) / 2], [[logo(pad.logo, AlignmentType.CENTER)], mid], [t(side('En'), AlignmentType.RIGHT, 0.8), (contentW - mid) / 2]]), contact];
    }
    if (pad.style === 'left') {
      const w = pad.logoMm * 1.3;
      const cs: [Paragraph[], number][] = [[[logo(pad.logo, AlignmentType.LEFT)], w], [t(headLines(pad, lang), AlignmentType.CENTER), contentW - w * 2], [[logo(pad.logo2, AlignmentType.RIGHT)], w]];
      return [row(cs), contact];
    }
    const pics = [...imageRun(pad.logo, pad.logoMm), ...imageRun(pad.logo2, pad.logoMm)];
    return [...(pics.length ? [new Paragraph({ alignment: AlignmentType.CENTER, children: pics })] : []), ...t(headLines(pad, lang), AlignmentType.CENTER), contact];
  };

  const render = (b: Block): (Paragraph | Table)[] => {
    const keepNext = !!b.keep;
    switch (b.k) {
      case 'letterhead': return [];
      case 'row': return [new Paragraph({ keepNext, tabStops: [{ type: TabStopType.RIGHT, position: tw(contentW) }], spacing: { after: gap, ...line }, children: [...run(b.left), ...(b.right ? [new TextRun({ font, text: '\t' }), ...run(b.right)] : [])] })];
      case 'title': return [new Paragraph({ keepNext, alignment: AlignmentType.CENTER, spacing: { before: gap, after: gap, ...line }, children: run(b.text, { bold: true, underline: {}, size: ly.size * 2 + 4 }) })];
      case 'address': return [new Paragraph({ keepNext: true, spacing: line, children: run(b.label) }), ...b.lines.map((x, i) => new Paragraph({ keepNext: i < b.lines.length - 1, indent: { left: tw(ly.indent) }, spacing: { ...line, after: i === b.lines.length - 1 ? gap : 0 }, children: rich(x) }))];
      case 'subject': return [new Paragraph({ keepNext, indent: { left: tw(b.label.length > 7 ? 24 : 18), hanging: tw(b.label.length > 7 ? 24 : 18) }, tabStops: [{ type: TabStopType.LEFT, position: tw(b.label.length > 7 ? 24 : 18) }], spacing: { ...line, after: gap }, children: [...run(`${b.label}:`, { bold: true }), new TextRun({ font, text: '\t' }), ...rich(b.text, { bold: true })] })];
      case 'para': return [new Paragraph({ keepNext, widowControl: true, alignment: b.flush || /\n/.test(b.text) ? AlignmentType.LEFT : justify, indent: b.flush || b.num ? undefined : { firstLine: tw(ly.indent) }, tabStops: [{ type: TabStopType.LEFT, position: tw(ly.indent) }], spacing: { ...line, after: gap }, children: [...(b.num ? [...run(b.num), new TextRun({ font, text: '\t' })] : []), ...rich(b.text)] })];
      case 'table': {
        const n = b.rows[0].length;
        const w = Math.floor(tw(contentW) / n);
        return [new Table({
          width: { size: w * n, type: WidthType.DXA }, columnWidths: Array(n).fill(w),
          rows: b.rows.map((r, i) => new TableRow({ tableHeader: b.head && !i, cantSplit: true, children: r.map(c => new TableCell({ width: { size: w, type: WidthType.DXA }, margins: { left: 80, right: 80, top: 30, bottom: 30 }, children: [new Paragraph({ children: rich(c, b.head && !i ? { bold: true } : {}) })] })) })),
        }), new Paragraph({ spacing: { after: gap, line: 120, lineRule: LineRuleType.EXACT }, children: [] })];
      }
      case 'item': return [...(b.label ? [new Paragraph({ keepNext: true, spacing: { before: gap }, children: run(`${b.label}:`, { bold: true }) })] : []), new Paragraph({ keepNext, indent: { left: tw(9), hanging: tw(9) }, tabStops: [{ type: TabStopType.LEFT, position: tw(9) }], spacing: { after: 40 }, children: [...run(b.num), new TextRun({ font, text: '\t' }), ...rich(b.text)] })];
      case 'rule': return [new Paragraph({ keepNext, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000', space: 1 } }, spacing: { after: gap }, children: [] })];
      case 'sign': {
        const left = tw(Math.max(0, contentW - 80));
        const p = (children: (TextRun | ImageRun)[], o: { after?: number; keep?: boolean; before?: number } = {}) => new Paragraph({ keepNext: o.keep ?? true, alignment: AlignmentType.CENTER, indent: { left }, spacing: { after: o.after ?? 0, before: o.before ?? 0 }, children });
        const ink = [...imageRun(b.img, 14, 45), ...imageRun(b.seal, 20, 25)];
        const who = [b.name && `(${b.name})`, b.desig, ...b.place.split('\n')].filter(Boolean);
        return [...(b.close ? [p(run(b.close))] : []), ink.length ? p(ink) : p([], { before: tw(14) }), ...who.map((x, i) => p(run(x), i === who.length - 1 ? { after: gap, keep: false } : {}))];
      }
    }
  };

  const tag = (lang: Lang) => [d.security !== 'none' && L[lang][d.security], d.urgency !== 'none' && L[lang][d.urgency]].filter(Boolean).join('  •  ');
  const langs = langsOf(d.mode);
  const sections: ISectionOptions[] = langs.map(lang => {
    const mark = [tag(lang), d.status === 'draft' ? 'प्रारूप / DRAFT — जारी नहीं (not issued)' : ''].filter(Boolean).join('  •  ');
    const top = mark ? [new Paragraph({ alignment: AlignmentType.CENTER, children: run(mark, { bold: true, size: 20 }) })] : [];
    const foot = () => new Footer({
      children: [
        ...(pad.footer && pad.style !== 'preprinted' ? [new Paragraph({ alignment: AlignmentType.CENTER, children: run(pad.footer, { size: 16 }) })] : []),
        ...(d.hash ? [new Paragraph({ alignment: AlignmentType.LEFT, children: run(`सत्यापन कोड (Verification): ${d.hash.slice(0, 16).toUpperCase()}`, { size: 14 }) })] : []),
        ...(ly.pageNumbers ? [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ font, size: 18, children: [`${L[lang].page} `, PageNumber.CURRENT, ...(langs.length === 1 ? [' / ', PageNumber.TOTAL_PAGES] : [])] })] })] : []),
      ],
    });
    return {
      properties: {
        type: SectionType.NEXT_PAGE, titlePage: true,
        page: { size: { width: tw(210), height: tw(297) }, pageNumbers: { start: 1 }, margin: { top: tw(ly.top), bottom: tw(ly.bottom), left: tw(ly.left), right: tw(ly.right), header: tw(pad.headerTop), footer: tw(7) } },
      },
      headers: { first: new Header({ children: [...top, ...letterhead(lang)] }), default: new Header({ children: top.length ? top : [new Paragraph('')] }) },
      footers: { first: foot(), default: foot() },
      children: buildBlocks(d, lang, pad, sg, art).flatMap(render),
    };
  });
  return new Document({
    creator: pad.officeEn || pad.officeHi, title: d.text[langs[0]].subject || d.text[langs[0]].title, description: '',
    styles: { default: { document: { run: { font, size: ly.size * 2, sizeComplexScript: ly.size * 2, language: { value: 'en-IN', bidirectional: 'hi-IN' } } } } },
    sections,
  });
}
export const docxBlob = (...a: Parameters<typeof buildDocx>) => Packer.toBlob(buildDocx(...a));
