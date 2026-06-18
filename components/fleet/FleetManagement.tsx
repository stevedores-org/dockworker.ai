import { useState, useEffect } from 'react';
import { AgentCard, type Agent } from './AgentCard';
import { MetricCard } from './MetricCard';
import { DebugModal } from './DebugModal';
import { PackageModal } from './PackageModal';

interface FleetMetrics {
  activeDeployments: number;
  totalPackaged: number;
  builds24h: number;
  cloudStatus: 'HEALTHY' | 'DEGRADED' | 'OFFLINE';
}

const getInitialAgents = (): Agent[] => [
  {
    id: '1',
    name: 'orchestrator-alpha',
    type: 'MCP',
    registry: 'gar.io/dockworker',
    version: 'v2.1.3',
    lastPulse: new Date(Date.now() - 19 * 1000),
    status: 'active'
  },
  {
    id: '2',
    name: 'summarizer-v2',
    type: 'AGENT',
    registry: 'docker.io/dockworker',
    version: 'v1.4.2',
    lastPulse: new Date(),
    status: 'active'
  },
  {
    id: '3',
    name: 'rust-sentinel-beta',
    type: 'SENSOR',
    registry: 'gar.io/dockworker',
    version: 'v3.0.1',
    lastPulse: new Date(Date.now() - 10 * 1000),
    status: 'active'
  }
];

export function FleetManagement() {
  const [agents, setAgents] = useState<Agent[]>(getInitialAgents());

  const [metrics] = useState<FleetMetrics>({
    activeDeployments: 12,
    totalPackaged: 48,
    builds24h: 156,
    cloudStatus: 'DEGRADED'
  });

  const [debugModalOpen, setDebugModalOpen] = useState(false);
  const [packageModalOpen, setPackageModalOpen] = useState(false);

  // Simulate pulse updates
  useEffect(() => {
    const interval = setInterval(() => {
      setAgents((prev) =>
        prev.map((agent) => {
          if (Math.random() > 0.7) {
            return { ...agent, lastPulse: new Date() };
          }
          return agent;
        })
      );
    }, 10000);

    return () => clearInterval(interval);
  }, []);

  const handleRedeploy = (agentId: string) => {
    console.log('Redeploying agent:', agentId);
    setAgents((prev) =>
      prev.map((agent) =>
        agent.id === agentId
          ? { ...agent, lastPulse: new Date(), status: 'active' as const }
          : agent
      )
    );
  };

  const handleViewLogs = (agentId: string) => {
    console.log('Viewing logs for agent:', agentId);
  };

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <header className="border-b border-zinc-800 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="font-semibold">Dockworker.ai</span>
        </div>
        <div className="flex items-center gap-2">
          <button className="px-3 py-1.5 text-sm bg-zinc-900 hover:bg-zinc-800 rounded border border-zinc-700 transition-colors">
            Docs
          </button>
          <button className="px-3 py-1.5 text-sm bg-zinc-900 hover:bg-zinc-800 rounded border border-zinc-700 transition-colors">
            Upgrade
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="p-6 max-w-[1400px] mx-auto">
        {/* Title Section */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2">Fleet Management</h1>
          <p className="text-zinc-400 text-base">
            Monitor and manage your containerized AI workforce across clusters. Deploy to Knative,
            Cloud Run, or custom K8s environments.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 mb-8">
          <button
            onClick={() => setDebugModalOpen(true)}
            className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 rounded border border-zinc-700 transition-colors flex items-center gap-2"
          >
            <span className="text-yellow-500">●</span> Debug Deployment
          </button>
          <button
            onClick={() => setPackageModalOpen(true)}
            className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 rounded border border-zinc-700 transition-colors"
          >
            + Package New AI
          </button>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <MetricCard label="ACTIVE DEPLOYMENTS" value={metrics.activeDeployments} />
          <MetricCard label="TOTAL PACKAGED" value={metrics.totalPackaged} />
          <MetricCard label="BUILDS (24H)" value={metrics.builds24h} />
          <MetricCard
            label="CLOUD STATUS"
            value={metrics.cloudStatus}
            status={metrics.cloudStatus === 'DEGRADED' ? 'warning' : 'success'}
          />
        </div>

        {/* Agent Cards */}
        <div className="space-y-4">
          {agents.map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent}
              onRedeploy={() => handleRedeploy(agent.id)}
              onViewLogs={() => handleViewLogs(agent.id)}
            />
          ))}
        </div>
      </main>

      <DebugModal isOpen={debugModalOpen} onClose={() => setDebugModalOpen(false)} />
      <PackageModal isOpen={packageModalOpen} onClose={() => setPackageModalOpen(false)} />
    </div>
  );
}
