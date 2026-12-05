/**
 * Parses human-readable page range expressions like "1-5, 12, 18-22"
 * into sorted, deduplicated 1-based page numbers bounded by [1, maxPages].
 */
export function parsePageRanges(input: string, maxPages: number): number[] {
  if (!input.trim() || maxPages <= 0) return [];

  const result = new Set<number>();
  const parts = input.split(/[,\s;]+/).filter(Boolean);

  for (const part of parts) {
    const dashMatch = /^(\d+)-(\d+)$/.exec(part);
    if (dashMatch) {
      const start = Math.max(1, Math.min(maxPages, Number(dashMatch[1])));
      const end = Math.max(1, Math.min(maxPages, Number(dashMatch[2])));
      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      for (let p = lo; p <= hi; p++) {
        result.add(p);
      }
      continue;
    }

    const singleMatch = /^\d+$/.exec(part);
    if (singleMatch) {
      const page = Number(part);
      if (page >= 1 && page <= maxPages) {
        result.add(page);
      }
    }
  }

  return Array.from(result).sort((a, b) => a - b);
}

/**
 * Formats sorted 1-based page numbers into compact ranges like "1-5, 8, 10-12".
 */
export function formatPageRanges(pages: number[]): string {
  if (pages.length === 0) return 'None';
  const sorted = [...pages].sort((a, b) => a - b);
  const ranges: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i];
    if (cur === prev + 1) {
      prev = cur;
    } else {
      ranges.push(start === prev ? `${start}` : `${start}-${prev}`);
      start = cur;
      prev = cur;
    }
  }
  ranges.push(start === prev ? `${start}` : `${start}-${prev}`);
  return ranges.join(', ');
}
