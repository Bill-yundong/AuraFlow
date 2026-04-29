import type { CanvasLayerConfig, RenderableElement, RenderStyle } from './types';

export class CanvasLayer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private config: CanvasLayerConfig;
  private elements: Map<string, RenderableElement> = new Map();
  private isDirty: boolean = true;
  private renderQueue: Set<string> = new Set();

  constructor(config: CanvasLayerConfig) {
    this.config = { ...config };
    this.canvas = document.createElement('canvas');
    this.canvas.width = config.width;
    this.canvas.height = config.height;
    this.canvas.style.position = 'absolute';
    this.canvas.style.left = '0';
    this.canvas.style.top = '0';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.pointerEvents = 'none';
    this.canvas.style.zIndex = config.zIndex.toString();
    
    const ctx = this.canvas.getContext('2d', { alpha: true });
    if (!ctx) throw new Error('Canvas 2D context not supported');
    this.ctx = ctx;
  }

  get id(): string {
    return this.config.id;
  }

  get zIndex(): number {
    return this.config.zIndex;
  }

  get element(): HTMLCanvasElement {
    return this.canvas;
  }

  get context(): CanvasRenderingContext2D {
    return this.ctx;
  }

  setVisible(visible: boolean): void {
    if (this.config.visible !== visible) {
      this.config.visible = visible;
      this.canvas.style.display = visible ? 'block' : 'none';
      this.markDirty();
    }
  }

  setOpacity(opacity: number): void {
    if (this.config.opacity !== opacity) {
      this.config.opacity = opacity;
      this.canvas.style.opacity = opacity.toString();
    }
  }

  setZIndex(zIndex: number): void {
    if (this.config.zIndex !== zIndex) {
      this.config.zIndex = zIndex;
      this.canvas.style.zIndex = zIndex.toString();
    }
  }

  resize(width: number, height: number): void {
    if (this.config.width !== width || this.config.height !== height) {
      this.config.width = width;
      this.config.height = height;
      this.canvas.width = width;
      this.canvas.height = height;
      this.markDirty();
    }
  }

  addElement(element: RenderableElement): void {
    this.elements.set(element.id, element);
    this.renderQueue.add(element.id);
    this.markDirty();
  }

  removeElement(id: string): void {
    if (this.elements.has(id)) {
      this.elements.delete(id);
      this.renderQueue.delete(id);
      this.markDirty();
    }
  }

  updateElement(id: string, updates: Partial<RenderableElement>): void {
    const element = this.elements.get(id);
    if (element) {
      this.elements.set(id, { ...element, ...updates });
      this.renderQueue.add(id);
      this.markDirty();
    }
  }

  clearElements(): void {
    this.elements.clear();
    this.renderQueue.clear();
    this.markDirty();
  }

  getElement(id: string): RenderableElement | undefined {
    return this.elements.get(id);
  }

  getAllElements(): RenderableElement[] {
    return Array.from(this.elements.values());
  }

  markDirty(): void {
    this.isDirty = true;
  }

  render(): boolean {
    if (!this.isDirty) return false;
    
    this.ctx.clearRect(0, 0, this.config.width, this.config.height);
    
    const elementsToRender = this.renderQueue.size > 0 
      ? Array.from(this.renderQueue).map(id => this.elements.get(id)).filter(Boolean) as RenderableElement[]
      : this.getAllElements();
    
    elementsToRender.sort((a, b) => a.y - b.y);
    
    for (const element of elementsToRender) {
      this.renderElement(element);
    }
    
    this.renderQueue.clear();
    this.isDirty = false;
    
    return true;
  }

  private renderElement(element: RenderableElement): void {
    const { style = {} } = element;
    
    this.ctx.save();
    
    if (style.opacity !== undefined) {
      this.ctx.globalAlpha = style.opacity;
    }

    switch (element.type) {
      case 'text':
        this.renderText(element, style);
        break;
      case 'highlight':
        this.renderHighlight(element, style);
        break;
      case 'annotation':
        this.renderAnnotation(element, style);
        break;
      case 'image':
        this.renderImage(element, style);
        break;
      case 'shape':
        this.renderShape(element, style);
        break;
    }
    
    this.ctx.restore();
  }

  private renderText(element: RenderableElement, style: RenderStyle): void {
    if (!element.content) return;

    const {
      color = '#000000',
      fontSize = 16,
      fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      fontWeight = 'normal',
      fontStyle = 'normal',
      textAlign = 'left',
      textBaseline = 'alphabetic'
    } = style;

    this.ctx.fillStyle = color;
    this.ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`;
    this.ctx.textAlign = textAlign;
    this.ctx.textBaseline = textBaseline;

    this.ctx.fillText(element.content, element.x, element.y);
  }

  private renderHighlight(element: RenderableElement, style: RenderStyle): void {
    const {
      backgroundColor = 'rgba(255, 255, 0, 0.3)',
      opacity = 0.5
    } = style;

    this.ctx.fillStyle = backgroundColor;
    this.ctx.globalAlpha = opacity;

    if (element.width && element.height) {
      this.ctx.fillRect(element.x, element.y, element.width, element.height);
    }
  }

  private renderAnnotation(element: RenderableElement, style: RenderStyle): void {
    const {
      color = '#ff4444',
      backgroundColor = 'rgba(255, 68, 68, 0.1)'
    } = style;

    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = 2;
    this.ctx.setLineDash([5, 3]);

    if (element.width && element.height) {
      this.ctx.strokeRect(element.x, element.y, element.width, element.height);
      
      if (backgroundColor) {
        this.ctx.fillStyle = backgroundColor;
        this.ctx.fillRect(element.x, element.y, element.width, element.height);
      }
    }

    this.ctx.setLineDash([]);
  }

  private renderImage(element: RenderableElement, _style: RenderStyle): void {
    if (!element.content) return;
    
    const img = new Image();
    img.src = element.content;
    
    if (element.width && element.height) {
      this.ctx.drawImage(img, element.x, element.y, element.width, element.height);
    } else {
      this.ctx.drawImage(img, element.x, element.y);
    }
  }

  private renderShape(element: RenderableElement, style: RenderStyle): void {
    const {
      color = '#000000',
      backgroundColor
    } = style;

    if (!element.width || !element.height) return;

    if (backgroundColor) {
      this.ctx.fillStyle = backgroundColor;
      this.ctx.fillRect(element.x, element.y, element.width, element.height);
    }

    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(element.x, element.y, element.width, element.height);
  }

  getElementAtPosition(x: number, y: number): RenderableElement | null {
    const elements = this.getAllElements();
    
    for (let i = elements.length - 1; i >= 0; i--) {
      const element = elements[i];
      const elementWidth = element.width || 0;
      const elementHeight = element.height || 0;
      
      if (x >= element.x && x <= element.x + elementWidth &&
          y >= element.y && y <= element.y + elementHeight) {
        return element;
      }
    }
    
    return null;
  }

  destroy(): void {
    this.elements.clear();
    this.renderQueue.clear();
    this.canvas.remove();
  }
}
