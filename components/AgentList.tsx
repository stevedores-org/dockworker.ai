import React from 'react';
import { Agent } from '../types';
import AgentListItem from './AgentListItem';

interface AgentListProps {
  agents: Agent[];
}

const AgentList: React.FC<AgentListProps> = ({ agents }) => {
  return (
    <div>
      {agents.map((agent) => (
        <AgentListItem key={agent.id} agent={agent} />
      ))}
      <div className="text-center mt-8">
        <button className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors text-lg font-semibold">
          Redeploy
        </button>
      </div>
    </div>
  );
};

export default AgentList;
