import { AREA_LABELS, GAME_LABELS, type AreaId } from '../knowledge/areas.js';
import { isReplaceable } from '../knowledge/templates.js';
import { ComponentType, ResponseType, TextInputStyle } from '../interactions/discord.js';
import { ephemeral, updateMessage } from '../interactions/messages.js';
import type { Interaction, InteractionResponse } from '../interactions/types.js';
import type { GuildConfig, GuildStore, Knowledge } from '../store/types.js';
import { findModalValue } from '../interactions/modal.js';
import { knowledgeOverview, QUICKSTART_BUTTON_ID, QUICKSTART_MODAL_ID } from './knowledgeUi.js';

export { QUICKSTART_BUTTON_ID, QUICKSTART_MODAL_ID };

export const QUICK_FIELDS = {
  name: 'name',
  address: 'adresse',
  version: 'version',
  links: 'links',
  rules: 'regeln',
} as const;

export interface QuickstartInput {
  name: string;
  address: string;
  version: string;
  links: string;
  rules: string;
}

function shortInput(custom_id: string, label: string, placeholder: string, required: boolean, max = 200) {
  return {
    type: ComponentType.ActionRow,
    components: [
      { type: ComponentType.TextInput, custom_id, label, style: TextInputStyle.Short, required, max_length: max, placeholder },
    ],
  };
}

/** Ein Formular mit fünf Feldern – deckt die häufigsten Spielerfragen ab. */
export function quickstartModal(config: GuildConfig | null): InteractionResponse {
  const hytale = config?.game === 'hytale';
  return {
    type: ResponseType.Modal,
    data: {
      custom_id: QUICKSTART_MODAL_ID,
      title: 'Schnellstart – das Wichtigste',
      components: [
        shortInput(QUICK_FIELDS.name, 'Servername', hytale ? 'z. B. Orbis Reich' : 'z. B. Blockwelt', true, 100),
        shortInput(
          QUICK_FIELDS.address,
          hytale ? 'Server-Adresse' : 'Server-IP / Adresse',
          hytale ? 'z. B. play.orbisreich.de' : 'z. B. play.blockwelt.de (Bedrock: Port 19132)',
          true,
        ),
        shortInput(
          QUICK_FIELDS.version,
          'Version (optional)',
          hytale ? 'z. B. aktuelle Early-Access-Version' : 'z. B. 1.20 bis 1.21.4',
          false,
          100,
        ),
        shortInput(QUICK_FIELDS.links, 'Website / Shop (optional)', 'z. B. https://blockwelt.de, Shop: https://shop.blockwelt.de', false, 300),
        {
          type: ComponentType.ActionRow,
          components: [
            {
              type: ComponentType.TextInput,
              custom_id: QUICK_FIELDS.rules,
              label: 'Wichtigste Regeln (optional)',
              style: TextInputStyle.Paragraph,
              required: false,
              max_length: 3000,
              placeholder: 'Am schnellsten: Text aus eurem Regel-Kanal hier einfügen.',
            },
          ],
        },
      ],
    },
  };
}

const oneLine = (s: string | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

export function readQuickstart(interaction: Interaction): QuickstartInput {
  const c = interaction.data?.components;
  return {
    name: oneLine(findModalValue(c, QUICK_FIELDS.name)),
    address: oneLine(findModalValue(c, QUICK_FIELDS.address)),
    version: oneLine(findModalValue(c, QUICK_FIELDS.version)),
    links: oneLine(findModalValue(c, QUICK_FIELDS.links)),
    rules: (findModalValue(c, QUICK_FIELDS.rules) ?? '').replace(/\r\n?/g, '\n').trim(),
  };
}

/** Baut aus den Formularfeldern die Texte für die Wissensbereiche. */
export function quickstartKnowledge(input: QuickstartInput, config: GuildConfig | null): Knowledge {
  const game = config?.game ? GAME_LABELS[config.game] : undefined;
  const allgemein = [
    `Servername: ${input.name}`,
    game ? `Spiel: ${game}` : '',
    `${config?.game === 'hytale' ? 'Server-Adresse' : 'Server-IP / Adresse'}: ${input.address}`,
    input.version ? `Version: ${input.version}` : '',
    input.links ? `Website / Shop: ${input.links}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const result: Knowledge = { allgemein };
  if (input.rules) result.regeln = input.rules;
  if (input.links) result.raenge_shop = `Website / Shop: ${input.links}`;
  return result;
}

export async function handleQuickstartButton(interaction: Interaction, store: GuildStore): Promise<InteractionResponse> {
  return quickstartModal(await store.get(interaction.guild_id!));
}

export async function handleQuickstartModal(interaction: Interaction, store: GuildStore): Promise<InteractionResponse> {
  const input = readQuickstart(interaction);
  if (!input.name || !input.address) return ephemeral('Bitte gib mindestens Servername und Adresse an.');

  const before = await store.get(interaction.guild_id!);
  const generated = quickstartKnowledge(input, before);

  // Bestehendes eigenes Wissen wird nie überschrieben.
  const apply: Knowledge = {};
  const skipped: AreaId[] = [];
  for (const [area, text] of Object.entries(generated) as [AreaId, string][]) {
    if (isReplaceable(before?.knowledge[area])) apply[area] = text;
    else skipped.push(area);
  }
  const config = await store.update(interaction.guild_id!, { knowledge: apply });

  const skippedNote = skipped.length
    ? `\nNicht überschrieben, weil dort schon eigenes Wissen steht: ${skipped.map((a) => `**${AREA_LABELS[a]}**`).join(', ')} ` +
      '– ändern mit `/wissen bearbeiten`.'
    : '';
  const ready = config.routing
    ? '🎉 **Fertig – Wegweiser ist einsatzbereit.**'
    : '✅ **Schnellstart gespeichert.** Es fehlt noch die Weiterleitung – starte dafür `/setup` erneut.';
  const intro = `${ready}${skippedNote}\nDie weiteren Bereiche sind optional und jederzeit ergänzbar.`;

  if (interaction.message) return updateMessage(knowledgeOverview(config, intro));
  return ephemeral(intro);
}
