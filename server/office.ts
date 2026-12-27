/**
 * Office mode: one register for every computer, with logins and roles. Data lives in one SQLite file
 * on the office's own server. Switched on by OFFICE_DATA_DIR.
 */
import express, { type NextFunction, type Request, type Response } from 'express';
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { appendAudit, type AuditEntry, type DispatchEntry } from '../src/studio/register';
import * as ops from '../src/studio/ops';
import type { Coll, Colls, Tx } from '../src/studio/ops';
import { DEFAULT_PAD, DEFAULT_SIGNATORY, type LetterDraft } from '../src/studio/model';
import * as clean from './clean';

export type Role = 'clerk' | 'officer' | 'admin';
interface UserRow { id: string; username: string; name: string; role: Role; signatoryId: string; active: number; pass: string }
export interface User { id: string; username: string; name: string; role: Role; signatoryId: string; active: boolean }
const pub = (u: UserRow): User => ({ id: u.id, username: u.username, name: u.name, role: u.role, signatoryId: u.signatoryId, active: !!u.active });

class Refused extends Error { constructor(public status: number, m: string) { super(m); } }
const deny = (m: string): never => { throw new Refused(403, m); };
const uid = () => randomBytes(12).toString('hex');
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const SESSION_MS = 12 * 3600_000;
const COLLS: Coll[] = ['letters', 'dispatch', 'receipts', 'files', 'pads', 'signatories'];
const HIDDEN = 'गोपनीय (Confidential)';

const kdf = (pw: string, salt: Buffer) => new Promise<Buffer>((res, rej) => scrypt(pw.normalize('NFC'), salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? rej(e) : res(k))));
export async function hashPassword(pw: unknown): Promise<string> {
  if (typeof pw !== 'string' || pw.length < 10 || pw.length > 200) throw new Refused(400, 'पासवर्ड कम से कम 10 अक्षर का रखें (use a password of at least 10 characters)');
  const salt = randomBytes(16);
  return `${salt.toString('base64')}:${(await kdf(pw, salt)).toString('base64')}`;
}
const DUMMY = `${randomBytes(16).toString('base64')}:${randomBytes(32).toString('base64')}`;
async function checkPassword(pw: string, stored: string) {
  const [s, h] = stored.split(':').map(x => Buffer.from(x, 'base64'));
  return timingSafeEqual(await kdf(pw, s), h);
}

export class OfficeDb {
  db: DatabaseSync;
  constructor(public dir: string) {
    const lite = process.getBuiltinModule?.('node:sqlite') as typeof import('node:sqlite') | undefined;
    if (!lite) throw new Error('Office mode needs Node.js 22.13 or later (कार्यालय मोड हेतु Node.js 22.13+ चाहिए)');
    mkdirSync(path.join(dir, 'backups'), { recursive: true, mode: 0o700 });
    const file = path.join(dir, 'office.db');
    this.db = new lite.DatabaseSync(file);
    try { chmodSync(file, 0o600); } catch { /* Windows */ }
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS items(seq INTEGER PRIMARY KEY, coll TEXT NOT NULL, id TEXT NOT NULL, owner TEXT NOT NULL, rev INTEGER NOT NULL, json TEXT, UNIQUE(coll,id));
      CREATE INDEX IF NOT EXISTS items_rev ON items(rev);
      CREATE TABLE IF NOT EXISTS audit(n INTEGER PRIMARY KEY, rev INTEGER NOT NULL, json TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, name TEXT NOT NULL, role TEXT NOT NULL, signatoryId TEXT NOT NULL, active INTEGER NOT NULL, pass TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user TEXT NOT NULL, expires INTEGER NOT NULL);`);
    if (!this.all('SELECT 1 FROM items LIMIT 1').length) this.write('system', '', t => { t.put('pads', DEFAULT_PAD); t.put('signatories', DEFAULT_SIGNATORY); });
  }
  all<T = any>(sql: string, ...a: SQLInputValue[]) { return this.db.prepare(sql).all(...a) as T[]; }
  one<T = any>(sql: string, ...a: SQLInputValue[]) { return this.db.prepare(sql).get(...a) as T | undefined; }
  run(sql: string, ...a: SQLInputValue[]) { return this.db.prepare(sql).run(...a); }
  rev() { return this.one<{ r: number }>('SELECT max((SELECT ifnull(max(rev),0) FROM items),(SELECT ifnull(max(rev),0) FROM audit)) r')!.r; }

  /** All of `f`, or none of it. IMMEDIATE takes the write lock first, so two people can never read the same last number. */
  write<R>(who: string, owner: string, f: (t: Tx) => R): R {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const rev = this.rev() + 1, now = new Date().toISOString();
      const t: Tx = {
        now, id: uid,
        list: <K extends Coll>(c: K) => this.all<{ json: string }>('SELECT json FROM items WHERE coll=? AND json IS NOT NULL ORDER BY seq', c).map(r => JSON.parse(r.json) as Colls[K]),
        get: <K extends Coll>(c: K, id: string) => { const r = this.one<{ json: string | null }>('SELECT json FROM items WHERE coll=? AND id=?', c, id); return r?.json ? JSON.parse(r.json) as Colls[K] : undefined; },
        put: (c, item) => void this.run('INSERT INTO items(coll,id,owner,rev,json) VALUES(?,?,?,?,?) ON CONFLICT(coll,id) DO UPDATE SET rev=excluded.rev, json=excluded.json', c, item.id, owner, rev, JSON.stringify(item)),
        del: (c, id) => void this.run('UPDATE items SET json=NULL, rev=? WHERE coll=? AND id=?', rev, c, id),
        log: what => {
          const last = this.one<{ json: string }>('SELECT json FROM audit ORDER BY n DESC LIMIT 1');
          const e = appendAudit(last ? [JSON.parse(last.json)] : [], who, what, now).at(-1)!;
          this.run('INSERT INTO audit(rev,json) VALUES(?,?)', rev, JSON.stringify(e));
        },
      };
      const out = f(t);
      this.db.exec('COMMIT');
      return out;
    } catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }

  /** One consistent copy a day, 30 kept. */
  backup(day = new Date().toISOString().slice(0, 10)) {
    const dir = path.join(this.dir, 'backups'), file = path.join(dir, `office-${day}.db`);
    if (existsSync(file)) return;
    this.db.prepare('VACUUM INTO ?').run(file);
    try { chmodSync(file, 0o600); } catch { /* Windows */ }
    readdirSync(dir).filter(f => /^office-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort().slice(0, -30).forEach(f => unlinkSync(path.join(dir, f)));
  }
}

const seesAll = (u: User) => u.role === 'officer';
/** A classified letter is open to its drafter and to officers only. */
const maySee = (u: User, owner: string, d?: LetterDraft) => !d || d.security === 'none' || owner === u.id || seesAll(u);
const approver = (u: User, d: LetterDraft) => u.role !== 'clerk' && !!u.signatoryId && u.signatoryId === d.signatoryId;

function delta(o: OfficeDb, u: User, since: number) {
  const items = o.all<{ coll: Coll; id: string; owner: string; json: string | null }>(`SELECT coll,id,owner,json FROM items WHERE rev>?${since ? '' : ' AND json IS NOT NULL'} ORDER BY seq`, since).map(r => {
    let v = r.json ? JSON.parse(r.json) : null;
    if (v && r.coll === 'letters' && !maySee(u, r.owner, v)) v = null;
    if (v && r.coll === 'signatories' && u.signatoryId !== r.id) delete v.art;
    if (v && r.coll === 'dispatch' && (v as DispatchEntry).secret && !seesAll(u)) {
      const own = o.one<{ owner: string }>("SELECT owner FROM items WHERE coll='letters' AND id=?", v.letterId ?? '');
      if (own?.owner !== u.id) v = { ...v, subject: HIDDEN };
    }
    return { c: r.coll, id: r.id, v };
  });
  return { rev: o.rev(), items, audit: o.all<{ json: string }>('SELECT json FROM audit WHERE rev>? ORDER BY n', since).map(r => JSON.parse(r.json) as AuditEntry) };
}

type Handler = (a: any, u: User, o: OfficeDb, who: string) => unknown;
const visible = (o: OfficeDb, u: User, id: string): { owner: string; d?: LetterDraft } => {
  const r = o.one<{ owner: string; json: string | null }>("SELECT owner,json FROM items WHERE coll='letters' AND id=?", id);
  const d = r?.json ? JSON.parse(r.json) as LetterDraft : undefined;
  if (d && !maySee(u, r!.owner, d)) deny('यह गोपनीय पत्र आपके लिए उपलब्ध नहीं (this classified letter is not open to you)');
  return { owner: r?.owner ?? u.id, d };
};
const need = (d?: LetterDraft): LetterDraft => d ?? (() => { throw new Refused(404, 'पत्र नहीं मिला (letter not found)'); })();

const OPS: Record<string, Handler> = {
  saveLetter: (a, u, o, who) => {
    const d = clean.letter(a.letter);
    const { owner, d: cur } = visible(o, u, d.id);
    if (!maySee(u, owner, d)) deny('केवल लेखक या अधिकारी पत्र को गोपनीय कर सकते हैं (only the drafter or an officer can classify this letter)');
    return o.write(who, u.id, t => ops.saveLetter(t, { ...d, by: cur?.by ?? u.name }, a.base === undefined ? undefined : clean.text(a.base, 'base', 40)));
  },
  deleteLetter: (a, u, o, who) => {
    const { owner, d } = visible(o, u, clean.id(a.id));
    if (owner !== u.id && u.role === 'clerk') deny('केवल लेखक या अधिकारी हटा सकते हैं (only the drafter or an officer can delete this)');
    if (need(d).status === 'approved' && !approver(u, d!)) deny('अनुमोदित पत्र पहले हस्ताक्षरकर्ता से खुलवाएँ (ask the signatory to reopen it first)');
    return o.write(who, u.id, t => ops.deleteLetter(t, d!.id));
  },
  approve: (a, u, o, who) => {
    const id = clean.id(a.id);
    visible(o, u, id);
    return o.write(who, u.id, t => {
      const d = need(t.get('letters', id));
      if (!approver(u, d)) deny('केवल इस पत्र के हस्ताक्षरकर्ता अनुमोदन कर सकते हैं (only the signatory of this letter can approve it)');
      if (d.status !== 'draft') throw new ops.Conflict('यह पत्र लॉक हो चुका है (this letter has been locked)');
      // The officer must be approving the text they are looking at.
      if (d.updatedAt !== a.base) throw new ops.Conflict('पत्र बदल गया है, दोबारा पढ़कर अनुमोदन करें (the letter has changed: read it again before approving)');
      const pad = t.get('pads', d.padId) ?? t.list('pads')[0], sg = t.get('signatories', d.signatoryId);
      if (a.signed && !sg?.art) throw new Refused(400, 'हस्ताक्षर चित्र सहेजा नहीं है (no signature image saved)');
      return ops.approve(t, { ...d, approvedBy: u.name }, pad, sg, !!a.signed);
    });
  },
  reopen: (a, u, o, who) => {
    const id = clean.id(a.id);
    if (!approver(u, need(visible(o, u, id).d))) deny('केवल हस्ताक्षरकर्ता खोल सकते हैं (only the signatory can reopen it)');
    return o.write(who, u.id, t => ops.reopen(t, id));
  },
  issue: (a, u, o, who) => {
    const id = clean.id(a.id), mode = clean.text(a.mode, 'mode', 200);
    visible(o, u, id);
    return o.write(who, u.id, t => {
      const d = need(t.get('letters', id));
      if (d.status === 'approved' && !d.frozen) throw new Error('Approval record is missing');
      return ops.issue(t, { ...d, dispatchMode: mode }, d.frozen?.pad ?? t.list('pads')[0], d.frozen?.signatory);
    });
  },
  addDispatch: (a, u, o, who) => { const e = clean.newDispatch(a.entry); return o.write(who, u.id, t => ops.addDispatch(t, e, t.get('pads', clean.id(a.padId)) ?? deny('लेटर पैड नहीं मिला (letter pad not found)'))); },
  addReceipt: (a, u, o, who) => { const e = clean.newReceipt(a.entry); return o.write(who, u.id, t => ops.addReceipt(t, e)); },
  dispose: (a, u, o, who) => o.write(who, u.id, t => ops.dispose(t, clean.id(a.id), clean.text(a.disposedOn, 'date', 10), clean.text(a.disposal, 'disposal'))),
  saveFile: (a, u, o, who) => { const f = clean.file(a.file); return o.write(who, u.id, t => ops.saveFile(t, f)); },
  cancel: (a, u, o, who) => {
    if (u.role === 'clerk') deny('रद्द करने का अधिकार अधिकारी को है (only an officer or administrator can cancel an entry)');
    if (a.kind !== 'dispatch' && a.kind !== 'receipts') throw new clean.BadInput('Invalid register');
    return o.write(who, u.id, t => ops.cancelEntry(t, a.kind, clean.id(a.id), clean.text(a.why, 'reason')));
  },
  saveSetup: (a, u, o, who) => {
    if (a.coll === 'pads') {
      if (u.role !== 'admin') deny('लेटर पैड केवल प्रशासक बदल सकते हैं (only an administrator can change letter pads)');
      const p = clean.pad(a.item);
      return o.write(who, u.id, t => { t.put('pads', p); t.log(`PAD ${p.name}`); });
    }
    if (a.coll !== 'signatories') throw new clean.BadInput('Invalid list');
    const s = clean.signatory(a.item), own = u.signatoryId === s.id;
    if (u.role !== 'admin' && !own) deny('केवल प्रशासक बदल सकते हैं (only an administrator can change this)');
    return o.write(who, u.id, t => {
      const cur = t.get('signatories', s.id);
      // The image belongs to the linked officer; names and designations belong to the administrator.
      t.put('signatories', { ...(u.role === 'admin' ? s : cur!), art: own ? s.art : cur?.art });
      t.log(own && JSON.stringify(s.art) !== JSON.stringify(cur?.art) ? `SIGNATURE-IMAGE ${s.art ? 'SET' : 'REMOVED'} ${s.id}` : `SIGNATORY ${s.id}`);
    });
  },
  deleteSetup: (a, u, o, who) => {
    if (u.role !== 'admin') deny('केवल प्रशासक हटा सकते हैं (only an administrator can delete this)');
    if (a.coll !== 'pads' && a.coll !== 'signatories') throw new clean.BadInput('Invalid list');
    const id = clean.id(a.id);
    if (o.one('SELECT 1 FROM users WHERE signatoryId=? AND active=1', id)) throw new Refused(400, 'यह हस्ताक्षरकर्ता किसी उपयोगकर्ता से जुड़ा है (this signatory is linked to a user)');
    return o.write(who, u.id, t => { if (t.list(a.coll as 'pads').length < 2) throw new Refused(400, 'कम से कम एक रखें (keep at least one)'); t.del(a.coll, id); t.log(`DELETE ${a.coll} ${id}`); });
  },
};

export function officeRouter(o: OfficeDb, setupCode = randomInt(1e8).toString().padStart(8, '0')) {
  const r = express.Router();
  const noUsers = () => !o.one('SELECT 1 FROM users');
  if (noUsers()) console.log(`\n  कार्यालय मोड: पहला प्रशासक बनाने का कोड (first administrator set-up code): ${setupCode}\n`);
  o.backup();
  setInterval(() => { try { o.backup(); } catch (e) { console.error('[backup]', (e as Error).message); } }, 3600_000).unref();

  const fails = new Map<string, { n: number; until: number }>();
  const throttled = (k: string) => { const f = fails.get(k); return !!f && f.until > Date.now() && f.n >= 8; };
  const fail = (k: string) => { if (fails.size > 5000) fails.clear(); const f = fails.get(k); fails.set(k, { n: f && f.until > Date.now() ? f.n + 1 : 1, until: Date.now() + 15 * 60_000 }); };
  const tooMany = () => { throw new Refused(429, 'बहुत अधिक गलत प्रयास। 15 मिनट बाद प्रयास करें (too many failed attempts: wait 15 minutes)'); };

  const token = (req: Request) => /(?:^|;\s*)office_session=([\w-]{43})/.exec(req.get('cookie') ?? '')?.[1];
  const current = (req: Request): User | null => {
    const t = token(req);
    if (!t) return null;
    const u = o.one<UserRow>('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user WHERE s.token=? AND s.expires>? AND u.active=1', sha(t), Date.now());
    return u ? pub(u) : null;
  };
  const cookie = (req: Request, res: Response, v: string, age: number) => res.setHeader('Set-Cookie', `office_session=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${req.secure ? '; Secure' : ''}`);
  const signIn = (req: Request, res: Response, id: string) => {
    const t = randomBytes(32).toString('base64url');
    o.run('DELETE FROM sessions WHERE expires<?', Date.now());
    o.run('INSERT INTO sessions VALUES(?,?,?)', sha(t), id, Date.now() + SESSION_MS);
    cookie(req, res, t, SESSION_MS / 1000);
  };
  const byName = (n: string) => o.one<UserRow>('SELECT * FROM users WHERE username=?', n);
  const username = (v: unknown) => { const s = clean.text(v, 'username', 40).trim().toLowerCase(); if (!/^[a-z0-9._-]{3,40}$/.test(s)) throw new Refused(400, 'यूज़रनेम: 3–40 अक्षर, a-z 0-9 . _ - (user name: 3–40 of a-z 0-9 . _ -)'); return s; };
  const tag = (u: { name: string; username: string }) => `${u.name} (${u.username})`;

  const wrap = (f: (req: Request, res: Response) => unknown) => async (req: Request, res: Response) => {
    try { const v = await f(req, res); if (!res.headersSent) res.json(v ?? { ok: true }); } catch (e) {
      if (e instanceof Refused) return void res.status(e.status).json({ error: e.message });
      if (e instanceof ops.Conflict) return void res.status(409).json({ error: e.message });
      if (e instanceof clean.BadInput) return void res.status(400).json({ error: e.message });
      const code = (e as any)?.code;
      if (code === 'ERR_SQLITE_ERROR' || e instanceof TypeError || e instanceof SyntaxError) { console.error('[office]', e); return void res.status(500).json({ error: 'सर्वर त्रुटि, सहेजा नहीं गया (server error: not saved)' }); }
      res.status(400).json({ error: (e as Error).message });
    }
  };

  r.use(express.json({ limit: '16mb' }));
  r.get('/state', wrap(req => ({ setup: noUsers(), user: current(req) })));

  r.post('/setup', wrap(async (req, res) => {
    const k = `setup|${req.ip}`;
    if (throttled('setup') || throttled(k)) tooMany();
    const given = String(req.body?.code ?? '');
    if (!timingSafeEqual(Buffer.from(sha(given)), Buffer.from(sha(setupCode)))) { fail(k); fail('setup'); throw new Refused(403, 'सेट-अप कोड गलत है। यह सर्वर की विंडो में छपा है (wrong code: it is printed in the server window)'); }
    const row = { id: uid(), username: username(req.body.username), name: clean.text(req.body.name, 'name', 200).trim(), pass: await hashPassword(req.body.password) };
    if (!row.name) throw new Refused(400, 'नाम भरें (enter a name)');
    if (!noUsers()) throw new Refused(403, 'प्रशासक पहले से बना है (an administrator already exists)');
    o.write(tag(row), row.id, t => { o.run('INSERT INTO users VALUES(?,?,?,?,?,1,?)', row.id, row.username, row.name, 'admin', '', row.pass); t.log('SETUP administrator created'); });
    signIn(req, res, row.id);
    return { user: pub(byName(row.username)!) };
  }));

  r.post('/login', wrap(async (req, res) => {
    const name = clean.text(req.body?.username, 'username', 40).trim().toLowerCase(), pw = clean.text(req.body?.password, 'password', 200);
    const keys = [`u|${name}`, `ip|${req.ip}`];
    if (keys.some(throttled)) tooMany();
    // Counted before the slow check, so parallel guesses cannot slip past the limit.
    keys.forEach(fail);
    const u = byName(name);
    const ok = await checkPassword(pw, u?.pass ?? DUMMY);
    if (!u || !ok || !u.active) {
      if (u) o.write(tag(u), u.id, t => t.log('LOGIN-FAILED'));
      throw new Refused(400, 'यूज़रनेम या पासवर्ड गलत है (wrong user name or password)');
    }
    keys.forEach(k => fails.delete(k));
    o.write(tag(u), u.id, t => t.log('LOGIN'));
    signIn(req, res, u.id);
    return { user: pub(u) };
  }));

  r.use((req: Request, res: Response, next: NextFunction) => {
    const u = current(req);
    if (!u) return void res.status(401).json({ error: 'लॉगिन करें (sign in first)' });
    res.locals.user = u;
    next();
  });
  r.post('/logout', wrap((req, res) => { o.run('DELETE FROM sessions WHERE token=?', sha(token(req)!)); cookie(req, res, '', 0); }));
  r.post('/password', wrap(async (req, res) => {
    const u = res.locals.user as User, k = `u|${u.username}`;
    if (throttled(k)) tooMany();
    if (!await checkPassword(clean.text(req.body?.old, 'password', 200), byName(u.username)!.pass)) { fail(k); throw new Refused(400, 'वर्तमान पासवर्ड गलत है (current password is wrong)'); }
    const pass = await hashPassword(req.body.password);
    o.write(tag(u), u.id, t => { o.run('UPDATE users SET pass=? WHERE id=?', pass, u.id); o.run('DELETE FROM sessions WHERE user=?', u.id); t.log('PASSWORD-CHANGED'); });
    signIn(req, res, u.id);
  }));
  const since = (v: unknown) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : 0; };
  r.get('/sync', wrap((req, res) => delta(o, res.locals.user, since(req.query.since))));
  r.post('/op/:name', wrap((req, res) => {
    const f = Object.prototype.hasOwnProperty.call(OPS, req.params.name) ? OPS[req.params.name] : undefined;
    if (!f) throw new Refused(404, 'Unknown operation');
    const u = res.locals.user as User;
    const result = f(req.body ?? {}, u, o, tag(u));
    return { result: result ?? null, delta: delta(o, u, since(req.body?.since)) };
  }));

  const admin = (f: (req: Request, u: User) => unknown) => wrap((req, res) => { const u = res.locals.user as User; if (u.role !== 'admin') deny('केवल प्रशासक (administrators only)'); return f(req, u); });
  r.get('/users', admin(() => ({ users: o.all<UserRow>('SELECT * FROM users ORDER BY username').map(pub) })));
  r.post('/users', admin(async (req, me) => {
    const b = req.body ?? {};
    const old = b.id ? o.one<UserRow>('SELECT * FROM users WHERE id=?', clean.id(b.id)) : undefined;
    if (b.id && !old) throw new Refused(404, 'उपयोगकर्ता नहीं मिला (user not found)');
    if (!['clerk', 'officer', 'admin'].includes(b.role)) throw new Refused(400, 'Invalid role');
    const row = { id: old?.id ?? uid(), username: old?.username ?? username(b.username), name: clean.text(b.name, 'name', 200).trim(), role: b.role as Role, signatoryId: clean.text(b.signatoryId, 'signatoryId', 64), active: b.active === false ? 0 : 1 };
    if (!row.name) throw new Refused(400, 'नाम भरें (enter a name)');
    const pass = b.password || !old ? await hashPassword(b.password) : old.pass;
    o.write(tag(me), me.id, t => {
      if (!old && byName(row.username)) throw new Refused(400, 'यह यूज़रनेम पहले से है (this user name is taken)');
      if (row.signatoryId && !t.get('signatories', row.signatoryId)) throw new Refused(400, 'हस्ताक्षरकर्ता नहीं मिला (signatory not found)');
      if (row.signatoryId && row.active && o.one('SELECT 1 FROM users WHERE signatoryId=? AND active=1 AND id<>?', row.signatoryId, row.id)) throw new Refused(400, 'यह हस्ताक्षरकर्ता किसी अन्य सक्रिय उपयोगकर्ता से जुड़ा है (another active user is linked to this signatory)');
      if (old?.role === 'admin' && (row.role !== 'admin' || !row.active) && !o.one("SELECT 1 FROM users WHERE role='admin' AND active=1 AND id<>?", row.id)) throw new Refused(400, 'कम से कम एक सक्रिय प्रशासक रखें (keep at least one active administrator)');
      o.run('INSERT INTO users VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, role=excluded.role, signatoryId=excluded.signatoryId, active=excluded.active, pass=excluded.pass', row.id, row.username, row.name, row.role, row.signatoryId, row.active, pass);
      // A new holder of the post must not receive the previous officer's signature image.
      if (row.signatoryId && row.signatoryId !== old?.signatoryId) { const s = t.get('signatories', row.signatoryId)!; if (s.art) { t.put('signatories', { ...s, art: undefined }); t.log(`SIGNATURE-IMAGE REMOVED ${s.id}`); } }
      if (old && old.id !== me.id) o.run('DELETE FROM sessions WHERE user=?', row.id);
      t.log(`USER ${old ? 'EDIT' : 'ADD'} ${row.username} ${row.role}${row.active ? '' : ' INACTIVE'}${b.password && old ? ' PASSWORD-RESET' : ''}`);
    });
    return { user: pub(byName(row.username)!) };
  }));

  /** One-time move of a browser's own register. Safe to repeat: entries already here are skipped. */
  r.post('/import', admin((req, me) => {
    const b = req.body ?? {};
    const arr = <T,>(v: unknown, f: (x: unknown) => T): T[] => { if (v === undefined) return []; if (!Array.isArray(v) || v.length > 5000) throw new clean.BadInput('Too many entries'); return v.map(f); };
    const dispatch = arr(b.dispatch, clean.importedDispatch), receipts = arr(b.receipts, clean.importedReceipt), files = arr(b.files, clean.file), letters = arr(b.letters, clean.importedLetter), pads = arr(b.pads, clean.pad), signatories = arr(b.signatories, x => ({ ...clean.signatory(x), art: undefined }));
    return o.write(tag(me), me.id, t => {
      let n = 0;
      const clash: string[] = [];
      const add = <K extends Coll>(c: K, xs: Colls[K][], key?: (x: Colls[K]) => string) => {
        const have = key ? new Set(t.list(c).map(key)) : null;
        for (const x of xs) {
          if (t.get(c, x.id)) continue;
          if (have?.has(key!(x))) { clash.push(key!(x)); continue; }
          t.put(c, x); have?.add(key!(x)); n++;
        }
      };
      add('dispatch', dispatch, x => x.number);
      add('receipts', receipts, x => `${x.serial}/${x.period}`);
      add('files', files, x => x.fileNo.trim());
      add('letters', letters);
      // The untouched default of a new server gives way to this browser's own set-up.
      const fresh = <K extends 'pads' | 'signatories'>(c: K, xs: Colls[K][], empty: Colls[K]) => { const cur = t.get(c, 'default'); if (cur && JSON.stringify(cur) === JSON.stringify(empty)) for (const x of xs) if (x.id === 'default') { t.put(c, x); n++; } add(c, xs); };
      fresh('pads', pads, DEFAULT_PAD); fresh('signatories', signatories, DEFAULT_SIGNATORY);
      if (clash.length) throw new Refused(409, `ये संख्याएँ पंजी में पहले से हैं, कुछ भी आयात नहीं हुआ (these numbers are already in the register, nothing was imported): ${clash.slice(0, 10).join(', ')}`);
      if (n) t.log(`IMPORT ${n} entries`);
      return { added: n };
    });
  }));
  return { router: r, current };
}
