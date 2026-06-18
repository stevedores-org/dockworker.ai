import React from 'react';
import { Agent, AgentStatus } from '../types';

interface AgentListItemProps {
  agent: Agent;
}

const AgentListItem: React.FC<AgentListItemProps> = ({ agent }) => {
  const statusColorClass = agent.status === AgentStatus.ONLINE ? 'bg-green-500' : 'bg-orange-500';

  let typeTagClass = 'bg-blue-600';
  if (agent.type === 'MCP') typeTagClass = 'bg-indigo-600';
  if (agent.type === 'SENSOR') typeTagClass = 'bg-purple-600';
  if (agent.type === 'RUST_WORKER') typeTagClass = 'bg-orange-600';

  return (
    <div className="bg-gray-800 p-6 rounded-lg shadow-md mb-4 flex flex-col md:flex-row items-start md:items-center justify-between border-l-4 border-transparent hover:border-green-500 transition-all">
      <div className="flex items-center mb-4 md:mb-0">
        <span className={`w-3 h-3 rounded-full mr-3 ${statusColorClass} animate-pulse`}></span>
        <div className="flex flex-col">
          <div className="flex items-center space-x-2">
            <span className="text-xl font-semibold text-gray-100">{agent.name}</span>
            {agent.type === 'RUST_WORKER' && (
              <span className="bg-orange-900 bg-opacity-50 text-orange-400 text-[10px] px-1.5 py-0.5 rounded border border-orange-700 font-bold uppercase tracking-wider">
                Native Speed
              </span>
            )}
          </div>
          <div className="flex items-center mt-1 text-sm text-gray-400">
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-tight text-white ${typeTagClass}`}
            >
              {agent.type.replace('_', ' ')}
            </span>
            <span className="ml-3">v{agent.version}</span>
            <span className="ml-3 italic opacity-70">Updated {agent.lastPulse}</span>
          </div>
          <span className="text-[11px] text-gray-500 mt-1 font-mono">
            {agent.registry}/{agent.name}
          </span>
        </div>
      </div>
      <div className="flex space-x-2 w-full md:w-auto justify-end">
        <button className="px-3 py-1 text-xs font-semibold text-green-400 border border-green-400 rounded-md hover:bg-green-900 transition-colors">
          Metrics
        </button>
        {agent.type === 'RUST_WORKER' ? (
          <button className="px-3 py-1 text-xs font-semibold text-orange-400 border border-orange-400 rounded-md hover:bg-orange-900 transition-colors">
            Profile
          </button>
        ) : (
          <button className="px-3 py-1 text-xs font-semibold text-blue-400 border border-blue-400 rounded-md hover:bg-blue-900 transition-colors">
            Scaling
          </button>
        )}
      </div>
    </div>
  );
};

export default AgentListItem;
