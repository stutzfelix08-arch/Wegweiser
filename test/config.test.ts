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
    });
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
