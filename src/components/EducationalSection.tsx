import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'irs-2027-limits',
    question: 'What are the 2027 IRS TSP limits and how does the ages 60–63 super catch-up work?',
    answer:
      'For 2027, the standard TSP elective deferral limit is $25,500 for participants under age 50 (up from $24,500 in 2026). Participants age 50–59 or 64+ can contribute an additional $8,500 catch-up for a total of $34,000. Under SECURE 2.0, participants who turn ages 60, 61, 62, or 63 during the calendar year qualify for a higher "super catch-up" of $11,750, raising their total 2027 elective limit to $37,250. Note that if you are age 50+ and earned over $155,000 in FICA wages, catch-up contributions must be designated as Roth TSP.',
  },
  {
    id: 'five-percent-match',
    question: 'How does the 5% FERS and Military BRS agency match formula work?',
    answer:
      'Both the Federal Employees Retirement System (FERS) and the military Blended Retirement System (BRS) provide up to 5% in free employer contributions. You automatically receive 1% of your basic pay even if you contribute 0%. When you contribute, your agency or service matches the first 3% dollar-for-dollar (3% match) and the next 2% at 50 cents on the dollar (1% match). Contributing at least 5% of basic pay unlocks the full 5% match. All agency/service automatic and matching dollars are always deposited into Traditional (tax-deferred) TSP, and under BRS, matching applies strictly to Basic Pay—not special pays or bonuses.',
  },
  {
    id: 'early-cap-match-loss',
    question: 'Why does maxing out the TSP limit early in the year forfeit matching contributions?',
    answer:
      'Unlike some private-sector 401(k) plans that offer a year-end "true-up," the Thrift Savings Plan calculates your 4% matching contribution strictly pay period by pay period. If you hit the $25,500 (or catch-up) elective deferral limit in September or October, payroll stops deducting your employee contributions for the remaining pay periods—and your agency or service immediately stops paying the 4% match for those paychecks (only the 1% automatic contribution continues). Spreading your target evenly across all 26 civilian pay periods (or 12 military monthly periods) guarantees you never leave free matching money behind.',
  },
  {
    id: 'mfw-fees-worth-it',
    question: 'When do the $132/year + $28.75/trade Mutual Fund Window fees actually make sense?',
    answer:
      'Because core TSP funds (C, S, I, F, and G) charge rock-bottom expense ratios around 0.034%–0.051% with zero account or trading fees, the Mutual Fund Window creates a steep hurdle for smaller transfers. On a $10,000 transfer with quarterly trades, fixed fees alone exceed 2.4% per year before the mutual fund’s own expense ratio. The MFW generally only becomes cost-competitive when you allocate a larger dollar amount (typically $75,000+ within the 25% cap), trade infrequently (buy-and-hold), and target a specialized asset class unavailable in core TSP whose expected excess return comfortably clears the break-even alpha hurdle.',
  },
];

export const EducationalSection: React.FC = () => {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <section
      aria-labelledby="edu-guide-heading"
      className="mt-12 pt-10 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10"
    >
      {/* Educational Prose (approx. 380 words) */}
      <article className="lg:col-span-7 space-y-4">
        <h2
          id="edu-guide-heading"
          className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900"
        >
          How TSP Matching, 2027 Limits &amp; the Mutual Fund Window Work
        </h2>
        <div className="space-y-3.5 text-[15px] leading-relaxed text-slate-700 max-w-[68ch]">
          <p>
            The Thrift Savings Plan (TSP) is one of the lowest-cost retirement plans available to
            U.S. federal civilians and uniformed service members. Maximizing your long-term outcome
            comes down to mastering three mechanics: capturing every dollar of employer matching,
            pacing your contributions to the annual IRS elective deferral cap, and minimizing
            unnecessary investment fee drag.
          </p>
          <p>
            <strong>The 5% FERS &amp; BRS Match Formula:</strong> Participants covered by FERS or
            the military Blended Retirement System receive an automatic 1% contribution based on
            basic pay, plus up to 4% in matching contributions when they defer at least 5% of pay
            (100% match on the first 3%, and 50% on the next 2%). Because matching is calculated
            every paycheck—26 biweekly pay periods for federal civilians and 12 monthly periods for
            military members—front-loading your TSP and hitting the IRS cap before the final pay
            period of the year permanently forfeits matching dollars on remaining paychecks. Even
            if you elect 100% Roth employee contributions, federal law requires all agency and
            service matching dollars to grow in your Traditional (pre-tax) balance.
          </p>
          <p>
            <strong>2027 IRS Contribution Limits &amp; SECURE 2.0:</strong> Under 2027 limits,
            participants under age 50 may defer up to $25,500 across Traditional and Roth TSP. At
            age 50, catch-up eligibility adds $8,500 ($34,000 total), while ages 60 through 63
            unlock the enhanced SECURE 2.0 super catch-up of $11,750 ($37,250 total). High-earning
            participants age 50+ with prior-year FICA wages above $155,000 must direct catch-up
            deferrals to Roth TSP. The overall Section 415(c) annual additions cap rises to $75,000
            for combined employee, agency, and combat-zone tax-exempt contributions.
          </p>
          <p>
            <strong>Evaluating the Mutual Fund Window (MFW):</strong> While core TSP funds charge
            roughly 0.034% to 0.051% annually, the optional Mutual Fund Window lets accounts with
            at least $40,000 move up to 25% of their balance (minimum $10,000) into thousands of
            outside mutual funds. However, fixed annual fees ($37 administrative + $95 maintenance =
            $132/year), $28.75 per buy or sell trade, and higher external expense ratios create a
            meaningful headwind. Always compare your break-even alpha before leaving the core C, S,
            I, F, and G funds.
          </p>
        </div>
      </article>

      {/* 4-Item Collapsible FAQ Accordion */}
      <div className="lg:col-span-5 space-y-3">
        <h3 className="text-lg font-semibold text-slate-900">Frequently Asked Questions</h3>
        <div className="bg-white border border-slate-200/90 rounded-xl divide-y divide-slate-200/80 overflow-hidden">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${item.id}`}
                  onClick={() => toggleItem(item.id)}
                  className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-slate-900 hover:bg-slate-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  <span>{item.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-blue-900' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div
                    id={`faq-panel-${item.id}`}
                    className="px-5 pb-4 text-sm leading-relaxed text-slate-600"
                  >
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
