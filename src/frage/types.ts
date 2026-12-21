import type { AiClient } from '../ai/client.js';
import type { DiscordRest } from '../discord/rest.js';
import type { Dispatcher } from '../tasks/dispatcher.js';
import type { GuildStore } from '../store/types.js';
import type { UsageStore } from '../store/usage.js';
import type { Cooldown } from './limits.js';

/** Abhängigkeiten von /frage und den Antwort-Buttons. */
export interface FrageDeps {
  /** Nur für die Buttons; /frage selbst greift nicht auf Firestore zu (Kaltstart). */
  usage: UsageStore;
  cooldown: Cooldown;
  discord: DiscordRest;
  /** Fehlt, wenn Cloud Tasks nicht eingerichtet ist – dann antwortet /frage mit einem Hinweis. */
  dispatcher?: Dispatcher;
  now?: () => Date;
}

/** Abhängigkeiten des Workers, der die KI-Antwort erzeugt. */
export interface WorkerDeps {
  store: GuildStore;
  usage: UsageStore;
  discord: DiscordRest;
  applicationId: string;
  /** Fehlt, wenn AI_MODEL oder ANTHROPIC_API_KEY nicht gesetzt sind. */
  ai?: AiClient;
  now?: () => Date;
}
