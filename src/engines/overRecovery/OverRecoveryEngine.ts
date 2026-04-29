import {
  LearningSession,
  KnowledgePoint,
  RetentionCurve,
  RetentionDataPoint,
  OverRecoveryCycle,
  KnowledgeInternalizationPrediction,
  OverRecoveryModelConfig,
  DEFAULT_OVER_RECOVERY_CONFIG,
  MasteryLevel,
  OverRecoveryPhase,
  CognitionHeatPoint,
  CognitionHeatmap,
  Hotspot
} from './types';

class OverRecoveryEngine {
  private config: OverRecoveryModelConfig;
  private knowledgePoints: Map<string, KnowledgePoint> = new Map();
  private sessions: Map<string, LearningSession> = new Map();
  private cycles: Map<string, OverRecoveryCycle[]> = new Map();
  private retentionCurves: Map<string, RetentionCurve> = new Map();

  constructor(config?: Partial<OverRecoveryModelConfig>) {
    this.config = { ...DEFAULT_OVER_RECOVERY_CONFIG, ...config };
  }

  updateConfig(config: Partial<OverRecoveryModelConfig>): void {
    this.config = { ...this.config, ...config };
  }

  getConfig(): Readonly<OverRecoveryModelConfig> {
    return { ...this.config };
  }

  createKnowledgePoint(
    bookId: string,
    contentHash: string,
    options: Partial<Omit<KnowledgePoint, 'id' | 'bookId' | 'contentHash'>> = {}
  ): KnowledgePoint {
    const now = Date.now();
    
    const point: KnowledgePoint = {
      id: `kp_${now}_${Math.random().toString(36).substr(2, 9)}`,
      bookId,
      contentHash,
      initialEncounterTime: now,
      lastReviewTime: 0,
      reviewCount: 0,
      currentRetention: 0,
      targetRetention: 90,
      optimalRetention: 80,
      masteryLevel: MasteryLevel.NOVICE,
      confidence: 50,
      relatedHighlightIds: options.relatedHighlightIds || [],
      tags: options.tags || [],
      ...options
    };

    this.knowledgePoints.set(point.id, point);
    
    this.initializeRetentionCurve(point.id);
    this.createInitialCycle(point.id);

    return point;
  }

  getKnowledgePoint(pointId: string): KnowledgePoint | undefined {
    return this.knowledgePoints.get(pointId);
  }

  getKnowledgePointsForBook(bookId: string): KnowledgePoint[] {
    const points: KnowledgePoint[] = [];
    this.knowledgePoints.forEach((point) => {
      if (point.bookId === bookId) {
        points.push(point);
      }
    });
    return points;
  }

  recordLearningSession(session: Omit<LearningSession, 'id'>): LearningSession {
    const now = Date.now();
    
    const fullSession: LearningSession = {
      ...session,
      id: `session_${now}_${Math.random().toString(36).substr(2, 9)}`
    };

    this.sessions.set(fullSession.id, fullSession);
    this.processSessionImpact(fullSession);

    return fullSession;
  }

  processReview(
    pointId: string,
    reviewTime: number = Date.now(),
    reviewQuality: number = 0.8
  ): void {
    const point = this.knowledgePoints.get(pointId);
    if (!point) return;

    point.reviewCount++;
    point.lastReviewTime = reviewTime;

    const retentionBoost = this.calculateRetentionBoost(point, reviewQuality);
    point.currentRetention = Math.min(100, point.currentRetention + retentionBoost);

    point.masteryLevel = this.determineMasteryLevel(point.currentRetention);
    point.confidence = Math.min(100, point.confidence + 5);

    this.addRetentionDataPoint(pointId, {
      timestamp: reviewTime,
      retention: point.currentRetention,
      eventType: 'review'
    });

    this.createNewCycle(pointId, reviewTime, reviewQuality);
  }

  predictKnowledgeInternalization(pointId: string): KnowledgeInternalizationPrediction | null {
    const point = this.knowledgePoints.get(pointId);
    if (!point) return null;

    const now = Date.now();
    const curve = this.retentionCurves.get(pointId);
    const cycles = this.cycles.get(pointId) || [];
    const currentCycle = cycles[cycles.length - 1];

    const currentPhase = currentCycle 
      ? this.determineCurrentPhase(currentCycle, now)
      : OverRecoveryPhase.STABLE;

    const predictedRetention = this.predictRetentionAtTime(pointId, now);
    const optimalReviewTime = this.calculateOptimalReviewTime(point, currentCycle);
    
    const windowStart = optimalReviewTime - this.config.overRecoveryWindowDuration * 0.3;
    const windowPeak = optimalReviewTime;
    const windowEnd = optimalReviewTime + this.config.overRecoveryWindowDuration * 0.5;

    const nextMasteryLevel = this.predictMasteryAfterNextReview(point);
    const predictedGain = this.predictRetentionGain(point);

    const missedRetention = this.predictRetentionIfMissed(point, optimalReviewTime);
    const missedImpact = this.assessMissedImpact(point, missedRetention);

    return {
      pointId,
      currentPhase,
      currentRetention: predictedRetention,
      nextOptimalReviewTime: optimalReviewTime,
      optimalReviewWindow: {
        start: windowStart,
        peak: windowPeak,
        end: windowEnd
      },
      predictedMasteryAtNextReview: nextMasteryLevel,
      predictedRetentionGain: predictedGain,
      ifMissed: {
        predictedRetention: missedRetention,
        predictedImpact: missedImpact
      },
      recommendedReviewDuration: this.calculateRecommendedDuration(point),
      recommendedReviewIntensity: this.calculateRecommendedIntensity(point)
    };
  }

  predictAllKnowledgePoints(bookId?: string): KnowledgeInternalizationPrediction[] {
    const predictions: KnowledgeInternalizationPrediction[] = [];
    
    this.knowledgePoints.forEach((point) => {
      if (bookId && point.bookId !== bookId) return;
      
      const prediction = this.predictKnowledgeInternalization(point.id);
      if (prediction) {
        predictions.push(prediction);
      }
    });

    return predictions;
  }

  addCognitionHeatPoint(heatPoint: Omit<CognitionHeatPoint, 'id'>): CognitionHeatPoint {
    const now = Date.now();
    
    const fullPoint: CognitionHeatPoint = {
      ...heatPoint,
      id: `heat_${now}_${Math.random().toString(36).substr(2, 9)}`
    };

    const relatedPoints = this.getKnowledgePointsForBook(heatPoint.bookId);
    relatedPoints.forEach((point) => {
      if (heatPoint.eventType === 'highlight' || heatPoint.eventType === 'annotation') {
        const intensity = heatPoint.intensity / 100;
        const boost = intensity * 5;
        point.currentRetention = Math.min(100, point.currentRetention + boost);
        point.masteryLevel = this.determineMasteryLevel(point.currentRetention);
      }
    });

    return fullPoint;
  }

  generateCognitionHeatmap(
    bookId: string,
    pageNumber: number,
    heatPoints: CognitionHeatPoint[]
  ): CognitionHeatmap {
    const pageHeatPoints = heatPoints.filter(
      (hp) => hp.bookId === bookId && hp.pageNumber === pageNumber
    );

    const intensityDistribution = this.calculateIntensityDistribution(pageHeatPoints);
    const hotspots = this.detectHotspots(pageHeatPoints);

    return {
      bookId,
      pageNumber,
      heatPoints: pageHeatPoints,
      aggregatedAt: Date.now(),
      intensityDistribution,
      hotspots
    };
  }

  getRetentionCurve(pointId: string): RetentionCurve | undefined {
    return this.retentionCurves.get(pointId);
  }

  getOverRecoveryCycles(pointId: string): OverRecoveryCycle[] {
    return this.cycles.get(pointId) || [];
  }

  private initializeRetentionCurve(pointId: string): void {
    const now = Date.now();
    
    const curve: RetentionCurve = {
      pointId,
      startTime: now,
      decayRate: this.config.baseDecayRate,
      halfLife: this.calculateHalfLife(this.config.baseDecayRate),
      dataPoints: [
        {
          timestamp: now,
          retention: 0,
          eventType: 'initial'
        }
      ],
      predictedDecay: []
    };

    this.retentionCurves.set(pointId, curve);
  }

  private calculateHalfLife(decayRate: number): number {
    return Math.log(2) / decayRate;
  }

  private createInitialCycle(pointId: string): void {
    const now = Date.now();
    
    const cycle: OverRecoveryCycle = {
      id: `cycle_${now}_${Math.random().toString(36).substr(2, 9)}`,
      pointId,
      cycleNumber: 1,
      phase: OverRecoveryPhase.TRAINING,
      trainingStart: now,
      trainingEnd: now,
      fatiguePeakTime: now + this.config.fatigueDuration,
      recoveryStartTime: now + this.config.fatigueDuration,
      overRecoveryPeakTime: now + this.config.fatigueDuration + this.config.recoveryDuration,
      declineStartTime: now + this.config.fatigueDuration + this.config.recoveryDuration + this.config.overRecoveryWindowDuration,
      trainingIntensity: 0.5,
      recoveryQuality: 0.8,
      overRecoveryGain: 0,
      predictedNextOptimalReview: now + this.config.fatigueDuration + this.config.recoveryDuration
    };

    this.cycles.set(pointId, [cycle]);
  }

  private createNewCycle(pointId: string, reviewTime: number, quality: number): void {
    const existingCycles = this.cycles.get(pointId) || [];
    const lastCycle = existingCycles[existingCycles.length - 1];
    const point = this.knowledgePoints.get(pointId);
    
    if (!point) return;

    const cycleNumber = existingCycles.length + 1;
    const masteryMultiplier = this.getMasteryMultiplier(point.masteryLevel);
    
    const adjustedFatigueDuration = this.config.fatigueDuration * masteryMultiplier;
    const adjustedRecoveryDuration = this.config.recoveryDuration * masteryMultiplier;
    const adjustedWindowDuration = this.config.overRecoveryWindowDuration * masteryMultiplier;

    const cycle: OverRecoveryCycle = {
      id: `cycle_${reviewTime}_${Math.random().toString(36).substr(2, 9)}`,
      pointId,
      cycleNumber,
      phase: OverRecoveryPhase.TRAINING,
      trainingStart: reviewTime,
      trainingEnd: reviewTime,
      fatiguePeakTime: reviewTime + adjustedFatigueDuration,
      recoveryStartTime: reviewTime + adjustedFatigueDuration,
      overRecoveryPeakTime: reviewTime + adjustedFatigueDuration + adjustedRecoveryDuration,
      declineStartTime: reviewTime + adjustedFatigueDuration + adjustedRecoveryDuration + adjustedWindowDuration,
      trainingIntensity: quality,
      recoveryQuality: 0.8 + (quality * 0.2),
      overRecoveryGain: this.calculateOverRecoveryGain(point, quality, cycleNumber),
      predictedNextOptimalReview: reviewTime + adjustedFatigueDuration + adjustedRecoveryDuration
    };

    if (lastCycle) {
      lastCycle.phase = OverRecoveryPhase.STABLE;
    }

    existingCycles.push(cycle);
    this.cycles.set(pointId, existingCycles);
  }

  private getMasteryMultiplier(level: MasteryLevel): number {
    const multipliers: Record<MasteryLevel, number> = {
      [MasteryLevel.NOVICE]: 1.0,
      [MasteryLevel.FAMILIAR]: 1.5,
      [MasteryLevel.COMPETENT]: 2.0,
      [MasteryLevel.PROFICIENT]: 3.0,
      [MasteryLevel.EXPERT]: 5.0,
      [MasteryLevel.MASTER]: 10.0
    };
    return multipliers[level];
  }

  private calculateOverRecoveryGain(
    point: KnowledgePoint,
    quality: number,
    cycleNumber: number
  ): number {
    const baseGain = 10 * quality;
    const cycleBonus = Math.log(cycleNumber + 1) * 2;
    const masteryBonus = (point.masteryLevel === MasteryLevel.EXPERT ? 1.5 : 1);
    
    return baseGain * masteryBonus + cycleBonus;
  }

  private processSessionImpact(session: LearningSession): void {
    const bookPoints = this.getKnowledgePointsForBook(session.bookId);
    
    const sessionIntensity = this.calculateSessionIntensity(session);
    
    bookPoints.forEach((point) => {
      const isRelated = session.pagesRead.some((page) => {
        return point.relatedHighlightIds.length > 0;
      });

      if (isRelated || session.readingPattern === 'deep_reading') {
        const baseBoost = sessionIntensity * 10;
        
        let multiplier = 1;
        if (session.readingPattern === 'deep_reading') {
          multiplier *= this.config.deepReadingMultiplier;
        }
        if (session.annotationCount > 0) {
          multiplier *= this.config.annotationMultiplier;
        }

        const finalBoost = baseBoost * multiplier;
        point.currentRetention = Math.min(100, point.currentRetention + finalBoost);
        point.masteryLevel = this.determineMasteryLevel(point.currentRetention);
        point.confidence = Math.min(100, point.confidence + sessionIntensity * 10);
      }
    });
  }

  private calculateSessionIntensity(session: LearningSession): number {
    let intensity = 0.3;
    
    intensity += (session.attentionScore / 100) * 0.3;
    intensity += (session.focusScore / 100) * 0.2;
    
    if (session.readingPattern === 'deep_reading') intensity += 0.2;
    else if (session.readingPattern === 'reviewing') intensity += 0.15;
    
    intensity += (session.highlightCount * 0.05);
    intensity += (session.annotationCount * 0.08);
    intensity += (session.comprehensionEstimate / 100) * 0.2;

    return Math.min(1, intensity);
  }

  private calculateRetentionBoost(point: KnowledgePoint, reviewQuality: number): number {
    const baseBoost = 15 * reviewQuality;
    const cycleBonus = Math.log(point.reviewCount + 1) * 5;
    const masteryBonus = this.getMasteryMultiplier(point.masteryLevel) * 0.5;
    
    return baseBoost + cycleBonus + masteryBonus;
  }

  private determineMasteryLevel(retention: number): MasteryLevel {
    const thresholds = this.config.masteryLevelThresholds;
    
    if (retention >= thresholds[MasteryLevel.MASTER]) return MasteryLevel.MASTER;
    if (retention >= thresholds[MasteryLevel.EXPERT]) return MasteryLevel.EXPERT;
    if (retention >= thresholds[MasteryLevel.PROFICIENT]) return MasteryLevel.PROFICIENT;
    if (retention >= thresholds[MasteryLevel.COMPETENT]) return MasteryLevel.COMPETENT;
    if (retention >= thresholds[MasteryLevel.FAMILIAR]) return MasteryLevel.FAMILIAR;
    return MasteryLevel.NOVICE;
  }

  private determineCurrentPhase(cycle: OverRecoveryCycle, now: number): OverRecoveryPhase {
    if (now < cycle.trainingEnd) return OverRecoveryPhase.TRAINING;
    if (now < cycle.fatiguePeakTime) return OverRecoveryPhase.FATIGUE;
    if (now < cycle.overRecoveryPeakTime) return OverRecoveryPhase.RECOVERY;
    if (now < cycle.declineStartTime) return OverRecoveryPhase.OVER_RECOVERY;
    return OverRecoveryPhase.DECLINE;
  }

  private calculateOptimalReviewTime(point: KnowledgePoint, cycle: OverRecoveryCycle | undefined): number {
    if (!cycle) return Date.now() + 24 * 60 * 60 * 1000;
    
    const ratio = this.config.optimalReviewRatios[point.masteryLevel];
    const baseTime = cycle.overRecoveryPeakTime;
    const windowDuration = this.config.overRecoveryWindowDuration * this.getMasteryMultiplier(point.masteryLevel);
    
    return baseTime + (windowDuration * ratio);
  }

  private predictRetentionAtTime(pointId: string, time: number): number {
    const curve = this.retentionCurves.get(pointId);
    const point = this.knowledgePoints.get(pointId);
    
    if (!curve || !point) return 0;

    const lastDataPoint = curve.dataPoints[curve.dataPoints.length - 1];
    if (!lastDataPoint) return point.currentRetention;

    const timeDiff = (time - lastDataPoint.timestamp) / (60 * 60 * 1000);
    const decayRate = this.calculateDynamicDecayRate(point);
    
    const retention = lastDataPoint.retention * Math.exp(-decayRate * timeDiff);
    
    return Math.max(0, Math.min(100, retention));
  }

  private calculateDynamicDecayRate(point: KnowledgePoint): number {
    const baseRate = this.config.baseDecayRate;
    const masteryFactor = 1 / this.getMasteryMultiplier(point.masteryLevel);
    const reviewFactor = 1 / (1 + point.reviewCount * 0.1);
    
    return baseRate * masteryFactor * reviewFactor;
  }

  private predictMasteryAfterNextReview(point: KnowledgePoint): MasteryLevel {
    const predictedGain = this.predictRetentionGain(point);
    const predictedRetention = Math.min(100, point.currentRetention + predictedGain);
    return this.determineMasteryLevel(predictedRetention);
  }

  private predictRetentionGain(point: KnowledgePoint): number {
    const baseGain = 15;
    const reviewBonus = point.reviewCount * 2;
    const masteryBonus = (point.masteryLevel === MasteryLevel.EXPERT ? 5 : 0);
    const confidenceBonus = (point.confidence / 100) * 10;
    
    return baseGain + reviewBonus + masteryBonus + confidenceBonus;
  }

  private predictRetentionIfMissed(point: KnowledgePoint, optimalTime: number): number {
    const curve = this.retentionCurves.get(point.id);
    if (!curve) return point.currentRetention;

    const now = Date.now();
    const missedTime = optimalTime + this.config.overRecoveryWindowDuration;
    
    if (now < missedTime) {
      return this.predictRetentionAtTime(point.id, missedTime);
    }
    
    const timeDiff = (now - optimalTime) / (60 * 60 * 1000);
    const decayRate = this.calculateDynamicDecayRate(point);
    
    return point.currentRetention * Math.exp(-decayRate * timeDiff * 2);
  }

  private assessMissedImpact(
    point: KnowledgePoint,
    predictedRetention: number
  ): 'minor' | 'moderate' | 'significant' | 'severe' {
    const retentionLoss = point.currentRetention - predictedRetention;
    const lossPercentage = (retentionLoss / point.currentRetention) * 100;

    if (lossPercentage < 10) return 'minor';
    if (lossPercentage < 25) return 'moderate';
    if (lossPercentage < 50) return 'significant';
    return 'severe';
  }

  private calculateRecommendedDuration(point: KnowledgePoint): number {
    const baseDuration = 5 * 60 * 1000;
    const masteryFactor = this.getMasteryMultiplier(point.masteryLevel);
    const retentionFactor = (100 - point.currentRetention) / 100 + 0.5;
    
    return baseDuration * masteryFactor * retentionFactor;
  }

  private calculateRecommendedIntensity(point: KnowledgePoint): 'light' | 'medium' | 'intensive' {
    if (point.currentRetention >= 70) return 'light';
    if (point.currentRetention >= 40) return 'medium';
    return 'intensive';
  }

  private addRetentionDataPoint(pointId: string, dataPoint: Omit<RetentionDataPoint, 'source'> & { source?: string }): void {
    const curve = this.retentionCurves.get(pointId);
    if (!curve) return;

    const fullPoint: RetentionDataPoint = {
      ...dataPoint,
      source: dataPoint.source || 'engine'
    };

    curve.dataPoints.push(fullPoint);
    this.updatePredictedDecay(pointId);
  }

  private updatePredictedDecay(pointId: string): void {
    const curve = this.retentionCurves.get(pointId);
    const point = this.knowledgePoints.get(pointId);
    
    if (!curve || !point) return;

    const lastPoint = curve.dataPoints[curve.dataPoints.length - 1];
    if (!lastPoint) return;

    const predictions: RetentionPrediction[] = [];
    const decayRate = this.calculateDynamicDecayRate(point);
    const now = Date.now();
    
    for (let i = 0; i <= 168; i += 12) {
      const predictionTime = now + i * 60 * 60 * 1000;
      const timeDiff = (predictionTime - lastPoint.timestamp) / (60 * 60 * 1000);
      
      if (timeDiff > 0) {
        const predictedRetention = lastPoint.retention * Math.exp(-decayRate * timeDiff);
        const stdDev = predictedRetention * 0.1;
        
        predictions.push({
          timestamp: predictionTime,
          predictedRetention: Math.max(0, Math.min(100, predictedRetention)),
          confidenceInterval: [
            Math.max(0, predictedRetention - stdDev),
            Math.min(100, predictedRetention + stdDev)
          ]
        });
      }
    }

    curve.predictedDecay = predictions;
  }

  private calculateIntensityDistribution(heatPoints: CognitionHeatPoint[]): CognitionHeatmap['intensityDistribution'] {
    const distribution = { low: 0, medium: 0, high: 0, veryHigh: 0 };
    
    heatPoints.forEach((point) => {
      if (point.intensity < 25) distribution.low++;
      else if (point.intensity < 50) distribution.medium++;
      else if (point.intensity < 75) distribution.high++;
      else distribution.veryHigh++;
    });

    return distribution;
  }

  private detectHotspots(heatPoints: CognitionHeatPoint[]): Hotspot[] {
    if (heatPoints.length === 0) return [];

    const gridSize = 50;
    const grid: Map<string, CognitionHeatPoint[]> = new Map();

    heatPoints.forEach((point) => {
      const gridX = Math.floor(point.x / gridSize);
      const gridY = Math.floor(point.y / gridSize);
      const key = `${gridX},${gridY}`;
      
      if (!grid.has(key)) {
        grid.set(key, []);
      }
      grid.get(key)!.push(point);
    });

    const hotspots: Hotspot[] = [];
    let hotspotIndex = 0;

    grid.forEach((points, key) => {
      if (points.length >= 3) {
        const avgIntensity = points.reduce((sum, p) => sum + p.intensity, 0) / points.length;
        const maxIntensity = Math.max(...points.map((p) => p.intensity));
        
        const eventCounts: Record<string, number> = {};
        points.forEach((p) => {
          eventCounts[p.eventType] = (eventCounts[p.eventType] || 0) + 1;
        });
        
        const dominantEventType = Object.entries(eventCounts)
          .sort((a, b) => b[1] - a[1])[0][0] as CognitionHeatPoint['eventType'];

        const minX = Math.min(...points.map((p) => p.x));
        const minY = Math.min(...points.map((p) => p.y));
        const maxX = Math.max(...points.map((p) => p.x + p.width));
        const maxY = Math.max(...points.map((p) => p.y + p.height));
        
        const timestamps = points.map((p) => p.timestamp);
        const startTime = Math.min(...timestamps);
        const endTime = Math.max(...timestamps);

        hotspots.push({
          id: `hotspot_${hotspotIndex++}`,
          x: minX,
          y: minY,
          width: maxX - minX,
          height: maxY - minY,
          averageIntensity: avgIntensity,
          maxIntensity,
          pointCount: points.length,
          dominantEventType,
          timeRange: { start: startTime, end: endTime }
        });
      }
    });

    return hotspots.sort((a, b) => b.maxIntensity - a.maxIntensity);
  }
}

let globalInstance: OverRecoveryEngine | null = null;

export function getOverRecoveryEngine(config?: Partial<OverRecoveryModelConfig>): OverRecoveryEngine {
  if (!globalInstance) {
    globalInstance = new OverRecoveryEngine(config);
  }
  return globalInstance;
}

export function destroyOverRecoveryEngine(): void {
  globalInstance = null;
}

export { OverRecoveryEngine };
