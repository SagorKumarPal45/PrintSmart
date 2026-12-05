export interface PaperWhitePoint {
  r0: number;
  g0: number;
  b0: number;
  paperCastDetected: boolean;
}

/**
 * Estimates the dominant bright paper background white-point using a strided
 * histogram sample so aged/yellowish or cool-tinted scanned pages are
 * normalized without mutating genuine ink colors.
 */
export function estimatePaperWhitePoint(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): PaperWhitePoint {
  const totalPixels = width * height;
  if (totalPixels === 0) {
    return { r0: 1, g0: 1, b0: 1, paperCastDetected: false };
  }

  // Sample up to ~8,000 bright pixels evenly across the page
  const stride = Math.max(1, Math.floor(totalPixels / 8000));
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let brightCount = 0;
  let sampledCount = 0;

  for (let i = 0; i < totalPixels; i += stride) {
    const idx = i * 4;
    const r = rgba[idx];
    const g = rgba[idx + 1];
    const b = rgba[idx + 2];
    const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
    sampledCount++;

    // Bright paper pixels (V >= ~0.75)
    if (maxC >= 192) {
      sumR += r;
      sumG += g;
      sumB += b;
      brightCount++;
    }
  }

  // Only normalize paper cast when at least 35% of sampled pixels are bright background
  if (brightCount === 0 || brightCount / Math.max(1, sampledCount) < 0.35) {
    return { r0: 1, g0: 1, b0: 1, paperCastDetected: false };
  }

  const avgR = sumR / (brightCount * 255);
  const avgG = sumG / (brightCount * 255);
  const avgB = sumB / (brightCount * 255);

  const maxAvg = Math.max(avgR, avgG, avgB);
  const minAvg = Math.min(avgR, avgG, avgB);
  const bgChroma = maxAvg - minAvg;

  // Mild-to-moderate paper cast (e.g., cream/yellowed scan or blue-tinted photo scan)
  const paperCastDetected = bgChroma >= 0.012 && bgChroma <= 0.14;
  if (!paperCastDetected) {
    return { r0: 1, g0: 1, b0: 1, paperCastDetected: false };
  }

  return {
    r0: Math.max(0.55, avgR),
    g0: Math.max(0.55, avgG),
    b0: Math.max(0.55, avgB),
    paperCastDetected: true,
  };
}
