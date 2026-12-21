import { ERROR_TEXT } from '../interactions/errors.js';
import { EPHEMERAL, ResponseType } from '../interactions/discord.js';
import { ephemeral } from '../interactions/messages.js';
import { GUILD_ONLY_TEXT } from '../interactions/permissions.js';
import type { Interaction, InteractionResponse } from '../interactions/types.js';
import { hasKnowledge } from '../knowledge/placeholders.js';
import { AREA_IDS } from '../knowledge/areas.js';
import type { GuildConfig, GuildStore } from '../store/types.js';
import { berlinDate, DAILY_QUESTION_LIMIT } from './limits.js';
import { limitReachedText, normalizeQuestion, NOT_SET_UP_TEXT } from './messages.js';
import type { FrageDeps } from './types.js';

export const NOT_READY_TEXT = 'Die Fragefunktion ist gerade noch nicht verfügbar. Bitte versuche es später noch einmal.';

export function isReady(config: GuildConfig | null): config is GuildConfig {
  return !!config && AREA_IDS.some((id) => hasKnowledge(config.knowledge[id]));
}

export function userOf(interaction: Interaction) {
  return interaction.member?.user ?? interaction.user;
}

/**
 * /frage text: prüft Einrichtung, Abklingzeit und Tageslimit, legt einen
 * Auftrag für den Worker an und antwortet sofort mit „denkt nach …“ (nur für den Fragenden sichtbar).
 */
export async function handleFrageCommand(
  interaction: Interaction,
  store: GuildStore,
  deps: FrageDeps | undefined,
): Promise<InteractionResponse> {
  const guildId = interaction.guild_id;
  if (!guildId) return ephemeral(GUILD_ONLY_TEXT);

  const question = normalizeQuestion(interaction.data?.options?.find((o) => o.name === 'text')?.value);
  if (!question) return ephemeral('Bitte gib eine Frage ein, z. B. `/frage text: Wie lautet die Server-IP?`');

  if (!deps?.dispatcher) return ephemeral(NOT_READY_TEXT);

  const config = await store.get(guildId);
  if (!isReady(config)) return ephemeral(NOT_SET_UP_TEXT);

  const userId = userOf(interaction)?.id;
  if (!userId) return ephemeral(ERROR_TEXT);
  const wait = deps.cooldown.take(userId);
  if (wait > 0) {
    const s = Math.ceil(wait / 1000);
    return ephemeral(`Nicht so schnell 🙂 Bitte warte noch ${s} ${s === 1 ? 'Sekunde' : 'Sekunden'}, bevor du die nächste Frage stellst.`);
  }

  const date = berlinDate(deps.now?.() ?? new Date());
  const quota = await deps.usage.reserveQuestion(guildId, date, DAILY_QUESTION_LIMIT);
  if (!quota.allowed) return ephemeral(limitReachedText(config, DAILY_QUESTION_LIMIT));

  try {
    await deps.dispatcher.dispatch({ token: interaction.token, guildId, question });
  } catch (err) {
    deps.cooldown.release(userId);
    console.error('Auftrag konnte nicht angelegt werden:', err instanceof Error ? err.message : String(err));
    return ephemeral(ERROR_TEXT);
  }

  // Typ 5: Discord zeigt „Wegweiser denkt nach …“, der Worker ersetzt das durch die Antwort.
  return { type: ResponseType.DeferredChannelMessage, data: { flags: EPHEMERAL } };
}
