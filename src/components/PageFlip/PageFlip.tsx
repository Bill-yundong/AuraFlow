import React, { useRef, useEffect, useState, useCallback } from 'react';
import { motion, useAnimation, AnimatePresence } from 'framer-motion';
import { PageFlipPhysics, DEFAULT_FLIP_CONFIG } from '../../engines/pageFlip/PageFlipPhysics';
import type { PageRenderData, PageFlipConfig } from '../../engines/pageFlip/types';
import './PageFlip.css';

interface PageFlipProps {
  totalPages: number;
  initialPage?: number;
  config?: Partial<PageFlipConfig>;
  onPageChange?: (page: number) => void;
  onFlipStart?: (event: { fromPage: number; toPage: number; direction: 'left' | 'right' }) => void;
  onFlipEnd?: (event: { fromPage: number; toPage: number }) => void;
  renderPage?: (pageNumber: number) => React.ReactNode;
  className?: string;
}

export const PageFlip: React.FC<PageFlipProps> = ({
  totalPages,
  initialPage = 1,
  config = {},
  onPageChange,
  onFlipStart,
  onFlipEnd,
  renderPage,
  className = ''
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const physicsRef = useRef<PageFlipPhysics | null>(null);
  const animationControls = useAnimation();
  
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [renderData, setRenderData] = useState<{
    currentPage: PageRenderData;
    nextPage: PageRenderData | null;
    prevPage: PageRenderData | null;
    flippingPage: PageRenderData | null;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dimensions, setDimensions] = useState({ width: 400, height: 600 });

  const fullConfig: PageFlipConfig = {
    ...DEFAULT_FLIP_CONFIG,
    ...config,
    pageWidth: config.pageWidth || dimensions.width,
    pageHeight: config.pageHeight || dimensions.height
  };

  useEffect(() => {
    const physics = new PageFlipPhysics(fullConfig);
    physics.setTotalPages(totalPages);
    physics.setCurrentPage(initialPage);
    physicsRef.current = physics;

    const unsubscribe = physics.onFlip((event) => {
      if (event.type === 'start' && onFlipStart) {
        const direction = event.toPage > event.fromPage ? 'right' : 'left';
        onFlipStart({
          fromPage: event.fromPage,
          toPage: event.toPage,
          direction
        });
      }
      
      if (event.type === 'end' || event.type === 'cancel') {
        const newPage = physics.getCurrentPage();
        setCurrentPage(newPage);
        
        if (event.type === 'end' && onFlipEnd) {
          onFlipEnd({
            fromPage: event.fromPage,
            toPage: event.toPage
          });
        }
        
        if (onPageChange && event.type === 'end') {
          onPageChange(newPage);
        }
      }

      setRenderData(physics.getPageRenderData());
    });

    setRenderData(physics.getPageRenderData());

    return () => {
      unsubscribe();
      physics.destroy();
    };
  }, [totalPages, initialPage, fullConfig, onFlipStart, onFlipEnd, onPageChange]);

  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        const { width, height } = containerRef.current.getBoundingClientRect();
        setDimensions({
          width: width || 400,
          height: height || 600
        });
      }
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  const getEventCoordinates = useCallback((e: React.MouseEvent | React.TouchEvent | MouseEvent | TouchEvent) => {
    if (!containerRef.current) return { x: 0, y: 0 };
    
    const rect = containerRef.current.getBoundingClientRect();
    let clientX: number, clientY: number;

    if ('touches' in e) {
      clientX = e.touches[0]?.clientX || 0;
      clientY = e.touches[0]?.clientY || 0;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (!physicsRef.current) return;
    
    const { x, y } = getEventCoordinates(e);
    physicsRef.current.startDrag(x, y);
    setIsDragging(true);
  }, [getEventCoordinates]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!physicsRef.current || !isDragging) return;
    
    const { x, y } = getEventCoordinates(e);
    physicsRef.current.updateDrag(x, y);
    setRenderData(physicsRef.current.getPageRenderData());
  }, [isDragging, getEventCoordinates]);

  const handleMouseUp = useCallback(() => {
    if (!physicsRef.current || !isDragging) return;
    
    physicsRef.current.endDrag();
    setIsDragging(false);
  }, [isDragging]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (!physicsRef.current) return;
    
    const { x, y } = getEventCoordinates(e);
    physicsRef.current.startDrag(x, y);
    setIsDragging(true);
  }, [getEventCoordinates]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!physicsRef.current || !isDragging) return;
    
    const { x, y } = getEventCoordinates(e);
    physicsRef.current.updateDrag(x, y);
    setRenderData(physicsRef.current.getPageRenderData());
  }, [isDragging, getEventCoordinates]);

  const handleTouchEnd = useCallback(() => {
    if (!physicsRef.current || !isDragging) return;
    
    physicsRef.current.endDrag();
    setIsDragging(false);
  }, [isDragging]);

  const flipNext = useCallback(() => {
    if (!physicsRef.current) return;
    physicsRef.current.flipNext();
  }, []);

  const flipPrev = useCallback(() => {
    if (!physicsRef.current) return;
    physicsRef.current.flipPrev();
  }, []);

  const goToPage = useCallback((page: number) => {
    if (!physicsRef.current) return;
    
    const current = physicsRef.current.getCurrentPage();
    if (page === current) return;
    
    if (page > current) {
      for (let i = current; i < page; i++) {
        physicsRef.current.flipNext();
      }
    } else {
      for (let i = current; i > page; i--) {
        physicsRef.current.flipPrev();
      }
    }
  }, []);

  const defaultRenderPage = (pageNumber: number) => (
    <div className="default-page-content">
      <h2>第 {pageNumber} 页</h2>
      <p>这是第 {pageNumber} 页的默认内容。</p>
      <p>通过 renderPage 属来自定义页面渲染。</p>
    </div>
  );

  const pageVariants = {
    initial: (direction: 'left' | 'right') => ({
      x: direction === 'right' ? '100%' : '-100%',
      opacity: 0,
      rotateY: direction === 'right' ? -90 : 90
    }),
    animate: {
      x: 0,
      opacity: 1,
      rotateY: 0,
      transition: {
        type: 'spring',
        stiffness: 300,
        damping: 30
      }
    },
    exit: (direction: 'left' | 'right') => ({
      x: direction === 'right' ? '-100%' : '100%',
      opacity: 0,
      rotateY: direction === 'right' ? 90 : -90,
      transition: {
        type: 'spring',
        stiffness: 300,
        damping: 30
      }
    })
  };

  const getFlipDirection = (): 'left' | 'right' => {
    if (renderData?.flippingPage) {
      return renderData.flippingPage.transform.rotateY < 0 ? 'right' : 'left';
    }
    return 'right';
  };

  return (
    <div 
      ref={containerRef}
      className={`page-flip-container ${className}`}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        perspective: '1500px',
        overflow: 'hidden'
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <div 
        className="page-flip-stage"
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          transformStyle: 'preserve-3d'
        }}
      >
        <AnimatePresence mode="wait" custom={getFlipDirection()}>
          <motion.div
            key={currentPage}
            custom={getFlipDirection()}
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="page-content-wrapper"
            style={{
              position: 'absolute',
              width: '100%',
              height: '100%',
              backfaceVisibility: 'hidden',
              transformStyle: 'preserve-3d'
            }}
          >
            <div 
              className="page-background"
              style={{
                position: 'absolute',
                width: '100%',
                height: '100%',
                backgroundColor: fullConfig.pageColor,
                boxShadow: '0 2px 10px rgba(0, 0, 0, 0.1)',
                borderRadius: `${fullConfig.cornerRadius}px`
              }}
            />
            <div 
              className="page-spine"
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: `${fullConfig.spineWidth}px`,
                height: '100%',
                background: 'linear-gradient(to right, rgba(0,0,0,0.1), transparent)',
                borderRadius: `${fullConfig.cornerRadius}px 0 0 ${fullConfig.cornerRadius}px`
              }}
            />
            <div 
              className="page-inner"
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                padding: '20px',
                boxSizing: 'border-box',
                overflow: 'hidden'
              }}
            >
              {renderPage ? renderPage(currentPage) : defaultRenderPage(currentPage)}
            </div>
          </motion.div>
        </AnimatePresence>

        {renderData?.flippingPage && (
          <motion.div
            className="flipping-page"
            style={{
              position: 'absolute',
              width: '100%',
              height: '100%',
              transformStyle: 'preserve-3d',
              transform: `
                perspective(${renderData.flippingPage.transform.perspective}px)
                rotateY(${renderData.flippingPage.transform.rotateY}deg)
              `,
              transformOrigin: renderData.flippingPage.transform.rotateY < 0 ? 'left center' : 'right center',
              clipPath: renderData.flippingPage.clipPath,
              backfaceVisibility: 'hidden'
            }}
            animate={{
              rotateY: renderData.flippingPage.transform.rotateY,
              opacity: renderData.flippingPage.opacity
            }}
            transition={{
              type: 'spring',
              stiffness: 200,
              damping: 25
            }}
          >
            <div 
              className="flipping-page-background"
              style={{
                position: 'absolute',
                width: '100%',
                height: '100%',
                backgroundColor: fullConfig.pageColor,
                boxShadow: `
                  ${renderData.flippingPage.shadow.offsetX}px 
                  ${renderData.flippingPage.shadow.offsetY}px 
                  ${renderData.flippingPage.shadow.blur}px 
                  ${renderData.flippingPage.shadow.color}
                `
              }}
            />
            <div 
              className="flipping-page-inner"
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                padding: '20px',
                boxSizing: 'border-box',
                overflow: 'hidden',
                transform: renderData.flippingPage.isFront ? 'none' : 'scaleX(-1)'
              }}
            >
              {renderPage ? renderPage(renderData.flippingPage.pageNumber) : defaultRenderPage(renderData.flippingPage.pageNumber)}
            </div>
          </motion.div>
        )}

        {renderData?.nextPage && renderData.nextPage.opacity > 0 && (
          <motion.div
            className="next-page-preview"
            style={{
              position: 'absolute',
              width: '100%',
              height: '100%',
              opacity: renderData.nextPage.opacity,
              zIndex: -1
            }}
          >
            <div 
              className="next-page-inner"
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                padding: '20px',
                boxSizing: 'border-box',
                overflow: 'hidden'
              }}
            >
              {renderPage ? renderPage(renderData.nextPage.pageNumber) : defaultRenderPage(renderData.nextPage.pageNumber)}
            </div>
          </motion.div>
        )}

        {renderData?.prevPage && renderData.prevPage.opacity > 0 && (
          <motion.div
            className="prev-page-preview"
            style={{
              position: 'absolute',
              width: '100%',
              height: '100%',
              opacity: renderData.prevPage.opacity,
              zIndex: -1
            }}
          >
            <div 
              className="prev-page-inner"
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                padding: '20px',
                boxSizing: 'border-box',
                overflow: 'hidden'
              }}
            >
              {renderPage ? renderPage(renderData.prevPage.pageNumber) : defaultRenderPage(renderData.prevPage.pageNumber)}
            </div>
          </motion.div>
        )}
      </div>

      <div className="page-navigation-hint">
        <div className="hint-left" style={{ left: '20px' }}>
          {currentPage > 1 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="hint-icon"
              onClick={(e) => {
                e.stopPropagation();
                flipPrev();
              }}
            >
              ◀
            </motion.div>
          )}
        </div>
        <div className="hint-right" style={{ right: '20px' }}>
          {currentPage < totalPages && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="hint-icon"
              onClick={(e) => {
                e.stopPropagation();
                flipNext();
              }}
            >
              ▶
            </motion.div>
          )}
        </div>
      </div>

      <div className="page-indicator">
        {currentPage} / {totalPages}
      </div>
    </div>
  );
};

export default PageFlip;
