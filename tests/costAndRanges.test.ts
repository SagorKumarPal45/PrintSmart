import { describe, expect, it } from 'vitest';
import { calculatePrintingCost } from '../src/services/costCalculator';
import { formatPageRanges, parsePageRanges } from '../src/utils/pageRanges';

describe('Cost Calculator & Page Range Utilities', () => {
  it('computes Bangladesh default pricing savings accurately', () => {
    const pages = [
      ...Array.from({ length: 80 }, () => ({ classification: 'BLACK_WHITE' as const })),
      ...Array.from({ length: 18 }, () => ({ classification: 'COLOR' as const })),
      ...Array.from({ length: 2 }, () => ({ classification: 'NEEDS_REVIEW' as const })),
    ];

    const cost = calculatePrintingCost(pages, 2, 5);
    expect(cost.totalPages).toBe(100);
    expect(cost.bwPages).toBe(80);
    expect(cost.colorPages).toBe(18);
    expect(cost.needsReviewPages).toBe(2);
    // Original = 100 * 5 = 500
    expect(cost.originalCost).toBe(500);
    // Optimized = (80 * 2) + (20 * 5) = 160 + 100 = 260
    expect(cost.optimizedCost).toBe(260);
    expect(cost.estimatedSavings).toBe(240);
    expect(cost.savingsPercentage).toBe(48);
  });

  it('parses and formats page ranges cleanly', () => {
    expect(parsePageRanges('1-3, 7, 10-8, 999', 20)).toEqual([
      1, 2, 3, 7, 8, 9, 10,
    ]);
    expect(formatPageRanges([1, 2, 3, 7, 8, 9, 10])).toBe('1-3, 7-10');
    expect(formatPageRanges([])).toBe('None');
  });
});
