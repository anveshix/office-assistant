import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

let server: Server | undefined;
async function start(env: Record<string, string>) {
  vi.resetModules();
  for (const k of ['GEMINI_API_KEY', 'OFFICE_ACCESS_CODE']) vi.stubEnv(k, env[k] ?? '');
  const { createApp } = await import('../server/index');
  server = await new Promise<Server>(r => { const s = createApp().listen(0, '127.0.0.1', () => r(s)); });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  return (path: string, body?: unknown, headers: Record<string, string> = {}) =>
    fetch(base + path, body === undefined ? { headers } : { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
}
afterEach(() => { server?.close(); vi.unstubAllEnvs(); });
const KEY = 'test-key-not-real';

describe('server API', () => {
  it('reports state without leaking the key and sends security headers', async () => {
    const r = await (await start({ GEMINI_API_KEY: KEY }))('/health');
    expect(await r.text()).toBe('{"ok":true,"ai":true,"codeRequired":false,"office":false}');
    expect(r.headers.get('content-security-policy')).toContain("script-src 'self';");
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(r.headers.get('x-powered-by')).toBeNull();
  });
  it('says 503 when AI is not configured, instead of inventing a draft', async () => {
    expect((await (await start({}))('/chat', { message: 'x' })).status).toBe(503);
  });
  it('refuses other sites', async () => {
    const call = await start({ GEMINI_API_KEY: KEY });
    expect((await call('/chat', { message: 'x' }, { Origin: 'https://evil.example' })).status).toBe(403);
    expect((await call('/chat', { message: 'x' }, { Origin: 'null' })).status).toBe(403);
  });
  it('needs the office code when one is set, Hindi codes included', async () => {
    const call = await start({ GEMINI_API_KEY: KEY, OFFICE_ACCESS_CODE: 'दुमका-42' });
    expect((await call('/assist', {})).status).toBe(401);
    expect((await call('/assist', {}, { 'X-Office-Code': 'wrong' })).status).toBe(401);
    expect((await call('/assist', {}, { 'X-Office-Code': encodeURIComponent('दुमका-42') })).status).toBe(400);
  });
  it('rejects bad input before calling the AI service', async () => {
    const call = await start({ GEMINI_API_KEY: KEY });
    const bad: [string, unknown][] = [
      ['/assist', { task: 'constructor', text: 'x' }],
      ['/chat', { message: 5 }],
      ['/chat', { message: 'x'.repeat(8001) }],
      ['/format', { imageData: 'data:image/svg+xml;base64,AAAA' }],
      ['/transcribe', { mimeType: 'text/html', audio: 'AAAA' }],
      ['/chat', '{bad json'],
    ];
    for (const [path, body] of bad) expect((await call(path, body)).status, path).toBe(400);
    expect((await call('/nope', {})).status).toBe(404);
    expect((await call('/chat', { message: 'x'.repeat(17 * 1024 * 1024) })).status).toBe(413);
  });
  it('limits the request rate', async () => {
    const call = await start({});
    const codes: number[] = [];
    for (let i = 0; i < 31; i++) codes.push((await call('/chat', {})).status);
    expect(codes.slice(0, 30).every(c => c === 503)).toBe(true);
    expect(codes[30]).toBe(429);
  });
});
