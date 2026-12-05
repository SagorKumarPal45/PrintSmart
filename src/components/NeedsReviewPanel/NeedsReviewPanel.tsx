import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Palette,
  Printer,
} from 'lucide-react';
import type { Language, PageAnalysisResult, PageClassification } from '../../types';
import { formatTemplate, getTranslation } from '../../i18n/translations';

interface NeedsReviewPanelProps {
  pages: PageAnalysisResult[];
  language: Language;
  bwPrice: number;
  colorPrice: number;
  onSetPageClass: (pageNumber: number, next: PageClassification) => void;
  onResolveAllReview: (next: 'BLACK_WHITE' | 'COLOR') => void;
  onInspectPage: (page: PageAnalysisResult) => void;
}

export const NeedsReviewPanel: React.FC<NeedsReviewPanelProps> = ({
  pages,
  language,
  bwPrice,
  colorPrice,
  onSetPageClass,
  onResolveAllReview,
  onInspectPage,
}) => {
  const t = getTranslation(language);
  const reviewPages = pages.filter((p) => p.classification === 'NEEDS_REVIEW');

  if (reviewPages.length === 0) {
    return (
      <div className="animate-fade-slide flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm font-medium text-emerald-900">
        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
        <span>{t.allVerifiedBadge}</span>
      </div>
    );
  }

  return (
    <section
      aria-label="Pages needing verification"
      className="animate-fade-slide rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-amber-50/90 via-white to-amber-50/40 p-5 shadow-sm"
    >
      <div className="flex flex-col gap-3 border-b border-amber-200/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {formatTemplate(t.reviewQueueTitle, { count: reviewPages.length })}
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              {t.reviewQueueSubtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onResolveAllReview('BLACK_WHITE')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-slate-800"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {t.approveReviewAsBw}
          </button>
          <button
            type="button"
            onClick={() => onResolveAllReview('COLOR')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-rose-700"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {t.approveReviewAsColor}
          </button>
        </div>
      </div>

      <div className="mt-4 grid max-h-[380px] gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {reviewPages.map((page) => (
          <div
            key={page.pageNumber}
            className="group flex gap-3 rounded-xl border border-amber-200 bg-white p-3 shadow-2xs transition hover:border-amber-400 hover:shadow-md"
          >
            <button
              type="button"
              onClick={() => onInspectPage(page)}
              className="relative flex h-28 w-20 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
              title="Click to zoom & inspect"
            >
              {page.thumbnailUrl ? (
                <img
                  src={page.thumbnailUrl}
                  alt={`Page ${page.pageNumber}`}
                  className="h-full w-full object-contain transition duration-200 group-hover:scale-105"
                />
              ) : (
                <span className="text-xs font-semibold text-slate-400">
                  #{page.pageNumber}
                </span>
              )}
              <span className="absolute right-1 bottom-1 rounded bg-slate-900/75 p-1 text-white opacity-90">
                <Eye className="h-3 w-3" />
              </span>
            </button>

            <div className="flex min-w-0 flex-1 flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-sm font-bold text-slate-900">
                    Page #{page.pageNumber}
                  </span>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                    {Math.round(page.confidence * 100)}%
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-600">
                  {t.reasons[page.reasonCode]}
                </p>
                <p className="mt-0.5 text-[10px] font-medium text-slate-400">
                  {page.metrics.effectiveColorRatio.toFixed(2)}% color
                </p>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onSetPageClass(page.pageNumber, 'BLACK_WHITE')}
                  className="flex cursor-pointer items-center justify-center gap-1 rounded-lg bg-slate-900 px-2 py-1.5 text-[11px] font-semibold text-white transition hover:bg-slate-800"
                >
                  <Printer className="h-3 w-3 shrink-0" />
                  <span>B&amp;W (৳{bwPrice})</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSetPageClass(page.pageNumber, 'COLOR')}
                  className="flex cursor-pointer items-center justify-center gap-1 rounded-lg bg-rose-600 px-2 py-1.5 text-[11px] font-semibold text-white transition hover:bg-rose-700"
                >
                  <Palette className="h-3 w-3 shrink-0" />
                  <span>Color (৳{colorPrice})</span>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
