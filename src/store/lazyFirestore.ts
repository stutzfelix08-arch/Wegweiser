import type { GuildConfig, GuildPatch, GuildStore } from './types.js';
import type { UsageCounter, UsageDay, UsageStore } from './usage.js';

/**
 * Firestore wird erst beim ersten Zugriff geladen und verbunden. /hilfe und
 * /frage brauchen beim Kaltstart kein Firestore und antworten so schneller.
 */
export function lazyFirestoreStores(projectId: string): { store: GuildStore; usage: UsageStore } {
  let loaded: Promise<{ store: GuildStore; usage: UsageStore }> | undefined;
  const load = () =>
    (loaded ??= Promise.all([import('./firestoreStore.js'), import('./firestoreUsage.js')]).then(([fs, fu]) => {
      const db = fs.createFirestore(projectId);
      return { store: new fs.FirestoreGuildStore(db), usage: new fu.FirestoreUsageStore(db) };
    }));

  const store: GuildStore = {
    get: async (guildId: string): Promise<GuildConfig | null> => (await load()).store.get(guildId),
    update: async (guildId: string, patch: GuildPatch): Promise<GuildConfig> => (await load()).store.update(guildId, patch),
  };
  const usage: UsageStore = {
    reserveQuestion: async (guildId: string, date: string, limit: number) =>
      (await load()).usage.reserveQuestion(guildId, date, limit),
    increment: async (guildId: string, date: string, counter: UsageCounter): Promise<void> =>
      (await load()).usage.increment(guildId, date, counter),
    get: async (guildId: string, date: string): Promise<UsageDay> => (await load()).usage.get(guildId, date),
  };
  return { store, usage };
}
