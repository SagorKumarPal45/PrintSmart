import { performance } from 'node:perf_hooks';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { ColorDetectorEngine } from '../src/services/colorDetector';
import { buildExportBundle } from '../src/services/pdfSplitter';
import { calculatePrintingCost } from '../src/services/costCalculator';
import type { AnalysisConfig, PageAnalysisResult, PageClassification } from '../src/types';

interface BenchmarkCase {
  name: string;
  expected: PageClassification;
  draw: (buf: Uint8ClampedArray, w: number, h: number) => void;
}

function fillBg(buf: Uint8ClampedArray, w: number, h: number, r: number, g: number, b: number) {
  for (let i = 0; i < w * h; i++) {
    const idx = i * 4;
    buf[idx] = r;
    buf[idx + 1] = g;
    buf[idx + 2] = b;
    buf[idx + 3] = 255;
  }
}

function rect(
  buf: Uint8ClampedArray,
  w: number,
  h: number,
  x0: number,
  y0: number,
  rw: number,
  rh: number,
  r: number,
  g: number,
  b: number
) {
  const xEnd = Math.min(w, x0 + rw);
  const yEnd = Math.min(h, y0 + rh);
  for (let y = Math.max(0, y0); y < yEnd; y++) {
    for (let x = Math.max(0, x0); x < xEnd; x++) {
      const idx = (y * w + x) * 4;
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
    }
  }
}

async function runBenchmark() {
  const W = 680;
  const H = 960;
  const engine = new ColorDetectorEngine();
  const config: AnalysisConfig = {
    sensitivityPreset: 'balanced',
    ignoreMarginLogos: true,
    maxAnalysisDimension: 960,
  };

  const cases: BenchmarkCase[] = [
    {
      name: 'Text-only thesis page',
      expected: 'BLACK_WHITE',
      draw: (buf, w, h) => {
        fillBg(buf, w, h, 255, 255, 255);
        for (let y = 100; y < 840; y += 22) rect(buf, w, h, 70, y, 520, 7, 18, 18, 18);
      },
    },
    {
      name: 'Equations + monochrome table',
      expected: 'BLACK_WHITE',
      draw: (buf, w, h) => {
        fillBg(buf, w, h, 255, 255, 255);
        rect(buf, w, h, 90, 200, 500, 2, 0, 0, 0);
        rect(buf, w, h, 90, 350, 500, 2, 0, 0, 0);
        rect(buf, w, h, 90, 200, 2, 150, 0, 0, 0);
        rect(buf, w, h, 590, 200, 2, 150, 0, 0, 0);
      },
    },
    {
      name: 'Warm scanned grayscale photo',
      expected: 'BLACK_WHITE',
      draw: (buf, w, h) => {
        fillBg(buf, w, h, 245, 239, 224);
        for (let y = 240; y < 540; y++) {
          for (let x = 140; x < 540; x++) {
            const g = 50 + ((x * 3 + y * 5) % 150);
            const idx = (y * w + x) * 4;
            buf[idx] = Math.min(255, g + 4);
            buf[idx + 1] = g;
            buf[idx + 2] = Math.max(0, g - 4);
          }
        }
      },
    },
    {
      name: 'Text + small header university logo',
      expected: 'BLACK_WHITE',
      draw: (buf, w, h) => {
        fillBg(buf, w, h, 255, 255, 255);
        rect(buf, w, h, 55, 32, 30, 30, 175, 25, 35);
        for (let y = 160; y < 820; y += 22) rect(buf, w, h, 70, y, 520, 7, 20, 20, 20);
      },
    },
    {
      name: 'Thin red/blue scientific graph lines',
      expected: 'COLOR',
      draw: (buf, w, h) => {
        fillBg(buf, w, h, 255, 255, 255);
        rect(buf, w, h, 100, 220, 2, 360, 30, 30, 30);
        rect(buf, w, h, 100, 580, 480, 2, 30, 30, 30);
        for (let x = 110; x < 570; x++) {
          const yr = Math.round(400 - Math.sin((x - 110) / 45) * 110);
          const yb = Math.round(420 + Math.cos((x - 110) / 38) * 90);
          rect(buf, w, h, x, yr, 2, 2, 220, 30, 30);
          rect(buf, w, h, x, yb, 2, 2, 20, 80, 225);
        }
      },
    },
    {
      name: 'Colored architecture diagram',
      expected: 'COLOR',
      draw: (buf, w, h) => {
        fillBg(buf, w, h, 255, 255, 255);
        rect(buf, w, h, 100, 240, 140, 80, 37, 99, 235);
        rect(buf, w, h, 360, 240, 140, 80, 16, 185, 129);
        rect(buf, w, h, 230, 440, 140, 80, 245, 158, 11);
      },
    },
    {
      name: 'Color photograph',
      expected: 'COLOR',
      draw: (buf, w, h) => {
        fillBg(buf, w, h, 255, 255, 255);
        for (let y = 180; y < 580; y++) {
          for (let x = 120; x < 560; x++) {
            const idx = (y * w + x) * 4;
            buf[idx] = (x * 2) % 255;
            buf[idx + 1] = (y * 2) % 255;
            buf[idx + 2] = ((x + y) * 3) % 255;
          }
        }
      },
    },
  ];

  // 1. Accuracy check across synthetic corpus
  const frameBuf = new Uint8ClampedArray(W * H * 4);
  let correct = 0;
  let falseNegatives = 0;
  let colorTotal = 0;

  for (const c of cases) {
    c.draw(frameBuf, W, H);
    const res = engine.analyzeFrame(frameBuf, W, H, config);
    if (c.expected === 'COLOR') colorTotal++;
    if (res.classification === c.expected) correct++;
    if (c.expected === 'COLOR' && res.classification === 'BLACK_WHITE') {
      falseNegatives++;
    }
  }

  // 2. 300-page throughput & heap memory benchmark
  const totalPages = 300;
  const t0 = performance.now();
  const analyzedPages: PageAnalysisResult[] = [];

  for (let p = 1; p <= totalPages; p++) {
    const sample = cases[p % cases.length];
    sample.draw(frameBuf, W, H);
    const res = engine.analyzeFrame(frameBuf, W, H, config);
    analyzedPages.push({
      pageNumber: p,
      widthPt: 595,
      heightPt: 842,
      rotation: 0,
      autoClassification: res.classification,
      classification: res.classification,
      manualOverride: false,
      confidence: res.confidence,
      reasonCode: res.reasonCode,
      isRecurringLogoOnly: false,
      thumbnailUrl: null,
      metrics: res.metrics,
    });
  }
  const cvElapsedMs = performance.now() - t0;

  // 3. Real 300-page PDF generation & lossless splitting benchmark
  const pdfStart = performance.now();
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let p = 1; p <= totalPages; p++) {
    const page = doc.addPage([595, 842]);
    const isColor = analyzedPages[p - 1].classification === 'COLOR';
    page.drawText(`Academic Thesis Page ${p}`, {
      x: 50,
      y: 780,
      size: 12,
      font,
      color: isColor ? rgb(0.8, 0.1, 0.1) : rgb(0, 0, 0),
    });
  }
  const sourcePdfBytes = await doc.save();
  const cost = calculatePrintingCost(analyzedPages, 2, 5);
  const splitStart = performance.now();
  const bundle = await buildExportBundle(
    sourcePdfBytes,
    '300_page_benchmark.pdf',
    analyzedPages,
    cost,
    true
  );
  const splitElapsedMs = performance.now() - splitStart;
  const totalPdfBuildMs = performance.now() - pdfStart;
  const mem = process.memoryUsage();

  console.log('=== PrintSmart Benchmark Results ===');
  console.log(`Corpus Accuracy: ${correct}/${cases.length} (${((correct / cases.length) * 100).toFixed(1)}%)`);
  console.log(`Color False Negatives: ${falseNegatives}/${colorTotal}`);
  console.log(`300-Page CV Analysis Time: ${cvElapsedMs.toFixed(1)} ms (${(cvElapsedMs / totalPages).toFixed(2)} ms/page)`);
  console.log(`300-Page Synthetic PDF Size: ${(sourcePdfBytes.byteLength / 1024).toFixed(1)} KB`);
  console.log(`300-Page Lossless Split + Report + ZIP Time: ${splitElapsedMs.toFixed(1)} ms (incl. doc build: ${totalPdfBuildMs.toFixed(1)} ms)`);
  console.log(`Output Sizes: BW=${((bundle.bwBytes?.byteLength ?? 0) / 1024).toFixed(1)} KB, Color=${((bundle.colorBytes?.byteLength ?? 0) / 1024).toFixed(1)} KB, Report=${(bundle.reportBytes.byteLength / 1024).toFixed(1)} KB`);
  console.log(`Node Heap Used: ${(mem.heapUsed / (1024 * 1024)).toFixed(1)} MB | RSS: ${(mem.rss / (1024 * 1024)).toFixed(1)} MB`);
}

runBenchmark().catch((err) => {
  console.error(err);
  process.exit(1);
});
