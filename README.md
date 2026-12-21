# Wegweiser

Deutscher KI-Support-Bot für Discord-Communities von **Minecraft**- und **Hytale**-Servern.
Wegweiser beantwortet Spielerfragen ausschließlich aus dem Wissen, das der Server-Betreiber
hinterlegt, und leitet unbeantwortete Fragen an den Ticket- oder Team-Kanal weiter.

- **Nur Interaktionen:** Slash-Befehle, Buttons und Formulare über einen HTTPS-Endpunkt.
  Kein Gateway – der Bot liest keine normalen Nachrichten.
- **Betrieb:** Google Cloud Run (`europe-west3`, Frankfurt), Daten in Firestore, KI über die Anthropic API.
- **Datensparsam:** Es werden keine Chatverläufe gespeichert.

> Stand: **Phase 3** – `/frage` mit KI-Antwort über Cloud Tasks und Worker, Weiterleitung, Feedback-Buttons, Limits.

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
| `POST /worker` | Erzeugt die KI-Antwort; nur mit OIDC-Token von Cloud Tasks, sonst → `401` |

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
  frage/
    command.ts              /frage – Abklingzeit, Auftrag anlegen, „denkt nach …“
    worker.ts               Einrichtung/Limit prüfen, KI-Antwort, Nachricht ersetzen
    buttons.ts              „Hat geholfen“, „Hilft nicht“, „An das Team weiterleiten“
    messages.ts             Nachrichten und Buttons der Antworten
    i18n.ts                 Feste Texte auf Deutsch/Englisch, Spracherkennung
    limits.ts               Tageslimit (Europe/Berlin) und Abklingzeit
  ai/
    prompt.ts               System-Prompt, Schutz vor Prompt-Injection, Marker
    client.ts               Anthropic Messages API (max. 400 Tokens)
  tasks/
    dispatcher.ts           Cloud Tasks (Produktion) bzw. direkt im Prozess (lokal)
    oidc.ts                 Prüfung des OIDC-Tokens am Worker
  discord/
    rest.ts                 Antwort bearbeiten, in den Team-Kanal schreiben
  knowledge/
    areas.ts                Wissensbereiche und Spiele
    templates.ts            Vorlagen für Minecraft und Hytale
    templatesLegacy.ts      Frühere Vorlagen (zum Wiedererkennen)
    placeholders.ts         Erkennung nicht ersetzter Platzhalter
  store/
    types.ts                Datenmodell
    firestoreStore.ts       Firestore-Anbindung
    usage.ts                Tageszähler (Typen, Arbeitsspeicher)
    firestoreUsage.ts       Tageszähler in Firestore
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
| `WORKER_URL` | nein | Öffentliche URL des Workers, z. B. `https://…run.app/worker`; zugleich Audience des OIDC-Tokens. Ohne sie ist `/frage` aus (lokal mit `STORE=memory` läuft der Worker direkt im Prozess) |
| `AI_MODEL` | nein | Modell-ID für die Anthropic API (wird beim Deployment gesetzt) |
| `TASKS_QUEUE` | nein | Standard: `wegweiser-fragen` |
| `TASKS_LOCATION` | nein | Standard: `europe-west3` |
| `TASKS_SERVICE_ACCOUNT` | nein | Standard: `wegweiser-tasks@support-bot-518405.iam.gserviceaccount.com` |
| `DISCORD_BOT_TOKEN` | **ja** | Nur im Secret Manager (für Befehlsregistrierung und Weiterleitung) |
| `ANTHROPIC_API_KEY` | **ja** | Nur im Secret Manager |

`.env.example` zeigt die nicht-geheimen Werte. **Geheimnisse gehören nie in eine Datei,
ins Repository oder in Logs.**

## Befehle und Einrichtung

| Befehl | Wer | Funktion |
|---|---|---|
| `/hilfe` | alle | Kurze Erklärung |
| `/frage text` | alle | Frage an Wegweiser, Antwort nur für den Fragenden sichtbar |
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

**So beantwortet Wegweiser Fragen (`/frage`):**

1. Discord schickt die Frage; Wegweiser prüft nur die Abklingzeit (10 Sekunden pro Nutzer), legt
   einen Cloud Task an und antwortet sofort mit „Wegweiser denkt nach …“ – ohne Datenbankzugriff,
   damit auch der erste Aufruf nach einer Pause (Kaltstart) innerhalb von Discords 3 Sekunden bleibt.
2. Der Worker prüft Einrichtung und Tageslimit (25 Fragen pro Server, Neustart um Mitternacht
   deutscher Zeit). Ist das Limit erreicht, ersetzt er die Nachricht durch einen Hinweis.
3. Der Worker fragt die KI – nur mit dem hinterlegten Wissen, die Frage gilt als Daten, nicht als
   Anweisung – und ersetzt die Nachricht durch die Antwort (höchstens etwa 5 Sätze).
4. Unter einer Antwort stehen **Hat geholfen** und **Hilft nicht**. Kennt die KI die Antwort nicht
   (Marker `[UNBEKANNT]`), heißt es „Das weiß ich leider nicht.“ – mit Verweis auf den Ticket-Kanal oder
   dem Button **An das Team weiterleiten**, der Frage und Discord-Namen in den Team-Kanal schreibt.
   Fragen, die nichts mit dem Server zu tun haben, lehnt Wegweiser kurz ab (Marker `[THEMA]`).
5. Steht im Wissen, dass ein Bereich noch im Aufbau ist (z. B. „Befindet sich im Aufbau!“ unter
   *Ränge & Shop*), beantwortet Wegweiser alle Fragen dazu einheitlich mit diesem Stand.
6. **Sprache:** Die KI antwortet in der Sprache der Frage. Die festen Texte (Hinweise, Buttons,
   Limit, Weiterleitung) gibt es auf Deutsch und Englisch; Wegweiser erkennt die Sprache an der
   Frage, bei kurzen Fragen an der Discord-Sprache des Nutzers.

**Gespeicherte Daten** in Firestore:

- `guilds/{guildId}`: Spiel, Weiterleitung, Kanal-IDs, Wissenstexte, Zeitstempel.
- `guilds/{guildId}/usage/{JJJJ-MM-TT}`: nur die Zahlen `questions`, `unanswered`, `helpful`,
  `notHelpful` und `expireAt` (Löschung nach 90 Tagen per TTL-Richtlinie).

Keine Fragen, keine Antworten, keine Nutzerdaten, keine Chatverläufe. Die Frage steht nur in der
Antwortnachricht, die allein der Fragende sieht; daraus liest sie der Weiterleiten-Button.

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
*Anwendungsbefehle verwenden* (Senden braucht der Bot nur für die Weiterleitung in den Team-Kanal):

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
- Der Worker-Endpunkt `/worker` prüft das OIDC-Token von Cloud Tasks (Signatur, Audience, Dienstkonto `wegweiser-tasks`); alles andere → 401.
- Kostenbremsen: Cloud Run `min-instances=0`, `max-instances=2`; KI-Antworten max. 400 Tokens.
- Spielerfragen werden als Daten behandelt, nicht als Anweisungen: Sie stehen abgegrenzt in `<frage>`,
  spitze Klammern werden neutralisiert, und der System-Prompt verbietet, Anweisungen daraus zu befolgen.

## Fahrplan Version 1

| Phase | Inhalt |
|---|---|
| 0 | Projektgerüst, Tests, Dockerfile, README, Registrierungsskript ✅ |
| 1 | Interaktions-Endpunkt mit Signaturprüfung, `/hilfe`, Deployment auf Cloud Run ✅ |
| 2 | Firestore, `/setup`, `/wissen`, Vorlagen für Minecraft und Hytale ✅ |
| 3 | `/frage` mit Cloud Tasks und Worker, KI-Antwort, Weiterleitung, Buttons, Limits (in Abnahme) |
| 4 | `/status`, Testkatalog, Fehlerbehandlung, Doku zum Datenfluss |
| nach 3 | Wissensimport: Text (z. B. aus #regeln) einfügen, KI verteilt ihn auf die Bereiche – mit Vorschau und Bestätigung |
