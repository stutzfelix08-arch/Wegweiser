import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HILFE_TEXT } from '../src/commands/hilfe.js';
import { loadConfig } from '../src/config.js';
import { createAppServer, MAX_BODY_BYTES } from '../src/server.js';
import { MemoryGuildStore } from '../src/store/memoryStore.js';
import { createTestKeys } from './helpers.js';

const keys = createTestKeys();
const server = createAppServer({ ...loadConfig({}), publicKey: keys.publicKeyHex }, { store: new MemoryGuildStore() });
let base = '';

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

async function post(payload: unknown, opts: { sign?: boolean; tamper?: boolean } = {}) {
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (opts.sign !== false) {
    const { signature, timestamp } = keys.signBody(body);
    headers['X-Signature-Ed25519'] = signature;
    headers['X-Signature-Timestamp'] = timestamp;
  }
  return fetch(`${base}/interactions`, {
    method: 'POST',
    headers,
    body: opts.tamper ? body.replace('1', '2') : body,
  });
}

const command = (name: string) => ({
  id: '1',
  application_id: '1584447524322938952',
  type: 2,
  token: 'x',
  guild_id: '1459846211166011545',
  data: { id: '1', name, type: 1 },
});

describe('POST /interactions – Signaturprüfung', () => {
  it('lehnt Anfragen ohne Signatur mit 401 ab', async () => {
    const res = await post({ type: 1 }, { sign: false });
    expect(res.status).toBe(401);
  });

  it('lehnt manipulierte Anfragen mit 401 ab', async () => {
    const res = await post({ type: 1, id: '1' }, { tamper: true });
    expect(res.status).toBe(401);
  });

  it('lehnt Signaturen eines fremden Schlüssels mit 401 ab', async () => {
    const fremd = createTestKeys();
    const body = JSON.stringify({ type: 1 });
    const { signature, timestamp } = fremd.signBody(body);
    const res = await fetch(`${base}/interactions`, {
      method: 'POST',
      headers: { 'X-Signature-Ed25519': signature, 'X-Signature-Timestamp': timestamp },
      body,
    });
    expect(res.status).toBe(401);
  });

  it('lehnt Müll in der Signatur mit 401 ab', async () => {
    const res = await fetch(`${base}/interactions`, {
      method: 'POST',
      headers: { 'X-Signature-Ed25519': 'zz', 'X-Signature-Timestamp': '1' },
      body: '{}',
    });
    expect(res.status).toBe(401);
  });

  it('lehnt zu große Anfragen ab', async () => {
    const res = await post('x'.repeat(MAX_BODY_BYTES + 1));
    expect(res.status).toBe(413);
  });

  it('erlaubt nur POST', async () => {
    const res = await fetch(`${base}/interactions`);
    expect(res.status).toBe(405);
  });

  it('gibt 400 bei gültig signiertem, aber kaputtem JSON', async () => {
    const res = await post('{kaputt');
    expect(res.status).toBe(400);
  });
});

describe('POST /interactions – Inhalte', () => {
  it('beantwortet PING mit PONG', async () => {
    const res = await post({ id: '1', application_id: '1', type: 1, token: 'x' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ type: 1 });
  });

  it('/hilfe antwortet ephemeral mit dem Hilfetext', async () => {
    const res = await post(command('hilfe'));
    expect(res.status).toBe(200);
    const json = (await res.json()) as { type: number; data: { content: string; flags: number } };
    expect(json.type).toBe(4);
    expect(json.data.flags & 64).toBe(64);
    expect(json.data.content).toBe(HILFE_TEXT);
  });

  it('unbekannter Befehl ergibt freundlichen Hinweis', async () => {
    const res = await post(command('gibtsnicht'));
    const json = (await res.json()) as { data: { content: string } };
    expect(json.data.content).toMatch(/kenne ich/);
  });
});

describe('Hilfetext', () => {
  it('passt in eine Discord-Nachricht (max. 2000 Zeichen)', () => {
    expect(HILFE_TEXT.length).toBeLessThanOrEqual(2000);
  });
});
