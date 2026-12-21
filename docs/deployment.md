# Deployment einrichten (einmalig)

Wegweiser wird per **Cloud-Run-Continuous-Deployment** ausgeliefert: Jeder Push auf `main`
startet in Cloud Build einen Build mit dem `Dockerfile`. Dabei laufen Typprüfung und Tests.
Schlägt etwas fehl, wird **nicht** deployt. Sonst geht die neue Version automatisch live.

Die Schritte führst du einmalig aus: Teil A in der **Cloud Shell**
([shell.cloud.google.com](https://shell.cloud.google.com)), Teil B in der **Console**.

---

## A. Cloud Shell: Projekt, Dienstkonto, Geheimnis

**1. Projekt setzen**

```bash
gcloud config set project support-bot-518405
```

**2. Artifact Registry aktivieren** (speichert die Container-Images, wenige Cent im Monat)

```bash
gcloud services enable artifactregistry.googleapis.com run.googleapis.com cloudbuild.googleapis.com
```

**3. Eigenes Dienstkonto für den Betrieb** (ohne Zusatzrechte – Rechte kommen erst, wenn sie gebraucht werden)

```bash
gcloud iam service-accounts create wegweiser-run --display-name="Wegweiser (Cloud Run)"
```

**4. Bot-Token im Secret Manager** (ersetze `TOKEN` selbst, nicht in den Chat kopieren)

```bash
printf '%s' 'TOKEN' | gcloud secrets create DISCORD_BOT_TOKEN --data-file=-
```

Den Token brauchen in Phase 1 nur das Registrieren der Befehle (Schritt D), nicht der laufende Dienst.

---

## B. Console: Cloud-Run-Dienst mit Continuous Deployment

Voraussetzung: Der Branch `main` existiert im Repository.

1. [Cloud Run](https://console.cloud.google.com/run?project=support-bot-518405) öffnen →
   **Dienst erstellen**.
2. **„Kontinuierlich aus einem Repository bereitstellen (Quelle oder Funktion)“** wählen →
   **Mit Cloud Build einrichten**.
   - Repository-Anbieter: **GitHub** → anmelden und die **Cloud Build GitHub App** für
     `stutzfelix08-arch/wegweiser` installieren (nur dieses Repository freigeben).
   - Repository: `stutzfelix08-arch/wegweiser`
   - Branch: `^main$`
   - Build-Typ: **Dockerfile**, Speicherort `/Dockerfile`
   - Speichern.
3. Dienstname: `wegweiser`, Region: **europe-west3 (Frankfurt)**.
4. Authentifizierung: **Öffentlichen Zugriff zulassen** (prüfen, ob es übernommen wurde – sonst siehe
   Fehlersuche „403 Forbidden“; Discord muss den Endpunkt erreichen;
   jede Anfrage wird im Code per Signatur geprüft).
5. Abrechnung: **Anfragebasiert**.
6. Dienst-Skalierung / Autoscaling: **Mindestanzahl Instanzen 0**, **Maximalanzahl Instanzen 2**.
7. Unter **Container, Volumes, Netzwerk, Sicherheit**:
   - Container → Port `8080`, Arbeitsspeicher `512 MiB`, CPU `1`,
     Zeitlimit für Anfragen `30` Sekunden, Maximale gleichzeitige Anfragen `80`.
   - Sicherheit → Dienstkonto: **`wegweiser-run`**.
8. **Erstellen**. Fragt die Console, ob dem Cloud-Build-Dienstkonto Rollen gewährt werden
   sollen (z. B. *Cloud Run Admin*, *Dienstkontonutzer*), bestätige das.

Der erste Build startet automatisch (Verlauf: [Cloud Build → Verlauf](https://console.cloud.google.com/cloud-build/builds?project=support-bot-518405)).
Er dauert etwa 2–4 Minuten.

Die Einstellungen aus Schritt 3–7 bleiben bei jedem neuen Deployment erhalten.

---

## C. Discord verbinden

1. Dienst-URL prüfen (Cloud Shell):

   ```bash
   URL="$(gcloud run services describe wegweiser --region=europe-west3 --format='value(status.url)')" && curl -s "$URL/health" && echo && echo "$URL/interactions"
   ```

   Erwartet: `{"status":"ok"}` und darunter die Interactions Endpoint URL.
2. Im [Discord-Entwicklerportal](https://discord.com/developers/applications/1584447524322938952/information)
   unter **Allgemeine Informationen → Endpunkt-URL für Interaktionen** (*Interactions Endpoint URL*,
   unter dem Public Key – **nicht** unter „WebHooks“) die URL `https://…run.app/interactions` eintragen und
   **Änderungen speichern**. Discord schickt dabei Test-Anfragen (gültig und ungültig signiert) –
   nur wenn beide richtig beantwortet werden, lässt sich speichern.
3. Bot auf „Shortwave Square“ einladen:
   https://discord.com/oauth2/authorize?client_id=1584447524322938952&scope=bot+applications.commands&permissions=2147486720

---

## D. Slash-Befehle registrieren (Cloud Shell)

Immer dann nötig, wenn sich Befehle ändern (ich sage dir Bescheid).

```bash
git clone https://github.com/stutzfelix08-arch/wegweiser.git ~/wegweiser 2>/dev/null; cd ~/wegweiser && git checkout main && git pull
```

```bash
npm ci
```

```bash
DISCORD_BOT_TOKEN="$(gcloud secrets versions access latest --secret=DISCORD_BOT_TOKEN)" npm run register -- --guild 1459846211166011545
```

Danach auf dem Server `/hilfe` eingeben.

---

## E. Firestore (ab Phase 2)

Wegweiser speichert pro Server die Einrichtung und das hinterlegte Wissen in Firestore
(Native Mode, Frankfurt). Bei unserer Datenmenge bleibt das im kostenlosen Kontingent.

**1. Firestore-API aktivieren**

```bash
gcloud services enable firestore.googleapis.com --project=support-bot-518405
```

**2. Datenbank anlegen** (Native Mode, Region Frankfurt – lässt sich später nicht ändern)

```bash
gcloud firestore databases create --location=europe-west3 --type=firestore-native --project=support-bot-518405
```

**3. Dem Dienstkonto Lese-/Schreibzugriff geben** (nur auf Firestore, nichts anderes)

```bash
gcloud projects add-iam-policy-binding support-bot-518405 --member="serviceAccount:wegweiser-run@support-bot-518405.iam.gserviceaccount.com" --role="roles/datastore.user" --condition=None
```

Danach den neuen Stand deployen (Push auf `main`) und die Befehle neu registrieren (Teil D).

---

## Optional, empfohlen: Budget-Warnung

[Abrechnung → Budgets & Benachrichtigungen](https://console.cloud.google.com/billing/budgets) →
Budget erstellen für Projekt `support-bot-518405`, Betrag **5 €**, Warnungen bei 50 %, 90 % und 100 %.
Das stoppt keine Kosten, schickt dir aber rechtzeitig eine E-Mail.

---

## Fehlersuche

| Problem | Ursache / Lösung |
|---|---|
| Build schlägt fehl | Log in Cloud Build ansehen; oft schlägt ein Test fehl → mir den Log-Ausschnitt schicken |
| FETCHSOURCE: `developerconnect.gitRepositoryLinks.fetchReadToken` denied | Dem Build-Dienstkonto fehlt `roles/developerconnect.readTokenAccessor` – siehe Befehle unten |
| Deploy-Schritt: „Permission denied“ | Dem Cloud-Build-Dienstkonto fehlen *Cloud Run Admin* und *Dienstkontonutzer* (auf `wegweiser-run`) |
| Öffentlicher Zugriff nicht möglich | Organisationsrichtlinie „Domain Restricted Sharing“ – mir Bescheid geben |
| Discord: URL lässt sich nicht speichern | `/health` prüfen; ist der Dienst erreichbar? Logs in Cloud Run ansehen |
| „Die Anwendung reagiert nicht“, in den Logs kein `POST /interactions` | URL im falschen Feld (z. B. „WebHooks“) – sie gehört unter *Allgemeine Informationen → Endpunkt-URL für Interaktionen* |
| `/setup` meldet „Da ist leider etwas schiefgelaufen“ | Firestore fehlt oder Dienstkonto ohne `roles/datastore.user` (Teil E); Details in den Cloud-Run-Logs |
| `/hilfe` erscheint nicht | Schritt D ausgeführt? Discord-App neu laden (Strg+R) |

### Build-Dienstkonto darf GitHub-Quelle nicht lesen (FETCHSOURCE 403)

```bash
SA="$(gcloud builds triggers list --project=support-bot-518405 --region=europe-west3 --format='value(serviceAccount)' | head -1 | sed 's#.*/##')"; [ -z "$SA" ] && SA="1078186713867-compute@developer.gserviceaccount.com"; echo "$SA"
```

```bash
gcloud projects add-iam-policy-binding support-bot-518405 --member="serviceAccount:$SA" --role="roles/developerconnect.readTokenAccessor" --condition=None
```

Danach in Cloud Build den Trigger erneut **ausführen** (ggf. 1–2 Minuten warten, bis die Rolle wirkt).

### `/health` liefert eine Google-Seite „403 Forbidden“

Der Dienst verlangt eine Anmeldung, der öffentliche Zugriff ist nicht aktiv. Freischalten:

```bash
gcloud run services add-iam-policy-binding wegweiser --project=support-bot-518405 --region=europe-west3 --member=allUsers --role=roles/run.invoker
```

Wird das durch eine Organisationsrichtlinie blockiert, stattdessen:

```bash
gcloud run services update wegweiser --project=support-bot-518405 --region=europe-west3 --no-invoker-iam-check
```

Sicher bleibt der Endpunkt trotzdem: Jede Interaktion ohne gültige Discord-Signatur wird mit 401 abgelehnt.

### Dienstkonto `wegweiser-run` „does not exist“

Schritt A3 fehlt. Konto anlegen, Rolle vergeben und den Dienst darauf umstellen:

```bash
gcloud iam service-accounts create wegweiser-run --display-name="Wegweiser (Cloud Run)" --project=support-bot-518405
```

```bash
gcloud projects add-iam-policy-binding support-bot-518405 --member="serviceAccount:wegweiser-run@support-bot-518405.iam.gserviceaccount.com" --role="roles/datastore.user" --condition=None
```

```bash
gcloud run services update wegweiser --project=support-bot-518405 --region=europe-west3 --service-account=wegweiser-run@support-bot-518405.iam.gserviceaccount.com
```

Prüfen, welches Konto der Dienst nutzt:

```bash
gcloud run services describe wegweiser --project=support-bot-518405 --region=europe-west3 --format='value(spec.template.spec.serviceAccountName)'
```
