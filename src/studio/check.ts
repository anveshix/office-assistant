import { applyProof, formatINR, looksLikeKrutiDev, numberToWords, PROOF_RULES, proofRegex, toLatinDigits, isDevanagari } from '../lib/hindi';
import { findPii, PII_LABEL } from '../lib/pii';
import { EMPTY_TEXT, FORMS, langsOf, lines, type Lang, type LetterDraft, type LetterPad, type LetterText, type Signatory } from './model';

export interface Issue {
  id: string; level: 'error' | 'warn' | 'info'; lang?: Lang; field?: keyof LetterText;
  msg: string; fix?: { label: string; apply: (s: string) => string };
}

const FIELD_HI: Record<keyof LetterText, string> = { title: 'शीर्षक (title)', sender: 'प्रेषक (from)', recipient: 'सेवा में (to)', subject: 'विषय (subject)', reference: 'प्रसंग (reference)', salutation: 'संबोधन (salutation)', body: 'मुख्य भाग (body)', close: 'समापन (close)', enclosures: 'संलग्नक (enclosures)', copyTo: 'प्रतिलिपि (copy to)' };
const PLACEHOLDER = /\[[^\]\n]{1,80}\]/g;
const LNAME = { hi: 'हिंदी (Hindi)', en: 'English' };

/** Which fields the chosen form actually prints: text hidden from the page is not checked. */
export function fieldsOf(d: LetterDraft): (keyof LetterText)[] {
  const f = FORMS[d.form];
  return (Object.keys(EMPTY_TEXT) as (keyof LetterText)[]).filter(k =>
    k === 'title' ? f.titled : k === 'sender' ? f.showSender : k === 'recipient' ? f.to !== 'none' : k === 'subject' ? f.showSubject : k === 'salutation' || k === 'close' ? f.salutation : true);
}

/** Amount written in figures and in words must agree, e.g. "₹1,25,000/- (रुपये … मात्र)". */
export function amountMismatches(s: string): { text: string; expected: string }[] {
  const out: { text: string; expected: string }[] = [];
  const norm = (w: string) => w.toLowerCase().normalize('NFC').replace(/हज\u093C?ार/g, 'हजार').replace(/[\s,\-–]+|and|एवं/g, '');
  for (const m of toLatinDigits(s).matchAll(/(?:₹|रु\.?|Rs\.?)\s*([\d,]+)(?:\.00)?\s*(?:\/-)?\s*\((?:रुपये|रुपए|Rupees)\s+([^)]+?)\s*(?:मात्र|only)?\s*\)/gi)) {
    const n = Number(m[1].replace(/,/g, ''));
    const lang = isDevanagari(m[2]) ? 'hi' : 'en';
    const w = numberToWords(n, lang);
    if (/पैसे|paise/i.test(m[2])) continue;
    if (norm(w) !== norm(m[2])) out.push({ text: `₹${formatINR(n)} ≠ “${m[2]}”`, expected: w });
  }
  return out;
}

export function checkDraft(d: LetterDraft, pad: LetterPad, sg?: Signatory): Issue[] {
  const out: Issue[] = [];
  const add = (i: Issue) => out.push(i);
  const f = FORMS[d.form];
  const fields = fieldsOf(d);
  for (const lang of langsOf(d.mode)) {
    const t: LetterText = d.text[lang];
    const need = (k: keyof LetterText) => { if (fields.includes(k) && !t[k].trim()) add({ id: `need-${lang}-${k}`, level: 'error', lang, field: k, msg: `${LNAME[lang]}: ${FIELD_HI[k]} रिक्त है (is empty)` }); };
    need('body');
    if (d.form !== 'plain') { need('subject'); need('salutation'); need('close'); need('title'); }
    if (f.to === 'top' || d.form === 'do') need('recipient');
    for (const k of fields) {
      const s = t[k];
      if (!s) continue;
      const ph = [...new Set(s.match(PLACEHOLDER) ?? [])];
      if (ph.length) add({ id: `ph-${lang}-${k}`, level: 'error', lang, field: k, msg: `${LNAME[lang]}: ${FIELD_HI[k]} में भरना शेष (fill in): ${ph.slice(0, 4).join(' ')}${ph.length > 4 ? ` +${ph.length - 4}` : ''}` });
      if (looksLikeKrutiDev(s)) add({ id: `kd-${lang}-${k}`, level: 'error', lang, field: k, msg: `${FIELD_HI[k]}: Kruti Dev में टाइप पाठ — यूनिकोड में बदलें (legacy-font text; use “Kruti Dev → Unicode”)` });
      for (const r of PROOF_RULES) if (r.lang === lang && proofRegex(r).test(s)) add({ id: `pf-${lang}-${k}-${r.bad}`, level: 'warn', lang, field: k, msg: `“${r.bad}” → “${r.good}” — ${r.why}`, fix: { label: 'सुधारें (Fix)', apply: x => applyProof(x, r) } });
      for (const a of amountMismatches(s)) add({ id: `amt-${lang}-${k}-${a.text}`, level: 'error', lang, field: k, msg: `अंक और शब्द में राशि भिन्न (figures and words differ): ${a.text}. सही: ${a.expected}` });
      for (const p of findPii(s)) if (p.kind !== 'EMAIL' && p.kind !== 'PHONE') add({ id: `pii-${lang}-${k}-${p.value}`, level: 'warn', lang, field: k, msg: `${PII_LABEL[p.kind]}: ${p.value} — पूरा छापना आवश्यक न हो तो अंतिम 4 अंक रखें (mask unless required)`, fix: { label: 'ढकें (Mask)', apply: x => x.split(p.value).join('X'.repeat(8) + p.value.replace(/[ -]/g, '').slice(-4)) } });
      if (/[०-९]/.test(s) && /[0-9]/.test(s.replace(/\S*[A-Za-z]\S*/g, ''))) add({ id: `num-${lang}-${k}`, level: 'info', lang, field: k, msg: `${FIELD_HI[k]}: दो अंक-पद्धतियाँ मिली हैं (mixed ० and 0 numerals)`, fix: { label: '0-9', apply: toLatinDigits } });
    }
    if (t.subject.length > 220) add({ id: `sublen-${lang}`, level: 'warn', lang, field: 'subject', msg: `विषय लंबा है (subject is long: ${t.subject.length} characters)` });
    const mentions = lang === 'hi' ? /संलग्न/ : /\benclos(ed|ure)|\bannex/i;
    if (fields.includes('enclosures') && mentions.test(t.body) && !lines(t.enclosures).length) add({ id: `encl-${lang}`, level: 'warn', lang, field: 'enclosures', msg: `${LNAME[lang]}: पाठ में संलग्नक का उल्लेख है, सूची रिक्त है (enclosure mentioned but not listed)` });
    if (d.form === 'note' && !/प्रस्तुत|submitted/i.test(t.body)) add({ id: `note-end-${lang}`, level: 'warn', lang, field: 'body', msg: 'टिप्पणी में “आदेशार्थ प्रस्तुत” नहीं है (no “submitted for orders” line)' });
    const nm = lang === 'hi' ? sg?.desigHi : sg?.desigEn;
    if (!nm) add({ id: `sg-${lang}`, level: 'error', lang, msg: `${LNAME[lang]}: हस्ताक्षरकर्ता का पदनाम रिक्त है (signatory designation missing)` });
    const office = pad.officeHi || pad.officeEn;
    if (pad.style !== 'none' && pad.style !== 'preprinted' && (!office || office === 'कार्यालय का नाम')) { if (!out.some(i => i.id === 'pad')) add({ id: 'pad', level: 'error', msg: 'लेटर पैड में कार्यालय का नाम भरें (set the office name in Letter pad)' }); }
  }
  if (d.mode === 'both') {
    const nums = (s: string) => ((toLatinDigits(s).match(/\d[\d,./-]*\d|\d/g) ?? []) as string[]).filter(x => x.length > 1).map(x => x.replace(/[,/.-]+$/, '')).sort().join(' ');
    if (d.text.hi.body && d.text.en.body && nums(d.text.hi.body) !== nums(d.text.en.body)) add({ id: 'xlang', level: 'warn', field: 'body', msg: 'हिंदी और अंग्रेज़ी पाठ के अंक/तिथियाँ मेल नहीं खातीं (figures or dates differ between the two versions)' });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) add({ id: 'date', level: 'error', msg: 'दिनांक भरें (enter the date)' });
  if (d.form === 'note' && !d.fileNo) add({ id: 'fileno', level: 'warn', msg: 'संचिका संख्या रिक्त है (file number is empty)' });
  const ly = d.layout;
  if (ly.left < 15 || ly.right < 10 || ly.top < 10 || ly.bottom < 18) add({ id: 'margin', level: 'warn', msg: 'हाशिया कम है: छपाई या नस्ती में पाठ कट सकता है (margins may clip when printed or filed)' });
  const rank = { error: 0, warn: 1, info: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}
