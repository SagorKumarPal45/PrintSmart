export type PageClassification = 'BLACK_WHITE' | 'COLOR' | 'NEEDS_REVIEW';

export type SensitivityPreset = 'strict' | 'balanced' | 'conservative';

export type Language = 'en' | 'bn';

export interface ColorRegion {
  id: number;
  pixelCount: number;
  vividPixelCount: number;
  /** Normalized bounding box [0..1] relative to page dimensions */
  bbox: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    width: number;
    height: number;
    span: number;
  };
  inMarginZone: boolean;
  isLogoCandidate: boolean;
}

export interface OperatorPrecheckResult {
  hasColorOperator: boolean;
  hasImageXObject: boolean;
  colorOperatorCount: number;
}

export interface PageColorMetrics {
  totalPixels: number;
  meaningfulColorPixels: number;
  vividColorPixels: number;
  colorPixelRatio: number; // percentage [0..100]
  effectiveColorRatio: number; // after optional margin logo discount
  activeHueBins: number;
  regionCount: number;
  largestCentralSpan: number;
  hasMarginLogoCandidate: boolean;
  marginLogoBbox: ColorRegion['bbox'] | null;
  backgroundPaperCastDetected: boolean;
  operatorPrecheck?: OperatorPrecheckResult;
  colorScore: number; // [0..1]
}

export interface PageAnalysisResult {
  pageNumber: number; // 1-based
  widthPt: number;
  heightPt: number;
  rotation: number;
  autoClassification: PageClassification;
  classification: PageClassification;
  manualOverride: boolean;
  confidence: number; // [0..1]
  reasonCode:
    | 'NO_MEANINGFUL_COLOR'
    | 'GRAYSCALE_OR_PAPER_CAST'
    | 'MEANINGFUL_COLOR_REGIONS'
    | 'THIN_COLOR_LINES'
    | 'SMALL_MARGIN_LOGO_ONLY'
    | 'BORDERLINE_COLOR_SIGNAL'
    | 'RENDER_FALLBACK_REVIEW';
  isRecurringLogoOnly: boolean;
  thumbnailUrl: string | null;
  metrics: PageColorMetrics;
}

export interface CostSummary {
  totalPages: number;
  bwPages: number;
  colorPages: number;
  needsReviewPages: number;
  bwPrice: number;
  colorPrice: number;
  originalCost: number;
  optimizedCost: number;
  estimatedSavings: number;
  savingsPercentage: number;
}

export interface AnalysisConfig {
  sensitivityPreset: SensitivityPreset;
  ignoreMarginLogos: boolean;
  maxAnalysisDimension: number;
}

export interface PrintJobRecord {
  id: number;
  document_label: string;
  file_size_bytes: number;
  total_pages: number;
  bw_pages: number;
  color_pages: number;
  needs_review_resolved: number;
  manual_overrides: number;
  bw_price_bdt: number;
  color_price_bdt: number;
  original_cost_bdt: number;
  optimized_cost_bdt: number;
  savings_bdt: number;
  savings_percent: number;
  sensitivity_preset: SensitivityPreset;
  processing_time_ms: number;
  created_at: string;
}

export interface AppSettings {
  bw_price_bdt: number;
  color_price_bdt: number;
  language: Language;
  sensitivity_preset: SensitivityPreset;
  ignore_margin_logos: boolean;
  db_consent_enabled: boolean;
}
