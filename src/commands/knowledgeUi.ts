import { AREA_IDS, AREA_LABELS, GAME_LABELS, MAX_AREA_LENGTH, type AreaId } from '../knowledge/areas.js';
import { containsPlaceholder, hasKnowledge } from '../knowledge/placeholders.js';
import { TEMPLATES } from '../knowledge/templates.js';
import { ButtonStyle, ComponentType, ResponseType, TextInputStyle } from '../interactions/discord.js';
import type { MessageBody } from '../interactions/messages.js';
import type { InteractionResponse } from '../interactions/types.js';
import type { GuildConfig } from '../store/types.js';

export const EDIT_PREFIX = 'wissen:edit:';
export const SAVE_PREFIX = 'wissen:save:';
export const TEXT_INPUT_ID = 'text';

export type AreaStatus = 'fertig' | 'teilweise' | 'offen';

export function areaStatus(text: string | undefined): AreaStatus {
  if (!hasKnowledge(text)) return 'offen';
  return containsPlaceholder(text ?? '') ? 'teilweise' : 'fertig';
}

const STATUS_ICON: Record<AreaStatus, string> = { fertig: '✅', teilweise: '🟡', offen: '⬜' };
const STATUS_TEXT: Record<AreaStatus, string> = {
  fertig: 'ausgefüllt',
  teilweise: 'teilweise ausgefüllt',
  offen: 'noch leer bzw. nur Vorlage',
};

export function routingSummary(config: GuildConfig): string {
  if (config.routing === 'ticket' && config.ticketChannelId) return `Ticket-Kanal <#${config.ticketChannelId}>`;
  if (config.routing === 'team' && config.teamChannelId) return `Team-Kanal <#${config.teamChannelId}>`;
  return 'noch nicht festgelegt';
}

/** Übersicht der Wissensbereiche mit je einem Button zum Bearbeiten. */
export function knowledgeOverview(config: GuildConfig, intro: string): MessageBody {
  const lines = AREA_IDS.map((id) => {
    const s = areaStatus(config.knowledge[id]);
    return `${STATUS_ICON[s]} **${AREA_LABELS[id]}** – ${STATUS_TEXT[s]}`;
  });
  const game = config.game ? GAME_LABELS[config.game] : 'nicht gewählt';
  const content = [
    intro,
    '',
    `Spiel: **${game}** · Weiterleitung: ${routingSummary(config)}`,
    '',
    '**Wissen ausfüllen** – klicke auf einen Bereich. Ersetze die Platzhalter in [eckigen Klammern] durch eure Angaben; ' +
      'Zeilen mit Platzhaltern kennt der Bot nicht. Am wichtigsten ist **Allgemein**.',
    '',
    ...lines,
  ].join('\n');

  const buttons = AREA_IDS.map((id) => {
    const s = areaStatus(config.knowledge[id]);
    return {
      type: ComponentType.Button,
      style: s === 'fertig' ? ButtonStyle.Secondary : ButtonStyle.Primary,
      label: AREA_LABELS[id],
      emoji: { name: STATUS_ICON[s] },
      custom_id: `${EDIT_PREFIX}${id}`,
    };
  });
  return {
    content,
    components: [
      { type: ComponentType.ActionRow, components: buttons.slice(0, 3) },
      { type: ComponentType.ActionRow, components: buttons.slice(3) },
    ],
  };
}

/** Formular zum Bearbeiten eines Bereichs, vorausgefüllt mit aktuellem Text bzw. Vorlage. */
export function knowledgeModal(area: AreaId, config: GuildConfig | null): InteractionResponse {
  const current = config?.knowledge[area];
  const prefill = current ?? (config?.game ? TEMPLATES[config.game][area] : '');
  const input: Record<string, unknown> = {
    type: ComponentType.TextInput,
    custom_id: TEXT_INPUT_ID,
    label: `Inhalt (max. ${MAX_AREA_LENGTH.toLocaleString('de-DE')} Zeichen)`,
    style: TextInputStyle.Paragraph,
    min_length: 0,
    max_length: MAX_AREA_LENGTH,
    required: false,
    placeholder: 'Schreibe hier, was der Bot zu diesem Thema wissen soll.',
  };
  if (prefill) input.value = prefill.slice(0, MAX_AREA_LENGTH);
  return {
    type: ResponseType.Modal,
    data: {
      custom_id: `${SAVE_PREFIX}${area}`,
      title: `Wissen: ${AREA_LABELS[area]}`,
      components: [{ type: ComponentType.ActionRow, components: [input] }],
    },
  };
}
