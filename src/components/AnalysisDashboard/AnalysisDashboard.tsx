import React from 'react';
import {
  AlertTriangle,
  Banknote,
  FileText,
  Palette,
  Printer,
  TrendingDown,
} from 'lucide-react';
import type { CostSummary, Language } from '../../types';
import { getTranslation } from '../../i18n/translations';
import type { FilterMode } from '../PageGrid/PageGrid';

interface AnalysisDashboardProps {
  language: Language;
  cost: CostSummary;
  fileName: string;
  processingMs: number;
  onQuickFilter?: (mode: FilterMode) => void;
}

export const AnalysisDashboard: React.FC<AnalysisDashboardProps> = ({
  language,
  cost,
  fileName,
  processingMs,
  onQuickFilter,
}) => {
  const t = getTranslation(language);

  return (
    <div className="animate-fade-slide space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="break-all text-lg font-bold text-slate-900 sm:text-xl">
            {fileName}
          </h2>
          <p className="text-xs text-slate-500">
            {t.estimateNote} • Analyzed locally in{' '}
            <span className="font-semibold text-slate-700">
              {(processingMs / 1000).toFixed(2)}s
            </span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard
          icon={<FileText className="h-4 w-4 text-sky-800" />}
          label={t.summaryTotal}
          value={String(cost.totalPages)}
          tone="slate"
          onClick={() => onQuickFilter?.('ALL')}
        />
        <StatCard
          icon={<Palette className="h-4 w-4 text-rose-600" />}
          label={t.summaryColor}
          value={String(cost.colorPages)}
          tone="rose"
          onClick={() => onQuickFilter?.('COLOR')}
        />
        <StatCard
          icon={<Printer className="h-4 w-4 text-slate-800" />}
          label={t.summaryBw}
          value={String(cost.bwPages)}
          tone="zinc"
          onClick={() => onQuickFilter?.('BLACK_WHITE')}
        />
        <StatCard
          icon={<AlertTriangle className="h-4 w-4 text-amber-600" />}
          label={t.summaryReview}
          value={String(cost.needsReviewPages)}
          tone={cost.needsReviewPages > 0 ? 'amber' : 'slate'}
          highlight={cost.needsReviewPages > 0}
          onClick={() => onQuickFilter?.('NEEDS_REVIEW')}
        />
        <StatCard
          icon={<Banknote className="h-4 w-4 text-slate-500" />}
          label={t.summaryOriginalCost}
          value={`৳${cost.originalCost.toFixed(0)}`}
          sub={`Est. → ৳${cost.optimizedCost.toFixed(0)}`}
          tone="slate"
        />
        <StatCard
          icon={<TrendingDown className="h-4 w-4 text-emerald-700" />}
          label={t.summarySavings}
          value={`৳${cost.estimatedSavings.toFixed(0)}`}
          sub={`${cost.savingsPercentage.toFixed(1)}% saved`}
          tone="emerald"
        />
      </div>
    </div>
  );
};

interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  tone: 'slate' | 'rose' | 'zinc' | 'amber' | 'emerald';
  highlight?: boolean;
  onClick?: () => void;
}

const TONE_MAP: Record<StatCardProps['tone'], string> = {
  slate: 'border-slate-200 bg-white',
  rose: 'border-rose-200 bg-rose-50/40',
  zinc: 'border-slate-300 bg-slate-100/70',
  amber: 'border-amber-300 bg-amber-50/80',
  emerald: 'border-emerald-300 bg-emerald-50/70',
};

const StatCard: React.FC<StatCardProps> = ({
  icon,
  label,
  value,
  sub,
  tone,
  highlight,
  onClick,
}) => {
  const interactive = Boolean(onClick);
  return (
    <button
      type="button"
      disabled={!interactive}
      onClick={onClick}
      className={`rounded-xl border p-3.5 text-left shadow-2xs transition duration-150 ${
        TONE_MAP[tone]
      } ${
        interactive
          ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-sm'
          : 'cursor-default'
      } ${highlight ? 'ring-2 ring-amber-400/70' : ''}`}
    >
      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-1.5 text-xl font-bold text-slate-900">{value}</div>
      {sub && <div className="mt-0.5 text-xs font-medium text-slate-600">{sub}</div>}
    </button>
  );
};
