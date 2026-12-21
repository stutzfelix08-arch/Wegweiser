import type { AreaId, Game } from './areas.js';

/**
 * Vorlagen für die Wissensbereiche. Alles in „[z. B. …]“ bzw. „[Hinweis: …]“
 * ist ein Platzhalter und zählt erst als Wissen, wenn es ersetzt wurde.
 * Zeilen, die nur aus Bezeichnung + Platzhalter bestehen, werden ignoriert.
 */

const HINWEIS =
  '[Hinweis: Ersetze alles in eckigen Klammern durch eure echten Angaben. Zeilen, die noch einen Platzhalter enthalten, kennt der Bot nicht. Nicht benötigte Zeilen einfach löschen.]';

export const TEMPLATES: Record<Game, Record<AreaId, string>> = {
  minecraft: {
    allgemein: [
      HINWEIS,
      'Servername: [z. B. Blockwelt]',
      'Server-IP (Java): [z. B. play.blockwelt.de]',
      'Bedrock-Adresse und Port: [z. B. bedrock.blockwelt.de, Port 19132 – oder „kein Bedrock-Support“]',
      'Unterstützte Versionen: [z. B. 1.20 bis 1.21.4, empfohlen 1.21.4]',
      'Spielmodi: [z. B. Survival, Skyblock, Minigames]',
      'Website: [z. B. https://blockwelt.de]',
    ].join('\n'),
    regeln: [
      HINWEIS,
      '1. [z. B. Respektvoller Umgang – keine Beleidigungen, kein Rassismus]',
      '2. [z. B. Keine Hacks, Cheat-Clients oder X-Ray-Texturepacks]',
      '3. [z. B. Kein Griefing und kein Stehlen aus fremden Grundstücken]',
      '4. [z. B. Keine Werbung für andere Server]',
      '5. [z. B. Erlaubte Mods: Minimap, Shader, OptiFine/Sodium]',
      'Vollständige Regeln: [z. B. https://blockwelt.de/regeln]',
    ].join('\n'),
    raenge_shop: [
      HINWEIS,
      'Ränge: [z. B. Spieler (Standard), VIP für 4,99 €/Monat, VIP+ für 9,99 €/Monat]',
      'Vorteile: [z. B. VIP: 2 zusätzliche Homes, farbiger Chat; VIP+: zusätzlich /fly in der Lobby]',
      'Shop-Adresse: [z. B. https://shop.blockwelt.de]',
      'Zahlungsmethoden: [z. B. PayPal, Paysafecard]',
      'Rang nicht erhalten? [z. B. Bis zu 10 Minuten warten, neu einloggen, sonst Ticket mit Kaufbeleg]',
      'Rückerstattung: [z. B. Keine Rückerstattung bei Bann]',
    ].join('\n'),
    bann_einspruch: [
      HINWEIS,
      'Einspruch einlegen: [z. B. Ticket im Kanal #support mit Spielername, Datum und Grund des Banns]',
      'Bearbeitungszeit: [z. B. in der Regel 48 Stunden]',
      'Bann-Dauer: [z. B. Hacking = permanent, Beleidigung = 1–7 Tage]',
      'Entbannung kaufen: [z. B. nicht möglich]',
    ].join('\n'),
    whitelist_beitritt: [
      HINWEIS,
      'Whitelist: [z. B. Keine Whitelist – jeder kann joinen]',
      'Bewerbung: [z. B. Formular unter https://blockwelt.de/bewerbung]',
      'Mindestalter: [z. B. 12 Jahre]',
      'Cracked/Nicht-Premium-Accounts: [z. B. nicht erlaubt]',
      'Häufige Verbindungsprobleme: [z. B. „Outdated client“ → Version 1.21.4 verwenden]',
    ].join('\n'),
    sonstiges: [
      HINWEIS,
      'Discord-Rollen: [z. B. Rolle „Verifiziert“ nach /verify im Kanal #verifizierung]',
      'Team bewerben: [z. B. Bewerbungen aktuell geschlossen]',
      'Events: [z. B. Jeden Samstag 20 Uhr PvP-Turnier]',
    ].join('\n'),
  },
  hytale: {
    allgemein: [
      HINWEIS,
      'Servername: [z. B. Orbis Reich]',
      'Server-Adresse: [z. B. play.orbisreich.de]',
      'Spielversion: [z. B. aktuelle Early-Access-Version]',
      'Spielmodi: [z. B. Abenteuer, Minigames, Kreativ]',
      'Mods/Plugins: [z. B. Server lädt alle benötigten Inhalte automatisch]',
      'Website: [z. B. https://orbisreich.de]',
    ].join('\n'),
    regeln: [
      HINWEIS,
      '1. [z. B. Respektvoller Umgang – keine Beleidigungen, kein Rassismus]',
      '2. [z. B. Keine Cheats, Bugs ausnutzen ist verboten – bitte melden]',
      '3. [z. B. Kein Griefing und kein Stehlen]',
      '4. [z. B. Keine Werbung für andere Server]',
      'Vollständige Regeln: [z. B. https://orbisreich.de/regeln]',
    ].join('\n'),
    raenge_shop: [
      HINWEIS,
      'Ränge: [z. B. Abenteurer (Standard), Held für 4,99 €/Monat, Legende für 9,99 €/Monat]',
      'Vorteile: [z. B. Held: zusätzliche Lagerplätze; Legende: eigene Kosmetik]',
      'Shop-Adresse: [z. B. https://shop.orbisreich.de]',
      'Zahlungsmethoden: [z. B. PayPal, Kreditkarte]',
      'Rang nicht erhalten? [z. B. Neu einloggen, sonst Ticket mit Kaufbeleg]',
      'Rückerstattung: [z. B. Keine Rückerstattung bei Bann]',
    ].join('\n'),
    bann_einspruch: [
      HINWEIS,
      'Einspruch einlegen: [z. B. Ticket im Kanal #support mit Spielername, Datum und Grund des Banns]',
      'Bearbeitungszeit: [z. B. in der Regel 48 Stunden]',
      'Bann-Dauer: [z. B. Cheaten = permanent, Beleidigung = 1–7 Tage]',
      'Entbannung kaufen: [z. B. nicht möglich]',
    ].join('\n'),
    whitelist_beitritt: [
      HINWEIS,
      'Beitritt: [z. B. Im Spiel unter „Server“ die Adresse play.orbisreich.de hinzufügen]',
      'Whitelist: [z. B. Keine Whitelist – jeder kann joinen]',
      'Bewerbung: [z. B. Formular unter https://orbisreich.de/bewerbung]',
      'Mindestalter: [z. B. 12 Jahre]',
      'Häufige Verbindungsprobleme: [z. B. Spiel auf die neueste Version aktualisieren]',
    ].join('\n'),
    sonstiges: [
      HINWEIS,
      'Discord-Rollen: [z. B. Rolle „Verifiziert“ nach /verify im Kanal #verifizierung]',
      'Team bewerben: [z. B. Bewerbungen aktuell geschlossen]',
      'Events: [z. B. Jeden Samstag 20 Uhr Dungeon-Event]',
    ].join('\n'),
  },
};

/** Alle Vorlagentexte – um „unveränderte Vorlage“ zu erkennen. */
const ALL_TEMPLATE_TEXTS = new Set(Object.values(TEMPLATES).flatMap((t) => Object.values(t)));

export function isUntouchedTemplate(text: string | undefined): boolean {
  return text !== undefined && ALL_TEMPLATE_TEXTS.has(text);
}
