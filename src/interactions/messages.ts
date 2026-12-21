import { InteractionResponseFlags, InteractionResponseType } from 'discord-interactions';
import type { InteractionResponse } from './types.js';

/** Antwort, die nur der aufrufende Nutzer sieht. */
export function ephemeral(content: string): InteractionResponse {
  return {
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      content,
      flags: InteractionResponseFlags.EPHEMERAL,
      // Keine automatischen @-Erwähnungen auslösen
      allowed_mentions: { parse: [] },
    },
  };
}
