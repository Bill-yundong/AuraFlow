export interface HighlightColor {
  id: string;
  name: string;
  backgroundColor: string;
  textColor: string;
  opacity: number;
  category: 'important' | 'interesting' | 'question' | 'note' | 'custom';
}

export interface Highlight {
  id: string;
  bookId: string;
  chapterId: string;
  pageNumber: number;
  
  startChunkIndex: number;
  startOffset: number;
  endChunkIndex: number;
  endOffset: number;
  
  text: string;
  colorId: string;
  color: HighlightColor;
  
  note?: string;
  tags: string[];
  
  createdAt: number;
  updatedAt: number;
  lastReadAt: number;
  
  metadata: {
    x: number;
    y: number;
    width: number;
    height: number;
    lineHeight: number;
  }[];
  
  isDeleted?: boolean;
  syncStatus: 'synced' | 'pending' | 'error';
  version: number;
}

export interface Annotation {
  id: string;
  bookId: string;
  highlightId?: string;
  
  x: number;
  y: number;
  pageNumber: number;
  
  type: 'sticky-note' | 'underline' | 'comment' | 'drawing';
  content: string;
  
  color: string;
  fontSize?: number;
  fontFamily?: string;
  
  createdAt: number;
  updatedAt: number;
  
  isResolved?: boolean;
  resolvedAt?: number;
  resolvedBy?: string;
  
  replies: AnnotationReply[];
  
  syncStatus: 'synced' | 'pending' | 'error';
}

export interface AnnotationReply {
  id: string;
  content: string;
  authorId: string;
  authorName: string;
  createdAt: number;
  updatedAt: number;
}

export interface HighlightQuery {
  bookId?: string;
  chapterId?: string;
  pageNumber?: number;
  colorId?: string;
  tags?: string[];
  text?: string;
  startDate?: number;
  endDate?: number;
  isDeleted?: boolean;
  sortBy?: 'createdAt' | 'updatedAt' | 'pageNumber' | 'text';
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export interface HighlightStatistics {
  totalHighlights: number;
  totalAnnotations: number;
  highlightsByColor: Record<string, number>;
  highlightsByBook: Record<string, number>;
  highlightsByPage: Record<number, number>;
  mostHighlightedPages: { pageNumber: number; count: number }[];
  averageHighlightsPerPage: number;
  mostUsedTags: { tag: string; count: number }[];
  readingStreak: number;
  lastHighlightDate: number | null;
  firstHighlightDate: number | null;
}

export interface HighlightRenderRegion {
  x: number;
  y: number;
  width: number;
  height: number;
  highlight: Highlight;
  isFirstLine: boolean;
  isLastLine: boolean;
}

export interface HighlightSession {
  id: string;
  bookId: string;
  startTime: number;
  endTime?: number;
  highlightsCreated: string[];
  annotationsCreated: string[];
  pagesRead: number[];
  duration: number;
}

export type HighlightChangeType = 'create' | 'update' | 'delete' | 'restore';

export interface HighlightChangeEvent {
  type: HighlightChangeType;
  highlight: Highlight;
  oldHighlight?: Highlight;
  timestamp: number;
}

export interface Selection {
  bookId: string;
  pageNumber: number;
  startChunkIndex: number;
  startOffset: number;
  endChunkIndex: number;
  endOffset: number;
  text: string;
  rect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export const DEFAULT_HIGHLIGHT_COLORS: HighlightColor[] = [
  {
    id: 'yellow',
    name: '黄色',
    backgroundColor: 'rgba(255, 235, 59, 0.4)',
    textColor: '#000000',
    opacity: 0.4,
    category: 'important'
  },
  {
    id: 'green',
    name: '绿色',
    backgroundColor: 'rgba(76, 175, 80, 0.4)',
    textColor: '#000000',
    opacity: 0.4,
    category: 'interesting'
  },
  {
    id: 'blue',
    name: '蓝色',
    backgroundColor: 'rgba(33, 150, 243, 0.4)',
    textColor: '#000000',
    opacity: 0.4,
    category: 'question'
  },
  {
    id: 'pink',
    name: '粉色',
    backgroundColor: 'rgba(233, 30, 99, 0.4)',
    textColor: '#000000',
    opacity: 0.4,
    category: 'note'
  },
  {
    id: 'orange',
    name: '橙色',
    backgroundColor: 'rgba(255, 152, 0, 0.4)',
    textColor: '#000000',
    opacity: 0.4,
    category: 'important'
  },
  {
    id: 'purple',
    name: '紫色',
    backgroundColor: 'rgba(156, 39, 176, 0.4)',
    textColor: '#ffffff',
    opacity: 0.4,
    category: 'custom'
  }
];
