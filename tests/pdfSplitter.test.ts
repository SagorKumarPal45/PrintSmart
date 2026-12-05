import { describe, expect, it } from 'vitest';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { unzipSync } from 'fflate';
import { buildExportBundle } from '../src/services/pdfSplitter';
import { calculatePrintingCost } from '../src/services/costCalculator';
import type { PageAnalysisResult } from '../src/types';

async function makeSamplePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  // Page 1: A4 Portrait B&W
  const p1 = doc.addPage([595, 842]);
  p1.drawText('Page 1 - Black & White Text', { x: 50, y: 780, size: 16, font });

  // Page 2: Landscape Color (custom dimensions 842x595)
  const p2 = doc.addPage([842, 595]);
  p2.drawText('Page 2 - Colored Chart', {
    x: 50,
    y: 520,
    size: 16,
    font,
    color: rgb(0.85, 0.1, 0.1),
  });
  p2.drawRectangle({
    x: 100,
    y: 200,
    width: 200,
    height: 150,
    color: rgb(0.1, 0.5, 0.9),
  });

  // Page 3: A4 Portrait B&W
  const p3 = doc.addPage([595, 842]);
  p3.drawText('Page 3 - Conclusion Text', { x: 50, y: 780, size: 16, font });

  return await doc.save();
}

function makeMockAnalysis(): PageAnalysisResult[] {
  const baseMetrics = {
    totalPixels: 480000,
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
    colorScore: 0,
  };

  return [
    {
      pageNumber: 1,
      widthPt: 595,
      heightPt: 842,
      rotation: 0,
      autoClassification: 'BLACK_WHITE',
      classification: 'BLACK_WHITE',
      manualOverride: false,
      confidence: 0.98,
      reasonCode: 'NO_MEANINGFUL_COLOR',
      isRecurringLogoOnly: false,
      thumbnailUrl: null,
      metrics: baseMetrics,
    },
    {
      pageNumber: 2,
      widthPt: 842,
      heightPt: 595,
      rotation: 0,
      autoClassification: 'COLOR',
      classification: 'COLOR',
      manualOverride: false,
      confidence: 0.95,
      reasonCode: 'MEANINGFUL_COLOR_REGIONS',
      isRecurringLogoOnly: false,
      thumbnailUrl: null,
      metrics: { ...baseMetrics, colorPixelRatio: 8.5, effectiveColorRatio: 8.5 },
    },
    {
      pageNumber: 3,
      widthPt: 595,
      heightPt: 842,
      rotation: 0,
      autoClassification: 'BLACK_WHITE',
      classification: 'BLACK_WHITE',
      manualOverride: false,
      confidence: 0.98,
      reasonCode: 'NO_MEANINGFUL_COLOR',
      isRecurringLogoOnly: false,
      thumbnailUrl: null,
      metrics: baseMetrics,
    },
  ];
}

describe('Lossless PDF Splitter & ZIP Bundle', () => {
  it('splits pages preserving count, dimensions, orientation, and order', async () => {
    const srcBytes = await makeSamplePdf();
    const pages = makeMockAnalysis();
    const cost = calculatePrintingCost(pages, 2, 5);

    const bundle = await buildExportBundle(
      srcBytes,
      'thesis_draft.pdf',
      pages,
      cost,
      true
    );

    expect(bundle.bwBytes).not.toBeNull();
    expect(bundle.colorBytes).not.toBeNull();
    expect(bundle.reportBytes.byteLength).toBeGreaterThan(500);
    expect(bundle.zipBytes).toBeDefined();

    const bwDoc = await PDFDocument.load(bundle.bwBytes!);
    expect(bwDoc.getPageCount()).toBe(2);
    expect(bwDoc.getPage(0).getSize()).toEqual({ width: 595, height: 842 });
    expect(bwDoc.getPage(1).getSize()).toEqual({ width: 595, height: 842 });

    const colorDoc = await PDFDocument.load(bundle.colorBytes!);
    expect(colorDoc.getPageCount()).toBe(1);
    expect(colorDoc.getPage(0).getSize()).toEqual({ width: 842, height: 595 });

    const reportDoc = await PDFDocument.load(bundle.reportBytes);
    expect(reportDoc.getPageCount()).toBeGreaterThanOrEqual(1);

    const unzipped = unzipSync(bundle.zipBytes!);
    expect(Object.keys(unzipped).sort()).toEqual([
      'Original_BW.pdf',
      'Original_Color.pdf',
      'Printing_Report.pdf',
    ]);
  });
});
