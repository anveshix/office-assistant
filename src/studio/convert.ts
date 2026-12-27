import type { AssociatedLetter, SavedFile } from '../types';
import { newId } from '../lib/id';
import { todayISO } from '../lib/hindi';
import { TEMPLATES, type LetterTemplate } from './templates';
import { DEFAULT_LAYOUT, EMPTY_TEXT, FORMS, MARGIN_PRESETS, type FormId, type Layout, type LetterDraft, type LetterPad, type LetterText, type Signatory } from './model';

export function newDraft(form: FormId, pad: LetterPad, sg: Signatory | undefined, layout: Layout = DEFAULT_LAYOUT): LetterDraft {
  const now = new Date().toISOString();
  const sender = (d?: string, p?: string, o?: string) => [d, p || o].filter(Boolean).join('\n');
  const m = MARGIN_PRESETS.note;
  return {
    id: newId(), templateId: '', name: '', form, mode: 'hi', padId: pad.id, signatoryId: sg?.id ?? '', status: 'draft', number: '', fileNo: '', date: todayISO(),
    security: 'none', urgency: 'none', dispatchMode: '', signed: false, createdAt: now, updatedAt: now,
    layout: { ...layout, numbering: FORMS[form].numbering, ...(form === 'note' ? { left: m.left, right: m.right, top: m.top, bottom: m.bottom } : {}) },
    text: {
      hi: { ...EMPTY_TEXT, sender: sender(sg?.desigHi, sg?.placeHi, pad.officeHi) },
      en: { ...EMPTY_TEXT, sender: sender(sg?.desigEn, sg?.placeEn, pad.officeEn) },
    },
  };
}

export function fromTemplate(t: LetterTemplate, pad: LetterPad, sg?: Signatory, layout?: Layout): LetterDraft {
  const d = newDraft(t.form, pad, sg, layout);
  return { ...d, templateId: t.id, name: t.hiName, text: { hi: { ...d.text.hi, ...t.hi }, en: { ...d.text.en, ...t.en } } };
}

const FORM_BY_TITLE: [RegExp, FormId][] = [[/ज्ञापन|memorandum/i, 'om'], [/आदेश|order|अधिसूचना|notification/i, 'order'], [/सूचना|परिपत्र|circular|notice/i, 'notice'], [/प्रमाण|certificate/i, 'certificate']];

export function fromGenerated(f: Omit<SavedFile, 'id'>, pad: LetterPad, sg?: Signatory, layout?: Layout): LetterDraft {
  const c = f.documentCategory === 'letter' ? f.letterContent : f.noteSheet;
  // Files saved by earlier versions hold a complete letter as one text; print them as they are.
  if (!f.parts) {
    const d = newDraft('plain', { ...pad }, sg, layout);
    return { ...d, name: f.subject, fileNo: f.fileNumber, text: { hi: { ...d.text.hi, subject: f.subject, body: c?.hindi ?? '' }, en: { ...d.text.en, subject: f.subject, body: c?.english ?? '' } } };
  }
  const title = `${f.parts.hi?.title ?? ''} ${f.parts.en?.title ?? ''}`.trim();
  const form: FormId = f.documentCategory === 'note_sheet' ? 'note' : f.parts.hi?.recipient?.trim() && !/आदेश|ज्ञापन|order|memorandum/i.test(title) ? 'letter' : FORM_BY_TITLE.find(([re]) => re.test(title))?.[1] ?? (title ? 'order' : 'letter');
  const d = newDraft(form, pad, sg, layout);
  const def = TEMPLATES[0];
  const side = (q: 'hi' | 'en', body: string): LetterText => {
    const p = f.parts![q] ?? {};
    return {
      ...d.text[q], salutation: def[q].salutation ?? '', close: def[q].close ?? '', body,
      title: p.title || (form === 'note' ? (q === 'hi' ? 'टिप्पणी' : 'NOTE') : ''), recipient: p.recipient ?? '', subject: p.subject || f.subject,
      reference: p.reference ?? '', enclosures: p.enclosures ?? '', copyTo: p.copyTo ?? '',
    };
  };
  return { ...d, name: f.subject, fileNo: f.fileNumber, text: { hi: side('hi', c?.hindi ?? ''), en: side('en', c?.english ?? '') } };
}

export function fromAssociated(l: AssociatedLetter, pad: LetterPad, sg?: Signatory, layout?: Layout): LetterDraft {
  const d = newDraft('letter', pad, sg, layout);
  const def = TEMPLATES[0];
  const side = (q: 'hi' | 'en', body: string): LetterText => ({ ...d.text[q], salutation: def[q].salutation!, close: def[q].close!, recipient: l.recipient, subject: l.subject, body, copyTo: l.copyTo.join('\n') });
  return { ...d, name: l.subject, text: { hi: side('hi', l.content.hindi), en: side('en', l.content.english) } };
}
