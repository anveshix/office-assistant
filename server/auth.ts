import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { NextFunction, Request, Response } from 'express';
import type { Role, User } from '../src/shared/types.ts';
import type { Db } from './db.ts';

const scrypt = promisify(scryptCb) as (p: string, s: Buffer, n: number) => Promise<Buffer>;
export const hashPassword = async (p: string) => { const s = randomBytes(16); return s.toString('hex') + ':' + (await scrypt(p, s, 64)).toString('hex'); };
export const checkPassword = async (p: string, stored: string) => {
  const [s, h] = stored.split(':');
  return timingSafeEqual(await scrypt(p, Buffer.from(s, 'hex'), 64), Buffer.from(h, 'hex'));
};
/** Compared against when the user name is unknown, so the time taken does not reveal it. */
export const DUMMY = await hashPassword(randomBytes(12).toString('hex'));

const sha = (t: string) => createHash('sha256').update(t).digest('hex');
const COOKIE = 'office_session', HOURS = 12;

declare global { namespace Express { interface Request { user?: User } } }

export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }

export function startSession(db: Db, req: Request, res: Response, userId: number) {
  const token = randomBytes(32).toString('base64url');
  db.run('DELETE FROM sessions WHERE expires < ?', Date.now());
  db.insert('sessions', { token: sha(token), user_id: userId, expires: Date.now() + HOURS * 3600_000 });
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: req.secure, maxAge: HOURS * 3600_000, path: '/' });
}
const readToken = (req: Request) => /(?:^|;\s*)office_session=([\w-]+)/.exec(req.headers.cookie || '')?.[1];
export function endSession(db: Db, req: Request, res: Response) {
  const t = readToken(req);
  if (t) db.run('DELETE FROM sessions WHERE token=?', sha(t));
  res.clearCookie(COOKIE, { path: '/' });
}
export const loadUser = (db: Db) => (req: Request, _res: Response, next: NextFunction) => {
  const t = readToken(req);
  if (t) req.user = db.get<User>('SELECT u.id,username,name,designation,role,section,active FROM sessions s JOIN users u ON u.id=s.user_id WHERE token=? AND expires>? AND active=1', sha(t), Date.now());
  next();
};
export const need = (...roles: Role[]) => (req: Request, _res: Response, next: NextFunction) => {
  if (!req.user) return next(new HttpError(401, 'Please sign in again (पुनः लॉग-इन करें)'));
  if (roles.length && !roles.includes(req.user.role)) return next(new HttpError(403, 'Your role does not allow this (आपको इसकी अनुमति नहीं है)'));
  next();
};
