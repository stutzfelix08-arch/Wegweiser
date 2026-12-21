/**
 * Slash-Befehle von Wegweiser. Sie werden mit `npm run register` bei Discord
 * angemeldet. Weitere Befehle (/frage, /setup, /wissen, /status) kommen in
 * den späteren Phasen hinzu.
 */

/** Discord-Befehlstyp 1 = CHAT_INPUT (Slash-Befehl) */
const CHAT_INPUT = 1;

/** Berechtigungsbit „Server verwalten“ (MANAGE_GUILD = 1 << 5) */
export const MANAGE_GUILD = (1n << 5n).toString();

/** Kontexte: 0 = Server (Guild). Keine DMs – der Bot arbeitet pro Server. */
const GUILD_ONLY = [0];

export interface CommandDefinition {
  name: string;
  description: string;
  type: number;
  contexts: number[];
  default_member_permissions?: string | null;
  options?: unknown[];
}

export const hilfeCommand: CommandDefinition = {
  name: 'hilfe',
  description: 'Kurze Erklärung, was Wegweiser kann und wie du ihn benutzt',
  type: CHAT_INPUT,
  contexts: GUILD_ONLY,
};

export const commands: CommandDefinition[] = [hilfeCommand];
