#!/bin/bash
set -e

# Configuration
PROJECT_ID="your-gcp-project-id"
GITHUB_REPO="stevedores-org/dockworker.ai"
SERVICE_ACCOUNT_ID="github-actions"
POOL_ID="github-pool"
PROVIDER_ID="github-provider"
REPO_NAME="dockworker-images"
REGION="us-central1"

echo "🚀 Setting up Workload Identity Federation for $GITHUB_REPO using project $PROJECT_ID..."

# 1. Enable Services
echo "1️⃣  Enabling IAM Credentials API & Artifact Registry..."
gcloud services enable iamcredentials.googleapis.com artifactregistry.googleapis.com run.googleapis.com servicemanagement.googleapis.com --project "${PROJECT_ID}"

# 2. Create Service Account
echo "2️⃣  Creating Service Account..."
if gcloud iam service-accounts describe "${SERVICE_ACCOUNT_ID}@${PROJECT_ID}.iam.gserviceaccount.com" --project "${PROJECT_ID}" >/dev/null 2>&1; then
    echo "   Service account exists, skipping creation."
else
    gcloud iam service-accounts create "${SERVICE_ACCOUNT_ID}" \
        --project "${PROJECT_ID}" \
        --display-name="GitHub Actions Service Account"
    echo "   Service account created."
fi

# 2a. Grant Permissions to Service Account
echo "2️⃣🅰️  Granting IAM Permissions..."
# Cloud Run Admin
gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
    --member="serviceAccount:${SERVICE_ACCOUNT_ID}@${PROJECT_ID}.iam.gserviceaccount.com" \
    --role="roles/run.admin" --condition=None --quiet >/dev/null

# Artifact Registry Writer
gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
    --member="serviceAccount:${SERVICE_ACCOUNT_ID}@${PROJECT_ID}.iam.gserviceaccount.com" \
    --role="roles/artifactregistry.writer" --condition=None --quiet >/dev/null

# Service Account User (to act as itself/other SAs during deployment)
gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
    --member="serviceAccount:${SERVICE_ACCOUNT_ID}@${PROJECT_ID}.iam.gserviceaccount.com" \
    --role="roles/iam.serviceAccountUser" --condition=None --quiet >/dev/null

# Service Management Admin (required for domain mapping/TLS)
gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
    --member="serviceAccount:${SERVICE_ACCOUNT_ID}@${PROJECT_ID}.iam.gserviceaccount.com" \
    --role="roles/servicemanagement.admin" --condition=None --quiet >/dev/null

echo "   Permissions granted: run.admin, artifactregistry.writer, iam.serviceAccountUser, servicemanagement.admin"

# 3. Create Workload Identity Pool
echo "3️⃣  Creating Workload Identity Pool..."
if gcloud iam workload-identity-pools describe "${POOL_ID}" --location="global" --project "${PROJECT_ID}" >/dev/null 2>&1; then
    echo "   Pool exists, skipping creation."
else
    gcloud iam workload-identity-pools create "${POOL_ID}" \
        --project "${PROJECT_ID}" \
        --location="global" \
        --display-name="GitHub Actions Pool"
    echo "   Pool created."
fi

# 4. Create Workload Identity Provider
echo "4️⃣  Creating Workload Identity Provider..."
if gcloud iam workload-identity-pools providers describe "${PROVIDER_ID}" --location="global" --workload-identity-pool="${POOL_ID}" --project "${PROJECT_ID}" >/dev/null 2>&1; then
    echo "   Provider exists, skipping creation."
else
    gcloud iam workload-identity-pools providers create-oidc "${PROVIDER_ID}" \
        --project "${PROJECT_ID}" \
        --location="global" \
        --workload-identity-pool="${POOL_ID}" \
        --display-name="GitHub Actions Provider" \
        --attribute-mapping="google.subject=assertion.sub,attribute.actor=assertion.actor,attribute.repository=assertion.repository" \
        --attribute-condition="assertion.repository=='${GITHUB_REPO}'" \
        --issuer-uri="https://token.actions.githubusercontent.com"
    echo "   Provider created."
fi

# 5. Allow GitHub Repo to Impersonate Service Account
echo "5️⃣  Binding Policy..."
WORKLOAD_IDENTITY_POOL_ID=$(gcloud iam workload-identity-pools describe "${POOL_ID}" --project "${PROJECT_ID}" --location="global" --format="value(name)")

gcloud iam service-accounts add-iam-policy-binding "${SERVICE_ACCOUNT_ID}@${PROJECT_ID}.iam.gserviceaccount.com" \
    --project "${PROJECT_ID}" \
    --role="roles/iam.workloadIdentityUser" \
    --member="principalSet://iam.googleapis.com/${WORKLOAD_IDENTITY_POOL_ID}/attribute.repository/${GITHUB_REPO}"

# 6. Ensure Artifact Registry Exists
echo "6️⃣  Ensuring Artifact Registry Repository..."
if gcloud artifacts repositories describe "${REPO_NAME}" --location="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
    echo "   Repository '${REPO_NAME}' exists."
else
    gcloud artifacts repositories create "${REPO_NAME}" \
        --repository-format=docker \
        --location="${REGION}" \
        --description="Dockworker.ai Container Registry" \
        --project="${PROJECT_ID}"
    echo "   Repository '${REPO_NAME}' created."
fi

echo ""
echo "✅ Setup Complete!"
echo "---------------------------------------------------"
echo "Add the following secrets to GitHub:"
echo ""
echo "GCP_PROJECT_ID: $PROJECT_ID"
echo "WIF_PROVIDER: projects/$(gcloud projects describe ${PROJECT_ID} --format='value(projectNumber)')/locations/global/workloadIdentityPools/${POOL_ID}/providers/${PROVIDER_ID}"
echo "WIF_SERVICE_ACCOUNT: ${SERVICE_ACCOUNT_ID}@${PROJECT_ID}.iam.gserviceaccount.com"
echo "---------------------------------------------------"
