import React, { memo, useCallback } from 'react';
import { Container, ContainerStatus } from '../types';

interface Props {
  container: Container;
  onClick: (id: string) => void;
}

const getStatusColor = (status: ContainerStatus) => {
  switch (status) {
    case ContainerStatus.DEPLOYED:
      return 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20';
    case ContainerStatus.READY:
      return 'text-blue-400 bg-blue-400/10 border-blue-400/20';
    case ContainerStatus.TESTING:
      return 'text-amber-400 bg-amber-400/10 border-amber-400/20';
    case ContainerStatus.FAILED:
      return 'text-red-400 bg-red-400/10 border-red-400/20';
    default:
      return 'text-gray-400 bg-gray-400/10 border-gray-400/20';
  }
};

const getTypeIcon = (type: string) => {
  switch (type) {
    case 'mcp':
      return '🔌';
    case 'agent':
      return '🤖';
    case 'llm':
      return '🧠';
    case 'rag':
      return '📚';
    default:
      return '📦';
  }
};

export const ContainerCard = memo<Props>(function ContainerCard({ container, onClick }) {
  const handleClick = useCallback(() => onClick(container.id), [container.id, onClick]);
  return (
    <div
      onClick={handleClick}
      className="bg-[#111] border border-gray-800 rounded-xl p-5 hover:border-blue-500/50 hover:shadow-xl hover:shadow-blue-500/5 transition-all cursor-pointer group"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="text-2xl">{getTypeIcon(container.type)}</div>
          <div>
            <h3 className="font-semibold text-white group-hover:text-blue-400 transition-colors">
              {container.name}
            </h3>
            <p className="text-xs text-gray-500 uppercase tracking-wider">{container.type}</p>
          </div>
        </div>
        <span
          className={`text-[10px] font-bold px-2 py-0.5 rounded border ${getStatusColor(container.status as ContainerStatus)}`}
        >
          {container.status}
        </span>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="text-gray-500">Registry</span>
          <span className="text-gray-300 mono truncate max-w-[150px]">{container.registry}</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-gray-500">Version</span>
          <span className="text-blue-400 mono">v{container.version}</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-gray-500">Last Pulse</span>
          <span className="text-gray-400">{container.lastUpdated}</span>
        </div>
      </div>

      <div className="mt-5 flex gap-2">
        <button className="flex-1 py-1.5 text-xs font-medium rounded bg-gray-800 hover:bg-gray-700 text-white border border-gray-700 transition-colors">
          View Logs
        </button>
        <button className="flex-1 py-1.5 text-xs font-medium rounded bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 border border-blue-500/30 transition-colors">
          Redeploy
        </button>
      </div>
    </div>
  );
});
