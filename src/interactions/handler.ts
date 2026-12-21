import { InteractionResponseType, InteractionType } from 'discord-interactions';
import { handleHilfe } from '../commands/hilfe.js';
import { ephemeral } from './messages.js';
import type { Interaction, InteractionResponse } from './types.js';

/** Verarbeitet eine bereits per Signatur geprüfte Interaktion. */
export async function handleInteraction(interaction: Interaction): Promise<InteractionResponse> {
  switch (interaction.type) {
    case InteractionType.PING:
      return { type: InteractionResponseType.PONG };

    case InteractionType.APPLICATION_COMMAND:
      switch (interaction.data?.name) {
        case 'hilfe':
          return handleHilfe();
        default:
          return ephemeral('Diesen Befehl kenne ich (noch) nicht.');
      }

    default:
      return ephemeral('Diese Aktion wird nicht unterstützt.');
  }
}
