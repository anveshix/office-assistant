import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express, { type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { z } from 'zod';
import { checkDoc } from '../src/shared/layout.ts';
import { KINDS, RETENTION } from '../src/shared/presets.ts';
import type { DocBody, DocRow, FileRow, InwardRow, OfficeSettings } from '../src/shared/types.ts';
import { addDays, isDate, todayIST, yearLabel } from '../src/shared/util.ts';
import * as ai from './ai.ts';
import { DUMMY, HttpError, checkPassword, endSession, hashPassword, loadUser, need, startSession } from './auth.ts';
import type { Db } from './db.ts';

const str = (max: number, min = 0) => z.string().trim().min(min).max(max);
const date = z.string().refine(isDate, 'Enter a valid date (सही तिथि दें)');
const optDate = z.union([date, z.literal('').transform(() => null), z.null()]).default(null);
const ref = z.number().int().positive().nullable().default(null);
const bi = z.object({ hi: str(300), en: str(300) });
const priority = z.enum(['normal', 'urgent', 'immediate']).default('normal');
const mode = z.enum(['hand', 'dak', 'speed', 'email', 'portal', 'messenger']);
const flag = z.coerce.boolean().transform(Number).default(0);

const Body = z.object({
  form: z.enum(['letter', 'do', 'om', 'order', 'circular', 'notice', 'note', 'endorsement', 'minutes', 'certificate']),
  lang: z.enum(['hi', 'en']), templateId: z.string().max(60).optional(), title: str(300), subject: str(1000), refs: z.array(str(500)).max(20), to: str(3000), salutation: str(300),
  paras: z.array(z.string().max(20000)).max(100), table: z.object({ head: z.array(str(200)).max(12), rows: z.array(z.array(str(3000)).max(12)).max(1000) }).nullable(),
  close: str(300), signName: str(200), signDesig: str(500), enclosures: z.array(str(500)).max(50), copyTo: z.array(str(1000)).max(100), fields: z.record(z.string(), z.string().max(10000)),
});
const DocIn = z.object({ body: Body, section: str(40, 1), priority, confidential: flag, file_id: ref, inward_id: ref });
const InwardIn = z.object({
  received_date: date, kind: z.enum(Object.keys(KINDS) as [InwardRow['kind']]), sender: str(1000, 1), sender_ref: str(200).default(''), sender_date: z.union([date, z.literal('')]).default(''), subject: str(1000, 1),
  mode, section: str(40, 1), assigned_to: ref, priority, due_date: optDate, file_id: ref, confidential: flag, in_reply_to: ref,
});
const FileIn = z.object({ subject: str(500, 1), section: str(40, 1), index_head: str(200).default(''), keywords: str(500).default(''), retention: z.enum(Object.keys(RETENTION) as [string]), location: str(200).default('') });
const Settings = z.object({
  govt: bi, office: z.object({ hi: str(300, 1), en: str(300, 1) }), place: bi, address: str(300), phone: str(100), email: str(200), salutation: bi,
  signatories: z.array(z.object({ name: bi, desig: bi })).min(1).max(30), sections: z.array(z.object({ code: str(40, 1), hi: str(100), en: str(100) })).min(1).max(60),
  letterFormat: str(100).refine(s => s.includes('{seq}'), 'The letter number format must contain {seq}'), fileFormat: str(100).refine(s => s.includes('{seq}') && s.includes('{year}'), 'The file number format must contain {seq} and {year}'),
  yearBasis: z.enum(['calendar', 'financial']), physicalApproval: z.boolean(), houseStyle: str(5000),
});
const Username = z.string().trim().regex(/^[\w.-]{3,40}$/, 'User name: 3 to 40 English letters, digits, dot or dash');
const Password = z.string().min(10, 'Password: at least 10 characters (कम से कम 10 अक्षर)').max(200);
const UserIn = z.object({ username: Username, name: str(200, 1), designation: str(200).default(''), role: z.enum(['admin', 'officer', 'clerk', 'viewer']), section: str(40).default('') });

const like = (q: string) => `%${q.replace(/[\\%_]/g, '\\$&')}%`;
const sniff = (b: Buffer) => b.subarray(0, 5).toString('latin1') === '%PDF-' ? 'application/pdf' : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'image/jpeg' : b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' ? 'image/png' : null;

export function createApp(db: Db, opts: { setupCode: string; dev?: boolean }) {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY) app.set('trust proxy', /^\d+$/.test(process.env.TRUST_PROXY) ? +process.env.TRUST_PROXY : process.env.TRUST_PROXY);
  app.use(helmet({
    contentSecurityPolicy: opts.dev ? false : { directives: { defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'data:', 'blob:'], fontSrc: ["'self'", 'data:'], connectSrc: ["'self'"], objectSrc: ["'none'"], frameAncestors: ["'self'"], upgradeInsecureRequests: null } },
    // Offices often run this over plain http on the LAN. The https proxy in front should set HSTS.
    strictTransportSecurity: false, crossOriginOpenerPolicy: false, originAgentCluster: false,
  }));

  const api = express.Router();
  app.use('/api', api);
  api.use((_q, r, n) => { r.set('Cache-Control', 'no-store'); n(); });
  api.use(loadUser(db));
  // A page on another site can neither set this header nor send the SameSite cookie.
  api.use((q, _r, n) => (q.method === 'GET' || q.get('x-office') === '1' ? n() : n(new HttpError(403, 'Request refused'))));
  const small = express.json({ limit: '100kb' }), large = express.json({ limit: '15mb' });
  api.use((q, r, n) => (q.user ? large : small)(q, r, n));

  const settings = () => JSON.parse(db.get<{ v: string }>("SELECT v FROM settings WHERE k='office'")?.v || 'null') as OfficeSettings;
  const audit = (q: Request, action: string, kind: string, id: number | null, detail = '') =>
    void db.insert('audit', { at: new Date().toISOString(), user_id: q.user?.id ?? null, user_name: q.user?.name ?? '-', action, kind, ref: id, detail: detail.slice(0, 4000) });
  const id = (q: Request) => { const n = Number(q.params.id); if (!Number.isInteger(n) || n < 1) throw new HttpError(404, 'Not found (नहीं मिला)'); return n; };
  const canWrite = need('admin', 'officer', 'clerk'), canApprove = need('admin', 'officer'), admin = need('admin');
  const senior = (q: Request) => ['admin', 'officer'].includes(q.user!.role);
  /** Confidential papers are shown to officers, the person who made the entry and the person it is marked to. */
  const visible = (q: Request, t: 'd' | 'i') => senior(q) ? '1=1' : `(${t}.confidential=0 OR ${t}.created_by=${q.user!.id}${t === 'i' ? ` OR i.assigned_to=${q.user!.id}` : ''})`;
  const DOC = 'SELECT d.*, f.file_no, u.name creator, i.diary_no||\'/\'||i.year diary FROM documents d JOIN users u ON u.id=d.created_by LEFT JOIN files f ON f.id=d.file_id LEFT JOIN inward i ON i.id=d.inward_id';
  const INW = 'SELECT i.*, f.file_no, u.name assignee FROM inward i LEFT JOIN files f ON f.id=i.file_id LEFT JOIN users u ON u.id=i.assigned_to';
  const doc = (q: Request, n = id(q)) => {
    const r = db.get<Omit<DocRow, 'body'> & { body: string }>(`${DOC} WHERE d.id=? AND ${visible(q, 'd')}`, n);
    if (!r) throw new HttpError(404, 'Document not found (दस्तावेज नहीं मिला)');
    return { ...r, body: JSON.parse(r.body) } as DocRow;
  };
  const inw = (q: Request, n = id(q)) => {
    const r = db.get<InwardRow>(`${INW} WHERE i.id=? AND ${visible(q, 'i')}`, n);
    if (!r) throw new HttpError(404, 'Letter not found (पत्र नहीं मिला)');
    return r;
  };
  const file = (n: number) => { const r = db.get<FileRow>('SELECT * FROM files WHERE id=?', n); if (!r) throw new HttpError(404, 'File not found (संचिका नहीं मिली)'); return r; };
  const checkRefs = (q: Request, x: { file_id?: number | null; inward_id?: number | null; in_reply_to?: number | null; assigned_to?: number | null }) => {
    if (x.file_id) file(x.file_id);
    if (x.inward_id) inw(q, x.inward_id);
    if (x.in_reply_to && doc(q, x.in_reply_to).status !== 'dispatched') throw new HttpError(400, 'Only an issued letter can be marked as answered');
    if (x.assigned_to && !db.get('SELECT 1 FROM users WHERE id=? AND active=1', x.assigned_to)) throw new HttpError(400, 'That user is not active');
  };
  const page = (q: Request) => ({ limit: Math.min(Math.max(Number(q.query.limit) || 50, 1), 5000), offset: Math.max(Number(q.query.offset) || 0, 0) });
  const S = (q: Request, k: string) => (typeof q.query[k] === 'string' ? (q.query[k] as string).trim().slice(0, 200) : '');
  function list(q: Request, base: string, where: string[], args: (string | number)[], order: string) {
    const w = ' WHERE ' + (where.join(' AND ') || '1=1'), p = page(q);
    return { total: db.get<{ n: number }>(`SELECT count(*) n FROM (${base}${w})`, ...args)!.n, rows: db.all(`${base}${w} ORDER BY ${order} LIMIT ? OFFSET ?`, ...args, p.limit, p.offset) };
  }

  // ------------------------------------------------------------ Sign-in
  const loginLimit = rateLimit({ windowMs: 15 * 60_000, limit: 10, skipSuccessfulRequests: true, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Wait 15 minutes (15 मिनट बाद प्रयास करें)' } });
  const needsSetup = () => !db.get('SELECT 1 FROM users LIMIT 1');
  api.get('/health', (_q, r) => { db.get('SELECT 1'); r.json({ ok: true }); });
  api.get('/me', (q, r) => { r.json({ setup: needsSetup(), user: q.user || null, settings: q.user ? settings() : null, ai: ai.aiReady, today: todayIST() }); });
  api.post('/setup', loginLimit, async (q, r) => {
    const b = z.object({ code: z.string(), username: Username, password: Password, name: str(200, 1), designation: str(200).default(''), settings: Settings }).parse(q.body);
    if (b.code.trim() !== opts.setupCode) throw new HttpError(403, 'The setup code is wrong. It is printed in the server log (सेटअप कोड गलत है)');
    const password = await hashPassword(b.password);
    const uid = db.tx(() => {
      if (!needsSetup()) throw new HttpError(409, 'Setup is already complete');
      db.insert('settings', { k: 'office', v: JSON.stringify(b.settings) });
      const n = db.insert('users', { username: b.username, name: b.name, designation: b.designation, role: 'admin', password, created_at: new Date().toISOString() });
      audit(q, 'setup', 'settings', null, b.settings.office.en);
      return n;
    });
    startSession(db, q, r, uid);
    r.json({ ok: true });
  });
  api.post('/login', loginLimit, async (q, r) => {
    const b = z.object({ username: z.string().max(100), password: z.string().max(200) }).parse(q.body);
    const u = db.get<{ id: number; password: string; active: number; name: string }>('SELECT * FROM users WHERE username=?', b.username.trim());
    if (!(await checkPassword(b.password, u?.password || DUMMY)) || !u?.active) {
      audit(q, 'login failed', 'users', u?.id ?? null, b.username.slice(0, 40));
      throw new HttpError(401, 'Wrong user name or password (यूजर नाम या पासवर्ड गलत है)');
    }
    startSession(db, q, r, u.id);
    db.insert('audit', { at: new Date().toISOString(), user_id: u.id, user_name: u.name, action: 'login', kind: 'users', ref: u.id });
    r.json({ ok: true });
  });
  api.post('/logout', (q, r) => { endSession(db, q, r); r.json({ ok: true }); });

  api.use(need());
  api.post('/password', loginLimit, async (q, r) => {
    const b = z.object({ current: z.string().max(200), next: Password }).parse(q.body);
    if (!(await checkPassword(b.current, db.get<{ password: string }>('SELECT password FROM users WHERE id=?', q.user!.id)!.password))) throw new HttpError(400, 'The current password is wrong (वर्तमान पासवर्ड गलत है)');
    db.update('users', q.user!.id, { password: await hashPassword(b.next) });
    db.run('DELETE FROM sessions WHERE user_id=?', q.user!.id);
    startSession(db, q, r, q.user!.id);
    audit(q, 'password changed', 'users', q.user!.id);
    r.json({ ok: true });
  });

  // ------------------------------------------------- Users and settings
  api.get('/users', (_q, r) => { r.json(db.all('SELECT id,username,name,designation,role,section,active FROM users ORDER BY active DESC, name')); });
  api.post('/users', admin, async (q, r) => {
    const { password, ...b } = UserIn.extend({ password: Password }).parse(q.body);
    const hash = await hashPassword(password);
    if (db.get('SELECT 1 FROM users WHERE username=?', b.username)) throw new HttpError(409, 'This user name is taken (यह यूजर नाम पहले से है)');
    const n = db.insert('users', { ...b, password: hash, created_at: new Date().toISOString() });
    audit(q, 'user created', 'users', n, `${b.username} (${b.role})`);
    r.status(201).json({ id: n });
  });
  api.patch('/users/:id', admin, async (q, r) => {
    const { password, ...b } = UserIn.omit({ username: true }).extend({ active: z.coerce.boolean().transform(Number), password: Password.optional() }).parse(q.body), n = id(q);
    const hash: Record<string, string> = password ? { password: await hashPassword(password) } : {};
    db.tx(() => {
      db.update('users', n, { ...b, ...hash });
      if (!db.get("SELECT 1 FROM users WHERE role='admin' AND active=1")) throw new HttpError(400, 'At least one active administrator is needed (एक सक्रिय व्यवस्थापक आवश्यक है)');
      if (password || !b.active) db.run('DELETE FROM sessions WHERE user_id=?', n);
      audit(q, 'user changed', 'users', n, `${b.name}, ${b.role}, ${b.active ? 'active' : 'inactive'}${password ? ', password reset' : ''}`);
    });
    r.json({ ok: true });
  });
  api.put('/settings', admin, (q, r) => {
    const b = Settings.parse(q.body);
    db.run("UPDATE settings SET v=? WHERE k='office'", JSON.stringify(b));
    audit(q, 'settings changed', 'settings', null);
    r.json(b);
  });
  const REGISTERS = { outward: ['documents', 'seq'], inward: ['inward', 'diary_no'], files: ['files', 'seq'] } as const;
  api.get('/counters', admin, (_q, r) => {
    const year = yearLabel(todayIST(), settings().yearBasis);
    r.json({ year, next: Object.fromEntries(Object.keys(REGISTERS).map(k => [k, (db.get<{ last: number }>('SELECT last FROM counters WHERE register=? AND year=?', k, year)?.last ?? 0) + 1])) });
  });
  api.put('/counters', admin, (q, r) => {
    const b = z.object({ register: z.enum(['outward', 'inward', 'files']), next: z.number().int().min(1).max(9_999_999) }).parse(q.body);
    const year = yearLabel(todayIST(), settings().yearBasis), [t, c] = REGISTERS[b.register];
    db.tx(() => {
      const used = db.get<{ m: number | null }>(`SELECT max(${c}) m FROM ${t} WHERE year=?`, year)!.m ?? 0;
      if (b.next <= used) throw new HttpError(400, `Number ${used} is already used. Enter ${used + 1} or more (${used + 1} या अधिक दें)`);
      db.run('INSERT INTO counters VALUES(?,?,?) ON CONFLICT DO UPDATE SET last=excluded.last', b.register, year, b.next - 1);
      audit(q, 'next number set', b.register, null, `${year}: ${b.next}`);
    });
    r.json({ ok: true });
  });

  // ------------------------------------------------------ Inward register
  api.get('/inward', (q, r) => {
    const w = [visible(q, 'i')], a: (string | number)[] = [], s = S(q, 'q');
    if (s) { w.push("(i.subject LIKE ? ESCAPE '\\' OR i.sender LIKE ? ESCAPE '\\' OR i.sender_ref LIKE ? ESCAPE '\\' OR i.diary_no||'/'||i.year LIKE ? ESCAPE '\\')"); a.push(like(s), like(s), like(s), like(s)); }
    for (const [k, c] of [['status', 'i.status'], ['kind', 'i.kind'], ['section', 'i.section']]) if (S(q, k)) { w.push(c + '=?'); a.push(S(q, k)); }
    if (S(q, 'mine')) { w.push('i.assigned_to=?'); a.push(q.user!.id); }
    if (S(q, 'overdue')) { w.push("i.status='open' AND i.due_date<?"); a.push(todayIST()); }
    if (isDate(S(q, 'from'))) { w.push('i.received_date>=?'); a.push(S(q, 'from')); }
    if (isDate(S(q, 'to'))) { w.push('i.received_date<=?'); a.push(S(q, 'to')); }
    r.json(list(q, INW, w, a, 'i.id DESC'));
  });
  api.post('/inward', canWrite, (q, r) => {
    const b = InwardIn.parse(q.body), t = todayIST();
    if (b.received_date > t) throw new HttpError(400, 'The date of receipt is in the future (प्राप्ति तिथि भविष्य की है)');
    checkRefs(q, b);
    const days = KINDS[b.kind].days, year = yearLabel(b.received_date, settings().yearBasis);
    const out = db.tx(() => {
      const diary_no = db.next('inward', year);
      const n = db.insert('inward', { ...b, due_date: b.due_date ?? (days ? addDays(b.received_date, days) : null), year, diary_no, created_by: q.user!.id, created_at: new Date().toISOString() });
      if (b.in_reply_to) db.update('documents', b.in_reply_to, { replied_on: b.received_date });
      audit(q, 'letter received', 'inward', n, `${diary_no}/${year}: ${b.subject}`);
      return { id: n, diary: `${diary_no}/${year}` };
    });
    r.status(201).json(out);
  });
  api.get('/inward/:id', (q, r) => {
    const x = inw(q);
    r.json({ ...x, documents: db.all(`SELECT d.id,d.status,d.subject,d.letter_no,d.dispatch_date,d.form FROM documents d WHERE d.inward_id=? AND ${visible(q, 'd')} ORDER BY d.id`, x.id), history: history('inward', x.id) });
  });
  api.patch('/inward/:id', canWrite, (q, r) => {
    const x = inw(q), b = InwardIn.omit({ received_date: true, in_reply_to: true }).parse(q.body);
    const before: Record<string, unknown> = { ...x };
    checkRefs(q, b);
    if (x.confidential && !b.confidential && !senior(q)) throw new HttpError(403, 'Only an officer can remove the confidential mark');
    const changed = Object.entries(b).filter(([k, v]) => before[k] !== v).map(([k, v]) => `${k}: ${before[k] ?? '-'} → ${v ?? '-'}`);
    db.tx(() => { db.update('inward', x.id, b); if (changed.length) audit(q, 'entry changed', 'inward', x.id, changed.join('; ')); });
    r.json({ ok: true });
  });
  api.post('/inward/:id/dispose', canWrite, (q, r) => {
    const x = inw(q), b = z.object({ remark: str(1000, 1) }).parse(q.body);
    if (x.status === 'disposed') throw new HttpError(409, 'Already disposed (पहले से निष्पादित)');
    db.tx(() => { db.update('inward', x.id, { status: 'disposed', disposal: b.remark, disposed_date: todayIST() }); audit(q, 'disposed', 'inward', x.id, b.remark); });
    r.json({ ok: true });
  });
  api.post('/inward/:id/reopen', canWrite, (q, r) => {
    const x = inw(q), b = z.object({ remark: str(1000, 1) }).parse(q.body);
    db.tx(() => { db.update('inward', x.id, { status: 'open', disposal: null, disposed_date: null }); audit(q, 'reopened', 'inward', x.id, b.remark); });
    r.json({ ok: true });
  });

  // ---------------------------------------------- Documents and dispatch
  const history = (kind: string, n: number) => db.all('SELECT at,user_name,action,detail FROM audit WHERE kind=? AND ref=? ORDER BY id', kind, n);
  const recipient = (b: Pick<DocBody, 'to'>) => b.to.split('\n').map(s => s.trim()).filter(Boolean).join(' ').slice(0, 300);
  api.get('/documents', (q, r) => {
    const w = [visible(q, 'd')], a: (string | number)[] = [], s = S(q, 'q'), st = S(q, 'status');
    if (s) { w.push("(d.subject LIKE ? ESCAPE '\\' OR d.recipient LIKE ? ESCAPE '\\' OR d.letter_no LIKE ? ESCAPE '\\' OR d.tracking LIKE ? ESCAPE '\\')"); a.push(like(s), like(s), like(s), like(s)); }
    if (st) { const l = st.split(','); w.push(`d.status IN(${l.map(() => '?')})`); a.push(...l); }
    if (S(q, 'section')) { w.push('d.section=?'); a.push(S(q, 'section')); }
    if (S(q, 'register')) w.push('d.letter_no IS NOT NULL');
    if (S(q, 'awaiting')) w.push("d.status='dispatched' AND d.reply_due IS NOT NULL AND d.replied_on IS NULL");
    if (S(q, 'awaiting') === 'late') { w.push('d.reply_due<?'); a.push(todayIST()); }
    if (isDate(S(q, 'from'))) { w.push('d.dispatch_date>=?'); a.push(S(q, 'from')); }
    if (isDate(S(q, 'to'))) { w.push('d.dispatch_date<=?'); a.push(S(q, 'to')); }
    const out = list(q, DOC, w, a, S(q, 'register') || S(q, 'awaiting') ? 'd.dispatch_date DESC, d.seq DESC' : 'd.updated_at DESC');
    r.json({ ...out, rows: out.rows.map(({ body: _b, ...x }) => x), postage: S(q, 'register') ? db.get<{ s: number }>(`SELECT coalesce(sum(d.postage),0) s FROM documents d WHERE ${w.join(' AND ')}`, ...a)!.s : undefined });
  });
  api.post('/documents', canWrite, (q, r) => {
    const b = DocIn.parse(q.body), now = new Date().toISOString();
    checkRefs(q, b);
    const n = db.tx(() => {
      const n = db.insert('documents', { ...b, body: JSON.stringify(b.body), form: b.body.form, lang: b.body.lang, subject: b.body.subject, recipient: recipient(b.body), created_by: q.user!.id, created_at: now, updated_at: now });
      audit(q, 'draft created', 'documents', n, b.body.subject);
      return n;
    });
    r.status(201).json({ id: n, version: 1 });
  });
  api.get('/documents/:id', (q, r) => { const d = doc(q); r.json({ ...d, history: history('documents', d.id) }); });
  api.put('/documents/:id', canWrite, (q, r) => {
    const d = doc(q), { version, ...b } = DocIn.extend({ version: z.number().int() }).parse(q.body);
    if (!(['draft', 'returned'].includes(d.status) || (d.status === 'submitted' && senior(q)))) throw new HttpError(409, 'This paper cannot be edited now (अभी संपादन संभव नहीं)');
    if (d.version !== version) throw new HttpError(409, 'Someone else changed this paper after you opened it. Copy your text and reload (किसी अन्य ने इसे बदला है)');
    checkRefs(q, b);
    if (d.confidential && !b.confidential && !senior(q)) throw new HttpError(403, 'Only an officer can remove the confidential mark');
    db.tx(() => {
      db.update('documents', d.id, { ...b, body: JSON.stringify(b.body), form: b.body.form, lang: b.body.lang, subject: b.body.subject, recipient: recipient(b.body), version: version + 1, updated_at: new Date().toISOString() });
      if (d.status === 'submitted') audit(q, 'edited during approval', 'documents', d.id);
    });
    r.json({ id: d.id, version: version + 1 });
  });
  api.delete('/documents/:id', canWrite, (q, r) => {
    const d = doc(q);
    if (!['draft', 'returned'].includes(d.status) || d.letter_no) throw new HttpError(409, 'Only a draft can be deleted (केवल प्रारूप हटाया जा सकता है)');
    if (d.created_by !== q.user!.id && !senior(q)) throw new HttpError(403, 'Only the author or an officer can delete this draft');
    db.tx(() => { db.run("DELETE FROM attachments WHERE kind='documents' AND ref=?", d.id); db.run('DELETE FROM documents WHERE id=?', d.id); audit(q, 'draft deleted', 'documents', d.id, d.subject); });
    r.json({ ok: true });
  });
  const errors = (b: DocBody) => { const e = checkDoc(b).filter(f => f.level === 'error'); if (e.length) throw new HttpError(400, e.map(x => `${x.en} (${x.hi})`).join('. ')); };
  const from = (d: DocRow, ...s: string[]) => { if (!s.includes(d.status)) throw new HttpError(409, `This step is not possible: the paper is "${d.status}" (यह चरण अभी संभव नहीं)`); };
  const step = (d: DocRow, x: Parameters<Db['update']>[2]) => db.update('documents', d.id, { ...x, updated_at: new Date().toISOString(), version: d.version + 1 });
  api.post('/documents/:id/submit', canWrite, (q, r) => {
    const d = doc(q); from(d, 'draft', 'returned'); errors(d.body);
    db.tx(() => { step(d, { status: 'submitted', remark: null }); audit(q, 'sent for approval', 'documents', d.id); });
    r.json({ ok: true });
  });
  api.post('/documents/:id/return', canApprove, (q, r) => {
    const d = doc(q), b = z.object({ remark: str(2000, 1) }).parse(q.body); from(d, 'submitted', 'approved');
    db.tx(() => { step(d, { status: 'returned', remark: b.remark, approved_by: null, approved_name: null, approved_date: null, approval_mode: null }); audit(q, 'returned', 'documents', d.id, b.remark); });
    r.json({ ok: true });
  });
  api.post('/documents/:id/approve', canWrite, (q, r) => {
    const d = doc(q), b = z.object({ paper: z.boolean().default(false), by: str(200).default(''), date: date.optional(), remark: str(2000).default('') }).parse(q.body);
    if (b.paper) {
      if (!senior(q) && !settings().physicalApproval) throw new HttpError(403, 'Recording paper approval is switched off (कागजी अनुमोदन की प्रविष्टि बंद है)');
      if (!b.by || !b.date || b.date > todayIST()) throw new HttpError(400, 'Enter who signed and a valid date (हस्ताक्षरकर्ता एवं सही तिथि दें)');
      from(d, 'draft', 'returned', 'submitted');
    } else {
      if (!senior(q)) throw new HttpError(403, 'Only an officer can approve (केवल पदाधिकारी अनुमोदन कर सकते हैं)');
      from(d, 'draft', 'returned', 'submitted');
    }
    errors(d.body);
    const name = b.paper ? b.by : [q.user!.name, q.user!.designation].filter(Boolean).join(', ');
    db.tx(() => {
      step(d, { status: 'approved', approved_by: b.paper ? null : q.user!.id, approved_name: name, approved_date: b.paper ? b.date! : todayIST(), approval_mode: b.paper ? 'paper' : 'online', remark: b.remark || null });
      audit(q, b.paper ? 'paper approval recorded' : 'approved', 'documents', d.id, [name, b.remark].filter(Boolean).join(': '));
    });
    r.json({ ok: true });
  });
  const Dispatch = z.object({ mode, tracking: str(100).default(''), postage: z.number().min(0).max(100000).default(0), reply_due: optDate, dispose: z.boolean().default(false) });
  const number = (section: string) => {
    const o = settings(), dispatch_date = todayIST(), year = yearLabel(dispatch_date, o.yearBasis), seq = db.next('outward', year);
    return { year, seq, dispatch_date, letter_no: o.letterFormat.replace('{seq}', () => String(seq)).replace('{section}', () => section).replace('{year}', () => year) };
  };
  api.post('/documents/:id/dispatch', canWrite, (q, r) => {
    const { dispose, ...b } = Dispatch.parse(q.body), d = doc(q);
    if (d.form === 'note') throw new HttpError(400, 'A note sheet stays on the file and is not dispatched (टिप्पणी निर्गत नहीं होती)');
    const out = db.tx(() => {
      const cur = doc(q); from(cur, 'approved'); errors(cur.body);
      const no = number(cur.section);
      step(cur, { ...no, ...b, status: 'dispatched' });
      audit(q, 'dispatched', 'documents', d.id, `${no.letter_no} (${no.year}), ${b.mode}`);
      if (dispose && cur.inward_id) {
        const i = db.get<InwardRow>('SELECT * FROM inward WHERE id=?', cur.inward_id)!;
        if (i.status === 'open') { db.update('inward', i.id, { status: 'disposed', disposal: `Replied by letter ${no.letter_no}`, disposed_date: no.dispatch_date }); audit(q, 'disposed', 'inward', i.id, `Replied by letter ${no.letter_no}`); }
      }
      return no;
    });
    r.json(out);
  });
  api.post('/documents/direct', canWrite, (q, r) => {
    const { dispose: _d, ...b } = Dispatch.extend({ subject: str(1000, 1), to: str(1000, 1), section: str(40, 1), by: str(200, 1), file_id: ref, confidential: flag }).parse(q.body), now = new Date().toISOString();
    checkRefs(q, b);
    const { to, by, ...row } = b;
    const body: DocBody = { form: 'external', lang: 'hi', title: '', subject: b.subject, refs: [], to, salutation: '', paras: [], table: null, close: '', signName: '', signDesig: by, enclosures: [], copyTo: [], fields: {} };
    r.status(201).json(db.tx(() => {
      const no = number(b.section);
      const n = db.insert('documents', { ...row, ...no, body: JSON.stringify(body), form: 'external', lang: 'hi', recipient: recipient(body), priority: 'normal', status: 'dispatched', approved_name: by, approved_date: no.dispatch_date, approval_mode: 'paper', created_by: q.user!.id, created_at: now, updated_at: now });
      audit(q, 'direct dispatch entry', 'documents', n, `${no.letter_no} (${no.year})`);
      return { id: n, ...no };
    }));
  });
  api.post('/documents/:id/cancel', canApprove, (q, r) => {
    const d = doc(q), b = z.object({ remark: str(1000, 1) }).parse(q.body); from(d, 'dispatched', 'approved', 'submitted');
    db.tx(() => {
      step(d, { status: 'cancelled', remark: b.remark }); audit(q, 'cancelled', 'documents', d.id, b.remark);
      // The letter it answered is pending again, or nobody would follow it up.
      const i = d.letter_no && d.inward_id ? db.get<InwardRow>('SELECT * FROM inward WHERE id=?', d.inward_id) : null;
      if (i?.status === 'disposed' && i.disposal === `Replied by letter ${d.letter_no}`) {
        db.update('inward', i.id, { status: 'open', disposal: null, disposed_date: null }); audit(q, 'reopened', 'inward', i.id, `Letter ${d.letter_no} was cancelled`);
      }
    });
    r.json({ ok: true });
  });
  api.post('/documents/:id/replied', canWrite, (q, r) => {
    const d = doc(q), b = z.object({ date }).parse(q.body); from(d, 'dispatched');
    db.tx(() => { step(d, { replied_on: b.date }); audit(q, 'reply received', 'documents', d.id, b.date); });
    r.json({ ok: true });
  });

  // ------------------------------------------------------- File register
  api.get('/files', (q, r) => {
    const w: string[] = [], a: (string | number)[] = [], s = S(q, 'q');
    if (s) { w.push("(subject LIKE ? ESCAPE '\\' OR file_no LIKE ? ESCAPE '\\' OR keywords LIKE ? ESCAPE '\\' OR index_head LIKE ? ESCAPE '\\' OR holder LIKE ? ESCAPE '\\')"); a.push(...Array(5).fill(like(s))); }
    for (const k of ['status', 'section']) if (S(q, k)) { w.push(k + '=?'); a.push(S(q, k)); }
    if (S(q, 'review')) { w.push("status='closed' AND review_date<=?"); a.push(todayIST()); }
    r.json(list(q, 'SELECT * FROM files', w, a, S(q, 'index') ? 'index_head, subject' : 'id DESC'));
  });
  api.post('/files', canWrite, (q, r) => {
    const b = FileIn.parse(q.body), o = settings(), t = todayIST(), year = yearLabel(t, o.yearBasis);
    r.status(201).json(db.tx(() => {
      const seq = db.next('files', year);
      const file_no = o.fileFormat.replace('{seq}', () => String(seq)).replace('{section}', () => b.section).replace('{year}', () => year);
      const n = db.insert('files', { ...b, year, seq, file_no, holder: q.user!.name, held_since: t, opened_date: t, created_by: q.user!.id });
      audit(q, 'file opened', 'files', n, file_no);
      return { id: n, file_no };
    }));
  });
  api.get('/files/:id', (q, r) => {
    const f = file(id(q));
    r.json({ ...f, movements: db.all('SELECT m.*, u.name by_name FROM movements m JOIN users u ON u.id=m.by_user WHERE file_id=? ORDER BY m.id', f.id),
      documents: db.all(`SELECT d.id,d.form,d.status,d.subject,d.letter_no,d.dispatch_date,d.created_at FROM documents d WHERE d.file_id=? AND ${visible(q, 'd')} ORDER BY d.id`, f.id),
      inward: db.all(`SELECT i.id,i.diary_no,i.year,i.received_date,i.sender,i.subject,i.status FROM inward i WHERE i.file_id=? AND ${visible(q, 'i')} ORDER BY i.id`, f.id), history: history('files', f.id) });
  });
  api.patch('/files/:id', canWrite, (q, r) => {
    const f = file(id(q)), b = FileIn.omit({ section: true }).parse(q.body);
    const years = RETENTION[b.retention].years;
    db.tx(() => { db.update('files', f.id, { ...b, review_date: f.closed_date && years ? addDays(f.closed_date, Math.ceil(years * 365.25)) : null }); audit(q, 'file index changed', 'files', f.id, `${b.subject}; ${b.retention}; ${b.location}`); });
    r.json({ ok: true });
  });
  api.post('/files/:id/move', canWrite, (q, r) => {
    const f = file(id(q)), b = z.object({ to: str(200, 1), remark: str(500).default('') }).parse(q.body);
    if (f.status === 'closed') throw new HttpError(409, 'Reopen the file before moving it (पहले संचिका पुनः खोलें)');
    if (b.to === f.holder) throw new HttpError(400, 'The file is already there (संचिका पहले से वहीं है)');
    db.tx(() => { db.insert('movements', { file_id: f.id, from_holder: f.holder, to_holder: b.to, remark: b.remark, moved_date: todayIST(), by_user: q.user!.id }); db.update('files', f.id, { holder: b.to, held_since: todayIST() }); });
    r.json({ ok: true });
  });
  api.post('/files/:id/:act(close|reopen)', canWrite, (q, r) => {
    const f = file(id(q)), t = todayIST(), years = RETENTION[f.retention]?.years;
    if (q.params.act === 'close') {
      if (f.status === 'closed') throw new HttpError(409, 'Already closed (पहले से बंद)');
      const n = db.get<{ n: number }>("SELECT (SELECT count(*) FROM inward WHERE file_id=?1 AND status='open')+(SELECT count(*) FROM documents WHERE file_id=?1 AND (status IN('draft','submitted','returned') OR (status='approved' AND form<>'note'))) n", f.id)!.n;
      if (n) throw new HttpError(409, `${n} pending paper(s) on this file. Dispose of them first (पहले लंबित पत्रों का निष्पादन करें)`);
      db.tx(() => { db.update('files', f.id, { status: 'closed', closed_date: t, review_date: years ? addDays(t, Math.ceil(years * 365.25)) : null }); audit(q, 'file closed', 'files', f.id); });
    } else db.tx(() => { db.update('files', f.id, { status: 'open', closed_date: null, review_date: null }); audit(q, 'file reopened', 'files', f.id); });

    r.json({ ok: true });
  });

  // --------------------------------------------------------- Attachments
  interface Scan { kind: string; ref: number; name: string; mime: string; data: Uint8Array }
  const parent = (q: Request, kind: string, n: number) => { if (kind === 'inward') inw(q, n); else if (kind === 'documents') doc(q, n); else if (kind === 'files') file(n); else throw new HttpError(404, 'Not found'); };
  api.get('/attachments/:id', (q, r) => {
    const a = db.get<Scan>('SELECT * FROM attachments WHERE id=?', id(q));
    if (!a) throw new HttpError(404, 'Not found (नहीं मिला)');
    parent(q, a.kind, a.ref);
    r.set({ 'Content-Type': a.mime, 'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(a.name)}`, 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" });
    r.end(Buffer.from(a.data));
  });
  api.get('/:kind/:id/attachments', (q, r) => { parent(q, q.params.kind, id(q)); r.json(db.all('SELECT id,name,mime,size,label,created_at FROM attachments WHERE kind=? AND ref=? ORDER BY id', q.params.kind, id(q))); });
  api.post('/:kind/:id/attachments', canWrite, express.raw({ type: 'application/octet-stream', limit: '15mb' }), (q, r) => {
    const n = id(q); parent(q, q.params.kind, n);
    const data = q.body as Buffer, mime = Buffer.isBuffer(data) ? sniff(data) : null;
    if (!mime) throw new HttpError(400, 'Only PDF, JPG and PNG scans can be attached (केवल PDF, JPG, PNG)');
    const name = (S(q, 'name') || 'scan').replace(/[\\/\r\n]/g, '_');
    db.tx(() => { const a = db.insert('attachments', { kind: q.params.kind, ref: n, name, mime, size: data.length, label: S(q, 'label'), data, created_by: q.user!.id, created_at: new Date().toISOString() }); audit(q, 'scan attached', q.params.kind, n, `${name} (#${a})`); });
    r.status(201).json({ ok: true });
  });
  api.delete('/attachments/:id', canApprove, (q, r) => {
    const a = db.get<Pick<Scan, 'kind' | 'ref' | 'name'>>('SELECT kind,ref,name FROM attachments WHERE id=?', id(q));
    if (!a) throw new HttpError(404, 'Not found');
    db.tx(() => { db.run('DELETE FROM attachments WHERE id=?', id(q)); audit(q, 'scan removed', a.kind, a.ref, a.name); });
    r.json({ ok: true });
  });

  // ------------------------------------------------ Office's own formats
  api.get('/templates', (_q, r) => { r.json(db.all<{ id: number; name: string; body: string }>('SELECT id,name,body FROM templates ORDER BY name').map(t => ({ ...t, body: JSON.parse(t.body) }))); });
  api.post('/templates', canWrite, (q, r) => {
    const b = z.object({ name: str(200, 1), body: Body }).parse(q.body);
    r.status(201).json({ id: db.insert('templates', { name: b.name, body: JSON.stringify(b.body), created_by: q.user!.id, created_at: new Date().toISOString() }) });
  });
  api.delete('/templates/:id', canApprove, (q, r) => { db.run('DELETE FROM templates WHERE id=?', id(q)); audit(q, 'format deleted', 'templates', id(q)); r.json({ ok: true }); });

  // ------------------------------------------------- Monitoring, search
  api.get('/dashboard', (q, r) => {
    const t = todayIST(), v = visible(q, 'i'), dv = visible(q, 'd'), n = (sql: string, ...a: (string | number)[]) => db.get<{ n: number }>(`SELECT count(*) n FROM ${sql}`, ...a)!.n;
    r.json({
      today: t,
      counts: {
        open: n(`inward i WHERE i.status='open' AND ${v}`), overdue: n(`inward i WHERE i.status='open' AND i.due_date<? AND ${v}`, t), mine: n(`inward i WHERE i.status='open' AND i.assigned_to=? AND ${v}`, q.user!.id),
        submitted: n(`documents d WHERE d.status='submitted' AND ${dv}`), approved: n(`documents d WHERE d.status='approved' AND d.form<>'note' AND ${dv}`), returned: n(`documents d WHERE d.status='returned' AND d.created_by=?`, q.user!.id),
        awaiting: n(`documents d WHERE d.status='dispatched' AND d.reply_due<? AND d.replied_on IS NULL AND ${dv}`, t), receivedToday: n('inward WHERE received_date=?', t), sentToday: n('documents WHERE dispatch_date=?', t),
        review: n("files WHERE status='closed' AND review_date<=?", t),
      },
      due: db.all(`${INW} WHERE i.status='open' AND i.due_date IS NOT NULL AND i.due_date<=? AND ${v} ORDER BY i.due_date LIMIT 15`, addDays(t, 7)),
      replies: db.all(`SELECT d.id,d.subject,d.recipient,d.letter_no,d.dispatch_date,d.reply_due FROM documents d WHERE d.status='dispatched' AND d.reply_due<=? AND d.replied_on IS NULL AND ${dv} ORDER BY d.reply_due LIMIT 10`, addDays(t, 3)),
      stuck: db.all("SELECT id,file_no,subject,holder,held_since FROM files WHERE status='open' AND held_since<=? AND EXISTS(SELECT 1 FROM movements WHERE file_id=files.id) ORDER BY held_since LIMIT 10", addDays(t, -7)),
      sections: db.all(`SELECT i.section, count(*) open, sum(CASE WHEN i.due_date<? THEN 1 ELSE 0 END) overdue, min(i.received_date) oldest FROM inward i WHERE i.status='open' AND ${v} GROUP BY i.section ORDER BY overdue DESC, open DESC`, t),
    });
  });
  api.get('/search', (q, r) => {
    const s = S(q, 'q'); if (s.length < 2) return void r.json({ inward: [], documents: [], files: [] });
    const l = like(s);
    r.json({
      inward: db.all(`SELECT i.id,i.diary_no,i.year,i.subject,i.sender,i.received_date FROM inward i WHERE ${visible(q, 'i')} AND (i.subject LIKE ?1 ESCAPE '\\' OR i.sender LIKE ?1 ESCAPE '\\' OR i.sender_ref LIKE ?1 ESCAPE '\\' OR i.diary_no||'/'||i.year LIKE ?1 ESCAPE '\\') ORDER BY i.id DESC LIMIT 10`, l),
      documents: db.all(`SELECT d.id,d.subject,d.recipient,d.letter_no,d.status,d.dispatch_date FROM documents d WHERE ${visible(q, 'd')} AND (d.subject LIKE ?1 ESCAPE '\\' OR d.recipient LIKE ?1 ESCAPE '\\' OR d.letter_no LIKE ?1 ESCAPE '\\' OR d.body LIKE ?1 ESCAPE '\\') ORDER BY d.id DESC LIMIT 10`, l),
      files: db.all("SELECT id,file_no,subject,holder FROM files WHERE subject LIKE ?1 ESCAPE '\\' OR file_no LIKE ?1 ESCAPE '\\' OR keywords LIKE ?1 ESCAPE '\\' OR index_head LIKE ?1 ESCAPE '\\' ORDER BY id DESC LIMIT 10", l),
    });
  });
  api.get('/audit', admin, (q, r) => { r.json(list(q, 'SELECT * FROM audit', S(q, 'q') ? ["(user_name LIKE ?1 ESCAPE '\\' OR action LIKE ?1 ESCAPE '\\' OR detail LIKE ?1 ESCAPE '\\')"] : [], S(q, 'q') ? [like(S(q, 'q'))] : [], 'id DESC')); });
  api.get('/backup', admin, (q, r) => {
    const p = join(tmpdir(), `office-${randomUUID()}.db`);
    db.run('VACUUM INTO ?', p);
    audit(q, 'backup downloaded', 'settings', null);
    r.download(p, `office-backup-${todayIST()}.db`, () => rmSync(p, { force: true }));
  });

  // ------------------------------------------------------------------ AI
  api.use('/ai', canWrite, rateLimit({ windowMs: 60_000, limit: 15, keyGenerator: q => String(q.user!.id), standardHeaders: true, legacyHeaders: false, message: { error: 'Too many AI requests. Wait a minute (एक मिनट बाद प्रयास करें)' } }));
  const Media = z.object({ mime: z.string().regex(/^(image\/(png|jpeg|webp)|application\/pdf|audio\/[\w.+-]+)$/), data: z.string().max(14_000_000).regex(/^[A-Za-z0-9+/=]+$/) });
  const aiRoute = (fn: (q: Request) => Promise<unknown>) => async (q: Request, r: Response) => { r.json(await fn(q)); };
  api.post('/ai/draft', aiRoute(q => ai.draft(z.object({ form: z.string().max(40), lang: z.enum(['hi', 'en']), instruction: str(6000, 1), subject: str(1000), paras: z.array(z.string().max(20000)).max(100) }).parse(q.body), settings())));
  api.post('/ai/read', aiRoute(q => { const m = Media.parse(q.body); return ai.readLetter(m.mime, m.data); }));
  api.post('/ai/transcribe', aiRoute(q => { const m = Media.parse(q.body); return ai.transcribe(m.mime, m.data); }));
  api.post('/ai/ask', aiRoute(q => ai.ask(z.object({ question: str(2000, 2) }).parse(q.body).question, settings())));

  api.use((_q, _r, n) => n(new HttpError(404, 'Not found (नहीं मिला)')));
  // Express 4 does not catch a rejected async handler, so wrap every handler once.
  type Handler = (q: Request, r: Response, n: (e?: unknown) => void) => unknown;
  for (const layer of api.stack as unknown as { route?: { stack: { handle: Handler }[] } }[]) for (const h of layer.route?.stack || []) {
    const f = h.handle;
    if (f.length < 4) h.handle = (q: Request, r: Response, n: (e?: unknown) => void) => { try { Promise.resolve(f(q, r, n)).catch(n); } catch (e) { n(e); } };
  }
  api.use((e: Error & { type?: string }, _q: Request, r: Response, _n: unknown) => {
    if (r.headersSent) return void r.end();
    if (e instanceof z.ZodError) return void r.status(400).json({ error: e.issues.slice(0, 3).map(i => (i.code === 'custom' || i.code === 'invalid_format' || (i.code === 'too_small' && i.message.startsWith('Password')) ? i.message : `Check "${i.path.join('.')}": ${i.message}`)).join('. ') });
    if (e instanceof HttpError) return void r.status(e.status).json({ error: e.message });
    if (e?.type === 'entity.too.large') return void r.status(413).json({ error: 'The file is larger than 15 MB (फाइल 15 MB से बड़ी है)' });
    if (e?.type === 'entity.parse.failed') return void r.status(400).json({ error: 'Request could not be read' });
    console.error(e);
    r.status(500).json({ error: 'Something went wrong on the server. Nothing was saved (सर्वर त्रुटि)' });
  });
  return app;
}
