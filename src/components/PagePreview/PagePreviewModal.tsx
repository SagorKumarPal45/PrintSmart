import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Palette,
  Printer,
  X,
} from 'lucide-react';
import type { Language, PageAnalysisResult, PageClassification } from '../../types';
import { formatTemplate, getTranslation } from '../../i18n/translations';
import { renderHighResPagePreview } from '../../services/pdfRenderer';

interface PagePreviewModalProps {
  file: File;
  page: PageAnalysisResult;
  pages: PageAnalysisResult[];
  language: Language;
  onSetClassification: (pageNumber: number, next: PageClassification) => void;
  onSelectPageNumber: (pageNumber: number) => void;
  onClose: () => void;
}

export const PagePreviewModal: React.FC<PagePreviewModalProps> = ({
  file,
  page,
  pages,
  language,
  onSetClassification,
  onSelectPageNumber,
  onClose,
}) => {
  const t = getTranslation(language);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rendering, setRendering] = useState(true);

  const totalPages = pages.length;
  const nextReview = pages.find(
    (p) => p.classification === 'NEEDS_REVIEW' && p.pageNumber !== page.pageNumber
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let active = true;
    setRendering(true);
    renderHighResPagePreview(file, page.pageNumber, canvas)
      .catch(() => undefined)
      .finally(() => {
        if (active) setRendering(false);
      });
    return () => {
      active = false;
    };
  }, [file, page.pageNumber]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && page.pageNumber > 1) {
        onSelectPageNumber(page.pageNumber - 1);
      } else if (e.key === 'ArrowRight' && page.pageNumber < totalPages) {
        onSelectPageNumber(page.pageNumber + 1);
      } else if (e.key === 'b' || e.key === 'B') {
        onSetClassification(page.pageNumber, 'BLACK_WHITE');
      } else if (e.key === 'c' || e.key === 'C') {
        onSetClassification(page.pageNumber, 'COLOR');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [page.pageNumber, totalPages, onClose, onSelectPageNumber, onSetClassification]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs transition-opacity"
      onClick={onClose}
    >
      <div
        className="animate-fade-slide flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {formatTemplate(t.previewTitle, { page: page.pageNumber })}
              <span className="ml-2 text-xs font-medium text-slate-500">
                / {totalPages}
              </span>
            </h3>
            <p className="text-xs text-slate-500">{t.reasons[page.reasonCode]}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page.pageNumber <= 1}
              onClick={() => onSelectPageNumber(page.pageNumber - 1)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              {t.prevPage}
            </button>
            <button
              type="button"
              disabled={page.pageNumber >= totalPages}
              onClick={() => onSelectPageNumber(page.pageNumber + 1)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t.nextPage}
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-5 md:grid-cols-[1fr_270px]">
          <div className="relative flex items-center justify-center overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-3">
            {rendering && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-100/75">
                <Loader2 className="h-7 w-7 animate-spin text-[#083b6e]" />
              </div>
            )}
            <canvas
              ref={canvasRef}
              className="max-h-[68vh] w-auto rounded bg-white shadow"
            />
          </div>

          <div className="flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">{t.confidence}</span>
                  <strong className="text-slate-900">
                    {Math.round(page.confidence * 100)}%
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t.colorRatio}</span>
                  <strong className="text-slate-900">
                    {page.metrics.effectiveColorRatio.toFixed(2)}%
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Regions / Hues</span>
                  <strong className="text-slate-900">
                    {page.metrics.regionCount} / {page.metrics.activeHueBins}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Dimensions</span>
                  <strong className="text-slate-900">
                    {Math.round(page.widthPt)}×{Math.round(page.heightPt)} pt
                  </strong>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => onSetClassification(page.pageNumber, 'BLACK_WHITE')}
                  className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                    page.classification === 'BLACK_WHITE'
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <Printer className="h-4 w-4" />
                  {t.toggleBw}
                </button>

                <button
                  type="button"
                  onClick={() => onSetClassification(page.pageNumber, 'COLOR')}
                  className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                    page.classification === 'COLOR'
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'border border-rose-300 bg-white text-rose-700 hover:bg-rose-50'
                  }`}
                >
                  <Palette className="h-4 w-4" />
                  {t.toggleColor}
                </button>

                {nextReview && (
                  <button
                    type="button"
                    onClick={() => onSelectPageNumber(nextReview.pageNumber)}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                    {t.nextReviewPage} (#{nextReview.pageNumber})
                  </button>
                )}
              </div>
            </div>

            <p className="text-[11px] leading-relaxed text-slate-400">
              {t.shortcutsHint}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
