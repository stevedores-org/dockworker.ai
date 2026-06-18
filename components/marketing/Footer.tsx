import { Layers, GitBranch, Shield, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="relative bg-transparent border-t border-white/5 grid-bg pt-16 pb-12">
      <div className="absolute top-0 left-0 right-0 h-1 stripe-warning opacity-10" />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 mb-12 text-left">
          {/* Logo brand footer space (4 cols) */}
          <div className="md:col-span-4 space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg border border-white/10 bg-white/5 text-cyan-400 flex items-center justify-center">
                <Layers className="h-4 w-4 text-cyan-400 font-bold" />
              </div>
              <div className="text-left">
                <span className="font-sans font-extrabold text-lg tracking-tight text-white">
                  dockworker
                </span>
                <p className="text-[9px] font-mono tracking-widest text-slate-500 uppercase">
                  CONTAINER PARITY ENGINE
                </p>
              </div>
            </div>

            <p className="text-xs font-sans font-light text-slate-400 leading-relaxed max-w-xs text-left">
              Dockworker is dedicated to eliminating environment drift for agile software teams.
              Compile with total Nix hermetic locking and package with pure distroless Apko.
            </p>
          </div>

          {/* Quick specs section (4 cols) */}
          <div className="md:col-span-4 space-y-3">
            <h4 className="text-xs font-mono text-slate-400 uppercase tracking-widest font-bold text-left">
              v4.0 Platform Roadmap
            </h4>
            <ul className="space-y-2 font-mono text-[11px] text-slate-400 text-left">
              <li className="flex gap-2 items-center">
                <GitBranch className="h-3 w-3 text-cyan-400 shrink-0" />
                <span>Hermetic Nix hybrid compile & apko containerizer</span>
              </li>
              <li className="flex gap-2 items-center">
                <Shield className="h-3.5 w-3.5 text-teal-400 shrink-0" />
                <span>Cryptographic image signatures via cosign</span>
              </li>
              <li className="flex gap-2 items-center">
                <Zap className="h-3 w-3 text-cyan-400 shrink-0" />
                <span>GitOps continuous deployment via Flux & GKE</span>
              </li>
            </ul>
          </div>

          {/* Reference links section (4 cols) */}
          <div className="md:col-span-4 space-y-3">
            <h4 className="text-xs font-mono text-slate-400 uppercase tracking-widest font-bold text-left">
              Engineering Links
            </h4>
            <div className="flex flex-col gap-2 text-left">
              <Link
                to="/app"
                className="inline-flex items-center gap-1.5 text-xs font-sans font-light text-slate-400 hover:text-cyan-400 transition-colors w-fit cursor-pointer"
              >
                <span>Open App Dashboard</span>
              </Link>
              <a
                href="https://github.com/stevedores-org/dockworker.ai"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-sans font-light text-slate-400 hover:text-cyan-400 transition-colors w-fit cursor-pointer"
              >
                <span>GitHub Repository</span>
              </a>
              <span className="text-[10px] text-slate-500 font-mono">
                Site release updated on June 14, 2026.
              </span>
            </div>
          </div>
        </div>

        {/* Footing copyright boundary */}
        <div className="border-t border-white/15 pt-8 flex flex-col sm:flex-row justify-between items-center gap-4 text-[11px] font-mono text-slate-500 text-left">
          <p>
            © 2026 dockworker.ai. All rights reserved. Distributed under Apache-2.0 and NixOS
            guidelines.
          </p>
          <div className="flex gap-4">
            <Link to="/security-ledger" className="hover:text-cyan-400 transition-colors">
              Security Ledger
            </Link>
            <Link to="/license" className="hover:text-cyan-400 transition-colors">
              Apache 2.0 License
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
