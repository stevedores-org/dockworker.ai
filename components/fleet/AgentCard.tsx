import { useState, useEffect } from 'react';
import { formatDistanceToNow } from './utils';

export interface Agent {
  id: string;
  name: string;
  type: 'MCP' | 'AGENT' | 'SENSOR';
  registry: string;
  version: string;
  lastPulse: Date;
  status: 'active' | 'degraded' | 'offline';
}

interface AgentCardProps {
  agent: Agent;
  onRedeploy: () => void;
  onViewLogs: () => void;
}

export function AgentCard({ agent, onRedeploy, onViewLogs }: AgentCardProps) {
  const [pulseColor, setPulseColor] = useState('bg-green-500 animate-pulse');

  useEffect(() => {
    const updatePulseColor = () => {
      const minutesAgo = (Date.now() - agent.lastPulse.getTime()) / 1000 / 60;
      if (minutesAgo < 5) {
        setPulseColor('bg-green-500 animate-pulse');
      } else if (minutesAgo < 30) {
        setPulseColor('bg-yellow-500');
      } else {
        setPulseColor('bg-red-500');
      }
    };

    updatePulseColor();
    const interval = setInterval(updatePulseColor, 5000);
    return () => clearInterval(interval);
  }, [agent.lastPulse]);

  const getTypeColor = () => {
    switch (agent.type) {
      case 'MCP':
        return 'bg-blue-500/20 text-blue-400';
      case 'AGENT':
        return 'bg-green-500/20 text-green-400';
      case 'SENSOR':
        return 'bg-purple-500/20 text-purple-400';
      default:
        return 'bg-zinc-700 text-zinc-400';
    }
  };

  const getActionButton = () => {
    if (agent.status === 'active') {
      return (
        <button className="px-4 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded text-sm transition-colors border border-zinc-700">
          DEPLOY
        </button>
      );
    } else {
      return (
        <button
          onClick={onRedeploy}
          className="px-4 py-1.5 bg-yellow-600 hover:bg-yellow-500 rounded text-sm transition-colors text-black font-medium"
        >
          RESTART
        </button>
      );
    }
  };

  return (
    <div className="bg-zinc-950 border border-zinc-800 rounded overflow-hidden hover:border-zinc-700 transition-all duration-200 hover:shadow-lg hover:shadow-zinc-900/50">
      {/* Agent Header */}
      <div className="p-4 border-b border-zinc-800">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <h3 className="text-lg font-semibold">{agent.name}</h3>
              <span className={`inline-block w-2 h-2 rounded-full ${pulseColor}`} />
            </div>
            <div
              className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${getTypeColor()}`}
            >
              {agent.type}
            </div>
          </div>
          <div className="flex gap-2">{getActionButton()}</div>
        </div>
      </div>

      {/* Agent Details */}
      <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm bg-zinc-950/50">
        <div>
          <div className="text-zinc-500 mb-1">Registry</div>
          <div className="text-zinc-300 truncate font-mono text-xs">{agent.registry}</div>
        </div>
        <div>
          <div className="text-zinc-500 mb-1">Version</div>
          <div className="text-zinc-300 font-mono text-xs">{agent.version}</div>
        </div>
        <div>
          <div className="text-zinc-500 mb-1">Last Pulse</div>
          <div className="text-zinc-300">{formatDistanceToNow(agent.lastPulse)}</div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="border-t border-zinc-800 grid grid-cols-2">
        <button
          onClick={onViewLogs}
          className="px-4 py-2.5 text-sm hover:bg-zinc-900 transition-colors text-left border-r border-zinc-800 flex items-center gap-2"
        >
          <span>View Logs</span>
        </button>
        <button
          onClick={onRedeploy}
          className="px-4 py-2.5 text-sm hover:bg-zinc-900 transition-colors text-left flex items-center gap-2"
        >
          <span>Redeploy</span>
        </button>
      </div>
    </div>
  );
}
