import { Timestamp } from '@google-cloud/firestore';
import { describe, expect, it } from 'vitest';
import { fromFirestore } from '../src/store/firestoreStore.js';

describe('fromFirestore', () => {
  it('übernimmt nur bekannte, gültige Felder', () => {
    const ts = Timestamp.fromDate(new Date('2027-01-01T00:00:00Z'));
    const g = fromFirestore('1', {
      game: 'minecraft',
      routing: 'team',
      teamChannelId: '123',
      knowledge: { regeln: 'Keine Hacks', unbekannt: 'x', allgemein: 5 },
      createdAt: ts,
      fremd: 'egal',
    });
    expect(g).toEqual({
      guildId: '1',
      game: 'minecraft',
      routing: 'team',
      ticketChannelId: undefined,
      teamChannelId: '123',
      knowledge: { regeln: 'Keine Hacks' },
      createdAt: new Date('2027-01-01T00:00:00Z'),
      updatedAt: undefined,
    });
  });

  it('verwirft ungültige Spiele und Weiterleitungen', () => {
    const g = fromFirestore('1', { game: 'fortnite', routing: 'email' });
    expect(g.game).toBeUndefined();
    expect(g.routing).toBeUndefined();
  });
});
