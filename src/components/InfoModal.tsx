import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export type InfoModalTopic = 'privacy' | 'about' | 'methodology' | 'disclaimer' | 'support' | null;

interface InfoModalProps {
  topic: InfoModalTopic;
  onClose: () => void;
}

const MODAL_CONTENT: Record<
  Exclude<InfoModalTopic, null>,
  { title: string; paragraphs: string[] }
> = {
  privacy: {
    title: 'Privacy Policy',
    paragraphs: [
      'TSP Compass runs 100% locally in your web browser. None of the pay grades, balances, contribution percentages, or retirement assumptions you enter are ever transmitted to a server, stored in a remote database, or shared with third parties.',
      'Because no personal financial data leaves your device, you do not need to create an account or link your Thrift Savings Plan login to model retirement scenarios.',
      'Standard web analytics or hosting logs (if enabled by a future site operator) do not have access to calculator form inputs.',
    ],
  },
  about: {
    title: 'About TSP Compass',
    paragraphs: [
      'TSP Compass is an independent, browser-based retirement planning tool designed specifically for U.S. federal civilian employees (FERS/CSRS) and uniformed military service members (BRS and Legacy High-3).',
      'Our goal is to make statutory IRS contribution limits, pay-period matching rules, SECURE 2.0 catch-up provisions, and Mutual Fund Window fee structures transparent so you can verify your numbers alongside your LES or SF-50.',
    ],
  },
  methodology: {
    title: 'Calculation Methodology',
    paragraphs: [
      'Growth & Match Projections: Balances compound monthly using your net annualized return (expected portfolio return minus weighted TSP fund expense ratios). Annual employee deferrals are capped each calendar year using the statutory IRS elective deferral limit for your age bracket (under 50, ages 50–59 & 64+, and ages 60–63 super catch-up).',
      'Employer Matching: FERS and BRS matching adds 1% automatic basic pay plus dollar-for-dollar on the first 3% and 50% on the next 2% of eligible basic pay, always credited to Traditional TSP. Under BRS, matching is calculated strictly on Basic Pay.',
      'Today’s Dollars & 4% Rule: When inflation adjustment is toggled on, projected nominal balances and income are discounted at 2.5% per year back to present purchasing power. Estimated monthly retirement income uses a 4.0% annual safe withdrawal rate divided by 12.',
      'Mutual Fund Window Analysis: Compares a Core TSP benchmark (0.04% ER) against an MFW allocation deducting $132/year fixed fees ($37 admin + $95 maintenance), $28.75 per buy/sell trade, and the target mutual fund expense ratio. Break-even alpha is solved numerically over the full selected investment horizon.',
    ],
  },
  disclaimer: {
    title: 'Disclaimer',
    paragraphs: [
      'Unofficial tool — not affiliated with the Thrift Savings Plan (TSP), Federal Retirement Thrift Investment Board (FRTIB), Department of Defense (DoD), Office of Personnel Management (OPM), or the U.S. Government.',
      'All calculations, pay table estimates, IRS limit projections, and return scenarios are provided strictly for educational and modeling purposes only and do not constitute personalized financial, investment, legal, or tax advice.',
      'Always confirm your exact pay, contribution limits, and tax rules using official TSP.gov guidance, your agency HR/payroll office, DFAS myPay, or a qualified fiduciary financial advisor.',
    ],
  },
  support: {
    title: 'Support TSP Compass',
    paragraphs: [
      'TSP Compass is maintained as a free, ad-supported educational calculator with zero logins and zero paywalls for federal employees and military service members.',
      'Found a pay table discrepancy or want to suggest a feature (such as FERS pension estimates, Combat Zone Tax Exclusion modeling, or Military Buyback analysis)? Reach out or bookmark this tool for your annual open-season TSP checkup.',
      'This Support button is currently configured as a placeholder link ready for your preferred donation or feedback URL.',
    ],
  },
};

export const InfoModal: React.FC<InfoModalProps> = ({ topic, onClose }) => {
  useEffect(() => {
    if (!topic) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [topic, onClose]);

  if (!topic) return null;
  const content = MODAL_CONTENT[topic];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200">
          <h2 id="info-modal-title" className="text-lg font-semibold text-slate-900">
            {content.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${content.title} dialog`}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-900"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <div className="px-6 py-5 space-y-3.5 max-h-[70vh] overflow-y-auto text-sm leading-relaxed text-slate-700">
          {content.paragraphs.map((text, idx) => (
            <p key={idx}>{text}</p>
          ))}
          {topic === 'about' && (
            <p className="pt-2 border-t border-slate-100 text-slate-700">
              Questions, bug reports, or pay-table feedback? Email{' '}
              <a
                href="mailto:smartcalcs.support@gmail.com"
                className="font-medium text-blue-900 underline hover:text-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 rounded-xs"
              >
                smartcalcs.support@gmail.com
              </a>
              .
            </p>
          )}
        </div>
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
