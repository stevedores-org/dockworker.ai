import { useEffect, useState } from 'react';
import { ArrowRight, Layers, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Navbar() {
  const [utcTime, setUtcTime] = useState('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      // Format as: 2026-06-14 08:10:58 UTC
      const year = now.getUTCFullYear();
      const month = String(now.getUTCMonth() + 1).padStart(2, '0');
      const day = String(now.getUTCDate()).padStart(2, '0');
      const hours = String(now.getUTCHours()).padStart(2, '0');
      const minutes = String(now.getUTCMinutes()).padStart(2, '0');
      const seconds = String(now.getUTCSeconds()).padStart(2, '0');
      setUtcTime(`${year}-${month}-${day} ${hours}:${minutes}:${seconds} UTC`);
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-white/5 backdrop-blur-md shadow-sm">
      <div className="mx-auto flex max-w-7xl h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo and Brand */}
        <div className="flex items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-gradient-to-br from-cyan-400 to-blue-600 text-white shadow-lg shadow-cyan-500/20 overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-t from-white/15 to-transparent"></div>
            {/* Minimalist container layers abstract form */}
            <Layers className="h-5 w-5 stroke-[2] text-white" />
            <div className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-cyan-200 animate-pulse"></div>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-sans font-extrabold text-lg tracking-tight text-white">
                dockworker
              </span>
              <span className="rounded bg-cyan-400/20 px-1.5 py-0.5 text-[10px] font-mono font-bold tracking-wider text-cyan-300 border border-cyan-400/35">
                v4.0
              </span>
            </div>
            <p className="text-[10px] font-mono tracking-tighter text-slate-400">
              MULTIPLATFORM K8s PACKAGING
            </p>
          </div>
        </div>

        {/* Desktop Quick Nav Links */}
        <nav className="hidden md:flex items-center gap-6">
          <button
            onClick={() => scrollToSection('interactive-playground')}
            className="text-xs font-sans font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            Workflow Playground
          </button>
          <button
            onClick={() => scrollToSection('blueprint-engine')}
            className="text-xs font-sans font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            Blueprint Engine
          </button>
          <button
            onClick={() => scrollToSection('parity-visualizer')}
            className="text-xs font-sans font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            Live Parity
          </button>
          <button
            onClick={() => scrollToSection('performance-dash')}
            className="text-xs font-sans font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            Telemetry Stats
          </button>
        </nav>

        {/* Right Status Panel */}
        <div className="flex items-center gap-4">
          {/* UTC Clock - Celebratory June 14, 2026 */}
          <div className="hidden lg:flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1 text-[11px] font-mono text-slate-300 shadow-inner">
            <Clock className="h-3 w-3 text-cyan-400" />
            <span>{utcTime || '2026-06-14 --:--:-- UTC'}</span>
          </div>

          {/* Core Orchestration status */}
          <div className="flex items-center gap-1.5 rounded-full border border-teal-500/20 bg-teal-500/10 px-3 py-1 font-mono text-[10px] font-semibold text-teal-300">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-400 opacity-75"></span>
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-teal-400"></span>
            </span>
            <span className="hidden sm:inline">ORCHESTRATOR LIVE</span>
            <span className="sm:hidden">LIVE</span>
          </div>

          <Link
            to="/app"
            className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500 px-3.5 py-1.5 text-xs font-sans font-bold text-white transition-opacity hover:opacity-90 shadow-lg shadow-cyan-500/20"
          >
            Open App
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </header>
  );
}
