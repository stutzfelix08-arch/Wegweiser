import { describe, expect, it } from 'vitest';
import { quickstartKnowledge } from '../src/commands/quickstart.js';
import { handleInteraction } from '../src/interactions/handler.js';
import type { Interaction } from '../src/interactions/types.js';
import { effectiveKnowledge } from '../src/knowledge/placeholders.js';
import { TEMPLATES } from '../src/knowledge/templates.js';
import { LEGACY_TEMPLATE_TEXTS } from '../src/knowledge/templatesLegacy.js';
import { MemoryGuildStore } from '../src/store/memoryStore.js';

const GUILD = '1459846211166011545';

function interaction(type: number, data: Interaction['data'], perms = '32', fromMessage = true): Interaction {
  return {
    id: '1',
    application_id: '1',
    type,
    token: 't',
    guild_id: GUILD,
    member: { user: { id: '42', username: 'felix' }, permissions: perms },
    data,
    ...(fromMessage ? { message: { id: 'm' } } : {}),
  };
}

function quickModal(fields: Record<string, string>, perms?: string) {
  return interaction(
    5,
    {
      custom_id: 'setup:quicksave',
      components: Object.entries(fields).map(([custom_id, value]) => ({
        type: 1,
        components: [{ type: 4, custom_id, value }],
      })),
    },
    perms,
  );
}

const FULL = {
  name: 'Blockwelt',
  adresse: 'play.blockwelt.de',
  version: '1.21.4',
  links: 'https://blockwelt.de, Shop: https://shop.blockwelt.de',
  regeln: '1. Keine Hacks\n2. Kein Griefing',
};

async function setupStore(game: 'minecraft' | 'hytale' = 'minecraft') {
  const store = new MemoryGuildStore();
  await handleInteraction(interaction(3, { custom_id: 'setup:game', component_type: 3, values: [game] }), { store });
  await handleInteraction(interaction(3, { custom_id: 'setup:channel:ticket', component_type: 8, values: ['123456789012345678'] }), {
    store,
  });
  return store;
}

describe('Schnellstart', () => {
  it('Übersicht zeigt den Schnellstart-Button zuerst', async () => {
    const store = new MemoryGuildStore();
    const r = await handleInteraction(
      interaction(3, { custom_id: 'setup:channel:ticket', component_type: 8, values: ['123456789012345678'] }),
      { store },
    );
    const rows = r.data?.components as { components: { custom_id: string }[] }[];
    expect(rows[0]?.components[0]?.custom_id).toBe('setup:quick');
    expect(String(r.data?.content)).toMatch(/Schnellstart/);
  });

  it('Button öffnet ein Formular mit 5 Feldern (Discord-Grenzen eingehalten)', async () => {
    const store = await setupStore();
    const r = await handleInteraction(interaction(3, { custom_id: 'setup:quick', component_type: 2 }), { store });
    expect(r.type).toBe(9);
    const rows = r.data?.components as { components: { label: string; placeholder: string }[] }[];
    expect(rows).toHaveLength(5);
    expect(String(r.data?.title).length).toBeLessThanOrEqual(45);
    for (const row of rows) {
      expect(row.components[0]!.label.length).toBeLessThanOrEqual(45);
      expect(row.components[0]!.placeholder.length).toBeLessThanOrEqual(100);
    }
  });

  it('füllt Allgemein, Regeln und Ränge & Shop und meldet „einsatzbereit“', async () => {
    const store = await setupStore();
    const r = await handleInteraction(quickModal(FULL), { store });
    expect(r.type).toBe(7);
    expect(String(r.data?.content)).toMatch(/einsatzbereit/);
    const g = await store.get(GUILD);
    expect(g?.knowledge.allgemein).toBe(
      'Servername: Blockwelt\nSpiel: Minecraft\nServer-IP / Adresse: play.blockwelt.de\nVersion: 1.21.4\n' +
        'Website / Shop: https://blockwelt.de, Shop: https://shop.blockwelt.de',
    );
    expect(g?.knowledge.regeln).toBe('1. Keine Hacks\n2. Kein Griefing');
    expect(g?.knowledge.raenge_shop).toContain('shop.blockwelt.de');
    // Unberührte Bereiche behalten die Vorlage
    expect(g?.knowledge.sonstiges).toBe(TEMPLATES.minecraft.sonstiges);
    // Erzeugtes Wissen enthält keine Platzhalter
    expect(effectiveKnowledge(g?.knowledge.allgemein)).toBe(g?.knowledge.allgemein);
  });

  it('optionale Felder dürfen leer bleiben', async () => {
    const store = await setupStore('hytale');
    await handleInteraction(quickModal({ name: 'Orbis', adresse: 'play.orbis.de', version: '', links: '', regeln: '' }), {
      store,
    });
    const g = await store.get(GUILD);
    expect(g?.knowledge.allgemein).toBe('Servername: Orbis\nSpiel: Hytale\nServer-Adresse: play.orbis.de');
    expect(g?.knowledge.regeln).toBe(TEMPLATES.hytale.regeln);
  });

  it('überschreibt kein eigenes Wissen und sagt das', async () => {
    const store = await setupStore();
    await store.update(GUILD, { knowledge: { regeln: 'Unsere eigenen Regeln.' } });
    const r = await handleInteraction(quickModal(FULL), { store });
    expect((await store.get(GUILD))?.knowledge.regeln).toBe('Unsere eigenen Regeln.');
    expect(String(r.data?.content)).toMatch(/Nicht überschrieben.*Regeln/s);
  });

  it('ersetzt auch Vorlagen der ersten Fassung', async () => {
    const store = new MemoryGuildStore();
    await store.update(GUILD, { game: 'minecraft', routing: 'ticket', knowledge: { allgemein: LEGACY_TEMPLATE_TEXTS[0] } });
    await handleInteraction(quickModal(FULL), { store });
    expect((await store.get(GUILD))?.knowledge.allgemein).toContain('Blockwelt');
  });

  it('Pflichtfelder fehlen → Hinweis, nichts gespeichert', async () => {
    const store = await setupStore();
    const r = await handleInteraction(quickModal({ name: ' ', adresse: '' }), { store });
    expect(String(r.data?.content)).toMatch(/mindestens Servername und Adresse/);
    expect((await store.get(GUILD))?.knowledge.allgemein).toBe(TEMPLATES.minecraft.allgemein);
  });

  it('ohne Weiterleitung noch nicht „einsatzbereit“', async () => {
    const store = new MemoryGuildStore();
    const r = await handleInteraction(quickModal(FULL), { store });
    expect(String(r.data?.content)).toMatch(/Weiterleitung/);
  });

  it('nur für Admins', async () => {
    const store = await setupStore();
    const r = await handleInteraction(quickModal(FULL, '1024'), { store });
    expect(String(r.data?.content)).toMatch(/Server verwalten/);
    expect((await store.get(GUILD))?.knowledge.allgemein).toBe(TEMPLATES.minecraft.allgemein);
  });

  it('ohne gewähltes Spiel entsteht keine Spielzeile', () => {
    const k = quickstartKnowledge({ name: 'A', address: 'b', version: '', links: '', rules: '' }, null);
    expect(k.allgemein).toBe('Servername: A\nServer-IP / Adresse: b');
  });
});

describe('Kürzere Vorlagen', () => {
  it('jede Vorlage hat höchstens 5 Zeilen', () => {
    for (const game of ['minecraft', 'hytale'] as const) {
      for (const text of Object.values(TEMPLATES[game])) expect(text.split('\n').length).toBeLessThanOrEqual(5);
    }
  });

  it('alte Vorlagen enthalten ebenfalls kein Wissen', () => {
    for (const text of LEGACY_TEMPLATE_TEXTS) expect(effectiveKnowledge(text)).toBe('');
  });
});
