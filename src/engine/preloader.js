import { FONT_OPTIONS } from './constants.js';
import { sound } from './audioEngine.js';

function yieldToFrame() {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise.catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, ms)),
  ]);
}

async function preloadFonts(engine) {
  if (typeof document === 'undefined' || !document.fonts) return;

  const activeFamily = engine ? engine.getFontFamily() : FONT_OPTIONS[0].family;
  const loads = [
    document.fonts.load(`700 100px ${activeFamily}`),
    document.fonts.load('800 64px "Syne", sans-serif'),
    document.fonts.load('600 14px "Plus Jakarta Sans", sans-serif'),
  ];

  // Warm the remaining curated botanical fonts so switching font styles in Settings/Poster is instant
  for (const opt of FONT_OPTIONS) {
    if (opt.family !== activeFamily) {
      loads.push(document.fonts.load(`700 48px ${opt.family}`));
    }
  }

  await withTimeout(Promise.allSettled(loads), 1400);
  if (engine) {
    engine.cache = {};
  }
}

async function preloadComponentChunks() {
  if (typeof window === 'undefined') return;
  await withTimeout(
    Promise.allSettled([
      import('../components/PosterMode.jsx'),
    ]),
    1500
  );
}

/**
 * Preload critical fonts, UI component chunks, audio assets, and botanical engine caches
 * during the loading splash screen without blocking animation frames.
 */
export async function preloadImportantComponents({
  engine,
  text = '',
  onProgress,
  customTasks,
} = {}) {
  const report = (pct) => {
    if (typeof onProgress === 'function') {
      onProgress(Math.max(0, Math.min(100, pct)));
    }
  };

  if (Array.isArray(customTasks) && customTasks.length > 0) {
    let completed = 0;
    for (const task of customTasks) {
      await Promise.resolve(task());
      completed += 1;
      report(Math.round((completed / customTasks.length) * 100));
    }
    return;
  }

  report(12);
  await yieldToFrame();

  // Stage 1: Component chunks & Audio preloading in parallel
  await Promise.all([preloadComponentChunks(), sound.preloadAll()]);
  report(48);
  await yieldToFrame();

  // Stage 2: Curated Google Fonts warmup
  await preloadFonts(engine);
  report(76);
  await yieldToFrame();

  // Stage 3: Botanical engine palette & glyph cache warmup + initial layout
  if (engine) {
    engine.warmup(text);
    const W = (typeof window !== 'undefined' ? window.innerWidth : 1200) || 1200;
    const H = (typeof window !== 'undefined' ? window.innerHeight : 800) || 800;
    engine.layout(W, H, false, false, true);
  }
  report(100);
}
