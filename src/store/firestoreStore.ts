import { Firestore, Timestamp } from '@google-cloud/firestore';
import { isAreaId, isGame } from '../knowledge/areas.js';
import type { GuildConfig, GuildPatch, GuildStore, Knowledge, Routing } from './types.js';

const COLLECTION = 'guilds';

/** Gemeinsame Firestore-Verbindung (REST statt gRPC: schnellerer Kaltstart auf Cloud Run). */
export function createFirestore(projectId?: string): Firestore {
  return new Firestore({ projectId, preferRest: true, ignoreUndefinedProperties: true });
}

function toDate(value: unknown): Date | undefined {
  return value instanceof Timestamp ? value.toDate() : undefined;
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

export function fromFirestore(guildId: string, data: Record<string, unknown>): GuildConfig {
  const knowledge: Knowledge = {};
  const raw = data.knowledge;
  if (raw && typeof raw === 'object') {
    for (const [area, text] of Object.entries(raw)) {
      if (isAreaId(area) && typeof text === 'string') knowledge[area] = text;
    }
  }
  const routing = data.routing === 'ticket' || data.routing === 'team' ? (data.routing as Routing) : undefined;
  return {
    guildId,
    game: isGame(data.game) ? data.game : undefined,
    routing,
    ticketChannelId: str(data.ticketChannelId),
    teamChannelId: str(data.teamChannelId),
    knowledge,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export class FirestoreGuildStore implements GuildStore {
  constructor(private readonly db: Firestore) {}

  static create(projectId?: string): FirestoreGuildStore {
    return new FirestoreGuildStore(createFirestore(projectId));
  }

  async get(guildId: string): Promise<GuildConfig | null> {
    const snap = await this.db.collection(COLLECTION).doc(guildId).get();
    return snap.exists ? fromFirestore(guildId, snap.data() ?? {}) : null;
  }

  async update(guildId: string, patch: GuildPatch): Promise<GuildConfig> {
    const ref = this.db.collection(COLLECTION).doc(guildId);
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const now = Timestamp.now();
      const data: Record<string, unknown> = { ...patch, updatedAt: now };
      if (!snap.exists) data.createdAt = now;
      // merge: true führt auch die knowledge-Map bereichsweise zusammen
      tx.set(ref, data, { merge: true });
      const before = snap.exists ? fromFirestore(guildId, snap.data() ?? {}) : { guildId, knowledge: {} };
      return {
        ...before,
        ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)),
        knowledge: { ...before.knowledge, ...patch.knowledge },
        createdAt: before.createdAt ?? now.toDate(),
        updatedAt: now.toDate(),
      } as GuildConfig;
    });
  }
}
