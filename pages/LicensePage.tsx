import { MarketingDocPage } from '../components/marketing/MarketingDocPage';
import { APACHE_LICENSE_NOTICE } from '../legal-content';

export function LicensePage() {
  return (
    <MarketingDocPage title="Apache License 2.0">
      <p className="text-slate-400 mb-6">
        dockworker.ai is distributed under the Apache License, Version 2.0. Nix flake integrations
        follow NixOS packaging guidelines where applicable.
      </p>
      <pre className="whitespace-pre-wrap font-mono text-[11px] text-slate-500 leading-relaxed overflow-x-auto">
        {APACHE_LICENSE_NOTICE}
      </pre>
      <p className="mt-6 text-xs font-mono text-slate-500">
        Full text:{' '}
        <a
          href="https://www.apache.org/licenses/LICENSE-2.0"
          target="_blank"
          rel="noopener noreferrer"
          className="text-cyan-400 hover:text-cyan-300"
        >
          https://www.apache.org/licenses/LICENSE-2.0
        </a>
      </p>
    </MarketingDocPage>
  );
}
