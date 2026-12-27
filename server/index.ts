import './env.ts';
import { mkdirSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import express from 'express';
import { createApp } from './app.ts';
import { Db } from './db.ts';

const dev = process.env.NODE_ENV !== 'production';
const path = resolve(process.env.DB_PATH || 'data/office.db');
mkdirSync(dirname(path), { recursive: true });
const db = new Db(path);
const setupCode = process.env.SETUP_CODE || String(randomInt(1e7, 1e8));
const app = createApp(db, { setupCode, dev });

if (dev) {
  const vite = await (await import('vite')).createServer({ server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' }, appType: 'spa' });
  app.use(vite.middlewares);
} else {
  app.use('/assets', express.static('dist/assets', { immutable: true, maxAge: '1y', fallthrough: false }));
  app.use(express.static('dist', { index: false }));
  app.get('*', (_q, r) => { r.sendFile(resolve('dist/index.html')); });
}

const port = Number(process.env.PORT) || 3000;
const server = app.listen(port, '0.0.0.0', () => {
  console.log(`Office system is running on http://localhost:${port}`);
  if (!db.get('SELECT 1 FROM users LIMIT 1')) console.log(`\n  First-time setup code: ${process.env.SETUP_CODE ? '(the SETUP_CODE you set)' : setupCode}\n`);
});
for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => { server.close(() => { db.raw.close(); process.exit(0); }); setTimeout(() => process.exit(0), 5000).unref(); });
