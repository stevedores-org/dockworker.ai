import React from 'react';
import { Link, useLocation } from 'react-router-dom';

interface LayoutProps {
  children: React.ReactNode;
}

type AppView = 'dashboard' | 'package' | 'roadmap' | 'git' | 'privacy' | 'terms' | 'contact';

function viewFromPath(pathname: string): AppView {
  if (pathname.includes('/package')) return 'package';
  if (pathname.includes('/git')) return 'git';
  if (pathname.includes('/roadmap')) return 'roadmap';
  if (pathname.includes('/privacy')) return 'privacy';
  if (pathname.includes('/terms')) return 'terms';
  if (pathname.includes('/contact')) return 'contact';
  return 'dashboard';
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const location = useLocation();
  const currentView = viewFromPath(location.pathname);

  const navClass = (view: AppView) =>
    `${currentView === view ? 'text-blue-400' : 'hover:text-blue-400'} transition-colors`;

  return (
    <div className="min-h-screen flex flex-col bg-[#0a0a0a] text-gray-200">
      <nav className="border-b border-gray-800 px-6 py-4 flex items-center justify-between sticky top-0 bg-[#0a0a0a]/80 backdrop-blur-md z-50">
        <Link to="/app" className="flex items-center gap-3 cursor-pointer group">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center font-bold text-white shadow-lg shadow-blue-500/20 group-hover:bg-blue-500 transition-colors">
            D
          </div>
          <span className="text-xl font-bold tracking-tight text-white">
            dockworker<span className="text-blue-500">.ai</span>
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-8 text-sm font-medium">
          <Link to="/app" className={navClass('dashboard')}>
            Dashboard
          </Link>
          <Link to="/app/package" className={navClass('package')}>
            Packaging
          </Link>
          <Link to="/app/git" className={navClass('git')}>
            Git-Ops
          </Link>
          <Link to="/app/roadmap" className={navClass('roadmap')}>
            Roadmap
          </Link>
          <Link
            to="/"
            className="text-gray-500 hover:text-blue-400 transition-colors text-xs uppercase tracking-widest"
          >
            Marketing
          </Link>
        </div>

        <div className="flex items-center gap-4">
          <Link
            to="/app/contact"
            className="text-sm font-medium px-4 py-2 rounded-full border border-gray-700 hover:bg-gray-800 transition-all"
          >
            Support
          </Link>
          {import.meta.env.VITE_STRIPE_LINK_PROFESSIONAL && (
            <a
              href={import.meta.env.VITE_STRIPE_LINK_PROFESSIONAL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white transition-all shadow-lg shadow-blue-600/20"
            >
              Upgrade
            </a>
          )}
        </div>
      </nav>

      <main className="flex-1 overflow-auto">{children}</main>

      <footer className="border-t border-gray-800 py-10 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="text-xs text-gray-500 font-medium">
            &copy; 2026 Dockworker Open Source Platform. Built with Bun.
          </div>
          <div className="flex items-center gap-8 text-[10px] font-black uppercase tracking-widest text-gray-500">
            <Link to="/app/privacy" className="hover:text-blue-400 transition-colors">
              Privacy Policy
            </Link>
            <Link to="/app/terms" className="hover:text-blue-400 transition-colors">
              Terms of Service
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
