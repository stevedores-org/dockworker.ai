import { MarketingDocPage } from '../components/marketing/MarketingDocPage';
import { SECURITY_LEDGER_CONTENT } from '../legal-content';

function renderMarkdownish(text: string) {
  return text.split('\n').map((line, i) => {
    if (line.startsWith('# ')) {
      return (
        <h2 key={i} className="text-xl font-bold text-white mt-8 mb-3 first:mt-0">
          {line.replace('# ', '')}
        </h2>
      );
    }
    if (line.startsWith('## ')) {
      return (
        <h3 key={i} className="text-lg font-semibold text-cyan-300 mt-6 mb-2">
          {line.replace('## ', '')}
        </h3>
      );
    }
    if (line.startsWith('- ')) {
      return (
        <li key={i} className="ml-5 mb-1.5 text-slate-400 list-disc">
          {line.replace('- ', '')}
        </li>
      );
    }
    if (line.trim() === '') return <div key={i} className="h-3" />;
    return (
      <p key={i} className="text-slate-400 mb-3">
        {line}
      </p>
    );
  });
}

export function SecurityLedgerPage() {
  return (
    <MarketingDocPage title="Security Ledger">
      <div>{renderMarkdownish(SECURITY_LEDGER_CONTENT)}</div>
    </MarketingDocPage>
  );
}
