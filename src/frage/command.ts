import { EPHEMERAL, ResponseType } from '../interactions/discord.js';
import { ephemeral } from '../interactions/messages.js';
import { GUILD_ONLY_TEXT } from '../interactions/permissions.js';
import type { Interaction, InteractionResponse } from '../interactions/types.js';
import { AREA_IDS } from '../knowledge/areas.js';
import { hasKnowledge } from '../knowledge/placeholders.js';
import type { GuildConfig } from '../store/types.js';
import { detectLanguage, t } from './i18n.js';
import { normalizeQuestion } from './messages.js';
import type { FrageDeps } from './types.js';

export function isReady(config: GuildConfig | null): config is GuildConfig {
  return !!config && AREA_IDS.some((id) => hasKnowledge(config.knowledge[id]));
}

export function userOf(interaction: Interaction) {
  return interaction.member?.user ?? interaction.user;
}

/**
 * /frage text. Discord erwartet die erste Antwort innerhalb von 3 Sekunden –
 * auch beim Kaltstart. Deshalb hier nichts, was Firestore braucht: nur die
 * Abklingzeit (im Arbeitsspeicher) prüfen, den Auftrag anlegen und sofort
 * „denkt nach …“ zurückgeben. Einrichtung und Tageslimit prüft der Worker.
 */
export async function handleFrageCommand(interaction: Interaction, deps: FrageDeps | undefined): Promise<InteractionResponse> {
  const started = Date.now();
  const guildId = interaction.guild_id;
  if (!guildId) return ephemeral(GUILD_ONLY_TEXT);

  const question = normalizeQuestion(interaction.data?.options?.find((o) => o.name === 'text')?.value);
  const lang = detectLanguage(question, interaction.locale);
  const x = t(lang);
  if (!question) return ephemeral(x.emptyQuestion);
  if (!deps?.dispatcher) return ephemeral(x.notReady);

  const userId = userOf(interaction)?.id;
  if (!userId) return ephemeral(x.error);
  const wait = deps.cooldown.take(userId);
  if (wait > 0) return ephemeral(x.cooldown(Math.ceil(wait / 1000)));

  try {
    await deps.dispatcher.dispatch({ token: interaction.token, guildId, question, lang });
  } catch (err) {
    deps.cooldown.release(userId);
    console.error('Auftrag konnte nicht angelegt werden:', err instanceof Error ? err.message : String(err));
    return ephemeral(x.error);
  }

  // Nur die Dauer loggen (für die Kaltstart-Messung), keine Inhalte.
  console.log(`/frage angenommen in ${Date.now() - started} ms`);
  // Typ 5: Discord zeigt „Wegweiser denkt nach …“, der Worker ersetzt das durch die Antwort.
  return { type: ResponseType.DeferredChannelMessage, data: { flags: EPHEMERAL } };
}
