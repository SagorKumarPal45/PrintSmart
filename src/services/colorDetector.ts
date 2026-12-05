import { analyzePageChromaticity, CELL_SIZE } from '../algorithms/hsvAnalysis';
import { detectColorRegions } from '../algorithms/regionDetection';
import {
  classifyPageFromFeatures,
  type ClassificationOutput,
} from '../algorithms/confidenceScoring';
import type { AnalysisConfig, OperatorPrecheckResult } from '../types';

/**
 * Reusable scratch buffers for zero-allocation sequential page processing
 * in low-memory environments.
 */
export class ColorDetectorEngine {
  private cellColorCounts = new Uint8Array(0);
  private cellVividCounts = new Uint8Array(0);

  private ensureScratchCapacity(width: number, height: number): void {
    const gridCols = Math.ceil(width / CELL_SIZE);
    const gridRows = Math.ceil(height / CELL_SIZE);
    const needed = gridCols * gridRows;
    if (this.cellColorCounts.length < needed) {
      this.cellColorCounts = new Uint8Array(needed);
      this.cellVividCounts = new Uint8Array(needed);
    }
  }

  analyzeFrame(
    rgba: Uint8ClampedArray,
    width: number,
    height: number,
    config: AnalysisConfig,
    operatorPrecheck?: OperatorPrecheckResult
  ): ClassificationOutput {
    this.ensureScratchCapacity(width, height);

    const stats = analyzePageChromaticity(
      rgba,
      width,
      height,
      config.sensitivityPreset,
      this.cellColorCounts,
      this.cellVividCounts
    );

    const regions = detectColorRegions(
      this.cellColorCounts,
      this.cellVividCounts,
      stats.gridCols,
      stats.gridRows,
      stats.totalPixels
    );

    return classifyPageFromFeatures(stats, regions, config, operatorPrecheck);
  }
}

/**
 * Inspects PDF.js operator list codes & args to detect explicit RGB/CMYK color
 * commands vs pure grayscale operations and embedded image XObjects.
 */
export function inspectPdfOperators(
  fnArray: number[],
  argsArray: unknown[],
  OPS: Record<string, number>
): OperatorPrecheckResult {
  let colorOperatorCount = 0;
  let hasImageXObject = false;

  const setFillRGBColor = OPS.setFillRGBColor;
  const setStrokeRGBColor = OPS.setStrokeRGBColor;
  const setFillCMYKColor = OPS.setFillCMYKColor;
  const setStrokeCMYKColor = OPS.setStrokeCMYKColor;
  const paintImageXObject = OPS.paintImageXObject;
  const paintInlineImageXObject = OPS.paintInlineImageXObject;
  const paintImageMaskXObject = OPS.paintImageMaskXObject;

  for (let i = 0; i < fnArray.length; i++) {
    const fn = fnArray[i];
    if (
      fn === paintImageXObject ||
      fn === paintInlineImageXObject ||
      fn === paintImageMaskXObject
    ) {
      hasImageXObject = true;
      continue;
    }

    if (fn === setFillRGBColor || fn === setStrokeRGBColor) {
      const args = argsArray[i];
      if (Array.isArray(args) && args.length >= 3) {
        const r = Number(args[0]);
        const g = Number(args[1]);
        const b = Number(args[2]);
        // Only count as color if channels differ noticeably (not grayscale RGB)
        if (Math.max(r, g, b) - Math.min(r, g, b) > 5) {
          colorOperatorCount++;
        }
      } else {
        colorOperatorCount++;
      }
    } else if (fn === setFillCMYKColor || fn === setStrokeCMYKColor) {
      const args = argsArray[i];
      if (Array.isArray(args) && args.length >= 4) {
        const c = Number(args[0]);
        const m = Number(args[1]);
        const y = Number(args[2]);
        if (c > 0.02 || m > 0.02 || y > 0.02) {
          colorOperatorCount++;
        }
      } else {
        colorOperatorCount++;
      }
    }
  }

  return {
    hasColorOperator: colorOperatorCount > 0,
    hasImageXObject,
    colorOperatorCount,
  };
}
