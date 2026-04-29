import type {
  ReadingEvent,
  ReadingSession,
  BehaviorMetrics,
  ReadingPattern,
  SessionSummary
} from './readingBehavior.worker';

type WorkerMessageType = 
  | 'SESSION_STARTED'
  | 'SESSION_ENDED'
  | 'EVENT_RECORDED'
  | 'SESSION_DATA'
  | 'PATTERN_ANALYZED'
  | 'METRICS_CALCULATED'
  | 'BUFFER_CLEARED'
  | 'HEARTBEAT'
  | 'IDLE_DETECTED'
  | 'ERROR';

interface WorkerMessage {
  type: WorkerMessageType;
  payload?: unknown;
}

interface ReadingBehaviorManagerConfig {
  idleTimeout?: number;
  autoFlushInterval?: number;
  maxBufferSize?: number;
}

type EventCallback = (type: WorkerMessageType, payload?: unknown) => void;
type SessionCallback = (session: ReadingSession, summary: SessionSummary, pattern: ReadingPattern) => void;
type MetricsCallback = (metrics: BehaviorMetrics) => void;

const DEFAULT_CONFIG: Required<ReadingBehaviorManagerConfig> = {
  idleTimeout: 30000,
  autoFlushInterval: 60000,
  maxBufferSize: 1000
};

class ReadingBehaviorManager {
  private worker: Worker | null = null;
  private config: Required<ReadingBehaviorManagerConfig>;
  private eventCallbacks: Map<string, EventCallback> = new Map();
  private sessionEndedCallback: SessionCallback | null = null;
  private metricsCallback: MetricsCallback | null = null;
  private isInitialized: boolean = false;
  private currentSessionId: string | null = null;
  private autoFlushTimer: number | null = null;

  constructor(config?: ReadingBehaviorManagerConfig) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  async initialize(): Promise<boolean> {
    if (this.isInitialized) {
      console.warn('ReadingBehaviorManager already initialized');
      return true;
    }

    try {
      const workerModule = await import('./readingBehavior.worker?worker');
      this.worker = new workerModule.default();
      
      this.worker.addEventListener('message', this.handleWorkerMessage.bind(this));
      this.worker.addEventListener('error', this.handleWorkerError.bind(this));
      
      this.setConfig({ idleTimeout: this.config.idleTimeout });
      
      this.isInitialized = true;
      this.startAutoFlush();
      
      console.log('ReadingBehaviorManager initialized successfully');
      return true;
    } catch (error) {
      console.error('Failed to initialize ReadingBehaviorManager:', error);
      return false;
    }
  }

  terminate(): void {
    this.stopAutoFlush();
    
    if (this.currentSessionId) {
      this.endSession();
    }
    
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    
    this.isInitialized = false;
    this.currentSessionId = null;
    this.eventCallbacks.clear();
    this.sessionEndedCallback = null;
    this.metricsCallback = null;
    
    console.log('ReadingBehaviorManager terminated');
  }

  startSession(bookId: string): void {
    if (!this.isInitialized || !this.worker) {
      console.warn('ReadingBehaviorManager not initialized');
      return;
    }

    this.worker.postMessage({
      type: 'START_SESSION',
      payload: { bookId }
    });
  }

  endSession(): void {
    if (!this.isInitialized || !this.worker) {
      return;
    }

    this.worker.postMessage({
      type: 'END_SESSION'
    });
  }

  recordEvent(event: Omit<ReadingEvent, 'timestamp'> & { timestamp?: number }): void {
    if (!this.isInitialized || !this.worker) {
      return;
    }

    const fullEvent: ReadingEvent = {
      ...event,
      timestamp: event.timestamp || Date.now()
    };

    this.worker.postMessage({
      type: 'RECORD_EVENT',
      payload: { event: fullEvent }
    });
  }

  recordPageView(bookId: string, pageNumber: number): void {
    this.recordEvent({
      type: 'page_view',
      bookId,
      pageNumber
    });
  }

  recordScroll(bookId: string, pageNumber: number, direction: 'up' | 'down'): void {
    this.recordEvent({
      type: 'scroll',
      bookId,
      pageNumber,
      metadata: { direction }
    });
  }

  recordHighlight(bookId: string, pageNumber: number, highlightId: string): void {
    this.recordEvent({
      type: 'highlight',
      bookId,
      pageNumber,
      metadata: { highlightId }
    });
  }

  recordAnnotation(bookId: string, pageNumber: number, annotationId: string): void {
    this.recordEvent({
      type: 'annotation',
      bookId,
      pageNumber,
      metadata: { annotationId }
    });
  }

  recordSelection(bookId: string, pageNumber: number, textLength: number): void {
    this.recordEvent({
      type: 'selection',
      bookId,
      pageNumber,
      metadata: { textLength }
    });
  }

  getSessionData(): void {
    if (!this.isInitialized || !this.worker) {
      return;
    }

    this.worker.postMessage({
      type: 'GET_SESSION_DATA'
    });
  }

  analyzePattern(bookId: string): void {
    if (!this.isInitialized || !this.worker) {
      return;
    }

    this.worker.postMessage({
      type: 'ANALYZE_PATTERN',
      payload: { bookId }
    });
  }

  calculateMetrics(): void {
    if (!this.isInitialized || !this.worker) {
      return;
    }

    this.worker.postMessage({
      type: 'CALCULATE_METRICS'
    });
  }

  setConfig(config: Partial<ReadingBehaviorManagerConfig>): void {
    if (config.idleTimeout !== undefined) {
      this.config.idleTimeout = config.idleTimeout;
    }
    if (config.autoFlushInterval !== undefined) {
      this.config.autoFlushInterval = config.autoFlushInterval;
    }
    if (config.maxBufferSize !== undefined) {
      this.config.maxBufferSize = config.maxBufferSize;
    }

    if (this.isInitialized && this.worker && config.idleTimeout) {
      this.worker.postMessage({
        type: 'SET_CONFIG',
        payload: { config: { idleTimeout: config.idleTimeout } }
      });
    }
  }

  clearBuffer(): void {
    if (!this.isInitialized || !this.worker) {
      return;
    }

    this.worker.postMessage({
      type: 'CLEAR_BUFFER'
    });
  }

  onSessionEnded(callback: SessionCallback): void {
    this.sessionEndedCallback = callback;
  }

  onMetricsUpdated(callback: MetricsCallback): void {
    this.metricsCallback = callback;
  }

  on(eventType: WorkerMessageType, callback: EventCallback): void {
    this.eventCallbacks.set(eventType, callback);
  }

  off(eventType: WorkerMessageType): void {
    this.eventCallbacks.delete(eventType);
  }

  getCurrentSessionId(): string | null {
    return this.currentSessionId;
  }

  isReady(): boolean {
    return this.isInitialized && this.worker !== null;
  }

  private handleWorkerMessage(event: MessageEvent<WorkerMessage>): void {
    const { type, payload } = event.data;

    if (type === 'SESSION_STARTED' && payload) {
      const data = payload as { sessionId: string; bookId: string; startTime: number };
      this.currentSessionId = data.sessionId;
    }

    if (type === 'SESSION_ENDED' && payload) {
      const data = payload as {
        session: ReadingSession;
        summary: SessionSummary;
        pattern: ReadingPattern;
      };
      
      this.currentSessionId = null;
      
      if (this.sessionEndedCallback) {
        this.sessionEndedCallback(data.session, data.summary, data.pattern);
      }
    }

    if (type === 'METRICS_CALCULATED' && payload && this.metricsCallback) {
      const data = payload as { metrics: BehaviorMetrics };
      this.metricsCallback(data.metrics);
    }

    const callback = this.eventCallbacks.get(type);
    if (callback) {
      callback(type, payload);
    }
  }

  private handleWorkerError(error: ErrorEvent): void {
    console.error('ReadingBehaviorWorker error:', error);
    
    const callback = this.eventCallbacks.get('ERROR');
    if (callback) {
      callback('ERROR', { error: error.message });
    }
  }

  private startAutoFlush(): void {
    if (this.autoFlushTimer) {
      return;
    }

    this.autoFlushTimer = window.setInterval(() => {
      if (this.currentSessionId) {
        this.calculateMetrics();
      }
    }, this.config.autoFlushInterval);
  }

  private stopAutoFlush(): void {
    if (this.autoFlushTimer) {
      clearInterval(this.autoFlushTimer);
      this.autoFlushTimer = null;
    }
  }
}

let globalInstance: ReadingBehaviorManager | null = null;

export function getReadingBehaviorManager(
  config?: ReadingBehaviorManagerConfig
): ReadingBehaviorManager {
  if (!globalInstance) {
    globalInstance = new ReadingBehaviorManager(config);
  }
  return globalInstance;
}

export function destroyReadingBehaviorManager(): void {
  if (globalInstance) {
    globalInstance.terminate();
    globalInstance = null;
  }
}

export { ReadingBehaviorManager };
export type {
  ReadingEvent,
  ReadingSession,
  BehaviorMetrics,
  ReadingPattern,
  SessionSummary,
  ReadingBehaviorManagerConfig
};
