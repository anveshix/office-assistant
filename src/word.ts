import { AlignmentType, BorderStyle, Document, Packer, Paragraph, Table, TableCell, TableRow, TabStopType, TextRun, UnderlineType, WidthType, type IParagraphOptions } from 'docx';
import { layout, type LayoutContext } from './shared/layout.ts';
import type { DocBody } from './shared/types.ts';

const mm = (n: number) => Math.round(n * 56.693);
const WIDTH = mm(210 - 25 - 18);

export async function toWord(body: DocBody, ctx: LayoutContext): Promise<Blob> {
  const run = (text: string, o: { bold?: boolean; size?: number; underline?: boolean } = {}) => text.split('\n').map((t, i) => new TextRun({ text: t, break: i ? 1 : 0, bold: o.bold, boldComplexScript: o.bold, size: o.size, sizeComplexScript: o.size, underline: o.underline ? { type: UnderlineType.SINGLE } : undefined }));
  const P = (children: TextRun[], o: Partial<IParagraphOptions> = {}) => new Paragraph({ ...o, children });
  const out: (Paragraph | Table)[] = [];
  for (const b of layout(body, ctx)) {
    if (b.k === 'rule') out.push(P([], { border: { bottom: { style: BorderStyle.SINGLE, size: 8, space: 1, color: '000000' } }, spacing: { after: 120 } }));
    else if (b.k === 'lr') out.push(P([...run(b.left, { bold: true }), new TextRun({ text: '\t' }), ...run(b.right, { bold: true })], { tabStops: [{ type: TabStopType.RIGHT, position: WIDTH }], spacing: { before: b.gap ? 400 : 0 }, keepNext: true }));
    else if (b.k === 'table') {
      const w = Math.floor(WIDTH / b.head.length);
      const row = (cells: string[], bold = false) => new TableRow({ tableHeader: bold, cantSplit: true, children: b.head.map((_, j) => new TableCell({ width: { size: w, type: WidthType.DXA }, margins: { top: 40, bottom: 40, left: 90, right: 90 }, children: [P(run(cells[j] || '', { bold, size: 21 }))] })) });
      out.push(new Table({ width: { size: w * b.head.length, type: WidthType.DXA }, columnWidths: b.head.map(() => w), rows: [row(b.head, true), ...b.rows.map(r => row(r))] }), P([]));
    } else if (b.k === 'sign') {
      b.lines.forEach((l, i) => out.push(P(run(l, { bold: true }), { alignment: AlignmentType.CENTER, indent: b.side === 'right' ? { left: mm(75) } : { right: mm(75) }, spacing: { before: i ? 0 : 800 }, keepNext: i < b.lines.length - 1 })));
    } else {
      const size = b.size === 'lg' ? 28 : b.size === 'sm' ? 19 : undefined;
      const kids = b.indent === 'hang' ? [...run(b.label || '', { bold: true }), new TextRun({ text: '\t' }), ...run(b.text, { bold: b.bold })] : run(b.text, { bold: b.bold, size, underline: b.underline });
      out.push(P(kids, {
        alignment: b.align === 'center' ? AlignmentType.CENTER : b.align === 'right' ? AlignmentType.RIGHT : b.align === 'justify' ? AlignmentType.BOTH : undefined,
        indent: b.indent === 'first' ? { firstLine: mm(12) } : b.indent === 'block' ? { left: mm(12) } : b.indent === 'hang' ? { left: mm(28), hanging: mm(28) } : undefined,
        tabStops: b.indent === 'hang' ? [{ type: TabStopType.LEFT, position: mm(28) }] : undefined, spacing: { before: b.gap ? 160 : 0 }, keepNext: b.keep,
      }));
    }
  }
  const font = { ascii: 'Nirmala UI', hAnsi: 'Nirmala UI', cs: 'Nirmala UI', eastAsia: 'Nirmala UI' };
  return Packer.toBlob(new Document({
    title: body.subject, styles: { default: { document: { run: { font, size: 24, sizeComplexScript: 24, language: { value: body.lang === 'hi' ? 'hi-IN' : 'en-IN', bidirectional: 'hi-IN' } }, paragraph: { spacing: { line: 300 } } } } },
    sections: [{ properties: { page: { size: { width: mm(210), height: mm(297) }, margin: { top: mm(16), bottom: mm(18), left: mm(25), right: mm(18) } } }, children: out }],
  }));
}
