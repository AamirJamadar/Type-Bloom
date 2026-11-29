import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import '../styles/loadingScreen.css';

export default function LoadingScreen({ onFinished }) {
  const [progress, setProgress] = useState(0);
  const [isMobileDevice, setIsMobileDevice] = useState(false);
  const [bypassedMobile, setBypassedMobile] = useState(false);

  useEffect(() => {
    // Check if current device is Android or iOS
    const ua = typeof navigator !== 'undefined' ? (navigator.userAgent || navigator.vendor || window.opera || '') : '';
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
    setIsMobileDevice(isMobile);

    // If mobile, let user view the explicit mobile warning
    if (isMobile && !bypassedMobile) {
      return;
    }

    // Progress animation for desktop
    const duration = 1800; // 1.8s smooth progression
    const startTime = performance.now();

    const interval = setInterval(() => {
      const elapsed = performance.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(pct);

      if (pct >= 100) {
        clearInterval(interval);
        setTimeout(() => {
          if (onFinished) onFinished();
        }, 320);
      }
    }, 25);

    return () => clearInterval(interval);
  }, [bypassedMobile, onFinished]);

  return (
    <motion.div
      className="loading-screen-backdrop"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="loading-ambient-glow" aria-hidden="true" />

      {isMobileDevice && !bypassedMobile ? (
        <motion.div
          className="loading-card mobile-block-card"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div className="mobile-block-icon" aria-hidden="true">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
              <line x1="12" y1="18" x2="12.01" y2="18" />
              <line x1="2" y1="2" x2="22" y2="22" stroke="#EF4444" strokeWidth="2.5" />
            </svg>
          </div>

          <div className="mobile-block-badge">
            Not for Android or iOS
          </div>

          <h2 className="mobile-block-title">
            Desktop Experience Required
          </h2>

          <p className="mobile-block-desc">
            Type Bloom is designed exclusively for desktop browsers with physical keyboards and high-precision canvas rendering. It is not supported on Android or iOS.
          </p>

          <button
            type="button"
            className="mobile-continue-btn"
            onClick={() => setBypassedMobile(true)}
          >
            Continue on Mobile Anyway ↗
          </button>
        </motion.div>
      ) : (
        <>
          <motion.div
            className="loading-card"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
          >
            {/* Animated Botanical Emblem */}
            <div className="loading-emblem-wrap">
              <div className="loading-emblem-pulse" />
              <div className="loading-emblem-core">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#34D399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22v-8" />
                  <path d="M12 14c-4 0-7-3-7-7 4 0 7 3 7 7z" />
                  <path d="M12 14c4 0 7-3 7-7-4 0-7 3-7 7z" />
                  <circle cx="12" cy="7" r="2" fill="#10B981" />
                </svg>
              </div>
            </div>

            <h1 className="loading-title">Type Bloom</h1>
            <div className="loading-subtitle">Botanical Typography Studio</div>

            {/* Hairline Progress Track */}
            <div className="loading-progress-track">
              <div
                className="loading-progress-fill"
                style={{ width: `${progress}%` }}
              />
            </div>

            {/* Notice Badge */}
            <div className="loading-platform-badge">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>Not for Android or iOS</span>
            </div>
            <div className="loading-platform-sub">
              Desktop keyboard & display required
            </div>
          </motion.div>

          {/* Left Bottom Percentage with Consolas Font */}
          <motion.div
            className="loading-bottom-left"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.35, delay: 0.1 }}
          >
            <div className="loading-bottom-tag">LOADING SYSTEM</div>
            <div className="loading-bottom-percent">{progress}%</div>
          </motion.div>

          {/* Bottom Right Studio Metadata */}
          <motion.div
            className="loading-bottom-right"
            aria-hidden="true"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.35, delay: 0.1 }}
          >
            <span>TYPE BLOOM // V1.0</span>
            <span>PHYSICAL KEYBOARD REQUIRED</span>
          </motion.div>
        </>
      )}
    </motion.div>
  );
}
