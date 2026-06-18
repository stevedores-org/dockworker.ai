interface DebugModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function DebugModal({ isOpen, onClose }: DebugModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-6">
      <div className="bg-zinc-900 border border-zinc-700 rounded-lg max-w-3xl w-full max-h-[80vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Debug Deployment</h2>
          <button
            onClick={onClose}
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

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-zinc-400 mb-2">Select Agent</label>
              <select className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-white">
                <option>orchestrator-alpha</option>
                <option>summarizer-v2</option>
                <option>rust-sentinel-beta</option>
              </select>
            </div>

            <div>
              <label className="block text-sm text-zinc-400 mb-2">Environment</label>
              <select className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-white">
                <option>Knative (serverless)</option>
                <option>Cloud Run</option>
                <option>Custom K8s</option>
              </select>
            </div>

            <div>
              <label className="block text-sm text-zinc-400 mb-2">Debug Options</label>
              <div className="space-y-2">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="rounded bg-zinc-950 border-zinc-700"
                    defaultChecked
                  />
                  <span className="text-sm">Enable verbose logging</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="rounded bg-zinc-950 border-zinc-700"
                    defaultChecked
                  />
                  <span className="text-sm">Attach debugger port</span>
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="rounded bg-zinc-950 border-zinc-700" />
                  <span className="text-sm">Performance profiling</span>
                </label>
              </div>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded p-4">
              <div className="text-xs text-zinc-500 mb-2">Deployment Command</div>
              <code className="text-sm text-green-400 font-mono">
                kubectl debug orchestrator-alpha --attach --verbose
              </code>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-zinc-800 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              console.log('Starting debug session...');
              onClose();
            }}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded transition-colors"
          >
            Start Debug Session
          </button>
        </div>
      </div>
    </div>
  );
}
