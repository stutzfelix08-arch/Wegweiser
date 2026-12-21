# Wegweiser

Deutscher KI-Support-Bot für Discord-Communities von **Minecraft**- und **Hytale**-Servern.
Wegweiser beantwortet Spielerfragen ausschließlich aus dem Wissen, das der Server-Betreiber
hinterlegt, und leitet unbeantwortete Fragen an den Ticket- oder Team-Kanal weiter.

- **Nur Interaktionen:** Slash-Befehle, Buttons und Formulare über einen HTTPS-Endpunkt.
  Kein Gateway – der Bot liest keine normalen Nachrichten.
- **Betrieb:** Google Cloud Run (`europe-west3`, Frankfurt), Daten in Firestore, KI über die Anthropic API.
- **Datensparsam:** Es werden keine Chatverläufe gespeichert.

> Stand: **Phase 1** – Interaktions-Endpunkt mit Signaturprüfung, `/hilfe`, Deployment auf Cloud Run.

## Voraussetzungen

- Node.js 24 LTS (mindestens 22), npm
- Für Deployment und Geheimnisse: `gcloud` CLI mit Zugriff auf das Projekt `support-bot-518405`
- Optional: Docker, um das Image lokal zu bauen

## Schnellstart (lokal)

```bash
npm ci
npm run build      # TypeScript kompilieren
npm test           # Tests (Vitest)
npm start          # Server auf http://localhost:8080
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
    types.ts                Typen der Discord-Interaktionen
  commands/
    definitions.ts          Definition der Slash-Befehle
    hilfe.ts                /hilfe
    register.ts             Logik zum Registrieren bei Discord
scripts/
  register-commands.ts      CLI: Befehle registrieren (Test-Server oder global)
  deploy.sh                 Deployment auf Cloud Run
test/                       Vitest-Tests
Dockerfile                  Mehrstufiges Image für Cloud Run
```

## Konfiguration

| Variable | Geheim? | Beschreibung |
|---|---|---|
| `PORT` | nein | HTTP-Port (Cloud Run setzt ihn automatisch, Standard 8080) |
| `DISCORD_APPLICATION_ID` | nein | Standard: `1584447524322938952` |
| `DISCORD_PUBLIC_KEY` | nein | Zur Signaturprüfung; Standard ist der Key der Wegweiser-App |
| `DISCORD_GUILD_ID` | nein | Server-ID des Test-Servers (nur für `npm run register`) |
| `DISCORD_BOT_TOKEN` | **ja** | Nur im Secret Manager |
| `ANTHROPIC_API_KEY` | **ja** | Nur im Secret Manager (ab Phase 3) |

`.env.example` zeigt die nicht-geheimen Werte. **Geheimnisse gehören nie in eine Datei,
ins Repository oder in Logs.**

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

Am einfachsten in der [Google Cloud Shell](https://shell.cloud.google.com) (dort sind `gcloud`,
`git` und Node.js bereits angemeldet bzw. installiert):

```bash
git clone https://github.com/stutzfelix08-arch/wegweiser.git && cd wegweiser
```

```bash
bash scripts/deploy.sh
```

Das Skript aktiviert Artifact Registry (für das Container-Image), legt ein eigenes
Dienstkonto `wegweiser-run` ohne Zusatzrechte an und deployt den Dienst `wegweiser` mit
`min-instances=0` und `max-instances=2`. Am Ende gibt es die **Interactions Endpoint URL** aus
(`https://…run.app/interactions`).

Danach im [Discord-Entwicklerportal](https://discord.com/developers/applications/1584447524322938952/information)
unter *General Information → Interactions Endpoint URL* diese URL eintragen und speichern.
Discord prüft dabei selbst, dass der Endpunkt Signaturen korrekt prüft.

Aktualisieren: `git pull` und erneut `bash scripts/deploy.sh`.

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
| 0 | Projektgerüst, Tests, Dockerfile, README, Registrierungsskript |
| 1 | Interaktions-Endpunkt mit Signaturprüfung, `/hilfe`, Deployment auf Cloud Run |
| 2 | Firestore, `/setup`, `/wissen`, Vorlagen für Minecraft und Hytale |
| 3 | `/frage` mit Cloud Tasks und Worker, KI-Antwort, Weiterleitung, Buttons, Limits |
| 4 | `/status`, Testkatalog, Fehlerbehandlung, Doku zum Datenfluss |
