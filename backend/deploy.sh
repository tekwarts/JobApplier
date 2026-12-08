#!/usr/bin/env bash
# Deploys the JobFiller API to Cloud Run.  Usage: backend/deploy.sh dev|prod
# Secrets live in Secret Manager (never in this repo). Create them once per environment, pasting each value when asked:
#   printf '%s' "<value>" | gcloud secrets create <name> --data-file=-
# Names: jobfiller-<env>-supabase-service-key, -openai-key, -stripe-key, -stripe-webhook-secret
set -euo pipefail
ENV="${1:?dev or prod}"
PROJECT="${GCP_PROJECT:?set GCP_PROJECT to the JobFiller GCP project id}"
REGION="${REGION:-us-east1}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
if [ "$ENV" = dev ]; then
  SUPABASE_URL=$(node -e "console.log(require('$ROOT/extension/config.js').supabaseUrl)")
  ANON=$(node -e "console.log(require('$ROOT/extension/config.js').supabaseAnonKey)")
  SITE=http://localhost:5173
else
  SUPABASE_URL=$(node -e "console.log(require('$ROOT/deploy/$ENV.json').supabaseUrl)")
  ANON=$(node -e "console.log(require('$ROOT/deploy/$ENV.json').supabaseAnonKey)")
  SITE=https://jobfiller.app
fi
SERVICE="jobfiller-api-$ENV"
S="jobfiller-$ENV"
gcloud run deploy "$SERVICE" --quiet --project "$PROJECT" --region "$REGION" --source "$ROOT/backend" \
  --service-account "jobfiller-api@$PROJECT.iam.gserviceaccount.com" \
  --allow-unauthenticated --min-instances 0 --max-instances 4 --memory 512Mi --cpu 1 --concurrency 40 \
  --set-env-vars "^|^SUPABASE_URL=$SUPABASE_URL|SUPABASE_ANON_KEY=$ANON|SITE_URL=$SITE|GOOGLE_CLOUD_PROJECT=$PROJECT|VERTEX_REGION=us-central1|STRIPE_PRICE_PREMIUM_MONTH=${STRIPE_PRICE_PREMIUM_MONTH:-}|ADMIN_EMAILS=${ADMIN_EMAILS:?set ADMIN_EMAILS to the admin page emails, comma-separated}" \
  --set-secrets "SUPABASE_SERVICE_ROLE_KEY=$S-supabase-service-key:latest,OPENAI_API_KEY=$S-openai-key:latest,STRIPE_SECRET_KEY=$S-stripe-key:latest,STRIPE_WEBHOOK_SECRET=$S-stripe-webhook-secret:latest"
gcloud run services describe "$SERVICE" --project "$PROJECT" --region "$REGION" --format 'value(status.url)'
