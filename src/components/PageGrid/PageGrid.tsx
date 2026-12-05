import React, { useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ArrowUpDown,
  CheckCircle2,
  Eye,
  Filter,
  Palette,
  Printer,
  RotateCcw,
} from 'lucide-react';
import type { Language, PageAnalysisResult, PageClassification } from '../../types';
import { getTranslation } from '../../i18n/translations';
import { parsePageRanges } from '../../utils/pageRanges';

export type FilterMode = 'ALL' | PageClassification;

interface PageGridProps {
  pages: PageAnalysisResult[];
  language: Language;
  filter: FilterMode;
  onChangeFilter: (mode: FilterMode) => void;
  onSetPageClass: (pageNumber: number, next: PageClassification) => void;
  onBulkSetClass: (pageNumbers: number[], next: PageClassification) => void;
  onResolveAllReview: (next: 'BLACK_WHITE' | 'COLOR') => void;
  onResetAuto: () => void;
  onInspectPage: (page: PageAnalysisResult) => void;
}

const COLUMNS = 4;

export const PageGrid: React.FC<PageGridProps> = ({
  pages,
  language,
  filter,
  onChangeFilter,
  onSetPageClass,
  onBulkSetClass,
  onResolveAllReview,
  onResetAuto,
  onInspectPage,
}) => {
  const t = getTranslation(language);
  const [sortReviewFirst, setSortReviewFirst] = useState(true);
  const [rangeText, setRangeText] = useState('');
  const parentRef = useRef<HTMLDivElement>(null);

  const counts = useMemo(() => {
    let color = 0;
    let bw = 0;
    let review = 0;
    for (const p of pages) {
      if (p.classification === 'COLOR') color++;
      else if (p.classification === 'BLACK_WHITE') bw++;
      else review++;
    }
    return { all: pages.length, color, bw, review };
  }, [pages]);

  const filteredPages = useMemo(() => {
    const base =
      filter === 'ALL'
        ? [...pages]
        : pages.filter((p) => p.classification === filter);

    if (sortReviewFirst && filter === 'ALL') {
      base.sort((a, b) => {
        const rank = (c: PageClassification) => (c === 'NEEDS_REVIEW' ? 0 : 1);
        const diff = rank(a.classification) - rank(b.classification);
        return diff !== 0 ? diff : a.pageNumber - b.pageNumber;
      });
    }
    return base;
  }, [pages, filter, sortReviewFirst]);

  const rows = useMemo(() => {
    const chunked: PageAnalysisResult[][] = [];
    for (let i = 0; i < filteredPages.length; i += COLUMNS) {
      chunked.push(filteredPages.slice(i, i + COLUMNS));
    }
    return chunked;
  }, [filteredPages]);

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 300,
    overscan: 3,
  });

  const handleApplyRange = (target: PageClassification) => {
    const nums = parsePageRanges(rangeText, pages.length);
    if (nums.length > 0) {
      onBulkSetClass(nums, target);
      setRangeText('');
    }
  };

  return (
    <div
      id="page-grid-section"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      {/* Filter & Bulk Controls */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Filter className="h-4 w-4 text-slate-500" />
          {(
            [
              { key: 'ALL', label: `${t.filterAll} (${counts.all})` },
              { key: 'NEEDS_REVIEW', label: `${t.filterReview} (${counts.review})` },
              { key: 'COLOR', label: `${t.filterColor} (${counts.color})` },
              { key: 'BLACK_WHITE', label: `${t.filterBw} (${counts.bw})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => onChangeFilter(tab.key)}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                filter === tab.key
                  ? 'bg-[#083b6e] text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}

          {filter === 'ALL' && (
            <button
              type="button"
              onClick={() => setSortReviewFirst((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <ArrowUpDown className="h-3.5 w-3.5 text-[#083b6e]" />
              {sortReviewFirst ? t.sortReviewFirst : t.sortPageOrder}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={rangeText}
            onChange={(e) => setRangeText(e.target.value)}
            placeholder={t.rangePlaceholder}
            aria-label={t.bulkTitle}
            className="w-40 rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-[#083b6e] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => handleApplyRange('BLACK_WHITE')}
            className="cursor-pointer rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-900"
          >
            {t.applyBw}
          </button>
          <button
            type="button"
            onClick={() => handleApplyRange('COLOR')}
            className="cursor-pointer rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700"
          >
            {t.applyColor}
          </button>
          <button
            type="button"
            onClick={onResetAuto}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t.resetAuto}
          </button>
        </div>
      </div>

      {counts.review > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs">
          <span className="font-semibold text-amber-900">
            {counts.review} {t.filterReview}:
          </span>
          <button
            type="button"
            onClick={() => onResolveAllReview('BLACK_WHITE')}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 font-semibold text-white hover:bg-slate-900"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {t.approveReviewAsBw}
          </button>
          <button
            type="button"
            onClick={() => onResolveAllReview('COLOR')}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 font-semibold text-white hover:bg-rose-700"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {t.approveReviewAsColor}
          </button>
        </div>
      )}

      {/* Virtualized Scroll Viewport */}
      <div
        ref={parentRef}
        className="mt-4 h-[560px] overflow-y-auto pr-1"
      >
        <div
          style={{
            height: `${rowVirtualizer.getTotalSize()}px`,
            width: '100%',
            position: 'relative',
          }}
        >
          {rowVirtualizer.getVirtualItems().map((virtualRow) => {
            const rowItems = rows[virtualRow.index];
            return (
              <div
                key={virtualRow.key}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  transform: `translateY(${virtualRow.start}px)`,
                }}
                className="grid grid-cols-2 gap-3 pb-3 sm:grid-cols-3 lg:grid-cols-4"
              >
                {rowItems.map((page) => {
                  const isColor = page.classification === 'COLOR';
                  const isReview = page.classification === 'NEEDS_REVIEW';
                  const badgeStyle = isColor
                    ? 'bg-rose-100 text-rose-800 border-rose-200'
                    : isReview
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : 'bg-slate-200 text-slate-800 border-slate-300';

                  return (
                    <div
                      key={page.pageNumber}
                      className={`group flex flex-col justify-between rounded-xl border p-2.5 transition duration-150 hover:shadow-sm ${
                        isReview
                          ? 'border-amber-300 bg-amber-50/40 ring-1 ring-amber-200'
                          : isColor
                            ? 'border-rose-200 bg-rose-50/20'
                            : 'border-slate-200 bg-slate-50/40'
                      }`}
                    >
                      <div>
                        <div className="mb-2 flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-slate-700">
                            #{page.pageNumber}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeStyle}`}
                          >
                            {t.classifications[page.classification]}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => onInspectPage(page)}
                          className="relative flex h-40 w-full cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white"
                        >
                          {page.thumbnailUrl ? (
                            <img
                              src={page.thumbnailUrl}
                              alt={`Page ${page.pageNumber}`}
                              loading="lazy"
                              className="h-full w-auto object-contain transition duration-200 group-hover:scale-[1.03]"
                            />
                          ) : (
                            <span className="text-xs text-slate-400">
                              Page {page.pageNumber}
                            </span>
                          )}
                          <span className="absolute right-1.5 bottom-1.5 rounded-md bg-slate-900/75 p-1 text-white opacity-0 transition group-hover:opacity-100">
                            <Eye className="h-3.5 w-3.5" />
                          </span>
                        </button>
                      </div>

                      <div className="mt-2 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>{Math.round(page.confidence * 100)}% conf</span>
                          <span>{page.metrics.effectiveColorRatio.toFixed(2)}%</span>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onSetPageClass(page.pageNumber, 'BLACK_WHITE')
                            }
                            className={`flex cursor-pointer items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-semibold transition ${
                              page.classification === 'BLACK_WHITE'
                                ? 'bg-slate-900 text-white'
                                : 'bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            <Printer className="h-3 w-3" />
                            B&amp;W
                          </button>
                          <button
                            type="button"
                            onClick={() => onSetPageClass(page.pageNumber, 'COLOR')}
                            className={`flex cursor-pointer items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-semibold transition ${
                              page.classification === 'COLOR'
                                ? 'bg-rose-600 text-white'
                                : 'bg-white text-rose-700 ring-1 ring-rose-300 hover:bg-rose-50'
                            }`}
                          >
                            <Palette className="h-3 w-3" />
                            Color
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
