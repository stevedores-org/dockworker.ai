import { Agent, AgentStatus, Container } from './types';

export const COLORS = {
  primary: '#3b82f6', // blue-500
  secondary: '#10b981', // emerald-500
  accent: '#8b5cf6', // violet-500
  dark: '#171717',
  danger: '#ef4444'
};

export const MOCK_CONTAINERS: Container[] = [
  {
    id: '1',
    name: 'orchestrator-alpha',
    type: 'mcp',
    status: 'DEPLOYED',
    registry: 'gar.io/dockworkers/mcp-core',
    version: '2.1.0',
    lastUpdated: '2 hours ago'
  },
  {
    id: '2',
    name: 'summarizer-v2',
    type: 'agent',
    status: 'READY',
    registry: 'docker.io/dockworkers/agent-sum',
    version: '1.4.5',
    lastUpdated: '5 mins ago'
  },
  {
    id: '3',
    name: 'llama-3-8b-quant',
    type: 'llm',
    status: 'TESTING',
    registry: 'ghcr.io/dockworkers/models',
    version: 'latest',
    lastUpdated: '1 hour ago'
  }
];

export const MOCK_AGENTS: Agent[] = [
  {
    id: 'orchestrator-alpha',
    name: 'orchestrator-alpha',
    type: 'MCP',
    status: AgentStatus.ONLINE,
    version: 'v2.1.3',
    lastPulse: '19 secs ago',
    registry: 'gar.io/dockworker'
  },
  {
    id: 'rust-sentinel-01',
    name: 'rust-sentinel-01',
    type: 'RUST_WORKER',
    status: AgentStatus.ONLINE,
    version: 'v0.9.0',
    lastPulse: '2 secs ago',
    registry: 'gar.io/dockworker',
    isNative: true
  },
  {
    id: 'summarizer-v2',
    name: 'summarizer-v2',
    type: 'AGENT',
    status: AgentStatus.ONLINE,
    version: 'v1.4.2',
    lastPulse: '0 secs ago',
    registry: 'docker.io/dockworker'
  }
];

export const AGENT_TYPES: string[] = [
  'AGENT (LLM-powered)',
  'SENSOR (Python/Go)',
  'MCP Orchestrator',
  'RUST Sentinel (High Perf)'
];

export const CONTAINER_REGISTRIES: string[] = [
  'gar.io/dockworker',
  'docker.io/my-registry',
  'ghcr.io/my-org'
];
export const ENVIRONMENTS: string[] = ['Knative (serverless)', 'Cloud Run', 'Custom K8s'];

export const DEFAULT_RUST_TEMPLATE = `// High-performance AIOps Sentinel
use dockworker_sdk::prelude::*;

#[sentinel_hook]
async fn on_log_event(event: LogEvent) -> Result<Action, Error> {
    if event.severity > 8 {
        return Ok(Action::TriggerAlert("Critical threshold met".into()));
    }
    Ok(Action::Continue)
}`;
