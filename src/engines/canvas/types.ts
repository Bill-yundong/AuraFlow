export interface CanvasLayerConfig {
  id: string;
  zIndex: number;
  visible: boolean;
  opacity: number;
  width: number;
  height: number;
}

export interface RenderableElement {
  id: string;
  type: 'text' | 'image' | 'shape' | 'highlight' | 'annotation';
  x: number;
  y: number;
  width?: number;
  height?: number;
  content?: string;
  style?: RenderStyle;
  metadata?: Record<string, unknown>;
}

export interface RenderStyle {
  color?: string;
  backgroundColor?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: 'normal' | 'bold' | 'lighter';
  fontStyle?: 'normal' | 'italic';
  textAlign?: CanvasTextAlign;
  textBaseline?: CanvasTextBaseline;
  lineHeight?: number;
  letterSpacing?: number;
  opacity?: number;
}

export interface PageDimensions {
  width: number;
  height: number;
  margin: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
}

export interface TextChunk {
  text: string;
  x: number;
  y: number;
  width: number;
  lineHeight: number;
  isNewParagraph?: boolean;
}

export interface PageContent {
  pageNumber: number;
  chunks: TextChunk[];
  elements: RenderableElement[];
}

export interface HighlightRegion {
  id: string;
  startChunkIndex: number;
  startOffset: number;
  endChunkIndex: number;
  endOffset: number;
  color: string;
  opacity: number;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export interface LayerUpdateEvent {
  layerId: string;
  dirtyRegion?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}
