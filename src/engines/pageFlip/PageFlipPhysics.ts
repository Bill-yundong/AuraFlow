import type { 
  FlipPhysicsConfig, 
  PageCorner, 
  PageMesh, 
  PageFlipConfig,
  FlipAnimationState,
  PageRenderData
} from './types';

export const DEFAULT_PHYSICS_CONFIG: FlipPhysicsConfig = {
  stiffness: 300,
  damping: 20,
  mass: 1,
  gravity: 0,
  bendFactor: 0.3,
  friction: 0.1
};

export const DEFAULT_FLIP_CONFIG: PageFlipConfig = {
  pageWidth: 400,
  pageHeight: 600,
  flipThreshold: 0.3,
  autoFlipSpeed: 1,
  physics: DEFAULT_PHYSICS_CONFIG,
  shadowIntensity: 0.5,
  cornerRadius: 8,
  pageColor: '#ffffff',
  spineWidth: 4
};

export class PageFlipPhysics {
  private config: PageFlipConfig;
  private animationState: FlipAnimationState;
  private mesh: PageMesh;
  private currentPage: number = 1;
  private totalPages: number = 1;
  private animationFrameId: number | null = null;
  private lastTime: number = 0;

  private onFlipListeners: Set<(event: { type: string; progress: number; fromPage: number; toPage: number }) => void> = new Set();

  constructor(config: Partial<PageFlipConfig> = {}) {
    this.config = { ...DEFAULT_FLIP_CONFIG, ...config };
    this.animationState = this.initializeAnimationState();
    this.mesh = this.createPageMesh();
  }

  private initializeAnimationState(): FlipAnimationState {
    return {
      isDragging: false,
      dragStartX: 0,
      dragStartY: 0,
      currentX: 0,
      currentY: 0,
      corner: {
        x: this.config.pageWidth,
        y: 0,
        targetX: this.config.pageWidth,
        targetY: 0,
        velocityX: 0,
        velocityY: 0
      },
      progress: 0,
      direction: null,
      shouldComplete: false,
      completionThreshold: this.config.flipThreshold
    };
  }

  private createPageMesh(): PageMesh {
    const columns = 10;
    const rows = 10;
    const vertices: PageMesh['vertices'] = [];

    for (let row = 0; row <= rows; row++) {
      for (let col = 0; col <= columns; col++) {
        const x = (col / columns) * this.config.pageWidth;
        const y = (row / rows) * this.config.pageHeight;
        
        vertices.push({
          x,
          y,
          originalX: x,
          originalY: y,
          displacementX: 0,
          displacementY: 0
        });
      }
    }

    return { columns, rows, vertices };
  }

  setTotalPages(pages: number): void {
    this.totalPages = pages;
  }

  getCurrentPage(): number {
    return this.currentPage;
  }

  setCurrentPage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }

  startDrag(x: number, y: number): void {
    this.animationState.isDragging = true;
    this.animationState.dragStartX = x;
    this.animationState.dragStartY = y;
    this.animationState.currentX = x;
    this.animationState.currentY = y;

    const fromRightEdge = x > this.config.pageWidth * 0.7;
    const fromLeftEdge = x < this.config.pageWidth * 0.3;

    if (fromRightEdge && this.currentPage < this.totalPages) {
      this.animationState.direction = 'right';
      this.animationState.corner = {
        x: this.config.pageWidth,
        y: Math.max(0, y),
        targetX: this.config.pageWidth,
        targetY: Math.max(0, y),
        velocityX: 0,
        velocityY: 0
      };
    } else if (fromLeftEdge && this.currentPage > 1) {
      this.animationState.direction = 'left';
      this.animationState.corner = {
        x: 0,
        y: Math.max(0, y),
        targetX: 0,
        targetY: Math.max(0, y),
        velocityX: 0,
        velocityY: 0
      };
    } else {
      this.animationState.direction = null;
      this.animationState.isDragging = false;
    }

    if (this.animationState.direction) {
      this.notifyFlipListeners({
        type: 'start',
        progress: 0,
        fromPage: this.currentPage,
        toPage: this.getTargetPage()
      });
    }
  }

  updateDrag(x: number, y: number): void {
    if (!this.animationState.isDragging || !this.animationState.direction) return;

    this.animationState.currentX = x;
    this.animationState.currentY = y;

    const deltaX = x - this.animationState.dragStartX;
    const deltaY = y - this.animationState.dragStartY;

    if (this.animationState.direction === 'right') {
      const maxTravel = this.config.pageWidth;
      const normalizedX = Math.max(0, Math.min(1, deltaX / -maxTravel));
      
      this.animationState.progress = normalizedX;
      this.animationState.corner.x = this.config.pageWidth + deltaX;
      this.animationState.corner.y = Math.max(0, y);
    } else {
      const maxTravel = this.config.pageWidth;
      const normalizedX = Math.max(0, Math.min(1, deltaX / maxTravel));
      
      this.animationState.progress = normalizedX;
      this.animationState.corner.x = deltaX;
      this.animationState.corner.y = Math.max(0, y);
    }

    this.updateMesh();
    
    this.notifyFlipListeners({
      type: 'update',
      progress: this.animationState.progress,
      fromPage: this.currentPage,
      toPage: this.getTargetPage()
    });
  }

  endDrag(): void {
    if (!this.animationState.isDragging) return;

    this.animationState.isDragging = false;

    const threshold = this.config.flipThreshold;
    const shouldComplete = this.animationState.progress > threshold;

    this.animationState.shouldComplete = shouldComplete;

    if (shouldComplete) {
      this.animateToCompletion();
    } else {
      this.animateToCancel();
    }
  }

  private getTargetPage(): number {
    if (this.animationState.direction === 'right') {
      return Math.min(this.totalPages, this.currentPage + 1);
    } else if (this.animationState.direction === 'left') {
      return Math.max(1, this.currentPage - 1);
    }
    return this.currentPage;
  }

  private animateToCompletion(): void {
    const startProgress = this.animationState.progress;
    const targetProgress = 1;
    const duration = (1 - startProgress) * 300 / this.config.autoFlipSpeed;
    const startTime = performance.now();

    const animate = (time: number) => {
      const elapsed = time - startTime;
      const progress = Math.min(1, elapsed / duration);
      
      const eased = this.easeOutCubic(progress);
      this.animationState.progress = startProgress + (targetProgress - startProgress) * eased;

      this.updateCornerFromProgress();
      this.updateMesh();

      this.notifyFlipListeners({
        type: 'update',
        progress: this.animationState.progress,
        fromPage: this.currentPage,
        toPage: this.getTargetPage()
      });

      if (progress < 1) {
        this.animationFrameId = requestAnimationFrame(animate);
      } else {
        this.completeFlip();
      }
    };

    this.animationFrameId = requestAnimationFrame(animate);
  }

  private animateToCancel(): void {
    const startProgress = this.animationState.progress;
    const targetProgress = 0;
    const duration = startProgress * 300 / this.config.autoFlipSpeed;
    const startTime = performance.now();

    const animate = (time: number) => {
      const elapsed = time - startTime;
      const progress = Math.min(1, elapsed / duration);
      
      const eased = this.easeOutCubic(progress);
      this.animationState.progress = startProgress + (targetProgress - startProgress) * eased;

      this.updateCornerFromProgress();
      this.updateMesh();

      this.notifyFlipListeners({
        type: 'update',
        progress: this.animationState.progress,
        fromPage: this.currentPage,
        toPage: this.getTargetPage()
      });

      if (progress < 1) {
        this.animationFrameId = requestAnimationFrame(animate);
      } else {
        this.cancelFlip();
      }
    };

    this.animationFrameId = requestAnimationFrame(animate);
  }

  private updateCornerFromProgress(): void {
    if (this.animationState.direction === 'right') {
      this.animationState.corner.x = this.config.pageWidth * (1 - this.animationState.progress);
    } else if (this.animationState.direction === 'left') {
      this.animationState.corner.x = this.config.pageWidth * this.animationState.progress;
    }
  }

  private completeFlip(): void {
    const targetPage = this.getTargetPage();
    
    this.notifyFlipListeners({
      type: 'end',
      progress: 1,
      fromPage: this.currentPage,
      toPage: targetPage
    });

    this.currentPage = targetPage;
    this.resetAnimationState();
  }

  private cancelFlip(): void {
    this.notifyFlipListeners({
      type: 'cancel',
      progress: 0,
      fromPage: this.currentPage,
      toPage: this.currentPage
    });

    this.resetAnimationState();
  }

  private resetAnimationState(): void {
    this.animationState = this.initializeAnimationState();
    this.mesh = this.createPageMesh();
  }

  private updateMesh(): void {
    const { corner, direction, progress } = this.animationState;
    const { bendFactor } = this.config.physics;

    for (const vertex of this.mesh.vertices) {
      const originalX = vertex.originalX;
      const originalY = vertex.originalY;

      let distanceToCorner: number;
      if (direction === 'right') {
        distanceToCorner = Math.sqrt(
          Math.pow(originalX - this.config.pageWidth, 2) + 
          Math.pow(originalY - corner.y, 2)
        );
      } else {
        distanceToCorner = Math.sqrt(
          Math.pow(originalX - 0, 2) + 
          Math.pow(originalY - corner.y, 2)
        );
      }

      const maxDistance = Math.sqrt(
        Math.pow(this.config.pageWidth, 2) + 
        Math.pow(this.config.pageHeight, 2)
      );
      
      const normalizedDistance = distanceToCorner / maxDistance;
      const influence = Math.pow(1 - normalizedDistance, 2) * progress;

      const bendX = direction === 'right' 
        ? -originalX * progress * bendFactor
        : (this.config.pageWidth - originalX) * progress * bendFactor;
      
      const bendY = (originalY - corner.y) * progress * bendFactor * 0.5;

      vertex.displacementX = bendX * influence;
      vertex.displacementY = bendY * influence;
      vertex.x = originalX + vertex.displacementX;
      vertex.y = originalY + vertex.displacementY;
    }
  }

  getPageRenderData(): {
    currentPage: PageRenderData;
    nextPage: PageRenderData | null;
    prevPage: PageRenderData | null;
    flippingPage: PageRenderData | null;
  } {
    const { direction, progress, corner } = this.animationState;
    const { shadowIntensity, pageWidth, pageHeight } = this.config;

    const currentPageData: PageRenderData = {
      pageNumber: this.currentPage,
      canvas: null,
      isFront: true,
      opacity: direction === 'right' ? 1 : 1,
      transform: {
        rotateY: 0,
        rotateX: 0,
        translateZ: 0,
        perspective: 1000
      },
      clipPath: 'none',
      shadow: {
        blur: 0,
        color: 'transparent',
        offsetX: 0,
        offsetY: 0
      }
    };

    let nextPageData: PageRenderData | null = null;
    if (this.currentPage < this.totalPages) {
      nextPageData = {
        pageNumber: this.currentPage + 1,
        canvas: null,
        isFront: true,
        opacity: direction === 'right' ? progress : 0,
        transform: {
          rotateY: 0,
          rotateX: 0,
          translateZ: 0,
          perspective: 1000
        },
        clipPath: 'none',
        shadow: {
          blur: 0,
          color: 'transparent',
          offsetX: 0,
          offsetY: 0
        }
      };
    }

    let prevPageData: PageRenderData | null = null;
    if (this.currentPage > 1) {
      prevPageData = {
        pageNumber: this.currentPage - 1,
        canvas: null,
        isFront: false,
        opacity: direction === 'left' ? progress : 0,
        transform: {
          rotateY: 0,
          rotateX: 0,
          translateZ: 0,
          perspective: 1000
        },
        clipPath: 'none',
        shadow: {
          blur: 0,
          color: 'transparent',
          offsetX: 0,
          offsetY: 0
        }
      };
    }

    let flippingPageData: PageRenderData | null = null;
    if (direction && progress > 0) {
      const rotateY = direction === 'right' 
        ? -progress * 180 
        : progress * 180;

      const shadowBlur = Math.sin(progress * Math.PI) * 20 * shadowIntensity;
      const shadowOpacity = Math.sin(progress * Math.PI) * 0.3 * shadowIntensity;

      flippingPageData = {
        pageNumber: direction === 'right' ? this.currentPage : this.currentPage - 1,
        canvas: null,
        isFront: direction === 'right' ? progress < 0.5 : progress > 0.5,
        opacity: 1,
        transform: {
          rotateY,
          rotateX: 0,
          translateZ: 0,
          perspective: 1000
        },
        clipPath: this.calculateClipPath(),
        shadow: {
          blur: shadowBlur,
          color: `rgba(0, 0, 0, ${shadowOpacity})`,
          offsetX: direction === 'right' ? -5 : 5,
          offsetY: 2
        }
      };
    }

    return {
      currentPage: currentPageData,
      nextPage: nextPageData,
      prevPage: prevPageData,
      flippingPage: flippingPageData
    };
  }

  private calculateClipPath(): string {
    const { direction, progress, corner } = this.animationState;
    const { pageWidth, pageHeight } = this.config;

    if (direction === 'right') {
      const foldX = pageWidth * (1 - progress);
      const foldY = corner.y;
      
      return `polygon(
        0 0,
        ${foldX}px 0,
        ${foldX - 20}px ${foldY}px,
        ${foldX}px ${pageHeight}px,
        0 ${pageHeight}px
      )`;
    } else {
      const foldX = pageWidth * progress;
      const foldY = corner.y;
      
      return `polygon(
        ${pageWidth}px 0,
        ${foldX}px 0,
        ${foldX + 20}px ${foldY}px,
        ${foldX}px ${pageHeight}px,
        ${pageWidth}px ${pageHeight}px
      )`;
    }
  }

  private easeOutCubic(x: number): number {
    return 1 - Math.pow(1 - x, 3);
  }

  onFlip(listener: (event: { type: string; progress: number; fromPage: number; toPage: number }) => void): () => void {
    this.onFlipListeners.add(listener);
    return () => {
      this.onFlipListeners.delete(listener);
    };
  }

  private notifyFlipListeners(event: { type: string; progress: number; fromPage: number; toPage: number }): void {
    for (const listener of this.onFlipListeners) {
      try {
        listener(event);
      } catch (error) {
        console.error('Flip listener error:', error);
      }
    }
  }

  flipNext(): void {
    if (this.currentPage >= this.totalPages || this.animationState.isDragging) return;

    this.animationState.direction = 'right';
    this.animationState.progress = 0;
    this.animationState.corner = {
      x: this.config.pageWidth,
      y: this.config.pageHeight * 0.5,
      targetX: 0,
      targetY: this.config.pageHeight * 0.5,
      velocityX: 0,
      velocityY: 0
    };

    this.notifyFlipListeners({
      type: 'start',
      progress: 0,
      fromPage: this.currentPage,
      toPage: this.currentPage + 1
    });

    this.animateToCompletion();
  }

  flipPrev(): void {
    if (this.currentPage <= 1 || this.animationState.isDragging) return;

    this.animationState.direction = 'left';
    this.animationState.progress = 0;
    this.animationState.corner = {
      x: 0,
      y: this.config.pageHeight * 0.5,
      targetX: this.config.pageWidth,
      targetY: this.config.pageHeight * 0.5,
      velocityX: 0,
      velocityY: 0
    };

    this.notifyFlipListeners({
      type: 'start',
      progress: 0,
      fromPage: this.currentPage,
      toPage: this.currentPage - 1
    });

    this.animateToCompletion();
  }

  destroy(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    this.onFlipListeners.clear();
  }

  getAnimationState(): FlipAnimationState {
    return { ...this.animationState };
  }

  updateConfig(config: Partial<PageFlipConfig>): void {
    this.config = { ...this.config, ...config };
    this.animationState.completionThreshold = this.config.flipThreshold;
  }
}
