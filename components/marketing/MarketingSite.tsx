import '../../styles/marketing-draft.css';
import { Navbar } from './Navbar';
import { HeroSection } from './HeroSection';
import { InteractiveComparison } from './InteractiveComparison';
import { InteractiveConfigBuilder } from './InteractiveConfigBuilder';
import { LiveParityVisualizer } from './LiveParityVisualizer';
import { PerformanceDashboard } from './PerformanceDashboard';
import { Footer } from './Footer';

/**
 * Release 4.0 marketing surface (AI Studio final design — Jun 14, 2026).
 */
export function MarketingSite() {
  const handleScrollToPlayground = () => {
    document.getElementById('interactive-playground')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleScrollToConfig = () => {
    document.getElementById('blueprint-engine')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="marketing-surface min-h-screen bg-[#020617] text-slate-100 flex flex-col font-sans antialiased relative overflow-hidden">
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-600/20 rounded-full blur-[120px] pointer-events-none -z-40" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-indigo-600/10 rounded-full blur-[140px] pointer-events-none -z-40" />
      <div className="absolute top-[20%] right-[10%] w-[30%] h-[30%] bg-cyan-400/10 rounded-full blur-[100px] pointer-events-none -z-40" />
      <div className="fixed inset-0 grid-bg pointer-events-none -z-50 opacity-40" />

      <Navbar />
      <HeroSection onExploreClick={handleScrollToPlayground} onConfigClick={handleScrollToConfig} />
      <InteractiveComparison />
      <InteractiveConfigBuilder />
      <LiveParityVisualizer />
      <PerformanceDashboard />
      <Footer />
    </div>
  );
}
