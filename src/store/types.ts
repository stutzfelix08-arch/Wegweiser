import type { AreaId, Game } from '../knowledge/areas.js';

export type Routing = 'ticket' | 'team';
export type Knowledge = Partial<Record<AreaId, string>>;

/** Dokument `guilds/{guildId}` – bewusst ohne Nutzer- oder Chatdaten. */
export interface GuildConfig {
  guildId: string;
  game?: Game;
  routing?: Routing;
  ticketChannelId?: string;
  teamChannelId?: string;
  knowledge: Knowledge;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface GuildPatch {
  game?: Game;
  routing?: Routing;
  ticketChannelId?: string;
  teamChannelId?: string;
  /** Wird bereichsweise zusammengeführt, andere Bereiche bleiben erhalten. */
  knowledge?: Knowledge;
}

export interface GuildStore {
  get(guildId: string): Promise<GuildConfig | null>;
  /** Legt das Dokument bei Bedarf an (mit createdAt) und führt die Änderung zusammen. */
  update(guildId: string, patch: GuildPatch): Promise<GuildConfig>;
}
