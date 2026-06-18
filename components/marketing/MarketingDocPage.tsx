import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Layers } from 'lucide-react';
import '../../styles/marketing-draft.css';

interface MarketingDocPageProps {
  title: string;
  children: ReactNode;
}

/** Marketing-styled static document shell for /security-ledger, /license, etc. */
export function MarketingDocPage({ title, children }: MarketingDocPageProps) {
  return (
    <div className="marketing-surface min-h-screen bg-[#020617] text-slate-100 flex flex-col font-sans antialiased relative overflow-hidden">
      <div className="fixed inset-0 grid-bg pointer-events-none -z-50 opacity-40" />

      <header className="sticky top-0 z-50 border-b border-white/10 bg-white/5 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl h-16 items-center justify-between px-4 sm:px-6">
          <Link
            to="/"
            className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="text-xs font-mono">Back to Release 4.0</span>
          </Link>
          <div className="flex items-center gap-2 text-cyan-400">
            <Layers className="h-4 w-4" />
            <span className="text-xs font-mono font-bold">dockworker v4.0</span>
          </div>
        </div>
      </header>

      <motion.main
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto w-full max-w-4xl px-4 sm:px-6 py-12"
      >
        <h1 className="text-3xl sm:text-4xl font-sans font-extrabold text-white tracking-tight mb-8">
          {title}
        </h1>
        <div className="rounded-2xl glass-panel p-6 sm:p-10 text-sm leading-relaxed text-slate-300">
          {children}
        </div>
      </motion.main>
    </div>
  );
}
