import React from 'react';

interface Milestone {
  quarter: string;
  title: string;
  status: 'completed' | 'current' | 'planned';
  items: string[];
  tech: string[];
}

const milestones: Milestone[] = [
  {
    quarter: 'Q1 2026',
    title: 'The Dock (Foundation)',
    status: 'completed',
    items: [
      'OCI-compliant packaging for AI Agents',
      'Integration with Bun (React/TS) & UV (Python)',
      'Gemini-powered Dockerfile generation',
      'Basic Kustomize manifest templates'
    ],
    tech: ['Docker', 'Bun', 'UV', 'Gemini API']
  },
  {
    quarter: 'Q2 2026',
    title: 'Open Sea (Orchestration)',
    status: 'current',
    items: [
      'Cloud Run $PORT & Health Check Diagnostics',
      'WIF (Workload Identity Federation) Debugger',
      'Model Context Protocol (MCP) first-class support',
      'Registry connectors (GAR, Docker Hub, GHCR)'
    ],
    tech: ['Knative', 'Cloud Run', 'MCP', 'WIF']
  },
  {
    quarter: 'Q3 2026',
    title: 'Heavy Lifting (Scaling)',
    status: 'planned',
    items: [
      'Cold Start reduction via Image Streaming',
      '70% coverage gate enforcement in CLI',
      'Log streaming & real-time telemetry',
      'Distributed RAG context caching layer'
    ],
    tech: ['Redis', 'Prometheus', 'Kustomize', 'Pytest']
  },
  {
    quarter: 'Q4 2026',
    title: 'Global Trade (SaaS & Premium)',
    status: 'planned',
    items: [
      'Multi-tenant SaaS dashboard rollout',
      'Premium subscription & billing integration',
      'Private managed registries for enterprises',
      'One-click deploy to Cloud Run & EKS'
    ],
    tech: ['Stripe', 'Terraform Cloud', 'Next.js', 'Firestore']
  }
];

export const Roadmap: React.FC = () => {
  return (
    <div className="max-w-5xl mx-auto py-16 px-6">
      <div className="text-center mb-16">
        <h2 className="text-4xl font-extrabold text-white mb-4 tracking-tight">Project Roadmap</h2>
        <p className="text-gray-400 text-lg max-w-2xl mx-auto">
          Building the self-healing infrastructure for the AI container revolution.
        </p>
      </div>

      <div className="relative border-l-2 border-gray-800 ml-4 md:ml-0 md:left-1/2 md:-translate-x-px">
        {milestones.map((m, idx) => (
          <div
            key={idx}
            className={`relative mb-16 md:w-1/2 ${
              idx % 2 === 0 ? 'md:pr-12 md:text-right md:ml-0' : 'md:pl-12 md:ml-[50%] md:text-left'
            }`}
          >
            <div
              className={`absolute top-0 w-6 h-6 rounded-full border-4 border-[#0a0a0a] left-[-13px] md:left-auto ${
                idx % 2 === 0 ? 'md:-right-[13px]' : 'md:-left-[13px]'
              } ${
                m.status === 'completed'
                  ? 'bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.5)]'
                  : m.status === 'current'
                    ? 'bg-blue-500 animate-pulse shadow-[0_0_15px_rgba(59,130,246,0.5)]'
                    : 'bg-gray-700'
              }`}
            />

            <div className="bg-[#111] border border-gray-800 p-8 rounded-3xl hover:border-blue-500/30 transition-all group">
              <span
                className={`text-xs font-bold uppercase tracking-widest mb-2 block ${
                  m.status === 'completed'
                    ? 'text-emerald-400'
                    : m.status === 'current'
                      ? 'text-blue-400'
                      : 'text-gray-500'
                }`}
              >
                {m.quarter} • {m.status.toUpperCase()}
              </span>
              <h3 className="text-2xl font-bold text-white mb-4 group-hover:text-blue-400 transition-colors">
                {m.title}
              </h3>

              <ul
                className={`space-y-3 mb-6 text-gray-400 text-sm ${
                  idx % 2 === 0 ? 'md:flex md:flex-col md:items-end' : ''
                }`}
              >
                {m.items.map((item, i) => (
                  <li key={i} className="flex items-start gap-3">
                    {idx % 2 !== 0 && <span className="text-blue-500 mt-1">▹</span>}
                    <span>{item}</span>
                    {idx % 2 === 0 && <span className="text-blue-500 mt-1 hidden md:block">◃</span>}
                  </li>
                ))}
              </ul>

              <div className={`flex flex-wrap gap-2 ${idx % 2 === 0 ? 'md:justify-end' : ''}`}>
                {m.tech.map((t, i) => (
                  <span
                    key={i}
                    className="px-2 py-1 bg-gray-900 border border-gray-800 text-[10px] text-gray-400 rounded uppercase font-bold tracking-tighter"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-20 p-10 bg-gradient-to-br from-blue-600/10 to-transparent border border-blue-500/20 rounded-3xl text-center">
        <h4 className="text-xl font-bold text-white mb-2">Facing Port Binding Issues?</h4>
        <p className="text-gray-400 mb-6">
          We&apos;ve added automated $PORT binding diagnostics to our Q2 Current phase.
        </p>
        <button className="px-8 py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-500 transition-all shadow-xl shadow-blue-600/20">
          Run Runtime Diagnostic
        </button>
      </div>
    </div>
  );
};
