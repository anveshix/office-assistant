import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp } from '../server/app.ts';
import { mask } from '../server/ai.ts';
import { Db } from '../server/db.ts';
import { presetSettings } from '../src/shared/presets.ts';
import { TEMPLATES, buildDoc } from '../src/shared/templates.ts';
import { addDays, todayIST, yearLabel } from '../src/shared/util.ts';

const office = presetSettings('dc', { hi: 'झारखंड सरकार', en: 'Government of Jharkhand' }, { hi: 'दुमका', en: 'Dumka' });
const db = new Db(':memory:');
let server: Server, base = '';
type Call = (method: string, path: string, body?: unknown) => Promise<{ status: number; body: any; headers: Headers }>;
function client(): Call {
  let cookie = '';
  return async (method, path, body) => {
    const raw = Buffer.isBuffer(body);
    const r = await fetch(base + path, { method, headers: { cookie, 'x-office': '1', 'content-type': raw ? 'application/octet-stream' : 'application/json' }, body: body === undefined ? undefined : raw ? new Uint8Array(body as Buffer) : JSON.stringify(body) });
    const c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0];
    const text = await r.text(); let b: any = text; try { b = JSON.parse(text); } catch { /* binary */ }
    return { status: r.status, body: b, headers: r.headers };
  };
}
const admin = client(), clerk = client(), clerk2 = client(), viewer = client(), pw = 'correct-horse-1';
const inward = (x = {}) => ({ received_date: todayIST(), kind: 'general', sender: 'BEEO Jama', subject: 'Test 100%', mode: 'dak', section: 'स्था०', ...x });
const goodDoc = () => {
  const t = TEMPLATES.find(t => t.id === 'letter')!;
  return { body: buildDoc(t, { to: 'The Director,\nRanchi', subject: 'posts', ref: '12', matter: 'x.', request: 'y.' }, 'en', office), section: 'स्था०' };
};

before(async () => {
  server = createApp(db, { setupCode: '4242' }).listen(0);
  await new Promise(r => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const s = { code: '4242', username: 'admin', password: pw, name: 'Admin', settings: office };
  assert.equal((await admin('POST', '/setup', { ...s, code: 'bad' })).status, 403);
  assert.equal((await admin('POST', '/setup', s)).status, 200);
  assert.equal((await admin('POST', '/setup', s)).status, 409);
  for (const [u, role] of [['clerk', 'clerk'], ['clerk2', 'clerk'], ['viewer', 'viewer']]) assert.equal((await admin('POST', '/users', { username: u, name: u, role, password: pw })).status, 201);
  assert.equal((await clerk('POST', '/login', { username: 'clerk', password: pw })).status, 200);
  await clerk2('POST', '/login', { username: 'CLERK2', password: pw });
  await viewer('POST', '/login', { username: 'viewer', password: pw });
});
after(() => { server.close(); server.closeAllConnections(); });

test('nothing is readable without signing in, and roles hold', async () => {
  const anon = client();
  for (const p of ['/inward', '/documents', '/files', '/backup', '/users', '/attachments/1']) assert.equal((await anon('GET', p)).status, 401, p);
  assert.equal((await clerk('GET', '/audit')).status, 403);
  assert.equal((await clerk('GET', '/backup')).status, 403);
  assert.equal((await viewer('POST', '/inward', inward())).status, 403);
  assert.equal((await fetch(base + '/logout', { method: 'POST' })).status, 403);
  assert.equal((await clerk('POST', '/login', { username: 'nobody', password: 'x' })).status, 401);
});

test('diary numbers are serial under parallel entry, and due dates follow the kind', async () => {
  const all = await Promise.all(Array.from({ length: 20 }, () => clerk('POST', '/inward', inward())));
  assert.deepEqual(all.map(r => parseInt(r.body.diary)).sort((a, b) => a - b), Array.from({ length: 20 }, (_, i) => i + 1));
  const rti = await clerk('POST', '/inward', inward({ kind: 'rti' }));
  assert.equal((await clerk('GET', `/inward/${rti.body.id}`)).body.due_date, addDays(todayIST(), 30));
  assert.equal((await clerk('POST', '/inward', inward({ received_date: addDays(todayIST(), 1) }))).status, 400);
  assert.equal((await clerk('POST', '/inward', inward({ file_id: 999 }))).status, 404);
  assert.equal((await clerk('GET', '/inward?q=100%25')).body.total, 21);
  assert.equal((await clerk('GET', '/inward?q=1_0')).body.total, 0);
});

test('draft, approval, dispatch: numbers come only at dispatch and the issued letter is locked', async () => {
  const src = (await clerk('POST', '/inward', inward())).body.id;
  const { body: { id } } = await clerk('POST', '/documents', { ...goodDoc(), inward_id: src });
  assert.equal((await clerk('POST', `/documents/${id}/dispatch`, { mode: 'dak' })).status, 409);
  assert.equal((await clerk('POST', `/documents/${id}/approve`, {})).status, 403);
  assert.equal((await clerk('POST', `/documents/${id}/submit`)).status, 200);
  assert.equal((await clerk('PUT', `/documents/${id}`, { ...goodDoc(), version: 2 })).status, 409);
  assert.equal((await admin('POST', `/documents/${id}/return`, { remark: 'Fix' })).status, 200);
  assert.equal((await clerk('PUT', `/documents/${id}`, { ...goodDoc(), inward_id: src, version: 1 })).status, 409, 'stale version');
  assert.equal((await clerk('PUT', `/documents/${id}`, { ...goodDoc(), inward_id: src, version: 3 })).status, 200);
  await clerk('POST', `/documents/${id}/submit`);
  assert.equal((await admin('POST', `/documents/${id}/approve`, {})).status, 200);
  const two = await Promise.all([clerk, admin].map(c => c('POST', `/documents/${id}/dispatch`, { mode: 'speed', tracking: 'EJ1', postage: 41.5, reply_due: todayIST(), dispose: true })));
  assert.deepEqual(two.map(r => r.status).sort(), [200, 409]);
  const d = (await clerk('GET', `/documents/${id}`)).body;
  assert.equal(d.letter_no, '1/स्था०'); assert.equal(d.dispatch_date, todayIST());
  assert.equal((await clerk('GET', `/inward/${src}`)).body.status, 'disposed');
  assert.equal((await clerk('DELETE', `/documents/${id}`)).status, 409);
  assert.throws(() => db.run("UPDATE documents SET body='{}' WHERE id=?", id), /cannot be changed/);
  const reply = await clerk('POST', '/inward', inward({ in_reply_to: id }));
  assert.equal(reply.status, 201);
  assert.equal((await clerk('GET', `/documents/${id}`)).body.replied_on, todayIST());
  assert.equal((await clerk('GET', '/documents?register=1')).body.postage, 41.5);
  assert.equal((await admin('POST', `/documents/${id}/cancel`, { remark: 'Wrong address' })).status, 200);
  assert.equal((await clerk('GET', '/documents?register=1')).body.total, 1, 'a cancelled number stays in the register');
});

test('a letter with blanks cannot go forward', async () => {
  const body = buildDoc(TEMPLATES.find(t => t.id === 'show_cause')!, {}, 'hi', office);
  const { body: { id } } = await clerk('POST', '/documents', { body, section: 'स्था०' });
  assert.equal((await clerk('POST', `/documents/${id}/submit`)).status, 400);
  assert.equal((await admin('POST', `/documents/${id}/approve`, {})).status, 400);
});

test('paper approval is recorded as such and can be switched off', async () => {
  const mk = async () => (await clerk('POST', '/documents', goodDoc())).body.id;
  const a = await mk(), p = { paper: true, by: 'Deputy Commissioner', date: todayIST() };
  assert.equal((await clerk('POST', `/documents/${a}/approve`, p)).status, 200);
  assert.equal((await clerk('GET', `/documents/${a}`)).body.approval_mode, 'paper');
  await admin('PUT', '/settings', { ...office, physicalApproval: false });
  assert.equal((await clerk('POST', `/documents/${await mk()}/approve`, p)).status, 403);
  await admin('PUT', '/settings', office);
});

test('confidential papers and their scans stay hidden from other clerks', async () => {
  const { body: { id } } = await clerk('POST', '/inward', inward({ confidential: true, subject: 'secretword' }));
  const png = Buffer.from('89504e470d0a1a0a00', 'hex');
  assert.equal((await clerk('POST', `/inward/${id}/attachments?name=a.png`, png)).status, 201);
  assert.equal((await clerk('POST', `/inward/${id}/attachments?name=a.html`, Buffer.from('<script>'))).status, 400);
  const att = (await clerk('GET', `/inward/${id}/attachments`)).body[0].id;
  assert.equal((await clerk('GET', `/attachments/${att}`)).status, 200);
  for (const p of [`/inward/${id}`, `/inward/${id}/attachments`, `/attachments/${att}`]) assert.equal((await clerk2('GET', p)).status, 404, p);
  assert.equal((await clerk2('GET', '/inward?q=secretword')).body.total, 0);
  assert.equal((await clerk2('GET', '/search?q=secretword')).body.inward.length, 0);
  assert.equal((await admin('GET', '/search?q=secretword')).body.inward.length, 1);
});

test('files: number, movement, closing with retention', async () => {
  const f = (await clerk('POST', '/files', { subject: 'Transfers', section: 'स्था०', retention: 'C5' })).body;
  assert.equal(f.file_no, `स्था०-1/${yearLabel(todayIST(), 'calendar')}`);
  assert.equal((await clerk('POST', `/files/${f.id}/move`, { to: 'DEO' })).status, 200);
  assert.equal((await clerk('POST', `/files/${f.id}/move`, { to: 'DEO' })).status, 400);
  const i = (await clerk('POST', '/inward', inward({ file_id: f.id }))).body.id;
  assert.equal((await clerk('POST', `/files/${f.id}/close`)).status, 409);
  await clerk('POST', `/inward/${i}/dispose`, { remark: 'Filed' });
  assert.equal((await clerk('POST', `/files/${f.id}/close`)).status, 200);
  const g = (await clerk('GET', `/files/${f.id}`)).body;
  assert.equal(g.holder, 'DEO'); assert.equal(g.movements.length, 1); assert.ok(g.review_date > addDays(todayIST(), 1800));
});

test('a running register can be continued but never re-used', async () => {
  assert.equal((await admin('PUT', '/counters', { register: 'inward', next: 5 })).status, 400);
  assert.equal((await admin('PUT', '/counters', { register: 'inward', next: 500 })).status, 200);
  assert.match((await clerk('POST', '/inward', inward())).body.diary, /^500\//);
});

test('the audit log cannot be edited, and the last administrator cannot be removed', async () => {
  assert.throws(() => db.run('DELETE FROM audit'), /append-only/);
  assert.equal((await admin('PATCH', '/users/1', { name: 'Admin', role: 'clerk', active: true })).status, 400);
  await admin('PATCH', '/users/4', { name: 'v', role: 'viewer', active: false });
  assert.equal((await viewer('GET', '/inward')).status, 401);
});

test('backup is a real database, dashboard works, AI is off without a key', async () => {
  assert.match((await admin('GET', '/backup')).body.slice(0, 15), /SQLite format 3/);
  assert.equal((await clerk('GET', '/dashboard')).status, 200);
  if (!process.env.GEMINI_API_KEY) assert.equal((await clerk('POST', '/ai/ask', { question: 'RTI?' })).status, 503);
});

test('personal numbers are masked before text goes to the AI', () => {
  const m = mask('आधार 2345 6789 0123, मो० 9876543210, a@b.in, पत्रांक 123, 27.12.2026');
  assert.equal(m.masked, 'आधार <<1>>, मो० <<2>>, <<3>>, पत्रांक 123, 27.12.2026');
  assert.equal(m.restore('<<2>> <<1>>'), '9876543210 2345 6789 0123');
});

test('cancelling a reply makes the letter it answered pending again', async () => {
  const i = (await clerk('POST', '/inward', inward())).body.id, d = (await clerk('POST', '/documents', { ...goodDoc(), inward_id: i })).body.id;
  assert.equal((await admin('POST', `/documents/${d}/approve`, {})).status, 200);
  assert.equal((await clerk('POST', `/documents/${d}/dispatch`, { mode: 'dak', dispose: true, reply_due: addDays(todayIST(), 5) })).status, 200);
  assert.equal((await clerk('GET', `/inward/${i}`)).body.status, 'disposed');
  const listed = async (w: string) => (await clerk('GET', `/documents?register=1&awaiting=${w}`)).body.rows.some((x: any) => x.id === d);
  assert.equal(await listed('1'), true);
  assert.equal(await listed('late'), false, 'a reply that is not yet due is not late');
  assert.equal((await admin('POST', `/documents/${d}/cancel`, { remark: 'Wrong address' })).status, 200);
  assert.equal((await clerk('GET', `/inward/${i}`)).body.status, 'open');
});
