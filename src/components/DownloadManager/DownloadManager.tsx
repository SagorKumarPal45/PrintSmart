import React, { useState } from 'react';
import {
  Archive,
  Download,
  FileText,
  Loader2,
  Palette,
  Printer,
} from 'lucide-react';
import type { CostSummary, Language, PageAnalysisResult } from '../../types';
import { getTranslation } from '../../i18n/translations';
import type {
  ExportWorkerError,
  ExportWorkerRequest,
  ExportWorkerResponse,
} from '../../workers/pdfExport.worker';

interface DownloadManagerProps {
  file: File;
  pages: PageAnalysisResult[];
  cost: CostSummary;
  language: Language;
}

function triggerBlobDownload(bytes: ArrayBuffer, filename: string, mime: string) {
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const DownloadManager: React.FC<DownloadManagerProps> = ({
  file,
  pages,
  cost,
  language,
}) => {
  const t = getTranslation(language);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const runWorkerExport = async (
    target: 'bw' | 'color' | 'report' | 'zip'
  ) => {
    setExporting(true);
    setExportError(null);

    const worker = new Worker(
      new URL('../../workers/pdfExport.worker.ts', import.meta.url),
      { type: 'module' }
    );

    try {
      const sourceBuffer = await file.arrayBuffer();
      const cleanPages = pages.map((p) => ({ ...p, thumbnailUrl: null }));

      const result = await new Promise<ExportWorkerResponse>((resolve, reject) => {
        worker.onmessage = (
          ev: MessageEvent<ExportWorkerResponse | ExportWorkerError>
        ) => {
          if (ev.data.type === 'EXPORT_READY') {
            resolve(ev.data);
          } else {
            reject(new Error(ev.data.message));
          }
        };
        worker.onerror = (e) => reject(new Error(e.message || 'Export failed'));

        const req: ExportWorkerRequest = {
          type: 'BUILD_EXPORT',
          sourceBuffer,
          documentName: file.name,
          pages: cleanPages,
          cost,
          includeZip: target === 'zip',
        };
        worker.postMessage(req, [sourceBuffer]);
      });

      const base = file.name.replace(/\.pdf$/i, '');

      if (target === 'bw' && result.bwBuffer) {
        triggerBlobDownload(result.bwBuffer, `${base}_BW.pdf`, 'application/pdf');
      } else if (target === 'color' && result.colorBuffer) {
        triggerBlobDownload(
          result.colorBuffer,
          `${base}_Color.pdf`,
          'application/pdf'
        );
      } else if (target === 'report') {
        triggerBlobDownload(
          result.reportBuffer,
          `${base}_Printing_Report.pdf`,
          'application/pdf'
        );
      } else if (target === 'zip' && result.zipBuffer) {
        triggerBlobDownload(
          result.zipBuffer,
          `${base}_PrintSmart.zip`,
          'application/zip'
        );
      }
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export error');
    } finally {
      worker.terminate();
      setExporting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
        <Download className="h-4 w-4 text-[#083b6e]" />
        <h3>{t.downloadTitle}</h3>
      </div>

      {exporting && (
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-sky-50 px-3.5 py-2 text-xs font-medium text-[#083b6e]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{t.exporting}</span>
        </div>
      )}

      {exportError && (
        <p className="mt-3 text-xs font-medium text-rose-600">{exportError}</p>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          disabled={exporting || cost.bwPages === 0}
          onClick={() => runWorkerExport('bw')}
          className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Printer className="h-4 w-4 shrink-0" />
          <span className="truncate">
            {cost.bwPages === 0 ? t.noBwPages : t.downloadBw}
          </span>
        </button>

        <button
          type="button"
          disabled={exporting || cost.colorPages + cost.needsReviewPages === 0}
          onClick={() => runWorkerExport('color')}
          className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Palette className="h-4 w-4 shrink-0" />
          <span className="truncate">
            {cost.colorPages + cost.needsReviewPages === 0
              ? t.noColorPages
              : t.downloadColor}
          </span>
        </button>

        <button
          type="button"
          disabled={exporting}
          onClick={() => runWorkerExport('report')}
          className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-40"
        >
          <FileText className="h-4 w-4 shrink-0 text-[#083b6e]" />
          <span className="truncate">{t.downloadReport}</span>
        </button>

        <button
          type="button"
          disabled={exporting}
          onClick={() => runWorkerExport('zip')}
          className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#15732a] px-4 py-3 text-xs font-semibold text-white transition hover:bg-[#115e22] disabled:opacity-40"
        >
          <Archive className="h-4 w-4 shrink-0" />
          <span className="truncate">{t.downloadZip}</span>
        </button>
      </div>
    </div>
  );
};
