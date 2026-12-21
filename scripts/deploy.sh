#!/usr/bin/env bash
# Deployt Wegweiser auf Cloud Run (Region Frankfurt).
# Aufruf aus dem Projektordner, z. B. in der Google Cloud Shell:
#   bash scripts/deploy.sh
set -euo pipefail

PROJECT="support-bot-518405"
REGION="europe-west3"
SERVICE="wegweiser"
SA_NAME="wegweiser-run"
SA="${SA_NAME}@${PROJECT}.iam.gserviceaccount.com"

echo "▶ Benötigte Dienste aktivieren (Artifact Registry für das Image) …"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  --project="$PROJECT"

echo "▶ Eigenes Dienstkonto ohne Zusatzrechte für den Betrieb …"
if ! gcloud iam service-accounts describe "$SA" --project="$PROJECT" >/dev/null 2>&1; then
  gcloud iam service-accounts create "$SA_NAME" \
    --display-name="Wegweiser (Cloud Run)" --project="$PROJECT"
fi

echo "▶ Bauen und deployen (dauert einige Minuten) …"
# Kostenbremsen: min-instances=0, max-instances=2.
# Öffentlich erreichbar, weil Discord den Endpunkt aufruft – jede Anfrage
# wird im Code per Ed25519-Signatur geprüft.
gcloud run deploy "$SERVICE" \
  --source . \
  --project="$PROJECT" \
  --region="$REGION" \
  --service-account="$SA" \
  --min-instances=0 \
  --max-instances=2 \
  --cpu=1 \
  --memory=256Mi \
  --concurrency=80 \
  --timeout=30 \
  --allow-unauthenticated \
  --quiet

URL="$(gcloud run services describe "$SERVICE" --project="$PROJECT" --region="$REGION" --format='value(status.url)')"
echo
echo "✔ Fertig. Gesundheitsprüfung:"
curl -fsS "$URL/health" && echo
echo
echo "Interactions Endpoint URL für das Discord-Entwicklerportal:"
echo "  $URL/interactions"
