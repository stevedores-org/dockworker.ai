import React, { useState, useCallback, lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { ContainerCard } from '../components/ContainerCard';
import { ContactForm } from '../components/ContactForm';
import { PRIVACY_POLICY_CONTENT, TERMS_OF_SERVICE_CONTENT } from '../legal-content';
import { MOCK_CONTAINERS } from '../constants';
import { Container } from '../types';

const PackagingWizard = lazy(() =>
  import('../components/PackagingWizard').then((m) => ({ default: m.PackagingWizard }))
);
const Roadmap = lazy(() => import('../components/Roadmap').then((m) => ({ default: m.Roadmap })));
const GitOps = lazy(() => import('../components/GitOps').then((m) => ({ default: m.GitOps })));
const DeploymentTroubleshooter = lazy(() =>
  import('../components/DeploymentTroubleshooter').then((m) => ({
    default: m.DeploymentTroubleshooter
  }))
);
const LegalView = lazy(() =>
  import('../components/LegalView').then((m) => ({ default: m.LegalView }))
);

const DASHBOARD_STATS = [
  { label: 'Active Deployments', value: '12', color: 'text-emerald-400' },
  { label: 'Total Packaged', value: '48', color: 'text-blue-400' },
  { label: 'Builds (24h)', value: '156', color: 'text-violet-400' },
  { label: 'Cloud Status', value: 'DEGRADED', color: 'text-red-400' }
] as const;

function ViewFallback() {
  return (
    <div className="flex min-h-[200px] items-center justify-center text-gray-500">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-600 border-t-blue-500" />
    </div>
  );
}

function DashboardHome() {
  const navigate = useNavigate();
  const [containers] = useState<Container[]>(MOCK_CONTAINERS);
  const [activeContainer, setActiveContainer] = useState<string | null>(null);
  const [showTroubleshooter, setShowTroubleshooter] = useState(false);

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
        <div>
          <h1 className="text-4xl font-bold text-white mb-2 tracking-tight">Fleet Management</h1>
          <p className="text-gray-400 max-w-2xl">
            Monitor and manage your containerized AI workforce across clusters. Deploy to Knative,
            Cloud Run, or custom K8s environments.
          </p>
        </div>
        <div className="flex gap-4">
          <button
            onClick={() => setShowTroubleshooter(true)}
            className="px-6 py-3 bg-red-500/10 border border-red-500/30 text-red-400 font-bold rounded-xl transition-all hover:bg-red-500/20"
          >
            ⚠ Debug Deployment
          </button>
          <button
            onClick={() => navigate('/app/package')}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-lg shadow-blue-500/20 transition-all transform hover:-translate-y-1"
          >
            + Package New AI
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
        {DASHBOARD_STATS.map((stat) => (
          <div
            key={stat.label}
            className={`bg-[#111] border p-6 rounded-2xl shadow-sm ${stat.label === 'Cloud Status' ? 'border-red-500/30 bg-red-500/5' : 'border-gray-800'}`}
          >
            <p className="text-xs text-gray-500 uppercase tracking-widest font-bold mb-1">
              {stat.label}
            </p>
            <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {containers.map((container) => (
          <ContainerCard key={container.id} container={container} onClick={setActiveContainer} />
        ))}
      </div>

      {activeContainer && (
        <div className="fixed inset-0 bg-[#0a0a0a]/90 backdrop-blur-sm z-[100] flex items-center justify-center p-6 animate-in fade-in duration-200">
          <div className="bg-[#111] border border-gray-800 w-full max-w-2xl rounded-3xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="px-8 py-6 border-b border-gray-800 flex justify-between items-center">
              <h2 className="text-xl font-bold text-white">Container Details: {activeContainer}</h2>
              <button
                onClick={() => setActiveContainer(null)}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-800 text-gray-400 hover:text-white transition-colors"
              >
                ✕
              </button>
            </div>
            <div className="p-8 space-y-6">
              <div className="bg-gray-900 rounded-xl p-6 mono text-xs text-emerald-400 overflow-hidden border border-gray-800">
                <p className="mb-1 text-gray-500"># Cloud Run Deployment Events</p>
                <p>[2026-05-20 14:02] INFO - Pulling image gar.io/dockworkers/mcp-core:v2.1.0</p>
                <p>[2026-05-20 14:03] INFO - Starting Knative service revision 4...</p>
                <p>[2026-05-20 14:03] INFO - Healthy: /healthz returned 200 OK</p>
                <p>[2026-05-20 14:03] SUCCESS - Route: https://mcp.dockworkers.ai</p>
              </div>

              <div className="flex gap-4">
                <button className="flex-1 py-3 bg-red-500/10 border border-red-500/20 text-red-500 rounded-xl hover:bg-red-500/20 transition-all font-semibold">
                  Stop Service
                </button>
                <button className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-500 transition-all shadow-lg shadow-blue-600/20">
                  Open Service
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showTroubleshooter && (
        <Suspense fallback={null}>
          <DeploymentTroubleshooter
            containerName="orchestrator-alpha"
            onClose={() => setShowTroubleshooter(false)}
          />
        </Suspense>
      )}
    </div>
  );
}

function PackageView() {
  const navigate = useNavigate();
  return (
    <div className="relative">
      <button
        onClick={() => navigate('/app')}
        className="absolute top-10 left-10 text-gray-500 hover:text-white flex items-center gap-2 group transition-all z-10"
      >
        <span className="group-hover:-translate-x-1 transition-transform">←</span>
        Back to Dashboard
      </button>
      <Suspense fallback={<ViewFallback />}>
        <PackagingWizard onComplete={() => navigate('/app')} />
      </Suspense>
    </div>
  );
}

/** Release 4.0 app shell — fleet dashboard, packaging wizard, gitops (pre-4.0 functionality). */
export function AppDashboard() {
  const navigate = useNavigate();
  const backToDashboard = useCallback(() => navigate('/app'), [navigate]);

  return (
    <Layout>
      <Routes>
        <Route index element={<DashboardHome />} />
        <Route path="package" element={<PackageView />} />
        <Route
          path="git"
          element={
            <Suspense fallback={<ViewFallback />}>
              <GitOps />
            </Suspense>
          }
        />
        <Route
          path="roadmap"
          element={
            <Suspense fallback={<ViewFallback />}>
              <Roadmap />
            </Suspense>
          }
        />
        <Route
          path="privacy"
          element={
            <Suspense fallback={<ViewFallback />}>
              <LegalView content={PRIVACY_POLICY_CONTENT} onBack={backToDashboard} />
            </Suspense>
          }
        />
        <Route
          path="terms"
          element={
            <Suspense fallback={<ViewFallback />}>
              <LegalView content={TERMS_OF_SERVICE_CONTENT} onBack={backToDashboard} />
            </Suspense>
          }
        />
        <Route
          path="contact"
          element={
            <ContactForm
              onBack={backToDashboard}
              onNavigatePrivacy={() => navigate('/app/privacy')}
            />
          }
        />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Routes>
    </Layout>
  );
}
