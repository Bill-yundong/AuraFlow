import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { DEFAULT_FLIP_CONFIG } from '../../engines/pageFlip/PageFlipPhysics';
import type { PageFlipConfig } from '../../engines/pageFlip/types';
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

type Direction = 'left' | 'right';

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
  
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [direction, setDirection] = useState<Direction>('right');
  const [isAnimating, setIsAnimating] = useState(false);

  const onFlipStartRef = useRef(onFlipStart);
  const onFlipEndRef = useRef(onFlipEnd);
  const onPageChangeRef = useRef(onPageChange);
  
  useEffect(() => {
    onFlipStartRef.current = onFlipStart;
    onFlipEndRef.current = onFlipEnd;
    onPageChangeRef.current = onPageChange;
  }, [onFlipStart, onFlipEnd, onPageChange]);

  const fullConfig: PageFlipConfig = useMemo(() => ({
    ...DEFAULT_FLIP_CONFIG,
    ...config
  }), [config]);

  useEffect(() => {
    if (initialPage >= 1 && initialPage <= totalPages) {
      setCurrentPage(initialPage);
    }
  }, [initialPage, totalPages]);

  const defaultRenderPage = useCallback((pageNumber: number) => (
    <div className="default-page-content">
      <h2>第 {pageNumber} 页</h2>
      <p>这是第 {pageNumber} 页的内容。</p>
      <p>通过 renderPage 属性来自定义页面渲染。</p>
    </div>
  ), []);

  const goToPage = useCallback((page: number) => {
    if (isAnimating) return;
    if (page < 1 || page > totalPages) return;
    if (page === currentPage) return;
    
    const newDirection: Direction = page > currentPage ? 'right' : 'left';
    const fromPage = currentPage;
    const toPage = page;
    
    setDirection(newDirection);
    setIsAnimating(true);
    
    if (onFlipStartRef.current) {
      onFlipStartRef.current({
        fromPage,
        toPage,
        direction: newDirection
      });
    }
    
    setCurrentPage(page);
    
    setTimeout(() => {
      setIsAnimating(false);
      if (onFlipEndRef.current) {
        onFlipEndRef.current({
          fromPage,
          toPage
        });
      }
      if (onPageChangeRef.current) {
        onPageChangeRef.current(page);
      }
    }, 300);
  }, [currentPage, totalPages, isAnimating]);

  const pageVariants = {
    initial: (dir: Direction) => ({
      x: dir === 'right' ? '100%' : '-100%',
      opacity: 0,
      scale: 0.95
    }),
    animate: {
      x: 0,
      opacity: 1,
      scale: 1,
      transition: {
        type: 'spring',
        stiffness: 200,
        damping: 25
      }
    },
    exit: (dir: Direction) => ({
      x: dir === 'right' ? '-100%' : '100%',
      opacity: 0,
      scale: 0.95,
      transition: {
        type: 'spring',
        stiffness: 200,
        damping: 25
      }
    })
  };

  const handleNavigationClick = useCallback((dir: Direction) => {
    if (isAnimating) return;
    
    if (dir === 'right' && currentPage < totalPages) {
      goToPage(currentPage + 1);
    } else if (dir === 'left' && currentPage > 1) {
      goToPage(currentPage - 1);
    }
  }, [currentPage, totalPages, isAnimating, goToPage]);

  return (
    <div 
      ref={containerRef}
      className={`page-flip-container ${className}`}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      <div 
        className="page-flip-stage"
        style={{
          width: '100%',
          height: '100%',
          position: 'relative'
        }}
      >
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={currentPage}
            custom={direction}
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="page-content-wrapper"
            style={{
              position: 'absolute',
              width: '100%',
              height: '100%'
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
                padding: '24px',
                boxSizing: 'border-box',
                overflow: 'auto'
              }}
            >
              {renderPage ? renderPage(currentPage) : defaultRenderPage(currentPage)}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="page-navigation-hint">
        <div className="hint-left" style={{ left: '20px' }}>
          {currentPage > 1 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="hint-icon"
              onClick={() => handleNavigationClick('left')}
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
              onClick={() => handleNavigationClick('right')}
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
