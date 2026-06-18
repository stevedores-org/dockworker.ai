import React from 'react';

interface DashboardSummaryProps {
  activeDeployments: number;
  totalPackaged: number;
  builds24h: number;
  cloudStatus: 'ONLINE' | 'DEGRADED' | 'OFFLINE';
}

const DashboardSummary: React.FC<DashboardSummaryProps> = ({
  activeDeployments,
  totalPackaged,
  builds24h,
  cloudStatus
}) => {
  const statusColor = cloudStatus === 'DEGRADED' ? 'bg-orange-500' : 'bg-green-500';
  const statusText = cloudStatus === 'DEGRADED' ? 'DEGRADED' : 'ONLINE';

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
      <div className="bg-gray-800 p-4 rounded-lg shadow-md">
        <div className="text-sm text-gray-400">Active Deployments</div>
        <div className="text-3xl font-bold text-gray-100">{activeDeployments}</div>
      </div>
      <div className="bg-gray-800 p-4 rounded-lg shadow-md">
        <div className="text-sm text-gray-400">Total Packaged</div>
        <div className="text-3xl font-bold text-gray-100">{totalPackaged}</div>
      </div>
      <div className="bg-gray-800 p-4 rounded-lg shadow-md">
        <div className="text-sm text-gray-400">Builds (24h)</div>
        <div className="text-3xl font-bold text-gray-100">{builds24h}</div>
      </div>
      <div className="bg-gray-800 p-4 rounded-lg shadow-md flex flex-col justify-between">
        <div className="text-sm text-gray-400">Cloud Status</div>
        <div
          className={`flex items-center text-xl font-bold ${cloudStatus === 'DEGRADED' ? 'text-orange-500' : 'text-green-500'}`}
        >
          <span className={`w-3 h-3 rounded-full mr-2 ${statusColor}`}></span>
          {statusText}
        </div>
      </div>
    </div>
  );
};

export default DashboardSummary;
