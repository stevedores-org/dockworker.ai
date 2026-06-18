import { motion } from 'framer-motion';
import {
  BarChart3,
  TrendingUp,
  Shield,
  HelpCircle,
  Flame,
  ArrowUpRight,
  Zap,
  type LucideIcon
} from 'lucide-react';

interface BenchmarkMetric {
  title: string;
  description: string;
  unit: string;
  icon: LucideIcon;
  legacyValue: number;
  legacyDisplay: string;
  dockworkerValue: number;
  dockworkerDisplay: string;
  comparisonText: string;
  isLowerBetter: boolean;
}

export function PerformanceDashboard() {
  const metrics: BenchmarkMetric[] = [
    {
      title: 'New Dev Onboarding Friction',
      description:
        'Duration required for a newly joined designer or programmer to boot up a matching local toolchain and produce a verified compile matching main.',
      unit: 'Minutes',
      icon: HelpCircle,
      legacyValue: 180,
      legacyDisplay: '180 Min',
      dockworkerValue: 0.15, // under 10 seconds
      dockworkerDisplay: '9 Sec',
      comparisonText: '99.9% reduction in onboarding delays',
      isLowerBetter: true
    },
    {
      title: 'Cold Boot Compilation Loop',
      description:
        'Compiling a completely cleared target branch. Rebuilding dependencies and native links after main updates or platform version change overrides.',
      unit: 'Seconds',
      icon: Zap,
      legacyValue: 260,
      legacyDisplay: '260s',
      dockworkerValue: 42,
      dockworkerDisplay: '42s',
      comparisonText: '6.2x faster compilation speeds from cold state',
      isLowerBetter: true
    },
    {
      title: 'Warm Loop Native Rebuilds',
      description:
        'Developer inner loop efficiency factor. Fetching local changes to code lines, incremental builds, and launching tests in localized shells.',
      unit: 'Seconds',
      icon: TrendingUp,
      legacyValue: 18,
      legacyDisplay: '18.2s',
      dockworkerValue: 1.1,
      dockworkerDisplay: '1.1s',
      comparisonText: 'Instantaneous feedback via Nix-cache matching',
      isLowerBetter: true
    },
    {
      title: 'Package Attack Vulnerability Profile',
      description:
        'CVE security audits detected inside deployed container microservices by standard security registry tools (Snyk, Trivy).',
      unit: 'Vulnerabilities',
      icon: Shield,
      legacyValue: 84,
      legacyDisplay: '84 CVEs',
      dockworkerValue: 0,
      dockworkerDisplay: '0 CVEs',
      comparisonText: 'Unbeatable industry security profile',
      isLowerBetter: true
    }
  ];

  return (
    <section
      id="performance-dash"
      className="relative py-20 bg-transparent border-b border-white/5 dot-bg"
    >
      <div className="absolute bottom-10 left-1/3 -z-10 h-72 w-72 rounded-full bg-cyan-600/5 blur-[120px]" />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header Block */}
        <div className="flex flex-col lg:flex-row items-center justify-between gap-8 mb-12 max-w-5xl mx-auto">
          <div className="space-y-3 text-left">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1 border border-white/10 text-[10px] font-mono tracking-wider text-cyan-400">
              <BarChart3 className="h-3 w-3 text-cyan-400" />
              TELEMETRY COMPARISON DATA (ILLUSTRATIVE)
            </div>
            <h2 className="text-3xl sm:text-4xl font-sans font-extrabold text-white tracking-tight">
              Developer Speed Telemetry
            </h2>
            <p className="text-slate-400 text-sm font-sans font-light max-w-2xl text-left">
              Strict empirical benchmarks (illustrative) comparing absolute manual environments
              (Drop Nix) against the hermetic Dockworker 4.0 platform pipeline specifications.
            </p>
          </div>

          <div className="rounded-2xl glass-panel p-4 shrink-0 flex items-center gap-3 backdrop-blur-md">
            <Flame className="h-5 w-5 text-cyan-400 animate-pulse" />
            <div className="font-mono text-xs text-left">
              <p className="text-slate-400">Average developer efficiency: </p>
              <p className="text-white font-bold text-sm">+88% Core Growth</p>
            </div>
          </div>
        </div>

        {/* Telemetry charts list */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
          {metrics.map((metric, idx) => {
            const Icon = metric.icon;
            const percentageImprovement = metric.isLowerBetter
              ? Math.round(
                  ((metric.legacyValue - metric.dockworkerValue) / metric.legacyValue) * 100
                )
              : Math.round(
                  ((metric.dockworkerValue - metric.legacyValue) / metric.legacyValue) * 100
                );

            return (
              <motion.div
                key={idx}
                className="rounded-2xl glass-panel p-5 space-y-4 hover:border-white/20 hover:bg-white/10 transition-all flex flex-col justify-between backdrop-blur-md text-left"
              >
                {/* Header box */}
                <div className="flex justify-between items-start">
                  <div className="flex gap-3">
                    <div className="p-2 h-9 w-9 rounded-lg bg-white/5 text-cyan-400 border border-white/10 flex items-center justify-center shrink-0">
                      <Icon className="h-4 w-4 text-cyan-400" />
                    </div>
                    <div className="text-left">
                      <h3 className="text-sm font-sans font-bold text-slate-100">{metric.title}</h3>
                      <p className="text-[11px] font-sans font-light text-slate-400 mt-0.5 leading-relaxed font-light">
                        {metric.description}
                      </p>
                    </div>
                  </div>
                  <div className="text-right flex items-center gap-1.5 justify-end scroll-px-0 shrink-0">
                    <span className="text-[8px] font-mono text-slate-500 uppercase border border-white/5 px-1 py-0.5 rounded select-none leading-none">
                      illustrative
                    </span>
                    <span className="text-[10px] font-mono font-bold tracking-wider text-teal-400 bg-teal-500/10 border border-teal-500/20 px-2 py-0.5 rounded">
                      -{percentageImprovement}%
                    </span>
                  </div>
                </div>

                {/* Comparative Visual Graph Panel */}
                <div className="space-y-2.5 pt-2">
                  {/* Row A: Legacy Drop Nix */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono text-slate-400">
                      <span>No Nix (Manual Drift)</span>
                      <span className="text-rose-450 font-semibold">{metric.legacyDisplay}</span>
                    </div>
                    {/* Visual Bar line */}
                    <div className="h-3 rounded bg-black/40 overflow-hidden relative border border-white/5">
                      <div className="absolute inset-y-0 left-0 bg-rose-500/80 rounded w-[95%]" />
                    </div>
                  </div>

                  {/* Row B: Dockworker 4.0 */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono text-slate-400">
                      <span className="font-semibold text-slate-300">Dockworker v4.0</span>
                      <span className="text-cyan-400 font-bold">{metric.dockworkerDisplay}</span>
                    </div>
                    {/* Visual Bar line */}
                    <div className="h-3 rounded bg-black/40 overflow-hidden relative border border-white/5">
                      <motion.div
                        className="absolute inset-y-0 left-0 bg-gradient-to-r from-cyan-400 to-teal-450 rounded"
                        initial={{ width: '0%' }}
                        whileInView={{
                          width: metric.isLowerBetter
                            ? `${(metric.dockworkerValue / metric.legacyValue) * 100}%`
                            : '100%'
                        }}
                        viewport={{ once: true }}
                        transition={{ duration: 1.2, delay: 0.1 }}
                      />
                    </div>
                  </div>
                </div>

                {/* Efficiency verdict line */}
                <div className="flex items-center gap-1.5 justify-start text-[11.5px] font-mono border-t border-white/10 pt-3.5 mt-2">
                  <ArrowUpRight className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                  <span className="text-slate-500">Result Verdict:</span>
                  <span className="text-cyan-400 font-bold">{metric.comparisonText}</span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
