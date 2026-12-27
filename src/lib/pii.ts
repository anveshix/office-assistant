/** Personal-data detection and reversible masking, applied before anything leaves the device. */
const D = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
const P = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
const digits = (s: string) => s.replace(/[०-९]/g, d => String(d.charCodeAt(0) - 0x966)).replace(/\D/g, '');

export function isAadhaar(s: string): boolean {
  const n = digits(s);
  if (!/^[2-9]\d{11}$/.test(n)) return false;
  let c = 0;
  [...n].reverse().forEach((ch, i) => { c = D[c][P[i % 8][+ch]]; });
  return c === 0;
}

export type PiiKind = 'AADHAAR' | 'PAN' | 'PHONE' | 'EMAIL' | 'ACCOUNT' | 'IFSC';
export const PII_LABEL: Record<PiiKind, string> = {
  AADHAAR: 'Aadhaar no. (आधार संख्या)', PAN: 'PAN (पैन)', PHONE: 'Mobile no. (मोबाइल)', EMAIL: 'E-mail (ई-मेल)', ACCOUNT: 'Bank account no. (बैंक खाता)', IFSC: 'IFSC',
};
const N = '[0-9०-९]';
const RULES: [PiiKind, RegExp, ((s: string) => boolean)?][] = [
  ['EMAIL', /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g],
  ['PAN', /\b[A-Z]{3}[ABCFGHLJPT][A-Z]\d{4}[A-Z]\b/g],
  ['IFSC', /\b[A-Z]{4}0[A-Z0-9]{6}\b/g],
  ['AADHAAR', new RegExp(`(?<!${N})${N}{4}[ -]?${N}{4}[ -]?${N}{4}(?!${N})`, 'g'), isAadhaar],
  ['PHONE', new RegExp(`(?<!${N})(?:\\+?91[ -]?|0)?[6-9६-९]${N}{4}[ -]?${N}{5}(?!${N})`, 'g')],
  ['ACCOUNT', new RegExp(`(?:a\\/?c|account|खाता)[^0-9०-९\\n]{0,25}(${N}{9,18})(?!${N})`, 'gi')],
];

export interface PiiHit { kind: PiiKind; value: string }
export function findPii(text: string): PiiHit[] {
  const hits: PiiHit[] = [];
  for (const [kind, re, ok] of RULES) for (const m of text.matchAll(re)) {
    const value = m[1] ?? m[0];
    if ((!ok || ok(value)) && !hits.some(h => h.value === value)) hits.push({ kind, value });
  }
  return hits;
}

/** Replaces each identifier with a token such as ⟦PAN_1⟧; `restore` puts the originals back. */
export function maskPii(text: string) {
  const hits = findPii(text).sort((a, b) => b.value.length - a.value.length);
  const map: [string, string][] = hits.map((h, i) => [`⟦${h.kind}_${i + 1}⟧`, h.value]);
  let masked = text;
  for (const [tok, val] of map) masked = masked.split(val).join(tok);
  const restore = (s: string) => map.reduce((a, [tok, val]) => a.split(tok).join(val), s);
  return { masked, restore, count: hits.length };
}
export const redactAadhaar = (s: string) => 'XXXX XXXX ' + digits(s).slice(-4);
