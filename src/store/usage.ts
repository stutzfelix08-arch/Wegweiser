/**
 * Tageszähler `guilds/{guildId}/usage/{YYYY-MM-DD}`. Gespeichert werden nur
 * Zahlen – keine Fragen, keine Antworten, keine Nutzer.
 */
export type UsageCounter = 'unanswered' | 'helpful' | 'notHelpful';

export interface UsageDay {
  questions: number;
  unanswered: number;
  helpful: number;
  notHelpful: number;
}

export interface UsageStore {
  /** Zählt eine Frage, sofern das Tageslimit noch nicht erreicht ist. */
  reserveQuestion(guildId: string, date: string, limit: number): Promise<{ allowed: boolean; questions: number }>;
  increment(guildId: string, date: string, counter: UsageCounter): Promise<void>;
  get(guildId: string, date: string): Promise<UsageDay>;
}

/** Tage, nach denen Firestore die Zähler per TTL-Richtlinie löschen darf. */
export const USAGE_RETENTION_DAYS = 90;

export function emptyDay(): UsageDay {
  return { questions: 0, unanswered: 0, helpful: 0, notHelpful: 0 };
}

/** Löschzeitpunkt für die TTL-Richtlinie (Feld `expireAt`). */
export function expireAt(date: string): Date {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + USAGE_RETENTION_DAYS);
  return d;
}

export class MemoryUsageStore implements UsageStore {
  private readonly days = new Map<string, UsageDay>();

  private day(guildId: string, date: string): UsageDay {
    const key = `${guildId}/${date}`;
    let d = this.days.get(key);
    if (!d) {
      d = emptyDay();
      this.days.set(key, d);
    }
    return d;
  }

  async reserveQuestion(guildId: string, date: string, limit: number) {
    const d = this.day(guildId, date);
    if (d.questions >= limit) return { allowed: false, questions: d.questions };
    d.questions += 1;
    return { allowed: true, questions: d.questions };
  }

  async increment(guildId: string, date: string, counter: UsageCounter): Promise<void> {
    this.day(guildId, date)[counter] += 1;
  }

  async get(guildId: string, date: string): Promise<UsageDay> {
    return { ...this.day(guildId, date) };
  }
}
