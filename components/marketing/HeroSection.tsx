import { motion } from 'framer-motion';
import { ArrowRight, Server, Zap, Cpu, Code2, Globe } from 'lucide-react';
import { Link } from 'react-router-dom';

interface HeroSectionProps {
  onExploreClick: () => void;
  onConfigClick: () => void;
}

export function HeroSection({ onExploreClick, onConfigClick }: HeroSectionProps) {
  return (
    <section className="relative overflow-hidden py-16 lg:py-24 border-b border-white/5 bg-transparent grid-bg">
      {/* Decorative background radial glows */}
      <div className="absolute top-1/4 left-1/3 -z-10 h-72 w-72 -translate-x-1/2 rounded-full bg-blue-600/10 blur-[100px]" />
      <div className="absolute bottom-1/4 right-10 -z-10 h-80 w-80 rounded-full bg-indigo-600/10 blur-[120px]" />

      {/* Decorative stripe accents on the top edges */}
      <div className="absolute top-0 left-0 right-0 h-1.5 stripe-warning opacity-15" />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-16">
          {/* Hero Left Content */}
          <div className="flex-1 text-center lg:text-left space-y-6">
            {/* Release Ribbon Banner */}
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="inline-flex items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-4 py-1.5 text-xs font-mono font-medium text-cyan-300"
            >
              <span className="flex h-2 w-2 rounded-full bg-cyan-400 animate-pulse"></span>
              <span>DOCKWORKER RELEASE 4.0 • JUN 14, 2026</span>
            </motion.div>

            {/* Main Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-4xl sm:text-5xl lg:text-6xl font-sans font-extrabold tracking-tight text-white leading-none"
            >
              Engineered for <br />
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-200 to-slate-400">
                Velocity.
              </span>
            </motion.h1>

            {/* Summary Text */}
            <motion.p
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-base sm:text-lg text-slate-400 max-w-2xl mx-auto lg:mx-0 font-sans font-light leading-relaxed"
            >
              The next evolution in container orchestration. Drop complex overhead and embrace
              hermetic builds with 10x faster packaging via{' '}
              <strong className="text-white">apko</strong> integration and Nix developers standards.
            </motion.p>

            {/* Action CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="flex flex-wrap justify-center lg:justify-start items-center gap-4 pt-3"
            >
              <Link
                to="/app"
                className="w-full sm:w-auto h-12 inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500 text-white font-sans font-bold px-6 hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer shadow-lg shadow-cyan-500/20"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>

              <button
                onClick={onExploreClick}
                className="w-full sm:w-auto h-12 inline-flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/5 text-white hover:bg-white/10 hover:border-white/20 px-6 font-sans font-bold transition-all cursor-pointer backdrop-blur-md"
              >
                Launch Playground
              </button>

              <button
                onClick={onConfigClick}
                className="w-full sm:w-auto h-12 inline-flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-transparent text-slate-300 hover:text-white hover:border-white/20 px-6 font-sans font-medium transition-all cursor-pointer backdrop-blur-md"
              >
                <Code2 className="h-4 w-4 text-cyan-400" />
                Build Blueprint Configuration
              </button>
            </motion.div>

            {/* Bullet Point Metrics Grid */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="grid grid-cols-3 gap-4 pt-6 border-t border-white/10"
            >
              <div>
                <p className="text-xl sm:text-2xl font-mono font-bold text-white">100%</p>
                <p className="text-[10px] uppercase tracking-wider text-slate-400 font-mono">
                  Dev-Prod Parity
                </p>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-mono font-bold text-cyan-400">&lt; 1 sec</p>
                <p className="text-[10px] uppercase tracking-wider text-slate-400 font-mono">
                  Local Env Boot
                </p>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-mono font-bold text-indigo-400">Zero-CVE</p>
                <p className="text-[10px] uppercase tracking-wider text-slate-400 font-mono">
                  Apko Packages
                </p>
              </div>
            </motion.div>
          </div>

          {/* Hero Right Visuals - High Tech Container Console */}
          <div className="flex-1 w-full relative max-w-lg lg:max-w-none">
            {/* Ambient Background Box Shadowing */}
            <div className="absolute inset-0 bg-blue-500/5 rounded-2xl filter blur-xl border border-white/5" />

            {/* Container Console Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7 }}
              className="relative overflow-hidden rounded-2xl p-5 shadow-2xl glass-panel dot-bg"
            >
              {/* Card top shell */}
              <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <div className="flex gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
                    <span className="h-2.5 w-2.5 rounded-full bg-cyan-500/40" />
                  </div>
                  <span className="font-mono text-xs text-slate-400">
                    dockworker-orchestrator // daemon -v4
                  </span>
                </div>
                <div className="flex items-center gap-1 text-[10px] font-mono text-cyan-300 bg-white/5 border border-white/10 px-2 py-0.5 rounded backdrop-blur-md">
                  <Globe className="h-2.5 w-2.5 animate-spin text-cyan-400" />
                  <span>ARM64/AMD64 SYNC</span>
                </div>
              </div>

              {/* Graphic Flow Layout */}
              <div className="space-y-4">
                {/* Stage 1: Hermetic Nix Dev Environment */}
                <div className="relative group border border-white/10 bg-white/5 rounded-lg p-3.5 hover:border-cyan-400/30 transition-all backdrop-blur-md">
                  <div className="absolute left-0 top-0 h-full w-1 rounded-l-lg bg-cyan-400" />
                  <div className="flex justify-between items-start">
                    <div className="flex gap-3">
                      <div className="p-2 h-9 w-9 rounded bg-white/5 border border-white/10 text-cyan-400 flex items-center justify-center">
                        <Code2 className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-mono text-slate-200 font-bold">
                          Stage 01: Nix develop Shell
                        </h4>
                        <p className="text-[10px] font-sans text-slate-400 mt-0.5">
                          Automated hermetic tooling. No manual setup.
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-[9px] px-1.5 py-0.5 bg-white/5 text-cyan-300 border border-white/10 rounded">
                      ACTIVE (3.5s)
                    </span>
                  </div>
                </div>

                {/* Linking Line with Arrow */}
                <div className="flex justify-center -my-2.5 relative z-10">
                  <div className="h-6 w-0.5 bg-gradient-to-b from-cyan-400 to-indigo-500 flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" />
                  </div>
                </div>

                {/* Stage 2: Sandboxed Hermetic Build */}
                <div className="relative group border border-white/10 bg-white/5 rounded-lg p-3.5 hover:border-indigo-400/30 transition-all backdrop-blur-md">
                  <div className="absolute left-0 top-0 h-full w-1 rounded-l-lg bg-indigo-500" />
                  <div className="flex justify-between items-start">
                    <div className="flex gap-3">
                      <div className="p-2 h-9 w-9 rounded bg-white/5 border border-white/10 text-indigo-400 flex items-center justify-center">
                        <Cpu className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-mono text-slate-200 font-bold">
                          Stage 02: Deterministic Nix Build
                        </h4>
                        <p className="text-[10px] font-sans text-slate-400 mt-0.5">
                          Internet-isolated compilation sandbox. Hash match.
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-[9px] px-1.5 py-0.5 bg-white/5 text-indigo-300 border border-white/10 rounded">
                      PASS (99.8%)
                    </span>
                  </div>
                </div>

                {/* Linking Line with Arrow */}
                <div className="flex justify-center -my-2.5 relative z-10">
                  <div className="h-6 w-0.5 bg-gradient-to-b from-indigo-500 to-cyan-400 flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" />
                  </div>
                </div>

                {/* Stage 3: Declarative Apko Containerization */}
                <div className="relative group border border-white/10 bg-white/5 rounded-lg p-3.5 hover:border-cyan-400/30 transition-all backdrop-blur-md">
                  <div className="absolute left-0 top-0 h-full w-1 rounded-l-lg bg-cyan-400" />
                  <div className="flex justify-between items-start">
                    <div className="flex gap-3">
                      <div className="p-2 h-9 w-9 rounded bg-white/5 border border-white/10 text-cyan-400 flex items-center justify-center">
                        <Server className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-mono text-slate-200 font-bold">
                          Stage 03: Fast Apko Packaging
                        </h4>
                        <p className="text-[10px] font-sans text-slate-400 mt-0.5">
                          Pure distroless packing. Multitarget ARM64 + AMD64.
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-[9px] px-1.5 py-0.5 bg-white/5 text-cyan-300 border border-white/10 rounded">
                      BLAZING FAST
                    </span>
                  </div>
                </div>
              </div>

              {/* Status bar */}
              <div className="mt-4 border-t border-white/10 pt-3 flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Zap className="h-3.5 w-3.5 text-cyan-400 animate-pulse" />
                  Build cycle efficiency boosted by 88%
                </span>
                <span className="text-cyan-300 font-semibold">[ID: PARITY_STABLE]</span>
              </div>
            </motion.div>

            {/* Industrial design touch: Warning striped tab hanging out */}
            <div className="absolute -right-3 bottom-12 h-14 w-8 stripe-warning rounded-l shadow-lg opacity-25 hover:opacity-100 transition-opacity hidden md:block" />
          </div>
        </div>
      </div>
    </section>
  );
}
