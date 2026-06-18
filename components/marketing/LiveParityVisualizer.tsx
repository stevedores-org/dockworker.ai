import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Cpu, Server, Check, Flame, Fingerprint, RefreshCw } from 'lucide-react';

export function LiveParityVisualizer() {
  const [pipelineType, setPipelineType] = useState<'hermetic' | 'manual'>('hermetic');
  const [matchingStatus, setMatchingStatus] = useState<'checking' | 'match' | 'drift'>('checking');
  const [localHash, setLocalHash] = useState<string>('8dfc8a...30c');
  const [prodHash, setProdHash] = useState<string>('8dfc8a...30c');
  const [triggerCount, setTriggerCount] = useState<number>(0);

  useEffect(() => {
    const resetTimer = setTimeout(() => setMatchingStatus('checking'), 0);
    const timer = setTimeout(() => {
      if (pipelineType === 'hermetic') {
        setLocalHash('SHA256: 9ef0a88...2d86c');
        setProdHash('SHA256: 9ef0a88...2d86c');
        setMatchingStatus('match');
      } else {
        setLocalHash('SHA256: 4ba03e3...a1f0a');
        setProdHash('SHA256: fe83a45...bc401'); // different hash!
        setMatchingStatus('drift'); // drift detected
      }
    }, 1800);

    return () => {
      clearTimeout(resetTimer);
      clearTimeout(timer);
    };
  }, [pipelineType, triggerCount]);

  return (
    <section
      id="parity-visualizer"
      className="relative py-20 bg-transparent border-b border-white/5 dot-bg"
    >
      <div className="absolute top-1/3 right-1/4 -z-10 h-80 w-80 rounded-full bg-cyan-600/5 blur-[120px]" />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-12">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1 border border-white/10 text-[10px] font-mono tracking-wider text-cyan-400">
            <Fingerprint className="h-3 w-3 text-cyan-400" />
            CRYPTOGRAPHIC SYNC BLOCK
          </div>
          <h2 className="text-3xl sm:text-4xl font-sans font-extrabold text-white tracking-tight">
            Live Dev-Prod Parity Check
          </h2>
          <p className="text-slate-400 text-sm font-sans font-light">
            With Dockworker 4.0, the compiler sandbox hash matches production 1:1. Run the
            interactive inspector below and watch what happens when system library drift occurs in
            standard manual environments.
          </p>
        </div>

        {/* Visualizer Frame */}
        <div className="max-w-4xl mx-auto rounded-2xl glass-panel p-6 shadow-2xl relative overflow-hidden flex flex-col gap-8 backdrop-blur-md">
          {/* Top Panel Controls */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-white/10 pb-5">
            {/* Pipeline Toggles */}
            <div className="flex gap-2 bg-white/5 border border-white/10 rounded-lg p-1.5 w-full sm:w-auto backdrop-blur-md">
              <button
                onClick={() => setPipelineType('hermetic')}
                className={`flex-1 sm:flex-initial px-4 py-2 rounded-md font-mono text-xs font-bold transition-all cursor-pointer ${
                  pipelineType === 'hermetic'
                    ? 'bg-cyan-500 text-slate-950 shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Dockworker 4.0 (Hermetic)
              </button>
              <button
                onClick={() => setPipelineType('manual')}
                className={`flex-1 sm:flex-initial px-4 py-2 rounded-md font-mono text-xs font-bold transition-all cursor-pointer ${
                  pipelineType === 'manual'
                    ? 'bg-rose-500 text-slate-950 shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                No Nix (Manual Drift)
              </button>
            </div>

            {/* Reboot / retrace button */}
            <button
              onClick={() => setTriggerCount((prev) => prev + 1)}
              className="flex items-center gap-1.5 rounded-md border border-white/10 hover:border-white/20 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white px-3 py-2 text-xs font-mono font-medium transition-colors cursor-pointer w-full sm:w-auto justify-center"
            >
              <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
              Retrace Signatures
            </button>
          </div>

          {/* Visual Container Shipping Simulation Arena */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            {/* 1. LOCAL DEVELOPMENT STATE COLUMN (4 cols) */}
            <div className="md:col-span-4 rounded-2xl border border-white/10 bg-white/5 p-5 text-center flex flex-col justify-between min-h-[220px] relative">
              <div className="absolute right-3 top-3">
                <Cpu className="h-4 w-4 text-slate-500" />
              </div>
              <h3 className="text-xs font-mono font-bold tracking-tight text-slate-400 uppercase">
                1. Local Dev Compiler
              </h3>

              {/* Box container layout */}
              <div className="my-6 flex justify-center">
                <motion.div
                  key={`${pipelineType}-${triggerCount}`}
                  initial={{ rotate: -2, scale: 0.9, opacity: 0 }}
                  animate={{ rotate: 1, scale: 1, opacity: 1 }}
                  transition={{ duration: 0.4 }}
                  className={`relative h-20 w-32 border-2 rounded-md flex flex-col justify-center items-center shadow-lg ${
                    pipelineType === 'hermetic'
                      ? 'border-cyan-400/50 bg-cyan-400/10 text-cyan-300'
                      : 'border-rose-400/50 bg-rose-400/10 text-rose-350'
                  }`}
                >
                  <div className="absolute top-1 left-1.5 text-[8px] font-mono text-slate-500">
                    APP-CARGO #44A
                  </div>
                  <Cpu className="h-6 w-6 mt-2" />
                  <span className="font-mono text-[9px] mt-1 font-semibold">
                    {matchingStatus === 'checking' ? 'COMPILING...' : 'COMPILED SUCCESS'}
                  </span>
                </motion.div>
              </div>

              {/* SHA signature string */}
              <div className="space-y-1">
                <p className="text-[10px] uppercase font-mono text-slate-500">
                  Local Output Hash Code
                </p>
                <div
                  className={`p-1.5 rounded font-mono text-[10px] break-all select-all font-semibold ${
                    matchingStatus === 'checking'
                      ? 'bg-black/40 text-slate-600 animate-pulse'
                      : pipelineType === 'hermetic'
                        ? 'bg-cyan-500/10 text-cyan-300 border border-cyan-500/20'
                        : 'bg-rose-500/10 text-rose-300 border border-rose-500/20'
                  }`}
                >
                  {matchingStatus === 'checking' ? 'SHA256_HASH_GENERATING_SIGNATURE' : localHash}
                </div>
              </div>
            </div>

            {/* 2. THE PIPELINE FLOW BRIDGE (4 cols) */}
            <div className="md:col-span-4 flex flex-col justify-center items-center space-y-4">
              {/* Indicator block */}
              <div className="text-center">
                <p className="text-[10px] font-mono tracking-wider text-slate-500 uppercase">
                  Kubernetes Registry Broker
                </p>
                <p className="text-[11px] font-sans font-light text-slate-400 mt-1">
                  Comparing signatures...
                </p>
              </div>

              {/* Status display */}
              <AnimatePresence mode="wait">
                {matchingStatus === 'checking' ? (
                  <motion.div
                    key="checking"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-col items-center gap-1 text-[11px] font-mono text-slate-400 bg-white/5 rounded-md border border-white/10 px-4 py-2 w-full"
                  >
                    <RefreshCw className="h-4 w-4 animate-spin text-cyan-400" />
                    <span>VERIFYING BINARY COMPLIANCE</span>
                  </motion.div>
                ) : matchingStatus === 'match' ? (
                  <motion.div
                    key="match"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-col items-center gap-1.5 text-center text-[11px] font-mono text-teal-300 bg-teal-500/10 rounded-md border border-teal-500/20 p-4 w-full shadow-inner shadow-teal-950"
                  >
                    <Check className="h-5 w-5 text-teal-400 bg-teal-500/10 border border-teal-500/20 rounded-full p-0.5" />
                    <div>
                      <span className="font-bold text-teal-300">100% PERFECT PARITY</span>
                      <p className="text-[10px] text-slate-400 font-sans mt-0.5 leading-tight">
                        Zero dynamic environment drift. Deployment allowed.
                      </p>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="drift"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-col items-center gap-1.5 text-center text-[11px] font-mono text-rose-300 bg-rose-500/10 rounded-md border border-rose-500/20 p-4 w-full"
                  >
                    <Flame className="h-5 w-5 text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-full p-0.5 animate-bounce" />
                    <div>
                      <span className="font-bold text-rose-300">HASH DRIFT DETECTED</span>
                      <p className="text-[10px] text-slate-400 font-sans mt-0.5 leading-tight">
                        Local Glibc links differ from K8s cluster targets. Causes runtime crash!
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Loading connecting lines */}
              <div className="flex h-5 w-full items-center justify-between px-6 opacity-30 select-none">
                <div
                  className={`h-1 flex-1 rounded ${pipelineType === 'hermetic' ? 'bg-cyan-500' : 'bg-rose-500'}`}
                />
                <span className="px-2 font-mono text-[10px] text-slate-400">{' >>> '}</span>
                <div
                  className={`h-1 flex-1 rounded ${pipelineType === 'hermetic' ? 'bg-cyan-500' : 'bg-rose-400'}`}
                />
              </div>
            </div>

            {/* 3. PRODUCTION ENVIRONMENT DEPLOYMENT STATE (4 cols) */}
            <div className="md:col-span-4 rounded-2xl border border-white/10 bg-white/5 p-5 text-center flex flex-col justify-between min-h-[220px] relative">
              <div className="absolute right-3 top-3">
                <Server className="h-4 w-4 text-slate-500" />
              </div>
              <h3 className="text-xs font-mono font-bold tracking-tight text-slate-400 uppercase">
                2. Live Kubernetes Target
              </h3>

              {/* Box container layout */}
              <div className="my-6 flex justify-center">
                <motion.div
                  key={`target-${pipelineType}-${triggerCount}`}
                  initial={{ rotate: 2, scale: 0.9, opacity: 0 }}
                  animate={{ rotate: -1, scale: 1, opacity: 1 }}
                  transition={{ duration: 0.4 }}
                  className={`relative h-20 w-32 border-2 rounded-md flex flex-col justify-center items-center shadow-lg ${
                    matchingStatus === 'checking'
                      ? 'border-white/15 bg-white/5 text-slate-600'
                      : pipelineType === 'hermetic'
                        ? 'border-teal-400/50 bg-teal-400/10 text-teal-300'
                        : 'border-white/10 bg-white/5 text-slate-600'
                  }`}
                >
                  <div className="absolute top-1 left-1.5 text-[8px] font-mono text-slate-500 font-light">
                    PROD-POD #102
                  </div>
                  <Server className="h-6 w-6 mt-2" />
                  <span className="font-mono text-[9px] mt-1 font-semibold">
                    {matchingStatus === 'checking'
                      ? 'PRE-LOCKING...'
                      : pipelineType === 'hermetic'
                        ? 'ACTIVE & SYNCED'
                        : 'DRIFT BLOCKED'}
                  </span>
                </motion.div>
              </div>

              {/* SHA signature string */}
              <div className="space-y-1">
                <p className="text-[10px] uppercase font-mono text-slate-500">
                  Target Manifest Hash Code
                </p>
                <div
                  className={`p-1.5 rounded font-mono text-[10px] break-all select-all font-semibold ${
                    matchingStatus === 'checking'
                      ? 'bg-black/40 text-slate-600 animate-pulse'
                      : pipelineType === 'hermetic'
                        ? 'bg-teal-500/10 text-teal-300 border border-teal-500/20'
                        : 'bg-black/40 text-rose-300/60 border border-white/5'
                  }`}
                >
                  {matchingStatus === 'checking' ? 'HASH_CALCULATING_PROD_DUMP_OUTPUT' : prodHash}
                </div>
              </div>
            </div>
          </div>

          {/* Warnings stripe decorator */}
          <div className="absolute left-0 bottom-0 right-0 h-1 stripe-warning opacity-15" />
        </div>
      </div>
    </section>
  );
}
