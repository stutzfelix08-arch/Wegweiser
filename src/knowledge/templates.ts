import type { AreaId, Game } from './areas.js';
import { LEGACY_TEMPLATE_TEXTS } from './templatesLegacy.js';

/**
 * Vorlagen für die Wissensbereiche – bewusst kurz, damit das Ausfüllen schnell geht.
 * Alles in „[z. B. …]“ bzw. „[Hinweis: …]“ ist ein Platzhalter und zählt erst als
 * Wissen, wenn es ersetzt wurde. Zeilen, die nur aus Bezeichnung + Platzhalter
 * bestehen, werden ignoriert.
 */

const HINWEIS = '[Hinweis: Platzhalter in eckigen Klammern ersetzen, unpassende Zeilen löschen. Eigener Text ist jederzeit möglich.]';

export const TEMPLATES: Record<Game, Record<AreaId, string>> = {
  minecraft: {
    allgemein: [
      HINWEIS,
      'Servername: [z. B. Blockwelt]',
      'Server-IP: [z. B. play.blockwelt.de – Bedrock: Port 19132]',
      'Version: [z. B. 1.20 bis 1.21.4]',
      'Website: [z. B. https://blockwelt.de]',
    ].join('\n'),
    regeln: [
      HINWEIS,
      '[Hinweis: Am schnellsten: Regeln aus eurem Regel-Kanal hier einfügen.]',
      '1. [z. B. Keine Hacks, Cheat-Clients oder X-Ray]',
      '2. [z. B. Kein Griefing, keine Beleidigungen]',
    ].join('\n'),
    raenge_shop: [
      HINWEIS,
      'Shop: [z. B. https://shop.blockwelt.de]',
      'Ränge: [z. B. VIP für 4,99 €/Monat mit 2 zusätzlichen Homes]',
      'Rang nicht erhalten? [z. B. Neu einloggen, sonst Ticket mit Kaufbeleg]',
    ].join('\n'),
    bann_einspruch: [
      HINWEIS,
      'Einspruch: [z. B. Ticket im Kanal #support mit Spielername und Datum]',
      'Bearbeitungszeit: [z. B. etwa 48 Stunden]',
    ].join('\n'),
    whitelist_beitritt: [
      HINWEIS,
      'Whitelist: [z. B. Keine Whitelist – jeder kann joinen]',
      'Cracked-Accounts: [z. B. nicht erlaubt]',
    ].join('\n'),
    sonstiges: [HINWEIS, '[z. B. Events: jeden Samstag 20 Uhr PvP-Turnier]'].join('\n'),
  },
  hytale: {
    allgemein: [
      HINWEIS,
      'Servername: [z. B. Orbis Reich]',
      'Server-Adresse: [z. B. play.orbisreich.de]',
      'Spielversion: [z. B. aktuelle Early-Access-Version]',
      'Website: [z. B. https://orbisreich.de]',
    ].join('\n'),
    regeln: [
      HINWEIS,
      '[Hinweis: Am schnellsten: Regeln aus eurem Regel-Kanal hier einfügen.]',
      '1. [z. B. Keine Cheats, Bugs melden statt ausnutzen]',
      '2. [z. B. Kein Griefing, keine Beleidigungen]',
    ].join('\n'),
    raenge_shop: [
      HINWEIS,
      'Shop: [z. B. https://shop.orbisreich.de]',
      'Ränge: [z. B. Held für 4,99 €/Monat mit zusätzlichen Lagerplätzen]',
      'Rang nicht erhalten? [z. B. Neu einloggen, sonst Ticket mit Kaufbeleg]',
    ].join('\n'),
    bann_einspruch: [
      HINWEIS,
      'Einspruch: [z. B. Ticket im Kanal #support mit Spielername und Datum]',
      'Bearbeitungszeit: [z. B. etwa 48 Stunden]',
    ].join('\n'),
    whitelist_beitritt: [
      HINWEIS,
      'Beitritt: [z. B. Im Spiel unter „Server“ die Adresse hinzufügen]',
      'Whitelist: [z. B. Keine Whitelist – jeder kann joinen]',
    ].join('\n'),
    sonstiges: [HINWEIS, '[z. B. Events: jeden Samstag 20 Uhr Dungeon-Event]'].join('\n'),
  },
};

// Frühere Vorlagenfassungen zählen ebenfalls als „unverändert“ und dürfen ersetzt werden.
const ALL_TEMPLATE_TEXTS = new Set([
  ...Object.values(TEMPLATES).flatMap((t) => Object.values(t)),
  ...LEGACY_TEMPLATE_TEXTS,
]);

export function isUntouchedTemplate(text: string | undefined): boolean {
  return text !== undefined && ALL_TEMPLATE_TEXTS.has(text);
}

/** Leer, nur Leerzeichen oder unveränderte Vorlage → darf automatisch befüllt werden. */
export function isReplaceable(text: string | undefined): boolean {
  return text === undefined || text.trim() === '' || isUntouchedTemplate(text);
}
