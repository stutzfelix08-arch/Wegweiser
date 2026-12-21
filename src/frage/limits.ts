/** Fragen pro Server und Tag (Bauauftrag). */
export const DAILY_QUESTION_LIMIT = 25;
/** Wartezeit pro Nutzer zwischen zwei Fragen. */
export const COOLDOWN_MS = 10_000;

const berlinFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Berlin',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Kalendertag in Europe/Berlin als YYYY-MM-DD – das Limit springt um Mitternacht deutscher Zeit zurück. */
export function berlinDate(now: Date = new Date()): string {
  return berlinFormat.format(now);
}

/**
 * Abklingzeit pro Nutzer, im Arbeitsspeicher der Instanz. Bei höchstens zwei
 * Instanzen genügt das als Bremse; gespeichert wird dabei nichts dauerhaft.
 */
export class Cooldown {
  private readonly last = new Map<string, number>();

  constructor(
    private readonly ms: number = COOLDOWN_MS,
    private readonly now: () => number = Date.now,
  ) {}

  /** Liefert 0, wenn der Nutzer fragen darf (und merkt sich den Zeitpunkt), sonst die Restwartezeit in ms. */
  take(userId: string): number {
    const t = this.now();
    const prev = this.last.get(userId);
    if (prev !== undefined && t - prev < this.ms) return this.ms - (t - prev);
    this.last.set(userId, t);
    if (this.last.size > 10_000) this.prune(t);
    return 0;
  }

  /** Gibt die Abklingzeit wieder frei, z. B. wenn die Frage gar nicht gestellt werden konnte. */
  release(userId: string): void {
    this.last.delete(userId);
  }

  private prune(t: number): void {
    for (const [id, ts] of this.last) if (t - ts >= this.ms) this.last.delete(id);
  }
}
