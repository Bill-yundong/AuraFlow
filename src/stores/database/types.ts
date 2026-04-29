export interface Book {
  id: string;
  title: string;
  author: string;
  description: string;
  coverImage: string;
  category: string;
  tags: string[];
  
  totalPages: number;
  currentPage: number;
  progress: number;
  
  createdAt: number;
  lastReadAt: number;
  totalReadingTime: number;
  
  isFavorite: boolean;
  isArchived: boolean;
  isSynced: boolean;
  
  syncVersion: number;
  lastSyncAt: number;
  deletedAt?: number;
}

export interface Chapter {
  id: string;
  bookId: string;
  title: string;
  startPage: number;
  endPage: number;
  order: number;
  
  isCollapsed: boolean;
  createdAt: number;
}

export interface Highlight {
  id: string;
  bookId: string;
  chapterId?: string;
  pageNumber: number;
  
  startOffset: number;
  endOffset: number;
  selectedText: string;
  contextText: string;
  
  colorId: string;
  note?: string;
  tags: string[];
  
  createdAt: number;
  updatedAt: number;
  
  isDeleted: boolean;
  deletedAt?: number;
  
  syncVersion: number;
  isSynced: boolean;
}

export interface Annotation {
  id: string;
  bookId: string;
  chapterId?: string;
  pageNumber: number;
  
  highlightId?: string;
  
  x: number;
  y: number;
  width: number;
  height: number;
  
  content: string;
  type: 'text' | 'drawing' | 'sticker';
  
  createdAt: number;
  updatedAt: number;
  
  isDeleted: boolean;
  deletedAt?: number;
  
  syncVersion: number;
  isSynced: boolean;
}

export interface ReadingSession {
  id: string;
  bookId: string;
  startTime: number;
  endTime: number;
  duration: number;
  
  pagesRead: number[];
  startPage: number;
  endPage: number;
  
  attentionScore: number;
  focusScore: number;
  highlightCount: number;
  annotationCount: number;
  
  readingPattern: 'skimming' | 'scanning' | 'deep_reading' | 'reviewing';
  comprehensionEstimate: number;
  
  createdAt: number;
  isSynced: boolean;
  syncVersion: number;
}

export interface KnowledgePoint {
  id: string;
  bookId: string;
  chapterId?: string;
  highlightId?: string;
  
  contentHash: string;
  initialEncounterTime: number;
  lastReviewTime: number;
  reviewCount: number;
  
  currentRetention: number;
  targetRetention: number;
  optimalRetention: number;
  
  masteryLevel: 'novice' | 'familiar' | 'competent' | 'proficient' | 'expert' | 'master';
  confidence: number;
  
  nextOptimalReview: number;
  recommendedReviewDuration: number;
  recommendedReviewIntensity: 'light' | 'medium' | 'intensive';
  
  tags: string[];
  relatedHighlightIds: string[];
  
  createdAt: number;
  updatedAt: number;
  isSynced: boolean;
  syncVersion: number;
}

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
  
  createdAt: number;
  isSynced: boolean;
}

export interface RetentionCurvePoint {
  id: string;
  knowledgePointId: string;
  timestamp: number;
  retention: number;
  eventType: 'initial' | 'review' | 'application' | 'sleep' | 'measurement';
  source: string;
  
  createdAt: number;
}

export interface SyncLog {
  id: string;
  timestamp: number;
  direction: 'upload' | 'download' | 'bidirectional';
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  
  processedItems: {
    books: number;
    highlights: number;
    annotations: number;
    knowledgePoints: number;
    sessions: number;
  };
  
  errors?: string[];
  duration: number;
  
  createdAt: number;
}

export interface IncrementalSyncState {
  id: string;
  lastFullSyncAt: number;
  lastIncrementalSyncAt: number;
  
  latestVersion: {
    books: number;
    highlights: number;
    annotations: number;
    knowledgePoints: number;
    sessions: number;
  };
  
  pendingChanges: {
    books: string[];
    highlights: string[];
    annotations: string[];
    knowledgePoints: string[];
    sessions: string[];
  };
  
  isSyncing: boolean;
  lastSyncError?: string;
  
  updatedAt: number;
}

export interface ReadingSettings {
  id: string;
  userId: string;
  
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  
  theme: 'light' | 'dark' | 'sepia' | 'auto';
  backgroundColor: string;
  textColor: string;
  margin: { left: number; right: number; top: number; bottom: number };
  
  highlightColors: {
    id: string;
    name: string;
    color: string;
    textColor: string;
    isDefault: boolean;
  }[];
  
  autoSyncEnabled: boolean;
  syncInterval: number;
  backupEnabled: boolean;
  
  createdAt: number;
  updatedAt: number;
}

export interface DatabaseSchema {
  version: number;
  stores: {
    name: string;
    keyPath: string;
    indexes: { name: string; keyPath: string | string[]; unique?: boolean; multiEntry?: boolean }[];
  }[];
}

export const DATABASE_SCHEMA: DatabaseSchema = {
  version: 1,
  stores: [
    {
      name: 'books',
      keyPath: 'id',
      indexes: [
        { name: 'title', keyPath: 'title' },
        { name: 'author', keyPath: 'author' },
        { name: 'category', keyPath: 'category' },
        { name: 'tags', keyPath: 'tags', multiEntry: true },
        { name: 'lastReadAt', keyPath: 'lastReadAt' },
        { name: 'isFavorite', keyPath: 'isFavorite' },
        { name: 'isSynced', keyPath: 'isSynced' },
        { name: 'syncVersion', keyPath: 'syncVersion' }
      ]
    },
    {
      name: 'chapters',
      keyPath: 'id',
      indexes: [
        { name: 'bookId', keyPath: 'bookId' },
        { name: 'bookId_order', keyPath: ['bookId', 'order'], unique: true }
      ]
    },
    {
      name: 'highlights',
      keyPath: 'id',
      indexes: [
        { name: 'bookId', keyPath: 'bookId' },
        { name: 'bookId_page', keyPath: ['bookId', 'pageNumber'] },
        { name: 'colorId', keyPath: 'colorId' },
        { name: 'tags', keyPath: 'tags', multiEntry: true },
        { name: 'createdAt', keyPath: 'createdAt' },
        { name: 'isDeleted', keyPath: 'isDeleted' },
        { name: 'isSynced', keyPath: 'isSynced' },
        { name: 'syncVersion', keyPath: 'syncVersion' }
      ]
    },
    {
      name: 'annotations',
      keyPath: 'id',
      indexes: [
        { name: 'bookId', keyPath: 'bookId' },
        { name: 'bookId_page', keyPath: ['bookId', 'pageNumber'] },
        { name: 'highlightId', keyPath: 'highlightId' },
        { name: 'type', keyPath: 'type' },
        { name: 'createdAt', keyPath: 'createdAt' },
        { name: 'isDeleted', keyPath: 'isDeleted' },
        { name: 'isSynced', keyPath: 'isSynced' }
      ]
    },
    {
      name: 'readingSessions',
      keyPath: 'id',
      indexes: [
        { name: 'bookId', keyPath: 'bookId' },
        { name: 'startTime', keyPath: 'startTime' },
        { name: 'createdAt', keyPath: 'createdAt' },
        { name: 'isSynced', keyPath: 'isSynced' }
      ]
    },
    {
      name: 'knowledgePoints',
      keyPath: 'id',
      indexes: [
        { name: 'bookId', keyPath: 'bookId' },
        { name: 'highlightId', keyPath: 'highlightId' },
        { name: 'masteryLevel', keyPath: 'masteryLevel' },
        { name: 'nextOptimalReview', keyPath: 'nextOptimalReview' },
        { name: 'lastReviewTime', keyPath: 'lastReviewTime' },
        { name: 'tags', keyPath: 'tags', multiEntry: true },
        { name: 'isSynced', keyPath: 'isSynced' }
      ]
    },
    {
      name: 'cognitionHeatPoints',
      keyPath: 'id',
      indexes: [
        { name: 'bookId', keyPath: 'bookId' },
        { name: 'bookId_page', keyPath: ['bookId', 'pageNumber'] },
        { name: 'timestamp', keyPath: 'timestamp' },
        { name: 'eventType', keyPath: 'eventType' },
        { name: 'isSynced', keyPath: 'isSynced' }
      ]
    },
    {
      name: 'retentionCurvePoints',
      keyPath: 'id',
      indexes: [
        { name: 'knowledgePointId', keyPath: 'knowledgePointId' },
        { name: 'knowledgePointId_timestamp', keyPath: ['knowledgePointId', 'timestamp'] }
      ]
    },
    {
      name: 'syncLogs',
      keyPath: 'id',
      indexes: [
        { name: 'timestamp', keyPath: 'timestamp' },
        { name: 'status', keyPath: 'status' }
      ]
    },
    {
      name: 'syncState',
      keyPath: 'id',
      indexes: []
    },
    {
      name: 'readingSettings',
      keyPath: 'id',
      indexes: [
        { name: 'userId', keyPath: 'userId', unique: true }
      ]
    }
  ]
};

export type {
  Book as DatabaseBook,
  Chapter as DatabaseChapter,
  Highlight as DatabaseHighlight,
  Annotation as DatabaseAnnotation,
  ReadingSession as DatabaseReadingSession,
  KnowledgePoint as DatabaseKnowledgePoint,
  CognitionHeatPoint as DatabaseCognitionHeatPoint,
  RetentionCurvePoint as DatabaseRetentionCurvePoint,
  SyncLog as DatabaseSyncLog,
  IncrementalSyncState as DatabaseIncrementalSyncState,
  ReadingSettings as DatabaseReadingSettings
};
