import type { FileTypeConfig, GeneratedNoteSheet, UserProfile } from '../types';
import { formatDate, todayISO } from '../lib/hindi';

/**
 * Turns an AI response into a renderable document. Missing lists stay empty and a missing body
 * is an error: this app must never fill a gap with invented text such as "records verified".
 */
export function finalizeDocument(doc: Partial<GeneratedNoteSheet>, cfg: FileTypeConfig, user: UserProfile): GeneratedNoteSheet {
  const body = cfg.documentCategory === 'letter' ? doc.letterContent : doc.noteSheet;
  if (!body?.hindi?.trim() && !body?.english?.trim()) {
    throw new Error('AI returned no document text. Nothing was saved; try again (AI से पाठ प्राप्त नहीं हुआ, पुनः प्रयास करें)');
  }
  const text = { hindi: body.hindi ?? '', english: body.english ?? '' };
  const list = (v?: string[]) => (Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.trim()) : []);
  return {
    fileNumber: doc.fileNumber?.trim() ?? '',
    date: formatDate(todayISO(), 'hi'),
    subject: doc.subject?.trim() || cfg.name,
    documentCategory: cfg.documentCategory,
    ...(cfg.documentCategory === 'letter' ? { letterContent: text } : { noteSheet: text }),
    parts: doc.parts,
    policySources: (doc.policySources ?? []).filter(s => /^https?:\/\//.test(s?.uri)),
    associatedLetters: (doc.associatedLetters ?? []).filter(l => l?.content).map(l => ({ ...l, copyTo: list(l.copyTo) })),
    routing: list(doc.routing),
    timeline: doc.timeline ?? '',
    urgency: doc.urgency || cfg.priority,
    requiredDocuments: list(doc.requiredDocuments),
    policyReferences: list(doc.policyReferences),
    actionPoints: list(doc.actionPoints),
    estimatedSavings: doc.estimatedSavings ?? '',
    signatureBlock: { name: user.name, designation: user.role, digitalSignaturePlaceholder: false },
    smartSuggestions: list(doc.smartSuggestions),
  };
}
