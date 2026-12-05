import type { CostSummary, PageAnalysisResult } from '../types';

/**
 * Computes estimated printing costs and savings.
 * Note: Any unresolved NEEDS_REVIEW pages are conservatively counted as Color
 * in the cost estimate so students are never under-quoted before reviewing.
 */
export function calculatePrintingCost(
  pages: Pick<PageAnalysisResult, 'classification'>[],
  bwPrice: number,
  colorPrice: number
): CostSummary {
  const safeBwPrice = Number.isFinite(bwPrice) && bwPrice >= 0 ? bwPrice : 0;
  const safeColorPrice =
    Number.isFinite(colorPrice) && colorPrice >= 0 ? colorPrice : 0;

  let bwPages = 0;
  let colorPages = 0;
  let needsReviewPages = 0;

  for (const page of pages) {
    if (page.classification === 'BLACK_WHITE') {
      bwPages++;
    } else if (page.classification === 'COLOR') {
      colorPages++;
    } else {
      needsReviewPages++;
    }
  }

  const totalPages = pages.length;
  const effectiveColorPages = colorPages + needsReviewPages;

  const originalCost = totalPages * safeColorPrice;
  const optimizedCost =
    bwPages * safeBwPrice + effectiveColorPages * safeColorPrice;
  const estimatedSavings = Math.max(0, originalCost - optimizedCost);
  const savingsPercentage =
    originalCost > 0 ? (estimatedSavings / originalCost) * 100 : 0;

  return {
    totalPages,
    bwPages,
    colorPages,
    needsReviewPages,
    bwPrice: Number(safeBwPrice.toFixed(2)),
    colorPrice: Number(safeColorPrice.toFixed(2)),
    originalCost: Number(originalCost.toFixed(2)),
    optimizedCost: Number(optimizedCost.toFixed(2)),
    estimatedSavings: Number(estimatedSavings.toFixed(2)),
    savingsPercentage: Number(savingsPercentage.toFixed(1)),
  };
}
