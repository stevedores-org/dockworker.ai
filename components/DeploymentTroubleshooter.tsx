import React, { useState, useEffect } from 'react';

interface DiagnosticStep {
  id: string;
  name: string;
  status: 'pending' | 'success' | 'error' | 'running';
  message?: string;
}

export const DeploymentTroubleshooter: React.FC<{
  onClose: () => void;
  containerName: string;
}> = ({ onClose, containerName }) => {
  const [steps, setSteps] = useState<DiagnosticStep[]>([
    { id: 'auth', name: 'GCP Authentication (WIF)', status: 'success' },
    { id: 'registry', name: 'OCI Image Availability', status: 'success' },
    { id: 'port', name: 'Port 8080 Binding', status: 'running' },
    { id: 'health', name: 'Liveness/Readiness Probes', status: 'pending' }
  ]);

  useEffect(() => {
    const runDiagnostics = async () => {
      await new Promise((r) => setTimeout(r, 1500));
      setSteps((s) =>
        s.map((step) =>
          step.id === 'port'
            ? {
                ...step,
                status: 'error' as const,
                message: 'CRITICAL: Container failed to listen on $PORT (8080) within timeout.'
              }
            : step
        )
      );
      setSteps((s) =>
        s.map((step) =>
          step.id === 'health'
            ? { ...step, status: 'error' as const, message: 'Readiness probe failed.' }
            : step
        )
      );
    };
    runDiagnostics();
  }, []);

  return (
    <div className="fixed inset-0 bg-[#0a0a0a]/95 backdrop-blur-xl z-[200] flex items-center justify-center p-6">
      <div className="bg-[#111] border border-red-500/30 w-full max-w-2xl rounded-3xl overflow-hidden shadow-[0_0_50px_rgba(239,68,68,0.1)]">
        <div className="px-8 py-6 border-b border-gray-800 flex justify-between items-center bg-red-500/5">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-3">
              <span className="w-3 h-3 bg-red-500 rounded-full animate-pulse" />
              Runtime Diagnostic: {containerName}
            </h2>
            <p className="text-xs text-gray-500 mt-1">Found 1 critical runtime error</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-white transition-colors text-xl"
          >
            ✕
          </button>
        </div>

        <div className="p-8 space-y-4">
          <div className="bg-black/50 rounded-2xl p-6 border border-gray-800 space-y-6">
            {steps.map((step) => (
              <div key={step.id} className="flex items-start gap-4">
                <div className="mt-1">
                  {step.status === 'success' && (
                    <span className="text-emerald-500 font-bold">✓</span>
                  )}
                  {step.status === 'error' && <span className="text-red-500 font-bold">✕</span>}
                  {step.status === 'running' && (
                    <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  )}
                  {step.status === 'pending' && (
                    <div className="w-4 h-4 border-2 border-gray-700 rounded-full" />
                  )}
                </div>
                <div className="flex-1">
                  <h4
                    className={`text-sm font-semibold ${step.status === 'error' ? 'text-red-400' : 'text-gray-300'}`}
                  >
                    {step.name}
                  </h4>
                  {step.message && (
                    <p className="text-xs text-gray-400 mt-1 mono p-2 bg-red-500/5 rounded border border-red-500/10">
                      {step.message}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-amber-500/10 border border-amber-500/20 p-4 rounded-xl">
            <h5 className="text-xs font-bold text-amber-400 uppercase mb-1 flex items-center gap-2">
              <span>💡</span> AI Fix Suggestion
            </h5>
            <p className="text-sm text-gray-300 leading-relaxed">
              Cloud Run requires containers to listen on{' '}
              <span className="text-blue-400 mono">$PORT</span> (default 8080). Your AI model might
              be taking too long to load weights, causing a startup timeout.
              <br />
              <br />
              <strong>Action:</strong> Update your Kustomize manifest to increase{' '}
              <span className="text-blue-400 mono">timeoutSeconds</span> to 300 and ensure your
              server binds to <span className="text-blue-400 mono">0.0.0.0</span>.
            </p>
          </div>

          <div className="flex gap-3 pt-4">
            <button className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 text-white rounded-xl font-bold transition-all border border-gray-700">
              Check Model Logs
            </button>
            <button className="flex-[2] py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold shadow-lg shadow-blue-600/20 transition-all">
              Apply Fix & Re-deploy
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
