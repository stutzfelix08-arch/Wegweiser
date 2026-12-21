import type { GuildConfig, GuildPatch, GuildStore } from './types.js';

/** Speicher im Arbeitsspeicher – für Tests und lokale Entwicklung. */
export class MemoryGuildStore implements GuildStore {
  private readonly guilds = new Map<string, GuildConfig>();

  async get(guildId: string): Promise<GuildConfig | null> {
    const g = this.guilds.get(guildId);
    return g ? structuredClone(g) : null;
  }

  async update(guildId: string, patch: GuildPatch): Promise<GuildConfig> {
    const now = new Date();
    const existing = this.guilds.get(guildId) ?? { guildId, knowledge: {}, createdAt: now };
    const { knowledge, ...rest } = patch;
    const next: GuildConfig = {
      ...existing,
      ...rest,
      knowledge: { ...existing.knowledge, ...knowledge },
      updatedAt: now,
    };
    this.guilds.set(guildId, next);
    return structuredClone(next);
  }
}
