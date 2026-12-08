import React from 'react';
import { motion } from 'framer-motion';

export default function ModeToggle({
  mode,
  setMode,
  isMusicPlaying,
  onToggleMusic,
}) {
  const modes = [
    { id: 'type', label: 'Type' },
    { id: 'poster', label: 'Poster' },
  ];

  return (
    <div className="top-nav-group" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      {/* Music Toggle */}
      <motion.button
        type="button"
        className={`music-toggle-btn ${isMusicPlaying ? 'playing' : ''}`}
        data-lg=""
        onClick={onToggleMusic}
        aria-label={isMusicPlaying ? 'Turn off ambient music' : 'Turn on ambient music'}
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 520, damping: 32 }}
      >
        <span className="music-toggle-icon">
          {isMusicPlaying ? (
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18V5l12-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
          ) : (
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="1" y1="1" x2="23" y2="23" />
              <path d="M9 9v9" />
              <path d="M9 5l12-2v7" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
          )}
        </span>
        <span className="music-dot" />
        <span className="music-toggle-label">
          {isMusicPlaying ? 'Music ON' : 'Music OFF'}
        </span>
        {isMusicPlaying && (
          <span className="music-wave-bars" aria-hidden="true">
            <span className="bar bar-1" />
            <span className="bar bar-2" />
            <span className="bar bar-3" />
          </span>
        )}
      </motion.button>

      <div data-tg="modes" data-lg="">
        {modes.map((m) => {
          const isActive = mode === m.id;
          return (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className={isActive ? 'active' : ''}
              aria-pressed={isActive}
              style={{ position: 'relative' }}
            >
              {isActive && (
                <motion.div
                  layoutId="activeMode"
                  className="mode-pill-indicator"
                  transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                />
              )}
              <span style={{ position: 'relative', zIndex: 1 }}>{m.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
