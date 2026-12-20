import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FLOWERS,
  PAL,
  FLOWER_ANIMS,
  JITTER_MODES,
  FONT_OPTIONS,
  WEATHER_MODES,
} from '../engine/constants';
import { sound } from '../engine/audioEngine';
import { FlowerIcon } from './FlowerIcons';
import CustomPaletteEditor from './CustomPaletteEditor';
import { InteractiveHoverButton } from './InteractiveHoverButton';

const getDisplayName = (id, label) => {
  if (id === 'gerbera') return 'Gerbera';
  if (id === 'clover') return 'Clover';
  if (id === 'chrysanthemum') return 'Chrysanth';
  if (id === 'alstroemeria') return 'Alstroem';
  return label;
};

const isMacPlatform = () =>
  typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');

export default function BottomBar({
  paletteIndex,
  setPaletteIndex,
  customPalette,
  onUpdateCustomPalette,
  flowerType,
  setFlowerType,
  onCopy,
  onPaste,
  onSavePNG,
  onSaveSVG,
  onClear,
  onRegrow,
  settings,
  onUpdateSettings,
  currentPalette,
}) {
  const [copied, setCopied] = useState(false);
  const [cmdCollapsed, setCmdCollapsed] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [customPalOpen, setCustomPalOpen] = useState(false);
  const commandsRef = useRef(null);
  const settingsRef = useRef(null);
  const customPalRef = useRef(null);
  const customBtnRef = useRef(null);
  const scrollRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const modKey = isMacPlatform() ? '⌘' : 'Ctrl';
  const textColor = currentPalette.C.text;
  const bgColor = currentPalette.bg;
  const rgb = [1, 3, 5].map((i) => parseInt(textColor.slice(i, i + 2), 16));
  const uiLine = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.35)`;

  const updateScrollState = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 6);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 6);
  };

  useEffect(() => {
    updateScrollState();
    const el = scrollRef.current;
    if (!el) return;
    el.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState);
    return () => {
      el.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
    };
  }, []);

  useEffect(() => {
    if (cmdCollapsed && !settingsOpen && !customPalOpen) return;
    const onOutsidePointer = (e) => {
      if (!cmdCollapsed && commandsRef.current && !commandsRef.current.contains(e.target)) {
        setCmdCollapsed(true);
      }
      if (settingsOpen && settingsRef.current && !settingsRef.current.contains(e.target)) {
        setSettingsOpen(false);
      }
      if (
        customPalOpen &&
        customPalRef.current &&
        !customPalRef.current.contains(e.target) &&
        (!customBtnRef.current || !customBtnRef.current.contains(e.target))
      ) {
        setCustomPalOpen(false);
      }
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') {
        setCmdCollapsed(true);
        setSettingsOpen(false);
        setCustomPalOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutsidePointer, true);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('pointerdown', onOutsidePointer, true);
      window.removeEventListener('keydown', onEsc);
    };
  }, [cmdCollapsed, settingsOpen, customPalOpen]);

  useEffect(() => {
    if (!scrollRef.current) return;
    const activeBtn = scrollRef.current.querySelector('.flower-glass-card.active');
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
    const timer = setTimeout(updateScrollState, 350);
    return () => clearTimeout(timer);
  }, [flowerType]);

  const handleScroll = (dir) => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: dir * 260, behavior: 'smooth' });
      setTimeout(updateScrollState, 280);
    }
  };

  const handleSelectAllClick = (e) => {
    e.stopPropagation();
    window.dispatchEvent(new CustomEvent('tg-select-all'));
  };

  const handleCopyClick = (e) => {
    e.stopPropagation();
    if (onCopy && onCopy()) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const handlePasteClick = (e) => {
    e.stopPropagation();
    if (onPaste) onPaste();
  };

  const handleFlowerWheel = (e) => {
    if (!scrollRef.current) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      scrollRef.current.scrollLeft += e.deltaY * 0.9;
    }
  };

  return (
    <>
      {/* Top-Left Collapsible Glassmorphism Commands Menu & Glass Plaque Button */}
      <div
        ref={commandsRef}
        className="commands-left-corner"
        style={{ '--ui': textColor, '--uiline': uiLine }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="commands-top-row" style={{ display: 'flex', alignItems: 'center', gap: '14px', pointerEvents: 'auto' }}>
          <motion.button
            type="button"
            className={`commands-trigger-pill ${!cmdCollapsed ? 'open' : ''}`}
            data-lg=""
            onClick={(e) => {
              e.stopPropagation();
              setCmdCollapsed((prev) => !prev);
            }}
            aria-expanded={!cmdCollapsed}
            title={cmdCollapsed ? 'Expand commands menu' : 'Collapse commands menu'}
            whileHover={{ y: -1, scale: 1.03 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 520, damping: 32 }}
          >
            <span className="cmd-panel-dot" />
            <span className="cmd-panel-title">COMMANDS</span>
            <svg
              className={`cmd-collapse-chevron ${cmdCollapsed ? 'is-collapsed' : ''}`}
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </motion.button>

          <InteractiveHoverButton
            text="Bugs"
            hoverText="AamirJamadar"
            href="https://github.com/AamirJamadar"
          />
        </div>

        <AnimatePresence>
          {!cmdCollapsed && (
            <motion.div
              key="cmd-dropdown"
              className="commands-dropdown-card"
              data-lg=""
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 440, damping: 32 }}
            >
              <div className="cmd-panel-inner">
                <button
                  type="button"
                  className="cmd-item-btn"
                  onClick={handleSelectAllClick}
                  title={`Select all text (${modKey}+A)`}
                >
                  <div className="cmd-keys">
                    <kbd>{modKey}</kbd><span className="cmd-plus">+</span><kbd>A</kbd>
                  </div>
                  <span className="cmd-desc">Select all</span>
                </button>

                <button
                  type="button"
                  className="cmd-item-btn"
                  onClick={handleCopyClick}
                  title={`Copy text (${modKey}+C)`}
                >
                  <div className="cmd-keys">
                    <kbd>{modKey}</kbd><span className="cmd-plus">+</span><kbd>C</kbd>
                  </div>
                  <span className="cmd-desc">{copied ? '✓ Copied' : 'Copy'}</span>
                </button>

                <button
                  type="button"
                  className="cmd-item-btn"
                  onClick={handlePasteClick}
                  title={`Paste text into garden (${modKey}+V)`}
                >
                  <div className="cmd-keys">
                    <kbd>{modKey}</kbd><span className="cmd-plus">+</span><kbd>V</kbd>
                  </div>
                  <span className="cmd-desc">Paste</span>
                </button>

                <div className="cmd-divider" />

                <div className="cmd-item-info">
                  <div className="cmd-keys"><kbd>↵</kbd></div>
                  <span className="cmd-desc">New line</span>
                </div>

                <div className="cmd-item-info">
                  <div className="cmd-keys"><kbd>space</kbd></div>
                  <span className="cmd-desc">Cuts stem</span>
                </div>

                <div className="cmd-item-info">
                  <div className="cmd-keys"><kbd>⌫</kbd></div>
                  <span className="cmd-desc">Withers</span>
                </div>

                <div className="cmd-item-info">
                  <div className="cmd-keys"><kbd>2× click</kbd></div>
                  <span className="cmd-desc">Plant flower</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div
        data-tg="bar"
        style={{
          '--ui': textColor,
          '--uiline': uiLine,
          '--uibg': bgColor,
          color: 'var(--lg-ink, ' + textColor + ')',
        }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <AnimatePresence>
          {customPalOpen && customPalette && (
            <motion.div
              ref={customPalRef}
              className="custom-pal-popover"
              data-lg=""
              role="dialog"
              aria-label="Custom color palette"
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 440, damping: 32 }}
            >
              <CustomPaletteEditor
                customPalette={customPalette}
                onUpdateCustomPalette={onUpdateCustomPalette}
                onClose={() => setCustomPalOpen(false)}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div
          data-tg="ctrls"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
        >
          {/* Flower selector dock */}
          <div className="crow">
            <div className="flower-glass-dock" data-lg="">
              <button
                type="button"
                className={`flower-nav-arrow left ${!canScrollLeft ? 'disabled' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleScroll(-1);
                }}
                disabled={!canScrollLeft}
                title="Scroll flowers left"
                aria-label="Scroll left"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
              </button>

              <div
                className={`flower-glass-scroll ${canScrollLeft ? 'fade-left' : ''} ${canScrollRight ? 'fade-right' : ''}`}
                ref={scrollRef}
                onWheel={handleFlowerWheel}
              >
                {FLOWERS.map(([id, label]) => {
                  const selected = flowerType === id;
                  const displayName = getDisplayName(id, label);
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={selected}
                      className={`flower-glass-card ${selected ? 'active' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setFlowerType(id);
                      }}
                      title={label}
                    >
                      {selected && (
                        <motion.span
                          layoutId="activeFlowerCard"
                          className="flower-card-active-bg"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                        />
                      )}
                      <div className="flower-card-icon">
                        <FlowerIcon id={id} size={32} />
                      </div>
                      <span className="flower-card-name">{displayName}</span>
                      <span className="flower-card-active-dot" />
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                className={`flower-nav-arrow right ${!canScrollRight ? 'disabled' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleScroll(1);
                }}
                disabled={!canScrollRight}
                title="Scroll flowers right"
                aria-label="Scroll right"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </div>
          </div>

          {/* Palette row + Action pills */}
          <div className="crow">
            <div data-tg="pal" data-lg="">
              {PAL.map((p, i) => {
                const isSelected = paletteIndex === i;
                const defaultRim = currentPalette.isLightText
                  ? 'rgba(255, 255, 255, 0.22)'
                  : 'rgba(0, 0, 0, 0.18)';
                return (
                  <motion.button
                    key={p[0]}
                    type="button"
                    data-tg="sw"
                    title={p[0]}
                    aria-label={p[0]}
                    aria-pressed={isSelected}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPaletteIndex(i, e);
                        setCustomPalOpen(false);
                      }}
                    animate={{ scale: isSelected ? 1.15 : 1 }}
                    whileHover={{ scale: 1.22 }}
                    whileTap={{ scale: 0.9 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                    style={{
                      background: p[1],
                      border:
                        '1.5px solid ' +
                        (isSelected ? textColor : p[1] === bgColor ? uiLine : defaultRim),
                    }}
                  >
                    <span data-tg="dot" style={{ background: p[2] }} />
                  </motion.button>
                );
              })}

              <motion.button
                ref={customBtnRef}
                type="button"
                data-tg="sw"
                className="custom-pal-trigger-sw"
                title="Customize color palette"
                aria-label="Customize color palette"
                aria-pressed={paletteIndex === 'custom'}
                aria-expanded={customPalOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  setPaletteIndex('custom', e);
                  setCustomPalOpen((prev) => !prev);
                }}
                animate={{ scale: paletteIndex === 'custom' ? 1.15 : 1 }}
                whileHover={{ scale: 1.22 }}
                whileTap={{ scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                style={{
                  border:
                    '1.5px solid ' +
                    (paletteIndex === 'custom' ? textColor : uiLine),
                }}
              >
                <span
                  data-tg="dot"
                  style={{
                    background:
                      paletteIndex === 'custom' && customPalette
                        ? customPalette[1]
                        : '#FFFFFF',
                  }}
                />
              </motion.button>
            </div>

            <div className="btns">
              <motion.button
                type="button"
                className="pill"
                data-lg=""
                onClick={handleCopyClick}
                title={`Copy current words (${modKey}+C)`}
                whileHover={{ y: -1, scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 520, damping: 32 }}
              >
                {copied ? '✓ Copied' : 'Copy'}
              </motion.button>
              <motion.button
                type="button"
                className="pill"
                data-lg=""
                onClick={handlePasteClick}
                title={`Paste text into garden (${modKey}+V)`}
                whileHover={{ y: -1, scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 520, damping: 32 }}
              >
                Paste
              </motion.button>
              <motion.button
                type="button"
                className="pill"
                data-lg=""
                onClick={(e) => {
                  e.stopPropagation();
                  onSavePNG();
                }}
                whileHover={{ y: -1, scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 520, damping: 32 }}
              >
                PNG
              </motion.button>
              <motion.button
                type="button"
                className="pill"
                data-lg=""
                onClick={(e) => {
                  e.stopPropagation();
                  onSaveSVG();
                }}
                whileHover={{ y: -1, scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 520, damping: 32 }}
              >
                SVG
              </motion.button>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Bottom-Right Refined Settings Corner */}
      {settings && (
        <div
          className="settings-right-corner"
          ref={settingsRef}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <AnimatePresence>
            {settingsOpen && (
              <motion.div
                className="garden-settings-popover"
                data-lg=""
                role="dialog"
                aria-label="Garden settings"
                initial={{ opacity: 0, y: 12, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 440, damping: 32 }}
              >
                <div className="settings-header">
                  <div className="settings-header-left">
                    <span className="settings-header-dot" />
                    <span className="settings-header-title">SETTINGS</span>
                  </div>
                  <button
                    type="button"
                    className="settings-close-btn"
                    onClick={() => setSettingsOpen(false)}
                    aria-label="Close settings"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </div>

                {/* Font Style Section */}
                <div className="settings-section">
                  <div className="settings-section-head">
                    <span className="settings-section-label">FONT STYLE</span>
                    <span className="settings-font-badge">
                      {FONT_OPTIONS.find((f) => f.id === (settings.fontFamily || 'fraunces'))?.category || 'Serif'}
                    </span>
                  </div>
                  <div className="settings-font-grid">
                    {FONT_OPTIONS.map((font) => {
                      const activeFont = (settings.fontFamily || 'fraunces') === font.id;
                      return (
                        <button
                          key={font.id}
                          type="button"
                          aria-pressed={activeFont}
                          className={`settings-font-chip ${activeFont ? 'active' : ''}`}
                          onClick={() => onUpdateSettings({ fontFamily: font.id })}
                        >
                          {activeFont && (
                            <motion.span
                              layoutId="settingsFontPill"
                              className="settings-chip-bg"
                              transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                            />
                          )}
                          <span
                            className="settings-font-chip-name"
                            style={{ fontFamily: font.family }}
                          >
                            {font.label}
                          </span>
                          <span className="settings-font-chip-sub">{font.sub}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="settings-section">
                  <div className="settings-section-label">FLOWER MOTION</div>
                  <div className="settings-anim-grid">
                    {FLOWER_ANIMS.map(([id, label]) => {
                      const activeAnim = (settings.flowerAnim || 'unfurl') === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={activeAnim}
                          className={`settings-anim-chip ${activeAnim ? 'active' : ''}`}
                          onClick={() => onUpdateSettings({ flowerAnim: id })}
                        >
                          {activeAnim && (
                            <motion.span
                              layoutId="settingsFlowerAnimPill"
                              className="settings-chip-bg"
                              transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                            />
                          )}
                          <span className="settings-chip-label">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="settings-section">
                  <div className="settings-section-label">JITTER STYLE</div>
                  <div className="settings-anim-grid">
                    {JITTER_MODES.map(([id, label]) => {
                      const activeJitter = (settings.jitterMode || 'smooth') === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={activeJitter}
                          className={`settings-anim-chip ${activeJitter ? 'active' : ''}`}
                          onClick={() => onUpdateSettings({ jitterMode: id })}
                        >
                          {activeJitter && (
                            <motion.span
                              layoutId="settingsJitterPill"
                              className="settings-chip-bg"
                              transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                            />
                          )}
                          <span className="settings-chip-label">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="settings-section">
                  <div className="settings-section-label">ATMOSPHERE</div>
                  <div className="settings-anim-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                    {WEATHER_MODES.map((w) => {
                      const activeWeather = (settings.weather || 'petals') === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          aria-pressed={activeWeather}
                          className={`settings-anim-chip ${activeWeather ? 'active' : ''}`}
                          onClick={() => onUpdateSettings({ weather: w.id })}
                        >
                          {activeWeather && (
                            <motion.span
                              layoutId="settingsWeatherPill"
                              className="settings-chip-bg"
                              transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                            />
                          )}
                          <span className="settings-chip-label">{w.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="settings-section">
                  <div className="settings-slider-head">
                    <label htmlFor="tg-density-range" className="settings-section-label">
                      STEM DENSITY
                    </label>
                    <span className="settings-density-badge">{settings.density.toFixed(1)}×</span>
                  </div>
                  <input
                    id="tg-density-range"
                    className="settings-range-input"
                    type="range"
                    min="0.5"
                    max="1.6"
                    step="0.1"
                    value={settings.density}
                    onChange={(e) => onUpdateSettings({ density: parseFloat(e.target.value) })}
                    onMouseUp={() => onRegrow && onRegrow()}
                    onTouchEnd={() => onRegrow && onRegrow()}
                  />
                </div>

                <div className="settings-toggle-row">
                  <span className="settings-toggle-text">Butterflies</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!!settings.butterflies}
                    aria-label="Toggle butterflies"
                    className={`settings-switch ${settings.butterflies ? 'on' : ''}`}
                    onClick={() => onUpdateSettings({ butterflies: !settings.butterflies })}
                  >
                    <span className="settings-switch-thumb" />
                  </button>
                </div>

                <div className="settings-actions">
                  <button
                    type="button"
                    className="settings-action-btn"
                    onClick={() => onRegrow && onRegrow()}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="23 4 23 10 17 10" />
                      <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                    </svg>
                    Regrow
                  </button>
                  <button
                    type="button"
                    className="settings-action-btn danger"
                    onClick={() => onClear && onClear()}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    </svg>
                    Clear
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.button
            type="button"
            className={`settings-trigger-pill ${settingsOpen ? 'active' : ''}`}
            data-lg=""
            aria-expanded={settingsOpen}
            aria-label="Garden settings"
            title="Garden settings"
            onClick={(e) => {
              e.stopPropagation();
              setSettingsOpen((prev) => !prev);
            }}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -1, scale: 1.03 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 520, damping: 32 }}
          >
            <svg
              className={`settings-gear-icon ${settingsOpen ? 'open' : ''}`}
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
            <span>SETTINGS</span>
          </motion.button>
        </div>
      )}
    </>
  );
}
