export interface PageState {
  pageNumber: number;
  isFlipping: boolean;
  flipProgress: number;
  flipDirection: 'left' | 'right';
}

export interface FlipPhysicsConfig {
  stiffness: number;
  damping: number;
  mass: number;
  gravity: number;
  bendFactor: number;
  friction: number;
}

export interface FlipEvent {
  type: 'start' | 'update' | 'end' | 'cancel';
  fromPage: number;
  toPage: number;
  direction: 'left' | 'right';
  progress: number;
  velocity?: number;
}

export interface PageCorner {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  velocityX: number;
  velocityY: number;
}

export interface PageMesh {
  columns: number;
  rows: number;
  vertices: {
    x: number;
    y: number;
    originalX: number;
    originalY: number;
    displacementX: number;
    displacementY: number;
  }[];
}

export interface FlipAnimationState {
  isDragging: boolean;
  dragStartX: number;
  dragStartY: number;
  currentX: number;
  currentY: number;
  corner: PageCorner;
  progress: number;
  direction: 'left' | 'right' | null;
  shouldComplete: boolean;
  completionThreshold: number;
}

export interface PageFlipConfig {
  pageWidth: number;
  pageHeight: number;
  flipThreshold: number;
  autoFlipSpeed: number;
  physics: FlipPhysicsConfig;
  shadowIntensity: number;
  cornerRadius: number;
  pageColor: string;
  spineWidth: number;
}

export interface PageRenderData {
  pageNumber: number;
  canvas: HTMLCanvasElement | null;
  isFront: boolean;
  opacity: number;
  transform: {
    rotateY: number;
    rotateX: number;
    translateZ: number;
    perspective: number;
  };
  clipPath: string;
  shadow: {
    blur: number;
    color: string;
    offsetX: number;
    offsetY: number;
  };
}
