import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { OfficeDb, officeRouter } from '../server/office';
import { verifyAudit } from '../src/studio/register';
import { DEFAULT_LAYOUT, DEFAULT_PAD, DEFAULT_SIGNATORY, EMPTY_TEXT, type LetterDraft } from '../src/studio/model';

let dir: string, db: OfficeDb, server: Server, base: string;
const PW = 'a-long-password';
beforeEach(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  dir = mkdtempSync(path.join(tmpdir(), 'office-'));
  await open();
});
async function open() {
  db = new OfficeDb(dir);
  const app = express().use('/api/office', officeRouter(db, '12345678').router);
  server = await new Promise<Server>(r => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/office/`;
}
const shut = async () => { await new Promise(r => { server.close(r); server.closeAllConnections(); }); db.db.close(); };
afterEach(async () => { await shut(); rmSync(dir, { recursive: true, force: true }); vi.restoreAllMocks(); });

function browser() {
  let cookie = '';
  const call = async (p: string, body?: unknown) => {
    const r = await fetch(base + p, { method: body === undefined ? 'GET' : 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const set = r.headers.get('set-cookie');
    if (set) { expect(set).toMatch(/HttpOnly; SameSite=Strict/); cookie = set.split(';')[0]; }
    return { status: r.status, body: await r.json() as any };
  };
  const op = (name: string, args: object) => call(`op/${name}`, { since: 1e9, ...args });
  const seen = async (c: string) => (await call('sync')).body.items.filter((i: any) => i.c === c).map((i: any) => i.v).filter(Boolean);
  return { call, op, seen };
}
type B = ReturnType<typeof browser>;
const ART = { v: 1, iter: 310000, salt: 'c2FsdA==', iv: 'aXY=', ct: 'Y3Q=' };
let seq = 0;
const mk = (o: Partial<LetterDraft> = {}): LetterDraft => ({
  id: `L${++seq}`, templateId: '', name: '', form: 'letter', mode: 'hi', padId: 'default', signatoryId: 'default', status: 'draft', number: '', fileNo: '', date: '2026-12-27', security: 'none', urgency: 'none', dispatchMode: '',
  layout: DEFAULT_LAYOUT, text: { hi: { ...EMPTY_TEXT, recipient: 'प्राचार्य', subject: 'जाँच', salutation: 'महोदय,', body: 'पाठ।', close: 'भवदीय,' }, en: { ...EMPTY_TEXT } }, signed: false, createdAt: '2026-12-27T00:00:00.000Z', updatedAt: `2026-12-27T00:00:00.${String(seq).padStart(3, '0')}Z`, ...o,
});

async function staff() {
  const admin = browser(), clerk = browser(), clerk2 = browser(), officer = browser();
  expect((await admin.call('setup', { code: '12345678', username: 'Head', name: 'प्रधान', password: PW })).status).toBe(200);
  await admin.op('saveSetup', { coll: 'pads', item: { ...DEFAULT_PAD, officeHi: 'जिला कार्यालय', officeCode: 'DEO', section: 'EST' } });
  await admin.op('saveSetup', { coll: 'signatories', item: { ...DEFAULT_SIGNATORY, desigHi: 'अधिकारी', nameHi: 'क' } });
  for (const [b, username, role, signatoryId] of [[clerk, 'clerk1', 'clerk', ''], [clerk2, 'clerk2', 'clerk', ''], [officer, 'boss', 'officer', 'default']] as [B, string, string, string][]) {
    expect((await admin.call('users', { username, name: username, role, signatoryId, password: PW })).status).toBe(200);
    expect((await b.call('login', { username, password: PW })).status).toBe(200);
  }
  return { admin, clerk, clerk2, officer };
}
async function ready(clerk: B, officer: B, o: Partial<LetterDraft> = {}) {
  const d = mk(o);
  expect((await clerk.op('saveLetter', { letter: d })).status).toBe(200);
  expect((await officer.op('approve', { id: d.id, base: d.updatedAt, signed: false })).status).toBe(200);
  return d;
}

describe('office mode', () => {
  it('needs the printed code once, and a login for everything else', async () => {
    const b = browser();
    expect((await b.call('state')).body).toEqual({ setup: true, user: null });
    expect((await b.call('setup', { code: '0', username: 'x-y', name: 'x', password: PW })).status).toBe(403);
    for (const p of ['sync', 'users']) expect((await b.call(p)).status).toBe(401);
    expect((await b.op('addReceipt', {})).status).toBe(401);
    await staff();
    expect((await b.call('setup', { code: '12345678', username: 'evil', name: 'x', password: PW })).status).toBe(403);
    expect((await b.call('login', { username: 'head', password: 'wrong-password' })).status).toBe(400);
  });
  it('stops password guessing, correct guess included', async () => {
    await staff();
    const b = browser();
    const r = await Promise.all(Array.from({ length: 12 }, () => b.call('login', { username: 'boss', password: 'guess-guess' })));
    expect(r.filter(x => x.status === 429).length).toBe(4);
    expect((await b.call('login', { username: 'boss', password: PW })).status).toBe(429);
  });
  it('two computers issuing together never share a number', async () => {
    const { clerk, clerk2, officer } = await staff();
    const all: LetterDraft[] = [];
    for (let i = 0; i < 20; i++) all.push(await ready(i % 2 ? clerk : clerk2, officer));
    const r = await Promise.all(all.map((d, i) => (i % 2 ? clerk2 : clerk).op('issue', { id: d.id, mode: 'e-Office' })));
    expect(r.map(x => x.status)).toEqual(Array(20).fill(200));
    expect(new Set(r.map(x => x.body.result.number)).size).toBe(20);
    // The same letter from two computers: one number only.
    const one = await ready(clerk, officer);
    const two = await Promise.all([clerk, clerk2].map(b => b.op('issue', { id: one.id, mode: '' })));
    expect(two.map(x => x.status).sort()).toEqual([200, 400]);
    expect((await clerk.seen('dispatch')).map((e: any) => e.serial).sort((a: number, b: number) => a - b)).toEqual(Array.from({ length: 21 }, (_, i) => i + 1));
    const log = (await clerk.call('sync')).body.audit;
    expect(verifyAudit(log)).toBe(-1);
    expect(log.at(-1).who).toMatch(/^clerk[12] \(clerk[12]\)$/);
  });
  it('lets only the linked signatory approve, and only the text they saw', async () => {
    const { admin, clerk, clerk2, officer } = await staff();
    const d = mk();
    await clerk.op('saveLetter', { letter: { ...d, status: 'issued', number: 'FAKE/1', hash: 'x', approvedBy: 'boss' } });
    const [stored] = await clerk.seen('letters');
    expect([stored.status, stored.number, stored.hash, stored.approvedBy, stored.by]).toEqual(['draft', '', undefined, undefined, 'clerk1']);
    for (const b of [clerk, admin]) expect((await b.op('approve', { id: d.id, base: d.updatedAt })).status).toBe(403);
    expect((await clerk.op('issue', { id: d.id, mode: '' })).status).toBe(400);
    const v2 = { ...d, updatedAt: '2026-12-28T00:00:00.000Z' };
    expect((await clerk2.op('saveLetter', { letter: v2, base: d.updatedAt })).status).toBe(200);
    expect((await officer.op('approve', { id: d.id, base: d.updatedAt })).status).toBe(409);
    expect((await clerk.op('saveLetter', { letter: { ...d, updatedAt: '2026-12-29T00:00:00.000Z' }, base: d.updatedAt })).status).toBe(409);
    expect((await officer.op('approve', { id: d.id, base: v2.updatedAt })).status).toBe(200);
    expect((await clerk.op('saveLetter', { letter: { ...v2, updatedAt: 'x' }, base: v2.updatedAt })).status).toBe(400);
    expect((await clerk.op('reopen', { id: d.id })).status).toBe(403);
    expect((await clerk.op('deleteLetter', { id: d.id })).status).toBe(403);
    const bad = mk({ text: { hi: { ...d.text.hi, body: '[राशि] दें' }, en: d.text.en } });
    await clerk.op('saveLetter', { letter: bad });
    expect((await officer.op('approve', { id: bad.id, base: bad.updatedAt })).status).toBe(400);
  });
  it('keeps classified letters from other clerks, also when classified later', async () => {
    const { admin, clerk, clerk2, officer } = await staff();
    const d = mk();
    await clerk.op('saveLetter', { letter: d });
    const { rev } = (await clerk2.call('sync')).body;
    const s = { ...d, security: 'secret' as const, updatedAt: '2026-12-28T00:00:00.000Z' };
    expect((await clerk2.op('saveLetter', { letter: s, base: d.updatedAt })).status).toBe(403);
    expect((await clerk.op('saveLetter', { letter: s, base: d.updatedAt })).status).toBe(200);
    expect((await clerk2.call(`sync?since=${rev}`)).body.items).toEqual([{ c: 'letters', id: d.id, v: null }]);
    expect((await clerk2.op('issue', { id: d.id, mode: '' })).status).toBe(403);
    await officer.op('approve', { id: d.id, base: s.updatedAt });
    await clerk.op('issue', { id: d.id, mode: '' });
    const subject = async (b: B) => (await b.seen('dispatch'))[0].subject;
    expect(await subject(clerk)).toBe('जाँच'); expect(await subject(officer)).toBe('जाँच');
    expect(await subject(clerk2)).toMatch(/गोपनीय/); expect(await subject(admin)).toMatch(/गोपनीय/);
  });
  it('gives a signature image to its officer only, and drops it when the post changes hands', async () => {
    const { admin, clerk, officer } = await staff();
    const item = { ...DEFAULT_SIGNATORY, desigHi: 'बदला', art: ART };
    for (const b of [clerk]) expect((await b.op('saveSetup', { coll: 'signatories', item })).status).toBe(403);
    expect((await officer.op('saveSetup', { coll: 'signatories', item })).status).toBe(200);
    expect((await officer.seen('signatories'))[0]).toMatchObject({ desigHi: 'अधिकारी', art: ART });
    for (const b of [clerk, admin]) expect((await b.seen('signatories'))[0].art).toBeUndefined();
    await admin.op('saveSetup', { coll: 'signatories', item: { ...DEFAULT_SIGNATORY, desigHi: 'नया पदनाम' } });
    expect((await officer.seen('signatories'))[0]).toMatchObject({ desigHi: 'नया पदनाम', art: ART });
    const boss = (await admin.call('users')).body.users.find((u: any) => u.username === 'boss');
    expect((await admin.call('users', { ...boss, active: false })).status).toBe(200);
    expect((await officer.call('sync')).status).toBe(401);
    await admin.call('users', { username: 'boss2', name: 'x', role: 'officer', signatoryId: 'default', password: PW });
    const next = browser(); await next.call('login', { username: 'boss2', password: PW });
    expect((await next.seen('signatories'))[0].art).toBeUndefined();
  });
  it('checks roles, input and the last administrator', async () => {
    const { admin, clerk, officer } = await staff();
    expect((await clerk.op('saveSetup', { coll: 'pads', item: DEFAULT_PAD })).status).toBe(403);
    expect((await clerk.call('users')).status).toBe(403);
    expect((await clerk.call('import', {})).status).toBe(403);
    expect((await admin.op('saveSetup', { coll: 'pads', item: { ...DEFAULT_PAD, logo: 'javascript:alert(1)' } })).status).toBe(400);
    expect((await admin.op('saveSetup', { coll: 'pads', item: { ...DEFAULT_PAD, logoMm: '20;background:url(x)' } })).status).toBe(400);
    expect((await clerk.op('__proto__', {})).status).toBe(404);
    const e = (await clerk.op('addReceipt', { entry: { receivedOn: '2026-12-27', from: 'क', subject: 'ख' } })).body.result;
    expect((await clerk.op('cancel', { kind: 'receipts', id: e.id, why: 'x' })).status).toBe(403);
    expect((await officer.op('cancel', { kind: 'receipts', id: e.id, why: 'भूल' })).status).toBe(200);
    const me = (await admin.call('state')).body.user;
    expect((await admin.call('users', { ...me, role: 'clerk' })).status).toBe(400);
    expect(JSON.stringify((await admin.call('users')).body)).not.toMatch(/pass/);
  });
  it('imports a browser register once, and refuses clashing numbers', async () => {
    const { admin, clerk } = await staff();
    const row = { id: 'd1', serial: 5, period: '2026', series: 'DEO|EST', number: 'DEO/EST/5/2026', date: '2026-01-02', to: 'क', subject: 'ख', fileNo: '', mode: '', enclosures: 0, remarks: '', createdAt: '2026-01-02T00:00:00.000Z' };
    expect((await admin.call('import', { dispatch: [row], letters: [mk()] })).body.added).toBe(2);
    expect((await admin.call('import', { dispatch: [row] })).body.added).toBe(0);
    expect((await admin.call('import', { dispatch: [{ ...row, id: 'd3', number: 'OK/1' }, { ...row, id: 'd2' }] })).status).toBe(409);
    expect((await clerk.seen('dispatch')).length).toBe(1);
    expect((await clerk.op('addDispatch', { padId: 'default', entry: { date: '2026-12-27', to: 'क', subject: 'ख', enclosures: 0 } })).body.result.serial).toBe(6);
  });
  it('keeps everything across a restart and writes a daily backup', async () => {
    const { clerk, officer } = await staff();
    const d = await ready(clerk, officer);
    await clerk.op('issue', { id: d.id, mode: '' });
    await shut(); await open();
    expect((await clerk.seen('dispatch'))[0].number).toBe('DEO/EST/1/2026');
    expect(readdirSync(path.join(dir, 'backups'))).toHaveLength(1);
  });
});
