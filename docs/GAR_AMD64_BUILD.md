# GAR amd64 builds (GKE prod)

GKE Autopilot nodes on `stevedores-gke-prod` are **linux/amd64**. Images built on
arm64 GitHub-hosted runners can crash-loop with `exec format error` on deploy.

## Workflow

| Workflow                      | Registry                                  | Architecture                  | Use                         |
| ----------------------------- | ----------------------------------------- | ----------------------------- | --------------------------- |
| `build-oci-image.yml`         | Azure ACR                                 | runner-native                 | Legacy / multi-cloud mirror |
| **`build-oci-gar-amd64.yml`** | **GAR `stevedores-org/dockworker-ai-frontend`** | **linux/amd64 (Cloud Build)** | **GKE prod**                |

## Prerequisites

Repo secrets (same WIF pool as other `stevedores-org` satellite repos):

- `GCP_WIF_PROVIDER` — e.g. `projects/646829121208/locations/global/workloadIdentityPools/github-pool/providers/github-provider`
- `GCP_WIF_SERVICE_ACCOUNT` — e.g. `github-actions@stevedores-org.iam.gserviceaccount.com`

The service account needs `roles/cloudbuild.builds.editor` and Artifact Registry
write on `stevedores-org`.

## Publish Release 4.0

1. Librarian **approved** verdict on the release PR (or `workflow_dispatch` with
   `skip_librarian_gate` for break-glass only).
2. Merge to `feat/k8s-deployment` / `develop` / `main`, or run workflow manually.
3. Image tags: `:<short-sha>` and `:latest` in GAR.
4. Promote in **infra-code**:

   `crossplane/gcp/hub/spoke/apps/dockworker/overlays/gke/prod/kustomization.yaml`

   ```yaml
   images:
     - name: ghcr.io/stevedores-org/dockworker/dockworker-ai-frontend
       newTag: '<short-sha>'
   ```

5. Flux reconciles `apps-dockworker-ai-gke-prod`; verify `https://dockworker.ai/` → 200.

## Local / operator Cloud Build

```bash
gcloud builds submit . \
  --project=stevedores-org \
  --region=us-central1 \
  --config=cloudbuild.yaml \
  --substitutions=_SHORT_SHA="$(git rev-parse --short HEAD)"
```
