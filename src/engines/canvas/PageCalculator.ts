import type { PageDimensions, TextChunk, PageContent, RenderStyle } from './types';

interface PaginationConfig {
  dimensions: PageDimensions;
  style: RenderStyle;
  paragraphSpacing?: number;
  lineHeightMultiplier?: number;
}

export class PageCalculator {
  private config: PaginationConfig;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(config: PaginationConfig) {
    this.config = {
      ...config,
      paragraphSpacing: config.paragraphSpacing || 16,
      lineHeightMultiplier: config.lineHeightMultiplier || 1.5
    };
    
    this.canvas = document.createElement('canvas');
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context not supported for text measurement');
    this.ctx = ctx;
  }

  get contentWidth(): number {
    return this.config.dimensions.width - 
           this.config.dimensions.margin.left - 
           this.config.dimensions.margin.right;
  }

  get contentHeight(): number {
    return this.config.dimensions.height - 
           this.config.dimensions.margin.top - 
           this.config.dimensions.margin.bottom;
  }

  updateConfig(config: Partial<PaginationConfig>): void {
    this.config = { ...this.config, ...config };
  }

  paginateText(text: string): PageContent[] {
    const paragraphs = this.splitIntoParagraphs(text);
    const pages: PageContent[] = [];
    let currentPageChunks: TextChunk[] = [];
    let currentY = this.config.dimensions.margin.top;
    let pageNumber = 1;

    const { fontSize = 16, lineHeightMultiplier = 1.5 } = this.config;
    const lineHeight = fontSize * lineHeightMultiplier;

    for (let i = 0; i < paragraphs.length; i++) {
      const paragraph = paragraphs[i];
      const isLastParagraph = i === paragraphs.length - 1;
      
      const lines = this.splitParagraphIntoLines(paragraph);
      
      for (let j = 0; j < lines.length; j++) {
        const line = lines[j];
        const isFirstLine = j === 0;
        
        if (currentY + lineHeight > this.config.dimensions.height - this.config.dimensions.margin.bottom) {
          pages.push(this.createPageContent(pageNumber, currentPageChunks));
          pageNumber++;
          currentPageChunks = [];
          currentY = this.config.dimensions.margin.top;
        }

        const chunk: TextChunk = {
          text: line,
          x: this.config.dimensions.margin.left,
          y: currentY,
          width: this.measureTextWidth(line),
          lineHeight,
          isNewParagraph: isFirstLine
        };

        currentPageChunks.push(chunk);
        currentY += lineHeight;
      }

      if (!isLastParagraph) {
        currentY += this.config.paragraphSpacing || 16;
      }
    }

    if (currentPageChunks.length > 0) {
      pages.push(this.createPageContent(pageNumber, currentPageChunks));
    }

    return pages;
  }

  private splitIntoParagraphs(text: string): string[] {
    return text.split(/\n\s*\n/).filter(p => p.trim().length > 0);
  }

  private splitParagraphIntoLines(paragraph: string): string[] {
    const words = paragraph.split(/\s+/);
    const lines: string[] = [];
    let currentLine = '';

    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      const testWidth = this.measureTextWidth(testLine);

      if (testWidth > this.contentWidth && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }

    if (currentLine) {
      lines.push(currentLine);
    }

    return lines;
  }

  private measureTextWidth(text: string): number {
    const {
      fontSize = 16,
      fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      fontWeight = 'normal',
      fontStyle = 'normal'
    } = this.config.style;

    this.ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`;
    return this.ctx.measureText(text).width;
  }

  private createPageContent(pageNumber: number, chunks: TextChunk[]): PageContent {
    return {
      pageNumber,
      chunks,
      elements: []
    };
  }

  calculateScrollPositionForPage(
    pageNumber: number,
    allPages: PageContent[],
    scrollOffset: number = 0
  ): { scrollY: number; visiblePages: number[] } {
    const pageHeight = this.config.dimensions.height;
    const scrollY = (pageNumber - 1) * pageHeight - scrollOffset;
    
    const visibleStartPage = Math.floor(scrollY / pageHeight) + 1;
    const visibleEndPage = Math.ceil((scrollY + this.config.dimensions.height) / pageHeight);
    
    const visiblePages: number[] = [];
    for (let i = visibleStartPage; i <= visibleEndPage; i++) {
      if (i >= 1 && i <= allPages.length) {
        visiblePages.push(i);
      }
    }

    return { scrollY, visiblePages };
  }

  findPageAtPosition(
    scrollY: number,
    allPages: PageContent[]
  ): { pageNumber: number; offsetInPage: number } {
    const pageHeight = this.config.dimensions.height;
    const pageNumber = Math.floor(scrollY / pageHeight) + 1;
    const clampedPageNumber = Math.max(1, Math.min(pageNumber, allPages.length));
    const offsetInPage = scrollY % pageHeight;

    return { pageNumber: clampedPageNumber, offsetInPage };
  }

  findChunkAtPosition(
    x: number,
    y: number,
    pageContent: PageContent
  ): { chunk: TextChunk; index: number; offset: number } | null {
    for (let i = 0; i < pageContent.chunks.length; i++) {
      const chunk = pageContent.chunks[i];
      
      if (x >= chunk.x && x <= chunk.x + chunk.width &&
          y >= chunk.y && y <= chunk.y + chunk.lineHeight) {
        
        const relativeX = x - chunk.x;
        const offset = this.findCharacterOffsetAtPosition(chunk.text, relativeX);
        
        return { chunk, index: i, offset };
      }
    }
    
    return null;
  }

  private findCharacterOffsetAtPosition(text: string, x: number): number {
    let currentWidth = 0;
    
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const charWidth = this.measureTextWidth(char);
      
      if (currentWidth + charWidth / 2 >= x) {
        return i;
      }
      
      currentWidth += charWidth;
    }
    
    return text.length;
  }

  getPageRangeForViewport(
    viewportHeight: number,
    scrollY: number,
    totalPages: number
  ): number[] {
    const pageHeight = this.config.dimensions.height;
    const startPage = Math.max(1, Math.floor(scrollY / pageHeight) - 1);
    const endPage = Math.min(
      totalPages,
      Math.ceil((scrollY + viewportHeight) / pageHeight) + 1
    );
    
    const pages: number[] = [];
    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }
    
    return pages;
  }
}
