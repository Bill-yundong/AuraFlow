import { CanvasLayer } from './CanvasLayer';
import type { CanvasLayerConfig, RenderableElement, LayerUpdateEvent } from './types';

type LayerType = 'background' | 'text' | 'highlight' | 'annotation' | 'interaction';

export class CanvasRenderer {
  private container: HTMLElement;
  private layers: Map<string, CanvasLayer> = new Map();
  private animationFrameId: number | null = null;
  private isRendering: boolean = false;
  private width: number;
  private height: number;
  private updateListeners: Set<(event: LayerUpdateEvent) => void> = new Set();

  constructor(container: HTMLElement, width: number, height: number) {
    this.container = container;
    this.width = width;
    this.height = height;
    
    this.initializeDefaultLayers();
  }

  private initializeDefaultLayers(): void {
    const layerConfigs: { type: LayerType; config: Omit<CanvasLayerConfig, 'width' | 'height'> }[] = [
      {
        type: 'background',
        config: { id: 'background', zIndex: 0, visible: true, opacity: 1 }
      },
      {
        type: 'text',
        config: { id: 'text', zIndex: 10, visible: true, opacity: 1 }
      },
      {
        type: 'highlight',
        config: { id: 'highlight', zIndex: 20, visible: true, opacity: 1 }
      },
      {
        type: 'annotation',
        config: { id: 'annotation', zIndex: 30, visible: true, opacity: 1 }
      },
      {
        type: 'interaction',
        config: { id: 'interaction', zIndex: 100, visible: true, opacity: 1 }
      }
    ];

    for (const { type, config } of layerConfigs) {
      const layer = this.createLayer({
        ...config,
        width: this.width,
        height: this.height
      });
      
      layer.element.style.pointerEvents = type === 'interaction' ? 'auto' : 'none';
    }
  }

  createLayer(config: CanvasLayerConfig): CanvasLayer {
    const layer = new CanvasLayer(config);
    this.layers.set(config.id, layer);
    this.container.appendChild(layer.element);
    this.sortLayers();
    return layer;
  }

  getLayer(id: string): CanvasLayer | undefined {
    return this.layers.get(id);
  }

  removeLayer(id: string): void {
    const layer = this.layers.get(id);
    if (layer) {
      layer.destroy();
      this.layers.delete(id);
    }
  }

  private sortLayers(): void {
    const sortedLayers = Array.from(this.layers.values())
      .sort((a, b) => a.zIndex - b.zIndex);
    
    for (const layer of sortedLayers) {
      this.container.appendChild(layer.element);
    }
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    
    for (const layer of this.layers.values()) {
      layer.resize(width, height);
    }
    
    this.scheduleRender();
  }

  addElement(layerId: string, element: RenderableElement): void {
    const layer = this.layers.get(layerId);
    if (layer) {
      layer.addElement(element);
      this.notifyUpdate({ layerId });
      this.scheduleRender();
    }
  }

  removeElement(layerId: string, elementId: string): void {
    const layer = this.layers.get(layerId);
    if (layer) {
      layer.removeElement(elementId);
      this.notifyUpdate({ layerId });
      this.scheduleRender();
    }
  }

  updateElement(layerId: string, elementId: string, updates: Partial<RenderableElement>): void {
    const layer = this.layers.get(layerId);
    if (layer) {
      layer.updateElement(elementId, updates);
      this.notifyUpdate({ layerId });
      this.scheduleRender();
    }
  }

  clearLayer(layerId: string): void {
    const layer = this.layers.get(layerId);
    if (layer) {
      layer.clearElements();
      this.notifyUpdate({ layerId });
      this.scheduleRender();
    }
  }

  clearAllLayers(): void {
    for (const layer of this.layers.values()) {
      layer.clearElements();
    }
    this.scheduleRender();
  }

  private scheduleRender(): void {
    if (this.animationFrameId !== null) {
      return;
    }
    
    this.animationFrameId = requestAnimationFrame(() => {
      this.render();
      this.animationFrameId = null;
    });
  }

  render(): boolean {
    if (this.isRendering) return false;
    
    this.isRendering = true;
    let hasRendered = false;
    
    for (const layer of this.layers.values()) {
      const rendered = layer.render();
      if (rendered) {
        hasRendered = true;
      }
    }
    
    this.isRendering = false;
    return hasRendered;
  }

  onUpdate(listener: (event: LayerUpdateEvent) => void): () => void {
    this.updateListeners.add(listener);
    return () => {
      this.updateListeners.delete(listener);
    };
  }

  private notifyUpdate(event: LayerUpdateEvent): void {
    for (const listener of this.updateListeners) {
      try {
        listener(event);
      } catch (error) {
        console.error('Layer update listener error:', error);
      }
    }
  }

  getElementAtPosition(x: number, y: number): { element: RenderableElement; layerId: string } | null {
    const layersByZIndex = Array.from(this.layers.entries())
      .sort((a, b) => b[1].zIndex - a[1].zIndex);
    
    for (const [layerId, layer] of layersByZIndex) {
      const element = layer.getElementAtPosition(x, y);
      if (element) {
        return { element, layerId };
      }
    }
    
    return null;
  }

  getLayers(): Map<string, CanvasLayer> {
    return new Map(this.layers);
  }

  destroy(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    
    for (const layer of this.layers.values()) {
      layer.destroy();
    }
    this.layers.clear();
    this.updateListeners.clear();
  }
}
