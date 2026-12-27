import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { amountText, csvCell, numberWords, todayIST, yearLabel, isDate, addDays } from '../src/shared/util.ts';
import { TEMPLATES, buildDoc, fill } from '../src/shared/templates.ts';
import { blanksIn, checkDoc, layout } from '../src/shared/layout.ts';
import { ACTIONS, presetSettings } from '../src/shared/presets.ts';

const office = presetSettings('deo', { hi: 'झारखंड सरकार', en: 'Government of Jharkhand' }, { hi: 'दुमका', en: 'Dumka' });

test('amounts in words follow the Indian system', () => {
  assert.equal(amountText('125000', 'hi'), '₹1,25,000/- (एक लाख पच्चीस हजार रुपये मात्र)');
  assert.equal(amountText('1,00,45,609.50', 'en'), '₹1,00,45,609.50 (Rupees One Crore Forty-Five Thousand Six Hundred Nine and Fifty Paise only)');
  assert.equal(numberWords(99, 'hi'), 'निन्यानवे');
  assert.equal(numberWords(69, 'hi'), 'उनहत्तर');
  assert.equal(numberWords(50, 'hi'), 'पचास');
  assert.equal(amountText('as per bill', 'en'), 'as per bill');
});

test('dates use Indian time and both year systems', () => {
  assert.equal(todayIST(new Date('2026-12-31T19:00:00Z')), '2027-01-01');
  assert.equal(yearLabel('2027-03-31', 'financial'), '2026-27');
  assert.equal(yearLabel('2027-04-01', 'financial'), '2027-28');
  assert.equal(isDate('2026-02-30'), false);
  assert.equal(addDays('2026-12-27', 30), '2027-01-26');
});

test('CSV cells cannot run as formulas', () => {
  assert.equal(csvCell('=1+1'), `"'=1+1"`);
  assert.equal(csvCell('a"b'), '"a""b"');
});

test('every template builds cleanly in both languages', () => {
  assert.equal(new Set(TEMPLATES.map(t => t.id)).size, TEMPLATES.length);
  for (const t of TEMPLATES) for (const l of ['hi', 'en'] as const) {
    const used = JSON.stringify(t.text[l]);
    const keys = [...used.matchAll(/\{\{(\w+)\}\}/g)].map(m => m[1]).filter(k => k !== 'table');
    for (const k of keys) assert.ok(t.fields.some(f => f.k === k), `${t.id}/${l}: no field ${k}`);
    for (const f of t.fields) assert.ok(keys.includes(f.k), `${t.id}/${l}: field ${f.k} is never used`);
    const values = Object.fromEntries(t.fields.map(f => [f.k, f.t === 'date' ? '2026-12-01' : f.t === 'amount' ? '5000' : 'क']));
    const doc = buildDoc(t, values, l, office);
    assert.ok(!JSON.stringify(doc.paras).replaceAll('{{table}}', '').includes('{{'), t.id);
    assert.ok(!doc.copyTo.some(x => !x.trim()), `${t.id}/${l}: empty copy line`);
    assert.ok(layout(doc, { office }).length > 5);
    const other = t.text[l === 'hi' ? 'en' : 'hi'];
    assert.equal(t.text[l].paras.length, other.paras.length, t.id);
    assert.equal(t.text[l].head?.length, other.head?.length, t.id);
  }
});

test('an unfilled field is a blank that stops issue', () => {
  const doc = buildDoc(TEMPLATES.find(t => t.id === 'rti_reply')!, {}, 'en', office);
  assert.ok(blanksIn(doc).length >= 4);
  assert.ok(checkDoc(doc).some(f => f.level === 'error'));
});

test('text typed by a user is never treated as a template mark', () => {
  assert.equal(fill('{{a}}', { fields: [{ k: 'a', hi: 'क', en: 'a' }] }, { a: '$& {{b}}' }, 'en'), '$& {{b}}');
});

test('letters number paragraphs from 2 and repeat the memo block for copies', () => {
  const doc = buildDoc(TEMPLATES.find(t => t.id === 'meeting_notice')!, {}, 'hi', office);
  const blocks = layout(doc, { office, letterNo: '12/सा०', date: '2026-12-27' });
  const text = JSON.stringify(blocks);
  assert.match(text, /"2\. अतः/);
  assert.equal(blocks.filter(b => b.k === 'lr').length, 2);
  assert.match(text, /ज्ञापांक :- 12\/सा०/);
  assert.match(text, /27\.12\.2026/);
});

test('a full Aadhaar number raises a warning', () => {
  const doc = buildDoc(TEMPLATES[0], { matter: '2345 6789 0123' }, 'en', office);
  assert.ok(checkDoc(doc).some(f => /Aadhaar/.test(f.en)));
});

test('an empty table stops issue, and rows with only a serial number are left out', () => {
  const v = { applicant: 'a', regno: '1', date: '2026-12-01', faa: 'x' };
  const doc = buildDoc(TEMPLATES.find(t => t.id === 'rti_reply')!, v, 'en', office);
  assert.ok(checkDoc(doc).some(f => /table is empty/.test(f.en)));
  doc.table!.rows = [['1', 'Posts', '412'], ['2', '', '']];
  assert.ok(!checkDoc(doc).some(f => f.level === 'error'));
  const t = layout(doc, { office }).find(b => b.k === 'table');
  assert.equal(t?.k === 'table' && t.rows.length, 1);
});

test('a subject that already says "के संबंध में" is not repeated', () => {
  const t = TEMPLATES.find(t => t.id === 'letter')!;
  for (const s of ['सूची भेजने के संबंध में', 'सूची भेजने के संबंध में।', 'सूची भेजने के सम्बन्ध में ।', 'सूची भेजने'])
    assert.match(buildDoc(t, { subject: s }, 'hi', office).subject, /^सूची भेजने के (संबंध|सम्बन्ध) में।$/, s);
  assert.equal(buildDoc(t, { subject: 'Regarding the list.' }, 'en', office).subject, 'Regarding the list.');
});

test('a first letter needs no reference', () => {
  const t = TEMPLATES.find(t => t.id === 'letter')!, v = { to: 'क', subject: 'ख', matter: 'ग।', request: 'घ।' };
  for (const l of ['hi', 'en'] as const) {
    const without = buildDoc(t, v, l, office), withRef = buildDoc(t, { ...v, ref: '12' }, l, office);
    assert.deepEqual(without.refs, []);
    assert.ok(!checkDoc(without).some(f => f.level === 'error'));
    assert.doesNotMatch(without.paras[0], /प्रासंगिक पत्र|cited above/);
    assert.match(withRef.paras[0], /प्रासंगिक पत्र|cited above/);
    assert.deepEqual(withRef.refs, ['12']);
  }
});

test('every action in the audit log has a Hindi name', () => {
  const src = readFileSync(new URL('../server/app.ts', import.meta.url), 'utf8');
  const used = [...src.matchAll(/audit\(q, (?:b\.paper \? '([^']+)' : )?'([^']+)'/g)].flatMap(m => [m[1], m[2]]).filter(Boolean);
  assert.ok(used.length > 25);
  for (const a of used) assert.ok(ACTIONS[a], a);
});
