import type {
  AnalysisConfig,
  ColorRegion,
  OperatorPrecheckResult,
  PageAnalysisResult,
  PageClassification,
  PageColorMetrics,
} from '../types';
import type { PixelChromaticStats } from './hsvAnalysis';

export interface ClassificationOutput {
  classification: PageClassification;
  confidence: number;
  reasonCode: PageAnalysisResult['reasonCode'];
  metrics: PageColorMetrics;
}

/**
 * Combines pixel chromaticity, connected spatial regions, thin-line rescue,
 * margin logo suppression, and PDF operator metadata into an explainable
 * 3-state classification (BLACK_WHITE, COLOR, NEEDS_REVIEW).
 */
export function classifyPageFromFeatures(
  stats: PixelChromaticStats,
  regions: ColorRegion[],
  config: AnalysisConfig,
  operatorPrecheck?: OperatorPrecheckResult
): ClassificationOutput {
  const { totalPixels, meaningfulColorPixels, vividColorPixels, activeHueBins } = stats;
  const colorPixelRatio = totalPixels > 0 ? (meaningfulColorPixels / totalPixels) * 100 : 0;

  let centralColorPixels = 0;
  let marginLogoPixels = 0;
  let largestCentralSpan = 0;
  let maxCentralVividPixels = 0;
  let hasCentralFigure = false;
  let hasMarginLogoCandidate = false;
  let marginLogoBbox: ColorRegion['bbox'] | null = null;

  for (const r of regions) {
    if (r.isLogoCandidate) {
      marginLogoPixels += r.pixelCount;
      hasMarginLogoCandidate = true;
      if (!marginLogoBbox) marginLogoBbox = r.bbox;
    } else {
      centralColorPixels += r.pixelCount;
      if (r.pixelCount >= 60 || r.vividPixelCount >= 25) {
        hasCentralFigure = true;
      }
      if (r.bbox.span > largestCentralSpan && r.vividPixelCount >= 20) {
        largestCentralSpan = r.bbox.span;
      }
      if (r.vividPixelCount > maxCentralVividPixels) {
        maxCentralVividPixels = r.vividPixelCount;
      }
    }
  }

  const effectivePixels =
    config.ignoreMarginLogos && !hasCentralFigure
      ? Math.max(0, meaningfulColorPixels - marginLogoPixels)
      : meaningfulColorPixels;

  const effectiveColorRatio =
    totalPixels > 0 ? (effectivePixels / totalPixels) * 100 : 0;

  // Multi-feature normalized signals [0..1]
  const areaThresholdPct =
    config.sensitivityPreset === 'conservative'
      ? 0.9
      : config.sensitivityPreset === 'strict'
        ? 2.0
        : 1.4;

  const fArea = Math.min(1, effectiveColorRatio / areaThresholdPct);
  const fCenter = hasCentralFigure ? 1 : 0;
  const fHue = Math.min(1, activeHueBins / 3);
  const fLine =
    hasCentralFigure && maxCentralVividPixels >= 25
      ? Math.min(1, largestCentralSpan / 0.22)
      : 0;

  // Combined score
  let colorScore = Math.max(
    0.55 * fArea + 0.25 * fCenter + 0.20 * fHue,
    0.72 * fLine * fCenter
  );

  // Boost when strong vivid ratio exists even in compact diagrams/badges
  if (hasCentralFigure && vividColorPixels / Math.max(1, totalPixels) >= 0.004) {
    colorScore = Math.max(colorScore, 0.62);
  }

  // Operator-list sanity damping: if PDF.js found ZERO color operators and ZERO image XObjects,
  // tiny anti-aliasing artifacts should not accidentally pass into COLOR.
  if (
    operatorPrecheck &&
    !operatorPrecheck.hasColorOperator &&
    !operatorPrecheck.hasImageXObject
  ) {
    colorScore *= 0.35;
  }

  colorScore = Math.max(0, Math.min(1, colorScore));

  // Asymmetric safety thresholds (protect against False Negatives)
  const lowCut = config.sensitivityPreset === 'conservative' ? 0.14 : 0.19;
  const highCut = config.sensitivityPreset === 'strict' ? 0.58 : 0.50;

  let classification: PageClassification;
  let confidence: number;
  let reasonCode: PageAnalysisResult['reasonCode'];

  const nonLogoRatio =
    totalPixels > 0
      ? (Math.max(0, meaningfulColorPixels - marginLogoPixels) / totalPixels) * 100
      : 0;

  if (
    hasMarginLogoCandidate &&
    !hasCentralFigure &&
    nonLogoRatio < 0.08
  ) {
    if (config.ignoreMarginLogos) {
      classification = 'BLACK_WHITE';
      confidence = 0.82;
    } else {
      classification = 'NEEDS_REVIEW';
      confidence = 0.55;
    }
    reasonCode = 'SMALL_MARGIN_LOGO_ONLY';
  } else if (colorScore >= highCut) {
    classification = 'COLOR';
    confidence = Math.min(0.99, 0.65 + colorScore * 0.34);
    reasonCode =
      fLine >= 0.5 && effectiveColorRatio < 0.6
        ? 'THIN_COLOR_LINES'
        : 'MEANINGFUL_COLOR_REGIONS';
  } else if (colorScore <= lowCut) {
    classification = 'BLACK_WHITE';
    confidence = Math.min(0.99, 0.98 - colorScore);
    reasonCode = stats.paperCastDetected
      ? 'GRAYSCALE_OR_PAPER_CAST'
      : 'NO_MEANINGFUL_COLOR';
  } else {
    classification = 'NEEDS_REVIEW';
    confidence = 1 - Math.abs(colorScore - 0.35) * 1.4;
    reasonCode = 'BORDERLINE_COLOR_SIGNAL';
  }

  return {
    classification,
    confidence: Number(confidence.toFixed(2)),
    reasonCode,
    metrics: {
      totalPixels,
      meaningfulColorPixels,
      vividColorPixels,
      colorPixelRatio: Number(colorPixelRatio.toFixed(3)),
      effectiveColorRatio: Number(effectiveColorRatio.toFixed(3)),
      activeHueBins,
      regionCount: regions.length,
      largestCentralSpan: Number(largestCentralSpan.toFixed(3)),
      hasMarginLogoCandidate,
      marginLogoBbox,
      backgroundPaperCastDetected: stats.paperCastDetected,
      operatorPrecheck,
      colorScore: Number(colorScore.toFixed(3)),
    },
  };
}

/**
 * Cross-page post-processing pass: identifies recurring small margin logos
 * (same normalized position across >=3 pages or >=30% of multi-page PDFs)
 * and downgrades logo-only pages if ignoreMarginLogos is enabled.
 */
export function applyRecurringLogoPass(
  pages: PageAnalysisResult[],
  ignoreMarginLogos: boolean
): PageAnalysisResult[] {
  if (pages.length < 3) return pages;

  const logoCandidates = pages.filter(
    (p) => p.metrics.hasMarginLogoCandidate && p.metrics.marginLogoBbox !== null
  );
  if (logoCandidates.length < 3) return pages;

  // Cluster by quantized center position (10x10 grid)
  const buckets = new Map<string, number>();
  for (const p of logoCandidates) {
    const b = p.metrics.marginLogoBbox!;
    const cx = Math.round(((b.minX + b.maxX) / 2) * 10);
    const cy = Math.round(((b.minY + b.maxY) / 2) * 10);
    const key = `${cx}:${cy}`;
    buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }

  const recurringKeys = new Set<string>();
  const minOccurrences = Math.max(3, Math.ceil(pages.length * 0.25));
  for (const [key, count] of buckets.entries()) {
    if (count >= minOccurrences) {
      recurringKeys.add(key);
    }
  }
  if (recurringKeys.size === 0) return pages;

  return pages.map((page) => {
    if (page.manualOverride || !page.metrics.marginLogoBbox) return page;
    const b = page.metrics.marginLogoBbox;
    const cx = Math.round(((b.minX + b.maxX) / 2) * 10);
    const cy = Math.round(((b.minY + b.maxY) / 2) * 10);
    const key = `${cx}:${cy}`;
    if (!recurringKeys.has(key)) return page;

    if (page.reasonCode === 'SMALL_MARGIN_LOGO_ONLY') {
      const nextClass: PageClassification = ignoreMarginLogos
        ? 'BLACK_WHITE'
        : 'NEEDS_REVIEW';
      return {
        ...page,
        isRecurringLogoOnly: true,
        autoClassification: nextClass,
        classification: nextClass,
      };
    }
    return page;
  });
}
