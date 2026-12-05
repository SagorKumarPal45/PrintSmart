import React from 'react';
import { Calculator } from 'lucide-react';
import type { CostSummary, Language } from '../../types';
import { getTranslation } from '../../i18n/translations';

interface CostCalculatorProps {
  language: Language;
  bwPrice: number;
  colorPrice: number;
  cost: CostSummary;
  onChangeBwPrice: (price: number) => void;
  onChangeColorPrice: (price: number) => void;
}

export const CostCalculator: React.FC<CostCalculatorProps> = ({
  language,
  bwPrice,
  colorPrice,
  cost,
  onChangeBwPrice,
  onChangeColorPrice,
}) => {
  const t = getTranslation(language);
  const optimizedRatio =
    cost.originalCost > 0
      ? Math.min(100, (cost.optimizedCost / cost.originalCost) * 100)
      : 100;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
        <Calculator className="h-4 w-4 text-teal-700" />
        <h3>{t.costCalcTitle}</h3>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-medium text-slate-600">{t.bwPriceLabel}</span>
          <input
            type="number"
            min={0}
            step={0.5}
            value={bwPrice}
            onChange={(e) => onChangeBwPrice(Math.max(0, Number(e.target.value) || 0))}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-slate-600">
            {t.colorPriceLabel}
          </span>
          <input
            type="number"
            min={0}
            step={0.5}
            value={colorPrice}
            onChange={(e) =>
              onChangeColorPrice(Math.max(0, Number(e.target.value) || 0))
            }
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
          />
        </label>
      </div>

      {/* Cost Comparison Bar */}
      <div className="mt-5 space-y-2 rounded-xl bg-slate-50 p-3.5">
        <div className="flex justify-between text-xs text-slate-600">
          <span>
            {t.summaryOriginalCost}:{' '}
            <strong className="text-slate-900">৳{cost.originalCost.toFixed(2)}</strong>
          </span>
          <span>
            {t.summaryOptimizedCost}:{' '}
            <strong className="text-teal-700">৳{cost.optimizedCost.toFixed(2)}</strong>
          </span>
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full bg-rose-200">
          <div
            className="h-full rounded-full bg-teal-600 transition-all duration-300"
            style={{ width: `${optimizedRatio}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
          <span>
            {t.summarySavings}: ৳{cost.estimatedSavings.toFixed(2)} (
            {cost.savingsPercentage.toFixed(1)}%)
          </span>
          <span className="font-normal text-slate-500">{t.estimateNote}</span>
        </div>
      </div>
    </div>
  );
};
