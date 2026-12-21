import type { InteractionResponse } from '../interactions/types.js';
import { ephemeral } from '../interactions/messages.js';

export const HILFE_TEXT = [
  '**Wegweiser – dein Support-Bot für diesen Server** 🧭',
  '',
  'Ich beantworte Fragen zum Server – aber nur mit dem Wissen, das das Server-Team hinterlegt hat. ' +
    'Weiß ich etwas nicht, sage ich das ehrlich und zeige dir, wo dir das Team weiterhilft.',
  '',
  '**Für alle**',
  '`/frage` – Stell mir eine Frage, z. B. „Wie lautet die Server-IP?“ (nur du siehst die Antwort)',
  '`/hilfe` – Diese Erklärung',
  '',
  '**Für Admins** (Berechtigung „Server verwalten“)',
  '`/setup` – Einrichtung in wenigen Minuten',
  '`/wissen anzeigen` · `/wissen bearbeiten` – Wissen ansehen und ändern',
  '`/status` – Fragen heute und unbeantwortete Fragen',
  '',
  '-# Wegweiser liest keine normalen Nachrichten und speichert keine Chatverläufe.',
].join('\n');

export function handleHilfe(): InteractionResponse {
  return ephemeral(HILFE_TEXT);
}
