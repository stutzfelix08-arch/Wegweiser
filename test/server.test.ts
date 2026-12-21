import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';
import { createAppServer } from '../src/server.js';
import { MemoryGuildStore } from '../src/store/memoryStore.js';

const server = createAppServer(loadConfig({}), { store: new MemoryGuildStore() });
let base = '';

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

describe('HTTP-Server', () => {
  it('GET /health antwortet mit ok', async () => {
    const res = await fetch(`${base}/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('unbekannte Pfade ergeben 404', async () => {
    const res = await fetch(`${base}/gibtsnicht`);
    expect(res.status).toBe(404);
  });
});
