import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAppStore } from '../../stores/appStore';
import { PageFlip } from '../../components/PageFlip/PageFlip';
import { DEFAULT_HIGHLIGHT_COLORS } from '../../engines/highlight/types';
import type { Selection, Highlight, HighlightColor } from '../../engines/highlight/types';
import './Reader.css';

const sampleBookContent: Record<number, string> = {
  1: `第一章 感知机

感知机是神经网络（深度学习）的起源算法。因此，学习感知机的构造也是通向深度学习的一种重要思想。

本章将介绍感知机，重点说明感知机可以解决什么样的问题。另外，也会用简单的例子来介绍感知机的实现方法。

什么是感知机？感知机接收多个输入信号，输出一个信号。这里所说的"信号"可以想象成电流或河流那样具备"流动性"的东西。像电流流过导线，向前方输送电子一样，感知机的信号也会形成流，向前方输送信息。

感知机的多个输入信号都有各自固有的权重，这些权重发挥着控制各个信号的重要性的作用。也就是说，权重越大，对应该权重的信号的重要性就越高。`,
  
  2: `1.2 简单的逻辑电路

现在，我们考虑用感知机来解决简单的问题。这里以逻辑电路为题材，思考与门（AND gate）。与门是有两个输入和一个输出的门电路。

与门仅在两个输入均为 1 时输出 1，其他时候则输出 0。现在，我们要用感知机来表示这个与门。需要做的就是确定能满足与门的真值表的 w1、w2、θ 的值。

那么，设定什么样的参数才能满足与门的条件呢？实际上，满足条件的参数的选择方法有无数多个。比如，当 (w1, w2, θ) = (0.5, 0.5, 0.7) 时，可以满足与门的条件。

此外，(0.5, 0.5, 0.8) 或者 (1.0, 1.0, 1.0) 等，任意无限多的参数组合都可以实现与门。

1.2.1 与非门和或门

下面思考一下与非门（NAND gate）。与非门就是颠倒了与门的输出的门电路。仅当两个输入都是 1 时输出 0，其他时候输出 1。

表示与非门的参数也可以用无数个组合来实现。比如，(w1, w2, θ) = (-0.5, -0.5, -0.7) 这样的参数组合（其他组合也可以）就可以实现与非门。

实际上，只要把实现与门的参数值的符号取反，就可以实现与非门了。同样，我们也可以用感知机来实现或门。或门是"只要有一个输入信号是 1，输出就为 1"的逻辑电路。`,
  
  3: `1.3 感知机的实现

了解了感知机的算法之后，现在我们用 Python 来实现它。这里，我们来实现前面提到的与门电路。

1.3.1 简单的实现

现在，我们用一个简单的例子来实现与门。我们将接收参数 x1 和 x2 的函数定义如下：

def AND(x1, x2):
    w1, w2, theta = 0.5, 0.5, 0.7
    tmp = x1*w1 + x2*w2
    if tmp <= theta:
        return 0
    elif tmp > theta:
        return 1

这个实现非常简单。这里，权重 w1、w2 和阈值 theta 都被硬编码到了函数中。这个函数会在输入的加权和超过阈值时返回 1，否则返回 0。

1.3.2 使用权重和偏置的实现

接下来，我们把刚才的与门的实现改成使用权重和偏置的形式。在此之前，我们先把 θ 换成 -b，这样就可以用如下式来表示感知机的行为：

y = 0 (b + w1x1 + w2x2 <= 0)
y = 1 (b + w1x1 + w2x2 > 0)

这里，b 称为偏置，w1 和 w2 称为权重。现在，我们用 NumPy 来实现这个感知机。`,

  4: `1.4 感知机的局限性

到目前为止，我们介绍了感知机可以实现与门、与非门、或门这三种逻辑电路。但还有一个问题，那就是感知机无法实现异或门（XOR gate）。让我们来思考一下为什么。

1.4.1 异或门

异或门也被称为逻辑异或电路。如图 1-11 所示，仅当 x1 或 x2 中的一方为 1 时，才会输出 1（"异或"是拒绝同时为 1 的意思）。那么，能不能用感知机来实现这个异或门呢？

实际上，用前面介绍的感知机是无法实现这个异或门的。为什么用感知机可以实现与门、或门，却无法实现异或门呢？下面我们试着通过画图来思考其中的原因。

首先，试着将或门的行为和这里想要实现的异或门的行为用图表示出来。对于或门，当 (x1, x2) = (0, 0) 时输出 0，当 (x1, x2) 为 (0, 1)、(1, 0)、(1, 1) 时输出 1。此时，可以用一条直线将输出为 0 的区域和输出为 1 的区域分开。

但是异或门呢？异或门仅当 x1 和 x2 不同时输出 1。这时，能否用一条直线做出这样的分割呢？答案是否定的。实际上，异或门的输出无法用一条直线分割。

1.4.2 线性和非线性

刚才我们讨论的问题是：异或门的输出无法被直线分割。那么如果不用直线，用曲线呢？这时就可以分割了。

感知机的局限性就在于它只能表示由一条直线分割的空间。由这样的直线分割而成的空间称为线性空间。而由曲线等分割而成的空间称为非线性空间。"线性"和"非线性"这两个词在机器学习领域经常出现，本书也会多次出现。

感知机的局限性就在于它只能表示单层的神经网络。不过，通过叠加层（加深层），感知机就能进行更加灵活的表示。接下来，我们将介绍如何通过叠加层来表示异或门。`,

  5: `1.5 多层感知机

感知机不能表示异或门让人深感遗憾，但也无需悲观。实际上，感知机的绝妙之处在于它可以"叠加层"。这里，我们将通过叠加层（加深层）来实现异或门。

1.5.1 已有门电路的组合

异或门的制作方法有很多，其中之一就是组合我们前面做好的与门、与非门、或门。这里，我们将与门、与非门、或门作为积木，通过组合它们来搭建异或门。

让我们思考一下，如何组合与门（AND）、与非门（NAND）、或门（OR）来实现异或门（XOR）。实际上，我们知道异或门可以通过如下的逻辑式来表示：

x1 XOR x2 = (x1 NAND x2) AND (x1 OR x2)

现在，我们用图来表示这个组合。这样的结构称为"多层结构"。这里的感知机一共有多少层呢？如果仔细观察图 1-14，就会发现一共有 2 层。第 0 层的两个神经元接收输入信号，并将信号发送到第 1 层的神经元。然后，第 1 层的神经元将信号发送到第 2 层的神经元，第 2 层的神经元输出 y。

这个感知机与之前的与门、或门在结构上有所不同。之前的与门、或门都是单层的感知机，而这个异或门是 2 层的感知机。叠加了多层的感知机也称为多层感知机（multi-layered perceptron）。

1.5.2 异或门的实现

现在，我们用 Python 来实现异或门。我们把之前定义的 AND、NAND、OR 函数当作积木，来组装 XOR 函数。

def XOR(x1, x2):
    s1 = NAND(x1, x2)
    s2 = OR(x1, x2)
    y = AND(s1, s2)
    return y

这样，异或门就实现了。让我们确认一下这个 XOR 函数的输出是否正确。

异或门是一种多层结构的神经网络。这里，将最左边的一列称为第 0 层，中间的一列称为第 1 层，最右边的一列称为第 2 层。

与门、或门是单层感知机，而异或门是 2 层感知机。叠加了多层的感知机也称为多层感知机。通过这样的结构（2 层结构），感知机终于可以表示异或门了。`
};

const PAGE_FLIP_CONFIG = {
  pageWidth: 800,
  pageHeight: 1000
};

export const Reader: React.FC = () => {
  const { 
    currentBookId,
    books,
    setBookProgress,
    highlightManager,
    showHighlights,
    toggleShowHighlights,
    fontSize,
    lineHeight,
    readingMode,
    setReadingMode,
    addCognitiveHeatmapPoint
  } = useAppStore();

  const book = currentBookId ? books.get(currentBookId) : undefined;
  const [currentPage, setCurrentPage] = useState(book?.currentPage || 1);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [selectedHighlight, setSelectedHighlight] = useState<Highlight | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<'highlights' | 'toc' | 'stats'>('highlights');

  const containerRef = useRef<HTMLDivElement>(null);
  const totalPages = book?.totalPages || 5;
  const lastBookIdRef = useRef<string | null>(null);
  const lastSavedPageRef = useRef<number>(1);

  useEffect(() => {
    if (book && book.id !== lastBookIdRef.current) {
      lastBookIdRef.current = book.id;
      lastSavedPageRef.current = book.currentPage;
      setCurrentPage(book.currentPage);
    }
  }, [book]);

  useEffect(() => {
    if (book && currentPage !== lastSavedPageRef.current) {
      lastSavedPageRef.current = currentPage;
      setBookProgress(book.id, currentPage);
      addCognitiveHeatmapPoint({
        bookId: book.id,
        pageNumber: currentPage,
        intensity: 1,
        timestamp: Date.now(),
        type: 'read'
      });
    }
  }, [currentPage, book, setBookProgress, addCognitiveHeatmapPoint]);

  const handlePageChange = useCallback((page: number) => {
    setCurrentPage(page);
  }, []);

  const handleSelection = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      setIsSelecting(false);
      setSelection(null);
      return;
    }

    const range = sel.getRangeAt(0);
    const selectedText = sel.toString().trim();
    
    if (!selectedText) {
      setIsSelecting(false);
      setSelection(null);
      return;
    }

    const rect = range.getBoundingClientRect();
    const containerRect = containerRef.current?.getBoundingClientRect();
    
    if (!containerRect) return;

    const newSelection: Selection = {
      bookId: book?.id || '',
      pageNumber: currentPage,
      startChunkIndex: 0,
      startOffset: 0,
      endChunkIndex: 0,
      endOffset: selectedText.length,
      text: selectedText,
      rect: {
        x: rect.left - containerRect.left,
        y: rect.top - containerRect.top,
        width: rect.width,
        height: rect.height
      }
    };

    setSelection(newSelection);
    setIsSelecting(true);
  }, [book, currentPage]);

  const createHighlight = useCallback((colorId: string) => {
    if (!selection || !book) return;

    const highlight = highlightManager.createHighlight(
      selection,
      colorId,
      noteText || undefined,
      []
    );

    addCognitiveHeatmapPoint({
      bookId: book.id,
      pageNumber: currentPage,
      intensity: 2,
      timestamp: Date.now(),
      type: 'highlight'
    });

    window.getSelection()?.removeAllRanges();
    setSelection(null);
    setIsSelecting(false);
    setShowColorPicker(false);
    setNoteText('');
  }, [selection, book, highlightManager, addCognitiveHeatmapPoint, currentPage, noteText]);

  const getPageHighlights = useCallback(() => {
    if (!book) return [];
    return highlightManager.getHighlightsByPage(book.id, currentPage);
  }, [book, currentPage, highlightManager]);

  const renderPageContent = useCallback((pageNumber: number) => {
    const content = sampleBookContent[pageNumber] || `第 ${pageNumber} 页

这是第 ${pageNumber} 页的内容。继续阅读更多精彩内容...

感知机是神经网络的起源算法。学习感知机的构造也是通向深度学习的一种重要思想。

本章将介绍感知机，重点说明感知机可以解决什么样的问题。另外，也会用简单的例子来介绍感知机的实现方法。`;

    return (
      <div 
        className="reader-content"
        style={{
          fontSize: `${fontSize}px`,
          lineHeight: lineHeight
        }}
        onMouseUp={handleSelection}
        onTouchEnd={handleSelection}
      >
        {content.split('\n').map((line, index) => {
          if (line.trim() === '') {
            return <div key={index} style={{ height: '1em' }} />;
          }
          
          const isHeading = line.startsWith('第') || line.startsWith('1.') || /^\d+\.\d+/.test(line);
          
          return (
            <p 
              key={index} 
              className={isHeading ? 'reader-heading' : 'reader-paragraph'}
              style={{
                marginTop: isHeading ? '1.5em' : '0.5em',
                fontWeight: isHeading ? 600 : 400,
                fontSize: isHeading ? `${fontSize + 2}px` : `${fontSize}px`
              }}
            >
              {line}
            </p>
          );
        })}
      </div>
    );
  }, [fontSize, lineHeight, handleSelection]);

  const pageHighlights = useMemo(() => getPageHighlights(), [getPageHighlights]);

  const handleGoBack = useCallback(() => {
    window.location.hash = '#/library';
  }, []);

  const handleHighlightClick = useCallback((highlight: Highlight) => {
    setSelectedHighlight(highlight);
    setNoteText(highlight.note || '');
    setShowNoteModal(true);
  }, []);

  const handleTocClick = useCallback((page: number) => {
    setCurrentPage(page);
  }, []);

  const renderPage = useCallback((pageNumber: number) => {
    return (
      <div className="page-content-wrapper">
        <div className="page-content">
          {renderPageContent(pageNumber)}
          
          {showHighlights && pageNumber === currentPage && pageHighlights.map((highlight, index) => (
            <motion.div
              key={highlight.id}
              className="highlight-overlay"
              style={{
                position: 'absolute',
                left: (highlight.metadata as Array<{ x?: number; y?: number; width?: number; height?: number }>)?.[0]?.x || 50,
                top: (highlight.metadata as Array<{ x?: number; y?: number; width?: number; height?: number }>)?.[0]?.y || 100 + index * 30,
                width: (highlight.metadata as Array<{ x?: number; y?: number; width?: number; height?: number }>)?.[0]?.width || 300,
                height: (highlight.metadata as Array<{ x?: number; y?: number; width?: number; height?: number }>)?.[0]?.height || 24,
                backgroundColor: highlight.color.backgroundColor,
                borderRadius: 4,
                pointerEvents: 'auto',
                cursor: 'pointer',
                zIndex: 10
              }}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.1 }}
              onClick={() => handleHighlightClick(highlight)}
            />
          ))}
        </div>

        <div className="page-footer">
          <span className="page-number">{pageNumber}</span>
        </div>
      </div>
    );
  }, [renderPageContent, showHighlights, currentPage, pageHighlights, handleHighlightClick]);

  if (!book) {
    return (
      <div className="reader-page">
        <div 
          className="empty-reader-state"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100vh',
            padding: '24px',
            textAlign: 'center'
          }}
        >
          <div style={{ fontSize: '64px', marginBottom: '16px' }}>📚</div>
          <h2 style={{ marginBottom: '8px', color: '#1e293b' }}>请选择一本书</h2>
          <p style={{ marginBottom: '24px', color: '#64748b' }}>
            从书房中选择一本书开始阅读
          </p>
          <button
            onClick={handleGoBack}
            style={{
              padding: '12px 24px',
              background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              fontSize: '14px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            前往书房
          </button>
        </div>
      </div>
    );
  }

  const bookHighlights = useMemo(() => {
    return highlightManager.getHighlightsByBook(book.id);
  }, [highlightManager, book.id]);

  const tocItems = useMemo(() => [
    { title: '第一章 感知机', page: 1, level: 1 },
    { title: '1.1 什么是感知机', page: 1, level: 2 },
    { title: '1.2 简单的逻辑电路', page: 2, level: 2 },
    { title: '1.3 感知机的实现', page: 3, level: 2 },
    { title: '1.4 感知机的局限性', page: 4, level: 2 },
    { title: '1.5 多层感知机', page: 5, level: 2 },
  ], []);

  return (
    <div className="reader-page">
      <motion.header 
        className="reader-header"
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ type: 'spring', damping: 20 }}
      >
        <div className="header-left">
          <motion.button
            className="back-btn"
            onClick={handleGoBack}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <span>←</span>
            <span>返回</span>
          </motion.button>
          
          <div className="book-info">
            <h1 className="book-title">{book.title}</h1>
            <p className="book-author">{book.author}</p>
          </div>
        </div>

        <div className="header-actions">
          <motion.button
            className={`action-btn ${!showHighlights ? 'active' : ''}`}
            onClick={toggleShowHighlights}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            title={showHighlights ? '隐藏高亮' : '显示高亮'}
          >
            <span className="icon">🖍️</span>
          </motion.button>
          
          <motion.button
            className={`action-btn ${sidebarOpen ? 'active' : ''}`}
            onClick={() => setSidebarOpen(!sidebarOpen)}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            title="侧边栏"
          >
            <span className="icon">☰</span>
          </motion.button>
        </div>
      </motion.header>

      <div className="reader-main">
        <div 
          ref={containerRef}
          className="reader-container"
        >
          <PageFlip
            totalPages={totalPages}
            initialPage={currentPage}
            onPageChange={handlePageChange}
            config={PAGE_FLIP_CONFIG}
            renderPage={renderPage}
          />
        </div>

        <AnimatePresence>
          {sidebarOpen && (
            <motion.aside
              className="reader-sidebar"
              initial={{ x: 320, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 320, opacity: 0 }}
              transition={{ type: 'spring', damping: 25 }}
            >
              <div className="sidebar-tabs">
                {(['highlights', 'toc', 'stats'] as const).map((tab) => (
                  <button
                    key={tab}
                    className={`sidebar-tab ${sidebarTab === tab ? 'active' : ''}`}
                    onClick={() => setSidebarTab(tab)}
                  >
                    {tab === 'highlights' && '高亮'}
                    {tab === 'toc' && '目录'}
                    {tab === 'stats' && '统计'}
                  </button>
                ))}
              </div>

              <div className="sidebar-content">
                {sidebarTab === 'highlights' && (
                  <div className="highlights-list">
                    {bookHighlights.length > 0 ? (
                      bookHighlights.map((highlight) => (
                        <motion.div
                          key={highlight.id}
                          className="highlight-item"
                          style={{ borderLeftColor: highlight.color.backgroundColor }}
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          onClick={() => handleTocClick(highlight.pageNumber)}
                        >
                          <div className="highlight-text">{highlight.text}</div>
                          <div className="highlight-meta">
                            <span className="page-ref">第 {highlight.pageNumber} 页</span>
                            {highlight.note && (
                              <span className="note-indicator">📝</span>
                            )}
                          </div>
                        </motion.div>
                      ))
                    ) : (
                      <div className="empty-state">
                        <div className="empty-icon">💡</div>
                        <p>暂无高亮</p>
                        <p className="hint">选中文字即可创建高亮</p>
                      </div>
                    )}
                  </div>
                )}

                {sidebarTab === 'toc' && (
                  <div className="toc-list">
                    {tocItems.map((item, index) => (
                      <motion.div
                        key={index}
                        className={`toc-item level-${item.level}`}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.05 }}
                        onClick={() => handleTocClick(item.page)}
                      >
                        <span className="toc-title">{item.title}</span>
                        <span className="toc-page">{item.page}</span>
                      </motion.div>
                    ))}
                  </div>
                )}

                {sidebarTab === 'stats' && (
                  <div className="stats-panel">
                    <div className="stat-card">
                      <div className="stat-value">{book.progress || 0}%</div>
                      <div className="stat-label">阅读进度</div>
                    </div>
                    <div className="stat-card">
                      <div className="stat-value">{bookHighlights.length}</div>
                      <div className="stat-label">高亮数量</div>
                    </div>
                    <div className="stat-card">
                      <div className="stat-value">{currentPage}</div>
                      <div className="stat-label">当前页</div>
                    </div>
                    <div className="stat-card">
                      <div className="stat-value">{totalPages}</div>
                      <div className="stat-label">总页数</div>
                    </div>
                  </div>
                )}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {isSelecting && selection && (
          <motion.div
            className="selection-toolbar"
            initial={{ opacity: 0, y: 20, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.8 }}
            style={{
              position: 'fixed',
              left: '50%',
              bottom: 100,
              transform: 'translateX(-50%)',
              zIndex: 1000
            }}
          >
            <div className="color-palette">
              {DEFAULT_HIGHLIGHT_COLORS.map((color) => (
                <motion.button
                  key={color.id}
                  className="color-btn"
                  style={{ backgroundColor: color.backgroundColor }}
                  whileHover={{ scale: 1.2 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => createHighlight(color.id)}
                  title={color.name}
                />
              ))}
              <div className="toolbar-divider" />
              <motion.button
                className="toolbar-btn note-btn"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => {
                  setShowNoteModal(true);
                }}
              >
                📝 添加笔记
              </motion.button>
              <motion.button
                className="toolbar-btn cancel-btn"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => {
                  window.getSelection()?.removeAllRanges();
                  setSelection(null);
                  setIsSelecting(false);
                }}
              >
                ✕
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showNoteModal && (
          <motion.div
            className="modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setShowNoteModal(false);
              setSelectedHighlight(null);
              setNoteText('');
            }}
          >
            <motion.div
              className="note-modal"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <h3>{selectedHighlight ? '编辑笔记' : '添加笔记'}</h3>
                <button
                  className="close-btn"
                  onClick={() => {
                    setShowNoteModal(false);
                    setSelectedHighlight(null);
                    setNoteText('');
                  }}
                >
                  ✕
                </button>
              </div>

              {selectedHighlight && (
                <div className="selected-text-preview">
                  <blockquote>{selectedHighlight.text}</blockquote>
                </div>
              )}

              <textarea
                className="note-textarea"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="在此输入笔记内容..."
                rows={6}
              />

              <div className="modal-footer">
                <motion.button
                  className="cancel-btn"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    setShowNoteModal(false);
                    setSelectedHighlight(null);
                    setNoteText('');
                  }}
                >
                  取消
                </motion.button>
                <motion.button
                  className="confirm-btn"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    if (selectedHighlight) {
                      highlightManager.updateHighlight(selectedHighlight.id, { note: noteText });
                    } else if (selection) {
                      createHighlight('yellow');
                    }
                    setShowNoteModal(false);
                    setSelectedHighlight(null);
                    setNoteText('');
                  }}
                >
                  {selectedHighlight ? '保存' : '创建'}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Reader;
