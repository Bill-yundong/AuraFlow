import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAppStore } from '../../stores/appStore';
import './Library.css';

interface BookCardProps {
  book: {
    id: string;
    title: string;
    author: string;
    coverUrl: string;
    progress: number;
    currentPage: number;
    totalPages: number;
    lastReadAt: number;
    category: string;
  };
  onClick: () => void;
}

const BookCard: React.FC<BookCardProps> = ({ book, onClick }) => {
  const formatLastRead = (timestamp: number) => {
    const now = Date.now();
    const diff = now - timestamp;
    
    if (diff < 60000) return '刚刚阅读';
    if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)} 天前`;
    
    return new Date(timestamp).toLocaleDateString('zh-CN');
  };

  return (
    <motion.div
      className="book-card"
      whileHover={{ scale: 1.03, y: -5 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      layout
    >
      <div className="book-cover">
        <img src={book.coverUrl} alt={book.title} loading="lazy" />
        <div className="book-progress-overlay">
          <div className="progress-text">{book.progress}%</div>
        </div>
      </div>
      <div className="book-info">
        <div className="book-category">{book.category}</div>
        <h3 className="book-title">{book.title}</h3>
        <p className="book-author">{book.author}</p>
        <div className="book-progress">
          <div className="progress-bar">
            <div 
              className="progress-fill"
              style={{ width: `${book.progress}%` }}
            />
          </div>
          <span className="progress-info">
            第 {book.currentPage} 页 / 共 {book.totalPages} 页
          </span>
        </div>
        <div className="book-last-read">
          {formatLastRead(book.lastReadAt)}
        </div>
      </div>
    </motion.div>
  );
};

export const Library: React.FC = () => {
  const { books, setCurrentBook, currentBookId } = useAppStore();
  const [selectedCategory, setSelectedCategory] = React.useState<string>('全部');
  const [searchQuery, setSearchQuery] = React.useState('');

  const booksArray = Array.from(books.values());
  
  const categories = ['全部', ...new Set(booksArray.map(b => b.category))];

  const filteredBooks = booksArray.filter(book => {
    const matchesCategory = selectedCategory === '全部' || book.category === selectedCategory;
    const matchesSearch = searchQuery === '' || 
      book.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      book.author.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handleBookClick = (bookId: string) => {
    setCurrentBook(bookId);
    window.location.hash = '#/reader';
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 }
  };

  return (
    <div className="library-page">
      <motion.header 
        className="library-header"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="header-content">
          <h1 className="library-title">我的书房</h1>
          <p className="library-subtitle">
            共 {booksArray.length} 本书 · 已阅读 {booksArray.reduce((sum, b) => sum + b.currentPage, 0)} 页
          </p>
        </div>
        
        <div className="search-bar">
          <input
            type="text"
            placeholder="搜索书籍..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
          />
        </div>
      </motion.header>

      <motion.div 
        className="category-filters"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2 }}
      >
        {categories.map(category => (
          <motion.button
            key={category}
            className={`category-btn ${selectedCategory === category ? 'active' : ''}`}
            onClick={() => setSelectedCategory(category)}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            {category}
          </motion.button>
        ))}
      </motion.div>

      <AnimatePresence mode="wait">
        {filteredBooks.length > 0 ? (
          <motion.div
            key="books-grid"
            className="books-grid"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            exit={{ opacity: 0 }}
          >
            {filteredBooks.map(book => (
              <motion.div
                key={book.id}
                variants={itemVariants}
              >
                <BookCard
                  book={book}
                  onClick={() => handleBookClick(book.id)}
                />
              </motion.div>
            ))}
          </motion.div>
        ) : (
          <motion.div
            key="empty-state"
            className="empty-library"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="empty-icon">📚</div>
            <h3>书架空空如也</h3>
            <p>添加一些书籍开始您的阅读之旅吧</p>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div 
        className="reading-stats"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
      >
        <h3>阅读统计</h3>
        <div className="stats-grid">
          <div className="stat-item">
            <div className="stat-value">{booksArray.length}</div>
            <div className="stat-label">收藏书籍</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">
              {booksArray.filter(b => b.progress > 0).length}
            </div>
            <div className="stat-label">正在阅读</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">
              {booksArray.filter(b => b.progress >= 100).length}
            </div>
            <div className="stat-label">已完成</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">
              {Math.round(booksArray.reduce((sum, b) => sum + b.progress, 0) / Math.max(1, booksArray.length))}%
            </div>
            <div className="stat-label">平均进度</div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default Library;
