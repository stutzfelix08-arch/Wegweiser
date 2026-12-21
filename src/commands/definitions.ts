/**
 * Slash-Befehle von Wegweiser. Sie werden mit `npm run register` bei Discord
 * angemeldet. /status kommt in Phase 4 hinzu.
 */

import { MAX_QUESTION_LENGTH } from '../frage/messages.js';
import { AREA_IDS, AREA_LABELS } from '../knowledge/areas.js';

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

/** Optionstypen: 1 = Unterbefehl, 3 = Text */
const SUB_COMMAND = 1;
const STRING = 3;

const bereichOption = {
  name: 'bereich',
  description: 'Welcher Wissensbereich?',
  type: STRING,
  required: true,
  choices: AREA_IDS.map((id) => ({ name: AREA_LABELS[id], value: id })),
};

export const setupCommand: CommandDefinition = {
  name: 'setup',
  description: 'Wegweiser für diesen Server einrichten (Spiel, Weiterleitung, Wissen)',
  type: CHAT_INPUT,
  contexts: GUILD_ONLY,
  default_member_permissions: MANAGE_GUILD,
};

export const wissenCommand: CommandDefinition = {
  name: 'wissen',
  description: 'Wissen des Bots ansehen oder bearbeiten',
  type: CHAT_INPUT,
  contexts: GUILD_ONLY,
  default_member_permissions: MANAGE_GUILD,
  options: [
    { name: 'anzeigen', description: 'Einen Wissensbereich ansehen', type: SUB_COMMAND, options: [bereichOption] },
    { name: 'bearbeiten', description: 'Einen Wissensbereich per Formular ändern', type: SUB_COMMAND, options: [bereichOption] },
  ],
};

export const frageCommand: CommandDefinition = {
  name: 'frage',
  description: 'Stell Wegweiser eine Frage zum Server (nur du siehst die Antwort)',
  type: CHAT_INPUT,
  contexts: GUILD_ONLY,
  options: [
    {
      name: 'text',
      description: 'Deine Frage, z. B. „Wie lautet die Server-IP?“',
      type: STRING,
      required: true,
      min_length: 3,
      max_length: MAX_QUESTION_LENGTH,
    },
  ],
};

export const commands: CommandDefinition[] = [hilfeCommand, frageCommand, setupCommand, wissenCommand];
