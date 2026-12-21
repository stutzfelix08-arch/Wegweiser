import { describe, expect, it } from 'vitest';
import { commands } from '../src/commands/definitions.js';
import { TEMPLATES } from '../src/knowledge/templates.js';
import { ERROR_TEXT, handleInteraction } from '../src/interactions/handler.js';
import type { Interaction, InteractionResponse } from '../src/interactions/types.js';
import { MemoryGuildStore } from '../src/store/memoryStore.js';
import type { GuildStore } from '../src/store/types.js';

const GUILD = '1459846211166011545';
const ADMIN = '32'; // Server verwalten
const USER = '1024'; // nur Kanal ansehen

function base(type: number, data: Interaction['data'], perms = ADMIN, extra: Partial<Interaction> = {}): Interaction {
  return {
    id: '1',
    application_id: '1584447524322938952',
    type,
    token: 't',
    guild_id: GUILD,
    member: { user: { id: '42', username: 'felix' }, permissions: perms },
    data,
    ...extra,
  };
}
const cmd = (name: string, options?: unknown[], perms?: string) =>
  base(2, { name, type: 1, options: options as never }, perms);
const select = (custom_id: string, value: string) =>
  base(3, { custom_id, component_type: 3, values: [value] }, ADMIN, { message: { id: 'm' } });
const button = (custom_id: string) => base(3, { custom_id, component_type: 2 }, ADMIN, { message: { id: 'm' } });
const modal = (custom_id: string, value: string, fromMessage = true) =>
  base(
    5,
    { custom_id, components: [{ type: 1, components: [{ type: 4, custom_id: 'text', value }] }] },
    ADMIN,
    fromMessage ? { message: { id: 'm' } } : {},
  );

const content = (r: InteractionResponse) => String(r.data?.content ?? '');
const json = (r: InteractionResponse) => JSON.stringify(r);

describe('Befehlsdefinitionen Phase 2', () => {
  it('/setup und /wissen sind nur für „Server verwalten“', () => {
    for (const name of ['setup', 'wissen']) {
      expect(commands.find((c) => c.name === name)?.default_member_permissions).toBe('32');
    }
    expect(commands.find((c) => c.name === 'hilfe')?.default_member_permissions).toBeUndefined();
  });
});

describe('Rechteprüfung', () => {
  it('blockt /setup ohne „Server verwalten“ – auch serverseitig', async () => {
    const store = new MemoryGuildStore();
    const r = await handleInteraction(cmd('setup', undefined, USER), { store });
    expect(content(r)).toMatch(/Server verwalten/);
  });

  it('blockt Setup-Komponenten ohne Rechte', async () => {
    const store = new MemoryGuildStore();
    const i = select('setup:game', 'minecraft');
    i.member!.permissions = USER;
    expect(content(await handleInteraction(i, { store }))).toMatch(/Server verwalten/);
    expect(await store.get(GUILD)).toBeNull();
  });

  it('Administrator darf alles', async () => {
    const r = await handleInteraction(cmd('setup', undefined, '8'), { store: new MemoryGuildStore() });
    expect(content(r)).toMatch(/Schritt 1 von 3/);
  });

  it('verweigert Admin-Befehle außerhalb von Servern', async () => {
    const i = cmd('setup');
    delete i.guild_id;
    expect(content(await handleInteraction(i, { store: new MemoryGuildStore() }))).toMatch(/nur auf einem Server/);
  });
});

describe('Einrichtungsassistent /setup', () => {
  it('führt in drei Schritten durch und speichert alles', async () => {
    const store = new MemoryGuildStore();
    const deps = { store };

    const s1 = await handleInteraction(cmd('setup'), deps);
    expect(s1.type).toBe(4);
    expect(s1.data?.flags).toBe(64);
    expect(json(s1)).toContain('setup:game');

    const s2 = await handleInteraction(select('setup:game', 'minecraft'), deps);
    expect(s2.type).toBe(7);
    expect(content(s2)).toMatch(/Schritt 2 von 3/);
    expect((await store.get(GUILD))?.knowledge.allgemein).toBe(TEMPLATES.minecraft.allgemein);

    const s3 = await handleInteraction(select('setup:routing', 'ticket'), deps);
    expect(json(s3)).toContain('setup:channel:ticket');

    const s4 = await handleInteraction(select('setup:channel:ticket', '123456789012345678'), deps);
    expect(s4.type).toBe(7);
    expect(content(s4)).toMatch(/Schritt 3 von 3/);
    expect(content(s4)).toContain('<#123456789012345678>');
    expect(json(s4)).toContain('wissen:edit:allgemein');

    const g = await store.get(GUILD);
    expect(g).toMatchObject({ game: 'minecraft', routing: 'ticket', ticketChannelId: '123456789012345678' });
    expect(g?.createdAt).toBeInstanceOf(Date);
  });

  it('Team-Kanal wird gespeichert und weist auf Rechte hin', async () => {
    const store = new MemoryGuildStore();
    const s = await handleInteraction(select('setup:routing', 'team'), { store });
    expect(content(s)).toMatch(/Nachrichten senden/);
    await handleInteraction(select('setup:channel:team', '223456789012345678'), { store });
    expect(await store.get(GUILD)).toMatchObject({ routing: 'team', teamChannelId: '223456789012345678' });
  });

  it('Spielwechsel überschreibt kein ausgefülltes Wissen, aber unveränderte Vorlagen', async () => {
    const store = new MemoryGuildStore();
    await handleInteraction(select('setup:game', 'minecraft'), { store });
    await store.update(GUILD, { knowledge: { regeln: 'Keine Hacks.' } });
    await handleInteraction(select('setup:game', 'hytale'), { store });
    const g = await store.get(GUILD);
    expect(g?.knowledge.regeln).toBe('Keine Hacks.');
    expect(g?.knowledge.allgemein).toBe(TEMPLATES.hytale.allgemein);
  });

  it('lehnt manipulierte Werte ab', async () => {
    const store = new MemoryGuildStore();
    expect(content(await handleInteraction(select('setup:game', 'fortnite'), { store }))).toMatch(/Unbekannt/);
    expect(content(await handleInteraction(select('setup:channel:ticket', '../x'), { store }))).toMatch(/Ungültig/);
    expect(content(await handleInteraction(select('setup:channel:boese', '123456789012345678'), { store }))).toMatch(
      /Ungültig/,
    );
  });
});

describe('/wissen', () => {
  const sub = (name: string, bereich: string) => [{ name, type: 1, options: [{ name: 'bereich', type: 3, value: bereich }] }];

  it('bearbeiten öffnet ein vorausgefülltes Formular', async () => {
    const store = new MemoryGuildStore();
    await handleInteraction(select('setup:game', 'hytale'), { store });
    const r = await handleInteraction(cmd('wissen', sub('bearbeiten', 'regeln')), { store });
    expect(r.type).toBe(9);
    expect(r.data?.custom_id).toBe('wissen:save:regeln');
    expect(json(r)).toContain('"max_length":4000');
    expect(json(r)).toContain(JSON.stringify(TEMPLATES.hytale.regeln).slice(1, 30));
  });

  it('Formular speichert und meldet Rest-Platzhalter', async () => {
    const store = new MemoryGuildStore();
    const r = await handleInteraction(modal('wissen:save:allgemein', 'Server-IP: play.x.de\nVersion: [z. B. 1.21]', false), {
      store,
    });
    expect(r.type).toBe(4);
    expect(content(r)).toMatch(/gespeichert/);
    expect(content(r)).toMatch(/Platzhalter/);
    expect((await store.get(GUILD))?.knowledge.allgemein).toBe('Server-IP: play.x.de\nVersion: [z. B. 1.21]');
  });

  it('Formular aus der Übersicht aktualisiert die Übersicht', async () => {
    const store = new MemoryGuildStore();
    const r = await handleInteraction(modal('wissen:save:regeln', 'Keine Hacks.'), { store });
    expect(r.type).toBe(7);
    expect(content(r)).toMatch(/✅ \*\*Regeln\*\* – ausgefüllt/);
  });

  it('kürzt auf 4.000 Zeichen und ignoriert unbekannte Bereiche', async () => {
    const store = new MemoryGuildStore();
    await handleInteraction(modal('wissen:save:sonstiges', 'a'.repeat(5000), false), { store });
    expect((await store.get(GUILD))?.knowledge.sonstiges?.length).toBe(4000);
    expect(content(await handleInteraction(modal('wissen:save:__proto__', 'x'), { store }))).toMatch(/Unbekannt/);
  });

  it('Button öffnet das Formular', async () => {
    const r = await handleInteraction(button('wissen:edit:bann_einspruch'), { store: new MemoryGuildStore() });
    expect(r.type).toBe(9);
  });

  it('anzeigen zeigt den Text als Embed mit Status', async () => {
    const store = new MemoryGuildStore();
    await store.update(GUILD, { knowledge: { regeln: 'Keine Hacks.' } });
    const r = await handleInteraction(cmd('wissen', sub('anzeigen', 'regeln')), { store });
    expect(json(r)).toContain('Keine Hacks.');
    expect(json(r)).toContain('Status: ausgefüllt');
    const leer = await handleInteraction(cmd('wissen', sub('anzeigen', 'sonstiges')), { store });
    expect(json(leer)).toContain('noch leer');
  });
});

describe('Fehlerbehandlung', () => {
  it('Datenbankfehler ergeben eine freundliche Meldung statt Absturz', async () => {
    const kaputt: GuildStore = {
      get: async () => {
        throw new Error('Firestore nicht erreichbar');
      },
      update: async () => {
        throw new Error('Firestore nicht erreichbar');
      },
    };
    const r = await handleInteraction(cmd('setup'), { store: kaputt });
    expect(content(r)).toBe(ERROR_TEXT);
  });
});
