/** Offline Hindi/English office-language tools: numerals, amounts, dates, Kruti Dev, typing aid. */

export const isDevanagari = (s: string) => /[\u0900-\u097F]/.test(s);
export const toDevDigits = (s: string) => s.replace(/[0-9]/g, d => String.fromCharCode(0x966 + +d));
export const toLatinDigits = (s: string) => s.replace(/[०-९]/g, d => String(d.charCodeAt(0) - 0x966));

/** Devanagari numerals for prose, leaving identifiers (letter numbers, e-mails, URLs, GSTINs) alone. */
export const devDigitsInProse = (s: string) => s.replace(/\S+/g, t => (/[A-Za-z@]/.test(t) ? t : toDevDigits(t)));

const HI = ('शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस ' +
  'बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस ' +
  'चालीस इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ ' +
  'साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी ' +
  'अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे').split(' ');
const EN1 = 'Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen'.split(' ');
const EN10 = '  Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety'.split(' ');
const en99 = (n: number) => (n < 20 ? EN1[n] : EN10[Math.floor(n / 10)] + (n % 10 ? '-' + EN1[n % 10] : ''));

export function numberToWords(n: number, lang: 'hi' | 'en'): string {
  if (!Number.isSafeInteger(n) || n < 0) return '';
  const two = (x: number) => (lang === 'hi' ? HI[x] : en99(x));
  if (n === 0) return two(0);
  const U = lang === 'hi' ? ['करोड़', 'लाख', 'हज़ार', 'सौ'] : ['Crore', 'Lakh', 'Thousand', 'Hundred'];
  const out: string[] = [];
  const cr = Math.floor(n / 1e7);
  if (cr) out.push(numberToWords(cr, lang), U[0]);
  let r = n % 1e7;
  for (const [div, i] of [[1e5, 1], [1e3, 2], [100, 3]] as const) {
    const q = Math.floor(r / div);
    if (q) out.push(two(q), U[i]);
    r %= div;
  }
  if (r) out.push(two(r));
  return out.join(' ');
}

export function formatINR(n: number): string {
  const [i, p] = n.toFixed(2).split('.');
  const g = i.length > 3 ? i.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',') + ',' + i.slice(-3) : i;
  return p === '00' ? g : `${g}.${p}`;
}

/** "₹1,25,000/- (रुपये एक लाख पच्चीस हज़ार मात्र)" */
export function amountPhrase(n: number, lang: 'hi' | 'en'): string {
  if (!(n >= 0) || n > 1e13) return '';
  const paiseTotal = Math.round(n * 100);
  const r = Math.floor(paiseTotal / 100);
  const p = paiseTotal % 100;
  const num = `₹${formatINR(paiseTotal / 100)}${p ? '' : '/-'}`;
  return lang === 'hi'
    ? `${num} (रुपये ${numberToWords(r, 'hi')}${p ? ` एवं ${numberToWords(p, 'hi')} पैसे` : ''} मात्र)`
    : `${num} (Rupees ${numberToWords(r, 'en')}${p ? ` and ${numberToWords(p, 'en')} Paise` : ''} only)`;
}

const MON = {
  hi: 'जनवरी फ़रवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर'.split(' '),
  en: 'January February March April May June July August September October November December'.split(' '),
};
/** Local date, not UTC: toISOString() is a day behind before 05:30 IST. */
export function todayISO(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function formatDate(iso: string, lang: 'hi' | 'en', style: 'dot' | 'long' = 'dot'): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return style === 'dot' ? `${m[3]}.${m[2]}.${m[1]}` : `${+m[3]} ${MON[lang][+m[2] - 1]}, ${m[1]}`;
}
/** Indian financial year: 1 April – 31 March. */
export function financialYear(iso: string): string {
  const [y, m] = iso.split('-').map(Number);
  const s = m >= 4 ? y : y - 1;
  return `${s}-${String((s + 1) % 100).padStart(2, '0')}`;
}
export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return todayISO(new Date(y, m - 1, d + days));
}

// ─── Kruti Dev 010 → Unicode ────────────────────────────────────────────────
// Longest-match scan, so output is never re-read as input (the usual chained-replace bug).
const KD: Record<string, string> = {
  'ñ': '॰', ')Z': 'र्द्ध', '‘': '"', '’': '"', '“': "'", '”': "'",
  'å': '०', 'ƒ': '१', '„': '२', '…': '३', '†': '४', '‡': '५', 'ˆ': '६', '‰': '७', 'Š': '८', '‹': '९',
  '¶+': 'फ़्', 'd+': 'क़', '[+k': 'ख़', '[+': 'ख़्', 'x+': 'ग़', 'T+': 'ज़्', 't+': 'ज़', 'M+': 'ड़', '<+': 'ढ़', 'Q+': 'फ़', ';+': 'य़', 'j+': 'ऱ', 'u+': 'ऩ',
  'Ùk': 'त्त', 'Ù': 'त्त्', 'Dr': 'क्त', '–': 'दृ', '—': 'कृ', 'é': 'न्न', '™': 'न्न्', '=kk': 'त्रा',
  'à': 'ह्न', 'á': 'ह्य', 'â': 'हृ', 'ã': 'ह्म', 'ºz': 'ह्र', 'º': 'ह्', 'í': 'द्द', '{k': 'क्ष', '{': 'क्ष्', '=': 'त्र', '«': 'त्र्',
  'Nî': 'छ्य', 'Vî': 'ट्य', 'Bî': 'ठ्य', 'Mî': 'ड्य', '<î': 'ढ्य', '|': 'द्य', '|k': 'द्या', 'K': 'ज्ञ', '}': 'द्व',
  'J': 'श्र', 'Vª': 'ट्र', 'Mª': 'ड्र', '<ª': 'ढ्र', 'Nª': 'छ्र', 'Ø': 'क्र', 'Ý': 'फ्र', 'æ': 'द्र', 'ç': 'प्र', 'Á': 'प्र', 'xz': 'ग्र', '#': 'रु', ':': 'रू',
  'v‚': 'ऑ', 'vks': 'ओ', 'vkS': 'औ', 'vk': 'आ', 'v': 'अ', 'b±': 'ईं', 'Ã': 'ई', 'bZ': 'ई', 'b': 'इ', 'm': 'उ', 'Å': 'ऊ', ',s': 'ऐ', ',': 'ए', '_': 'ऋ',
  'ô': 'क्क', 'd': 'क', 'Dk': 'क', 'D': 'क्', '[k': 'ख', '[': 'ख्', 'x': 'ग', 'Xk': 'ग', 'X': 'ग्', 'Ä': 'घ', '?k': 'घ', '?': 'घ्', '³': 'ङ',
  'p': 'च', 'Pk': 'च', 'P': 'च्', 'N': 'छ', 't': 'ज', 'Tk': 'ज', 'T': 'ज्', '>': 'झ', '÷': 'झ्', '¥': 'ञ',
  'ê': 'ट्ट', 'ë': 'ट्ठ', 'V': 'ट', 'B': 'ठ', 'ì': 'ड्ड', 'ï': 'ड्ढ', 'M': 'ड', '<': 'ढ', '.k': 'ण', '.': 'ण्',
  'r': 'त', 'Rk': 'त', 'R': 'त्', 'Fk': 'थ', 'F': 'थ्', ')': 'द्ध', 'n': 'द', '/k': 'ध', 'èk': 'ध', '/': 'ध्', 'Ë': 'ध्', 'è': 'ध्', 'u': 'न', 'Uk': 'न', 'U': 'न्',
  'i': 'प', 'Ik': 'प', 'I': 'प्', 'Q': 'फ', '¶': 'फ्', 'c': 'ब', 'Ck': 'ब', 'C': 'ब्', 'Hk': 'भ', 'H': 'भ्', 'e': 'म', 'Ek': 'म', 'E': 'म्',
  ';': 'य', '¸': 'य्', 'j': 'र', 'y': 'ल', 'Yk': 'ल', 'Y': 'ल्', 'G': 'ळ', 'o': 'व', 'Ok': 'व', 'O': 'व्',
  "'k": 'श', "'": 'श्', '"k': 'ष', '"': 'ष्', 'l': 'स', 'Lk': 'स', 'L': 'स्', 'g': 'ह',
  'È': 'ीं', 'z': '्र', 'Ì': 'द्द', 'Í': 'ट्ट', 'Î': 'ट्ठ', 'Ï': 'ड्ड', 'Ñ': 'कृ', 'Ò': 'भ', 'Ó': '्य', 'Ô': 'ड्ढ', 'Ö': 'झ्', 'Ük': 'श', 'Ü': 'श्',
  '‚': 'ॉ', 'ks': 'ो', 'kS': 'ौ', 'k': 'ा', 'h': 'ी', 'q': 'ु', 'w': 'ू', '`': 'ृ', 's': 'े', 'S': 'ै', 'a': 'ं', '¡': 'ँ', '%': 'ः', 'W': 'ॅ', '•': 'ऽ', '·': 'ऽ',
  '~j': '्र', '~': '्', '\\': '?', '+': '़', '^': '‘', '*': '’', 'Þ': '“', 'ß': '”', '(': ';', '¼': '(', '½': ')', '¿': '{', 'À': '}', '¾': '=', 'A': '।', '-': '.', '&': '-', 'Œ': '॰', ']': ',', '@': '/',
};
const KDMAX = 3;

export function krutiDevToUnicode(src: string): string {
  let out = '';
  for (let i = 0; i < src.length;) {
    const ch = src[i];
    if (ch === 'f') { out += '\uE000'; i++; continue; }                  // ि typed before its consonant
    if (ch === 'Z' || ch === 'z' && src[i - 1] === 'Z') { out += '\uE001'; i++; continue; } // reph typed after
    if (ch === '±') { out += '\uE001ं'; i++; continue; }
    if (ch === 'Æ') { out += '\uE002'; i++; continue; }                  // reph + ि
    let hit = false;
    for (let n = KDMAX; n; n--) {
      const k = src.substr(i, n);
      if (k.length === n && Object.prototype.hasOwnProperty.call(KD, k)) { out += KD[k]; i += n; hit = true; break; }
    }
    if (!hit) out += src[i++];
  }
  const C = '[\\u0915-\\u0939\\u0958-\\u095F]\\u093C?';
  const cluster = `(?:${C}्)*${C}`;
  out = out
    .replace(new RegExp(`\uE002(${cluster})`, 'g'), 'र्$1ि')
    .replace(new RegExp(`\uE000(${cluster}(?:्[रय])*)`, 'g'), '$1ि')
    .replace(new RegExp(`(${cluster})([ािीुूृेैोौॉॅंँः]*)\uE001`, 'g'), 'र्$1$2')
    .replace(/[\uE000\uE002]/g, 'ि').replace(/\uE001/g, 'र्')
    .replace(/ाे/g, 'ो').replace(/ाै/g, 'ौ').replace(/अा/g, 'आ')
    .replace(/([ंँ])([ािीुूृेैोौॉ])/g, '$2$1')
    .replace(/्([ािीुूृेैोौ])/g, '$1');
  return out;
}

/** Text typed in a legacy (Kruti Dev) font shows up as Latin gibberish when the font is changed. */
export function looksLikeKrutiDev(s: string): boolean {
  if (isDevanagari(s) || s.length < 6) return false;
  const words = s.split(/\s+/).filter(w => w.length > 2);
  if (!words.length) return false;
  const odd = words.filter(w => /[a-z][;}{\]|=][a-zA-Z]|[a-z]Z|kS|ks[a-z]|[{=]k|\/k|\[k|'k|"k|vk|Hk|Fk|[ÙØç¼½æà]/.test(w)).length;
  return odd >= 2 && odd / words.length >= 0.4;
}

// ─── Roman → Hindi typing aid ───────────────────────────────────────────────
const WORDS: Record<string, string> = Object.fromEntries(`
karyalay कार्यालय|karyalaya कार्यालय|mahoday महोदय|mahodaya महोदया|mahodya महोदया|vishay विषय|prasang प्रसंग|sandarbh संदर्भ|patrank पत्रांक|gyapank ज्ञापांक|dinank दिनांक|
pratilipi प्रतिलिपि|bhavdiy भवदीय|bhavdiya भवदीया|preshak प्रेषक|preshit प्रेषित|sangrah संग्रह|sanlagn संलग्न|sanlagnak संलग्नक|soochnarth सूचनार्थ|suchnarth सूचनार्थ|suchna सूचना|soochna सूचना|
jila जिला|zila जिला|shiksha शिक्षा|shikshak शिक्षक|padadhikari पदाधिकारी|adhikari अधिकारी|adhikshak अधीक्षक|nideshak निदेशक|sachiv सचिव|sarkar सरकार|sarkari सरकारी|vibhag विभाग|vibhagiy विभागीय|
vidyalay विद्यालय|vidyalaya विद्यालय|pradhanadhyapak प्रधानाध्यापक|chhatra छात्र|chhatr छात्र|chatra छात्र|prakhand प्रखंड|anchal अंचल|upayukt उपायुक्त|uparyukt उपर्युक्त|jiladhikari जिलाधिकारी|
aadesh आदेश|adesh आदेश|nirdesh निर्देश|niyam नियम|niyamanusar नियमानुसार|avashyak आवश्यक|aavashyak आवश्यक|karrawai कार्रवाई|karwai कार्रवाई|karyavahi कार्यवाही|anupalan अनुपालन|anurodh अनुरोध|
anumodan अनुमोदन|swikriti स्वीकृति|svikriti स्वीकृति|prastut प्रस्तुत|prastav प्रस्ताव|prativedan प्रतिवेदन|pratiwedan प्रतिवेदन|baithak बैठक|karyavritt कार्यवृत्त|spashtikaran स्पष्टीकरण|nilamban निलंबन|
sthanantaran स्थानांतरण|niyukti नियुक्ति|avkash अवकाश|avakash अवकाश|vetan वेतन|pension पेंशन|vitt वित्त|vittiy वित्तीय|varsh वर्ष|rashi राशि|rupaye रुपये|rupay रुपये|bajat बजट|vyay व्यय|
satyapan सत्यापन|jaanch जाँच|janch जाँच|nirikshan निरीक्षण|shikayat शिकायत|aavedan आवेदन|avedan आवेदन|pramanpatra प्रमाण-पत्र|praman प्रमाण|patra पत्र|patr पत्र|file फ़ाइल|sanchika संचिका|
shri श्री|sri श्री|smt श्रीमती|shrimati श्रीमती|sushri सुश्री|kripya कृपया|kripaya कृपया|dhanyavad धन्यवाद|namaste नमस्ते|bharat भारत|hindi हिंदी|rajya राज्य|samiti समिति|sansthan संस्थान|
hai है|hain हैं|ha हाँ|nahi नहीं|nahin नहीं|aur और|evam एवं|tatha तथा|ka का|ki कि|kii की|ke के|ko को|se से|me में|mein में|par पर|ne ने|yah यह|yeh यह|vah वह|is इस|us उस|iska इसका|unka उनका|
jata जाता|jaata जाता|jati जाती|jate जाते|jaye जाए|jae जाए|kiya किया|kiye किए|karna करना|karne करने|karen करें|kare करे|kar कर|gaya गया|gayi गई|gaye गए|hetu हेतु|liye लिए|sambandh संबंध|sambandhit संबंधित|
sunishchit सुनिश्चित|tatkal तत्काल|sheeghra शीघ्र|shighra शीघ्र|samay समय|tak तक|din दिन|andar अंदर|bheetar भीतर|ho हो|hoga होगा|hogi होगी|tha था|thi थी|the थे|ek एक|do दो|teen तीन|sabhi सभी|samast समस्त|
hastakshar हस्ताक्षर|naam नाम|nam नाम|pad पद|padnam पदनाम|pata पता|gram ग्राम|panchayat पंचायत|zile जिले|jile जिले|rajkiya राजकीय|prathmik प्राथमिक|madhya मध्य|uchch उच्च|pariksha परीक्षा|anubhag अनुभाग|
ram राम|kumar कुमार|prasad प्रसाद|singh सिंह|sinha सिन्हा|devi देवी|kumari कुमारी|sharma शर्मा|verma वर्मा|yadav यादव|gupta गुप्ता|mishra मिश्र|pandey पांडेय|jha झा|das दास|lal लाल|khan ख़ान|patna पटना|ranchi राँची|dumka दुमका|bihar बिहार|jharkhand झारखंड|dilli दिल्ली|lucknow लखनऊ|bhopal भोपाल|jaipur जयपुर
`.replace(/\n/g, '').split('|').map(p => p.trim().split(' ')).filter(p => p.length === 2));

const VOW: [string, string, string][] = [
  ['aa', 'आ', 'ा'], ['ai', 'ऐ', 'ै'], ['au', 'औ', 'ौ'], ['ee', 'ई', 'ी'], ['ii', 'ई', 'ी'], ['oo', 'ऊ', 'ू'], ['uu', 'ऊ', 'ू'],
  ['A', 'आ', 'ा'], ['I', 'ई', 'ी'], ['U', 'ऊ', 'ू'], ['a', 'अ', ''], ['i', 'इ', 'ि'], ['u', 'उ', 'ु'], ['e', 'ए', 'े'], ['o', 'ओ', 'ो'],
];
const CON: [string, string][] = [
  ['ksh', 'क्ष'], ['chh', 'छ'], ['shr', 'श्र'], ['kh', 'ख'], ['gh', 'घ'], ['ch', 'च'], ['jh', 'झ'], ['gy', 'ज्ञ'], ['Th', 'ठ'], ['Dh', 'ढ'], ['th', 'थ'], ['dh', 'ध'], ['ph', 'फ'], ['bh', 'भ'],
  ['sh', 'श'], ['Sh', 'ष'], ['tr', 'त्र'], ['k', 'क'], ['g', 'ग'], ['c', 'च'], ['j', 'ज'], ['T', 'ट'], ['D', 'ड'], ['N', 'ण'], ['t', 'त'], ['d', 'द'], ['n', 'न'], ['p', 'प'], ['f', 'फ़'], ['b', 'ब'], ['m', 'म'],
  ['y', 'य'], ['r', 'र'], ['l', 'ल'], ['v', 'व'], ['w', 'व'], ['s', 'स'], ['h', 'ह'], ['z', 'ज़'], ['q', 'क़'], ['x', 'क्ष'],
];
/** Hindi is typed with schwas dropped ("karna"), so only clusters that are normally joined get a halant. */
const joins = (a: string, b: string) =>
  a === b || /[यरव]$/.test(b) && !/[रनलय]$/.test(a) || a === 'स' && /^[तथकपटन]/.test(b) || a === 'न' && /^[तदधथ]/.test(b) || a === 'ष' || a === 'द' && b === 'ध' || a === 'क' && b === 'त';

export function romanToHindi(word: string): string {
  if (!/^[A-Za-z]+$/.test(word)) return word;
  const known = WORDS[word.toLowerCase()];
  if (known) return known;
  let out = '', prev = '', i = 0;
  while (i < word.length) {
    const v = VOW.find(([r]) => word.startsWith(r, i));
    if (v) {
      const last = i + v[0].length === word.length;
      out += prev ? (v[0] === 'a' && last ? 'ा' : v[0] === 'i' && last ? 'ी' : v[2]) : v[1];
      prev = ''; i += v[0].length; continue;
    }
    const c = CON.find(([r]) => word.startsWith(r, i)) ?? CON.find(([r]) => word[i].toLowerCase() === r);
    if (!c) { out += word[i++]; prev = ''; continue; }
    if (prev && joins(prev, c[1])) out += '्';
    out += c[1]; prev = c[1]; i += c[0].length;
  }
  return out;
}
export const romanTextToHindi = (s: string) => s.replace(/[A-Za-z]+/g, romanToHindi);

// ─── Proof-reading rules ────────────────────────────────────────────────────
export interface ProofRule { bad: string; good: string; why: string; lang: 'hi' | 'en' }
export const PROOF_RULES: ProofRule[] = [
  ...([
    ['उपरोक्त', 'उपर्युक्त', 'शुद्ध रूप (उपरि + उक्त)'], ['कृप्या', 'कृपया', 'वर्तनी'], ['श्रीमति', 'श्रीमती', 'वर्तनी'], ['आर्शीवाद', 'आशीर्वाद', 'वर्तनी'],
    ['अनुग्रहित', 'अनुगृहीत', 'वर्तनी'], ['अनुग्रहीत', 'अनुगृहीत', 'वर्तनी'], ['अधिक्षक', 'अधीक्षक', 'वर्तनी'], ['प्रतिलिपी', 'प्रतिलिपि', 'वर्तनी'], ['स्विकृति', 'स्वीकृति', 'वर्तनी'],
    ['स्विकृत', 'स्वीकृत', 'वर्तनी'], ['अनुमति प्रदान करने की कृपा करने का कष्ट करें', 'अनुमति प्रदान करने की कृपा करें', 'दोहराव'], ['सूचनार्थ हेतु', 'सूचनार्थ', '“अर्थ” और “हेतु” का दोहराव'],
    ['आवश्यक कार्यवाही', 'आवश्यक कार्रवाई', 'action = कार्रवाई; proceedings = कार्यवाही'], ['निरिक्षण', 'निरीक्षण', 'वर्तनी'], ['परिक्षा', 'परीक्षा', 'वर्तनी'],
    ['व्यक्तीगत', 'व्यक्तिगत', 'वर्तनी'], ['जिम्मेवारी', 'जिम्मेदारी', 'मानक रूप'], ['सन्लग्न', 'संलग्न', 'वर्तनी'], ['पुर्व', 'पूर्व', 'वर्तनी'], ['सुचित', 'सूचित', 'वर्तनी'], ['सुचना', 'सूचना', 'वर्तनी'],
    ['केवल मात्र', 'केवल', 'दोहराव'], ['अत्याधिक', 'अत्यधिक', 'वर्तनी'], ['उज्जवल', 'उज्ज्वल', 'वर्तनी'], ['पत्रानुसार के', 'पत्र के अनुसार', 'व्याकरण'], ['प्रेषीत', 'प्रेषित', 'वर्तनी'], ['अवश्यक', 'आवश्यक', 'वर्तनी'],
    ['विधालय', 'विद्यालय', 'वर्तनी'], ['विध्यालय', 'विद्यालय', 'वर्तनी'], ['कार्यलय', 'कार्यालय', 'वर्तनी'], ['महोदया/महोदय', 'महोदय/महोदया', 'मानक क्रम'],
  ] as const).map(([bad, good, why]) => ({ bad, good, why, lang: 'hi' as const })),
  ...([
    ['kindly please', 'kindly', 'Repetition'], ['please kindly', 'please', 'Repetition'], ['revert back', 'reply', '“Revert” does not mean reply'], ['do the needful', 'take necessary action', 'State the action'],
    ['prepone', 'advance', 'Non-standard'], ['at the earliest possible', 'at the earliest', 'Wordy'], ['in regards to', 'in regard to', 'Usage'], ['recieved', 'received', 'Spelling'], ['recieve', 'receive', 'Spelling'],
    ['seperate', 'separate', 'Spelling'], ['alongwith', 'along with', 'Spelling'], ['inspite of', 'in spite of', 'Spelling'], ['atleast', 'at least', 'Spelling'], ['discuss about', 'discuss', 'Grammar'], ['enclosed herewith', 'enclosed', 'Wordy'],
    ['cope up with', 'cope with', 'Grammar'], ['comprises of', 'comprises', 'Grammar'], ['the same may please be', 'it may please be', 'Clarity'], ['yours faithfuly', 'yours faithfully', 'Spelling'],
  ] as const).map(([bad, good, why]) => ({ bad, good, why, lang: 'en' as const })),
];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const proofRegex = (r: ProofRule, flags = 'g') =>
  r.lang === 'hi' ? new RegExp(`(?<![\u0900-\u0963\u0970-\u097F])${esc(r.bad)}(?![\u0900-\u0963\u0970-\u097F])`, flags) : new RegExp(`\\b${esc(r.bad)}\\b`, flags + 'i');
export const applyProof = (s: string, r: ProofRule) =>
  s.replace(proofRegex(r), m => (r.lang === 'en' && /^[A-Z]/.test(m) ? r.good[0].toUpperCase() + r.good.slice(1) : r.good));
