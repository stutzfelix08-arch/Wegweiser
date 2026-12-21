import { AREA_IDS, GAME_LABELS, isGame, type Game } from '../knowledge/areas.js';
import { isUntouchedTemplate, TEMPLATES } from '../knowledge/templates.js';
import { isSnowflake } from './register.js';
import { ChannelType, ComponentType } from '../interactions/discord.js';
import { ephemeral, updateMessage, type MessageBody } from '../interactions/messages.js';
import type { Interaction, InteractionResponse } from '../interactions/types.js';
import type { GuildConfig, GuildStore, Knowledge, Routing } from '../store/types.js';
import { knowledgeOverview } from './knowledgeUi.js';

export const SETUP_GAME_ID = 'setup:game';
export const SETUP_ROUTING_ID = 'setup:routing';
export const SETUP_CHANNEL_PREFIX = 'setup:channel:';

function gameStep(config: GuildConfig | null): MessageBody {
  const intro = config?.game
    ? 'Wegweiser ist hier schon eingerichtet. Du kannst alles neu wählen – bereits ausgefülltes Wissen bleibt erhalten.\n\n'
    : '';
  return {
    content:
      `${intro}**Einrichtung – Schritt 1 von 3: Spiel**\n` +
      'Für welches Spiel ist euer Server? Ich lade dann eine passende Vorlage für die Wissensbereiche.',
    components: [
      {
        type: ComponentType.ActionRow,
        components: [
          {
            type: ComponentType.StringSelect,
            custom_id: SETUP_GAME_ID,
            placeholder: 'Spiel wählen',
            options: (Object.keys(GAME_LABELS) as Game[]).map((g) => ({
              label: GAME_LABELS[g],
              value: g,
              default: config?.game === g,
            })),
          },
        ],
      },
    ],
  };
}

function routingStep(config: GuildConfig): MessageBody {
  return {
    content:
      `Spiel: **${config.game ? GAME_LABELS[config.game] : '–'}** ✅\n\n` +
      '**Schritt 2 von 3: Weiterleitung**\n' +
      'Wohin sollen Spieler, wenn ich eine Frage nicht beantworten kann?',
    components: [
      {
        type: ComponentType.ActionRow,
        components: [
          {
            type: ComponentType.StringSelect,
            custom_id: SETUP_ROUTING_ID,
            placeholder: 'Weiterleitung wählen',
            options: [
              {
                label: 'Ticket-Kanal vorhanden',
                value: 'ticket',
                description: 'Ich verweise auf euren Ticket-Kanal (z. B. #support mit Ticket-Tool)',
                default: config.routing === 'ticket',
              },
              {
                label: 'Team-Kanal',
                value: 'team',
                description: 'Ich poste unbeantwortete Fragen in einen Kanal fürs Team',
                default: config.routing === 'team',
              },
            ],
          },
        ],
      },
    ],
  };
}

function channelStep(config: GuildConfig, routing: Routing): MessageBody {
  const text =
    routing === 'ticket'
      ? 'Wähle den Kanal, in dem Spieler ein Ticket öffnen (z. B. #support mit eurem Ticket-Panel).'
      : 'Wähle den Kanal, in den ich unbeantwortete Fragen poste. ' +
        'Wichtig: Wegweiser braucht dort die Rechte **Kanal ansehen** und **Nachrichten senden**.';
  const current = routing === 'ticket' ? config.ticketChannelId : config.teamChannelId;
  const select: Record<string, unknown> = {
    type: ComponentType.ChannelSelect,
    custom_id: `${SETUP_CHANNEL_PREFIX}${routing}`,
    placeholder: 'Kanal auswählen',
    channel_types:
      routing === 'ticket'
        ? [ChannelType.Text, ChannelType.Announcement, ChannelType.Forum]
        : [ChannelType.Text, ChannelType.Announcement],
  };
  if (current) select.default_values = [{ id: current, type: 'channel' }];
  return {
    content:
      `Spiel: **${config.game ? GAME_LABELS[config.game] : '–'}** ✅\n\n` +
      `**Schritt 2 von 3: ${routing === 'ticket' ? 'Ticket-Kanal' : 'Team-Kanal'}**\n${text}`,
    components: [{ type: ComponentType.ActionRow, components: [select] }],
  };
}

/** Füllt leere oder unveränderte Vorlagen-Bereiche mit der Vorlage des gewählten Spiels. */
export function templateUpdates(config: GuildConfig | null, game: Game): Knowledge {
  const updates: Knowledge = {};
  for (const area of AREA_IDS) {
    const current = config?.knowledge[area];
    if (current === undefined || current.trim() === '' || isUntouchedTemplate(current)) {
      updates[area] = TEMPLATES[game][area];
    }
  }
  return updates;
}

export async function handleSetupCommand(interaction: Interaction, store: GuildStore): Promise<InteractionResponse> {
  const body = gameStep(await store.get(interaction.guild_id!));
  return ephemeral(body.content ?? '', { components: body.components });
}

export async function handleSetupComponent(
  interaction: Interaction,
  store: GuildStore,
): Promise<InteractionResponse> {
  const guildId = interaction.guild_id!;
  const customId = interaction.data?.custom_id ?? '';
  const value = interaction.data?.values?.[0];

  if (customId === SETUP_GAME_ID) {
    if (!isGame(value)) return ephemeral('Unbekanntes Spiel.');
    const before = await store.get(guildId);
    const config = await store.update(guildId, { game: value, knowledge: templateUpdates(before, value) });
    return updateMessage(routingStep(config));
  }

  if (customId === SETUP_ROUTING_ID) {
    if (value !== 'ticket' && value !== 'team') return ephemeral('Unbekannte Auswahl.');
    const config = (await store.get(guildId)) ?? { guildId, knowledge: {} };
    return updateMessage(channelStep(config, value));
  }

  if (customId.startsWith(SETUP_CHANNEL_PREFIX)) {
    const routing = customId.slice(SETUP_CHANNEL_PREFIX.length);
    if ((routing !== 'ticket' && routing !== 'team') || !value || !isSnowflake(value)) {
      return ephemeral('Ungültige Auswahl.');
    }
    const config = await store.update(
      guildId,
      routing === 'ticket' ? { routing, ticketChannelId: value } : { routing, teamChannelId: value },
    );
    return updateMessage(
      knowledgeOverview(config, '✅ **Schritt 1 und 2 sind gespeichert.**\n\n**Schritt 3 von 3: Wissen**'),
    );
  }

  return ephemeral('Diese Aktion kenne ich nicht.');
}
