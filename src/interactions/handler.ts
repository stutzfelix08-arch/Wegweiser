import { handleHilfe } from '../commands/hilfe.js';
import { EDIT_PREFIX, SAVE_PREFIX } from '../commands/knowledgeUi.js';
import { handleQuickstartButton, handleQuickstartModal, QUICKSTART_BUTTON_ID, QUICKSTART_MODAL_ID } from '../commands/quickstart.js';
import { handleSetupCommand, handleSetupComponent } from '../commands/setup.js';
import { handleWissenCommand, handleWissenEditButton, handleWissenModal } from '../commands/wissen.js';
import { handleFrageComponent } from '../frage/buttons.js';
import { handleFrageCommand } from '../frage/command.js';
import { FRAGE_PREFIX } from '../frage/messages.js';
import type { FrageDeps } from '../frage/types.js';
import type { GuildStore } from '../store/types.js';
import { InteractionKind, ResponseType } from './discord.js';
import { ERROR_TEXT } from './errors.js';
import { ephemeral } from './messages.js';
import { GUILD_ONLY_TEXT, isAdmin, NO_PERMISSION_TEXT } from './permissions.js';
import type { Interaction, InteractionResponse } from './types.js';

export interface Deps {
  store: GuildStore;
  /** Für /frage und die Antwort-Buttons (fehlt in reinen Einrichtungstests). */
  frage?: FrageDeps;
}

export { ERROR_TEXT } from './errors.js';

/** Interaktionen, die nur Admins („Server verwalten“) auslösen dürfen. */
function isAdminInteraction(interaction: Interaction): boolean {
  const name = interaction.data?.name;
  const customId = interaction.data?.custom_id ?? '';
  if (interaction.type === InteractionKind.Command) return name === 'setup' || name === 'wissen';
  return customId.startsWith('setup:') || customId.startsWith('wissen:');
}

async function route(interaction: Interaction, deps: Deps): Promise<InteractionResponse> {
  const customId = interaction.data?.custom_id ?? '';

  if (isAdminInteraction(interaction)) {
    if (!interaction.guild_id) return ephemeral(GUILD_ONLY_TEXT);
    if (!isAdmin(interaction)) return ephemeral(NO_PERMISSION_TEXT);
  }

  switch (interaction.type) {
    case InteractionKind.Command:
      switch (interaction.data?.name) {
        case 'hilfe':
          return handleHilfe();
        case 'frage':
          return handleFrageCommand(interaction, deps.store, deps.frage);
        case 'setup':
          return handleSetupCommand(interaction, deps.store);
        case 'wissen':
          return handleWissenCommand(interaction, deps.store);
        default:
          return ephemeral('Diesen Befehl kenne ich (noch) nicht.');
      }

    case InteractionKind.Component:
      if (customId === QUICKSTART_BUTTON_ID) return handleQuickstartButton(interaction, deps.store);
      if (customId.startsWith('setup:')) return handleSetupComponent(interaction, deps.store);
      if (customId.startsWith(EDIT_PREFIX)) return handleWissenEditButton(interaction, deps.store);
      if (customId.startsWith(FRAGE_PREFIX)) return handleFrageComponent(interaction, deps.store, deps.frage);
      return ephemeral('Diese Aktion kenne ich nicht.');

    case InteractionKind.ModalSubmit:
      if (customId === QUICKSTART_MODAL_ID) return handleQuickstartModal(interaction, deps.store);
      if (customId.startsWith(SAVE_PREFIX)) return handleWissenModal(interaction, deps.store);
      return ephemeral('Dieses Formular kenne ich nicht.');

    default:
      return ephemeral('Diese Aktion wird nicht unterstützt.');
  }
}

/** Verarbeitet eine bereits per Signatur geprüfte Interaktion. */
export async function handleInteraction(interaction: Interaction, deps: Deps): Promise<InteractionResponse> {
  if (interaction.type === InteractionKind.Ping) return { type: ResponseType.Pong };
  try {
    return await route(interaction, deps);
  } catch (err) {
    // Nur die Fehlermeldung loggen – keine Inhalte, keine Tokens.
    console.error('Fehler bei Interaktion:', err instanceof Error ? err.message : String(err));
    return ephemeral(ERROR_TEXT);
  }
}
