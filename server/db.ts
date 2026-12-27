import { DatabaseSync, type SQLInputValue, type SQLOutputValue } from 'node:sqlite';

const SCHEMA = `
CREATE TABLE users(id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL, designation TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL CHECK(role IN('admin','officer','clerk','viewer')), section TEXT NOT NULL DEFAULT '', password TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
CREATE TABLE sessions(token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
CREATE TABLE settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE counters(register TEXT NOT NULL, year TEXT NOT NULL, last INTEGER NOT NULL, PRIMARY KEY(register, year));
CREATE TABLE files(id INTEGER PRIMARY KEY, year TEXT NOT NULL, seq INTEGER NOT NULL, file_no TEXT NOT NULL UNIQUE, subject TEXT NOT NULL, section TEXT NOT NULL,
  index_head TEXT NOT NULL DEFAULT '', keywords TEXT NOT NULL DEFAULT '', retention TEXT NOT NULL, location TEXT NOT NULL DEFAULT '', holder TEXT NOT NULL,
  held_since TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', opened_date TEXT NOT NULL, closed_date TEXT, review_date TEXT, created_by INTEGER NOT NULL REFERENCES users(id), UNIQUE(year, seq));
CREATE TABLE movements(id INTEGER PRIMARY KEY, file_id INTEGER NOT NULL REFERENCES files(id), from_holder TEXT NOT NULL, to_holder TEXT NOT NULL, remark TEXT NOT NULL DEFAULT '', moved_date TEXT NOT NULL, by_user INTEGER NOT NULL REFERENCES users(id));
CREATE TABLE inward(id INTEGER PRIMARY KEY, year TEXT NOT NULL, diary_no INTEGER NOT NULL, received_date TEXT NOT NULL, kind TEXT NOT NULL, sender TEXT NOT NULL,
  sender_ref TEXT NOT NULL DEFAULT '', sender_date TEXT NOT NULL DEFAULT '', subject TEXT NOT NULL, mode TEXT NOT NULL, section TEXT NOT NULL, assigned_to INTEGER REFERENCES users(id),
  priority TEXT NOT NULL, due_date TEXT, file_id INTEGER REFERENCES files(id), confidential INTEGER NOT NULL DEFAULT 0, in_reply_to INTEGER REFERENCES documents(id),
  status TEXT NOT NULL DEFAULT 'open', disposal TEXT, disposed_date TEXT, created_by INTEGER NOT NULL REFERENCES users(id), created_at TEXT NOT NULL, UNIQUE(year, diary_no));
CREATE TABLE documents(id INTEGER PRIMARY KEY, status TEXT NOT NULL DEFAULT 'draft', form TEXT NOT NULL, lang TEXT NOT NULL, subject TEXT NOT NULL, recipient TEXT NOT NULL, section TEXT NOT NULL,
  priority TEXT NOT NULL, confidential INTEGER NOT NULL DEFAULT 0, file_id INTEGER REFERENCES files(id), inward_id INTEGER REFERENCES inward(id), body TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
  created_by INTEGER NOT NULL REFERENCES users(id), created_at TEXT NOT NULL, updated_at TEXT NOT NULL, approved_by INTEGER REFERENCES users(id), approved_name TEXT, approved_date TEXT, approval_mode TEXT, remark TEXT,
  year TEXT, seq INTEGER, letter_no TEXT, dispatch_date TEXT, mode TEXT, tracking TEXT, postage REAL NOT NULL DEFAULT 0, reply_due TEXT, replied_on TEXT, UNIQUE(year, seq));
CREATE TABLE attachments(id INTEGER PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN('inward','documents','files')), ref INTEGER NOT NULL, name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, label TEXT NOT NULL DEFAULT '', data BLOB NOT NULL, created_by INTEGER NOT NULL REFERENCES users(id), created_at TEXT NOT NULL);
CREATE TABLE templates(id INTEGER PRIMARY KEY, name TEXT NOT NULL, body TEXT NOT NULL, created_by INTEGER NOT NULL REFERENCES users(id), created_at TEXT NOT NULL);
CREATE TABLE audit(id INTEGER PRIMARY KEY, at TEXT NOT NULL, user_id INTEGER, user_name TEXT NOT NULL, action TEXT NOT NULL, kind TEXT NOT NULL, ref INTEGER, detail TEXT NOT NULL DEFAULT '');
CREATE INDEX inward_open ON inward(status, due_date);
CREATE INDEX doc_status ON documents(status, updated_at);
CREATE INDEX att_ref ON attachments(kind, ref);
CREATE INDEX mov_file ON movements(file_id);
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
CREATE TRIGGER issued_locked BEFORE UPDATE OF body, letter_no, seq, year, dispatch_date, subject, recipient ON documents
  WHEN OLD.status IN('dispatched','cancelled') AND OLD.letter_no IS NOT NULL BEGIN SELECT RAISE(ABORT, 'an issued letter cannot be changed'); END;
CREATE TRIGGER issued_kept BEFORE DELETE ON documents WHEN OLD.letter_no IS NOT NULL BEGIN SELECT RAISE(ABORT, 'an issued letter cannot be deleted'); END;
`;

export class Db {
  raw: DatabaseSync;
  constructor(path: string) {
    this.raw = new DatabaseSync(path);
    this.raw.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL;');
    const v = (this.get('PRAGMA user_version') as { user_version: number }).user_version;
    if (v === 0) this.tx(() => this.raw.exec(SCHEMA + 'PRAGMA user_version=1;'));
    else if (v !== 1) throw new Error(`Database version ${v} is newer than this program. Update the program.`);
  }
  get<T = Record<string, SQLOutputValue>>(sql: string, ...p: SQLInputValue[]) { return this.raw.prepare(sql).get(...p) as T | undefined; }
  all<T = Record<string, SQLOutputValue>>(sql: string, ...p: SQLInputValue[]) { return this.raw.prepare(sql).all(...p) as T[]; }
  run(sql: string, ...p: SQLInputValue[]) { return this.raw.prepare(sql).run(...p); }
  insert(table: string, row: Record<string, SQLInputValue>) {
    const k = Object.keys(row);
    return Number(this.run(`INSERT INTO ${table}(${k.join(',')}) VALUES(${k.map(() => '?').join(',')})`, ...Object.values(row)).lastInsertRowid);
  }
  update(table: string, id: number, row: Record<string, SQLInputValue>) {
    const k = Object.keys(row);
    if (k.length) this.run(`UPDATE ${table} SET ${k.map(x => x + '=?').join(',')} WHERE id=?`, ...Object.values(row), id);
  }
  tx<T>(fn: () => T): T {
    this.raw.exec('BEGIN IMMEDIATE');
    try { const r = fn(); this.raw.exec('COMMIT'); return r; } catch (e) { this.raw.exec('ROLLBACK'); throw e; }
  }
  /** Next number of a register. Call inside a transaction, so a failed save leaves no gap. */
  next(register: string, year: string) {
    return this.get<{ last: number }>('INSERT INTO counters VALUES(?,?,1) ON CONFLICT DO UPDATE SET last=last+1 RETURNING last', register, year)!.last;
  }
}
