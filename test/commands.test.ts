import { describe, expect, it, vi } from 'vitest';
import { commands, MANAGE_GUILD } from '../src/commands/definitions.js';
import { commandsUrl, isSnowflake, parseScope, registerCommands } from '../src/commands/register.js';

const APP = '1584447524322938952';
const GUILD = '123456789012345678';

describe('Befehlsdefinitionen', () => {
  it('enthält /hilfe', () => {
    expect(commands.map((c) => c.name)).toContain('hilfe');
  });

  it('erfüllt die Discord-Vorgaben für Name und Beschreibung', () => {
    for (const c of commands) {
      expect(c.name).toMatch(/^[-_\p{Ll}\p{N}]{1,32}$/u);
      expect(c.description.length).toBeGreaterThan(0);
      expect(c.description.length).toBeLessThanOrEqual(100);
    }
  });

  it('MANAGE_GUILD ist Bit 5 (32)', () => {
    expect(MANAGE_GUILD).toBe('32');
  });
});

describe('Registrierung', () => {
  it('erkennt Snowflakes', () => {
    expect(isSnowflake(APP)).toBe(true);
    expect(isSnowflake('abc')).toBe(false);
    expect(isSnowflake('123/../x')).toBe(false);
  });

  it('baut Guild- und globale URLs', () => {
    expect(commandsUrl(APP, { kind: 'guild', guildId: GUILD })).toBe(
      `https://discord.com/api/v10/applications/${APP}/guilds/${GUILD}/commands`,
    );
    expect(commandsUrl(APP, { kind: 'global' })).toBe(`https://discord.com/api/v10/applications/${APP}/commands`);
    expect(() => commandsUrl(APP, { kind: 'guild', guildId: 'x' })).toThrow();
  });

  it('liest den Bereich aus Argumenten und Umgebung', () => {
    expect(parseScope(['--global'], {})).toEqual({ kind: 'global' });
    expect(parseScope(['--guild', GUILD], {})).toEqual({ kind: 'guild', guildId: GUILD });
    expect(parseScope([], { DISCORD_GUILD_ID: GUILD })).toEqual({ kind: 'guild', guildId: GUILD });
    expect(() => parseScope([], {})).toThrow(/Server-ID/);
  });

  it('sendet PUT mit Bot-Token und gibt Namen/IDs zurück', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify([{ id: '1', name: 'hilfe', extra: true }]), { status: 200 }),
    );
    const result = await registerCommands({
      applicationId: APP,
      botToken: 'test-token',
      scope: { kind: 'guild', guildId: GUILD },
      commands,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(result).toEqual([{ id: '1', name: 'hilfe' }]);
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.method).toBe('PUT');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bot test-token');
  });

  it('meldet Fehler von Discord ohne den Token auszugeben', async () => {
    const fetchImpl = vi.fn(async () => new Response('{"message":"401: Unauthorized"}', { status: 401 }));
    await expect(
      registerCommands({
        applicationId: APP,
        botToken: 'geheim-123',
        scope: { kind: 'global' },
        commands,
        fetchImpl: fetchImpl as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/HTTP 401/);
    await expect(
      registerCommands({
        applicationId: APP,
        botToken: 'geheim-123',
        scope: { kind: 'global' },
        commands,
        fetchImpl: fetchImpl as unknown as typeof fetch,
      }),
    ).rejects.not.toThrow(/geheim-123/);
  });
});
