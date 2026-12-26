import {
  autoDetectRenderer,
  CanvasSource,
  Container,
  Graphics,
  Sprite,
  Texture,
} from 'pixi.js';
import { CFG, FONT } from './constants.js';
import { drawButterflies, drawPosterButterfly } from './butterflies.js';
import { drawFlower } from './flowers.js';
import { eo, shadeColor, tracePath } from './utils.js';

const canvasQueues = typeof WeakMap !== 'undefined' ? new WeakMap() : null;

function syncLayerChildren(container, nextChildren) {
  const existing = container.children;
  const nextLen = nextChildren.length;
  let same = existing.length === nextLen;
  if (same) {
    for (let i = 0; i < nextLen; i++) {
      if (existing[i] !== nextChildren[i]) {
        same = false;
        break;
      }
    }
  }
  if (same) return;

  let prefix = 0;
  const minLen = Math.min(existing.length, nextLen);
  while (prefix < minLen && existing[prefix] === nextChildren[prefix]) {
    prefix += 1;
  }
  if (prefix < existing.length) {
    container.removeChildren(prefix);
  }
  for (let i = prefix; i < nextLen; i++) {
    container.addChild(nextChildren[i]);
  }
}

function mapBlendMode(mode) {
  if (mode === 'multiply') return 'multiply';
  if (mode === 'overlay') return 'overlay';
  return 'normal';
}

function createPetalTexture() {
  if (typeof document === 'undefined') return null;
  const size = 64;
  const half = size / 2;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d');
  if (!g) return null;

  g.translate(half, half);
  g.fillStyle = '#FFFFFF';
  const s = 22;
  const aspect = 0.65;
  g.beginPath();
  g.moveTo(0, -s * 1.1);
  g.bezierCurveTo(s * aspect, -s * 0.6, s * aspect * 1.2, s * 0.4, 0, s);
  g.bezierCurveTo(-s * aspect * 1.2, s * 0.4, -s * aspect, -s * 0.6, 0, -s * 1.1);
  g.fill();

  return new Texture({
    source: new CanvasSource({ resource: cv, resolution: 1, scaleMode: 'linear' }),
  });
}

function createFireflyTexture() {
  if (typeof document === 'undefined') return null;
  const size = 64;
  const half = size / 2;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d');
  if (!g) return null;

  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 245, 170, 0.85)');
  grad.addColorStop(0.35, 'rgba(255, 220, 80, 0.45)');
  grad.addColorStop(1, 'rgba(255, 200, 50, 0)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(half, half, half, 0, Math.PI * 2);
  g.fill();

  return new Texture({
    source: new CanvasSource({ resource: cv, resolution: 1, scaleMode: 'linear' }),
  });
}

function createVignetteTexture(colors) {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const half = size / 2;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d');
  if (!g) return null;

  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  if (colors.length === 6) {
    grad.addColorStop(0.0, colors[0]);
    grad.addColorStop(0.16, colors[1]);
    grad.addColorStop(0.32, colors[2]);
    grad.addColorStop(0.52, colors[3]);
    grad.addColorStop(0.74, colors[4]);
    grad.addColorStop(1.0, colors[5]);
  } else {
    grad.addColorStop(0.0, colors[0]);
    grad.addColorStop(0.25, colors[1]);
    grad.addColorStop(0.6, colors[2]);
    grad.addColorStop(1.0, colors[3]);
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);

  return new Texture({
    source: new CanvasSource({ resource: cv, resolution: 1, scaleMode: 'linear' }),
  });
}

export class PixiGardenRenderer {
  constructor(renderer, width, height, dpr) {
    this.renderer = renderer;
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.destroyed = false;

    this.stage = new Container();
    this.backdropLayer = new Container();
    this.sceneLayer = new Container();
    this.butterflyLayer = new Container();
    this.particleLayer = new Container();
    this.overlayLayer = new Container();

    this.stage.addChild(
      this.backdropLayer,
      this.sceneLayer,
      this.butterflyLayer,
      this.particleLayer,
      this.overlayLayer
    );

    this.bgGfx = new Graphics();
    this.vignetteSprite = new Sprite();
    this.vignetteSprite.anchor.set(0.5);
    this.backdropLayer.addChild(this.bgGfx, this.vignetteSprite);

    this.overlayGfx = new Graphics();
    this.butterflyGfx = new Graphics();
    this.butterflyLayer.addChild(this.butterflyGfx);

    this.particleGfx = new Graphics();
    this.particleLayer.addChild(this.particleGfx);

    // Reusable object pools (zero per-frame allocations)
    this.gfxPool = [];
    this.gfxCursor = 0;
    this.shadowPool = [];
    this.shadowCursor = 0;
    this.textSpritePool = [];
    this.textSpriteCursor = 0;
    this.particleSpritePool = [];
    this.particleSpriteCursor = 0;
    this.sceneQueue = [];
    this.butterflyQueue = [];
    this.particleQueue = [];
    this.overlayQueue = [];

    // Texture caches
    this.shadowTexture = null;
    this.shadowSourceCanvas = null;
    this.petalTexture = createPetalTexture();
    this.fireflyTexture = createFireflyTexture();
    this.vignetteTextures = new Map();
    this.vignetteKeyCache = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
    this.glyphCache = new Map();
    this.glyphMeasureCanvas =
      typeof document !== 'undefined' ? document.createElement('canvas') : null;
    this.glyphMeasureCtx = this.glyphMeasureCanvas
      ? this.glyphMeasureCanvas.getContext('2d')
      : null;

    this.lastBgHex = null;
    this.lastBgW = 0;
    this.lastBgH = 0;
  }

  resize(width, height, dpr) {
    if (this.destroyed || !this.renderer) return;
    if (width <= 0 || height <= 0) return;
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.renderer.resize(width, height, dpr);
  }

  beginLayerPools() {
    this.gfxCursor = 0;
    this.shadowCursor = 0;
    this.textSpriteCursor = 0;
    this.particleSpriteCursor = 0;
    this.sceneQueue.length = 0;
    this.butterflyQueue.length = 0;
    this.particleQueue.length = 0;
    this.overlayQueue.length = 0;
    this.overlayGfx.clear();
  }

  acquireGraphics(blendMode = 'normal') {
    let gfx = this.gfxPool[this.gfxCursor];
    if (!gfx) {
      gfx = new Graphics();
      this.gfxPool.push(gfx);
    } else {
      gfx.clear();
    }
    this.gfxCursor += 1;
    gfx.blendMode = blendMode;
    gfx.alpha = 1;
    return gfx;
  }

  acquireShadowSprite(tex) {
    let sp = this.shadowPool[this.shadowCursor];
    if (!sp) {
      sp = new Sprite(tex);
      this.shadowPool.push(sp);
    } else if (sp.texture !== tex) {
      sp.texture = tex;
    }
    this.shadowCursor += 1;
    sp.anchor.set(0, 0);
    return sp;
  }

  acquireTextSprite(tex) {
    let sp = this.textSpritePool[this.textSpriteCursor];
    if (!sp) {
      sp = new Sprite(tex);
      this.textSpritePool.push(sp);
    } else if (sp.texture !== tex) {
      sp.texture = tex;
    }
    this.textSpriteCursor += 1;
    return sp;
  }

  acquireParticleSprite(tex) {
    let sp = this.particleSpritePool[this.particleSpriteCursor];
    if (!sp) {
      sp = new Sprite(tex);
      this.particleSpritePool.push(sp);
    } else if (sp.texture !== tex) {
      sp.texture = tex;
    }
    this.particleSpriteCursor += 1;
    return sp;
  }

  getShadowTexture(shadowSpriteCanvas) {
    if (!shadowSpriteCanvas) return null;
    if (this.shadowTexture && this.shadowSourceCanvas === shadowSpriteCanvas) {
      return this.shadowTexture;
    }
    if (this.shadowTexture) {
      this.shadowTexture.destroy(true);
    }
    this.shadowSourceCanvas = shadowSpriteCanvas;
    this.shadowTexture = new Texture({
      source: new CanvasSource({
        resource: shadowSpriteCanvas,
        resolution: 1,
        scaleMode: 'linear',
      }),
    });
    return this.shadowTexture;
  }

  getGlyphEntry(ch, targetS, col, fontString) {
    if (typeof document === 'undefined' || !this.glyphMeasureCtx) return null;

    // Quantize raster size so smooth zoom transitions scale on GPU without re-rasterizing every frame
    const bucketPx = Math.max(96, Math.min(260, Math.ceil((targetS * this.dpr) / 24) * 24));
    const key = `${ch}|${fontString}|${bucketPx}|${col}`;
    const cached = this.glyphCache.get(key);
    if (cached) {
      // Only reorder LRU when cache is near eviction threshold to avoid Map mutations every frame.
      if (this.glyphCache.size > 100) {
        this.glyphCache.delete(key);
        this.glyphCache.set(key, cached);
      }
      return cached;
    }

    const mCtx = this.glyphMeasureCtx;
    mCtx.font = `700 ${bucketPx}px ${fontString || FONT}`;
    const m = mCtx.measureText(ch);
    const pad = Math.ceil(bucketPx * 0.28);
    const ascent = Math.ceil((m.actualBoundingBoxAscent || bucketPx * 0.85) + pad);
    const descent = Math.ceil((m.actualBoundingBoxDescent || bucketPx * 0.28) + pad);
    const width = Math.ceil(
      Math.max(
        m.width,
        (m.actualBoundingBoxLeft || 0) + (m.actualBoundingBoxRight || m.width)
      ) +
        pad * 2
    );
    const height = Math.max(4, ascent + descent);

    const cv = document.createElement('canvas');
    cv.width = Math.max(4, width);
    cv.height = height;
    const ctx = cv.getContext('2d');
    if (!ctx) return null;

    ctx.font = `700 ${bucketPx}px ${fontString || FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = col;
    ctx.fillText(ch, cv.width / 2, ascent);

    const texture = new Texture({
      source: new CanvasSource({
        resource: cv,
        resolution: 1,
        scaleMode: 'linear',
      }),
    });

    const entry = {
      texture,
      bucketPx,
      anchorY: ascent / height,
    };

    this.glyphCache.set(key, entry);
    if (this.glyphCache.size > 140) {
      const oldestKey = this.glyphCache.keys().next().value;
      const oldest = this.glyphCache.get(oldestKey);
      this.glyphCache.delete(oldestKey);
      oldest?.texture?.destroy(true);
    }

    return entry;
  }

  createBackend(targetQueue, shadowSpriteCanvas, fontString, targetStScale) {
    let currentAlpha = 1;
    let currentBlend = 'normal';
    let activeGfx = null;
    const shadowTex = this.getShadowTexture(shadowSpriteCanvas);

    const ensureGfx = () => {
      if (!activeGfx || activeGfx.blendMode !== currentBlend) {
        activeGfx = this.acquireGraphics(currentBlend);
        targetQueue.push(activeGfx);
      }
      return activeGfx;
    };

    return {
      setAlpha: (a) => {
        currentAlpha = a;
      },
      setBlendMode: (mode) => {
        const nextBlend = mapBlendMode(mode);
        if (nextBlend !== currentBlend) {
          currentBlend = nextBlend;
          activeGfx = null;
        }
      },
      fill: (p, col) => {
        if (!p || p.length < 2) return;
        const g = ensureGfx();
        g.beginPath();
        tracePath(g, p, true);
        g.fill({ color: col, alpha: currentAlpha });
      },
      stroke: (p, col, w) => {
        if (!p || p.length < 2) return;
        const g = ensureGfx();
        g.beginPath();
        tracePath(g, p, false);
        g.stroke({
          color: col,
          width: w,
          alpha: currentAlpha,
          cap: 'round',
          join: 'round',
        });
      },
      rect: (x, y, w, h, col) => {
        const g = ensureGfx();
        g.beginPath();
        g.rect(x, y, w, h);
        g.fill({ color: col, alpha: currentAlpha });
      },
      text: (ch, x, y, S, col) => {
        if (!S || S <= 0 || !isFinite(x) || !isFinite(y)) return;
        const refSize = targetStScale && targetStScale > S ? targetStScale : S;
        const entry = this.getGlyphEntry(ch, refSize, col, fontString);
        if (!entry) return;
        const sp = this.acquireTextSprite(entry.texture);
        sp.anchor.set(0.5, entry.anchorY);
        sp.position.set(x, y);
        const sc = S / entry.bucketPx;
        sp.scale.set(sc, sc);
        sp.alpha = currentAlpha;
        sp.blendMode = currentBlend;
        targetQueue.push(sp);
        activeGfx = null;
      },
      shadow: (cx, cy, R) => {
        if (!shadowTex || R <= 1) return;
        const sp = this.acquireShadowSprite(shadowTex);
        const diam = R * 2.7;
        sp.position.set(cx - diam * 0.5, cy - diam * 0.46 + R * 0.12);
        sp.width = diam;
        sp.height = diam;
        sp.alpha = currentAlpha;
        sp.blendMode = 'normal';
        targetQueue.push(sp);
        activeGfx = null;
      },
    };
  }

  paintBackdrop(engine, W, H, palObj, letters, Sd, now, dt) {
    if (this.lastBgHex !== palObj.bg || this.lastBgW !== W || this.lastBgH !== H) {
      this.bgGfx.clear();
      this.bgGfx.rect(0, 0, W, H);
      this.bgGfx.fill({ color: palObj.bg });
      this.lastBgHex = palObj.bg;
      this.lastBgW = W;
      this.lastBgH = H;
    }

    if (!palObj.isDarkBg) {
      this.vignetteSprite.visible = false;
      return;
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let hasActive = false;

    if (letters) {
      for (let i = 0; i < letters.length; i++) {
        const l = letters[i];
        if (l.dead || l.ch === ' ') continue;
        hasActive = true;
        const lx = l.x != null ? l.x : l.tx != null ? l.tx : W / 2;
        const ly = l.y != null ? l.y : l.ty != null ? l.ty : H / 2;
        const halfW = (l.tw || Sd * 0.5) * 0.6;
        minX = Math.min(minX, lx - halfW);
        maxX = Math.max(maxX, lx + halfW);
        minY = Math.min(minY, ly - Sd * 0.85);
        maxY = Math.max(maxY, ly + Sd * 0.25);
      }
    }
    if (!hasActive) {
      minX = W * 0.35;
      maxX = W * 0.65;
      minY = H * 0.4;
      maxY = H * 0.6;
    }

    const targetCx = (minX + maxX) / 2;
    const targetCy = (minY + maxY) / 2;
    const textW = Math.max(100, maxX - minX);
    const textH = Math.max(80, maxY - minY);

    if (engine.vignetteCx == null || !dt) {
      engine.vignetteCx = targetCx;
      engine.vignetteCy = targetCy;
      engine.vignetteW = textW;
      engine.vignetteH = textH;
    } else {
      const k = 1 - Math.exp(-dt / 120);
      engine.vignetteCx += (targetCx - engine.vignetteCx) * k;
      engine.vignetteCy += (targetCy - engine.vignetteCy) * k;
      engine.vignetteW += (textW - engine.vignetteW) * k;
      engine.vignetteH += (textH - engine.vignetteH) * k;
    }

    const cx = engine.vignetteCx;
    const cy = engine.vignetteCy;
    const bw = engine.vignetteW;
    const bh = engine.vignetteH;
    const cornerDist = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
    const clusterR = Math.max(bw * 0.65, bh * 1.0, Sd * 1.8, 160);
    const maxRadius = Math.max(clusterR * 2.3, cornerDist * 0.85);
    const pulse = now ? Math.sin(now * 0.0012) * 8 : 0;
    const rOuter = maxRadius + pulse;
    const aspect = Math.min(1.45, Math.max(1.08, (bw + 60) / (bh + 60)));

    const vc =
      palObj.vignetteColors ||
      (palObj.bg === '#000000'
        ? ['#1c1f26', '#181a22', '#13151b', '#0c0d12', '#050608', '#000000']
        : [
            shadeColor(palObj.bg, 1.45),
            shadeColor(palObj.bg, 1.25),
            shadeColor(palObj.bg, 1.08),
            palObj.bg,
          ]);
    let vcKey = this.vignetteKeyCache ? this.vignetteKeyCache.get(vc) : null;
    if (!vcKey) {
      vcKey = vc.join('|');
      if (this.vignetteKeyCache) this.vignetteKeyCache.set(vc, vcKey);
    }
    let tex = this.vignetteTextures.get(vcKey);
    if (!tex) {
      tex = createVignetteTexture(vc);
      if (tex) this.vignetteTextures.set(vcKey, tex);
    }

    if (tex) {
      this.vignetteSprite.visible = true;
      if (this.vignetteSprite.texture !== tex) {
        this.vignetteSprite.texture = tex;
      }
      this.vignetteSprite.position.set(cx, cy);
      this.vignetteSprite.width = rOuter * 2;
      this.vignetteSprite.height = (rOuter / aspect) * 2;
    }
  }

  paintParticleItems(petals, fireflies, splashes, weather, palObj, nowSec = null) {
    this.particleQueue.length = 0;
    this.particleGfx.clear();

    if (weather === 'off') {
      syncLayerChildren(this.particleLayer, this.particleQueue);
      return;
    }

    const petalColor = (palObj && palObj.C && palObj.C.red) || '#FF6B8B';
    const highlightColor = (palObj && palObj.C && palObj.C.line) || '#FFE4E8';

    if (weather === 'petals' && this.petalTexture && petals) {
      for (const p of petals) {
        const sx = Math.sin(p.tilt);
        const sp = this.acquireParticleSprite(this.petalTexture);
        sp.anchor.set(0.5);
        sp.position.set(p.x, p.y);
        sp.rotation = p.angle;
        const unitScale = p.size / 22;
        sp.scale.set(
          Math.max(0.12, Math.abs(sx)) * (p.aspect / 0.65) * unitScale,
          unitScale
        );
        sp.tint = sx > 0 ? petalColor : highlightColor;
        sp.alpha = p.opacity;
        this.particleQueue.push(sp);
      }
    }

    let needsParticleGfx = false;
    if (weather === 'fireflies' && this.fireflyTexture && fireflies) {
      for (const f of fireflies) {
        const pulse =
          f.pulse != null
            ? f.pulse
            : 0.4 + 0.6 * Math.sin((nowSec != null ? nowSec : performance.now() * 0.001) * f.pulseSpeed + f.phase);
        if (pulse <= 0.05) continue;

        const glowR = f.glowRadius * pulse;
        const sp = this.acquireParticleSprite(this.fireflyTexture);
        sp.anchor.set(0.5);
        sp.position.set(f.x, f.y);
        sp.rotation = 0;
        sp.scale.set(1, 1);
        sp.width = glowR * 2;
        sp.height = glowR * 2;
        sp.tint = 0xffffff;
        sp.alpha = pulse;
        this.particleQueue.push(sp);

        this.particleGfx.circle(f.x, f.y, f.baseRadius * 0.6);
        this.particleGfx.fill({ color: '#FFFFFF', alpha: 0.9 * pulse });
        needsParticleGfx = true;
      }
    }

    if (splashes && splashes.length > 0) {
      for (const s of splashes) {
        this.particleGfx.circle(s.x, s.y, s.radius * s.life);
        this.particleGfx.fill({ color: '#67E8F9', alpha: Math.max(0, s.life * 0.85) });
      }
      needsParticleGfx = true;
    }

    if (needsParticleGfx) {
      this.particleQueue.push(this.particleGfx);
    }
    syncLayerChildren(this.particleLayer, this.particleQueue);
  }

  paintParticles(particles, weather, palObj) {
    if (!particles || weather === 'off') {
      this.particleQueue.length = 0;
      this.particleGfx.clear();
      syncLayerChildren(this.particleLayer, this.particleQueue);
      return;
    }
    this.paintParticleItems(
      particles.petals,
      particles.fireflies,
      particles.splashes,
      weather,
      palObj,
      performance.now() * 0.001
    );
  }

  paintTypeMode(engine, W, H, dpr, paletteIndex, flowerType, caretVisible = true) {
    if (this.destroyed || !this.renderer) return;
    if (this.width !== W || this.height !== H || this.dpr !== dpr) {
      this.resize(W, H, dpr);
    }

    const now = performance.now();
    const dt = Math.min(64, now - (engine.lt || now));
    engine.lt = now;

    const k = 1 - Math.exp(-dt / 80);
    engine.Sd += (engine.St - engine.Sd) * k;
    engine.cx += (engine.ctx_ - engine.cx) * k;
    engine.cy += (engine.cty - engine.cy) * k;
    let hasExpiredLetter = false;
    for (let i = 0; i < engine.letters.length; i++) {
      const l = engine.letters[i];
      if (!l.dead && l.tx != null) {
        if (l.x == null || !isFinite(l.x)) {
          l.x = l.tx;
          l.y = l.ty;
        } else {
          l.x += (l.tx - l.x) * k;
          l.y += (l.ty - l.y) * k;
        }
      } else if (l.dead && now - l.dead > 300) {
        hasExpiredLetter = true;
      }
    }
    if (hasExpiredLetter) {
      engine.letters = engine.letters.filter((l) => !(l.dead && now - l.dead > 300));
    }

    if (engine.settings.butterflies) {
      if (engine.nextFly == null) engine.nextFly = now + 4000 + Math.random() * 4000;
      if (now > engine.nextFly) {
        engine.nextFly = now + CFG.flyEvery * (0.6 + Math.random() * 0.8);
        const free = engine.perch.filter((p) => !engine.flies.some((f) => f.pid === p.id));
        if (!document.hidden && engine.flies.length < 3 && free.length) {
          const p = free[Math.floor(Math.random() * free.length)];
          engine.spawnFly(p.x, p.y, W, H);
        }
      }
    }

    engine.currentDpr = dpr;
    const palObj = engine.getPalette(paletteIndex);
    this.beginLayerPools();
    this.paintBackdrop(engine, W, H, palObj, engine.letters, engine.Sd, now, dt);

    const fontString = engine.getFontFamily();
    const B = this.createBackend(this.sceneQueue, engine.shadowSprite, fontString, engine.St);
    const st = {
      letters: engine.letters,
      S: engine.Sd,
      C: palObj.C,
      depthC: palObj.depthC,
      isLightText: palObj.isLightText,
      isDarkBg: palObj.isDarkBg,
      stemBlendMode: palObj.stemBlendMode,
      boil: engine.settings.boil,
      jitterMode: engine.settings.jitterMode,
      recoil: engine.settings.recoil,
      flowerAnim: engine.settings.flowerAnim,
      speed: 1,
      wither: 260,
      face: true,
    };

    engine.render(B, now, st, flowerType);
    syncLayerChildren(this.sceneLayer, this.sceneQueue);

    if (engine.settings.butterflies) {
      const bfBackend = this.createBackend(this.butterflyQueue, engine.shadowSprite, fontString, engine.St);
      drawButterflies(engine, bfBackend, now, st.C, W, H);
    }
    syncLayerChildren(this.butterflyLayer, this.butterflyQueue);

    if (engine.particles && engine.settings.weather !== 'off') {
      engine.particles.update(dt, W, H, engine.settings.weather);
      this.paintParticles(engine.particles, engine.settings.weather, palObj);
    } else {
      syncLayerChildren(this.particleLayer, this.particleQueue);
    }

    let overlayGfxUsed = false;
    if (engine.isAllSelected) {
      let minX = 1e9;
      let minY = 1e9;
      let maxX = -1e9;
      let maxY = -1e9;
      for (let i = 0; i < engine.letters.length; i++) {
        const l = engine.letters[i];
        if (l.dead || l.ch === ' ') continue;
        const w = (l.tw || engine.Sd * 0.5) / 2 + 15;
        const h = engine.Sd * 0.55;
        minX = Math.min(minX, l.x - w);
        maxX = Math.max(maxX, l.x + w);
        minY = Math.min(minY, l.y - h * 1.35);
        maxY = Math.max(maxY, l.y + h * 0.4);
      }
      if (minX < maxX && minY < maxY) {
        const pad = 14;
        this.overlayGfx.roundRect(
          minX - pad,
          minY - pad,
          maxX - minX + pad * 2,
          maxY - minY + pad * 2,
          10
        );
        this.overlayGfx.fill({ color: '#4080FF', alpha: 0.2 });
        this.overlayGfx.stroke({ color: '#4080FF', width: 1.5, alpha: 0.55 });
        overlayGfxUsed = true;
      }
    }

    if (engine.gifts.length) {
      const LIFE = 5000;
      let hasExpiredGift = false;
      for (let i = 0; i < engine.gifts.length; i++) {
        if (now - engine.gifts[i].t0 >= LIFE) {
          hasExpiredGift = true;
          break;
        }
      }
      if (hasExpiredGift) {
        engine.gifts = engine.gifts.filter((gf) => now - gf.t0 < LIFE);
      }
      const giftBackend = this.createBackend(this.overlayQueue, engine.shadowSprite, fontString, engine.St);
      for (const gf of engine.gifts) {
        const age = now - gf.t0;
        const w = 1 - eo((age - (LIFE - 2200)) / 2200);
        giftBackend.setAlpha(Math.max(0, w));
        const flowerR = engine.Sd * 0.24 * (0.65 + 0.35 * w);
        const flowerX = gf.x * W;
        const flowerY = gf.y * H + (1 - w) * engine.Sd * 0.3;
        const inDepth = gf.e.inDepth != null ? gf.e.inDepth : true;
        if (inDepth) giftBackend.shadow(flowerX, flowerY, flowerR);
        drawFlower(
          giftBackend,
          flowerX,
          flowerY,
          flowerR,
          gf.rot + (1 - w) * 0.6,
          gf.e,
          age,
          null,
          flowerType,
          inDepth ? st.depthC || st.C : st.C,
          st.flowerAnim
        );
      }
      giftBackend.setAlpha(1);
    }

    if (caretVisible) {
      const S = engine.Sd;
      const on = now - engine.lastKey < 500 || Math.floor(now / 530) % 2 === 0;
      const hf = eo((now - engine.t0) / 600);
      if (on && hf > 0 && S > 5 && isFinite(engine.cx) && isFinite(engine.cy)) {
        const h = 0.8 * S * hf;
        const w = Math.max(2, S * 0.03);
        this.overlayGfx.rect(engine.cx - w / 2, engine.cy - h / 2, w, h);
        this.overlayGfx.fill({ color: st.C.text, alpha: 1 });
        overlayGfxUsed = true;
      }
    }
    if (overlayGfxUsed) {
      this.overlayQueue.push(this.overlayGfx);
    }
    syncLayerChildren(this.overlayLayer, this.overlayQueue);

    this.renderer.render({ container: this.stage });
  }

  paintPosterMode(engine, t, P, paletteIndex, flowerType) {
    if (this.destroyed || !this.renderer || !P) return;
    const PW = P.PW;
    const PH = P.PH;
    if (this.width !== PW || this.height !== PH || this.dpr !== 1) {
      this.resize(PW, PH, 1);
    }

    const pc = engine.getPalette(paletteIndex);
    engine.currentDpr = 1;
    this.beginLayerPools();
    this.paintBackdrop(engine, PW, PH, pc, P.letters, P.S, t, 0);

    const fontString = engine.getFontFamily();
    const B = this.createBackend(this.sceneQueue, engine.shadowSprite, fontString, P.S);
    const { tt, st, skip } = engine.buildPosterState(t, P, pc, B);
    if (skip) {
      syncLayerChildren(this.sceneLayer, this.sceneQueue);
      syncLayerChildren(this.butterflyLayer, this.butterflyQueue);
      syncLayerChildren(this.overlayLayer, this.overlayQueue);
      if (engine.particles && engine.settings.weather !== 'off') {
        this.paintParticles(engine.particles, engine.settings.weather, pc);
      } else {
        syncLayerChildren(this.particleLayer, this.particleQueue);
      }

      this.renderer.render({ container: this.stage });
      return;
    }

    engine.render(B, tt, st, flowerType);
    syncLayerChildren(this.sceneLayer, this.sceneQueue);

    if (P.preset === 'reach' && engine._light) {
      const [lx, ly] = engine._light;
      const r = P.S * 0.09;
      this.overlayGfx.circle(lx, ly, r);
      this.overlayGfx.fill({ color: st.C.line, alpha: 1 });
      this.overlayQueue.push(this.overlayGfx);
    }
    if (P.preset === 'visit') {
      const bfBackend = this.createBackend(this.butterflyQueue, engine.shadowSprite, fontString, P.S);
      drawPosterButterfly(engine.perch, bfBackend, tt, P, st.C);
    }
    syncLayerChildren(this.butterflyLayer, this.butterflyQueue);
    if (P.preset === 'typed') {
      const born = st.letters;
      const last = born[born.length - 1];
      const S = P.S;
      if (Math.floor(tt / 400) % 2 === 0 || (last && tt - last.birth < 300)) {
        const x = last ? last.tx + last.tw / 2 + 0.07 * S : PW / 2;
        const y = last ? last.ty - 0.33 * S : PH / 2;
        const w = Math.max(2, S * 0.03);
        const h = 0.8 * S;
        this.overlayGfx.rect(x - w / 2, y - h / 2, w, h);
        this.overlayGfx.fill({ color: st.C.text, alpha: 1 });
        if (this.overlayQueue.indexOf(this.overlayGfx) === -1) {
          this.overlayQueue.push(this.overlayGfx);
        }
      }
    }
    syncLayerChildren(this.overlayLayer, this.overlayQueue);

    if (engine.particles && engine.settings.weather !== 'off') {
      this.paintParticles(engine.particles, engine.settings.weather, pc);
    } else {
      syncLayerChildren(this.particleLayer, this.particleQueue);
    }

    this.renderer.render({ container: this.stage });
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;

    for (const gfx of this.gfxPool) gfx.destroy(true);
    this.gfxPool.length = 0;

    for (const sp of this.shadowPool) sp.destroy();
    this.shadowPool.length = 0;

    for (const sp of this.textSpritePool) sp.destroy();
    this.textSpritePool.length = 0;

    for (const sp of this.particleSpritePool) sp.destroy();
    this.particleSpritePool.length = 0;

    for (const entry of this.glyphCache.values()) {
      entry?.texture?.destroy(true);
    }
    this.glyphCache.clear();

    for (const tex of this.vignetteTextures.values()) {
      tex?.destroy(true);
    }
    this.vignetteTextures.clear();

    this.shadowTexture?.destroy(true);
    this.petalTexture?.destroy(true);
    this.fireflyTexture?.destroy(true);

    this.stage.destroy({ children: true });
    try {
      this.renderer?.destroy(false);
    } catch {
      // Ignore cleanup warnings
    }
    this.renderer = null;
  }
}

/**
 * Safely initialize a PixiJS v8 WebGL/Canvas GPU renderer attached to an existing canvas element.
 * Serializes mount/unmount cycles per canvas element so React StrictMode double-mounts are leak-free.
 */
export function createPixiGardenRenderer(canvas, { width = 1200, height = 800, dpr = 1 } = {}, signal) {
  if (!canvas || typeof window === 'undefined') return Promise.resolve(null);

  const prevLock = canvasQueues?.get(canvas) || Promise.resolve();
  let instance = null;

  const task = prevLock.then(async () => {
    if (signal?.aborted) return null;
    try {
      const renderer = await autoDetectRenderer({
        canvas,
        width: Math.max(1, width),
        height: Math.max(1, height),
        resolution: dpr || 1,
        autoDensity: false,
        antialias: true,
        preference: ['webgl', 'canvas'],
        webgl: {
          preserveDrawingBuffer: true,
          powerPreference: 'default',
        },
        backgroundAlpha: 1,
        backgroundColor: '#000000',
      });

      if (signal?.aborted) {
        try {
          renderer?.destroy(false);
        } catch {}
        return null;
      }

      instance = new PixiGardenRenderer(renderer, Math.max(1, width), Math.max(1, height), dpr || 1);
      return instance;
    } catch {
      return null;
    }
  });

  if (canvasQueues) {
    canvasQueues.set(
      canvas,
      task.catch(() => null)
    );
  }

  return task;
}

export function destroyPixiRendererOnCanvas(canvas, instance) {
  if (!instance) return Promise.resolve();
  const prevLock = canvasQueues?.get(canvas) || Promise.resolve();
  const cleanup = prevLock
    .catch(() => {})
    .then(() => {
      instance.destroy();
    });
  if (canvasQueues && canvas) {
    canvasQueues.set(canvas, cleanup);
  }
  return cleanup;
}
