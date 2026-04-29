import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Library } from './pages/Library/Library';
import { Reader } from './pages/Reader/Reader';
import './App.css';

type Route = 'library' | 'reader';

const App: React.FC = () => {
  const [currentRoute, setCurrentRoute] = useState<Route>('library');
  const [isTransitioning, setIsTransitioning] = useState(false);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.slice(2) || 'library';
      if (hash === 'reader' || hash === 'library') {
        setIsTransitioning(true);
        setTimeout(() => {
          setCurrentRoute(hash as Route);
          setIsTransitioning(false);
        }, 200);
      }
    };

    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateTo = (route: Route) => {
    window.location.hash = `/${route}`;
  };

  const pageVariants = {
    initial: {
      opacity: 0,
      x: 20
    },
    animate: {
      opacity: 1,
      x: 0,
      transition: {
        duration: 0.3,
        ease: 'easeOut'
      }
    },
    exit: {
      opacity: 0,
      x: -20,
      transition: {
        duration: 0.2,
        ease: 'easeIn'
      }
    }
  };

  return (
    <div className="app-container">
      <AnimatePresence mode="wait">
        {isTransitioning ? (
          <motion.div
            key="loading"
            className="loading-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="loading-spinner" />
          </motion.div>
        ) : currentRoute === 'library' ? (
          <motion.div
            key="library"
            className="route-container"
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <Library />
          </motion.div>
        ) : (
          <motion.div
            key="reader"
            className="route-container"
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <Reader />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {currentRoute === 'reader' && (
          <motion.nav
            className="bottom-navigation"
            initial={{ y: 100 }}
            animate={{ y: 0 }}
            exit={{ y: 100 }}
            transition={{ type: 'spring', damping: 25 }}
          >
            <button
              className={`nav-item ${currentRoute === 'library' ? 'active' : ''}`}
              onClick={() => navigateTo('library')}
            >
              <span className="nav-icon">📚</span>
              <span className="nav-label">书房</span>
            </button>
            <button
              className={`nav-item ${currentRoute === 'reader' ? 'active' : ''}`}
              onClick={() => navigateTo('reader')}
            >
              <span className="nav-icon">📖</span>
              <span className="nav-label">阅读</span>
            </button>
          </motion.nav>
        )}
      </AnimatePresence>
    </div>
  );
};

export default App;
