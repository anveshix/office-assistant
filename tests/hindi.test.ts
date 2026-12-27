import { describe, expect, it } from 'vitest';
import { amountPhrase, applyProof, devDigitsInProse, financialYear, formatDate, formatINR, krutiDevToUnicode as kd, looksLikeKrutiDev, numberToWords, PROOF_RULES, proofRegex, romanToHindi, todayISO } from '../src/lib/hindi';

describe('Kruti Dev → Unicode', () => {
  it.each([
    ['fgUnh', 'हिन्दी'], ['Hkkjr', 'भारत'], ["f'k{kk", 'शिक्षा'], ['dk;kZy;', 'कार्यालय'], ['egksn;', 'महोदय'],
    ['fo|ky;', 'विद्यालय'], ['i=kad', 'पत्रांक'], ['i=', 'पत्र'], ['izek.ki=', 'प्रमाणपत्र'], ['fnukad', 'दिनांक'], ['izfrfyfi', 'प्रतिलिपि'], ['fo"k;', 'विषय'],
    ['lwpukFkZ', 'सूचनार्थ'], ['LFkkukarj.k', 'स्थानांतरण'], ['deZpkjh', 'कर्मचारी'], ['dk;Zokgh', 'कार्यवाही'], ['Hkonh;', 'भवदीय'],
    ['ftyk f\'k{kk inkf/kdkjh', 'जिला शिक्षा पदाधिकारी'], ['vkns\'k', 'आदेश'], ['vko\';d', 'आवश्यक'], ['LohÑfr', 'स्वीकृति'], ['fdz;k', 'क्रिया'], ['fLFkfr', 'स्थिति'], ['vkSj', 'और'], ['ftl', 'जिस'], ['pkSd', 'चौक'],
  ])('%s → %s', (a, b) => expect(kd(a)).toBe(b));
  it('detects legacy text but not English or Unicode', () => {
    expect(looksLikeKrutiDev("ftyk f'k{kk inkf/kdkjh dk dk;kZy;")).toBe(true);
    expect(looksLikeKrutiDev('I am directed to refer to your letter dated 12.05.2026; please reply.')).toBe(false);
    expect(looksLikeKrutiDev('Yours faithfully,')).toBe(false);
    expect(looksLikeKrutiDev('जिला शिक्षा पदाधिकारी')).toBe(false);
  });
});

describe('amounts', () => {
  it('has 100 distinct Hindi number words', () => {
    const w = Array.from({ length: 100 }, (_, i) => numberToWords(i, 'hi'));
    expect(new Set(w).size).toBe(100);
    expect([w[37], w[49], w[59], w[69], w[79], w[89], w[99]]).toEqual(['सैंतीस', 'उनचास', 'उनसठ', 'उनहत्तर', 'उनासी', 'नवासी', 'निन्यानवे']);
  });
  it('uses lakh/crore grouping', () => {
    expect(formatINR(12345678)).toBe('1,23,45,678');
    expect(formatINR(999)).toBe('999');
    expect(amountPhrase(125000, 'hi')).toBe('₹1,25,000/- (रुपये एक लाख पच्चीस हज़ार मात्र)');
    expect(amountPhrase(10203.5, 'en')).toBe('₹10,203.50 (Rupees Ten Thousand Two Hundred Three and Fifty Paise only)');
    expect(numberToWords(1_500_00_00_000, 'en')).toBe('One Thousand Five Hundred Crore');
    expect(amountPhrase(0.999, 'en')).toBe('₹1/- (Rupees One only)');
  });
});

describe('dates', () => {
  it('financial year turns on 1 April', () => {
    expect(financialYear('2026-03-31')).toBe('2025-26');
    expect(financialYear('2026-04-01')).toBe('2026-27');
    expect(financialYear('2099-04-01')).toBe('2099-00');
  });
  it('formats', () => {
    expect(formatDate('2026-12-07', 'hi', 'long')).toBe('7 दिसंबर, 2026');
    expect(formatDate('2026-12-07', 'en')).toBe('07.12.2026');
    expect(todayISO(new Date(2026, 0, 5, 2))).toBe('2026-01-05');
  });
});

describe('typing and proofing', () => {
  it('keeps identifiers when switching numerals', () => expect(devDigitsInProse('पत्रांक DEO/12/2026 में 15 दिन')).toBe('पत्रांक DEO/12/2026 में १५ दिन'));
  it.each([['mahoday', 'महोदय'], ['karyalay', 'कार्यालय'], ['karna', 'करना'], ['ram', 'राम'], ['i', 'इ'], ['raam', 'राम'], ['kumar', 'कुमार'], ['kumaar', 'कुमार'], ['pustak', 'पुस्तक'], ['prasad', 'प्रसाद'], ['nagar', 'नगर']])('%s → %s', (a, b) => expect(romanToHindi(a)).toBe(b));
  it('never flags its own correction', () => {
    for (const r of PROOF_RULES) for (const q of PROOF_RULES) if (q.lang === r.lang) expect(proofRegex(q).test(r.good), `${q.bad} in ${r.good}`).toBe(false);
  });
  it('matches whole words, also before a danda', () => {
    const r = PROOF_RULES.find(x => x.bad === 'स्विकृत')!;
    expect(applyProof('स्विकृति', r)).toBe('स्विकृति');
    expect(applyProof('राशि स्विकृत।', r)).toBe('राशि स्वीकृत।');
  });
});
