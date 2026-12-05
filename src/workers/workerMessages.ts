import type {
  AnalysisConfig,
  OperatorPrecheckResult,
  PageAnalysisResult,
} from '../types';

export interface WorkerAnalyzeRequest {
  type: 'ANALYZE_FRAME';
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  rotation: number;
  widthPx: number;
  heightPx: number;
  rgbaBuffer: ArrayBuffer;
  config: AnalysisConfig;
  operatorPrecheck?: OperatorPrecheckResult;
}

export interface WorkerAnalyzeResponse {
  type: 'ANALYZE_RESULT';
  pageNumber: number;
  result: Omit<PageAnalysisResult, 'thumbnailUrl'>;
}
