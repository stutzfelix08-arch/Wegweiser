import { ERROR_TEXT } from '../interactions/errors.js';
import { ephemeral, updateMessage } from '../interactions/messages.js';
import { GUILD_ONLY_TEXT } from '../interactions/permissions.js';
import type { Interaction, InteractionResponse } from '../interactions/types.js';
import type { GuildStore } from '../store/types.js';
import { userOf } from './command.js';
import { berlinDate } from './limits.js';
import { extractQuestion, FORWARD_ID, HELPFUL_ID, NOT_HELPFUL_ID, routingHint, teamForwardBody } from './messages.js';
import type { FrageDeps } from './types.js';

export const FORWARDED_TEXT = '✅ Deine Frage wurde an das Server-Team weitergeleitet.';
export const FORWARD_FAILED_TEXT = 'Das Weiterleiten hat leider nicht geklappt. Bitte wende dich direkt an das Server-Team.';

/**
 * Buttons unter einer Antwort. Sie zählen nur – die Frage selbst wird nicht
 * gespeichert; für die Weiterleitung wird sie aus der Antwortnachricht gelesen.
 */
export async function handleFrageComponent(
  interaction: Interaction,
  store: GuildStore,
  deps: FrageDeps | undefined,
): Promise<InteractionResponse> {
  const guildId = interaction.guild_id;
  if (!guildId) return ephemeral(GUILD_ONLY_TEXT);
  if (!deps) return ephemeral(ERROR_TEXT);

  const content = interaction.message?.content ?? '';
  const date = berlinDate(deps.now?.() ?? new Date());

  switch (interaction.data?.custom_id) {
    case HELPFUL_ID:
      await deps.usage.increment(guildId, date, 'helpful');
      return updateMessage({ content: `${content}\n\n-# Danke für dein Feedback! 👍` });

    case NOT_HELPFUL_ID: {
      await deps.usage.increment(guildId, date, 'notHelpful');
      const hint = routingHint(await store.get(guildId));
      return updateMessage({ content: `${content}\n\nSchade! ${hint.text}`, components: hint.components });
    }

    case FORWARD_ID: {
      const question = extractQuestion(content);
      const config = await store.get(guildId);
      const user = userOf(interaction);
      if (!question || !user || config?.routing !== 'team' || !config.teamChannelId) {
        return ephemeral(FORWARD_FAILED_TEXT);
      }
      const name = user.global_name || user.username;
      try {
        await deps.discord.createMessage(config.teamChannelId, teamForwardBody(question, user.id, name));
      } catch (err) {
        console.error('Weiterleiten fehlgeschlagen:', err instanceof Error ? err.message : String(err));
        return updateMessage({ content: `${content}\n\n${FORWARD_FAILED_TEXT}` });
      }
      return updateMessage({ content: `${content}\n\n${FORWARDED_TEXT}` });
    }

    default:
      return ephemeral('Diese Aktion kenne ich nicht.');
  }
}
