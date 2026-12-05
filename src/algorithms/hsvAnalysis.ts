import type { SensitivityPreset } from '../types';
import { estimatePaperWhitePoint } from './rgbAnalysis';

export interface ChromaticThresholds {
  chromaMin: number;
  saturationMin: number;
  valueMin: number;
  vividChromaMin: number;
  vividSaturationMin: number;
}

export const PRESET_THRESHOLDS: Record<SensitivityPreset, ChromaticThresholds> = {
  strict: {
    chromaMin: 0.12,
    saturationMin: 0.22,
    valueMin: 0.16,
    vividChromaMin: 0.28,
    vividSaturationMin: 0.45,
  },
  balanced: {
    chromaMin: 0.09,
    saturationMin: 0.18,
    valueMin: 0.15,
    vividChromaMin: 0.24,
    vividSaturationMin: 0.38,
  },
  conservative: {
    chromaMin: 0.065,
    saturationMin: 0.14,
    valueMin: 0.12,
    vividChromaMin: 0.18,
    vividSaturationMin: 0.30,
  },
};

export interface PixelChromaticStats {
  totalPixels: number;
  meaningfulColorPixels: number;
  vividColorPixels: number;
  activeHueBins: number;
  paperCastDetected: boolean;
  gridCols: number;
  gridRows: number;
}

export const CELL_SIZE = 4;

/**
 * Analyzes RGBA pixels into a 4x4 macro-cell activity grid using dual-gate
 * (Chroma + HSV Saturation + minimum Value) filtering to reject dark
 * anti-aliased text fringes and near-neutral grayscale variations.
 *
 * Reuses caller-provided Uint8Array scratch buffers to keep peak RAM flat.
 */
export function analyzePageChromaticity(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  preset: SensitivityPreset,
  cellColorCounts: Uint8Array,
  cellVividCounts: Uint8Array
): PixelChromaticStats {
  const thresholds = PRESET_THRESHOLDS[preset];
  const whitePoint = estimatePaperWhitePoint(rgba, width, height);

  const invR0 = whitePoint.paperCastDetected ? 1 / (whitePoint.r0 * 255) : 1 / 255;
  const invG0 = whitePoint.paperCastDetected ? 1 / (whitePoint.g0 * 255) : 1 / 255;
  const invB0 = whitePoint.paperCastDetected ? 1 / (whitePoint.b0 * 255) : 1 / 255;

  const gridCols = Math.ceil(width / CELL_SIZE);
  const gridRows = Math.ceil(height / CELL_SIZE);
  const totalCells = gridCols * gridRows;

  cellColorCounts.fill(0, 0, totalCells);
  cellVividCounts.fill(0, 0, totalCells);

  const hueBinCounts = new Uint32Array(12);
  let meaningfulColorPixels = 0;
  let vividColorPixels = 0;

  for (let y = 0; y < height; y++) {
    const cellRowOffset = (y >> 2) * gridCols;
    const rowPixelOffset = y * width;

    for (let x = 0; x < width; x++) {
      const idx = (rowPixelOffset + x) * 4;
      // Ignore fully/mostly transparent pixels
      if (rgba[idx + 3] < 20) continue;

      let r = rgba[idx] * invR0;
      let g = rgba[idx + 1] * invG0;
      let b = rgba[idx + 2] * invB0;
      if (r > 1) r = 1;
      if (g > 1) g = 1;
      if (b > 1) b = 1;

      const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
      if (maxC < thresholds.valueMin) continue;

      const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
      const chroma = maxC - minC;
      if (chroma < thresholds.chromaMin) continue;

      const saturation = chroma / maxC;
      if (saturation < thresholds.saturationMin) continue;

      meaningfulColorPixels++;
      const cellIdx = cellRowOffset + (x >> 2);
      if (cellColorCounts[cellIdx] < 16) {
        cellColorCounts[cellIdx]++;
      }

      const isVivid =
        chroma >= thresholds.vividChromaMin &&
        saturation >= thresholds.vividSaturationMin;
      if (isVivid) {
        vividColorPixels++;
        if (cellVividCounts[cellIdx] < 16) {
          cellVividCounts[cellIdx]++;
        }
      }

      // Compute 12-sector Hue bin [0..11]
      let hue6 = 0;
      if (maxC === r) {
        hue6 = ((g - b) / chroma) % 6;
      } else if (maxC === g) {
        hue6 = (b - r) / chroma + 2;
      } else {
        hue6 = (r - g) / chroma + 4;
      }
      if (hue6 < 0) hue6 += 6;
      const bin = Math.min(11, Math.floor(hue6 * 2));
      hueBinCounts[bin]++;
    }
  }

  // Require at least 25 pixels in a hue sector for it to count as an active hue
  const minHuePixels = Math.max(15, Math.floor(width * height * 0.00003));
  let activeHueBins = 0;
  for (let i = 0; i < 12; i++) {
    if (hueBinCounts[i] >= minHuePixels) {
      activeHueBins++;
    }
  }

  return {
    totalPixels: width * height,
    meaningfulColorPixels,
    vividColorPixels,
    activeHueBins,
    paperCastDetected: whitePoint.paperCastDetected,
    gridCols,
    gridRows,
  };
}
