import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import '../styles/loadingScreen.css';

const LETTERS = [
  { ch: 'T', x: -240, y: -160, rotate: -45, scale: 0.3 },
  { ch: 'Y', x: -140, y: -260, rotate: -30, scale: 0.2 },
  { ch: 'P', x: -60,  y: 200,  rotate: 35,  scale: 0.4 },
  { ch: 'E', x: -180, y: 140,  rotate: 45,  scale: 0.3 },
  { ch: ' ', isSpace: true },
  { ch: 'B', x: 80,   y: -220, rotate: -40, scale: 0.2 },
  { ch: 'L', x: 160,  y: 190,  rotate: 30,  scale: 0.4 },
  { ch: 'O', x: 260,  y: -140, rotate: 60,  scale: 0.3 },
  { ch: 'O', x: 220,  y: 160,  rotate: -55, scale: 0.3 },
  { ch: 'M', x: 300,  y: -80,  rotate: 45,  scale: 0.4 },
];

export default function LoadingScreen({ onFinished }) {
  const [progress, setProgress] = useState(0);
  const [isScattering, setIsScattering] = useState(false);

  useEffect(() => {
    const duration = 1800; // 1.8s countup
    const startTime = performance.now();

    const interval = setInterval(() => {
      const elapsed = performance.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(pct);

      if (pct >= 100) {
        clearInterval(interval);
        // Trigger scatter animation
        setIsScattering(true);

        // Transition page after scatter plays out
        setTimeout(() => {
          if (onFinished) onFinished();
        }, 700);
      }
    }, 25);

    return () => clearInterval(interval);
  }, [onFinished]);

  return (
    <motion.div
      className="loading-screen-backdrop"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
    >
      {/* Centered TYPE BLOOM letters with entrance & scatter animations */}
      <div className="loading-center-title" aria-label="TYPE BLOOM">
        {LETTERS.map((item, index) => {
          if (item.isSpace) {
            return <span key={`space-${index}`} className="loading-letter-space" />;
          }

          return (
            <motion.span
              key={`letter-${index}`}
              className="loading-letter"
              initial={{ opacity: 0, y: 24, filter: 'blur(8px)' }}
              animate={
                isScattering
                  ? {
                      x: item.x,
                      y: item.y,
                      rotate: item.rotate,
                      scale: item.scale,
                      opacity: 0,
                      filter: 'blur(14px)',
                      transition: {
                        duration: 0.65,
                        ease: [0.16, 1, 0.3, 1],
                        delay: index * 0.015,
                      },
                    }
                  : {
                      x: 0,
                      y: 0,
                      rotate: 0,
                      scale: 1,
                      opacity: 1,
                      filter: 'blur(0px)',
                      transition: {
                        duration: 0.45,
                        ease: 'easeOut',
                        delay: index * 0.04,
                      },
                    }
              }
            >
              {item.ch}
            </motion.span>
          );
        })}
      </div>

      {/* Percentage at the Left Bottom Corner in Consolas Font */}
      <motion.div
        className="loading-bottom-left"
        style={{
          fontFamily: "Consolas, 'Consolas', Inconsolata, 'Lucida Console', Monaco, monospace",
          fontVariantNumeric: 'tabular-nums',
        }}
        initial={{ opacity: 0, y: 10 }}
        animate={isScattering ? { opacity: 0, y: -6 } : { opacity: 1, y: 0 }}
        transition={{ duration: isScattering ? 0.3 : 0.4 }}
      >
        {progress}%
      </motion.div>
    </motion.div>
  );
}
