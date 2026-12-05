import { ColorDetectorEngine } from '../services/colorDetector';
import type {
  WorkerAnalyzeRequest,
  WorkerAnalyzeResponse,
} from './workerMessages';

const engine = new ColorDetectorEngine();

self.onmessage = (event: MessageEvent<WorkerAnalyzeRequest>) => {
  const msg = event.data;
  if (msg.type !== 'ANALYZE_FRAME') return;

  const rgba = new Uint8ClampedArray(msg.rgbaBuffer);
  const out = engine.analyzeFrame(
    rgba,
    msg.widthPx,
    msg.heightPx,
    msg.config,
    msg.operatorPrecheck
  );

  const response: WorkerAnalyzeResponse = {
    type: 'ANALYZE_RESULT',
    pageNumber: msg.pageNumber,
    result: {
      pageNumber: msg.pageNumber,
      widthPt: msg.widthPt,
      heightPt: msg.heightPt,
      rotation: msg.rotation,
      autoClassification: out.classification,
      classification: out.classification,
      manualOverride: false,
      confidence: out.confidence,
      reasonCode: out.reasonCode,
      isRecurringLogoOnly: false,
      metrics: out.metrics,
    },
  };

  self.postMessage(response);
};
