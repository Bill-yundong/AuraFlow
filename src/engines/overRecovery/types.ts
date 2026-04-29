export interface LearningSession {
  id: string;
  bookId: string;
  chapterId?: string;
  startTime: number;
  endTime: number;
  duration: number;
  
  attentionScore: number;
  focusScore: number;
  highlightCount: number;
  annotationCount: number;
  pagesRead: number[];
  
  readingPattern: 'skimming' | 'scanning' | 'deep_reading' | 'reviewing';
  comprehensionEstimate: number;
  
  metadata?: Record<string, unknown>;
}

export interface KnowledgePoint {
  id: string;
  bookId: string;
  chapterId?: string;
  contentHash: string;
  
  initialEncounterTime: number;
  lastReviewTime: number;
  reviewCount: number;
  
  currentRetention: number;
  targetRetention: number;
  optimalRetention: number;
  
  masteryLevel: MasteryLevel;
  confidence: number;
  
  relatedHighlightIds: string[];
  tags: string[];
}

export interface RetentionCurve {
  pointId: string;
  startTime: number;
  decayRate: number;
  halfLife: number;
  
  dataPoints: RetentionDataPoint[];
  predictedDecay: RetentionPrediction[];
}

export interface RetentionDataPoint {
  timestamp: number;
  retention: number;
  eventType: 'initial' | 'review' | 'application' | 'sleep' | 'measurement';
  source?: string;
}

export interface RetentionPrediction {
  timestamp: number;
  predictedRetention: number;
  confidenceInterval: [number, number];
}

export interface OverRecoveryCycle {
  id: string;
  pointId: string;
  
  cycleNumber: number;
  phase: OverRecoveryPhase;
  
  trainingStart: number;
  trainingEnd: number;
  fatiguePeakTime: number;
  recoveryStartTime: number;
  overRecoveryPeakTime: number;
  declineStartTime: number;
  
  trainingIntensity: number;
  recoveryQuality: number;
  overRecoveryGain: number;
  
  predictedNextOptimalReview: number;
}

export enum MasteryLevel {
  NOVICE = 'novice',
  FAMILIAR = 'familiar',
  COMPETENT = 'competent',
  PROFICIENT = 'proficient',
  EXPERT = 'expert',
  MASTER = 'master'
}

export enum OverRecoveryPhase {
  TRAINING = 'training',
  FATIGUE = 'fatigue',
  RECOVERY = 'recovery',
  OVER_RECOVERY = 'over_recovery',
  DECLINE = 'decline',
  STABLE = 'stable'
}

export interface KnowledgeInternalizationPrediction {
  pointId: string;
  
  currentPhase: OverRecoveryPhase;
  currentRetention: number;
  
  nextOptimalReviewTime: number;
  optimalReviewWindow: {
    start: number;
    peak: number;
    end: number;
  };
  
  predictedMasteryAtNextReview: MasteryLevel;
  predictedRetentionGain: number;
  
  ifMissed: {
    predictedRetention: number;
    predictedImpact: 'minor' | 'moderate' | 'significant' | 'severe';
  };
  
  recommendedReviewDuration: number;
  recommendedReviewIntensity: 'light' | 'medium' | 'intensive';
}

export interface OverRecoveryModelConfig {
  baseDecayRate: number;
  reviewBoostFactor: number;
  deepReadingMultiplier: number;
  annotationMultiplier: number;
  sleepMultiplier: number;
  
  masteryLevelThresholds: Record<MasteryLevel, number>;
  optimalReviewRatios: Record<MasteryLevel, number>;
  
  overRecoveryWindowDuration: number;
  fatigueDuration: number;
  recoveryDuration: number;
}

export const DEFAULT_OVER_RECOVERY_CONFIG: OverRecoveryModelConfig = {
  baseDecayRate: 0.05,
  reviewBoostFactor: 1.5,
  deepReadingMultiplier: 1.3,
  annotationMultiplier: 1.2,
  sleepMultiplier: 1.1,
  
  masteryLevelThresholds: {
    [MasteryLevel.NOVICE]: 0,
    [MasteryLevel.FAMILIAR]: 25,
    [MasteryLevel.COMPETENT]: 50,
    [MasteryLevel.PROFICIENT]: 75,
    [MasteryLevel.EXPERT]: 90,
    [MasteryLevel.MASTER]: 98
  },
  
  optimalReviewRatios: {
    [MasteryLevel.NOVICE]: 0.2,
    [MasteryLevel.FAMILIAR]: 0.35,
    [MasteryLevel.COMPETENT]: 0.5,
    [MasteryLevel.PROFICIENT]: 0.7,
    [MasteryLevel.EXPERT]: 0.85,
    [MasteryLevel.MASTER]: 0.95
  },
  
  overRecoveryWindowDuration: 24 * 60 * 60 * 1000,
  fatigueDuration: 30 * 60 * 1000,
  recoveryDuration: 2 * 60 * 60 * 1000
};

export interface CognitionHeatPoint {
  id: string;
  bookId: string;
  chapterId?: string;
  pageNumber: number;
  
  timestamp: number;
  duration: number;
  
  intensity: number;
  attentionScore: number;
  comprehensionEstimate: number;
  
  eventType: 'reading' | 'highlight' | 'annotation' | 'review' | 'scroll';
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CognitionHeatmap {
  bookId: string;
  chapterId?: string;
  pageNumber: number;
  
  heatPoints: CognitionHeatPoint[];
  aggregatedAt: number;
  
  intensityDistribution: {
    low: number;
    medium: number;
    high: number;
    veryHigh: number;
  };
  
  hotspots: Hotspot[];
}

export interface Hotspot {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  
  averageIntensity: number;
  maxIntensity: number;
  pointCount: number;
  
  dominantEventType: CognitionHeatPoint['eventType'];
  timeRange: { start: number; end: number };
}

export type {
  LearningSession as OverRecoveryLearningSession,
  KnowledgePoint as OverRecoveryKnowledgePoint,
  RetentionCurve as OverRecoveryRetentionCurve,
  RetentionDataPoint as OverRecoveryRetentionDataPoint,
  RetentionPrediction as OverRecoveryRetentionPrediction,
  OverRecoveryCycle as OverRecoveryCycle,
  KnowledgeInternalizationPrediction as OverRecoveryKnowledgeInternalizationPrediction,
  OverRecoveryModelConfig as OverRecoveryModelConfig,
  CognitionHeatPoint as OverRecoveryCognitionHeatPoint,
  CognitionHeatmap as OverRecoveryCognitionHeatmap,
  Hotspot as OverRecoveryHotspot
};
