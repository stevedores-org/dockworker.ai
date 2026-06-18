import React, { useState } from 'react';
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

interface FormData {
  name: string;
  type: string;
  description: string;
  runtime: 'uv' | 'bun' | 'cargo';
  engine: BuildEngine;
  source: string;
  repositoryUrl: string;
}

export const PackagingWizard: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const [loading, setLoading] = useState(false);
  const [building, setBuilding] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    name: '',
    type: 'agent',
    description: '',
    runtime: 'cargo',
    engine: 'hybrid',
    source: '.',
    repositoryUrl: ''
  });
  const [plan, setPlan] = useState<PlanResponse | null>(null);
  const [buildResult, setBuildResult] = useState<PackageResponse | null>(null);

  const requestPayload = () => ({
    agent_name: formData.name,
    package_type: formData.type,
    runtime: formData.runtime,
    engine: formData.engine,
    description: formData.description || undefined,
    source: formData.source || undefined,
    repository_url: formData.repositoryUrl.trim() || undefined
  });

  const handlePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Component name is required');
      return;
    }

    setLoading(true);
    setBuildResult(null);
    try {
      const response = await fetchBuildPlan(requestPayload());
      setPlan(response);
      toast.success(`Resolved ${response.plan.engine} engine`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate build plan';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleBuild = async () => {
    setBuilding(true);
    try {
      const response = await packageAgent(requestPayload());
      setBuildResult(response);
      toast.success('Plan confirmed (preview only)');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Packaging failed';
      toast.error(message);
    } finally {
      setBuilding(false);
    }
  };

  const copyText = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  };

  if (!plan) {
    return (
      <div className="max-w-4xl mx-auto py-10 px-6">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-white mb-2">Package New AI Component</h2>
          <p className="text-gray-400">
            Select a build engine and preview the dockworker plan before packaging.
          </p>
        </div>

        <form
          onSubmit={handlePlan}
          className="space-y-6 bg-[#111] border border-gray-800 rounded-2xl p-8 shadow-2xl"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-400">Component Name</label>
              <input
                required
                type="text"
                placeholder="e.g. sentiment-analyzer"
                className="w-full bg-[#0a0a0a] border border-gray-800 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-400">AI Type</label>
              <select
                className="w-full bg-[#0a0a0a] border border-gray-800 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
              >
                <option value="agent">Autonomous Agent</option>
                <option value="mcp">Model Context Protocol (MCP)</option>
                <option value="rag">RAG Pipeline</option>
                <option value="llm">Small Language Model (Fine-tuned)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-400">Source Directory</label>
            <input
              type="text"
              placeholder="."
              className="w-full bg-[#0a0a0a] border border-gray-800 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
              value={formData.source}
              onChange={(e) => setFormData({ ...formData, source: e.target.value })}
            />
            <p className="text-xs text-gray-500">
              Local build context passed to dockworker (not the OCI source annotation).
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-400">Repository URL (optional)</label>
            <input
              type="url"
              placeholder="https://github.com/stevedores-org/my-agent"
              className="w-full bg-[#0a0a0a] border border-gray-800 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
              value={formData.repositoryUrl}
              onChange={(e) => setFormData({ ...formData, repositoryUrl: e.target.value })}
            />
            <p className="text-xs text-gray-500">
              Used for org.opencontainers.image.source in generated apko.yaml.
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-400">Description (optional)</label>
            <textarea
              rows={3}
              placeholder="Dependencies, GPU needs, ports..."
              className="w-full bg-[#0a0a0a] border border-gray-800 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>

          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-400">Runtime</label>
            <div className="flex flex-wrap items-center gap-3">
              {(['uv', 'bun', 'cargo'] as const).map((runtime) => (
                <button
                  key={runtime}
                  type="button"
                  className={`px-6 py-2 rounded-full border transition-all ${
                    formData.runtime === runtime
                      ? 'bg-blue-600/20 border-blue-500 text-blue-400'
                      : 'border-gray-700 text-gray-500'
                  }`}
                  onClick={() =>
                    setFormData({
                      ...formData,
                      runtime,
                      engine: defaultEngineForRuntime(runtime)
                    })
                  }
                >
                  {runtime === 'uv'
                    ? 'UV (Python)'
                    : runtime === 'bun'
                      ? 'Bun (JS/TS)'
                      : 'Cargo (Rust)'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-400">Build Engine</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ENGINE_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`text-left p-4 rounded-xl border transition-all ${
                    formData.engine === option.id
                      ? 'bg-emerald-600/10 border-emerald-500/60'
                      : 'border-gray-800 hover:border-gray-700'
                  }`}
                  onClick={() => setFormData({ ...formData, engine: option.id })}
                >
                  <div className="font-semibold text-white">{option.label}</div>
                  <div className="text-xs text-gray-500 mt-1">{option.hint}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 flex justify-end">
            <button
              disabled={loading}
              type="submit"
              className="px-8 py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold rounded-lg shadow-lg shadow-blue-500/20 transition-all flex items-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                  Resolving plan...
                </>
              ) : (
                'Preview Build Plan'
              )}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto py-10 px-6 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h2 className="text-3xl font-bold text-white mb-2">Build Plan — {plan.plan.target_name}</h2>
        <p className="text-gray-400">
          Engine <span className="text-emerald-400 font-mono">{plan.plan.engine}</span> · Tag{' '}
          <span className="text-blue-300 font-mono">{plan.image_tag}</span>
        </p>
      </div>

      <div className="bg-[#111] border border-gray-800 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 bg-gray-800/50 border-b border-gray-700">
          <h3 className="font-semibold text-sm">dockworker plan</h3>
        </div>
        <pre className="p-6 text-sm mono text-gray-300 overflow-x-auto">
          {plan.plan.summary_lines.join('\n')}
        </pre>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#111] border border-gray-800 rounded-2xl p-6">
          <h3 className="font-semibold text-sm mb-3">Image Layers</h3>
          <ul className="space-y-2 text-sm text-gray-400">
            {plan.plan.layers.map((layer) => (
              <li key={layer} className="font-mono text-blue-300">
                {layer}
              </li>
            ))}
          </ul>
        </div>
        <div className="bg-[#111] border border-gray-800 rounded-2xl p-6">
          <h3 className="font-semibold text-sm mb-3">Entrypoint</h3>
          <p className="font-mono text-sm text-emerald-300">
            {plan.plan.entrypoint.join(' ') || '/usr/bin/' + plan.plan.target_name}
          </p>
        </div>
      </div>

      {plan.apko_yaml && (
        <div className="bg-[#111] border border-gray-800 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 bg-gray-800/50 border-b border-gray-700 flex items-center justify-between">
            <h3 className="font-semibold text-sm">Generated apko.yaml</h3>
            <button
              type="button"
              className="text-xs text-blue-400 hover:underline"
              onClick={() => copyText(plan.apko_yaml || '')}
            >
              Copy
            </button>
          </div>
          <pre className="p-6 text-sm mono text-amber-200 overflow-x-auto max-h-96">
            {plan.apko_yaml}
          </pre>
        </div>
      )}

      {buildResult && (
        <div className="bg-[#111] border border-gray-800 rounded-2xl p-6 space-y-4">
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            Preview only — no OCI image was built. Run{' '}
            <code className="font-mono text-amber-100">
              dockworker build --target {buildResult.plan.target_name}
            </code>{' '}
            locally to produce the artifact.
          </div>
          <p className="text-sm text-gray-400">{buildResult.message}</p>
          <h3 className="font-semibold text-sm">Compliance preview</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="rounded-xl border border-gray-800 p-4">
              <div className="text-gray-500 mb-1">Warden scan</div>
              <div className="text-amber-300 font-semibold uppercase">
                {buildResult.compliance.warden.status}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                fail_on={buildResult.compliance.warden.fail_on}
              </div>
            </div>
            <div className="rounded-xl border border-gray-800 p-4">
              <div className="text-gray-500 mb-1">SBOM</div>
              <div className="text-blue-300 font-semibold uppercase">
                {buildResult.compliance.sbom.status}
              </div>
              <div className="text-xs text-gray-500 mt-1">{buildResult.compliance.sbom.format}</div>
            </div>
            <div className="rounded-xl border border-gray-800 p-4">
              <div className="text-gray-500 mb-1">SLSA provenance</div>
              <div className="text-amber-300 font-semibold uppercase">
                {buildResult.compliance.slsa.status}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                {buildResult.compliance.slsa.enabled ? 'enabled' : 'disabled'}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex gap-4">
        <button
          type="button"
          onClick={() => {
            setPlan(null);
            setBuildResult(null);
          }}
          className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 text-white rounded-lg font-medium border border-gray-700 transition-all"
        >
          Edit Specs
        </button>
        <button
          type="button"
          disabled={building}
          onClick={handleBuild}
          className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg font-bold shadow-xl shadow-emerald-500/20 transition-all"
        >
          {building ? 'Confirming plan...' : 'Confirm Plan (preview)'}
        </button>
        <button
          type="button"
          onClick={onComplete}
          className="flex-1 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold shadow-xl shadow-blue-500/20 transition-all"
        >
          Done
        </button>
      </div>
    </div>
  );
};
