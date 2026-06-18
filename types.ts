export enum AgentStatus {
  ONLINE = 'ONLINE',
  DEGRADED = 'DEGRADED',
  OFFLINE = 'OFFLINE'
}

export interface Agent {
  id: string;
  name: string;
  type: 'AGENT' | 'MCP' | 'SENSOR' | 'RUST_WORKER';
  status: AgentStatus;
  version: string;
  lastPulse: string;
  registry: string;
  isNative?: boolean;
}

export enum ContainerStatus {
  IDLE = 'IDLE',
  PACKAGING = 'PACKAGING',
  TESTING = 'TESTING',
  READY = 'READY',
  FAILED = 'FAILED',
  DEPLOYED = 'DEPLOYED'
}

export interface Container {
  id: string;
  name: string;
  type: 'agent' | 'llm' | 'rag' | 'mcp';
  status: ContainerStatus;
  registry: string;
  version: string;
  lastUpdated: string;
  config?: {
    runtime: 'python' | 'bun';
    image: string;
    k8sManifest?: string;
  };
}

export interface DeploymentLog {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
}

export interface GeminiResponse {
  dockerfile: string;
  kustomize: string;
  recommendation: string;
}

export interface PackageNewAIForm {
  agentName: string;
  agentType: string;
  containerRegistry: string;
  sourceDirectory: string;
  deploymentTargetKnative: boolean;
  deploymentTargetCloudRun: boolean;
  deploymentTargetCustomK8s: boolean;
  rustSource?: string;
  useWasmRuntime?: boolean;
}

export interface DebugDeploymentForm {
  selectedAgent: string;
  environment: string;
  enableVerboseLogging: boolean;
  attachDebuggerPort: boolean;
  performanceProfiling: boolean;
}
