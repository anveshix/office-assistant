/** Browser side of the AI. The Gemini key lives only on the server (server/gemini.ts). */
import type { FileTypeConfig, GeneratedNoteSheet, UserProfile } from '../types';
import { maskPii } from '../lib/pii';
import { getItem } from '../lib/store';
import { finalizeDocument } from '../utils/docValidator';

export interface Health { ai: boolean; codeRequired: boolean; server: boolean }
export async function health(): Promise<Health> {
  try {
    const r = await fetch('api/health');
    const j = await r.json();
    return { ai: !!j.ai, codeRequired: !!j.codeRequired, server: true };
  } catch {
    return { ai: false, codeRequired: false, server: false };
  }
}

async function call<T>(path: string, body: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-office-code': encodeURIComponent(getItem('office_code', '')) }, body: JSON.stringify(body) });
  } catch {
    throw new Error('No connection to the server. Letter Studio still works offline (सर्वर से संपर्क नहीं; पत्र स्टूडियो ऑफ़लाइन चलता है)');
  }
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error(j?.error ?? 'AI server is not running: start the app with “npm start” (AI सर्वर चालू नहीं है)');
  return j.result as T;
}

const restoreDeep = <T,>(v: T, f: (s: string) => string): T =>
  (typeof v === 'string' ? f(v) : Array.isArray(v) ? v.map(x => restoreDeep(x, f)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, restoreDeep(x, f)])) : v) as T;

export const analyzeDocumentFormat = (imageData: string) => call<string>('format', { imageData });
export const transcribeAudio = (audio: string, mimeType: string) => call<string>('transcribe', { audio, mimeType });
export async function chatWithAssistant(message: string, context: string) {
  // One pass over both, so the same identifier gets the same token in each.
  const m = maskPii(`${context}\u0000${message}`);
  const [c, q] = m.masked.split('\u0000');
  return m.restore(await call<string>('chat', { message: q, context: c }));
}

export async function assist(task: 'formal' | 'shorten' | 'proof' | 'toEnglish' | 'toHindi', text: string): Promise<string> {
  const m = maskPii(text);
  return m.restore(await call<string>('assist', { task, text: m.masked }));
}

export async function generateNoteSheet(
  prompt: string, imageData: string | null, fileTypeConfig: FileTypeConfig, userDetails: UserProfile,
  options: { learnedFormatContext?: string; pastExamples?: string; feedbackContext?: string; clerkDeskContext?: string } = {},
): Promise<GeneratedNoteSheet> {
  const m = maskPii(prompt);
  // Tokens in past examples are blanked: a copied one would restore to someone else's data.
  const raw = await call<Partial<GeneratedNoteSheet>>('generate', {
    prompt: m.masked, imageData, fileTypeConfig, userDetails, options: { ...options, pastExamples: maskPii(options.pastExamples ?? '').masked.replace(/⟦\w+⟧/g, '[…]') },
  });
  return finalizeDocument(restoreDeep(raw, m.restore), fileTypeConfig, userDetails);
}
