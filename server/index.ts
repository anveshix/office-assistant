import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { aiConfigured, analyzeDocumentFormat, ASSIST_TASKS, assistText, chatWithAssistant, generateNoteSheet, transcribeAudio, type AssistTask } from './gemini';

import { OfficeDb, officeRouter } from './office';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ACCESS_CODE = process.env.OFFICE_ACCESS_CODE?.trim() ?? '';
const FRAME = process.env.FRAME_ANCESTORS?.trim() || "'self' https://*.google.com https://*.googleusercontent.com https://*.usercontent.goog";

const decode = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
class BadRequest extends Error {}
const str = (v: unknown, name: string, max: number, optional = false): string => {
  if (optional && (v === undefined || v === null)) return '';
  if (typeof v !== 'string') throw new BadRequest(`${name} must be text`);
  if (v.length > max) throw new BadRequest(`${name} is too long`);
  return v;
};
const IMAGE = /^data:image\/(png|jpeg|webp|heic|heif);base64,[A-Za-z0-9+/=]+$/;
const MB = 1024 * 1024;

/** Fixed-window limiter, per client address. */
export function limiter(max: number, windowMs: number) {
  const hits = new Map<string, { n: number; until: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    if (hits.size > 5000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
    const key = req.ip ?? '?';
    const h = hits.get(key);
    if (!h || h.until < now) hits.set(key, { n: 1, until: now + windowMs });
    else if (++h.n > max) {
      res.setHeader('Retry-After', Math.ceil((h.until - now) / 1000));
      return void res.status(429).json({ error: 'Too many requests. Try again in a minute (कृपया एक मिनट बाद प्रयास करें)' });
    }
    next();
  };
}

export function createApp({ dev = false } = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
    if (!dev) res.setHeader('Content-Security-Policy', `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors ${FRAME}`);
    next();
  });

  const dir = process.env.OFFICE_DATA_DIR?.trim();
  const office = dir ? officeRouter(new OfficeDb(path.resolve(root, dir))) : null;

  const api = express.Router();
  api.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
  api.get('/health', (_req, res) => void res.json({ ok: true, ai: aiConfigured(), codeRequired: !!ACCESS_CODE && !office, office: !!office }));

  // Another website open in the same browser must not be able to spend this office's AI quota.
  api.use((req, res, next) => {
    const site = req.get('sec-fetch-site');
    const origin = req.get('origin');
    let foreign = site === 'cross-site' || site === 'same-site';
    if (origin && !site) { try { foreign = new URL(origin).host !== req.get('host'); } catch { foreign = true; } }
    if (foreign) return void res.status(403).json({ error: 'Cross-site request refused' });
    next();
  });
  // Before the AI limit: every open screen checks for new entries, and an office may share one address.
  if (office) api.use('/office', limiter(3000, 60_000), office.router);
  api.use(limiter(30, 60_000));
  api.use((req, res, next) => {
    if (office) {
      if (!office.current(req)) return void res.status(401).json({ error: 'लॉगिन करें (sign in first)' });
    } else if (ACCESS_CODE) {
      const h = (s: string) => createHash('sha256').update(s).digest();
      if (!timingSafeEqual(h(decode(req.get('x-office-code') ?? '')), h(ACCESS_CODE))) return void res.status(401).json({ error: 'Office access code needed: enter it in Settings (सेटिंग्स में कार्यालय कोड भरें)' });
    }
    if (!aiConfigured()) return void res.status(503).json({ error: 'AI is not configured on this server. Letter Studio and registers work without it (AI सर्वर पर कॉन्फ़िगर नहीं है)' });
    next();
  });
  api.use(express.json({ limit: '16mb' }));

  const post = (route: string, fn: (b: any) => Promise<unknown>) =>
    api.post(route, async (req, res) => {
      try {
        res.json({ result: await fn(req.body ?? {}) });
      } catch (e) {
        if (e instanceof BadRequest) return void res.status(400).json({ error: e.message });
        // Provider messages can echo the request or key details, so they stay in the server log.
        console.error(`[api${route}]`, e instanceof Error ? e.message.slice(0, 300) : 'error');
        res.status(502).json({ error: 'The AI service did not answer. Nothing was generated; try again (AI सेवा से उत्तर नहीं मिला, पुनः प्रयास करें)' });
      }
    });

  post('/generate', b => {
    const c = b.fileTypeConfig ?? {}, u = b.userDetails ?? {}, o = b.options ?? {};
    const image = b.imageData ? str(b.imageData, 'imageData', 12 * MB) : null;
    if (image && !IMAGE.test(image)) throw new BadRequest('Unsupported image type (JPG, PNG या WebP दें)');
    return generateNoteSheet(str(b.prompt, 'prompt', 40_000), image, {
      id: str(c.id, 'id', 80), name: str(c.name, 'name', 200), icon: '', fields: Array.isArray(c.fields) ? c.fields.slice(0, 40).map((f: unknown) => str(f, 'field', 200)) : [],
      priority: c.priority, avgTime: '', department: str(c.department, 'department', 200), documentCategory: c.documentCategory === 'letter' ? 'letter' : 'note_sheet',
    }, { name: str(u.name, 'name', 200), office: str(u.office, 'office', 300), role: str(u.role, 'role', 200) }, {
      learnedFormatContext: str(o.learnedFormatContext, 'learnedFormatContext', 20_000, true), pastExamples: str(o.pastExamples, 'pastExamples', 40_000, true),
      feedbackContext: str(o.feedbackContext, 'feedbackContext', 10_000, true), clerkDeskContext: str(o.clerkDeskContext, 'clerkDeskContext', 5_000, true),
    });
  });
  post('/assist', b => {
    if (!Object.prototype.hasOwnProperty.call(ASSIST_TASKS, b.task)) throw new BadRequest('Unknown task');
    return assistText(b.task as AssistTask, str(b.text, 'text', 30_000));
  });
  post('/format', b => {
    const image = str(b.imageData, 'imageData', 12 * MB);
    if (!IMAGE.test(image)) throw new BadRequest('Unsupported image type (JPG, PNG या WebP दें)');
    return analyzeDocumentFormat(image);
  });
  post('/transcribe', b => {
    const mime = str(b.mimeType, 'mimeType', 60);
    if (!/^audio\/[a-z0-9.+-]+$/.test(mime)) throw new BadRequest('Unsupported audio type');
    return transcribeAudio(str(b.audio, 'audio', 15 * MB), mime);
  });
  post('/chat', b => chatWithAssistant(str(b.message, 'message', 8_000), str(b.context, 'context', 40_000, true)));
  api.use((_req, res) => void res.status(404).json({ error: 'Not found' }));
  api.use((err: any, _req: Request, res: Response, _next: NextFunction) => void res.status(err?.status === 413 ? 413 : 400).json({ error: err?.status === 413 ? 'File is too large, maximum about 12 MB (फ़ाइल बहुत बड़ी है)' : 'Invalid request' }));
  app.use('/api', api);
  return app;
}

async function main() {
  const prod = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
  const app = createApp({ dev: !prod });
  if (prod) {
    const dist = path.join(root, 'dist');
    app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
    app.use(express.static(dist, { setHeaders: r => r.setHeader('Cache-Control', 'no-cache') }));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({ root, server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  }
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';
  app.listen(port, host, () => {
    console.log(`Office AIsistant: http://localhost:${port}  (AI ${aiConfigured() ? 'on' : 'off'}${ACCESS_CODE ? ', access code on' : ''})`);
    if (host === '0.0.0.0' && aiConfigured() && !ACCESS_CODE && !process.env.OFFICE_DATA_DIR) console.warn('Anyone on this network can use the AI quota. Set OFFICE_ACCESS_CODE to restrict it.');
  });
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) void main();
