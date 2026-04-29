interface ReadingEvent {
  type: 'page_view' | 'scroll' | 'highlight' | 'annotation' | 'selection' | 'idle';
  timestamp: number;
  bookId: string;
  pageNumber: number;
  duration?: number;
  metadata?: Record<string, unknown>;
}

interface ReadingSession {
  id: string;
  bookId: string;
  startTime: number;
  endTime: number;
  events: ReadingEvent[];
  totalDuration: number;
  pagesRead: number[];
  highlightsCount: number;
  annotationsCount: number;
}

interface BehaviorMetrics {
  readingSpeed: number;
  attentionScore: number;
  comprehensionEstimate: number;
  focusDuration: number;
  distractionCount: number;
  pageDwellTimes: Record<number, number>;
  scrollPattern: 'linear' | 'scanning' | 'deep_reading';
  highlightDensity: number;
}

interface ReadingPattern {
  id: string;
  bookId: string;
  pattern: 'skimming' | 'scanning' | 'deep_reading' | 'reviewing';
  confidence: number;
  detectedAt: number;
  metrics: BehaviorMetrics;
}

interface SessionSummary {
  sessionId: string;
  bookId: string;
  date: string;
  totalMinutes: number;
  pagesRead: number;
  highlightsCreated: number;
  effectiveReadingTime: number;
  efficiencyScore: number;
  focusScore: number;
}

let eventBuffer: ReadingEvent[] = [];
let currentSession: ReadingSession | null = null;
let sessionStartTimestamp: number = 0;
let lastActiveTimestamp: number = 0;
let idleTimeout: number = 30000;
let analyticsInterval: number | null = null;

const self = globalThis as unknown as Worker;

self.addEventListener('message', (event: MessageEvent) => {
  const { type, payload } = event.data;
  
  switch (type) {
    case 'START_SESSION':
      startSession(payload.bookId);
      break;
      
    case 'END_SESSION':
      endSession();
      break;
      
    case 'RECORD_EVENT':
      recordEvent(payload.event);
      break;
      
    case 'GET_SESSION_DATA':
      getSessionData();
      break;
      
    case 'ANALYZE_PATTERN':
      analyzePattern(payload.bookId);
      break;
      
    case 'CALCULATE_METRICS':
      calculateMetrics();
      break;
      
    case 'SET_CONFIG':
      setConfig(payload.config);
      break;
      
    case 'CLEAR_BUFFER':
      clearBuffer();
      break;
  }
});

function startSession(bookId: string): void {
  const now = Date.now();
  
  currentSession = {
    id: generateSessionId(),
    bookId,
    startTime: now,
    endTime: 0,
    events: [],
    totalDuration: 0,
    pagesRead: [],
    highlightsCount: 0,
    annotationsCount: 0
  };
  
  sessionStartTimestamp = now;
  lastActiveTimestamp = now;
  eventBuffer = [];
  
  startAnalyticsInterval();
  
  self.postMessage({
    type: 'SESSION_STARTED',
    payload: {
      sessionId: currentSession.id,
      bookId,
      startTime: now
    }
  });
}

function endSession(): void {
  if (!currentSession) return;
  
  stopAnalyticsInterval();
  
  const now = Date.now();
  currentSession.endTime = now;
  currentSession.totalDuration = now - currentSession.startTime;
  
  const summary = generateSessionSummary(currentSession);
  const pattern = detectReadingPattern(currentSession);
  
  self.postMessage({
    type: 'SESSION_ENDED',
    payload: {
      session: currentSession,
      summary,
      pattern,
      eventCount: eventBuffer.length
    }
  });
  
  eventBuffer = [];
  currentSession = null;
}

function recordEvent(event: ReadingEvent): void {
  if (!currentSession) return;
  
  event.timestamp = event.timestamp || Date.now();
  eventBuffer.push(event);
  currentSession.events.push(event);
  lastActiveTimestamp = event.timestamp;
  
  if (event.type === 'page_view') {
    const pageNum = event.pageNumber;
    if (!currentSession.pagesRead.includes(pageNum)) {
      currentSession.pagesRead.push(pageNum);
    }
  }
  
  if (event.type === 'highlight') {
    currentSession.highlightsCount++;
  }
  
  if (event.type === 'annotation') {
    currentSession.annotationsCount++;
  }
  
  checkIdleState();
  
  self.postMessage({
    type: 'EVENT_RECORDED',
    payload: {
      eventType: event.type,
      count: eventBuffer.length
    }
  });
}

function getSessionData(): void {
  if (!currentSession) {
    self.postMessage({
      type: 'SESSION_DATA',
      payload: null
    });
    return;
  }
  
  const now = Date.now();
  const currentDuration = now - currentSession.startTime;
  
  self.postMessage({
    type: 'SESSION_DATA',
    payload: {
      session: {
        ...currentSession,
        totalDuration: currentDuration
      },
      eventCount: eventBuffer.length,
      currentDuration,
      isIdle: now - lastActiveTimestamp > idleTimeout
    }
  });
}

function analyzePattern(bookId: string): void {
  const bookEvents = eventBuffer.filter(e => e.bookId === bookId);
  
  if (bookEvents.length === 0) {
    self.postMessage({
      type: 'PATTERN_ANALYZED',
      payload: null
    });
    return;
  }
  
  const metrics = calculateBehaviorMetrics(bookEvents);
  const pattern = determineReadingPattern(metrics);
  
  const readingPattern: ReadingPattern = {
    id: `pattern_${Date.now()}`,
    bookId,
    pattern,
    confidence: calculatePatternConfidence(metrics, pattern),
    detectedAt: Date.now(),
    metrics
  };
  
  self.postMessage({
    type: 'PATTERN_ANALYZED',
    payload: readingPattern
  });
}

function calculateMetrics(): void {
  if (!currentSession || eventBuffer.length === 0) {
    self.postMessage({
      type: 'METRICS_CALCULATED',
      payload: null
    });
    return;
  }
  
  const metrics = calculateBehaviorMetrics(eventBuffer);
  
  self.postMessage({
    type: 'METRICS_CALCULATED',
    payload: {
      metrics,
      sessionId: currentSession.id,
      eventCount: eventBuffer.length
    }
  });
}

function setConfig(config: { idleTimeout?: number }): void {
  if (config.idleTimeout !== undefined) {
    idleTimeout = config.idleTimeout;
  }
}

function clearBuffer(): void {
  eventBuffer = [];
  if (currentSession) {
    currentSession.events = [];
  }
  
  self.postMessage({
    type: 'BUFFER_CLEARED',
    payload: {
      clearedAt: Date.now()
    }
  });
}

function generateSessionId(): string {
  return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

function startAnalyticsInterval(): void {
  if (analyticsInterval) return;
  
  analyticsInterval = window.setInterval(() => {
    if (!currentSession) return;
    
    const now = Date.now();
    const isIdle = now - lastActiveTimestamp > idleTimeout;
    
    self.postMessage({
      type: 'HEARTBEAT',
      payload: {
        isIdle,
        idleDuration: isIdle ? now - lastActiveTimestamp : 0,
        currentDuration: now - currentSession.startTime,
        eventCount: eventBuffer.length
      }
    });
    
    if (isIdle) {
      recordEvent({
        type: 'idle',
        timestamp: now,
        bookId: currentSession.bookId,
        pageNumber: currentSession.pagesRead[currentSession.pagesRead.length - 1] || 1
      });
    }
  }, 5000);
}

function stopAnalyticsInterval(): void {
  if (analyticsInterval) {
    clearInterval(analyticsInterval);
    analyticsInterval = null;
  }
}

function checkIdleState(): void {
  if (!currentSession) return;
  
  const now = Date.now();
  const timeSinceLastActive = now - lastActiveTimestamp;
  
  if (timeSinceLastActive > idleTimeout) {
    self.postMessage({
      type: 'IDLE_DETECTED',
      payload: {
        duration: timeSinceLastActive,
        lastActivity: lastActiveTimestamp
      }
    });
  }
}

function calculateBehaviorMetrics(events: ReadingEvent[]): BehaviorMetrics {
  if (events.length === 0) {
    return {
      readingSpeed: 0,
      attentionScore: 0,
      comprehensionEstimate: 0,
      focusDuration: 0,
      distractionCount: 0,
      pageDwellTimes: {},
      scrollPattern: 'linear',
      highlightDensity: 0
    };
  }

  const sortedEvents = [...events].sort((a, b) => a.timestamp - b.timestamp);
  const pageViewEvents = sortedEvents.filter(e => e.type === 'page_view');
  const highlightEvents = sortedEvents.filter(e => e.type === 'highlight');
  const scrollEvents = sortedEvents.filter(e => e.type === 'scroll');
  
  const pageDwellTimes: Record<number, number> = {};
  let totalReadingTime = 0;
  
  for (let i = 0; i < pageViewEvents.length - 1; i++) {
    const current = pageViewEvents[i];
    const next = pageViewEvents[i + 1];
    const dwellTime = next.timestamp - current.timestamp;
    
    pageDwellTimes[current.pageNumber] = (pageDwellTimes[current.pageNumber] || 0) + dwellTime;
    totalReadingTime += dwellTime;
  }
  
  if (pageViewEvents.length > 0) {
    const lastPage = pageViewEvents[pageViewEvents.length - 1];
    const endTime = sortedEvents[sortedEvents.length - 1].timestamp;
    const lastDwellTime = endTime - lastPage.timestamp;
    
    if (lastDwellTime > 0 && lastDwellTime < 300000) {
      pageDwellTimes[lastPage.pageNumber] = (pageDwellTimes[lastPage.pageNumber] || 0) + lastDwellTime;
      totalReadingTime += lastDwellTime;
    }
  }
  
  const uniquePages = new Set(pageViewEvents.map(e => e.pageNumber)).size;
  const readingSpeed = uniquePages > 0 && totalReadingTime > 0 
    ? (uniquePages / (totalReadingTime / 60000)) 
    : 0;
  
  const avgDwellTime = uniquePages > 0 
    ? totalReadingTime / uniquePages 
    : 0;
  
  const attentionScore = calculateAttentionScore(avgDwellTime, highlightEvents.length, uniquePages);
  
  const highlightDensity = uniquePages > 0 
    ? highlightEvents.length / uniquePages 
    : 0;
  
  const comprehensionEstimate = calculateComprehensionEstimate(
    highlightDensity,
    avgDwellTime,
    scrollEvents
  );
  
  const distractionCount = calculateDistractionCount(sortedEvents);
  const focusDuration = totalReadingTime - distractionCount * 10000;
  
  const scrollPattern = analyzeScrollPattern(scrollEvents);

  return {
    readingSpeed,
    attentionScore,
    comprehensionEstimate,
    focusDuration: Math.max(0, focusDuration),
    distractionCount,
    pageDwellTimes,
    scrollPattern,
    highlightDensity
  };
}

function calculateAttentionScore(
  avgDwellTime: number,
  highlightCount: number,
  pageCount: number
): number {
  let score = 50;
  
  if (avgDwellTime > 60000) {
    score += 20;
  } else if (avgDwellTime > 30000) {
    score += 10;
  } else if (avgDwellTime < 10000) {
    score -= 20;
  }
  
  if (highlightCount > 0) {
    const density = pageCount > 0 ? highlightCount / pageCount : 0;
    score += Math.min(20, density * 10);
  }
  
  return Math.max(0, Math.min(100, score));
}

function calculateComprehensionEstimate(
  highlightDensity: number,
  avgDwellTime: number,
  scrollEvents: ReadingEvent[]
): number {
  let estimate = 50;
  
  if (highlightDensity > 0.5) {
    estimate += 20;
  } else if (highlightDensity > 0.2) {
    estimate += 10;
  }
  
  if (avgDwellTime > 60000) {
    estimate += 15;
  } else if (avgDwellTime > 30000) {
    estimate += 5;
  }
  
  const backtracks = scrollEvents.filter((e, i, arr) => {
    if (i === 0) return false;
    const prev = arr[i - 1];
    const currentMeta = e.metadata as { direction?: string } || {};
    const prevMeta = prev.metadata as { direction?: string } || {};
    return currentMeta.direction === 'up' && prevMeta.direction === 'down';
  }).length;
  
  if (backtracks > 0) {
    estimate += Math.min(15, backtracks * 3);
  }
  
  return Math.max(0, Math.min(100, estimate));
}

function calculateDistractionCount(events: ReadingEvent[]): number {
  let distractions = 0;
  let lastEventTime = 0;
  
  for (const event of events) {
    if (lastEventTime > 0) {
      const gap = event.timestamp - lastEventTime;
      if (gap > 60000) {
        distractions++;
      }
    }
    lastEventTime = event.timestamp;
  }
  
  return distractions;
}

function analyzeScrollPattern(scrollEvents: ReadingEvent[]): 'linear' | 'scanning' | 'deep_reading' {
  if (scrollEvents.length < 3) return 'linear';
  
  let directionChanges = 0;
  let lastDirection: string | null = null;
  
  for (const event of scrollEvents) {
    const meta = event.metadata as { direction?: string } || {};
    const direction = meta.direction;
    
    if (lastDirection && direction && direction !== lastDirection) {
      directionChanges++;
    }
    lastDirection = direction || null;
  }
  
  const changeRatio = directionChanges / scrollEvents.length;
  
  if (changeRatio > 0.3) {
    return 'deep_reading';
  } else if (changeRatio > 0.1) {
    return 'scanning';
  }
  
  return 'linear';
}

function determineReadingPattern(metrics: BehaviorMetrics): ReadingPattern['pattern'] {
  if (metrics.attentionScore > 70 && metrics.comprehensionEstimate > 60) {
    return 'deep_reading';
  }
  
  if (metrics.readingSpeed > 3 && metrics.attentionScore < 50) {
    return 'skimming';
  }
  
  if (metrics.highlightDensity > 0.3 && metrics.attentionScore > 60) {
    return 'reviewing';
  }
  
  return 'scanning';
}

function calculatePatternConfidence(
  metrics: BehaviorMetrics,
  pattern: ReadingPattern['pattern']
): number {
  let confidence = 50;
  
  switch (pattern) {
    case 'deep_reading':
      if (metrics.attentionScore > 70) confidence += 20;
      if (metrics.comprehensionEstimate > 60) confidence += 15;
      if (metrics.highlightDensity > 0.3) confidence += 15;
      break;
      
    case 'skimming':
      if (metrics.readingSpeed > 3) confidence += 25;
      if (metrics.attentionScore < 50) confidence += 20;
      if (metrics.highlightDensity < 0.1) confidence += 15;
      break;
      
    case 'reviewing':
      if (metrics.highlightDensity > 0.3) confidence += 30;
      if (metrics.scrollPattern === 'deep_reading') confidence += 20;
      break;
      
    case 'scanning':
      confidence += 10;
      break;
  }
  
  return Math.min(100, confidence);
}

function generateSessionSummary(session: ReadingSession): SessionSummary {
  const events = session.events;
  const pageViewEvents = events.filter(e => e.type === 'page_view');
  const uniquePages = new Set(pageViewEvents.map(e => e.pageNumber)).size;
  
  const totalMinutes = Math.round(session.totalDuration / 60000 * 10) / 10;
  
  const effectiveReadingTime = calculateEffectiveReadingTime(events);
  const efficiencyScore = totalMinutes > 0 
    ? Math.round((effectiveReadingTime / session.totalDuration) * 100) 
    : 0;
  
  const metrics = calculateBehaviorMetrics(events);
  
  return {
    sessionId: session.id,
    bookId: session.bookId,
    date: new Date(session.startTime).toISOString().split('T')[0],
    totalMinutes,
    pagesRead: uniquePages,
    highlightsCreated: session.highlightsCount,
    effectiveReadingTime: Math.round(effectiveReadingTime / 60000 * 10) / 10,
    efficiencyScore,
    focusScore: metrics.attentionScore
  };
}

function calculateEffectiveReadingTime(events: ReadingEvent[]): number {
  if (events.length < 2) return 0;
  
  const sorted = [...events].sort((a, b) => a.timestamp - b.timestamp);
  let effectiveTime = 0;
  
  for (let i = 1; i < sorted.length; i++) {
    const gap = sorted[i].timestamp - sorted[i - 1].timestamp;
    if (gap < 60000) {
      effectiveTime += gap;
    }
  }
  
  return effectiveTime;
}

export type {
  ReadingEvent,
  ReadingSession,
  BehaviorMetrics,
  ReadingPattern,
  SessionSummary
};
