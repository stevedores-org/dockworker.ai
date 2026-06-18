import { useState } from 'react';
import { toast } from 'sonner';
import {
  ENGINE_OPTIONS,
  defaultEngineForRuntime,
  fetchBuildPlan,
  packageAgent,
  type BuildEngine,
  type PackageResponse,
  type PlanResponse
} from '../services/packagingService';

interface PackageModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PackageModal({ isOpen, onClose }: PackageModalProps) {
  const [agentName, setAgentName] = useState('');
  const [agentType, setAgentType] = useState('agent');
  const [source, setSource] = useState('.');
  const [repositoryUrl, setRepositoryUrl] = useState('');
  const [runtime, setRuntime] = useState<'cargo' | 'bun' | 'uv'>('cargo');
  const [engine, setEngine] = useState<BuildEngine>('hybrid');
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<PlanResponse | null>(null);
  const [buildResult, setBuildResult] = useState<PackageResponse | null>(null);

  if (!isOpen) return null;

  const requestPayload = () => ({
    agent_name: agentName,
    package_type: agentType,
    runtime,
    engine,
    source,
    repository_url: repositoryUrl.trim() || undefined
  });

  const handlePreview = async () => {
    if (!agentName.trim()) {
      toast.error('Agent name is required');
      return;
    }
    setLoading(true);
    setBuildResult(null);
    try {
      const response = await fetchBuildPlan(requestPayload());
      setPlan(response);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Plan failed');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    setLoading(true);
    try {
      const response = await packageAgent(requestPayload());
      setBuildResult(response);
      toast.success('Plan confirmed (preview only)');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Build failed');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setPlan(null);
    setBuildResult(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-6">
      <div className="bg-zinc-900 border border-zinc-700 rounded-lg max-w-3xl w-full max-h-[85vh] overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Package New AI</h2>
          <button
            onClick={handleClose}
            className="p-2 hover:bg-zinc-800 rounded transition-colors text-zinc-400 hover:text-white"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          <div>
            <label className="block text-sm text-zinc-400 mb-2">Agent Name</label>
            <input
              type="text"
              className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-white placeholder-zinc-500"
              placeholder="e.g., code-reviewer-v1"
              value={agentName}
              onChange={(e) => setAgentName(e.target.value)}
              disabled={!!buildResult}
            />
          </div>

          <div>
            <label className="block text-sm text-zinc-400 mb-2">Agent Type</label>
            <select
              className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-white"
              value={agentType}
              onChange={(e) => setAgentType(e.target.value)}
              disabled={!!buildResult}
            >
              <option value="agent">AGENT (LLM-powered)</option>
              <option value="sensor">SENSOR (Rust/High-performance)</option>
              <option value="mcp">MCP (Multi-agent coordinator)</option>
            </select>
          </div>

          <div>
            <label className="block text-sm text-zinc-400 mb-2">Build Engine</label>
            <div className="grid grid-cols-2 gap-2">
              {ENGINE_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setEngine(option.id)}
                  disabled={!!buildResult}
                  className={`text-left px-3 py-2 rounded border text-sm ${
                    engine === option.id
                      ? 'border-green-500 bg-green-500/10 text-green-300'
                      : 'border-zinc-700 text-zinc-400'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-zinc-400 mb-2">Runtime</label>
              <select
                className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-white"
                value={runtime}
                onChange={(e) => {
                  const nextRuntime = e.target.value as 'cargo' | 'bun' | 'uv';
                  setRuntime(nextRuntime);
                  setEngine(defaultEngineForRuntime(nextRuntime));
                  setPlan(null);
                  setBuildResult(null);
                }}
                disabled={!!buildResult}
              >
                <option value="cargo">Cargo (Rust)</option>
                <option value="bun">Bun (JS/TS)</option>
                <option value="uv">UV (Python)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-zinc-400 mb-2">Image ref (from plan)</label>
              <input
                readOnly
                type="text"
                className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-zinc-400 font-mono text-xs"
                value={plan?.image_tag ?? 'Preview plan to resolve'}
                placeholder="Preview plan to resolve"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm text-zinc-400 mb-2">Source Directory</label>
            <input
              type="text"
              className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-white placeholder-zinc-500"
              placeholder="."
              value={source}
              onChange={(e) => setSource(e.target.value)}
              disabled={!!buildResult}
            />
          </div>

          <div>
            <label className="block text-sm text-zinc-400 mb-2">Repository URL (optional)</label>
            <input
              type="url"
              className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-white placeholder-zinc-500"
              placeholder="https://github.com/stevedores-org/my-agent"
              value={repositoryUrl}
              onChange={(e) => setRepositoryUrl(e.target.value)}
              disabled={!!buildResult}
            />
          </div>

          {plan && (
            <div className="space-y-3">
              <div className="bg-zinc-950 border border-zinc-800 rounded p-4">
                <div className="text-xs text-zinc-500 mb-2">dockworker plan</div>
                <pre className="text-xs text-green-400 font-mono whitespace-pre-wrap">
                  {plan.plan.summary_lines.join('\n')}
                </pre>
              </div>
              {plan.apko_yaml && (
                <div className="bg-zinc-950 border border-zinc-800 rounded p-4">
                  <div className="text-xs text-zinc-500 mb-2">apko.yaml preview</div>
                  <pre className="text-xs text-amber-300 font-mono whitespace-pre-wrap max-h-48 overflow-y-auto">
                    {plan.apko_yaml}
                  </pre>
                </div>
              )}
            </div>
          )}

          {buildResult && (
            <div className="space-y-3">
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
                Preview only — no OCI image was built. Run{' '}
                <code className="font-mono text-amber-100">
                  dockworker build --target {buildResult.plan.target_name}
                </code>{' '}
                locally to produce the artifact.
              </div>
              <p className="text-sm text-zinc-400">{buildResult.message}</p>
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div className="rounded border border-zinc-800 p-3">
                  <div className="text-xs text-zinc-500 mb-1">Warden</div>
                  <div className="text-amber-300 font-semibold uppercase">
                    {buildResult.compliance.warden.status}
                  </div>
                </div>
                <div className="rounded border border-zinc-800 p-3">
                  <div className="text-xs text-zinc-500 mb-1">SBOM</div>
                  <div className="text-blue-300 font-semibold uppercase">
                    {buildResult.compliance.sbom.status}
                  </div>
                </div>
                <div className="rounded border border-zinc-800 p-3">
                  <div className="text-xs text-zinc-500 mb-1">SLSA</div>
                  <div className="text-amber-300 font-semibold uppercase">
                    {buildResult.compliance.slsa.status}
                  </div>
                </div>
              </div>
            </div>
          )}

          {!plan && !buildResult && (
            <div className="bg-zinc-950 border border-zinc-800 rounded p-4">
              <div className="text-xs text-zinc-500 mb-2">Build Command Preview</div>
              <code className="text-sm text-green-400 font-mono block overflow-x-auto">
                dockworker build --target {agentName || '<name>'} --engine {engine}
              </code>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-zinc-800 flex justify-end gap-3">
          <button
            onClick={handleClose}
            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded transition-colors"
          >
            {buildResult ? 'Done' : 'Cancel'}
          </button>
          {!buildResult && (
            <>
              <button
                onClick={handlePreview}
                disabled={loading}
                className="px-4 py-2 bg-zinc-700 hover:bg-zinc-600 rounded transition-colors disabled:opacity-50"
              >
                {loading ? 'Loading...' : 'Preview Plan'}
              </button>
              <button
                onClick={handleConfirm}
                disabled={loading || !plan}
                className="px-4 py-2 bg-green-600 hover:bg-green-500 rounded transition-colors disabled:opacity-50"
              >
                {loading ? 'Confirming...' : 'Confirm Plan (preview)'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
