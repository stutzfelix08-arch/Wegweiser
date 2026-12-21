import type { AddressInfo } from 'node:net';
import { GoogleAuth } from 'google-auth-library';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../src/config.js';
import { createAppServer } from '../src/server.js';
import { usageFromFirestore } from '../src/store/firestoreUsage.js';
import { MemoryGuildStore } from '../src/store/memoryStore.js';
import { expireAt } from '../src/store/usage.js';
import { CloudTasksDispatcher, isQuestionJob, type QuestionJob } from '../src/tasks/dispatcher.js';
import { createTaskVerifier } from '../src/tasks/oidc.js';

const JOB: QuestionJob = { token: 'tok', guildId: '1584527057810100267', question: 'Wie lautet die IP?' };
const ran: QuestionJob[] = [];
const server = createAppServer(loadConfig({}), { store: new MemoryGuildStore() }, {
  verify: async (h) => h === 'Bearer gueltig',
  run: async (job) => void ran.push(job),
});
let base = '';

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

const post = (body: unknown, auth?: string) =>
  fetch(`${base}/worker`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: auth } : {}) },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

describe('POST /worker', () => {
  it('lehnt Aufrufe ohne Token ab (401)', async () => {
    expect((await post(JOB)).status).toBe(401);
    expect(ran).toHaveLength(0);
  });

  it('lehnt falsche Tokens ab (401)', async () => {
    expect((await post(JOB, 'Bearer gefaelscht')).status).toBe(401);
    expect(ran).toHaveLength(0);
  });

  it('lehnt kaputte Aufträge ab (400)', async () => {
    expect((await post('{kaputt', 'Bearer gueltig')).status).toBe(400);
    expect((await post({ token: 'x', guildId: 'abc', question: 'q' }, 'Bearer gueltig')).status).toBe(400);
  });

  it('führt gültige Aufträge aus', async () => {
    const res = await post(JOB, 'Bearer gueltig');
    expect(res.status).toBe(200);
    expect(ran).toEqual([JOB]);
  });

  it('erlaubt nur POST', async () => {
    expect((await fetch(`${base}/worker`)).status).toBe(405);
  });

  it('ist ohne eingerichteten Worker gesperrt', async () => {
    const plain = createAppServer(loadConfig({}), { store: new MemoryGuildStore() });
    await new Promise<void>((r) => plain.listen(0, r));
    const url = `http://127.0.0.1:${(plain.address() as AddressInfo).port}/worker`;
    const res = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer gueltig' }, body: '{}' });
    expect(res.status).toBe(401);
    await new Promise<void>((r) => plain.close(() => r()));
  });
});

describe('OIDC-Prüfung', () => {
  const opts = { audience: 'https://w.run.app/worker', serviceAccountEmail: 'wegweiser-tasks@p.iam.gserviceaccount.com' };
  const client = (payload: Record<string, unknown> | Error) => ({
    verifyIdToken: vi.fn(async () => {
      if (payload instanceof Error) throw payload;
      return { getPayload: () => payload };
    }),
  });

  it('akzeptiert nur das Tasks-Dienstkonto mit passender Audience', async () => {
    const c = client({ email: opts.serviceAccountEmail, email_verified: true });
    const verify = createTaskVerifier(opts, c as never);
    expect(await verify('Bearer abc')).toBe(true);
    expect(c.verifyIdToken).toHaveBeenCalledWith({ idToken: 'abc', audience: opts.audience });
  });

  it('lehnt andere Dienstkonten, ungültige Tokens und fehlende Header ab', async () => {
    expect(await createTaskVerifier(opts, client({ email: 'boese@x.com', email_verified: true }) as never)('Bearer a')).toBe(false);
    expect(await createTaskVerifier(opts, client(new Error('Wrong recipient')) as never)('Bearer a')).toBe(false);
    expect(await createTaskVerifier(opts, client({ email: opts.serviceAccountEmail, email_verified: true }) as never)(undefined)).toBe(false);
    expect(await createTaskVerifier(opts, client({ email: opts.serviceAccountEmail, email_verified: true }) as never)('Basic a')).toBe(false);
  });
});

describe('Cloud Tasks', () => {
  it('legt einen Task mit OIDC-Token für den Worker an', async () => {
    vi.spyOn(GoogleAuth.prototype, 'getAccessToken').mockResolvedValue('zugriff');
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
    const d = new CloudTasksDispatcher(
      {
        projectId: 'support-bot-518405',
        location: 'europe-west3',
        queue: 'wegweiser-fragen',
        workerUrl: 'https://w.run.app/worker',
        serviceAccountEmail: 'wegweiser-tasks@support-bot-518405.iam.gserviceaccount.com',
      },
      fetchMock as never,
    );
    await d.dispatch(JOB);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(
      'https://cloudtasks.googleapis.com/v2/projects/support-bot-518405/locations/europe-west3/queues/wegweiser-fragen/tasks',
    );
    const task = JSON.parse(String(init.body)).task;
    expect(task.httpRequest.url).toBe('https://w.run.app/worker');
    expect(task.httpRequest.oidcToken).toEqual({
      serviceAccountEmail: 'wegweiser-tasks@support-bot-518405.iam.gserviceaccount.com',
      audience: 'https://w.run.app/worker',
    });
    expect(JSON.parse(Buffer.from(task.httpRequest.body, 'base64').toString())).toEqual(JOB);
    vi.restoreAllMocks();
  });

  it('prüft Aufträge streng', () => {
    expect(isQuestionJob(JOB)).toBe(true);
    expect(isQuestionJob({ ...JOB, guildId: '../x' })).toBe(false);
    expect(isQuestionJob({ ...JOB, question: '' })).toBe(false);
    expect(isQuestionJob(null)).toBe(false);
  });
});

describe('Tageszähler', () => {
  it('liest nur Zahlen', () => {
    expect(usageFromFirestore({ questions: 3, unanswered: 'x', helpful: 1 })).toEqual({
      questions: 3,
      unanswered: 0,
      helpful: 1,
      notHelpful: 0,
    });
  });

  it('läuft nach 90 Tagen ab', () => {
    expect(expireAt('2026-12-21').toISOString()).toBe('2027-03-21T00:00:00.000Z');
  });
});
