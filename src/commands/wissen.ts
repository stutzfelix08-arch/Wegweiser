import { AREA_LABELS, isAreaId, MAX_AREA_LENGTH, type AreaId } from '../knowledge/areas.js';
import { containsPlaceholder } from '../knowledge/placeholders.js';
import { ButtonStyle, ComponentType } from '../interactions/discord.js';
import { ephemeral, updateMessage } from '../interactions/messages.js';
import type { Interaction, InteractionResponse, ModalComponent } from '../interactions/types.js';
import type { GuildStore } from '../store/types.js';
import { areaStatus, EDIT_PREFIX, knowledgeModal, knowledgeOverview, SAVE_PREFIX, TEXT_INPUT_ID } from './knowledgeUi.js';

const STATUS_FOOTER = {
  fertig: 'Status: ausgefüllt',
  teilweise: 'Status: teilweise ausgefüllt – Zeilen mit Platzhaltern kennt der Bot nicht',
  offen: 'Status: noch leer bzw. nur Vorlage – der Bot kennt hier noch nichts',
} as const;

function areaOption(interaction: Interaction): { sub?: string; area?: AreaId } {
  const sub = interaction.data?.options?.[0];
  const bereich = sub?.options?.find((o) => o.name === 'bereich')?.value;
  return { sub: sub?.name, area: isAreaId(bereich) ? bereich : undefined };
}

export async function handleWissenCommand(interaction: Interaction, store: GuildStore): Promise<InteractionResponse> {
  const { sub, area } = areaOption(interaction);
  if (!area) return ephemeral('Bitte wähle einen gültigen Bereich.');
  const config = await store.get(interaction.guild_id!);

  if (sub === 'bearbeiten') return knowledgeModal(area, config);

  if (sub === 'anzeigen') {
    const text = config?.knowledge[area] ?? '';
    return ephemeral('', {
      embeds: [
        {
          title: `Wissen: ${AREA_LABELS[area]}`,
          description: text.trim() ? text : '*Dieser Bereich ist noch leer.*',
          footer: { text: STATUS_FOOTER[areaStatus(text)] },
          color: 0x2f855a,
        },
      ],
      components: [
        {
          type: ComponentType.ActionRow,
          components: [
            { type: ComponentType.Button, style: ButtonStyle.Primary, label: 'Bearbeiten', custom_id: `${EDIT_PREFIX}${area}` },
          ],
        },
      ],
    });
  }
  return ephemeral('Unbekannter Unterbefehl.');
}

/** Button „Bereich bearbeiten“ → Formular öffnen. */
export async function handleWissenEditButton(interaction: Interaction, store: GuildStore): Promise<InteractionResponse> {
  const area = interaction.data?.custom_id?.slice(EDIT_PREFIX.length);
  if (!isAreaId(area)) return ephemeral('Unbekannter Bereich.');
  return knowledgeModal(area, await store.get(interaction.guild_id!));
}

/** Sucht den Wert eines Textfelds – unterstützt Action-Row- und Label-Layout. */
export function findModalValue(components: ModalComponent[] | undefined, customId: string): string | undefined {
  for (const c of components ?? []) {
    if (c.custom_id === customId && typeof c.value === 'string') return c.value;
    const nested = findModalValue([...(c.components ?? []), ...(c.component ? [c.component] : [])], customId);
    if (nested !== undefined) return nested;
  }
  return undefined;
}

/** Formular abgeschickt → speichern. */
export async function handleWissenModal(interaction: Interaction, store: GuildStore): Promise<InteractionResponse> {
  const area = interaction.data?.custom_id?.slice(SAVE_PREFIX.length);
  if (!isAreaId(area)) return ephemeral('Unbekannter Bereich.');
  const raw = findModalValue(interaction.data?.components, TEXT_INPUT_ID);
  if (raw === undefined) return ephemeral('Das Formular war leer oder ungültig.');
  const text = raw.replace(/\r\n?/g, '\n').trim().slice(0, MAX_AREA_LENGTH);

  const config = await store.update(interaction.guild_id!, { knowledge: { [area]: text } });
  const hint = containsPlaceholder(text)
    ? ' Hinweis: Es sind noch Platzhalter in [eckigen Klammern] übrig – diese Zeilen kennt der Bot nicht.'
    : '';
  const intro = `✅ **${AREA_LABELS[area]}** gespeichert.${hint}`;

  // Aus dem Einrichtungsassistenten bzw. der Übersicht geöffnet → Übersicht aktualisieren
  if (interaction.message) return updateMessage(knowledgeOverview(config, intro));
  return ephemeral(intro);
}
