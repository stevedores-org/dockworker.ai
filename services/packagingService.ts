export type BuildEngine = 'nix' | 'apko' | 'hybrid' | 'auto';

export interface PackageRequest {
  agent_name: string;
  package_type: string;
  runtime: 'cargo' | 'uv' | 'bun';
  engine?: BuildEngine;
  description?: string;
  /** Local build context directory (default `.`). */
  source?: string;
  /** Git repository URL for OCI source annotation — not a filesystem path. */
  repository_url?: string;
  git_sha?: string;
}

export interface ArtifactMapping {
  source: string;
  destination: string;
}

export interface BuildPlanResponse {
  target_name: string;
  engine: BuildEngine;
  image: string;
  tag: string;
  context: string;
  staging_dir: string;
  generated_apko: string;
  oci_tarball: string;
  nix_flake: string | null;
  nix_output: string | null;
  nix_artifacts: ArtifactMapping[];
  apko_repositories: string[];
  apko_packages: string[];
  apko_archs: string[];
  apko_artifacts: ArtifactMapping[];
  entrypoint: string[];
  summary_lines: string[];
  layers: string[];
  notes: string[];
}

export interface ComplianceStatus {
  preview: boolean;
  warden: {
    enabled: boolean;
    status: string;
    fail_on: string;
    findings_high: number;
    findings_critical: number;
  };
  sbom: {
    enabled: boolean;
    format: string;
    status: string;
  };
  slsa: {
    enabled: boolean;
    status: string;
  };
}

export interface PlanResponse {
  success: boolean;
  correlation_id: string;
  plan: BuildPlanResponse;
  apko_yaml: string | null;
  image_tag: string;
}

export interface PackageResponse {
  success: boolean;
  correlation_id: string;
  agent_name: string;
  image_tag: string;
  message: string;
  plan: BuildPlanResponse;
  apko_yaml: string | null;
  compliance: ComplianceStatus;
}

const API_BASE =
  import.meta.env.VITE_DOCKWORKER_API_URL?.replace(/\/$/, '') || 'http://localhost:8080';

async function parseError(response: Response): Promise<string> {
  const text = await response.text();
  try {
    const json = JSON.parse(text) as { error?: string };
    if (json.error) return json.error;
  } catch {
    // fall through to raw text
  }
  return text || `Request failed (${response.status})`;
}

async function postJson<T>(path: string, body: PackageRequest): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return response.json() as Promise<T>;
}

export async function fetchBuildPlan(request: PackageRequest): Promise<PlanResponse> {
  return postJson<PlanResponse>('/package/plan', request);
}

export async function packageAgent(request: PackageRequest): Promise<PackageResponse> {
  return postJson<PackageResponse>('/package', request);
}

export const ENGINE_OPTIONS: { id: BuildEngine; label: string; hint: string }[] = [
  { id: 'hybrid', label: 'Hybrid', hint: 'Nix compile → APKO pack (default for Rust)' },
  { id: 'nix', label: 'Nix', hint: 'Full Nix OCI closure' },
  { id: 'apko', label: 'APKO', hint: 'Wolfi package assembly' },
  { id: 'auto', label: 'Auto', hint: 'Router picks per target' }
];

export function defaultEngineForRuntime(runtime: PackageRequest['runtime']): BuildEngine {
  switch (runtime) {
    case 'cargo':
      return 'hybrid';
    case 'bun':
    case 'uv':
      return 'apko';
    default:
      return 'auto';
  }
}
