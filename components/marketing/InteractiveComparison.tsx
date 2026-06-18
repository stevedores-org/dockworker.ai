import { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Terminal,
  ShieldCheck,
  XCircle,
  Play,
  RotateCcw,
  Workflow,
  Activity,
  Zap,
  CheckCircle2,
  AlertTriangle,
  Fingerprint
} from 'lucide-react';
import { COMPARISON_FEATURES } from './marketing-types';

export function InteractiveComparison() {
  const [activeFeatureId, setActiveFeatureId] = useState<string>('local-dev');
  const [simulationRunning, setSimulationRunning] = useState<boolean>(false);
  const [simulationProgress, setSimulationProgress] = useState<{ legacy: number; hybrid: number }>({
    legacy: 0,
    hybrid: 0
  });
  const [simulationLogs, setSimulationLogs] = useState<{ legacy: string[]; hybrid: string[] }>({
    legacy: [],
    hybrid: []
  });
  const [simulationDone, setSimulationDone] = useState<boolean>(false);
  const hybridIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const legacyIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearSimulationIntervals = useCallback(() => {
    if (hybridIntervalRef.current) {
      clearInterval(hybridIntervalRef.current);
      hybridIntervalRef.current = null;
    }
    if (legacyIntervalRef.current) {
      clearInterval(legacyIntervalRef.current);
      legacyIntervalRef.current = null;
    }
  }, []);

  const activeFeature =
    COMPARISON_FEATURES.find((f) => f.id === activeFeatureId) || COMPARISON_FEATURES[0];

  // Simulated logs relative to active features
  const logSequences: Record<string, { legacy: string[]; hybrid: string[] }> = {
    'local-dev': {
      legacy: [
        '🔍 Fetching manual developer checklist...',
        '⚠️ Error: local rustc is v1.74, project requires v1.78.0',
        "⚙️ Running: curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh...",
        '⚠️ WARNING: Global bash profile dirty, manual PATH export needed',
        '📦 Dynamic libraries search: OpenSSL not found. Launching brew install openssl...',
        '🐌 Onboarding stalled. Debugging environment variables...',
        '❌ Total environment bootstrap: 42 minutes.'
      ],
      hybrid: [
        '⚡ Loading Dockworker 4.0 flake local definition...',
        '✅ Hermetic environment matched from project configuration lockfile.',
        '🛠️ Automated sandbox bootstrap active...',
        '📌 Compiler: Rustc v1.78.0 locked. LibSSL locked. Apko CLI loaded.',
        '✨ Nix-shell successfully activated. Terminal ready.',
        '🎉 Total environment bootstrap: 3.5 seconds (0s manual effort).'
      ]
    },
    'build-compilation': {
      legacy: [
        '🚀 Triggering standard direct compilation...',
        '🧱 Running local cargo build --release --target...',
        '🌍 Accessing unconstrained ambient socket files...',
        '🔍 Loading cached crates locally...',
        '⚠️ Alert: Host compiler leaks metadata. Global dynamic libraries blended.',
        '📌 Compiled artifact hash: a82df91 (Nondeterministic matching)',
        '⚠️ Warn: Local build differs from CI cloud build by 14.5MB'
      ],
      hybrid: [
        '🚀 Triggering sandboxed Nix Build...',
        '🔒 Creating isolated compilation chroot jail...',
        '🌍 Network access restricted: 100% Hermetic isolation.',
        '💎 Zero dependency drift. Fetching sandboxed lock file hashes.',
        '📦 Dynamic library linkage pinned cryptographically.',
        '📌 Compiled artifact hash: 9dfce01a2 (100% CI alignment verified!)',
        '✅ Clean reproducible execution finished.'
      ]
    },
    'k8s-packaging': {
      legacy: [
        '📦 Extracting raw compiled binary target file...',
        '🐳 Initializing local apko packagers on dynamic host...',
        '⚠️ Path mismatch: compiled binary was dynamically linked to local glibc',
        '🛑 Error: Minimal apko image lacks dynamic glibc runtime loader. Target crash.',
        '🔧 Inserting manual Debian base image glue...',
        '⚠️ Danger: Package size ballooned from 12.4MB to 382MB',
        '⚠️ Security scan: Standard Debian packages added 84 vulnerabilities (CVEs)'
      ],
      hybrid: [
        '📦 Mapping Nix outputs directly into Declarative Apko YAML inputs...',
        '🧬 Translating locked nix dependencies directly into Apko package manifests...',
        '⚡ Compiling target package architectures concurrently (arm64, amd64)...',
        '💎 Stripped distroless packing finished in 980ms.',
        '🎨 Target size: 12.4MB. Absolute zero-vulnerability container.',
        '✅ Pushed to local registry with signature key alignment.'
      ]
    }
  };

  useEffect(() => {
    clearSimulationIntervals();
    setSimulationRunning(false);
    setSimulationProgress({ legacy: 0, hybrid: 0 });
    setSimulationLogs({ legacy: [], hybrid: [] });
    setSimulationDone(false);
  }, [activeFeatureId, clearSimulationIntervals]);

  useEffect(() => {
    return () => clearSimulationIntervals();
  }, [clearSimulationIntervals]);

  const runSimulation = () => {
    if (simulationRunning) return;
    clearSimulationIntervals();
    setSimulationRunning(true);
    setSimulationDone(false);
    setSimulationProgress({ legacy: 0, hybrid: 0 });
    setSimulationLogs({ legacy: [], hybrid: [] });

    const activeLogs = logSequences[activeFeatureId];

    // Simulate Hybrid loading fast (complete in ~2 seconds)
    let hybridStep = 0;
    hybridIntervalRef.current = setInterval(() => {
      if (hybridStep < activeLogs.hybrid.length) {
        setSimulationLogs((prev) => ({
          ...prev,
          hybrid: [...prev.hybrid, activeLogs.hybrid[hybridStep]]
        }));
        setSimulationProgress((prev) => ({
          ...prev,
          hybrid: Math.min(100, Math.round(((hybridStep + 1) / activeLogs.hybrid.length) * 100))
        }));
        hybridStep++;
      } else if (hybridIntervalRef.current) {
        clearInterval(hybridIntervalRef.current);
        hybridIntervalRef.current = null;
      }
    }, 350);

    // Simulate Legacy loading slowly with jitter (complete in ~5.5 seconds)
    let legacyStep = 0;
    legacyIntervalRef.current = setInterval(() => {
      if (legacyStep < activeLogs.legacy.length) {
        setSimulationLogs((prev) => ({
          ...prev,
          legacy: [...prev.legacy, activeLogs.legacy[legacyStep]]
        }));
        setSimulationProgress((prev) => ({
          ...prev,
          legacy: Math.min(100, Math.round(((legacyStep + 1) / activeLogs.legacy.length) * 100))
        }));
        legacyStep++;
      } else if (legacyIntervalRef.current) {
        clearInterval(legacyIntervalRef.current);
        legacyIntervalRef.current = null;
        setSimulationRunning(false);
        setSimulationDone(true);
      }
    }, 700);
  };

  return (
    <section
      id="interactive-playground"
      className="relative py-20 bg-transparent border-b border-white/5 dot-bg"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-12">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1 border border-white/10 text-[10px] font-mono tracking-wider text-slate-300">
            <Workflow className="h-3 w-3 text-cyan-400" />
            COMPARE THE ARCHITECTURE
          </div>
          <h2 className="text-3xl sm:text-4xl font-sans font-extrabold text-white tracking-tight">
            Nix Drop Entirely <span className="text-slate-500 font-light">vs</span> Hybrid Nix +
            Apko
          </h2>
          <p className="text-slate-400 text-sm font-sans font-light">
            Toggle through core software development stages to see how Dockworker 4.0 preserves
            speed & developer hygiene compared to manual setups. Run compiled simulator logs to
            witness real-time parity diagnostics.
          </p>
        </div>

        {/* Feature picker tabs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 max-w-4xl mx-auto mb-8">
          {COMPARISON_FEATURES.map((feature) => (
            <button
              key={feature.id}
              onClick={() => setActiveFeatureId(feature.id)}
              className={`flex items-center gap-3 p-4 rounded-xl border text-left transition-all relative cursor-pointer ${
                activeFeatureId === feature.id
                  ? 'border-cyan-400 bg-cyan-400/10 shadow-[0_0_20px_rgba(6,182,212,0.15)]'
                  : 'border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10'
              }`}
            >
              <div
                className={`p-2 rounded-lg ${
                  activeFeatureId === feature.id
                    ? 'bg-cyan-400/20 text-cyan-300'
                    : 'bg-white/5 text-slate-400'
                }`}
              >
                {feature.category === 'dev' ? (
                  <Activity className="h-4 w-4" />
                ) : feature.category === 'compile' ? (
                  <Zap className="h-4 w-4" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
              </div>
              <div>
                <h3
                  className={`text-xs font-mono font-bold tracking-tight ${
                    activeFeatureId === feature.id ? 'text-cyan-300' : 'text-slate-200'
                  }`}
                >
                  {feature.name}
                </h3>
                <p className="text-[11px] text-slate-500 font-sans mt-1 line-clamp-1">
                  {feature.category === 'dev'
                    ? 'Nix develop vs Native Manual'
                    : feature.category === 'compile'
                      ? 'Nix sandboxed compile hashes'
                      : 'Zero-CVE distroless alignment'}
                </p>
              </div>

              {activeFeatureId === feature.id && (
                <div className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-cyan-400 animate-ping" />
              )}
            </button>
          ))}
        </div>

        {/* Informative text box */}
        <div className="max-w-4xl mx-auto rounded-xl border border-white/10 bg-white/5 backdrop-blur-md p-5 mb-10 text-center md:text-left flex flex-col md:flex-row gap-5 items-center justify-between">
          <div className="space-y-1 text-left">
            <h4 className="text-xs font-mono text-cyan-400 uppercase tracking-wider">
              Concept Context
            </h4>
            <p className="text-xs font-sans font-light text-slate-300 max-w-2xl leading-relaxed">
              {activeFeature.description}
            </p>
          </div>
          <button
            onClick={runSimulation}
            disabled={simulationRunning}
            className="flex items-center gap-1.5 rounded-lg bg-white text-black px-4 py-2.5 font-mono text-xs font-bold hover:bg-cyan-50 disabled:opacity-50 transition-all cursor-pointer shadow-md shrink-0 border border-white/20"
          >
            {simulationRunning ? (
              <>
                <Activity className="h-3.5 w-3.5 animate-spin text-cyan-600" />
                SIMULATING...
              </>
            ) : simulationDone ? (
              <>
                <RotateCcw className="h-3.5 w-3.5 text-black" />
                RE-RUN CYCLE
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 text-black" />
                RUN PIPELINE LOGS
              </>
            )}
          </button>
        </div>

        {/* Live Interactive simulator panels */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-6xl mx-auto">
          {/* LEFT: DROP NIX WORKFLOW */}
          <div className="flex flex-col rounded-2xl glass-panel overflow-hidden shadow-lg">
            {/* Header */}
            <div className="flex items-center justify-between bg-white/5 border-b border-white/10 px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse"></span>
                <span className="font-mono text-xs font-bold text-rose-400">DROP NIX ENTIRELY</span>
              </div>
              <span className="font-mono text-[10px] text-slate-400">
                {activeFeature.legacyStatus.title}
              </span>
            </div>

            {/* Content Body */}
            <div className="p-5 flex-1 flex flex-col space-y-4">
              {/* Badges / description */}
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 rounded bg-rose-950/40 border border-rose-900/65 px-2 py-0.5 text-[10px] font-mono text-rose-300">
                  <AlertTriangle className="h-3 w-3" />
                  {activeFeature.legacyStatus.badge}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed font-sans font-light">
                  {activeFeature.legacyStatus.description}
                </p>
              </div>

              {/* Status details checklist */}
              <ul className="space-y-2.5 py-2">
                {activeFeature.legacyStatus.details.map((detail, idx) => (
                  <li key={idx} className="flex gap-2.5 items-start">
                    <XCircle className="h-4 w-4 text-rose-500/70 shrink-0 mt-0.5" />
                    <span className="text-xs text-slate-400 font-sans">{detail}</span>
                  </li>
                ))}
              </ul>

              {/* Simulated Terminal logs */}
              <div className="flex-1 min-h-[160px] flex flex-col rounded-xl border border-white/10 bg-black/40 p-3.5 font-mono text-[11px] leading-relaxed text-slate-400 overflow-hidden relative">
                <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5 text-[9px] text-slate-600 uppercase font-mono select-none">
                  <span className="rounded bg-white/5 border border-white/10 px-1 py-0.5 text-[8px] tracking-normal lowercase text-slate-500 font-sans">
                    illustrative
                  </span>
                  <span>Manual STDOUT</span>
                </div>
                <div className="flex-1 overflow-y-auto space-y-1.5 max-h-[135px] custom-scrollbar">
                  {simulationLogs.legacy.length === 0 ? (
                    <div className="text-slate-600 flex flex-col justify-center items-center h-full gap-2 py-8">
                      <Terminal className="h-6 w-6 opacity-30" />
                      <span>Console idle. Click Run Pipeline Logs.</span>
                    </div>
                  ) : (
                    simulationLogs.legacy.map((log, idx) => (
                      <motion.div
                        initial={{ opacity: 0, x: -5 }}
                        animate={{ opacity: 1, x: 0 }}
                        key={idx}
                        className={
                          log.startsWith('❌')
                            ? 'text-rose-400 font-semibold'
                            : log.startsWith('⚠️')
                              ? 'text-yellow-400/80'
                              : 'text-slate-400'
                        }
                      >
                        $ {log}
                      </motion.div>
                    ))
                  )}
                </div>
              </div>

              {/* Simulation Stats Gauge */}
              <div className="border-t border-white/10 pt-4">
                <div className="flex justify-between text-xs font-mono text-slate-400 mb-2">
                  <span>Compilation Speed Factor:</span>
                  <span className="text-rose-400 uppercase font-semibold">
                    {activeFeature.legacyStatus.speedRating === 'slow'
                      ? '🐢 Uncached / Local Raw'
                      : '⚡ Standard Compile'}
                  </span>
                </div>
                {/* Simulated bar */}
                <div className="h-2 rounded-full bg-black/40 overflow-hidden relative border border-white/10">
                  <motion.div
                    className="h-full bg-gradient-to-r from-rose-500 to-rose-400"
                    style={{ width: `${simulationProgress.legacy}%` }}
                    transition={{ ease: 'easeInOut' }}
                  />
                </div>
                <div className="flex justify-between font-mono text-[11px] text-slate-500 mt-1.5">
                  <span>{activeFeature.metrics.legacyLabel}</span>
                  <span className="text-rose-400 font-bold">
                    {activeFeature.metrics.legacyValue}
                    {activeFeature.metrics.unit === 'or' ? ' min' : activeFeature.metrics.unit}
                  </span>
                </div>
              </div>

              {/* Parity Status Badge */}
              <div className="flex items-center gap-1.5 justify-center py-2.5 rounded bg-black/40 border border-white/10 font-mono text-[10px]">
                <Fingerprint className="h-3.5 w-3.5 text-rose-500" />
                <span className="text-slate-400">Parity Hash Matching:</span>
                <span className="text-rose-400 font-bold uppercase">
                  {activeFeature.legacyStatus.parityRating}
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT: DOCKWORKER HYBRID WORKFLOW */}
          <div className="flex flex-col rounded-2xl glass-panel overflow-hidden shadow-lg shadow-cyan-950/10 relative">
            {/* Ambient cyan glow highlight on the premium hybrid approach */}
            <div className="absolute right-0 top-0 h-16 w-16 -z-10 bg-cyan-400/10 blur-md" />

            {/* Header */}
            <div className="flex items-center justify-between bg-white/5 border-b border-white/10 px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse"></span>
                <span className="font-mono text-xs font-bold text-cyan-400">
                  HYBRID DOCKWORKER 4.0
                </span>
              </div>
              <span className="font-mono text-[10px] text-cyan-400/80">
                {activeFeature.dockworkerStatus.title}
              </span>
            </div>

            {/* Content Body */}
            <div className="p-5 flex-1 flex flex-col space-y-4">
              {/* Badges / description */}
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 rounded bg-cyan-400/10 border border-cyan-400/30 px-2 py-0.5 text-[10px] font-mono text-cyan-300">
                  <ShieldCheck className="h-3 w-3 text-cyan-400" />
                  {activeFeature.dockworkerStatus.badge}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed font-sans font-light">
                  {activeFeature.dockworkerStatus.description}
                </p>
              </div>

              {/* Status details checklist */}
              <ul className="space-y-2.5 py-2">
                {activeFeature.dockworkerStatus.details.map((detail, idx) => (
                  <li key={idx} className="flex gap-2.5 items-start">
                    <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
                    <span className="text-xs text-slate-300 font-sans">{detail}</span>
                  </li>
                ))}
              </ul>

              {/* Simulated Terminal logs */}
              <div className="flex-1 min-h-[160px] flex flex-col rounded-xl border border-cyan-400/20 bg-black/40 p-3.5 font-mono text-[11px] leading-relaxed text-slate-300 overflow-hidden relative">
                <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5 text-[9px] text-cyan-400/60 uppercase font-mono select-none">
                  <span className="rounded bg-cyan-400/10 border border-cyan-400/25 px-1 py-0.5 text-[8px] tracking-normal lowercase text-cyan-300/70 font-sans">
                    illustrative
                  </span>
                  <span>Hermetic DEBUGLOG</span>
                </div>
                <div className="flex-1 overflow-y-auto space-y-1.5 max-h-[135px] custom-scrollbar">
                  {simulationLogs.hybrid.length === 0 ? (
                    <div className="text-slate-600 flex flex-col justify-center items-center h-full gap-2 py-8">
                      <Terminal className="h-6 w-6 opacity-30 text-cyan-400" />
                      <span>Console idle. Click Run Pipeline Logs.</span>
                    </div>
                  ) : (
                    simulationLogs.hybrid.map((log, idx) => (
                      <motion.div
                        initial={{ opacity: 0, x: -5 }}
                        animate={{ opacity: 1, x: 0 }}
                        key={idx}
                        className={
                          log.startsWith('🎉')
                            ? 'text-cyan-300 font-bold'
                            : log.startsWith('✅') || log.startsWith('📌')
                              ? 'text-teal-400 font-medium'
                              : 'text-cyan-200/90'
                        }
                      >
                        $ {log}
                      </motion.div>
                    ))
                  )}
                </div>
              </div>

              {/* Simulation Stats Gauge */}
              <div className="border-t border-white/10 pt-4">
                <div className="flex justify-between text-xs font-mono text-slate-400 mb-2">
                  <span>Compilation Speed Factor:</span>
                  <span className="text-cyan-400 uppercase font-semibold">
                    {activeFeature.dockworkerStatus.speedRating === 'insane'
                      ? '🚀 BLAZING Nix-cache + Apko'
                      : '⚡ Sandboxed Cache'}
                  </span>
                </div>
                {/* Simulated bar */}
                <div className="h-2 rounded-full bg-black/40 overflow-hidden relative border border-white/10">
                  <motion.div
                    className="h-full bg-gradient-to-r from-cyan-400 to-indigo-500"
                    style={{ width: `${simulationProgress.hybrid}%` }}
                    transition={{ ease: 'easeInOut' }}
                  />
                </div>
                <div className="flex justify-between font-mono text-[11px] text-slate-500 mt-1.5">
                  <span>{activeFeature.metrics.dockworkerLabel}</span>
                  <span className="text-cyan-400 font-bold">
                    {activeFeature.metrics.dockworkerValue}
                    {activeFeature.metrics.unit === 'or' ? ' sec' : activeFeature.metrics.unit}
                  </span>
                </div>
              </div>

              {/* Parity Status Badge */}
              <div className="flex items-center gap-1.5 justify-center py-2.5 rounded bg-white/5 border border-white/10 font-mono text-[10px]">
                <Fingerprint className="h-3.5 w-3.5 text-cyan-400 animate-pulse" />
                <span className="text-slate-300">Parity Hash Matching:</span>
                <span className="text-cyan-400 font-bold uppercase">
                  {activeFeature.dockworkerStatus.parityRating} Matches
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
