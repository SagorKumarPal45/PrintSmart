import type { ColorRegion } from '../types';

/**
 * Extracts 8-connected color regions from the 4x4 macro-cell activity grid.
 * Uses a 1-cell morphological bridge so thin colored graph curves (e.g. dashed
 * or anti-aliased Matplotlib/Excel lines) merge into coherent components.
 */
export function detectColorRegions(
  cellColorCounts: Uint8Array,
  cellVividCounts: Uint8Array,
  gridCols: number,
  gridRows: number,
  totalPixels: number
): ColorRegion[] {
  const totalCells = gridCols * gridRows;
  if (totalCells === 0 || totalPixels === 0) return [];

  // Active cell mask: >=2 chromatic pixels OR >=1 vivid pixel
  const active = new Uint8Array(totalCells);
  for (let i = 0; i < totalCells; i++) {
    if (cellColorCounts[i] >= 2 || cellVividCounts[i] >= 1) {
      active[i] = 1;
    }
  }

  // Dilate by 1 cell (3x3 neighborhood) into bridged mask to connect thin plot segments
  const bridged = new Uint8Array(totalCells);
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const idx = r * gridCols + c;
      if (!active[idx]) continue;
      for (let dr = -1; dr <= 1; dr++) {
        const nr = r + dr;
        if (nr < 0 || nr >= gridRows) continue;
        for (let dc = -1; dc <= 1; dc++) {
          const nc = c + dc;
          if (nc < 0 || nc >= gridCols) continue;
          bridged[nr * gridCols + nc] = 1;
        }
      }
    }
  }

  // Union-Find Connected Component Labeling on bridged grid
  const labels = new Int32Array(totalCells);
  const parent = new Int32Array(totalCells + 1);
  for (let i = 0; i <= totalCells; i++) parent[i] = i;

  const find = (x: number): number => {
    let root = x;
    while (parent[root] !== root) root = parent[root];
    while (parent[x] !== root) {
      const next = parent[x];
      parent[x] = root;
      x = next;
    }
    return root;
  };

  const unite = (a: number, b: number): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) {
      if (ra < rb) parent[rb] = ra;
      else parent[ra] = rb;
    }
  };

  let nextLabel = 1;
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const idx = r * gridCols + c;
      if (!bridged[idx]) continue;

      let minNeighbor = 0;
      const neighbors: number[] = [];
      if (c > 0 && labels[idx - 1] > 0) neighbors.push(labels[idx - 1]);
      if (r > 0) {
        if (c > 0 && labels[idx - gridCols - 1] > 0)
          neighbors.push(labels[idx - gridCols - 1]);
        if (labels[idx - gridCols] > 0) neighbors.push(labels[idx - gridCols]);
        if (c + 1 < gridCols && labels[idx - gridCols + 1] > 0)
          neighbors.push(labels[idx - gridCols + 1]);
      }

      if (neighbors.length === 0) {
        labels[idx] = nextLabel++;
      } else {
        minNeighbor = neighbors[0];
        for (let k = 1; k < neighbors.length; k++) {
          if (neighbors[k] < minNeighbor) minNeighbor = neighbors[k];
        }
        labels[idx] = minNeighbor;
        for (let k = 0; k < neighbors.length; k++) {
          if (neighbors[k] !== minNeighbor) unite(minNeighbor, neighbors[k]);
        }
      }
    }
  }

  // Aggregate stats per canonical root using ONLY real `active` cells for pixel counts/bbox
  interface Accumulator {
    pixelCount: number;
    vividPixelCount: number;
    minC: number;
    maxC: number;
    minR: number;
    maxR: number;
  }
  const map = new Map<number, Accumulator>();

  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const idx = r * gridCols + c;
      if (!active[idx]) continue;
      const root = find(labels[idx]);
      const px = cellColorCounts[idx];
      const vpx = cellVividCounts[idx];

      const existing = map.get(root);
      if (!existing) {
        map.set(root, {
          pixelCount: px,
          vividPixelCount: vpx,
          minC: c,
          maxC: c,
          minR: r,
          maxR: r,
        });
      } else {
        existing.pixelCount += px;
        existing.vividPixelCount += vpx;
        if (c < existing.minC) existing.minC = c;
        if (c > existing.maxC) existing.maxC = c;
        if (r < existing.minR) existing.minR = r;
        if (r > existing.maxR) existing.maxR = r;
      }
    }
  }

  const regions: ColorRegion[] = [];
  let regionId = 1;
  for (const acc of map.values()) {
    // Discard tiny sub-noise specks (< 8 chromatic pixels)
    if (acc.pixelCount < 8) continue;

    const minX = acc.minC / gridCols;
    const maxX = (acc.maxC + 1) / gridCols;
    const minY = acc.minR / gridRows;
    const maxY = (acc.maxR + 1) / gridRows;
    const width = maxX - minX;
    const height = maxY - minY;
    const span = Math.max(width, height);

    // Header (top 12%) or footer (bottom 12%) margin zone
    const inMarginZone = maxY <= 0.13 || minY >= 0.87;
    const areaRatio = acc.pixelCount / totalPixels;
    const isLogoCandidate =
      inMarginZone && areaRatio <= 0.015 && width <= 0.35 && height <= 0.12;

    regions.push({
      id: regionId++,
      pixelCount: acc.pixelCount,
      vividPixelCount: acc.vividPixelCount,
      bbox: { minX, minY, maxX, maxY, width, height, span },
      inMarginZone,
      isLogoCandidate,
    });
  }

  return regions;
}
