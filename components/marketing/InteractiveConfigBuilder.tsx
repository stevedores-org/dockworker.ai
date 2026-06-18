import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Copy, Check, FileCode, Cpu, Layers, Terminal, Server, ArrowRight } from 'lucide-react';
import { TECH_STACKS } from './marketing-types';

export function InteractiveConfigBuilder() {
  const [selectedStackId, setSelectedStackId] = useState<string>('rust');
  const [activeFileTab, setActiveFileTab] = useState<'apko' | 'nix' | 'legacy'>('apko');
  const [copied, setCopied] = useState<boolean>(false);

  const activeStack = TECH_STACKS.find((s) => s.id === selectedStackId) || TECH_STACKS[0];

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getCodeSnippet = () => {
    if (activeFileTab === 'apko') return activeStack.apkoYaml;
    if (activeFileTab === 'nix') return activeStack.flakeNix;
    return activeStack.legacyInstructions;
  };

  return (
    <section
      id="blueprint-engine"
      className="relative py-20 bg-transparent border-b border-white/5 grid-bg"
    >
      <div className="absolute top-1/2 left-10 -z-10 h-72 w-72 rounded-full bg-cyan-600/5 blur-[120px]" />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 max-w-5xl mx-auto">
          <div className="space-y-3 text-left">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1 border border-white/10 text-[10px] font-mono tracking-wider text-cyan-400">
              <FileCode className="h-3 w-3 text-cyan-400" />
              DECLARATIVE BLUEPRINT CONFIGS
            </div>
            <h2 className="text-3xl sm:text-4xl font-sans font-extrabold text-white tracking-tight">
              Declarative Config Builder
            </h2>
            <p className="text-slate-400 text-sm font-sans font-light max-w-2xl">
              Compare manual scripting commands against the double-lock of Dockworker 4.0. Nix
              compiles the isolated binaries, while Apko packs them into ultra-performance,
              distroless footprints.
            </p>
          </div>

          {/* Selector Tabs */}
          <div className="flex bg-white/5 border border-white/10 rounded-lg p-1 shrink-0 backdrop-blur-md">
            {TECH_STACKS.map((stack) => (
              <button
                key={stack.id}
                onClick={() => setSelectedStackId(stack.id)}
                className={`flex items-center gap-2 px-4 py-2 text-xs font-mono font-bold rounded-md transition-all cursor-pointer ${
                  selectedStackId === stack.id
                    ? 'bg-white text-black shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {stack.id === 'rust' ? (
                  <Cpu className="h-3.5 w-3.5" />
                ) : stack.id === 'go' ? (
                  <Terminal className="h-3.5 w-3.5" />
                ) : (
                  <Layers className="h-3.5 w-3.5" />
                )}
                {stack.name}
              </button>
            ))}
          </div>
        </div>

        {/* Builder Interactive Shell */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 max-w-5xl mx-auto items-stretch">
          {/* Metadata Sidebar details (4 cols) */}
          <div className="lg:col-span-4 flex flex-col justify-between gap-6">
            {/* Tech details card */}
            <div className="rounded-2xl glass-panel p-5 space-y-4 flex-1 backdrop-blur-md">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-xs font-mono text-slate-400">ENVIRONMENT MANIFEST</span>
                <span className="text-[11px] font-mono text-cyan-400 font-bold">
                  {activeStack.version}
                </span>
              </div>

              <div className="space-y-1 text-left">
                <h3 className="text-sm font-sans font-bold text-slate-100">
                  {activeStack.name} Deployment
                </h3>
                <p className="text-xs font-sans font-light text-slate-400 leading-relaxed">
                  Target compilation binds directly to Musl Libc, bypassing bloated Ubuntu or Debian
                  system bindings for absolute portability.
                </p>
              </div>

              {/* Visual Performance Counters */}
              <div className="space-y-3 pt-2">
                {/* Benchmark element 1: Compile Speed */}
                <div className="space-y-1 text-left">
                  <div className="flex justify-between text-[11px] font-mono">
                    <span className="text-slate-400">Compilation Duration:</span>
                    <span className="text-teal-400 font-semibold">
                      {activeStack.buildTimeDockworker}
                    </span>
                  </div>
                  <div className="flex h-1.5 rounded-full bg-black/40 overflow-hidden text-[9px] border border-white/5">
                    <div className="bg-rose-500/80" style={{ width: '90%' }} />
                    <div className="bg-teal-400" style={{ width: '15%' }} />
                  </div>
                  <div className="flex justify-between text-[9px] font-mono text-slate-500 mt-1">
                    <span>Legacy: {activeStack.buildTimeLegacy}</span>
                    <span>Dockworker 4.0</span>
                  </div>
                </div>

                {/* Benchmark element 2: Image Footprint Size */}
                <div className="space-y-1 pt-1 text-left">
                  <div className="flex justify-between text-[11px] font-mono">
                    <span className="text-slate-400">Distroless Image Size:</span>
                    <span className="text-cyan-400 font-semibold">
                      {activeStack.containerSizeDockworker}
                    </span>
                  </div>
                  <div className="flex h-1.5 rounded-full bg-black/40 overflow-hidden border border-white/5">
                    <div className="bg-rose-500/80" style={{ width: '92%' }} />
                    <div className="bg-cyan-400" style={{ width: '8%' }} />
                  </div>
                  <div className="flex justify-between text-[9px] font-mono text-slate-500 mt-1">
                    <span>Legacy: {activeStack.containerSizeLegacy}</span>
                    <span>Dockworker 4.0</span>
                  </div>
                </div>
              </div>

              {/* Zero Vulnerabilities validation banner */}
              <div className="rounded-xl bg-teal-500/5 border border-teal-500/20 px-3.5 py-3 flex gap-3 text-xs leading-relaxed text-slate-300 font-sans text-left">
                <Server className="h-5 w-5 text-teal-400 shrink-0 mt-0.5 animate-pulse" />
                <div>
                  <span className="text-teal-400 font-semibold font-mono">Zero Runtime CVEs</span>
                  <p className="text-[11px] font-light mt-0.5 text-slate-400 leading-normal">
                    Apko drops shell access entirely. Hackers cannot spawn /bin/sh because shell
                    commands simply do not exist in the final container image!
                  </p>
                </div>
              </div>
            </div>

            {/* Micro warning strip graphic card */}
            <div className="rounded-2xl glass-panel p-4 relative overflow-hidden flex items-center justify-between backdrop-blur-md">
              <div className="absolute left-0 top-0 bottom-0 w-1.5 stripe-warning opacity-30" />
              <div className="pl-3 text-left">
                <h4 className="text-xs font-mono text-slate-200 uppercase tracking-wider font-bold">
                  Multi-Platform Ready
                </h4>
                <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                  Complies to linux/amd64 and linux/arm64 concurrently
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-500 hidden md:block" />
            </div>
          </div>

          {/* Interactive Shell/File viewer panel (8 cols) */}
          <div className="lg:col-span-8 flex flex-col rounded-2xl glass-panel overflow-hidden shadow-xl backdrop-blur-md">
            {/* Nav and file state toggler */}
            <div className="flex justify-between items-center bg-white/5 border-b border-white/10 px-4 py-2">
              <div className="flex gap-2">
                <button
                  onClick={() => setActiveFileTab('apko')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-mono font-medium transition-all cursor-pointer ${
                    activeFileTab === 'apko'
                      ? 'bg-white/10 text-cyan-400 border border-white/10'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Server className="h-3 w-3" />
                  apko.yaml
                </button>
                <button
                  onClick={() => setActiveFileTab('nix')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-mono font-medium transition-all cursor-pointer ${
                    activeFileTab === 'nix'
                      ? 'bg-white/10 text-cyan-300 border border-white/10'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Cpu className="h-3 w-3" />
                  flake.nix
                </button>
                <button
                  onClick={() => setActiveFileTab('legacy')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-mono font-medium transition-all cursor-pointer ${
                    activeFileTab === 'legacy'
                      ? 'bg-white/10 text-rose-300 border border-white/10'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Terminal className="h-3 w-3" />
                  legacy_bash.sh
                </button>
              </div>

              {/* Copy button */}
              <button
                onClick={() => handleCopy(getCodeSnippet())}
                className="flex items-center gap-1.5 rounded border border-white/10 hover:border-white/20 bg-white/5 hover:bg-white/10 px-2.5 py-1 text-[11px] font-mono text-slate-300 hover:text-white transition-all cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-teal-400" />
                    <span className="text-teal-400 font-bold">COPIED</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3 text-cyan-400" />
                    <span>COPY CODE</span>
                  </>
                )}
              </button>
            </div>

            {/* Code Block Content */}
            <div className="flex-1 p-5 rounded-b-xl bg-black/40 overflow-auto font-mono text-xs leading-relaxed max-h-[384px] custom-scrollbar text-left">
              <AnimatePresence mode="wait">
                <motion.pre
                  key={`${selectedStackId}-${activeFileTab}`}
                  initial={{ opacity: 0, x: 5 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -5 }}
                  transition={{ duration: 0.15 }}
                  className="text-slate-300 whitespace-pre-wrap select-all font-mono"
                >
                  <code>{getCodeSnippet()}</code>
                </motion.pre>
              </AnimatePresence>
            </div>

            {/* Code block footer */}
            <div className="bg-white/5 px-4 py-2 border-t border-white/10 text-[10px] font-mono text-slate-500 flex justify-between items-center">
              <span>
                {activeFileTab === 'legacy'
                  ? '🔴 Dirty ambient dependencies (Avoid)'
                  : '🟢 Cryptographically Pinned Sandbox (Verified)'}
              </span>
              <span>LINES: {getCodeSnippet().split('\n').length}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
