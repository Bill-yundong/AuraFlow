import { create } from 'zustand';
import type { Highlight, Annotation } from '../engines/highlight/types';
import { HighlightManager } from '../engines/highlight/HighlightManager';

interface Book {
  id: string;
  title: string;
  author: string;
  description: string;
  coverUrl: string;
  totalPages: number;
  currentPage: number;
  progress: number;
  lastReadAt: number;
  addedAt: number;
  category: string;
}

interface ReadingSession {
  id: string;
  bookId: string;
  startTime: number;
  endTime: number;
  duration: number;
  pagesRead: number;
  highlightsCreated: number;
  annotationsCreated: number;
}

interface KnowledgePrediction {
  bookId: string;
  highlightId: string;
  nextReviewDate: number;
  retentionProbability: number;
  masteryLevel: number;
  reviewCount: number;
  lastReviewedAt: number;
}

interface CognitiveHeatmapPoint {
  bookId: string;
  pageNumber: number;
  intensity: number;
  timestamp: number;
  type: 'read' | 'highlight' | 'annotation' | 'review';
}

interface AppState {
  books: Map<string, Book>;
  currentBookId: string | null;
  readingSessions: ReadingSession[];
  knowledgePredictions: KnowledgePrediction[];
  cognitiveHeatmap: CognitiveHeatmapPoint[];
  highlightManager: HighlightManager;
  isLoading: boolean;
  error: string | null;
  theme: 'light' | 'dark';
  fontSize: number;
  lineHeight: number;
  fontFamily: string;
  readingMode: 'scroll' | 'flip';
  showHighlights: boolean;
  showAnnotations: boolean;

  setCurrentBook: (bookId: string | null) => void;
  addBook: (book: Omit<Book, 'id' | 'addedAt' | 'currentPage' | 'progress'>) => void;
  updateBook: (bookId: string, updates: Partial<Book>) => void;
  removeBook: (bookId: string) => void;
  setBookProgress: (bookId: string, currentPage: number) => void;
  
  addReadingSession: (session: Omit<ReadingSession, 'id'>) => void;
  addKnowledgePrediction: (prediction: KnowledgePrediction) => void;
  addCognitiveHeatmapPoint: (point: CognitiveHeatmapPoint) => void;
  
  setTheme: (theme: 'light' | 'dark') => void;
  setFontSize: (size: number) => void;
  setLineHeight: (height: number) => void;
  setFontFamily: (family: string) => void;
  setReadingMode: (mode: 'scroll' | 'flip') => void;
  toggleShowHighlights: () => void;
  toggleShowAnnotations: () => void;
  
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  
  getCurrentBook: () => Book | undefined;
  getBookHighlights: (bookId: string) => Highlight[];
  getBookAnnotations: (bookId: string) => Annotation[];
  getStatistics: () => {
    totalBooks: number;
    totalPagesRead: number;
    totalReadingTime: number;
    totalHighlights: number;
    totalAnnotations: number;
    averageReadingSession: number;
    longestStreak: number;
  };
}

const generateId = () => {
  return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

const sampleBooks: Book[] = [
  {
    id: 'book_1',
    title: '深度学习入门',
    author: '斋藤康毅',
    description: '从基础到实践，全面讲解深度学习的核心概念和实现方法。',
    coverUrl: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Professional%20book%20cover%20for%20deep%20learning%20textbook%20with%20neural%20network%20visualization&image_size=square_hd',
    totalPages: 320,
    currentPage: 45,
    progress: 14,
    lastReadAt: Date.now() - 3600000,
    addedAt: Date.now() - 86400000 * 7,
    category: '技术'
  },
  {
    id: 'book_2',
    title: '设计模式',
    author: 'Gang of Four',
    description: '可复用面向对象软件的基础，经典设计模式详解。',
    coverUrl: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Elegant%20book%20cover%20for%20software%20design%20patterns%20with%20architectural%20blueprint%20design&image_size=square_hd',
    totalPages: 450,
    currentPage: 120,
    progress: 27,
    lastReadAt: Date.now() - 7200000,
    addedAt: Date.now() - 86400000 * 14,
    category: '技术'
  },
  {
    id: 'book_3',
    title: '思考，快与慢',
    author: '丹尼尔·卡尼曼',
    description: '关于人类思维模式的心理学经典著作。',
    coverUrl: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Psychology%20book%20cover%20with%20brain%20thinking%20visualization%20in%20warm%20colors&image_size=square_hd',
    totalPages: 512,
    currentPage: 89,
    progress: 17,
    lastReadAt: Date.now() - 86400000,
    addedAt: Date.now() - 86400000 * 30,
    category: '心理学'
  }
];

export const useAppStore = create<AppState>((set, get) => {
  const highlightManager = new HighlightManager();

  const booksMap = new Map<string, Book>();
  sampleBooks.forEach(book => booksMap.set(book.id, book));

  return {
    books: booksMap,
    currentBookId: 'book_1',
    readingSessions: [],
    knowledgePredictions: [],
    cognitiveHeatmap: [],
    highlightManager,
    isLoading: false,
    error: null,
    theme: 'light',
    fontSize: 16,
    lineHeight: 1.8,
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    readingMode: 'flip',
    showHighlights: true,
    showAnnotations: true,

    setCurrentBook: (bookId) => set({ currentBookId: bookId }),

    addBook: (bookData) => {
      const newBook: Book = {
        ...bookData,
        id: generateId(),
        addedAt: Date.now(),
        currentPage: 1,
        progress: 0
      };
      set((state) => {
        const newBooks = new Map(state.books);
        newBooks.set(newBook.id, newBook);
        return { books: newBooks };
      });
    },

    updateBook: (bookId, updates) => {
      set((state) => {
        const book = state.books.get(bookId);
        if (!book) return state;
        
        const newBooks = new Map(state.books);
        newBooks.set(bookId, { ...book, ...updates });
        return { books: newBooks };
      });
    },

    removeBook: (bookId) => {
      set((state) => {
        const newBooks = new Map(state.books);
        newBooks.delete(bookId);
        return {
          books: newBooks,
          currentBookId: state.currentBookId === bookId ? null : state.currentBookId
        };
      });
    },

    setBookProgress: (bookId, currentPage) => {
      set((state) => {
        const book = state.books.get(bookId);
        if (!book) return state;
        
        const progress = Math.round((currentPage / book.totalPages) * 100);
        const newBooks = new Map(state.books);
        newBooks.set(bookId, {
          ...book,
          currentPage,
          progress,
          lastReadAt: Date.now()
        });
        return { books: newBooks };
      });
    },

    addReadingSession: (session) => {
      const newSession: ReadingSession = {
        ...session,
        id: generateId()
      };
      set((state) => ({
        readingSessions: [...state.readingSessions, newSession]
      }));
    },

    addKnowledgePrediction: (prediction) => {
      set((state) => ({
        knowledgePredictions: [...state.knowledgePredictions, prediction]
      }));
    },

    addCognitiveHeatmapPoint: (point) => {
      set((state) => ({
        cognitiveHeatmap: [...state.cognitiveHeatmap, point]
      }));
    },

    setTheme: (theme) => set({ theme }),
    setFontSize: (size) => set({ fontSize: size }),
    setLineHeight: (height) => set({ lineHeight: height }),
    setFontFamily: (family) => set({ fontFamily: family }),
    setReadingMode: (mode) => set({ readingMode: mode }),
    toggleShowHighlights: () => set((state) => ({ showHighlights: !state.showHighlights })),
    toggleShowAnnotations: () => set((state) => ({ showAnnotations: !state.showAnnotations })),

    setLoading: (loading) => set({ isLoading: loading }),
    setError: (error) => set({ error }),

    getCurrentBook: () => {
      const state = get();
      return state.currentBookId ? state.books.get(state.currentBookId) : undefined;
    },

    getBookHighlights: (bookId) => {
      return get().highlightManager.getHighlightsByBook(bookId);
    },

    getBookAnnotations: (bookId) => {
      const annotations = get().highlightManager.getAnnotationsByPage(bookId, 1);
      return annotations;
    },

    getStatistics: () => {
      const state = get();
      const books = Array.from(state.books.values());
      const highlightStats = state.highlightManager.getStatistics();
      
      const totalPagesRead = books.reduce((sum, book) => sum + book.currentPage, 0);
      const totalReadingTime = state.readingSessions.reduce((sum, s) => sum + s.duration, 0);
      
      let longestStreak = 0;
      let currentStreak = 0;
      let lastDate: Date | null = null;
      
      const sortedSessions = [...state.readingSessions].sort((a, b) => a.startTime - b.startTime);
      
      for (const session of sortedSessions) {
        const sessionDate = new Date(session.startTime);
        sessionDate.setHours(0, 0, 0, 0);
        
        if (lastDate) {
          const diffDays = Math.floor((sessionDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays === 1) {
            currentStreak++;
          } else if (diffDays > 1) {
            longestStreak = Math.max(longestStreak, currentStreak);
            currentStreak = 1;
          }
        } else {
          currentStreak = 1;
        }
        lastDate = sessionDate;
      }
      longestStreak = Math.max(longestStreak, currentStreak);

      return {
        totalBooks: books.length,
        totalPagesRead,
        totalReadingTime,
        totalHighlights: highlightStats.totalHighlights,
        totalAnnotations: highlightStats.totalAnnotations,
        averageReadingSession: state.readingSessions.length > 0 
          ? totalReadingTime / state.readingSessions.length 
          : 0,
        longestStreak
      };
    }
  };
});
