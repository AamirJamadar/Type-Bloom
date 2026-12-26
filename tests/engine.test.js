import test from 'node:test';
import assert from 'node:assert/strict';

import {
  FLOWERS,
  KINDS,
  PAL,
  FLOWER_ANIMS,
  JITTER_MODES,
  FONT_OPTIONS,
  getFontFamilyString,
  WEATHER_MODES,
  GARDEN_TOOLS,
  FEEDBACK_EMAIL,
} from '../src/engine/constants.js';
import { shadeColor, isLight, rng, jit, isLowSpecDevice, getPreferredRenderScale } from '../src/engine/utils.js';
import { layoutCore } from '../src/engine/layout.js';
import {
  buildZip,
  gifPalette,
  lzw,
  exportSVGDocument,
  getExportDimensions,
  getGifExportDimensions,
  getVideoCodecCandidates,
  reportFrameProgress,
} from '../src/engine/exporters.js';
import { buildMp4File } from '../src/engine/mp4Muxer.js';
import { createFlowerAnimator, drawLeaf, strokeRange } from '../src/engine/flowers.js';
import { GardenEngine } from '../src/engine/gardenEngine.js';
import { sound } from '../src/engine/audioEngine.js';
import { ParticleSystem } from '../src/engine/particles.js';
import { TEXTURE_OPTIONS } from '../src/engine/textures.js';
import { BOTANICAL_QUOTES, generateShareableUrl } from '../src/engine/share.js';
import {
  INK_SPREAD,
  NOISE_SIZE,
  generateTileableNoiseData,
  computeInkRimColor,
  getPreferredInkScale,
  InkBleedController,
} from '../src/engine/inkBleed.js';
import {
  loadSessionCustomPalette,
  saveSessionCustomPalette,
  loadSessionSettings,
  saveSessionSettings,
  loadSessionPosterState,
  saveSessionPosterState,
  loadSessionGardenState,
  saveSessionGardenState,
  loadSessionSuggestionDraft,
  saveSessionSuggestionDraft,
} from '../src/engine/session.js';
import { preloadImportantComponents } from '../src/engine/preloader.js';
import {
  FORMSUBMIT_AJAX_ENDPOINT,
  buildSuggestionEmailData,
  submitSuggestionEmail,
} from '../src/engine/feedback.js';

test('shadeColor and isLight handle hex colors accurately', () => {
  assert.equal(shadeColor('#FFFFFF', 0.5), '#808080');
  assert.equal(shadeColor('#000000', 1.5), '#000000');
  assert.equal(shadeColor('invalid', 0.5), 'invalid');
  assert.equal(isLight('#FFFFFF'), true);
  assert.equal(isLight('#000000'), false);
  assert.equal(isLight('#F3EEE4'), true);
});

test('FLOWERS includes sakura, lotus, cosmos and matches KINDS with poppy as default', () => {
  const ids = FLOWERS.map(([id]) => id);
  assert.equal(FLOWERS[0][0], 'poppy');
  assert.equal(FLOWERS[2][0], 'rose');
  assert.ok(ids.includes('sakura'));
  assert.ok(ids.includes('lotus'));
  assert.ok(ids.includes('cosmos'));
  assert.ok(ids.includes('mixed'));
  assert.equal(KINDS.includes('mixed'), false);
  assert.equal(KINDS.length, FLOWERS.length - 1);
});

test('buildZip produces valid local, central directory, and EOCD signatures', async () => {
  const payload = new Uint8Array([1, 2, 3, 4, 5]);
  const blob = buildZip([{ name: 'frame_0001.png', data: payload }]);
  const buf = await blob.arrayBuffer();
  const view = new DataView(buf);

  // Local file header signature: PK\x03\x04
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint32(22, true), payload.length);

  // Central directory starts after 30 + filename(14) + payload(5) = 49 bytes
  const cdOffset = 30 + 'frame_0001.png'.length + payload.length;
  assert.equal(view.getUint32(cdOffset, true), 0x02014b50);
  // Offset +24 is uncompressed size (previously crashed on DataView.setUint24)
  assert.equal(view.getUint32(cdOffset + 24, true), payload.length);

  // EOCD record starts after 46 + filename(14) = 60 bytes
  const eocdOffset = cdOffset + 46 + 'frame_0001.png'.length;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(view.getUint16(eocdOffset + 8, true), 1);
});

test('gifPalette and lzw produce non-empty valid output', () => {
  const pal = gifPalette(0);
  assert.ok(pal.length > 0 && pal.length <= 256);
  assert.equal(gifPalette(999).length, gifPalette(0).length);

  const pixels = new Uint8Array(64);
  for (let i = 0; i < pixels.length; i++) pixels[i] = i % 4;
  const compressed = lzw(pixels);
  assert.ok(Array.isArray(compressed) && compressed.length > 0);
});

test('layoutCore wraps multi-line and newline text within bounds', () => {
  const letters = [...'Hello\nWorld'].map((ch, i) => ({
    ch: ch === '\n' ? ' ' : ch,
    br: ch === '\n',
    id: i + 1,
  }));
  const res = layoutCore(letters, 800, 600, false, false, (ch) => (ch === ' ' ? 0.35 : 0.6));
  assert.equal(res.wrapped, true);
  assert.equal(res.n, 2);
  assert.ok(res.S > 0);
  assert.equal(letters[0].line, 0);
  assert.equal(letters[6].line, 1);
});

test('GardenEngine typing, withering, regrow, and buildPoster work without DOM', () => {
  const engine = new GardenEngine();
  assert.equal(PAL.length, 31);

  engine.setCustomPalette(['#112233', '#FF5566', '#33CC99', '#FFEEDD', '#FFFFFF']);
  const custom = engine.getPalette('custom');
  assert.equal(custom.name, 'Custom');
  assert.equal(custom.bg, '#112233');
  assert.equal(custom.C.red, '#FF5566');
  assert.ok(gifPalette('custom', engine.customPalette).length > 0);

  engine.insertText('Rose\nGarden', true);
  assert.equal(engine.getLiveText(), 'Rose\nGarden');

  engine.wither(performance.now());
  assert.equal(engine.getLiveText(), 'Rose\nGarde');

  engine.updateSettings({ density: 1.4 });
  engine.regrow(1200, 800);
  assert.equal(engine.getLiveText(), 'Rose\nGarde');

  const poster = engine.buildPoster('A'.repeat(60), 42, 'wind', '16:9');
  assert.equal(poster.PW, 1920);
  assert.equal(poster.PH, 1080);
  assert.equal(poster.letters.length, 40);
  assert.ok(poster.S > 0);

  // Check poster font size S stability across multiple regrows
  const pSeed1 = engine.buildPoster('Botanical', 101, 'breathe', '1:1');
  const pSeed2 = engine.buildPoster('Botanical', 8888, 'breathe', '1:1');
  const pSeed3 = engine.buildPoster('Botanical', 999999, 'breathe', '1:1');
  assert.equal(pSeed1.S, pSeed2.S);
  assert.equal(pSeed2.S, pSeed3.S);

  // Check Poster 1:1 boundary safety: content and stems stay strictly inside the frame
  const p1to1 = engine.buildPoster('Aamir', 42, 'breathe', '1:1');
  assert.equal(p1to1.PW, 1080);
  assert.equal(p1to1.PH, 1080);
  for (const l of p1to1.letters) {
    if (l.ch === ' ') continue;
    assert.ok(l.tx - l.tw / 2 >= 0, `Letter ${l.ch} left bound >= 0`);
    assert.ok(l.tx + l.tw / 2 <= 1080, `Letter ${l.ch} right bound <= 1080`);
    assert.ok(l.ty - 0.78 * p1to1.S >= 0, `Letter ${l.ch} top bound >= 0`);
    assert.ok(l.ty + 0.22 * p1to1.S <= 1080, `Letter ${l.ch} bottom bound <= 1080`);
    const all = [...(l.els || []), ...(l.endEls || [])];
    for (const e of all) {
      if (e.t === 'stem') {
        (e.pts || []).forEach((q) => {
          const x = l.tx + q[0] * p1to1.S;
          const y = l.ty + q[1] * p1to1.S;
          assert.ok(x >= 0 && x <= 1080, `Stem point x=${x} inside [0, 1080]`);
          assert.ok(y >= 0 && y <= 1080, `Stem point y=${y} inside [0, 1080]`);
        });
      } else if (e.t === 'leaf') {
        const lx = l.tx + e.x * p1to1.S;
        const ly = l.ty + e.y * p1to1.S;
        const tipX = lx + Math.cos(e.a) * e.L * p1to1.S;
        const tipY = ly + Math.sin(e.a) * e.L * p1to1.S;
        assert.ok(lx >= 0 && lx <= 1080 && tipX >= 0 && tipX <= 1080, 'Leaf x inside [0, 1080]');
        assert.ok(ly >= 0 && ly <= 1080 && tipY >= 0 && tipY <= 1080, 'Leaf y inside [0, 1080]');
      } else if (e.t === 'rose') {
        const fx = l.tx + e.x * p1to1.S;
        const fy = l.ty + e.y * p1to1.S;
        const fr = (e.R || 0.15) * p1to1.S;
        assert.ok(fx - fr >= 0 && fx + fr <= 1080, `Flower x bounds [${fx - fr}, ${fx + fr}] inside [0, 1080]`);
        assert.ok(fy - fr >= 0 && fy + fr <= 1080, `Flower y bounds [${fy - fr}, ${fy + fr}] inside [0, 1080]`);
      }
    }
  }

  // Check deterministic PRNG
  const r1 = rng(123);
  const r2 = rng(123);
  assert.equal(r1(), r2());
});

test('createFlowerAnimator supports all FLOWER_ANIMS modes with non-negative petal scale', () => {
  assert.equal(FLOWER_ANIMS.length, 4);
  const e = { ph1: 1.2, ph2: 2.3 };
  for (const [mode] of FLOWER_ANIMS) {
    const opening = createFlowerAnimator(150, e, 20, mode);
    const settled = createFlowerAnimator(2500, e, 20, mode);
    assert.ok(opening.rScaled > 0);
    assert.ok(settled.rScaled > 0);
    assert.ok(opening.petalSpr(0, 7.5, 14, 0) >= 0);
    assert.ok(settled.petalSpr(0, 7.5, 14, 0) > 0.8);
    assert.ok(Number.isFinite(opening.petalAng(0.5, 1, 0.5)));
  }
});

test('jit supports all JITTER_MODES and returns zero when off', () => {
  assert.equal(JITTER_MODES.length, 4);
  assert.deepEqual(jit(1, 1000, 2, 'off'), [0, 0, 0]);
  for (const [mode] of JITTER_MODES) {
    const out = jit(7, 1234, 2, mode);
    assert.equal(out.length, 3);
    assert.ok(out.every((v) => Number.isFinite(v)));
  }
});

test('FONT_OPTIONS and getFontFamilyString resolve curated botanical fonts', () => {
  assert.equal(FONT_OPTIONS.length, 5);
  const ids = FONT_OPTIONS.map((f) => f.id);
  assert.ok(ids.includes('fraunces'));
  assert.ok(ids.includes('playfair'));
  assert.ok(ids.includes('cormorant'));
  assert.ok(ids.includes('lora'));
  assert.ok(ids.includes('jakarta'));

  // Ensure heavy/harsh fonts were removed
  assert.equal(ids.includes('abril'), false);
  assert.equal(ids.includes('cinzel'), false);

  assert.ok(getFontFamilyString('playfair').includes('Playfair Display'));
  assert.ok(getFontFamilyString('lora').includes('Lora'));
  assert.ok(getFontFamilyString('unknown').includes('Fraunces'));
});

test('GardenEngine font family updates and cache resets', () => {
  const engine = new GardenEngine();
  engine.insertText('Aamir', true);
  engine.layout(1200, 800, false, false, true);
  const initialS = engine.Sd;
  assert.ok(initialS > 0);

  // Change font family to Lora
  engine.setFontFamily('lora');
  assert.equal(engine.settings.fontFamily, 'lora');
  assert.ok(engine.getFontFamily().includes('Lora'));

  // Change font family to Playfair
  engine.setFontFamily('playfair');
  assert.equal(engine.settings.fontFamily, 'playfair');
  assert.ok(engine.getFontFamily().includes('Playfair Display'));
});

test('exportSVGDocument outputs custom font family in text and defs', () => {
  const letters = [{ ch: 'A', id: 1, tx: 100, ty: 100, tw: 40 }];
  const pal = { bg: '#101010', C: { text: '#FFFFFF', line: '#00FF00' } };
  const svg = exportSVGDocument({
    width: 800,
    height: 600,
    palette: pal,
    letters,
    fontId: 'lora',
    renderToBackend: (B) => {
      B.text('A', 100, 100, 50, '#FFFFFF');
    },
  });

  assert.ok(svg.includes("font-family=\"'Lora', Georgia, serif\""));
  assert.ok(svg.includes('Lora'));
});

test('ParticleSystem simulates petals, fireflies, and splash bursts', () => {
  const ps = new ParticleSystem();
  ps.init(1000, 800);
  assert.equal(ps.petals.length, 28);
  assert.equal(ps.fireflies.length, 24);

  // Update loop
  ps.update(16, 1000, 800, 'petals');
  assert.ok(ps.petals[0].y > -40);

  // Add water splash
  ps.addSplash(400, 300, 8);
  assert.equal(ps.splashes.length, 8);
  ps.update(16, 1000, 800, 'petals');
  assert.ok(ps.splashes[0].radius > 0);
});

test('AudioEngine, Textures, and Constants support all new features', () => {
  assert.equal(WEATHER_MODES.length, 3);
  assert.equal(GARDEN_TOOLS.length, 4);
  assert.equal(TEXTURE_OPTIONS.length, 5);

  sound.setEnabled(false);
  assert.equal(sound.enabled, false);
  sound.setEnabled(true);
  assert.equal(sound.enabled, true);
  sound.setVolume(0.8);
  assert.equal(sound.volume, 0.8);
});

test('BOTANICAL_QUOTES and generateShareableUrl serialize state correctly', () => {
  assert.ok(BOTANICAL_QUOTES.length >= 8);
  const q = BOTANICAL_QUOTES[0];
  assert.ok(q.quote.length > 5);

  const url = generateShareableUrl({
    text: 'Bloom',
    paletteIndex: 2,
    flowerType: 'sakura',
    fontFamily: 'playfair',
    weather: 'petals',
  });
  // In Node environment without window.location, generateShareableUrl returns empty string or valid url
  assert.equal(typeof url, 'string');
});

test('Poster exporters support downloadable FPS rates (15, 24, 30, 60)', () => {
  const engine = new GardenEngine();
  const P = engine.buildPoster('Flora', 42, 'breathe', '1:1');
  assert.equal(P.T, 3000);
  assert.equal(Math.round((P.T / 1000) * 15), 45);
  assert.equal(Math.round((P.T / 1000) * 24), 72);
  assert.equal(Math.round((P.T / 1000) * 30), 90);
  assert.equal(Math.round((P.T / 1000) * 60), 180);
});

test('GardenEngine typing and withering run cleanly and silently without audio errors', () => {
  const engine = new GardenEngine();
  engine.insertText('Rose', true);
  engine.layout(1200, 800, false, false, true);

  assert.equal(engine.getLiveText(), 'Rose');
  assert.equal(engine.settings.sound, undefined);
  assert.equal(engine.settings.activeTool, undefined);
  assert.equal(engine.settings.texture, undefined);

  // Wither
  engine.wither(performance.now());
  assert.equal(engine.getLiveText(), 'Ros');
});

test('InkBleed noise generator and rim colors produce valid deterministic output', () => {
  assert.equal(NOISE_SIZE, 256);
  assert.equal(INK_SPREAD.duration, 1.35);

  const n1 = generateTileableNoiseData();
  const n2 = generateTileableNoiseData();
  assert.ok(n1 instanceof Uint8Array);
  assert.equal(n1.length, NOISE_SIZE * NOISE_SIZE * 4);
  assert.equal(n1[0], n2[0]);
  assert.equal(n1[4095], n2[4095]);

  let minVal = 255;
  let maxVal = 0;
  for (let i = 0; i < 4096; i++) {
    if (n1[i] < minVal) minVal = n1[i];
    if (n1[i] > maxVal) maxVal = n1[i];
  }
  assert.ok(maxVal - minVal > 40);

  const darkRim = computeInkRimColor({
    bg: '#101420',
    isDarkBg: true,
    C: { red: '#E11D48', blue: '#38BDF8' },
  });
  const lightRim = computeInkRimColor({
    bg: '#FAF8F5',
    isDarkBg: false,
    C: { red: '#E11D48', blue: '#0284C7' },
  });

  for (const ch of [...darkRim, ...lightRim]) {
    assert.ok(ch >= 0 && ch <= 1);
  }
  assert.ok(lightRim[0] >= 0.55 && lightRim[1] >= 0.55 && lightRim[2] >= 0.55);
  assert.ok(darkRim[0] < lightRim[0]);
});

test('AudioEngine Soft Bubble UI click sound operates cleanly as default', () => {
  assert.equal(sound.getClickSound(), 'bubble');

  // Should execute cleanly in headless/node environments without throwing
  sound.playUIClick();

  const engine = new GardenEngine();
  assert.equal(engine.settings.uiSound, 'bubble');

  // Plant-growing sound and background music controller methods run cleanly in node/headless environments
  sound.playPlantGrowing();
  sound.initBgMusic();
  assert.equal(sound.isBgMusicPlaying(), false);
  const p = sound.playBgMusic();
  assert.ok(p instanceof Promise);
  sound.pauseBgMusic();
  sound.toggleBgMusic();
});

test('Temporary sessionStorage persistence saves and restores Settings, Poster, Garden, and Suggestions', () => {
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
  };

  assert.equal(loadSessionGardenState(mockStorage), null);
  assert.deepEqual(loadSessionPosterState(mockStorage), {
    ratioId: '1:1',
    presetId: 'breathe',
    exportFps: 30,
    resolutionScale: '1080',
    paused: false,
  });

  saveSessionSettings({ fontFamily: 'lora', density: 1.4, butterflies: false }, mockStorage);
  assert.deepEqual(loadSessionSettings(mockStorage), {
    fontFamily: 'lora',
    density: 1.4,
    butterflies: false,
  });

  saveSessionPosterState({ ratioId: '16:9', presetId: 'wind', exportFps: 60, resolutionScale: '2160', paused: true }, mockStorage);
  assert.deepEqual(loadSessionPosterState(mockStorage), {
    ratioId: '16:9',
    presetId: 'wind',
    exportFps: 60,
    resolutionScale: '2160',
    paused: true,
  });

  saveSessionGardenState({ mode: 'poster', paletteIndex: 11, flowerType: 'sakura', text: 'Bloom', gardenSeed: 777 }, mockStorage);
  assert.deepEqual(loadSessionGardenState(mockStorage), {
    mode: 'poster',
    paletteIndex: 11,
    flowerType: 'sakura',
    text: 'Bloom',
    gardenSeed: 777,
  });

  const pal = ['#111111', '#222222', '#333333', '#444444', '#555555'];
  saveSessionCustomPalette(pal, mockStorage);
  assert.deepEqual(loadSessionCustomPalette(mockStorage), pal);

  saveSessionSuggestionDraft({ topic: 'New Flower', name: 'Tester', email: 'tester@mail.com', message: 'Add Lavender!' }, mockStorage);
  assert.deepEqual(loadSessionSuggestionDraft(mockStorage), {
    topic: 'New Flower',
    name: 'Tester',
    email: 'tester@mail.com',
    message: 'Add Lavender!',
  });
});

test('Preloader and GardenEngine warmup run cleanly and reach 100% progress', async () => {
  const engine = new GardenEngine();
  engine.warmup('Type Bloom');
  assert.ok(Object.keys(engine.paletteCache).length >= PAL.length);

  const steps = [];
  await preloadImportantComponents({
    engine,
    text: 'Type Bloom',
    onProgress: (p) => steps.push(p),
  });

  assert.ok(steps.length >= 2);
  assert.equal(steps[steps.length - 1], 100);
  assert.equal(FEEDBACK_EMAIL, 'aamirjamadar2007@gmail.com');
});

test('Feedback email helper builds detailed FormSubmit box payload and delivers to Gmail', async () => {
  assert.equal(FORMSUBMIT_AJAX_ENDPOINT, 'https://formsubmit.co/ajax/aamirjamadar2007@gmail.com');

  const built = buildSuggestionEmailData({
    topic: 'New Flower',
    name: 'Alex',
    email: 'alex@mail.com',
    message: 'Add Bluebell iris!',
    mode: 'type',
    flowerType: 'sakura',
    paletteName: 'Paper',
    fontFamily: 'fraunces',
    viewport: '1440 × 900',
    submittedAt: '2026-12-01 14:55',
  });

  assert.equal(built.payload._template, 'box');
  assert.equal(built.payload._replyto, 'alex@mail.com');
  assert.equal(built.payload.Category, 'New Flower');
  assert.equal(built.payload.Name, 'Alex');
  assert.equal(built.payload['Suggestion / Improvement'], 'Add Bluebell iris!');
  assert.equal(built.payload.Palette, 'Paper');

  let calledUrl = null;
  let calledMethod = null;
  const mockFetch = async (url, opts) => {
    calledUrl = url;
    calledMethod = opts.method;
    return {
      ok: true,
      json: async () => ({ success: 'true', message: 'Form submitted successfully' }),
    };
  };

  const res = await submitSuggestionEmail(
    { topic: 'New Flower', name: 'Alex', email: 'alex@mail.com', message: 'Add Bluebell iris!' },
    mockFetch
  );
  assert.equal(calledUrl, 'https://formsubmit.co/ajax/aamirjamadar2007@gmail.com');
  assert.equal(calledMethod, 'POST');
  assert.equal(res.ok, true);
});

test('Poster Atmosphere shares ParticleSystem animation and exports into SVG and GIF palette', () => {
  const engine = new GardenEngine();
  const poster = engine.buildPoster('Bloom', 42, 'breathe', '1:1');

  // Cloning particle state keeps live Poster preview untouched while stepping offline exports
  const copy = engine.particles.cloneState();
  const startY = copy.petals[0].y;
  copy.update(33.33, poster.PW, poster.PH, 'petals', 2);
  assert.notEqual(copy.petals[0].y, startY);
  assert.equal(engine.particles.petals[0].y, startY);

  // savePosterSVG includes identical live atmosphere particles when active
  engine.updateSettings({ weather: 'off' });
  const svgOff = engine.savePosterSVG(poster, 500, 0, 'poppy');
  engine.updateSettings({ weather: 'petals' });
  const svgPetals = engine.savePosterSVG(poster, 500, 0, 'poppy');
  engine.updateSettings({ weather: 'fireflies' });
  const svgFireflies = engine.savePosterSVG(poster, 500, 0, 'poppy');
  assert.ok(svgPetals.length > svgOff.length);
  assert.ok(svgFireflies.includes('#FFDC50'));

  // gifPalette includes warm firefly glow colors when weather is fireflies
  const palFirefly = gifPalette(0, null, 'fireflies');
  assert.ok(palFirefly.some(([r, g, b]) => r === 255 && g === 245 && b === 170));
});

test('Poster exports scale vector resolution cleanly across 720, 1080, 1440, and 2160 without stretching', () => {
  const engine = new GardenEngine();
  const poster = engine.buildPoster('Bloom', 42, 'breathe', '1:1');
  const poster16x9 = engine.buildPoster('Bloom', 42, 'breathe', '16:9');

  assert.deepEqual(getExportDimensions(poster, '720'), { scale: 720 / 1080, width: 720, height: 720 });
  assert.deepEqual(getExportDimensions(poster, '1080'), { scale: 1, width: 1080, height: 1080 });
  assert.equal(getExportDimensions(poster, '1440').width, 1440);
  assert.equal(getExportDimensions(poster, '1440').height, 1440);
  assert.equal(getExportDimensions(poster, '2160').width, 2160);
  assert.equal(getExportDimensions(poster, '2160').height, 2160);

  assert.equal(getExportDimensions(poster16x9, '720').width, 720);
  assert.equal(getExportDimensions(poster16x9, '1080').width, 1080);
  assert.equal(getExportDimensions(poster16x9, '1440').width, 1440);
  assert.equal(getExportDimensions(poster16x9, '2160').width, 2160);
  assert.equal(getExportDimensions(poster16x9, '2160').height, 1214);

  assert.equal(getGifExportDimensions(poster, '720').width, 480);
  assert.equal(getGifExportDimensions(poster, '1080').width, 540);
  assert.equal(getGifExportDimensions(poster, '1440').width, 720);
  assert.equal(getGifExportDimensions(poster, '2160').width, 960);

  // SVG keeps logical viewBox at P.PW x P.PH while scaling output dimensions cleanly to 2160
  const scale2160 = getExportDimensions(poster, '2160').scale;
  const svg2160 = engine.savePosterSVG(poster, 400, 0, 'poppy', 'poster-2160.svg', scale2160);
  assert.ok(svg2160.includes('width="2160" height="2160" viewBox="0 0 1080 1080"'));

  // posterDraw applies scale transform natively via Canvas 2D setTransform
  let lastTransform = null;
  const mockCtx = {
    setTransform: (...args) => { lastTransform = args; },
    save() {},
    restore() {},
    beginPath() {},
    rect() {},
    clip() {},
    translate() {},
    rotate() {},
    scale() {},
    createRadialGradient: () => ({ addColorStop() {} }),
    fillRect() {},
    fill() {},
    stroke() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    arc() {},
    closePath() {},
    fillText() {},
    drawImage() {},
    measureText: () => ({ width: 50 }),
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    font: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'round',
    lineJoin: 'round',
    textAlign: 'center',
    textBaseline: 'alphabetic',
  };
  engine.posterDraw(mockCtx, 400, poster, 0, 'poppy', null, null, 2);
  assert.deepEqual(lastTransform, [2, 0, 0, 2, 0, 0]);
  assert.equal(engine.currentDpr, 2);

  const highResCodecs = getVideoCodecCandidates(2160, 2160, () => true);
  assert.ok(highResCodecs[0].startsWith('video/webm'));
  assert.ok(!highResCodecs.includes('video/mp4;codecs=avc1.42E01E'));
  const standardCodecs = getVideoCodecCandidates(1080, 1080, () => true);
  assert.equal(standardCodecs[0], 'video/mp4;codecs=avc1.4D402A');
});

test('reportFrameProgress emits monotonic 0..1 fill ratios synced to frame encoding', () => {
  const updates = [];
  const cb = (msg, ratio) => updates.push({ msg, ratio });

  for (let i = 0; i < 4; i++) {
    reportFrameProgress(cb, 'Encoding GIF', i, 4);
  }
  assert.deepEqual(updates, [
    { msg: 'Encoding GIF 25%', ratio: 0.25 },
    { msg: 'Encoding GIF 50%', ratio: 0.5 },
    { msg: 'Encoding GIF 75%', ratio: 0.75 },
    { msg: 'Encoding GIF 100%', ratio: 1 },
  ]);

  updates.length = 0;
  reportFrameProgress(cb, 'Rendering', 9, 10, '(10/10)');
  assert.deepEqual(updates, [{ msg: 'Rendering 100% (10/10)', ratio: 1 }]);

  // Guard out-of-range inputs cleanly
  assert.equal(reportFrameProgress(null, 'Recording', 0, 10), 0);
  assert.equal(reportFrameProgress(cb, 'Recording', 99, 5), 1);
});

test('buildMp4File muxes exact constant-FPS H.264 MP4 boxes with valid stco payload offset', async () => {
  const chunks = Array.from({ length: 180 }, (_, i) => ({
    data: new Uint8Array([0, 0, 0, 2, i & 0xFF, (i + 1) & 0xFF]),
    isKey: i % 60 === 0,
  }));
  const avcConfig = new Uint8Array([1, 0x64, 0, 0x33, 0xFF, 0xE1, 0, 2, 0x67, 0x64, 1, 0, 2, 0x68, 0xEB]);
  const blob = buildMp4File({ width: 1440, height: 1440, fps: 60, chunks, avcConfig });
  assert.equal(blob.type, 'video/mp4');

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const dv = new DataView(bytes.buffer);
  const str = new TextDecoder('latin1').decode(bytes);
  assert.equal(str.slice(4, 8), 'ftyp');
  assert.ok(str.includes('moov'));
  assert.ok(str.includes('avcC'));
  assert.ok(str.includes('mdat'));

  // Verify mvhd 90kHz timescale and exact 270000 ticks (3.000s for 180 frames @ 60fps)
  const mvhdIdx = str.indexOf('mvhd');
  assert.equal(dv.getUint32(mvhdIdx + 16, false), 90000);
  assert.equal(dv.getUint32(mvhdIdx + 20, false), 270000);

  // Verify stco chunk offset lands directly after mdat 8-byte header
  const stcoIdx = str.indexOf('stco');
  const chunkOffset = dv.getUint32(stcoIdx + 12, false);
  const mdatIdx = str.indexOf('mdat');
  assert.equal(chunkOffset, mdatIdx + 4);
  assert.deepEqual(Array.from(bytes.slice(chunkOffset, chunkOffset + 6)), [0, 0, 0, 2, 0, 1]);
});

test('low-spec render and ink scale helpers cap fillrate cleanly while keeping capable desktops crisp', () => {
  assert.equal(isLowSpecDevice(4, 8), true);
  assert.equal(isLowSpecDevice(8, 4), true);
  assert.equal(isLowSpecDevice(8, 8), false);
  assert.equal(isLowSpecDevice(null, null), false);

  assert.equal(getPreferredRenderScale(2, 4, 8), 1.5);
  assert.equal(getPreferredRenderScale(3, 8, 4), 1.5);
  assert.equal(getPreferredRenderScale(3, 8, 16), 2);
  assert.equal(getPreferredRenderScale(1, 2, 2), 1);

  assert.equal(getPreferredInkScale(2, 4, 8, false), 1);
  assert.equal(getPreferredInkScale(3, 8, 16, true), 1);
  assert.equal(getPreferredInkScale(2, 8, 16, false), 1.5);
  assert.equal(getPreferredInkScale(1, 8, 16, false), 1);
});

test('drawLeaf and strokeRange produce exact closed leaf outline and sliced polyline without closures', () => {
  let filled = null;
  let stroked = [];
  const backend = {
    fill: (pts, col) => { filled = { pts, col }; },
    stroke: (pts, col, w) => { stroked.push({ pts, col, w }); },
  };
  drawLeaf(backend, 10, 20, 0, 40, 0.5, { blue: '#123456', vein: '#abcdef' });
  assert.equal(filled.col, '#123456');
  assert.equal(filled.pts.length, 26); // 1 base + 11 upper + 2 tip + 11 lower + 1 base
  assert.deepEqual(filled.pts[0], [10, 20]);
  assert.deepEqual(filled.pts[25], [10, 20]);
  assert.deepEqual(filled.pts[12], [50, 20]);
  assert.deepEqual(filled.pts[13], [50, 20]);
  assert.equal(stroked.length, 1);
  assert.equal(stroked[0].pts.length, 9);

  stroked = [];
  strokeRange(backend, [[0, 0], [10, 0], [20, 0]], 0.25, 0.75, '#000000', 2);
  assert.equal(stroked.length, 1);
  assert.deepEqual(stroked[0].pts, [[5, 0], [10, 0], [15, 0]]);
});

test('InkBleedController.runFallback uses a sibling 2D canvas when the main canvas is WebGL-locked', () => {
  const prevDoc = globalThis.document;
  const prevRaf = globalThis.requestAnimationFrame;
  let drawn = false;
  let inserted = null;
  const makeFakeCanvas = (ctx2d) => ({
    width: 300,
    height: 150,
    className: 'ink-bleed-overlay',
    style: {},
    setAttribute() {},
    getContext: (type) => (type === '2d' ? ctx2d : null),
    remove() {},
    parentNode: {
      insertBefore(node) { inserted = node; },
    },
  });
  const siblingCtx = {
    clearRect() {},
    drawImage() { drawn = true; },
  };
  const siblingCanvas = makeFakeCanvas(siblingCtx);
  const lockedCanvas = makeFakeCanvas(null);

  globalThis.document = { createElement: () => siblingCanvas };
  globalThis.requestAnimationFrame = (cb) => { cb(0); return 1; };

  try {
    const ctrl = new InkBleedController(lockedCanvas);
    ctrl.runFallback({ width: 300, height: 150 });
    assert.equal(inserted, siblingCanvas);
    assert.equal(drawn, true);
    assert.equal(lockedCanvas.style.display, 'none');
    assert.equal(siblingCanvas.style.display, 'block');
    assert.equal(siblingCanvas.style.opacity, '0');
    ctrl.destroy();
  } finally {
    globalThis.document = prevDoc;
    globalThis.requestAnimationFrame = prevRaf;
  }
});
