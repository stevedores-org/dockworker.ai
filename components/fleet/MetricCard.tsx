interface MetricCardProps {
  label: string;
  value: string | number;
  status?: 'success' | 'warning' | 'error';
}

export function MetricCard({ label, value, status }: MetricCardProps) {
  const getStatusColor = () => {
    switch (status) {
      case 'success':
        return 'text-green-400';
      case 'warning':
        return 'text-yellow-400';
      case 'error':
        return 'text-red-400';
      default:
        return 'text-white';
    }
  };

  return (
    <div className="bg-zinc-950 border border-zinc-800 p-4 rounded hover:border-zinc-700 transition-all duration-200 hover:shadow-lg hover:shadow-zinc-900/30">
      <div className="text-xs text-zinc-500 mb-2 tracking-wider">{label}</div>
      <div className={`text-2xl font-semibold ${getStatusColor()}`}>{value}</div>
    </div>
  );
}
