import { EPHEMERAL, ResponseType } from './discord.js';
import type { InteractionResponse } from './types.js';

export interface MessageBody {
  content?: string;
  embeds?: unknown[];
  components?: unknown[];
}

/** Neue Nachricht, die nur der aufrufende Nutzer sieht. */
export function ephemeral(content: string, extra: Omit<MessageBody, 'content'> = {}): InteractionResponse {
  return {
    type: ResponseType.ChannelMessage,
    data: { content, ...extra, flags: EPHEMERAL, allowed_mentions: { parse: [] } },
  };
}

/** Ersetzt die Nachricht, an der die Komponente hängt (z. B. Einrichtungsassistent). */
export function updateMessage(body: MessageBody): InteractionResponse {
  return {
    type: ResponseType.UpdateMessage,
    data: { content: '', embeds: [], components: [], ...body, allowed_mentions: { parse: [] } },
  };
}
