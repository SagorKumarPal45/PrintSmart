import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { applyRecurringLogoPass } from '../algorithms/confidenceScoring';
import { inspectPdfOperators } from './colorDetector';
import type { AnalysisConfig, PageAnalysisResult } from '../types';
import type {
  WorkerAnalyzeRequest,
  WorkerAnalyzeResponse,
} from '../workers/workerMessages';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface AnalysisProgress {
  currentPage: number;
  totalPages: number;
  elapsedMs: number;
}

export interface PdfAnalysisRunResult {
  pages: PageAnalysisResult[];
  totalPages: number;
  processingTimeMs: number;
  cancelled: boolean;
}

function getAdaptiveMaxDimension(requested: number): number {
  const nav = navigator as Navigator & { deviceMemory?: number };
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4) {
    return Math.min(requested, 760);
  }
  return requested;
}

async function canvasToThumbnailUrl(
  srcCanvas: HTMLCanvasElement,
  thumbCanvas: HTMLCanvasElement,
  thumbCtx: CanvasRenderingContext2D
): Promise<string | null> {
  const targetWidth = 180;
  const scale = targetWidth / Math.max(1, srcCanvas.width);
  const targetHeight = Math.max(1, Math.round(srcCanvas.height * scale));

  thumbCanvas.width = targetWidth;
  thumbCanvas.height = targetHeight;
  thumbCtx.clearRect(0, 0, targetWidth, targetHeight);
  thumbCtx.drawImage(srcCanvas, 0, 0, targetWidth, targetHeight);

  return await new Promise<string | null>((resolve) => {
    thumbCanvas.toBlob(
      (blob) => {
        if (!blob) {
          resolve(null);
          return;
        }
        resolve(URL.createObjectURL(blob));
      },
      'image/webp',
      0.72
    );
  });
}

function analyzeFrameInWorker(
  worker: Worker,
  request: WorkerAnalyzeRequest
): Promise<WorkerAnalyzeResponse> {
  return new Promise((resolve, reject) => {
    const onMessage = (ev: MessageEvent<WorkerAnalyzeResponse>) => {
      if (ev.data?.type === 'ANALYZE_RESULT' && ev.data.pageNumber === request.pageNumber) {
        cleanup();
        resolve(ev.data);
      }
    };
    const onError = (err: ErrorEvent) => {
      cleanup();
      reject(new Error(err.message || 'Worker analysis error'));
    };
    const cleanup = () => {
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
    };
    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);
    // Transfer the ArrayBuffer zero-copy to the worker
    worker.postMessage(request, [request.rgbaBuffer]);
  });
}

/**
 * Sequentially renders and analyzes every PDF page using a single reusable canvas
 * and a dedicated Web Worker, freeing page resources immediately after each step.
 */
export async function analyzePdfFile(
  file: File,
  config: AnalysisConfig,
  onProgress: (progress: AnalysisProgress) => void,
  signal: AbortSignal
): Promise<PdfAnalysisRunResult> {
  const startTime = performance.now();
  const maxDim = getAdaptiveMaxDimension(config.maxAnalysisDimension);

  const fileBytes = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({
    data: fileBytes,
    disableAutoFetch: true,
    disableStream: false,
  });

  const pdfDoc = await loadingTask.promise;
  const totalPages = pdfDoc.numPages;

  const analysisCanvas = document.createElement('canvas');
  const analysisCtx = analysisCanvas.getContext('2d', {
    willReadFrequently: true,
  });
  const thumbCanvas = document.createElement('canvas');
  const thumbCtx = thumbCanvas.getContext('2d');

  if (!analysisCtx || !thumbCtx) {
    await pdfDoc.destroy();
    throw new Error('2D Canvas context unavailable in this browser.');
  }

  const cvWorker = new Worker(
    new URL('../workers/pageAnalysis.worker.ts', import.meta.url),
    { type: 'module' }
  );

  const results: PageAnalysisResult[] = [];
  let cancelled = false;

  try {
    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber++) {
      if (signal.aborted) {
        cancelled = true;
        break;
      }

      const page = await pdfDoc.getPage(pageNumber);
      try {
        const baseViewport = page.getViewport({ scale: 1.0 });
        const longEdge = Math.max(baseViewport.width, baseViewport.height);
        const scale = Math.min(1.5, maxDim / Math.max(1, longEdge));
        const viewport = page.getViewport({ scale });

        const widthPx = Math.max(1, Math.floor(viewport.width));
        const heightPx = Math.max(1, Math.floor(viewport.height));

        analysisCanvas.width = widthPx;
        analysisCanvas.height = heightPx;
        analysisCtx.fillStyle = '#ffffff';
        analysisCtx.fillRect(0, 0, widthPx, heightPx);

        // Run render + operator inspection
        let operatorPrecheck;
        try {
          const opList = await page.getOperatorList();
          operatorPrecheck = inspectPdfOperators(
            opList.fnArray,
            opList.argsArray,
            pdfjsLib.OPS as unknown as Record<string, number>
          );
        } catch {
          operatorPrecheck = undefined;
        }

        await page.render({
          canvasContext: analysisCtx,
          viewport,
        }).promise;

        const thumbnailUrl = await canvasToThumbnailUrl(
          analysisCanvas,
          thumbCanvas,
          thumbCtx
        );

        const imageData = analysisCtx.getImageData(0, 0, widthPx, heightPx);
        const workerRes = await analyzeFrameInWorker(cvWorker, {
          type: 'ANALYZE_FRAME',
          pageNumber,
          widthPt: baseViewport.width,
          heightPt: baseViewport.height,
          rotation: page.rotate || 0,
          widthPx,
          heightPx,
          rgbaBuffer: imageData.data.buffer,
          config,
          operatorPrecheck,
        });

        results.push({
          ...workerRes.result,
          thumbnailUrl,
        });
      } catch {
        // Resilient fallback: never fail whole thesis on a single corrupted/complex page
        results.push({
          pageNumber,
          widthPt: 595,
          heightPt: 842,
          rotation: 0,
          autoClassification: 'NEEDS_REVIEW',
          classification: 'NEEDS_REVIEW',
          manualOverride: false,
          confidence: 0.25,
          reasonCode: 'RENDER_FALLBACK_REVIEW',
          isRecurringLogoOnly: false,
          thumbnailUrl: null,
          metrics: {
            totalPixels: 0,
            meaningfulColorPixels: 0,
            vividColorPixels: 0,
            colorPixelRatio: 0,
            effectiveColorRatio: 0,
            activeHueBins: 0,
            regionCount: 0,
            largestCentralSpan: 0,
            hasMarginLogoCandidate: false,
            marginLogoBbox: null,
            backgroundPaperCastDetected: false,
            colorScore: 0.4,
          },
        });
      } finally {
        page.cleanup();
      }

      onProgress({
        currentPage: pageNumber,
        totalPages,
        elapsedMs: Math.round(performance.now() - startTime),
      });

      // Yield briefly to keep UI responsive on dual-core devices
      if (pageNumber % 4 === 0) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }
  } finally {
    cvWorker.terminate();
    analysisCanvas.width = 0;
    analysisCanvas.height = 0;
    thumbCanvas.width = 0;
    thumbCanvas.height = 0;
    await pdfDoc.destroy();
  }

  const finalPages = applyRecurringLogoPass(results, config.ignoreMarginLogos);
  return {
    pages: finalPages,
    totalPages,
    processingTimeMs: Math.round(performance.now() - startTime),
    cancelled,
  };
}

/**
 * Renders a single page on demand at crisp inspection resolution for the preview modal.
 */
export async function renderHighResPagePreview(
  file: File,
  pageNumber: number,
  canvas: HTMLCanvasElement
): Promise<void> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
  try {
    const page = await doc.getPage(pageNumber);
    try {
      const base = page.getViewport({ scale: 1.0 });
      const maxEdge = 1100;
      const scale = Math.min(2.0, maxEdge / Math.max(base.width, base.height));
      const viewport = page.getViewport({ scale });
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport }).promise;
    } finally {
      page.cleanup();
    }
  } finally {
    await doc.destroy();
  }
}
