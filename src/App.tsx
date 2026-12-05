import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FilePlus2,
  Globe,
  Loader2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  Language,
  PageAnalysisResult,
  PageClassification,
  SensitivityPreset,
} from './types';
import { formatTemplate, getTranslation } from './i18n/translations';
import { analyzePdfFile, type AnalysisProgress } from './services/pdfRenderer';
import { calculatePrintingCost } from './services/costCalculator';
import {
  checkApiHealth,
  fetchSettings,
  saveSettings,
} from './services/apiClient';
import { FileUploader } from './components/FileUploader/FileUploader';
import { AnalysisDashboard } from './components/AnalysisDashboard/AnalysisDashboard';
import { NeedsReviewPanel } from './components/NeedsReviewPanel/NeedsReviewPanel';
import { CostCalculator } from './components/CostCalculator/CostCalculator';
import { PageGrid, type FilterMode } from './components/PageGrid/PageGrid';
import { PagePreviewModal } from './components/PagePreview/PagePreviewModal';
import { DownloadManager } from './components/DownloadManager/DownloadManager';
import { Footer } from './components/Footer/Footer';

export default function App() {
  const [language, setLanguage] = useState<Language>('en');
  const [sensitivityPreset, setSensitivityPreset] =
    useState<SensitivityPreset>('balanced');
  const [ignoreMarginLogos, setIgnoreMarginLogos] = useState(true);
  const [bwPrice, setBwPrice] = useState(2);
  const [colorPrice, setColorPrice] = useState(5);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState<AnalysisProgress | null>(null);
  const [processingMs, setProcessingMs] = useState(0);
  const [pages, setPages] = useState<PageAnalysisResult[]>([]);
  const [gridFilter, setGridFilter] = useState<FilterMode>('ALL');
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [inspectingPageNumber, setInspectingPageNumber] = useState<number | null>(
    null
  );

  // Optional local settings sync state
  const [dbOnline, setDbOnline] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const t = getTranslation(language);

  // Probe optional local settings endpoint on startup
  useEffect(() => {
    let active = true;
    (async () => {
      const health = await checkApiHealth();
      if (!active || !health?.ok) return;
      setDbOnline(true);

      const remoteSettings = await fetchSettings();
      if (active && remoteSettings) {
        setBwPrice(remoteSettings.bw_price_bdt);
        setColorPrice(remoteSettings.color_price_bdt);
        setLanguage(remoteSettings.language);
        setSensitivityPreset(remoteSettings.sensitivity_preset);
        setIgnoreMarginLogos(remoteSettings.ignore_margin_logos);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Revoke thumbnail object URLs cleanly whenever pages are replaced or unmounted
  const revokeThumbnails = useCallback((items: PageAnalysisResult[]) => {
    for (const item of items) {
      if (item.thumbnailUrl) {
        URL.revokeObjectURL(item.thumbnailUrl);
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      revokeThumbnails(pages);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persistSettingsIfOnline = (
    partial: Parameters<typeof saveSettings>[0]
  ) => {
    if (dbOnline) {
      void saveSettings(partial);
    }
  };

  const handleSelectFile = async (file: File) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    revokeThumbnails(pages);
    setPages([]);
    setGridFilter('ALL');
    setSelectedFile(file);
    setAnalyzing(true);
    setAnalysisError(null);
    setProgress({ currentPage: 0, totalPages: 0, elapsedMs: 0 });

    try {
      const result = await analyzePdfFile(
        file,
        {
          sensitivityPreset,
          ignoreMarginLogos,
          maxAnalysisDimension: 960,
        },
        (prog) => setProgress(prog),
        controller.signal
      );

      if (result.cancelled) {
        revokeThumbnails(result.pages);
        setSelectedFile(null);
        setPages([]);
      } else {
        setPages(result.pages);
        setProcessingMs(result.processingTimeMs);
      }
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Unable to process this PDF.'
      );
      setSelectedFile(null);
    } finally {
      setAnalyzing(false);
      setProgress(null);
    }
  };

  const handleCancelAnalysis = () => {
    abortRef.current?.abort();
  };

  const handleResetDocument = () => {
    abortRef.current?.abort();
    revokeThumbnails(pages);
    setPages([]);
    setGridFilter('ALL');
    setSelectedFile(null);
    setInspectingPageNumber(null);
    setAnalysisError(null);
  };

  const handleSetPageClass = (pageNumber: number, next: PageClassification) => {
    setPages((prev) =>
      prev.map((p) =>
        p.pageNumber === pageNumber
          ? {
              ...p,
              classification: next,
              manualOverride: next !== p.autoClassification,
            }
          : p
      )
    );
  };

  const handleBulkSetClass = (
    pageNumbers: number[],
    next: PageClassification
  ) => {
    const set = new Set(pageNumbers);
    setPages((prev) =>
      prev.map((p) =>
        set.has(p.pageNumber)
          ? {
              ...p,
              classification: next,
              manualOverride: next !== p.autoClassification,
            }
          : p
      )
    );
  };

  const handleResolveAllReview = (next: 'BLACK_WHITE' | 'COLOR') => {
    setPages((prev) =>
      prev.map((p) =>
        p.classification === 'NEEDS_REVIEW'
          ? {
              ...p,
              classification: next,
              manualOverride: true,
            }
          : p
      )
    );
  };

  const handleResetAuto = () => {
    setPages((prev) =>
      prev.map((p) => ({
        ...p,
        classification: p.autoClassification,
        manualOverride: false,
      }))
    );
  };

  const handleQuickFilter = (mode: FilterMode) => {
    setGridFilter(mode);
    document
      .getElementById('page-grid-section')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const costSummary = useMemo(
    () => calculatePrintingCost(pages, bwPrice, colorPrice),
    [pages, bwPrice, colorPrice]
  );

  const inspectingPage = useMemo(
    () => pages.find((p) => p.pageNumber === inspectingPageNumber) ?? null,
    [pages, inspectingPageNumber]
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#07192d]/95 shadow-sm backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <button
            type="button"
            onClick={handleResetDocument}
            className="inline-flex cursor-pointer items-center rounded-xl bg-white px-2.5 py-1 shadow-xs transition hover:opacity-95 focus:outline-none"
            title={t.brand}
          >
            <img
              src="/logo.png"
              alt="PrintSmart — Smart Printing. Less Cost. Zero Hassle."
              className="h-9 w-auto object-contain sm:h-10"
            />
          </button>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-950/60 px-3 py-1 text-xs font-medium text-emerald-300 md:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              {t.privacyBadge}
            </span>

            {pages.length > 0 && !analyzing && (
              <button
                type="button"
                onClick={handleResetDocument}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-1.5 text-xs font-semibold text-slate-100 transition hover:border-emerald-500/60 hover:text-emerald-300"
              >
                <FilePlus2 className="h-3.5 w-3.5 text-emerald-400" />
                {t.newFile}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                const next: Language = language === 'en' ? 'bn' : 'en';
                setLanguage(next);
                persistSettingsIfOnline({ language: next });
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-1.5 text-xs font-bold text-slate-100 transition hover:border-emerald-500/60 hover:text-emerald-300"
            >
              <Globe className="h-3.5 w-3.5 text-emerald-400" />
              {language === 'en' ? 'বাংলা' : 'English'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {analysisError && (
          <div className="animate-fade-slide mx-auto flex max-w-3xl items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <XCircle className="h-4 w-4 shrink-0" />
            <span>{analysisError}</span>
          </div>
        )}

        {/* Analyzing Progress View */}
        {analyzing && (
          <div className="animate-fade-slide mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-[#083b6e]" />
            <h2 className="mt-4 text-lg font-bold text-slate-900">
              {t.analyzing}
            </h2>
            {progress && progress.totalPages > 0 && (
              <>
                <p className="mt-1 text-sm text-slate-600">
                  {formatTemplate(t.pageOf, {
                    current: progress.currentPage,
                    total: progress.totalPages,
                  })}
                </p>
                <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#083b6e] to-[#15732a] transition-all duration-150"
                    style={{
                      width: `${Math.round(
                        (progress.currentPage / progress.totalPages) * 100
                      )}%`,
                    }}
                  />
                </div>
              </>
            )}
            <button
              type="button"
              onClick={handleCancelAnalysis}
              className="mt-5 cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              {t.cancel}
            </button>
          </div>
        )}

        {/* Upload State */}
        {!analyzing && pages.length === 0 && (
          <FileUploader
            language={language}
            sensitivityPreset={sensitivityPreset}
            ignoreMarginLogos={ignoreMarginLogos}
            onChangePreset={(preset) => {
              setSensitivityPreset(preset);
              persistSettingsIfOnline({ sensitivity_preset: preset });
            }}
            onToggleIgnoreLogos={(val) => {
              setIgnoreMarginLogos(val);
              persistSettingsIfOnline({ ignore_margin_logos: val });
            }}
            onSelectFile={handleSelectFile}
          />
        )}

        {/* Results Dashboard */}
        {!analyzing && pages.length > 0 && selectedFile && (
          <div className="space-y-6">
            <AnalysisDashboard
              language={language}
              cost={costSummary}
              fileName={selectedFile.name}
              processingMs={processingMs}
              onQuickFilter={handleQuickFilter}
            />

            {/* Flagged pages appear FIRST right below summary so users verify them immediately */}
            <NeedsReviewPanel
              pages={pages}
              language={language}
              bwPrice={bwPrice}
              colorPrice={colorPrice}
              onSetPageClass={handleSetPageClass}
              onResolveAllReview={handleResolveAllReview}
              onInspectPage={(p) => setInspectingPageNumber(p.pageNumber)}
            />

            <DownloadManager
              file={selectedFile}
              pages={pages}
              cost={costSummary}
              language={language}
            />

            <CostCalculator
              language={language}
              bwPrice={bwPrice}
              colorPrice={colorPrice}
              cost={costSummary}
              onChangeBwPrice={(val) => {
                setBwPrice(val);
                persistSettingsIfOnline({ bw_price_bdt: val });
              }}
              onChangeColorPrice={(val) => {
                setColorPrice(val);
                persistSettingsIfOnline({ color_price_bdt: val });
              }}
            />

            <PageGrid
              pages={pages}
              language={language}
              filter={gridFilter}
              onChangeFilter={setGridFilter}
              onSetPageClass={handleSetPageClass}
              onBulkSetClass={handleBulkSetClass}
              onResolveAllReview={handleResolveAllReview}
              onResetAuto={handleResetAuto}
              onInspectPage={(p) => setInspectingPageNumber(p.pageNumber)}
            />
          </div>
        )}
      </main>

      <Footer language={language} />

      {selectedFile && inspectingPage && (
        <PagePreviewModal
          file={selectedFile}
          page={inspectingPage}
          pages={pages}
          language={language}
          onSetClassification={handleSetPageClass}
          onSelectPageNumber={(num) => setInspectingPageNumber(num)}
          onClose={() => setInspectingPageNumber(null)}
        />
      )}
    </div>
  );
}
