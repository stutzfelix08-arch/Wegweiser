import { FieldValue, type Firestore, Timestamp } from '@google-cloud/firestore';
import { emptyDay, expireAt, type UsageCounter, type UsageDay, type UsageStore } from './usage.js';

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function usageFromFirestore(data: Record<string, unknown> | undefined): UsageDay {
  if (!data) return emptyDay();
  return {
    questions: num(data.questions),
    unanswered: num(data.unanswered),
    helpful: num(data.helpful),
    notHelpful: num(data.notHelpful),
  };
}

export class FirestoreUsageStore implements UsageStore {
  constructor(private readonly db: Firestore) {}

  private ref(guildId: string, date: string) {
    return this.db.collection('guilds').doc(guildId).collection('usage').doc(date);
  }

  async reserveQuestion(guildId: string, date: string, limit: number) {
    const ref = this.ref(guildId, date);
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const questions = num(snap.data()?.questions);
      if (questions >= limit) return { allowed: false, questions };
      tx.set(
        ref,
        { questions: questions + 1, expireAt: Timestamp.fromDate(expireAt(date)) },
        { merge: true },
      );
      return { allowed: true, questions: questions + 1 };
    });
  }

  async increment(guildId: string, date: string, counter: UsageCounter): Promise<void> {
    await this.ref(guildId, date).set(
      { [counter]: FieldValue.increment(1), expireAt: Timestamp.fromDate(expireAt(date)) },
      { merge: true },
    );
  }

  async get(guildId: string, date: string): Promise<UsageDay> {
    const snap = await this.ref(guildId, date).get();
    return usageFromFirestore(snap.data());
  }
}
