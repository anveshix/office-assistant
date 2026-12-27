/** Run on the server when nobody can sign in: npm run reset-password -- username */
import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { hashPassword, OfficeDb } from './office';

const name = process.argv[2]?.toLowerCase(), dir = process.env.OFFICE_DATA_DIR;
if (!name || !dir) { console.error('Usage: npm run reset-password -- <username>   (OFFICE_DATA_DIR must be set)'); process.exit(1); }
const o = new OfficeDb(dir);
const u = o.one<{ id: string }>('SELECT id FROM users WHERE username=?', name);
if (!u) { console.error('User not found (उपयोगकर्ता नहीं मिला)'); process.exit(1); }
const pw = randomBytes(9).toString('base64url');
const pass = await hashPassword(pw);
o.write('server console', '', t => { o.run('UPDATE users SET pass=?, active=1 WHERE id=?', pass, u.id); o.run('DELETE FROM sessions WHERE user=?', u.id); t.log(`PASSWORD-RESET ${name}`); });
console.log(`New password (नया पासवर्ड): ${pw}\nChange it after signing in (लॉगिन के बाद बदलें).`);
