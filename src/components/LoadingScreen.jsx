import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { preloadImportantComponents } from '../engine/preloader';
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

// Crisp 5x7 hardware LED dot-matrix bitmaps for digits 0-9 and '%'
const DOT_MATRIX_GLYPHS = {
  '0': [
    '01110',
    '10001',
    '10011',
    '10101',
    '11001',
    '10001',
    '01110',
  ],
  '1': [
    '00100',
    '01100',
    '00100',
    '00100',
    '00100',
    '00100',
    '01110',
  ],
  '2': [
    '01110',
    '10001',
    '00001',
    '00110',
    '01000',
    '10000',
    '11111',
  ],
  '3': [
    '01110',
    '10001',
    '00001',
    '00110',
    '00001',
    '10001',
    '01110',
  ],
  '4': [
    '00010',
    '00110',
    '01010',
    '10010',
    '11111',
    '00010',
    '00010',
  ],
  '5': [
    '11111',
    '10000',
    '11110',
    '00001',
    '00001',
    '10001',
    '01110',
  ],
  '6': [
    '00110',
    '01000',
    '10000',
    '11110',
    '10001',
    '10001',
    '01110',
  ],
  '7': [
    '11111',
    '00001',
    '00010',
    '00100',
    '01000',
    '01000',
    '01000',
  ],
  '8': [
    '01110',
    '10001',
    '10001',
    '01110',
    '10001',
    '10001',
    '01110',
  ],
  '9': [
    '01110',
    '10001',
    '10001',
    '01111',
    '00001',
    '00010',
    '01100',
  ],
  '%': [
    '11000',
    '11001',
    '00010',
    '00100',
    '01000',
    '10011',
    '00011',
  ],
};

function DotMatrixPercentage({ value }) {
  const text = `${value}%`;
  return (
    <div className="dot-matrix-readout" aria-label={text} role="status">
      {Array.from(text).map((ch, charIdx) => {
        const rows = DOT_MATRIX_GLYPHS[ch] || DOT_MATRIX_GLYPHS['0'];
        return (
          <svg
            key={`${charIdx}-${ch}`}
            className="dot-matrix-glyph"
            viewBox="0 0 5 7"
            aria-hidden="true"
          >
            {rows.map((rowStr, rIdx) =>
              Array.from(rowStr).map((bit, cIdx) => (
                <circle
                  key={`${rIdx}-${cIdx}`}
                  cx={cIdx + 0.5}
                  cy={rIdx + 0.5}
                  r={bit === '1' ? 0.37 : 0.28}
                  className={bit === '1' ? 'dot-matrix-dot on' : 'dot-matrix-dot off'}
                />
              ))
            )}
          </svg>
        );
      })}
      <span className="dot-matrix-sr-only">{text}</span>
    </div>
  );
}

function easeSmoothProgress(t) {
  // Smooth organic S-curve blended with gentle linear momentum from frame 0
  const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  return 0.18 * t + 0.82 * eased;
}

export default function LoadingScreen({ engine, text = '', onReady, onFinished }) {
  const [progress, setProgress] = useState(0);
  const [isScattering, setIsScattering] = useState(false);
  const titleRef = useRef(null);
  const preloadPctRef = useRef(0);
  const onReadyRef = useRef(onReady);
  const onFinishedRef = useRef(onFinished);

  useEffect(() => {
    onReadyRef.current = onReady;
    onFinishedRef.current = onFinished;
  }, [onReady, onFinished]);

  useEffect(() => {
    let cancelled = false;
    const minDuration = 1950;
    const maxTimeout = 3200;
    const startTime = performance.now();
    let rafId = null;
    let holdTimer = null;
    let finishTimer = null;
    let completed = false;
    let lastShownPct = -1;
    let currentSmoothPct = 0;

    preloadImportantComponents({
      engine,
      text,
      onProgress: (pct) => {
        if (!cancelled) {
          preloadPctRef.current = Math.max(preloadPctRef.current, pct);
        }
      },
    }).then(() => {
      if (!cancelled) {
        preloadPctRef.current = 100;
      }
    });

    const tick = (now) => {
      if (cancelled) return;
      const elapsed = now - startTime;
      const rawT = Math.min(1, elapsed / minDuration);
      const visualPct = easeSmoothProgress(rawT) * 100;
      const timedOut = elapsed >= maxTimeout;
      const effectiveRealPct = timedOut ? 100 : preloadPctRef.current;

      // Never rush ahead of actual preloading, while gliding smoothly toward target
      const targetPct = Math.min(visualPct, effectiveRealPct);
      currentSmoothPct += (targetPct - currentSmoothPct) * 0.24;
      if (rawT >= 1 && effectiveRealPct >= 100 && currentSmoothPct > 98.5) {
        currentSmoothPct = 100;
      }

      const displayPct = Math.min(100, Math.round(currentSmoothPct));
      // Calibrate fill range (20%..82%) to the uppercase cap-height box so 50% hits exact visual mid-letter
      const mappedFill = 20 + (currentSmoothPct / 100) * 62;
      const waveX = (elapsed * 0.13) % 160;

      if (titleRef.current) {
        titleRef.current.style.setProperty('--fill-y', `${mappedFill.toFixed(2)}%`);
        titleRef.current.style.setProperty('--wave-x', `${waveX.toFixed(2)}px`);
      }

      if (displayPct !== lastShownPct) {
        lastShownPct = displayPct;
        setProgress(displayPct);
      }

      if ((rawT >= 1 && effectiveRealPct >= 100 && currentSmoothPct >= 99.8) || timedOut) {
        if (!completed) {
          completed = true;
          setProgress(100);
          if (titleRef.current) {
            titleRef.current.style.setProperty('--fill-y', '84%');
          }
          // Pre-paint the ready garden underneath right before letters scatter away
          if (onReadyRef.current) onReadyRef.current();

          holdTimer = setTimeout(() => {
            if (cancelled) return;
            setIsScattering(true);
            finishTimer = setTimeout(() => {
              if (!cancelled && onFinishedRef.current) onFinishedRef.current();
            }, 680);
          }, 160);
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (holdTimer) clearTimeout(holdTimer);
      if (finishTimer) clearTimeout(finishTimer);
    };
  }, [engine]);

  return (
    <motion.div
      className="loading-screen-backdrop"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
    >
      {/* Centered TYPE BLOOM letters with liquid wave fill & scatter animation */}
      <div
        ref={titleRef}
        className="loading-center-title"
        aria-label="TYPE BLOOM"
        style={{ '--fill-y': '18%', '--wave-x': '0px' }}
      >
        {LETTERS.map((item, index) => {
          if (item.isSpace) {
            return <span key={`space-${index}`} className="loading-letter-space" />;
          }

          return (
            <motion.span
              key={`letter-${index}`}
              className="loading-letter"
              style={{ '--char-phase': `${index * 22}px` }}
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
                        delay: index * 0.035,
                      },
                    }
              }
            >
              <span className="loading-letter-outline" aria-hidden="true">
                {item.ch}
              </span>
              <span className="loading-letter-liquid">{item.ch}</span>
            </motion.span>
          );
        })}
      </div>

      {/* Dot Matrix Percentage at Left Bottom Corner */}
      <motion.div
        className="loading-bottom-left"
        initial={{ opacity: 0, y: 10 }}
        animate={isScattering ? { opacity: 0, y: -6 } : { opacity: 1, y: 0 }}
        transition={{ duration: isScattering ? 0.3 : 0.4 }}
      >
        <DotMatrixPercentage value={progress} />
      </motion.div>
    </motion.div>
  );
}
