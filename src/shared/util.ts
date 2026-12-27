import type { Lang } from './types.ts';

/** Today's date in India, whatever the server's own time zone is. */
export const todayIST = (now = new Date()) => new Date(now.getTime() + 330 * 60000).toISOString().slice(0, 10);

export const isDate = (s: unknown): s is string => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !isNaN(+d) && d.toISOString().slice(0, 10) === s;
};
export const addDays = (iso: string, n: number) => {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
/** 2026-12-27 -> 27.12.2026 */
export const dmy = (iso?: string | null) => (isDate(iso) ? iso.split('-').reverse().join('.') : iso || '');

export const yearLabel = (iso: string, basis: 'calendar' | 'financial') => {
  const y = +iso.slice(0, 4);
  if (basis === 'calendar') return String(y);
  const start = +iso.slice(5, 7) >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
};

const HI = 'शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे'.split(' ');
const EN1 = 'Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen'.split(' ');
const EN10 = '  Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety'.split(' ');
const two = (n: number, l: Lang) => (l === 'hi' ? HI[n] : n < 20 ? EN1[n] : EN10[Math.floor(n / 10)] + (n % 10 ? '-' + EN1[n % 10] : ''));
const UNITS: [number, string, string][] = [[1e7, 'करोड़', 'Crore'], [1e5, 'लाख', 'Lakh'], [1000, 'हजार', 'Thousand'], [100, 'सौ', 'Hundred']];

/** Indian-system number words (करोड़, लाख ...). */
export function numberWords(n: number, l: Lang): string {
  if (n < 100) return two(n, l);
  const out: string[] = [];
  for (const [v, h, e] of UNITS) {
    const q = Math.floor(n / v);
    if (q) { out.push(numberWords(q, l) + ' ' + (l === 'hi' ? h : e)); n %= v; }
  }
  if (n) out.push(two(n, l));
  return out.join(' ');
}

/** "125000" -> "₹1,25,000/- (एक लाख पच्चीस हजार रुपये मात्र)". Unparseable text is returned unchanged. */
export function amountText(raw: string, l: Lang): string {
  const c = raw.replace(/[₹,\s]|\/-$/g, '');
  if (!/^\d{1,13}(\.\d{1,2})?$/.test(c)) return raw;
  const [r, p = ''] = c.split('.');
  const paise = +(p.padEnd(2, '0'));
  const fig = (+r).toLocaleString('en-IN');
  const w = numberWords(+r, l);
  if (l === 'hi') return `₹${fig}${paise ? '.' + String(paise).padStart(2, '0') : '/-'} (${w} रुपये${paise ? ' ' + two(paise, l) + ' पैसे' : ''} मात्र)`;
  return `₹${fig}${paise ? '.' + String(paise).padStart(2, '0') : '/-'} (Rupees ${w}${paise ? ' and ' + two(paise, l) + ' Paise' : ''} only)`;
}

export const BLANK = /\[\[([^\]]+)\]\]/g;
export const AADHAAR = /(?<!\d)[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}(?!\d)/;

/** Values that begin with = + - @ would run as formulas in Excel. */
export const csvCell = (v: unknown) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
};
