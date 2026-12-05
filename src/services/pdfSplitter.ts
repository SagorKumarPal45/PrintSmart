import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { zipSync } from 'fflate';
import type { CostSummary, PageAnalysisResult } from '../types';
import { formatPageRanges } from '../utils/pageRanges';

export interface SplitPdfResult {
  bwBytes: Uint8Array | null;
  colorBytes: Uint8Array | null;
  reportBytes: Uint8Array;
  zipBytes?: Uint8Array;
}

/**
 * Extracts a subset of 1-based pages from sourceBytes into a new PDFDocument
 * without rasterizing vectors, fonts, or images, preserving page dimensions
 * and orientation.
 */
export async function extractPagesLossless(
  sourceBytes: Uint8Array,
  oneBasedPageNumbers: number[]
): Promise<Uint8Array | null> {
  if (oneBasedPageNumbers.length === 0) return null;

  const sortedZeroBased = [...oneBasedPageNumbers]
    .sort((a, b) => a - b)
    .map((p) => p - 1);

  const srcDoc = await PDFDocument.load(sourceBytes, {
    ignoreEncryption: true,
    updateMetadata: false,
  });

  const outDoc = await PDFDocument.create();
  const copiedPages = await outDoc.copyPages(srcDoc, sortedZeroBased);
  for (const page of copiedPages) {
    outDoc.addPage(page);
  }

  return await outDoc.save({ useObjectStreams: true });
}

/**
 * Generates Printing_Report.pdf summarizing page classifications, page ranges,
 * and estimated printing cost savings. Uses standard ASCII-safe PDF text
 * ("BDT") to ensure crisp rendering across all PDF viewers without external font fetches.
 */
export async function generatePrintingReportPdf(
  documentName: string,
  pages: PageAnalysisResult[],
  cost: CostSummary
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const bwPageNums = pages
    .filter((p) => p.classification === 'BLACK_WHITE')
    .map((p) => p.pageNumber);
  const colorPageNums = pages
    .filter((p) => p.classification !== 'BLACK_WHITE')
    .map((p) => p.pageNumber);

  const pageWidth = 595.28; // A4 pt
  const pageHeight = 841.89;
  const margin = 48;

  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const drawText = (
    text: string,
    x: number,
    yPos: number,
    size = 10,
    bold = false,
    color = rgb(0.12, 0.16, 0.23)
  ) => {
    // Strip non-WinAnsi chars safely for Helvetica so pdf-lib never throws
    const safeText = text.replace(/[^\x20-\x7E]/g, '?');
    page.drawText(safeText, {
      x,
      y: yPos,
      size,
      font: bold ? fontBold : fontRegular,
      color,
    });
  };

  // Header Banner
  drawText('PrintSmart - Optimization Report', margin, y, 18, true, rgb(0.06, 0.46, 0.43));
  y -= 18;
  drawText('Smart Printing. Less Cost. Zero Hassle.', margin, y, 10, false, rgb(0.39, 0.45, 0.55));
  y -= 24;

  const safeName = documentName.replace(/[^\x20-\x7E]/g, '_');
  drawText(`Document: ${safeName}`, margin, y, 10, true);
  y -= 15;
  drawText(`Generated: ${new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC`, margin, y, 9);
  y -= 24;

  // Summary Box
  drawText('1. Page & Cost Summary (Estimates)', margin, y, 12, true, rgb(0.06, 0.46, 0.43));
  y -= 18;

  const summaryLines = [
    `Total Pages: ${cost.totalPages}`,
    `Black & White Pages: ${cost.bwPages}`,
    `Color Pages (incl. unreviewed): ${cost.colorPages + cost.needsReviewPages}`,
    `Configured Rates: B&W = BDT ${cost.bwPrice.toFixed(2)}/page | Color = BDT ${cost.colorPrice.toFixed(2)}/page`,
    `Estimated Original Cost (All Color): BDT ${cost.originalCost.toFixed(2)}`,
    `Estimated Optimized Cost: BDT ${cost.optimizedCost.toFixed(2)}`,
    `Estimated Savings: BDT ${cost.estimatedSavings.toFixed(2)} (${cost.savingsPercentage.toFixed(1)}%)`,
  ];

  for (const line of summaryLines) {
    drawText(line, margin + 8, y, 10, false);
    y -= 15;
  }
  y -= 12;

  // Page Ranges
  drawText('2. Print Shop Page Ranges', margin, y, 12, true, rgb(0.06, 0.46, 0.43));
  y -= 16;

  const wrapLines = (prefix: string, content: string, maxChars = 78): string[] => {
    const full = `${prefix}: ${content}`;
    const out: string[] = [];
    let rest = full;
    while (rest.length > maxChars) {
      let cut = rest.lastIndexOf(',', maxChars);
      if (cut <= 0) cut = maxChars;
      else cut += 1;
      out.push(rest.slice(0, cut).trim());
      rest = '  ' + rest.slice(cut).trim();
    }
    if (rest.trim()) out.push(rest);
    return out;
  };

  for (const l of wrapLines('B&W Pages (Original_BW.pdf)', formatPageRanges(bwPageNums))) {
    drawText(l, margin + 8, y, 9.5);
    y -= 14;
    if (y < margin + 40) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  }
  y -= 6;
  for (const l of wrapLines('Color Pages (Original_Color.pdf)', formatPageRanges(colorPageNums))) {
    drawText(l, margin + 8, y, 9.5);
    y -= 14;
    if (y < margin + 40) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  }
  y -= 16;

  // Per-Page Breakdown Table
  if (y < margin + 60) {
    page = doc.addPage([pageWidth, pageHeight]);
    y = pageHeight - margin;
  }
  drawText('3. Page-by-Page Classification Log', margin, y, 12, true, rgb(0.06, 0.46, 0.43));
  y -= 18;
  drawText('Page     Class          Confidence   Color %    Source', margin, y, 9, true);
  y -= 12;

  for (const p of pages) {
    if (y < margin + 20) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
      drawText('Page     Class          Confidence   Color %    Source', margin, y, 9, true);
      y -= 12;
    }
    const cls = p.classification.padEnd(14, ' ');
    const conf = `${Math.round(p.confidence * 100)}%`.padEnd(12, ' ');
    const ratio = `${p.metrics.effectiveColorRatio.toFixed(2)}%`.padEnd(10, ' ');
    const src = p.manualOverride ? 'Manual' : 'Auto CV';
    const row = `${String(p.pageNumber).padEnd(8, ' ')} ${cls} ${conf} ${ratio} ${src}`;
    drawText(row, margin, y, 8.5);
    y -= 12;
  }

  return await doc.save({ useObjectStreams: true });
}

/**
 * Generates all export artifacts sequentially to keep peak memory low on 4 GB devices.
 */
export async function buildExportBundle(
  sourceBytes: Uint8Array,
  documentName: string,
  pages: PageAnalysisResult[],
  cost: CostSummary,
  includeZip: boolean
): Promise<SplitPdfResult> {
  const bwPages = pages
    .filter((p) => p.classification === 'BLACK_WHITE')
    .map((p) => p.pageNumber);
  const colorPages = pages
    .filter((p) => p.classification !== 'BLACK_WHITE')
    .map((p) => p.pageNumber);

  // Sequential execution prevents two output PDFDocument trees + source tree simultaneously
  const bwBytes = await extractPagesLossless(sourceBytes, bwPages);
  const colorBytes = await extractPagesLossless(sourceBytes, colorPages);
  const reportBytes = await generatePrintingReportPdf(documentName, pages, cost);

  let zipBytes: Uint8Array | undefined;
  if (includeZip) {
    const entries: Record<string, Uint8Array> = {
      'Printing_Report.pdf': reportBytes,
    };
    if (bwBytes) entries['Original_BW.pdf'] = bwBytes;
    if (colorBytes) entries['Original_Color.pdf'] = colorBytes;
    // level: 0 stores PDFs without wasting CPU/RAM re-compressing already compressed streams
    zipBytes = zipSync(entries, { level: 0 });
  }

  return { bwBytes, colorBytes, reportBytes, zipBytes };
}
