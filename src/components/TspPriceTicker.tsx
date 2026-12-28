import React, { useEffect, useState } from 'react';
import { TSP_FUND_CODES, TspFundCode } from '../data/tspData';

interface DailyFundEntry {
  code: TspFundCode;
  name: string;
  subtitle?: string;
  price: number;
  dayChangePct: number | null;
  ytdPct: number | null;
  oneYearPct?: number | null;
  tenYearCagrPct?: number | null;
}

interface TspDailyPayload {
  asOf: string;
  generatedAt?: string;
  funds: Partial<Record<TspFundCode, DailyFundEntry>>;
}

function formatAsOfDate(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return isoDate;
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function formatSignedPct(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(2)}%`;
}

export const TspPriceTicker: React.FC = () => {
  const [data, setData] = useState<TspDailyPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/tsp-daily.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<TspDailyPayload>;
      })
      .then((json) => {
        if (!cancelled) {
          setData(json);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError(true);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return null;

  return (
    <section
      aria-label="Today's TSP Fund Prices and Year-to-Date Returns"
      data-testid="tsp-price-ticker"
      className="bg-white border-b border-slate-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <h2 className="text-xs font-semibold text-slate-700 tracking-tight">
            Today&apos;s TSP Fund Prices &amp; YTD
          </h2>
          <span
            data-testid="ticker-as-of"
            className="text-xs text-slate-500 font-mono tabular-nums"
          >
            {loading
              ? 'Loading latest prices…'
              : data?.asOf
                ? `As of ${formatAsOfDate(data.asOf)}`
                : ''}
          </span>
        </div>

        {loading ? (
          <div className="flex overflow-x-auto gap-2.5 snap-x snap-mandatory no-scrollbar lg:grid lg:grid-cols-5 lg:overflow-visible">
            {TSP_FUND_CODES.map((code) => (
              <div
                key={code}
                className="h-[62px] min-w-[168px] shrink-0 snap-start lg:min-w-0 lg:shrink rounded-lg border border-slate-200/80 bg-slate-50 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="flex overflow-x-auto gap-2.5 snap-x snap-mandatory no-scrollbar lg:grid lg:grid-cols-5 lg:overflow-visible">
            {TSP_FUND_CODES.map((code) => {
              const entry = data?.funds?.[code];
              if (!entry) return null;

              const dayPositive = (entry.dayChangePct ?? 0) >= 0;
              const ytdPositive = (entry.ytdPct ?? 0) >= 0;

              return (
                <div
                  key={code}
                  data-testid={`ticker-fund-${code}`}
                  className="min-w-[168px] shrink-0 snap-start lg:min-w-0 lg:shrink rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 flex flex-col justify-between gap-1"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {entry.name}
                    </span>
                    <span
                      title={`$${entry.price.toFixed(4)} per share`}
                      className="text-xs sm:text-sm font-bold font-mono tabular-nums text-slate-900 whitespace-nowrap"
                    >
                      ${entry.price.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2.5 text-[11px] font-mono tabular-nums">
                    <span
                      className={`font-semibold whitespace-nowrap ${
                        dayPositive ? 'text-emerald-700' : 'text-red-600'
                      }`}
                      aria-label={`1-day change ${formatSignedPct(entry.dayChangePct)}`}
                    >
                      1D {formatSignedPct(entry.dayChangePct)}
                    </span>
                    <span
                      className={`whitespace-nowrap ${
                        ytdPositive ? 'text-slate-600' : 'text-red-600'
                      }`}
                    >
                      YTD {formatSignedPct(entry.ytdPct)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
