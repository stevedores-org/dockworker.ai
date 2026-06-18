import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MarketingSite } from './components/marketing/MarketingSite';
import { AppDashboard } from './pages/AppDashboard';
import { SecurityLedgerPage } from './pages/SecurityLedgerPage';
import { LicensePage } from './pages/LicensePage';

/** Release 4.0 root router: public marketing at /, ops app at /app/* */
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<MarketingSite />} />
        <Route path="/security-ledger" element={<SecurityLedgerPage />} />
        <Route path="/license" element={<LicensePage />} />
        <Route path="/app/*" element={<AppDashboard />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
