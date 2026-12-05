import { buildExportBundle } from '../services/pdfSplitter';
import type { CostSummary, PageAnalysisResult } from '../types';

export interface ExportWorkerRequest {
  type: 'BUILD_EXPORT';
  sourceBuffer: ArrayBuffer;
  documentName: string;
  pages: PageAnalysisResult[];
  cost: CostSummary;
  includeZip: boolean;
}

export interface ExportWorkerResponse {
  type: 'EXPORT_READY';
  bwBuffer: ArrayBuffer | null;
  colorBuffer: ArrayBuffer | null;
  reportBuffer: ArrayBuffer;
  zipBuffer: ArrayBuffer | null;
}

export interface ExportWorkerError {
  type: 'EXPORT_ERROR';
  message: string;
}

self.onmessage = async (event: MessageEvent<ExportWorkerRequest>) => {
  const msg = event.data;
  if (msg.type !== 'BUILD_EXPORT') return;

  try {
    const sourceBytes = new Uint8Array(msg.sourceBuffer);
    // Strip thumbnailUrl before passing if any, though already serializable
    const result = await buildExportBundle(
      sourceBytes,
      msg.documentName,
      msg.pages,
      msg.cost,
      msg.includeZip
    );

    const transfer: ArrayBuffer[] = [result.reportBytes.buffer as ArrayBuffer];
    const bwBuffer = result.bwBytes ? (result.bwBytes.buffer as ArrayBuffer) : null;
    const colorBuffer = result.colorBytes
      ? (result.colorBytes.buffer as ArrayBuffer)
      : null;
    const zipBuffer = result.zipBytes
      ? (result.zipBytes.buffer as ArrayBuffer)
      : null;

    if (bwBuffer) transfer.push(bwBuffer);
    if (colorBuffer) transfer.push(colorBuffer);
    if (zipBuffer) transfer.push(zipBuffer);

    const response: ExportWorkerResponse = {
      type: 'EXPORT_READY',
      bwBuffer,
      colorBuffer,
      reportBuffer: result.reportBytes.buffer as ArrayBuffer,
      zipBuffer,
    };

    self.postMessage(response, { transfer });
  } catch (err) {
    const errorMsg: ExportWorkerError = {
      type: 'EXPORT_ERROR',
      message: err instanceof Error ? err.message : 'PDF export failed',
    };
    self.postMessage(errorMsg);
  }
};
