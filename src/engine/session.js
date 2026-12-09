import {
  DEFAULT_CUSTOM_PALETTE,
  FONT_OPTIONS,
  PRESETS,
  RATIOS,
  FLOWERS,
  PAL,
} from './constants.js';

export const SESSION_KEYS = {
  SETTINGS: 'tg-session-settings',
  PALETTE: 'tg-session-custom-palette',
  POSTER: 'tg-session-poster',
  GARDEN: 'tg-session-garden',
  SUGGESTION: 'tg-session-suggestion-draft',
};

const VALID_FPS = new Set([15, 24, 30, 60]);
const VALID_RESOLUTIONS = new Set(['720', '1080', '1440', '2160']);
const VALID_FLOWERS = new Set(FLOWERS.map(([id]) => id));
const VALID_FONTS = new Set(FONT_OPTIONS.map((f) => f.id));
const VALID_RATIOS = new Set(RATIOS.map((r) => r.id));
const VALID_PRESETS = new Set(PRESETS.map((p) => p.id));

function getDefaultStorage() {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // Ignore restricted storage access
  }
  return null;
}

export function readSessionJSON(key, fallback = null, storage = getDefaultStorage()) {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeSessionJSON(key, value, storage = getDefaultStorage()) {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadSessionCustomPalette(storage = getDefaultStorage()) {
  const parsed = readSessionJSON(SESSION_KEYS.PALETTE, null, storage);
  if (
    Array.isArray(parsed) &&
    parsed.length === 5 &&
    parsed.every((c) => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c))
  ) {
    return parsed;
  }
  return [...DEFAULT_CUSTOM_PALETTE];
}

export function saveSessionCustomPalette(colors, storage = getDefaultStorage()) {
  if (!Array.isArray(colors) || colors.length !== 5) return false;
  return writeSessionJSON(SESSION_KEYS.PALETTE, colors, storage);
}

export function loadSessionSettings(storage = getDefaultStorage()) {
  const parsed = readSessionJSON(SESSION_KEYS.SETTINGS, null, storage);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const out = { ...parsed };
  if (out.fontFamily && !VALID_FONTS.has(out.fontFamily)) {
    delete out.fontFamily;
  }
  if (typeof out.density === 'number') {
    out.density = Math.min(1.6, Math.max(0.5, out.density));
  }
  return out;
}

export function saveSessionSettings(settings, storage = getDefaultStorage()) {
  if (!settings || typeof settings !== 'object') return false;
  return writeSessionJSON(SESSION_KEYS.SETTINGS, settings, storage);
}

export function loadSessionPosterState(storage = getDefaultStorage()) {
  const defaults = {
    ratioId: '1:1',
    presetId: 'breathe',
    exportFps: 30,
    resolutionScale: '1080',
    paused: false,
  };
  const parsed = readSessionJSON(SESSION_KEYS.POSTER, null, storage);
  if (!parsed || typeof parsed !== 'object') return defaults;

  const rawScale = String(parsed.resolutionScale || '');
  return {
    ratioId: VALID_RATIOS.has(parsed.ratioId) ? parsed.ratioId : defaults.ratioId,
    presetId: VALID_PRESETS.has(parsed.presetId) ? parsed.presetId : defaults.presetId,
    exportFps: VALID_FPS.has(parsed.exportFps) ? parsed.exportFps : defaults.exportFps,
    resolutionScale: VALID_RESOLUTIONS.has(rawScale) ? rawScale : defaults.resolutionScale,
    paused: typeof parsed.paused === 'boolean' ? parsed.paused : defaults.paused,
  };
}

export function saveSessionPosterState(state, storage = getDefaultStorage()) {
  if (!state || typeof state !== 'object') return false;
  const rawScale = String(state.resolutionScale || '');
  return writeSessionJSON(
    SESSION_KEYS.POSTER,
    {
      ratioId: VALID_RATIOS.has(state.ratioId) ? state.ratioId : '1:1',
      presetId: VALID_PRESETS.has(state.presetId) ? state.presetId : 'breathe',
      exportFps: VALID_FPS.has(state.exportFps) ? state.exportFps : 30,
      resolutionScale: VALID_RESOLUTIONS.has(rawScale) ? rawScale : '1080',
      paused: Boolean(state.paused),
    },
    storage
  );
}

export function loadSessionGardenState(storage = getDefaultStorage()) {
  const parsed = readSessionJSON(SESSION_KEYS.GARDEN, null, storage);
  if (!parsed || typeof parsed !== 'object') return null;

  const isValidPaletteIdx =
    parsed.paletteIndex === 'custom' ||
    (typeof parsed.paletteIndex === 'number' &&
      Number.isInteger(parsed.paletteIndex) &&
      parsed.paletteIndex >= 0 &&
      parsed.paletteIndex < PAL.length);

  return {
    mode: parsed.mode === 'poster' ? 'poster' : 'type',
    paletteIndex: isValidPaletteIdx ? parsed.paletteIndex : 0,
    flowerType: VALID_FLOWERS.has(parsed.flowerType) ? parsed.flowerType : 'poppy',
    text: typeof parsed.text === 'string' ? parsed.text : undefined,
    gardenSeed:
      typeof parsed.gardenSeed === 'number' && Number.isFinite(parsed.gardenSeed) && parsed.gardenSeed > 0
        ? parsed.gardenSeed
        : undefined,
  };
}

export function saveSessionGardenState(state, storage = getDefaultStorage()) {
  if (!state || typeof state !== 'object') return false;
  return writeSessionJSON(
    SESSION_KEYS.GARDEN,
    {
      mode: state.mode === 'poster' ? 'poster' : 'type',
      paletteIndex: state.paletteIndex,
      flowerType: state.flowerType,
      text: typeof state.text === 'string' ? state.text : '',
      gardenSeed: state.gardenSeed,
    },
    storage
  );
}

export function loadSessionSuggestionDraft(storage = getDefaultStorage()) {
  const defaults = { topic: 'Feature Idea', name: '', email: '', message: '' };
  const parsed = readSessionJSON(SESSION_KEYS.SUGGESTION, null, storage);
  if (!parsed || typeof parsed !== 'object') return defaults;
  return {
    topic: typeof parsed.topic === 'string' && parsed.topic ? parsed.topic : defaults.topic,
    name: typeof parsed.name === 'string' ? parsed.name : '',
    email: typeof parsed.email === 'string' ? parsed.email : '',
    message: typeof parsed.message === 'string' ? parsed.message : '',
  };
}

export function saveSessionSuggestionDraft(draft, storage = getDefaultStorage()) {
  if (!draft || typeof draft !== 'object') return false;
  return writeSessionJSON(
    SESSION_KEYS.SUGGESTION,
    {
      topic: typeof draft.topic === 'string' ? draft.topic : 'Feature Idea',
      name: typeof draft.name === 'string' ? draft.name : '',
      email: typeof draft.email === 'string' ? draft.email : '',
      message: typeof draft.message === 'string' ? draft.message : '',
    },
    storage
  );
}
