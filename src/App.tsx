import { useMemo, useState } from 'react';
import { Activity, HeartHandshake } from 'lucide-react';
import { TaxYear } from './data/tspData';
import { TspPriceTicker } from './components/TspPriceTicker';
import { GrowthMatchTab } from './components/GrowthMatchTab';
import { MfwFeeCheckTab } from './components/MfwFeeCheckTab';
import { EducationalSection } from './components/EducationalSection';
import { InfoModal, InfoModalTopic } from './components/InfoModal';
import { decodePlanFromSearch } from './utils/planUrlState';

type ActiveTab = 'growth' | 'mfw';

export default function App() {
  const initialPlan = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return decodePlanFromSearch(window.location.search);
  }, []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('growth');
  const [taxYear, setTaxYear] = useState<TaxYear>(initialPlan?.taxYear ?? 2027);
  const [modalTopic, setModalTopic] = useState<InfoModalTopic>(null);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 overflow-x-clip">
      {/* Top Navigation Bar */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('growth');
              }}
              className="flex items-center gap-2.5 text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-900 rounded-md"
            >
              <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-900 text-white shrink-0">
                <Activity className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="font-display text-lg font-bold tracking-tight">TSP Pulse</span>
            </a>
            <span
              className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-blue-50 text-blue-900 border border-blue-200/80 whitespace-nowrap shrink-0"
              data-testid="irs-limits-badge"
            >
              {taxYear} IRS Limits
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="https://buy.stripe.com/00w5kF2zfg8P0fJ5GU43S00"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <HeartHandshake className="w-4 h-4 text-blue-900" aria-hidden="true" />
              <span>Support</span>
            </a>
          </div>
        </div>
      </header>

      {/* Live Today's TSP Fund Prices & YTD Ticker Strip */}
      <TspPriceTicker />

      {/* Main Content */}
      <main id="top" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Page Intro + Primary Tab Bar & Tax Year Switch */}
        <div className="mb-6 sm:mb-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                Unified Federal &amp; Military TSP Calculator
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Model FERS &amp; BRS agency matching, {taxYear} IRS cap guardrails, and Mutual Fund
                Window fee drag — 100% private in your browser.
              </p>
            </div>
            {/* Quick Year Toggle (2027 default / 2026) */}
            <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                IRS Limit Year:
              </span>
              <div
                role="group"
                aria-label="IRS Contribution Limit Year"
                className="inline-flex p-0.5 bg-slate-200/75 rounded-lg"
              >
                <button
                  type="button"
                  onClick={() => setTaxYear(2027)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    taxYear === 2027
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  2027
                </button>
                <button
                  type="button"
                  onClick={() => setTaxYear(2026)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    taxYear === 2026
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  2026
                </button>
              </div>
            </div>
          </div>

          {/* Two Main Tabs Directly Below Header */}
          <div
            role="tablist"
            aria-label="TSP Pulse Calculators"
            className="flex border-b border-slate-200 gap-3.5 sm:gap-6 overflow-x-auto pt-1"
          >
            <button
              type="button"
              role="tab"
              id="tab-growth"
              aria-selected={activeTab === 'growth'}
              aria-controls="panel-growth"
              onClick={() => setActiveTab('growth')}
              className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 rounded-t-sm ${
                activeTab === 'growth'
                  ? 'border-blue-900 text-blue-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              TSP Growth &amp; Match
            </button>
            <button
              type="button"
              role="tab"
              id="tab-mfw"
              aria-selected={activeTab === 'mfw'}
              aria-controls="panel-mfw"
              onClick={() => setActiveTab('mfw')}
              className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 rounded-t-sm ${
                activeTab === 'mfw'
                  ? 'border-blue-900 text-blue-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              Mutual Fund Window (MFW) Fee Check
            </button>
          </div>
        </div>

        {/* Active Tab Panel */}
        <div
          id={activeTab === 'growth' ? 'panel-growth' : 'panel-mfw'}
          role="tabpanel"
          aria-labelledby={activeTab === 'growth' ? 'tab-growth' : 'tab-mfw'}
        >
          {activeTab === 'growth' ? (
            <GrowthMatchTab taxYear={taxYear} initialPlan={initialPlan} />
          ) : (
            <MfwFeeCheckTab />
          )}
        </div>

        {/* Educational Content & FAQ Accordion */}
        <EducationalSection />
      </main>

      {/* Footer with Modals & Prominent Disclaimer */}
      <footer className="mt-14 bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Activity className="w-4 h-4 text-blue-900" aria-hidden="true" />
              <span>TSP Pulse</span>
              <span className="text-slate-400 font-normal" aria-hidden="true">
                ·
              </span>
              <span className="text-xs font-normal text-slate-500">
                100% Client-Side Federal &amp; Military TSP Calculator
              </span>
            </div>
            <nav aria-label="Footer Information" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600">
              <button
                type="button"
                onClick={() => setModalTopic('privacy')}
                className="hover:text-slate-900 hover:underline transition-colors whitespace-nowrap"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setModalTopic('about')}
                className="hover:text-slate-900 hover:underline transition-colors whitespace-nowrap"
              >
                About
              </button>
              <button
                type="button"
                onClick={() => setModalTopic('methodology')}
                className="hover:text-slate-900 hover:underline transition-colors whitespace-nowrap"
              >
                Methodology
              </button>
              <button
                type="button"
                onClick={() => setModalTopic('disclaimer')}
                className="hover:text-slate-900 hover:underline transition-colors whitespace-nowrap"
              >
                Disclaimer
              </button>
              <a
                href="mailto:smartcalcs.support@gmail.com"
                className="hover:text-slate-900 hover:underline transition-colors whitespace-nowrap"
              >
                Contact
              </a>
            </nav>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-4 py-3 text-xs leading-relaxed text-slate-600">
            <strong className="text-slate-800">Disclaimer:</strong> Unofficial tool — not
            affiliated with the Thrift Savings Plan (TSP), FRTIB, DoD, or the U.S. Government. For
            educational and modeling purposes only — not financial or tax advice.
          </div>
        </div>
      </footer>

      <InfoModal topic={modalTopic} onClose={() => setModalTopic(null)} />
    </div>
  );
}
