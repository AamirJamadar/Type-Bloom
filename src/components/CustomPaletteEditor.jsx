import React from 'react';

const PALETTE_SLOTS = [
  'Background',
  'Flower',
  'Stem & Leaf',
  'Petal Line',
  'Text',
];

function hslToHex(h, s, l) {
  const sn = s / 100;
  const ln = l / 100;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const color = ln - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

export function generateRandomPalette() {
  const isDark = Math.random() < 0.58;
  const baseHue = Math.floor(Math.random() * 360);
  const flowerHue = (baseHue + 130 + Math.floor(Math.random() * 100)) % 360;
  const stemHue = (flowerHue + 110 + Math.floor(Math.random() * 60)) % 360;

  const bg = isDark
    ? hslToHex(baseHue, 25 + Math.random() * 25, 6 + Math.random() * 8)
    : hslToHex(baseHue, 28 + Math.random() * 30, 88 + Math.random() * 8);
  const flower = isDark
    ? hslToHex(flowerHue, 78 + Math.random() * 18, 56 + Math.random() * 14)
    : hslToHex(flowerHue, 72 + Math.random() * 20, 44 + Math.random() * 12);
  const stem = isDark
    ? hslToHex(stemHue, 62 + Math.random() * 24, 52 + Math.random() * 16)
    : hslToHex(stemHue, 58 + Math.random() * 22, 30 + Math.random() * 14);
  const line = isDark
    ? hslToHex(flowerHue, 65, 86)
    : hslToHex(flowerHue, 75, 92);
  const text = isDark ? '#F8FAFC' : '#14181F';

  return [bg, flower, stem, line, text];
}

export default function CustomPaletteEditor({
  customPalette,
  onUpdateCustomPalette,
  onClose,
  compact = false,
}) {
  const handleSlotChange = (index, value) => {
    const next = [...customPalette];
    next[index] = value.toUpperCase();
    onUpdateCustomPalette(next, true);
  };

  return (
    <div className={`custom-palette-editor ${compact ? 'compact' : ''}`}>
      <div className="custom-pal-header">
        <div className="custom-pal-title-wrap">
          <span className="custom-pal-dot" />
          <span className="custom-pal-title">CUSTOM PALETTE</span>
        </div>
        <div className="custom-pal-header-actions">
          <button
            type="button"
            className="custom-pal-mini-btn"
            onClick={(e) => onUpdateCustomPalette(generateRandomPalette(), true, e)}
            title="Generate harmonious random palette"
          >
            Shuffle
          </button>
          {onClose && (
            <button
              type="button"
              className="settings-close-btn"
              onClick={onClose}
              aria-label="Close custom palette"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div className="custom-pal-slots">
        {PALETTE_SLOTS.map((label, idx) => {
          const val = (customPalette && customPalette[idx]) || '#000000';
          return (
            <label key={label} className="custom-pal-slot">
              <span className="custom-pal-swatch-wrap" style={{ background: val }}>
                <input
                  type="color"
                  value={val}
                  onChange={(e) => handleSlotChange(idx, e.target.value)}
                  aria-label={`${label} color`}
                />
              </span>
              <span className="custom-pal-slot-meta">
                <span className="custom-pal-slot-label">{label}</span>
                <span className="custom-pal-slot-hex">{val.toUpperCase()}</span>
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
