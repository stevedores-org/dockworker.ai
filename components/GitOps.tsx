import React, { useState } from 'react';

interface PR {
  id: number;
  title: string;
  author: string;
  status: 'open' | 'merged' | 'closed';
  checks: 'passing' | 'failing' | 'running';
  impact: string;
}

const mockPRs: PR[] = [
  {
    id: 21,
    title: 'fix: implement $PORT binding and increase startup timeout',
    author: 'stevedores-dev',
    status: 'open',
    checks: 'passing',
    impact: 'Resolves Cloud Run startup failures in your-gcp-project-id'
  },
  {
    id: 20,
    title: 'feat: add MCP connector for Google Search grounding',
    author: 'ai-bot',
    status: 'merged',
    checks: 'passing',
    impact: 'Enhanced agent tool capability'
  }
];

export const GitOps: React.FC = () => {
  const [activePR, setActivePR] = useState<PR | null>(null);

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="flex justify-between items-end mb-10">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="px-2 py-0.5 bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[10px] font-bold rounded uppercase tracking-widest">
              Connected
            </div>
            <h1 className="text-sm font-mono text-gray-500">stevedores-org / dockworker.ai</h1>
          </div>
          <h2 className="text-4xl font-bold text-white tracking-tight">Git-Ops Center</h2>
        </div>
        <button className="px-6 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-xl border border-gray-700 transition-all text-sm font-bold">
          Repo Settings
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-4">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest px-2">
            Active Pull Requests
          </h3>
          {mockPRs.map((pr) => (
            <div
              key={pr.id}
              onClick={() => setActivePR(pr)}
              className={`p-5 rounded-2xl border transition-all cursor-pointer ${
                activePR?.id === pr.id
                  ? 'bg-blue-600/5 border-blue-500/50 shadow-lg shadow-blue-500/5'
                  : 'bg-[#111] border-gray-800 hover:border-gray-700'
              }`}
            >
              <div className="flex justify-between items-start mb-3">
                <span className="text-xs font-mono text-blue-400">PR #{pr.id}</span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                    pr.checks === 'passing'
                      ? 'text-emerald-400 border-emerald-400/20 bg-emerald-400/5'
                      : 'text-amber-400 border-amber-400/20 bg-amber-400/5'
                  }`}
                >
                  CHECKS {pr.checks.toUpperCase()}
                </span>
              </div>
              <h4 className="text-sm font-bold text-white mb-2 leading-snug">{pr.title}</h4>
              <p className="text-xs text-gray-500">
                by <span className="text-gray-300">@{pr.author}</span>
              </p>
            </div>
          ))}
        </div>

        <div className="lg:col-span-2">
          {activePR ? (
            <div className="bg-[#111] border border-gray-800 rounded-3xl overflow-hidden animate-in fade-in slide-in-from-right-4 duration-300">
              <div className="p-8 border-b border-gray-800 bg-gradient-to-r from-blue-600/5 to-transparent">
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h3 className="text-2xl font-bold text-white mb-2">{activePR.title}</h3>
                    <p className="text-gray-400 text-sm">{activePR.impact}</p>
                  </div>
                  <button className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold shadow-lg shadow-emerald-600/20 transition-all">
                    Merge PR
                  </button>
                </div>

                <div className="flex gap-8 border-t border-gray-800 pt-6">
                  <div className="flex flex-col">
                    <span className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mb-1">
                      Impact Scope
                    </span>
                    <span className="text-sm text-blue-400 font-bold">1 Container Fleet</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mb-1">
                      Review Status
                    </span>
                    <span className="text-sm text-emerald-400 font-bold">AI Approved</span>
                  </div>
                </div>
              </div>

              <div className="p-8 space-y-8">
                <div>
                  <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-4">
                    AI Review Analysis
                  </h4>
                  <div className="bg-blue-600/5 border border-blue-500/20 p-6 rounded-2xl relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-1 h-full bg-blue-500" />
                    <p className="text-sm text-gray-300 leading-relaxed">
                      &quot;PR #21 addresses the primary bottleneck in the{' '}
                      <strong>orchestrator-alpha</strong> deployment. By modifying the{' '}
                      <span className="text-blue-400 font-mono">CMD</span> to respect the{' '}
                      <span className="text-blue-400 font-mono">$PORT</span> environment variable
                      and extending the Knative{' '}
                      <span className="text-blue-400 font-mono">timeoutSeconds</span> to 300, this
                      change mitigates the weight-loading latency observed in Cloud Run.
                      <br />
                      <br />
                      <strong>Recommendation:</strong> Verified. This will likely fix the 8080
                      binding error.&quot;
                    </p>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-4">
                    Proposed Changes
                  </h4>
                  <div className="bg-black/50 rounded-2xl border border-gray-800 p-6 font-mono text-xs overflow-x-auto space-y-2">
                    <div className="flex gap-4">
                      <span className="text-red-500">-</span>
                      <span className="text-gray-500 line-through">EXPOSE 3000</span>
                    </div>
                    <div className="flex gap-4">
                      <span className="text-emerald-500">+</span>
                      <span className="text-emerald-400"># Cloud Run $PORT Dynamic Binding</span>
                    </div>
                    <div className="flex gap-4">
                      <span className="text-emerald-500">+</span>
                      <span className="text-emerald-400">
                        CMD [&quot;bun&quot;, &quot;run&quot;, &quot;start&quot;,
                        &quot;--port&quot;, &quot;$PORT&quot;]
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full min-h-[400px] border-2 border-dashed border-gray-800 rounded-3xl flex flex-col items-center justify-center text-center p-10">
              <div className="text-4xl mb-4">📂</div>
              <h3 className="text-xl font-bold text-white mb-2">Select a PR to review</h3>
              <p className="text-gray-500 max-w-xs">
                Select one of the active pull requests from the left to start the AI analysis.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
