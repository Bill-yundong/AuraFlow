import type { 
  Highlight, 
  HighlightQuery, 
  HighlightChangeEvent, 
  HighlightColor,
  HighlightRenderRegion,
  Selection,
  Annotation
} from './types';
import { DEFAULT_HIGHLIGHT_COLORS } from './types';

export class HighlightManager {
  private highlights: Map<string, Highlight> = new Map();
  private annotations: Map<string, Annotation> = new Map();
  private changeListeners: Set<(event: HighlightChangeEvent) => void> = new Set();
  private colors: Map<string, HighlightColor> = new Map();
  private defaultColorId: string = 'yellow';
  private batchSize: number = 100;

  constructor() {
    for (const color of DEFAULT_HIGHLIGHT_COLORS) {
      this.colors.set(color.id, color);
    }
  }

  generateId(): string {
    return `highlight_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  createHighlight(
    selection: Selection,
    colorId: string = this.defaultColorId,
    note?: string,
    tags: string[] = []
  ): Highlight {
    const color = this.colors.get(colorId) || this.colors.get(this.defaultColorId);
    if (!color) {
      throw new Error('Invalid color ID');
    }

    const now = Date.now();
    const highlight: Highlight = {
      id: this.generateId(),
      bookId: selection.bookId,
      chapterId: selection.bookId,
      pageNumber: selection.pageNumber,
      startChunkIndex: selection.startChunkIndex,
      startOffset: selection.startOffset,
      endChunkIndex: selection.endChunkIndex,
      endOffset: selection.endOffset,
      text: selection.text,
      colorId: color.id,
      color: color,
      note,
      tags,
      createdAt: now,
      updatedAt: now,
      lastReadAt: now,
      metadata: [{
        x: selection.rect.x,
        y: selection.rect.y,
        width: selection.rect.width,
        height: selection.rect.height,
        lineHeight: selection.rect.height
      }],
      syncStatus: 'pending',
      version: 1
    };

    this.highlights.set(highlight.id, highlight);
    
    this.notifyListeners({
      type: 'create',
      highlight,
      timestamp: now
    });

    return highlight;
  }

  updateHighlight(
    id: string,
    updates: Partial<Omit<Highlight, 'id' | 'createdAt'>>
  ): Highlight | null {
    const highlight = this.highlights.get(id);
    if (!highlight) return null;

    const oldHighlight = { ...highlight };
    const now = Date.now();

    const updatedHighlight: Highlight = {
      ...highlight,
      ...updates,
      updatedAt: now,
      version: highlight.version + 1,
      syncStatus: 'pending'
    };

    this.highlights.set(id, updatedHighlight);

    this.notifyListeners({
      type: 'update',
      highlight: updatedHighlight,
      oldHighlight,
      timestamp: now
    });

    return updatedHighlight;
  }

  deleteHighlight(id: string, softDelete: boolean = true): boolean {
    const highlight = this.highlights.get(id);
    if (!highlight) return false;

    if (softDelete) {
      this.updateHighlight(id, { 
        isDeleted: true 
      });
      return true;
    }

    this.highlights.delete(id);

    this.notifyListeners({
      type: 'delete',
      highlight,
      timestamp: Date.now()
    });

    return true;
  }

  restoreHighlight(id: string): Highlight | null {
    const highlight = this.highlights.get(id);
    if (!highlight || !highlight.isDeleted) return null;

    const restored = this.updateHighlight(id, { 
      isDeleted: false 
    });

    if (restored) {
      this.notifyListeners({
        type: 'restore',
        highlight: restored,
        timestamp: Date.now()
      });
    }

    return restored;
  }

  getHighlight(id: string): Highlight | undefined {
    return this.highlights.get(id);
  }

  getHighlightsByPage(bookId: string, pageNumber: number): Highlight[] {
    const results: Highlight[] = [];
    
    for (const highlight of this.highlights.values()) {
      if (highlight.bookId === bookId && 
          highlight.pageNumber === pageNumber &&
          !highlight.isDeleted) {
        results.push(highlight);
      }
    }

    return results.sort((a, b) => a.createdAt - b.createdAt);
  }

  getHighlightsByBook(bookId: string): Highlight[] {
    const results: Highlight[] = [];
    
    for (const highlight of this.highlights.values()) {
      if (highlight.bookId === bookId && !highlight.isDeleted) {
        results.push(highlight);
      }
    }

    return results.sort((a, b) => a.pageNumber - b.pageNumber || a.createdAt - b.createdAt);
  }

  queryHighlights(query: HighlightQuery): { highlights: Highlight[]; total: number } {
    let results: Highlight[] = [];

    for (const highlight of this.highlights.values()) {
      if (highlight.isDeleted && query.isDeleted !== true) continue;
      if (query.isDeleted === false && !highlight.isDeleted) continue;

      if (query.bookId && highlight.bookId !== query.bookId) continue;
      if (query.chapterId && highlight.chapterId !== query.chapterId) continue;
      if (query.pageNumber !== undefined && highlight.pageNumber !== query.pageNumber) continue;
      if (query.colorId && highlight.colorId !== query.colorId) continue;

      if (query.tags && query.tags.length > 0) {
        const hasTag = query.tags.some(tag => highlight.tags.includes(tag));
        if (!hasTag) continue;
      }

      if (query.text) {
        const searchText = query.text.toLowerCase();
        if (!highlight.text.toLowerCase().includes(searchText) &&
            !(highlight.note?.toLowerCase().includes(searchText))) {
          continue;
        }
      }

      if (query.startDate && highlight.createdAt < query.startDate) continue;
      if (query.endDate && highlight.createdAt > query.endDate) continue;

      results.push(highlight);
    }

    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder || 'desc';

    results.sort((a, b) => {
      let comparison = 0;
      
      switch (sortBy) {
        case 'createdAt':
          comparison = a.createdAt - b.createdAt;
          break;
        case 'updatedAt':
          comparison = a.updatedAt - b.updatedAt;
          break;
        case 'pageNumber':
          comparison = a.pageNumber - b.pageNumber;
          break;
        case 'text':
          comparison = a.text.localeCompare(b.text);
          break;
      }

      return sortOrder === 'asc' ? comparison : -comparison;
    });

    const total = results.length;

    if (query.offset !== undefined) {
      results = results.slice(query.offset);
    }
    if (query.limit !== undefined) {
      results = results.slice(0, query.limit);
    }

    return { highlights: results, total };
  }

  getHighlightRenderRegions(
    bookId: string,
    pageNumber: number
  ): HighlightRenderRegion[] {
    const highlights = this.getHighlightsByPage(bookId, pageNumber);
    const regions: HighlightRenderRegion[] = [];

    for (const highlight of highlights) {
      for (let i = 0; i < highlight.metadata.length; i++) {
        const meta = highlight.metadata[i];
        
        regions.push({
          x: meta.x,
          y: meta.y,
          width: meta.width,
          height: meta.height,
          highlight,
          isFirstLine: i === 0,
          isLastLine: i === highlight.metadata.length - 1
        });
      }
    }

    return regions.sort((a, b) => a.y - b.y);
  }

  addColor(color: HighlightColor): void {
    this.colors.set(color.id, color);
  }

  getColor(id: string): HighlightColor | undefined {
    return this.colors.get(id);
  }

  getAllColors(): HighlightColor[] {
    return Array.from(this.colors.values());
  }

  setDefaultColor(id: string): void {
    if (this.colors.has(id)) {
      this.defaultColorId = id;
    }
  }

  getDefaultColor(): HighlightColor {
    return this.colors.get(this.defaultColorId) || this.colors.get('yellow')!;
  }

  addTagToHighlight(highlightId: string, tag: string): boolean {
    const highlight = this.highlights.get(highlightId);
    if (!highlight || highlight.tags.includes(tag)) return false;

    this.updateHighlight(highlightId, {
      tags: [...highlight.tags, tag]
    });

    return true;
  }

  removeTagFromHighlight(highlightId: string, tag: string): boolean {
    const highlight = this.highlights.get(highlightId);
    if (!highlight || !highlight.tags.includes(tag)) return false;

    this.updateHighlight(highlightId, {
      tags: highlight.tags.filter(t => t !== tag)
    });

    return true;
  }

  getAllTags(bookId?: string): string[] {
    const tags: Set<string> = new Set();

    for (const highlight of this.highlights.values()) {
      if (bookId && highlight.bookId !== bookId) continue;
      if (highlight.isDeleted) continue;

      for (const tag of highlight.tags) {
        tags.add(tag);
      }
    }

    return Array.from(tags);
  }

  getStatistics(): {
    totalHighlights: number;
    totalAnnotations: number;
    highlightsByColor: Record<string, number>;
    highlightsByBook: Record<string, number>;
    highlightsByPage: Record<string, number>;
    mostHighlightedPages: { bookId: string; pageNumber: number; count: number }[];
    averageHighlightsPerPage: number;
    mostUsedTags: { tag: string; count: number }[];
    lastHighlightDate: number | null;
    firstHighlightDate: number | null;
  } {
    const highlightsByColor: Record<string, number> = {};
    const highlightsByBook: Record<string, number> = {};
    const highlightsByPage: Record<string, number> = {};
    const tagCounts: Record<string, number> = {};
    const pageCounts: Map<string, number> = new Map();

    let lastHighlightDate: number | null = null;
    let firstHighlightDate: number | null = null;
    let totalHighlights = 0;

    for (const highlight of this.highlights.values()) {
      if (highlight.isDeleted) continue;

      totalHighlights++;

      highlightsByColor[highlight.colorId] = (highlightsByColor[highlight.colorId] || 0) + 1;
      highlightsByBook[highlight.bookId] = (highlightsByBook[highlight.bookId] || 0) + 1;

      const pageKey = `${highlight.bookId}:${highlight.pageNumber}`;
      highlightsByPage[pageKey] = (highlightsByPage[pageKey] || 0) + 1;

      pageCounts.set(pageKey, (pageCounts.get(pageKey) || 0) + 1);

      for (const tag of highlight.tags) {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      }

      if (!lastHighlightDate || highlight.createdAt > lastHighlightDate) {
        lastHighlightDate = highlight.createdAt;
      }
      if (!firstHighlightDate || highlight.createdAt < firstHighlightDate) {
        firstHighlightDate = highlight.createdAt;
      }
    }

    const mostHighlightedPages = Array.from(pageCounts.entries())
      .map(([key, count]) => {
        const [bookId, pageNumber] = key.split(':');
        return { bookId, pageNumber: parseInt(pageNumber), count };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const mostUsedTags = Object.entries(tagCounts)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);

    const uniquePages = new Set(
      Array.from(this.highlights.values())
        .filter(h => !h.isDeleted)
        .map(h => `${h.bookId}:${h.pageNumber}`)
    ).size;

    const averageHighlightsPerPage = uniquePages > 0 ? totalHighlights / uniquePages : 0;

    return {
      totalHighlights,
      totalAnnotations: this.annotations.size,
      highlightsByColor,
      highlightsByBook,
      highlightsByPage,
      mostHighlightedPages,
      averageHighlightsPerPage,
      mostUsedTags,
      lastHighlightDate,
      firstHighlightDate
    };
  }

  onChange(listener: (event: HighlightChangeEvent) => void): () => void {
    this.changeListeners.add(listener);
    return () => {
      this.changeListeners.delete(listener);
    };
  }

  private notifyListeners(event: HighlightChangeEvent): void {
    for (const listener of this.changeListeners) {
      try {
        listener(event);
      } catch (error) {
        console.error('Highlight change listener error:', error);
      }
    }
  }

  batchCreate(highlights: Highlight[]): void {
    for (let i = 0; i < highlights.length; i += this.batchSize) {
      const batch = highlights.slice(i, i + this.batchSize);
      for (const highlight of batch) {
        this.highlights.set(highlight.id, highlight);
        this.notifyListeners({
          type: 'create',
          highlight,
          timestamp: Date.now()
        });
      }
    }
  }

  clear(): void {
    this.highlights.clear();
    this.annotations.clear();
  }

  exportAll(): { highlights: Highlight[]; annotations: Annotation[] } {
    return {
      highlights: Array.from(this.highlights.values()),
      annotations: Array.from(this.annotations.values())
    };
  }

  importAll(data: { highlights: Highlight[]; annotations: Annotation[] }): void {
    for (const highlight of data.highlights) {
      this.highlights.set(highlight.id, highlight);
    }
    for (const annotation of data.annotations) {
      this.annotations.set(annotation.id, annotation);
    }
  }

  createAnnotation(
    bookId: string,
    pageNumber: number,
    x: number,
    y: number,
    type: Annotation['type'],
    content: string,
    color: string = '#ffeb3b',
    highlightId?: string
  ): Annotation {
    const now = Date.now();
    const annotation: Annotation = {
      id: this.generateId(),
      bookId,
      highlightId,
      x,
      y,
      pageNumber,
      type,
      content,
      color,
      createdAt: now,
      updatedAt: now,
      replies: [],
      syncStatus: 'pending'
    };

    this.annotations.set(annotation.id, annotation);
    return annotation;
  }

  getAnnotationsByPage(bookId: string, pageNumber: number): Annotation[] {
    const results: Annotation[] = [];

    for (const annotation of this.annotations.values()) {
      if (annotation.bookId === bookId && annotation.pageNumber === pageNumber) {
        results.push(annotation);
      }
    }

    return results;
  }

  updateAnnotation(
    id: string,
    updates: Partial<Omit<Annotation, 'id' | 'createdAt'>>
  ): Annotation | null {
    const annotation = this.annotations.get(id);
    if (!annotation) return null;

    const updated: Annotation = {
      ...annotation,
      ...updates,
      updatedAt: Date.now(),
      syncStatus: 'pending'
    };

    this.annotations.set(id, updated);
    return updated;
  }

  deleteAnnotation(id: string): boolean {
    return this.annotations.delete(id);
  }
}
