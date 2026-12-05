import { describe, expect, it } from 'vitest';
import { ColorDetectorEngine } from '../src/services/colorDetector';
import { applyRecurringLogoPass } from '../src/algorithms/confidenceScoring';
import type { AnalysisConfig, PageAnalysisResult } from '../src/types';

function createBlankPage(
  w: number,
  h: number,
  bg: [number, number, number] = [255, 255, 255]
): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const idx = i * 4;
    buf[idx] = bg[0];
    buf[idx + 1] = bg[1];
    buf[idx + 2] = bg[2];
    buf[idx + 3] = 255;
  }
  return buf;
}

function drawRect(
  buf: Uint8ClampedArray,
  w: number,
  h: number,
  x0: number,
  y0: number,
  rw: number,
  rh: number,
  color: [number, number, number]
) {
  const xEnd = Math.min(w, x0 + rw);
  const yEnd = Math.min(h, y0 + rh);
  for (let y = Math.max(0, y0); y < yEnd; y++) {
    for (let x = Math.max(0, x0); x < xEnd; x++) {
      const idx = (y * w + x) * 4;
      buf[idx] = color[0];
      buf[idx + 1] = color[1];
      buf[idx + 2] = color[2];
    }
  }
}

const DEFAULT_CONFIG: AnalysisConfig = {
  sensitivityPreset: 'balanced',
  ignoreMarginLogos: true,
  maxAnalysisDimension: 960,
};

describe('ColorDetectorEngine academic page classification', () => {
  const engine = new ColorDetectorEngine();
  const W = 600;
  const H = 800;

  it('classifies pure text + rich black anti-aliased fringes as BLACK_WHITE', () => {
    const buf = createBlankPage(W, H, [255, 255, 255]);
    // Simulate black text lines & slight dark RGB anti-aliasing (#050202)
    for (let row = 80; row < 700; row += 22) {
      drawRect(buf, W, H, 60, row, 460, 6, [15, 15, 15]);
      drawRect(buf, W, H, 60, row + 6, 460, 1, [6, 2, 2]);
    }
    const out = engine.analyzeFrame(buf, W, H, DEFAULT_CONFIG);
    expect(out.classification).toBe('BLACK_WHITE');
    expect(out.metrics.colorPixelRatio).toBeLessThan(0.05);
  });

  it('classifies grayscale photograph on aged warm scanned paper as BLACK_WHITE', () => {
    // Warm cream scanned paper (#F4EEDF)
    const buf = createBlankPage(W, H, [244, 238, 223]);
    // Draw a 300x200 grayscale photo with slight warm scanner bias
    for (let y = 200; y < 400; y++) {
      for (let x = 150; x < 450; x++) {
        const gray = 60 + ((x + y) % 140);
        const idx = (y * W + x) * 4;
        buf[idx] = Math.min(255, gray + 5);
        buf[idx + 1] = gray;
        buf[idx + 2] = Math.max(0, gray - 4);
      }
    }
    const out = engine.analyzeFrame(buf, W, H, DEFAULT_CONFIG);
    expect(out.classification).toBe('BLACK_WHITE');
    expect(out.metrics.backgroundPaperCastDetected).toBe(true);
  });

  it('detects thin colored red & blue graph lines on white background as COLOR', () => {
    const buf = createBlankPage(W, H, [255, 255, 255]);
    // Gray axes
    drawRect(buf, W, H, 100, 200, 2, 300, [40, 40, 40]);
    drawRect(buf, W, H, 100, 500, 400, 2, [40, 40, 40]);
    // Thin 2px red curve and 2px blue curve spanning center
    for (let x = 110; x < 480; x++) {
      const yRed = Math.round(350 - Math.sin((x - 110) / 40) * 90);
      const yBlue = Math.round(380 + Math.cos((x - 110) / 35) * 70);
      drawRect(buf, W, H, x, yRed, 2, 2, [220, 25, 25]);
      drawRect(buf, W, H, x, yBlue, 2, 2, [20, 80, 230]);
    }
    const out = engine.analyzeFrame(buf, W, H, DEFAULT_CONFIG);
    expect(out.classification).toBe('COLOR');
    expect(['THIN_COLOR_LINES', 'MEANINGFUL_COLOR_REGIONS']).toContain(
      out.reasonCode
    );
  });

  it('classifies page with color photograph/chart as COLOR', () => {
    const buf = createBlankPage(W, H, [255, 255, 255]);
    // Text at top
    drawRect(buf, W, H, 60, 80, 460, 12, [20, 20, 20]);
    // Multi-color bar chart in middle
    drawRect(buf, W, H, 120, 250, 70, 200, [220, 45, 50]);
    drawRect(buf, W, H, 210, 290, 70, 160, [30, 145, 215]);
    drawRect(buf, W, H, 300, 220, 70, 230, [40, 175, 95]);
    drawRect(buf, W, H, 390, 310, 70, 140, [235, 165, 20]);

    const out = engine.analyzeFrame(buf, W, H, DEFAULT_CONFIG);
    expect(out.classification).toBe('COLOR');
  });

  it('identifies small header logo only and suppresses across recurring pages', () => {
    const buf = createBlankPage(W, H, [255, 255, 255]);
    // Black text body
    for (let row = 160; row < 700; row += 24) {
      drawRect(buf, W, H, 60, row, 460, 8, [20, 20, 20]);
    }
    // Small 28x28 university logo in top-left header margin (y=25 -> <12%)
    drawRect(buf, W, H, 45, 25, 28, 28, [180, 25, 35]);

    const singleOut = engine.analyzeFrame(buf, W, H, {
      ...DEFAULT_CONFIG,
      ignoreMarginLogos: false,
    });
    expect(singleOut.reasonCode).toBe('SMALL_MARGIN_LOGO_ONLY');
    expect(singleOut.classification).toBe('NEEDS_REVIEW');

    // Simulate 5 pages with same recurring header logo
    const pages: PageAnalysisResult[] = Array.from({ length: 5 }, (_, idx) => ({
      pageNumber: idx + 1,
      widthPt: 595,
      heightPt: 842,
      rotation: 0,
      autoClassification: singleOut.classification,
      classification: singleOut.classification,
      manualOverride: false,
      confidence: singleOut.confidence,
      reasonCode: singleOut.reasonCode,
      isRecurringLogoOnly: false,
      thumbnailUrl: null,
      metrics: singleOut.metrics,
    }));

    const adjusted = applyRecurringLogoPass(pages, true);
    expect(adjusted.every((p) => p.isRecurringLogoOnly)).toBe(true);
    expect(adjusted.every((p) => p.classification === 'BLACK_WHITE')).toBe(true);
  });
});
