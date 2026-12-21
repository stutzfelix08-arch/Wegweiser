# Wegweiser

Deutscher KI-Support-Bot für Discord-Communities von **Minecraft**- und **Hytale**-Servern.
Wegweiser beantwortet Spielerfragen ausschließlich aus dem Wissen, das der Server-Betreiber
hinterlegt, und leitet unbeantwortete Fragen an den Ticket- oder Team-Kanal weiter.

- **Nur Interaktionen:** Slash-Befehle, Buttons und Formulare über einen HTTPS-Endpunkt.
  Kein Gateway – der Bot liest keine normalen Nachrichten.
- **Betrieb:** Google Cloud Run (`europe-west3`, Frankfurt), Daten in Firestore, KI über die Anthropic API.
- **Datensparsam:** Es werden keine Chatverläufe gespeichert.

> Stand: **Phase 2** – Firestore, Einrichtungsassistent `/setup`, `/wissen`, Vorlagen für Minecraft und Hytale.

## Voraussetzungen

- Node.js 24 LTS (mindestens 22), npm
- Für Deployment und Geheimnisse: `gcloud` CLI mit Zugriff auf das Projekt `support-bot-518405`
- Optional: Docker, um das Image lokal zu bauen

## Schnellstart (lokal)

```bash
npm ci
npm run build      # TypeScript kompilieren
npm test           # Tests (Vitest)
npm start          # Server auf http://localhost:8080 (braucht Google-Zugang für Firestore)
STORE=memory npm start   # ohne Google-Zugang: Daten nur im Arbeitsspeicher
```

Gesundheitsprüfung: `curl http://localhost:8080/health` → `{"status":"ok"}`

Endpunkte:

| Pfad | Zweck |
|---|---|
| `GET /health` | Gesundheitsprüfung |
| `POST /interactions` | Discord-Interaktionen; ohne gültige Ed25519-Signatur → `401` |

Weitere Befehle:

| Befehl | Zweck |
|---|---|
| `npm run dev` | Server mit automatischem Neustart bei Änderungen |
| `npm run typecheck` | Nur Typprüfung |
| `npm run test:watch` | Tests im Beobachtungsmodus |
| `npm run register` | Slash-Befehle bei Discord registrieren (siehe unten) |

## Projektstruktur

```
src/
  index.ts                  Startpunkt (HTTP-Server, sauberes Herunterfahren)
  server.ts                 Routing, Signaturprüfung, Größenlimit
  config.ts                 Nicht-geheime Konfiguration
  interactions/
    handler.ts              Verteilt Interaktionen auf die Befehle
    messages.ts             Antwort-Hilfsfunktionen (z. B. ephemeral)
    modal.ts                Werte aus Formularen lesen
    types.ts                Typen der Discord-Interaktionen
    discord.ts              Konstanten der Discord-API
    permissions.ts          Serverseitige Rechteprüfung („Server verwalten“)
  commands/
    definitions.ts          Definition der Slash-Befehle
    hilfe.ts                /hilfe
    setup.ts                /setup – Einrichtungsassistent
    wissen.ts               /wissen und Formulare zum Bearbeiten
    knowledgeUi.ts          Übersicht und Formular der Wissensbereiche
    quickstart.ts           Schnellstart-Formular
    register.ts             Logik zum Registrieren bei Discord
  knowledge/
    areas.ts                Wissensbereiche und Spiele
    templates.ts            Vorlagen für Minecraft und Hytale
    templatesLegacy.ts      Frühere Vorlagen (zum Wiedererkennen)
    placeholders.ts         Erkennung nicht ersetzter Platzhalter
  store/
    types.ts                Datenmodell
    firestoreStore.ts       Firestore-Anbindung
    memoryStore.ts          Arbeitsspeicher (Tests, lokal)
scripts/
  register-commands.ts      CLI: Befehle registrieren (Test-Server oder global)
test/                       Vitest-Tests
docs/deployment.md          Einrichtung von Continuous Deployment, Secrets, Discord
Dockerfile                  Mehrstufiges Image (inkl. Tests) für Cloud Run
```

## Konfiguration

| Variable | Geheim? | Beschreibung |
|---|---|---|
| `PORT` | nein | HTTP-Port (Cloud Run setzt ihn automatisch, Standard 8080) |
| `DISCORD_APPLICATION_ID` | nein | Standard: `1584447524322938952` |
| `DISCORD_PUBLIC_KEY` | nein | Zur Signaturprüfung; Standard ist der Key der Wegweiser-App |
| `GOOGLE_CLOUD_PROJECT` | nein | Standard: `support-bot-518405` |
| `STORE` | nein | `memory` für lokale Tests ohne Firestore |
| `DISCORD_GUILD_ID` | nein | Server-ID des Test-Servers (nur für `npm run register`) |
| `DISCORD_BOT_TOKEN` | **ja** | Nur im Secret Manager |
| `ANTHROPIC_API_KEY` | **ja** | Nur im Secret Manager (ab Phase 3) |

`.env.example` zeigt die nicht-geheimen Werte. **Geheimnisse gehören nie in eine Datei,
ins Repository oder in Logs.**

## Befehle und Einrichtung

| Befehl | Wer | Funktion |
|---|---|---|
| `/hilfe` | alle | Kurze Erklärung |
| `/setup` | „Server verwalten“ | Assistent: Spiel → Weiterleitung (Ticket- oder Team-Kanal) → **Schnellstart** (ein Formular, ca. 1 Minute) |
| `/wissen anzeigen bereich` | „Server verwalten“ | Wissensbereich ansehen |
| `/wissen bearbeiten bereich` | „Server verwalten“ | Wissensbereich per Formular ändern (max. 4.000 Zeichen) |

Admin-Befehle sind per `default_member_permissions` für „Server verwalten“ freigegeben und werden
zusätzlich serverseitig geprüft.

**Wissensbereiche:** Allgemein · Regeln · Ränge & Shop · Bann & Einspruch · Whitelist & Beitritt · Sonstiges.

**Schnellstart:** Ein Formular mit Servername, Adresse, Version, Website/Shop und den wichtigsten
Regeln füllt *Allgemein*, *Regeln* und *Ränge & Shop*. Danach ist Wegweiser einsatzbereit; die übrigen
Bereiche sind optional. Bereiche mit eigenem Wissen werden dabei nie überschrieben.

**Platzhalter:** Die Vorlagen enthalten Platzhalter wie `[z. B. play.meinserver.de]` oder
`[Hinweis: …]`. Solange eine Zeile nur aus Bezeichnung und Platzhalter besteht
(z. B. `Server-IP: [z. B. play.meinserver.de]`), zählt sie **nicht** als Wissen – der Bot erfindet
also nichts aus den Beispielen. Normale eckige Klammern wie Rang-Präfixe `[VIP]` sind kein Platzhalter.

**Gespeicherte Daten** (`guilds/{guildId}` in Firestore): Spiel, Weiterleitung, Kanal-IDs,
Wissenstexte, Zeitstempel. Keine Nutzerdaten, keine Chatverläufe.

## Geheimnisse im Secret Manager anlegen

Die Werte trägst du selbst ein – ersetze `TOKEN` bzw. `SCHLUESSEL` lokal in deinem Terminal:

```bash
printf '%s' 'TOKEN' | gcloud secrets create DISCORD_BOT_TOKEN --data-file=- --project=support-bot-518405
```

```bash
printf '%s' 'SCHLUESSEL' | gcloud secrets create ANTHROPIC_API_KEY --data-file=- --project=support-bot-518405
```

Tipp: Damit der Wert nicht in der Shell-Historie landet, vorher ein Leerzeichen voranstellen
(bei bash mit `HISTCONTROL=ignorespace`) oder den Wert per `read -s` einlesen.

Neuen Wert für ein bestehendes Geheimnis hinterlegen:

```bash
printf '%s' 'TOKEN' | gcloud secrets versions add DISCORD_BOT_TOKEN --data-file=- --project=support-bot-518405
```

## Slash-Befehle registrieren

Der Token wird direkt aus dem Secret Manager gelesen und nur an Discord geschickt.

**Test-Server „Shortwave Square“** (sofort sichtbar):

```bash
DISCORD_BOT_TOKEN="$(gcloud secrets versions access latest --secret=DISCORD_BOT_TOKEN --project=support-bot-518405)" npm run register -- --guild 1459846211166011545
```

**Global** (für alle Server, Verbreitung kann bis zu einer Stunde dauern):

```bash
DISCORD_BOT_TOKEN="$(gcloud secrets versions access latest --secret=DISCORD_BOT_TOKEN --project=support-bot-518405)" npm run register -- --global
```

Die Server-ID findest du in Discord nach Aktivieren des Entwicklermodus
(Einstellungen → Erweitert) per Rechtsklick auf den Server → „Server-ID kopieren“.

Hinweis: Die Registrierung überschreibt jeweils alle Befehle im gewählten Bereich.
Wer nach dem Test auf global umstellt, sollte die Test-Server-Befehle danach entfernen,
sonst erscheinen sie doppelt.

## Bot einladen

Einladungslink mit den Berechtigungen *Kanäle ansehen*, *Nachrichten senden* und
*Anwendungsbefehle verwenden*:

https://discord.com/oauth2/authorize?client_id=1584447524322938952&scope=bot+applications.commands&permissions=2147486720

## Deployment auf Cloud Run

Deployt wird per **Continuous Deployment**: Jeder Push auf `main` baut in Cloud Build das
`Dockerfile` (inklusive Typprüfung und Tests) und deployt den Dienst `wegweiser` in
`europe-west3`. Schlagen Tests fehl, wird nicht deployt.

Ein Push auf `main` schaltet also eine neue Version live.

Die einmalige Einrichtung (Cloud Shell und Console) steht in **[docs/deployment.md](docs/deployment.md)**.

## Docker

```bash
docker build -t wegweiser .
docker run --rm -p 8080:8080 wegweiser
```

## Sicherheitsgrundsätze

- Geheimnisse ausschließlich im Google Secret Manager.
- Jede eingehende Interaktion wird per Ed25519-Signatur geprüft (ab Phase 1); ungültige Anfragen → 401.
- Der Worker-Endpunkt für KI-Antworten ist nicht öffentlich aufrufbar (ab Phase 3).
- Kostenbremsen: Cloud Run `min-instances=0`, `max-instances=2`; KI-Antworten max. 400 Tokens.
- Spielerfragen werden als Daten behandelt, nicht als Anweisungen.

## Fahrplan Version 1

| Phase | Inhalt |
|---|---|
| 0 | Projektgerüst, Tests, Dockerfile, README, Registrierungsskript ✅ |
| 1 | Interaktions-Endpunkt mit Signaturprüfung, `/hilfe`, Deployment auf Cloud Run ✅ |
| 2 | Firestore, `/setup`, `/wissen`, Vorlagen für Minecraft und Hytale ✅ |
| 3 | `/frage` mit Cloud Tasks und Worker, KI-Antwort, Weiterleitung, Buttons, Limits |
| 4 | `/status`, Testkatalog, Fehlerbehandlung, Doku zum Datenfluss |
| nach 3 | Wissensimport: Text (z. B. aus #regeln) einfügen, KI verteilt ihn auf die Bereiche – mit Vorschau und Bestätigung |
