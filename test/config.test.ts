import { describe, expect, it } from 'vitest';
import { DEFAULT_APPLICATION_ID, DEFAULT_PUBLIC_KEY, loadConfig } from '../src/config.js';

describe('loadConfig', () => {
  it('nutzt Standardwerte', () => {
    const cfg = loadConfig({});
    expect(cfg).toEqual({
      port: 8080,
      projectId: 'support-bot-518405',
      store: 'firestore',
      applicationId: DEFAULT_APPLICATION_ID,
      publicKey: DEFAULT_PUBLIC_KEY,
      workerUrl: undefined,
      tasksQueue: 'wegweiser-fragen',
      tasksLocation: 'europe-west3',
      tasksServiceAccount: 'wegweiser-tasks@support-bot-518405.iam.gserviceaccount.com',
      aiModel: undefined,
    });
  });

  it('liest Worker-URL und KI-Modell', () => {
    const cfg = loadConfig({ WORKER_URL: 'https://wegweiser-abc-ey.a.run.app/worker', AI_MODEL: 'modell-x' });
    expect(cfg.workerUrl).toBe('https://wegweiser-abc-ey.a.run.app/worker');
    expect(cfg.aiModel).toBe('modell-x');
  });

  it('lehnt eine Worker-URL ohne https oder /worker ab', () => {
    expect(() => loadConfig({ WORKER_URL: 'http://x.run.app/worker' })).toThrow(/WORKER_URL/);
    expect(() => loadConfig({ WORKER_URL: 'https://x.run.app/interactions' })).toThrow(/WORKER_URL/);
  });

  it('liest PORT aus der Umgebung', () => {
    expect(loadConfig({ PORT: '3000' }).port).toBe(3000);
  });

  it('erlaubt den Speicher-Modus für lokale Tests', () => {
    expect(loadConfig({ STORE: 'memory' }).store).toBe('memory');
  });

  it('lehnt ungültigen PORT ab', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(/PORT/);
  });
});
