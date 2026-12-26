import {
  CFG,
  PAL,
  RATIOS,
  PRESETS,
  DEFAULT_CUSTOM_PALETTE,
  FONT_OPTIONS,
  DEFAULT_FONT_ID,
  getFontFamilyString,
} from './constants.js';
import {
  shadeColor,
  isLight,
  spr,
  eo,
  rng,
  bez,
  at,
  jit,
  createShadowSprite,
  createCanvasBackend,
} from './utils.js';
import { measureCharWidth, layoutCore, computeLayout } from './layout.js';
import {
  strokeRange,
  drawThorn,
  drawLeaf,
  drawFlower,
  paintLogoMark,
} from './flowers.js';
import {
  spawnButterfly,
  drawButterflies,
  drawPosterButterfly,
} from './butterflies.js';
import {
  saveCanvasPNG,
  exportSVGDocument,
  exportGifLoop,
  exportPngFramesZip,
  exportVideoLoop,
} from './exporters.js';
import { ParticleSystem } from './particles.js';
import { sound } from './audioEngine.js';

export class GardenEngine {
  constructor() {
    this.cache = {};
    this.Sd = 0;
    this.St = 0;
    this.cx = 0;
    this.cy = 0;
    this.ctx_ = 0;
    this.cty = 0;
    this.wrapped = false;
    this.isAllSelected = false;
    this.uid = 1;
    this.letters = [];
    this.flies = [];
    this.perch = [];
    this.gifts = [];
    this.fa = {};
    this.mx = null;
    this.my = null;
    this.t0 = performance.now();
    this.lastKey = performance.now();
    this.rand = Math.random;
    this.currentDpr = 1;
    this.paletteCache = {};
    this.customPalette = [...DEFAULT_CUSTOM_PALETTE];
    this.flowerSeq = 0;
    this.leafSeq = 0;
    this.vignetteCx = null;
    this.vignetteCy = null;
    this.vignetteW = null;
    this.vignetteH = null;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.settings = {
      boil: prefersReducedMotion ? false : CFG.boil,
      jitterMode: prefersReducedMotion ? 'off' : 'smooth',
      density: CFG.density,
      butterflies: true,
      recoil: CFG.recoil,
      flowerAnim: 'unfurl',
      fontFamily: DEFAULT_FONT_ID,
      fontSizeScale: 1.0,
      weather: 'petals',
      uiSound: (typeof window !== 'undefined' && localStorage.getItem('tg-ui-sound')) || 'bubble',
    };

    this.particles = new ParticleSystem();
    this.particles.init(1200, 800);
    this.shadowSprite = createShadowSprite();
    this.measureCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    this.measureCtx = this.measureCanvas ? this.measureCanvas.getContext('2d') : null;
  }

  getFontFamily() {
    return getFontFamilyString(this.settings.fontFamily);
  }

  setFontFamily(fontId) {
    if (this.settings.fontFamily === fontId) return;
    this.settings.fontFamily = fontId;
    this.cache = {};
    this.layout(this.W, this.H, false, false, true);
  }

  setFontSizeScale(scale) {
    const nextScale = Math.max(0.5, Math.min(2.0, Number.isFinite(scale) ? scale : 1.0));
    if (Math.abs(this.settings.fontSizeScale - nextScale) < 0.001) return;
    this.settings.fontSizeScale = nextScale;
    this.layout(this.W, this.H, false, false, true);
  }

  updateSettings(patch) {
    const prevFont = this.settings.fontFamily;
    const prevScale = this.settings.fontSizeScale;
    const next = { ...this.settings, ...patch };
    if (patch.jitterMode !== undefined) {
      next.boil = patch.jitterMode !== 'off';
    } else if (patch.boil !== undefined) {
      next.jitterMode = patch.boil ? (next.jitterMode === 'off' ? 'smooth' : next.jitterMode) : 'off';
    }
    if (patch.fontSizeScale !== undefined) {
      next.fontSizeScale = Math.max(0.5, Math.min(2.0, Number.isFinite(patch.fontSizeScale) ? patch.fontSizeScale : 1.0));
    }
    if (patch.uiSound !== undefined) {
      sound.setClickSound(patch.uiSound);
    }
    this.settings = next;
    if (patch.butterflies === false) {
      this.flies = [];
    }
    const fontChanged = patch.fontFamily !== undefined && patch.fontFamily !== prevFont;
    const scaleChanged = patch.fontSizeScale !== undefined && Math.abs(patch.fontSizeScale - prevScale) > 0.001;
    if (fontChanged) {
      this.cache = {};
    }
    if (fontChanged || scaleChanged) {
      this.layout(this.W, this.H, false, false, true);
    }
  }

  shadeColor(hex, factor = 0.68) {
    return shadeColor(hex, factor);
  }

  isLight(hex) {
    return isLight(hex);
  }

  mw(ch) {
    return measureCharWidth(this.measureCtx, this.cache, ch, this.getFontFamily());
  }

  /** Pre-warm palette shades and common glyph width caches to eliminate first-frame hitches */
  warmup(extraText = '') {
    for (let i = 0; i < PAL.length; i++) {
      this.getPalette(i);
    }
    this.getPalette('custom');

    if (this.measureCtx) {
      const chars =
        'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,!?-' +
        (extraText || '');
      for (const ch of chars) {
        if (ch !== '\n' && ch !== '\r') {
          this.mw(ch);
        }
      }
    }
  }

  layoutCore(A, W, H, prevWrapped, tall, scale) {
    return layoutCore(
      A,
      W,
      H,
      prevWrapped,
      tall,
      (ch) => this.mw(ch),
      scale ?? (this.settings ? this.settings.fontSizeScale : 1.0)
    );
  }

  layout(W, H, isTouch = false, hasKb = false, snap = false) {
    computeLayout(this, W, H, isTouch, hasKb, snap);
  }

  // Botanical Growth Logic
  vine(base, dir, len, amp, waves, ph, bend, n = 40) {
    const P = [[base[0], base[1]]];
    const step = len / n;
    let x = base[0];
    let y = base[1];
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      const a = dir + bend * u + amp * Math.sin(u * Math.PI * waves + ph) * Math.min(1, u * 3);
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      P.push([x, y]);
    }
    return P;
  }

  curl(P, sign, rad) {
    const n = P.length;
    const e = P[n - 1];
    const a = Math.atan2(e[1] - P[n - 2][1], e[0] - P[n - 2][0]);
    const c = [e[0] - Math.sin(a) * sign * rad, e[1] + Math.cos(a) * sign * rad];
    const a0 = Math.atan2(e[1] - c[1], e[0] - c[0]);
    for (let i = 1; i <= 14; i++) {
      const u = i / 14;
      const t = a0 + sign * u * Math.PI * 1.6;
      const rr = rad * (1 - 0.5 * u);
      P.push([c[0] + Math.cos(t) * rr, c[1] + Math.sin(t) * rr]);
    }
    return P;
  }

  weave(r, startLayer = 0) {
    const cuts = [];
    const nc = r() < 0.28 ? 1 : 0;
    for (let i = 0; i < nc; i++) cuts.push(0.35 + r() * 0.45);
    cuts.sort((a, b) => a - b);
    const segs = [];
    let u0 = 0;
    let layer = startLayer;
    for (const c of cuts) {
      if (c <= u0) continue;
      segs.push({ u0, u1: c, layer });
      if (r() < 0.3) {
        const g = 0.02 + r() * 0.03;
        u0 = Math.min(0.98, c + g);
      } else {
        u0 = c;
      }
      layer = 1 - layer;
    }
    segs.push({ u0, u1: 1, layer });
    return segs;
  }

  layerAt(segs, u) {
    for (const s of segs) {
      if (u >= s.u0 && u <= s.u1) return s.layer;
    }
    return segs[segs.length - 1].layer;
  }

  wordParams(ws) {
    const r = rng(ws * 7 + 13);
    const dens = this.settings.density;
    return {
      roseP: 0.3 + r() * 0.3,
      leafy: (0.6 + r() * 0.8) * dens,
      dens,
      lean: (r() - 0.5) * 0.6,
      big: 0.85 + r() * 0.45,
      curvy: 0.8 + r() * 0.6,
      bridgeP: Math.min(0.95, (0.45 + r() * 0.35) * dens),
      w: 0.5,
    };
  }

  grow(r, E, nid, p, o) {
    const tip = o.tip || (r() < p.roseP ? 'rose' : r() < 0.45 ? 'fan' : r() < 0.6 ? 'leaf' : 'curl');
    let P = o.pts || this.vine(o.base, o.dir, o.len, (0.35 + r() * 0.45) * p.curvy, 1 + r() * 1.6, r() * 6.28, (r() - 0.5) * 1.2, 40);
    if (tip === 'curl') P = this.curl(P, r() < 0.5 ? -1 : 1, 0.05 + r() * 0.05);
    const segs = this.weave(r, o.layer0 != null ? o.layer0 : 0);
    const dur = Math.max(320, (o.len || 0.8) * 620);
    const thorns = [];
    const nt = Math.floor(r() * 2.5);
    for (let i = 0; i < nt; i++) thorns.push({ u: 0.15 + r() * 0.65, s: r() < 0.5 ? -1 : 1 });
    E.push({ t: 'stem', id: nid(), pts: P, segs, d0: o.d0, dur, w: o.depth ? 0.82 : 1, thorns });

    const nl = Math.floor(r() * 2.8 * p.leafy);
    let sd = r() < 0.5 ? -1 : 1;
    for (let i = 0; i < nl; i++) {
      const u = 0.25 + r() * 0.6;
      const [q, a] = at(P, u);
      sd = -sd;
      this.leafSeq = (this.leafSeq || 0) + 1;
      const isLeafDepth = this.leafSeq % 5 !== 1;
      E.push({
        t: 'leaf',
        id: nid(),
        x: q[0],
        y: q[1],
        a: a + sd * (0.55 + r() * 0.5),
        L: (0.14 + r() * 0.2) * (o.depth ? 0.8 : 1),
        bend: (r() - 0.5) * 1.2,
        layer: isLeafDepth ? 0 : 1,
        inDepth: isLeafDepth,
        d0: o.d0 + dur * u,
      });
    }

    const [tp, ta] = at(P, 1);
    const td = o.d0 + dur * 0.8;
    if (tip === 'rose') {
      const R = (0.13 + r() * 0.15) * p.big * (o.depth ? 0.75 : 1);
      this.flowerSeq = (this.flowerSeq || 0) + 1;
      const isDepth = this.flowerSeq % 5 !== 1;
      const layer = isDepth ? 0 : 1;
      if (segs.length > 0) segs[segs.length - 1].layer = layer;
      E.push({
        t: 'rose',
        id: nid(),
        x: tp[0],
        y: tp[1],
        R,
        rot: (r() - 0.5) * 1.0,
        ph1: r() * 6.28,
        ph2: r() * 6.28,
        turns: 1.8 + r() * 1,
        layer,
        inDepth: isDepth,
        d0: td,
      });
      if (r() < 0.2) {
        const oo = ta + (r() < 0.5 ? 1 : -1) * 1.3;
        this.flowerSeq++;
        const twinDepth = this.flowerSeq % 5 !== 1;
        E.push({
          t: 'rose',
          id: nid(),
          x: tp[0] + Math.cos(oo) * R * 1.4,
          y: tp[1] + Math.sin(oo) * R * 1.4,
          R: R * (0.6 + r() * 0.3),
          rot: (r() - 0.5) * 1.2,
          ph1: r() * 6.28,
          ph2: r() * 6.28,
          turns: 1.8 + r(),
          layer: twinDepth ? 0 : 1,
          inDepth: twinDepth,
          d0: td + 120,
        });
      }
    } else if (tip === 'fan') {
      const spread = 0.6 + r() * 0.3;
      for (let j = 0; j < 2; j++) {
        this.leafSeq = (this.leafSeq || 0) + 1;
        const isLeafDepth = this.leafSeq % 5 !== 1;
        E.push({
          t: 'leaf',
          id: nid(),
          x: tp[0],
          y: tp[1],
          a: ta + (j - 0.5) * spread,
          L: 0.2 + r() * 0.2,
          bend: (j - 0.5) * 0.8,
          layer: isLeafDepth ? 0 : 1,
          inDepth: isLeafDepth,
          d0: td + j * 60,
        });
      }
    } else if (tip === 'leaf') {
      this.leafSeq = (this.leafSeq || 0) + 1;
      const isLeafDepth = this.leafSeq % 5 !== 1;
      E.push({
        t: 'leaf',
        id: nid(),
        x: tp[0],
        y: tp[1],
        a: ta + (r() - 0.5) * 0.3,
        L: 0.16 + r() * 0.16,
        bend: r() - 0.5,
        layer: isLeafDepth ? 0 : 1,
        inDepth: isLeafDepth,
        d0: td,
      });
    }

    if (!o.depth && r() < 0.3) {
      const u = 0.35 + r() * 0.35;
      const [q, a] = at(P, u);
      this.grow(r, E, nid, p, {
        base: q,
        dir: a + (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.4),
        len: (o.len || 0.8) * (0.35 + r() * 0.2),
        d0: o.d0 + dur * u,
        depth: 1,
        layer0: this.layerAt(segs, u),
      });
    }
    return P;
  }

  gen(l) {
    const r = rng((l.ws ^ Math.imul(l.wi + 1, 2654435761)) + Math.floor(this.rand() * 1e6));
    const p = this.wordParams(l.ws);
    const E = [];
    let k0 = 0;
    const nid = () => l.id * 100 + k0++;
    const w = this.mw(l.ch);
    const inX = () => (r() - 0.5) * w * 0.7;
    p.w = w;

    const nUp = 1 + (r() < 0.45 * p.dens ? 1 : 0);
    for (let i = 0; i < nUp; i++) {
      this.grow(r, E, nid, p, {
        base: [inX(), -r() * 0.3],
        dir: -Math.PI / 2 + p.lean * 0.5 + (r() - 0.5) * 0.7,
        len: 0.6 + r() * 0.5,
        d0: 40 + i * 130,
        tip: l.wi === 0 && i === 0 ? 'rose' : null,
      });
    }
    if (r() < 0.4 * p.dens) {
      this.grow(r, E, nid, p, {
        base: [inX(), -0.1 - r() * 0.35],
        dir: Math.PI / 2 + (r() - 0.5) * 0.8,
        len: 0.35 + r() * 0.35,
        d0: 160,
      });
    }
    if (l.prev && r() < p.bridgeP) {
      const px = -(this.mw(l.prev.ch) + w) / 2;
      const a = [inX(), -0.05 - r() * 0.55];
      const b = [px + (r() - 0.5) * 0.25, -0.05 - r() * 0.55];
      const bulge = (r() < 0.55 ? -1 : 1) * (0.4 + r() * 0.4);
      const dx = b[0] - a[0];
      let P = bez(a, [a[0] + dx * 0.15, a[1] + bulge], [b[0] - dx * 0.15, b[1] + bulge * 0.9], b, 40);
      if (r() < 0.45) P = P.slice(0, Math.floor(P.length * (0.7 + r() * 0.2)));
      this.grow(r, E, nid, p, { pts: P, len: Math.abs(dx) + Math.abs(bulge), d0: 90, tip: r() < 0.5 ? 'curl' : r() < 0.5 ? 'leaf' : 'rose' });
    }
    if (r() < p.bridgeP * 0.7) {
      const fx = w * 0.15 + r() * w * 0.2;
      this.grow(r, E, nid, p, { base: [fx, -0.1 - r() * 0.45], dir: -0.55 + (r() - 0.5) * 0.9 + p.lean * 0.3, len: 0.45 + r() * 0.4, d0: 130 });
    }
    if (l.wi === 0) {
      const left = r() < 0.5;
      this.grow(r, E, nid, p, { base: [(left ? -1 : 1) * w * 0.3, -0.15 - r() * 0.4], dir: (left ? Math.PI : 0) + (r() - 0.5) * 1.2, len: 0.45 + r() * 0.3, d0: 120, tip: 'curl' });
    }

    l.els = E;
    l.endEls = null;
    const T = [];
    const tr = rng(l.id * 977 + Math.floor(this.rand() * 1e6));
    this.grow(tr, T, () => l.id * 100 + 90 + T.length, p, { base: [w * 0.25, -0.1 - tr() * 0.45], dir: (tr() - 0.5) * 1.4, len: 0.45 + tr() * 0.25, d0: 0, tip: 'curl', depth: 1 });
    l.tend = T.filter((e) => e.t === 'stem').slice(0, 1);
  }

  genEnd(l, rel) {
    const r = rng(l.ws + l.wi * 31 + Math.floor(this.rand() * 1e6));
    const p = this.wordParams(l.ws);
    const E = [];
    let k0 = 50;
    const nid = () => l.id * 100 + k0++;
    const w = this.mw(l.ch);
    const n = 1 + Math.floor(r() * 2.5);
    p.w = w;
    for (let i = 0; i < n; i++) {
      const dir = -Math.PI / 2 + 0.6 + (i - (n - 1) / 2) * 0.9 + (r() - 0.5) * 0.4;
      this.grow(r, E, nid, p, { base: [(r() - 0.2) * w * 0.6, -r() * 0.5], dir, len: 0.4 + r() * 0.45, d0: rel + 40 + i * 90, depth: 1, tip: i === 0 || r() < 0.5 ? 'rose' : 'fan' });
    }
    l.endEls = E;
  }

  // Typing Actions
  addNewLine(now) {
    const A = this.letters.filter((l) => !l.dead);
    const last = A[A.length - 1];
    if (last && last.ch !== ' ') {
      last.cut = now;
      this.genEnd(last, now - last.birth);
    }
    this.letters.push({ ch: ' ', id: this.uid++, birth: now, tb: now, els: [], br: true });
  }

  addLetter(ch, now, br = false) {
    if (ch === '\n' || br) {
      this.addNewLine(now);
      return;
    }
    const A = this.letters.filter((l) => !l.dead);
    const last = A[A.length - 1];
    if (ch === ' ') {
      if (last && last.ch !== ' ') {
        last.cut = now;
        this.genEnd(last, now - last.birth);
      }
      this.letters.push({ ch: ' ', id: this.uid++, birth: now, tb: now, els: [], br: false });
      return;
    }
    const same = last && last.ch !== ' ' && !last.br;
    const l = {
      ch,
      id: this.uid++,
      birth: now,
      tb: now,
      ws: same ? last.ws : Math.floor(this.rand() * 1e9),
      wi: same ? last.wi + 1 : 0,
      prev: same ? last : null,
    };
    this.gen(l);
    this.letters.push(l);
  }

  wither(now) {
    const A = this.letters.filter((l) => !l.dead);
    const last = A[A.length - 1];
    if (!last) return;
    last.dead = now;
    const pv = A[A.length - 2];
    if (pv && pv.ch !== ' ') {
      pv.cut = null;
      pv.endEls = null;
      pv.tb = now;
    }
  }

  clear() {
    this.letters = [];
    this.gifts = [];
    this.flowerSeq = 0;
    this.leafSeq = 0;
    this.vignetteCx = null;
    this.vignetteCy = null;
    this.vignetteW = null;
    this.vignetteH = null;
  }

  getLiveText() {
    return this.letters
      .filter((l) => !l.dead)
      .map((l) => (l.br ? '\n' : l.ch))
      .join('');
  }

  insertText(text, replace = false) {
    if (replace) this.clear();
    const clean = (text || '').replace(/\r/g, '');
    const now = performance.now();
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (ch === '\n') this.addLetter(' ', now + i * 15, true);
      else this.addLetter(ch, now + i * 15);
    }
  }

  regrow(W, H) {
    const live = this.getLiveText();
    this.insertText(live, true);
    this.layout(W, H, false, false, true);
  }

  /** Replay flower bloom entrance across all active letters in a staggered wave. */
  replayFlowerBloom(letters) {
    const now = performance.now();
    const list = letters || this.letters;
    let idx = 0;
    for (const l of list) {
      if (!l.dead && l.ch !== ' ') {
        l.flowerResetAt = now + idx * 45;
        idx++;
      }
    }
  }

  plantRose(x, y) {
    const r = rng(Math.floor(Math.random() * 1e6));
    this.flowerSeq = (this.flowerSeq || 0) + 1;
    const isDepth = this.flowerSeq % 5 !== 1;
    this.gifts.push({
      x: Math.min(1, Math.max(0, x)),
      y: Math.min(1, Math.max(0, y)),
      t0: performance.now(),
      rot: (r() - 0.5) * 0.8,
      e: { ph1: r() * 6.283, ph2: r() * 6.283, turns: 1.4 + r() * 0.5, inDepth: isDepth, layer: isDepth ? 0 : 1 },
    });
    if (this.gifts.length > 14) this.gifts.shift();
  }

  spawnFly(cx, cy, W, H) {
    if (!this.settings.butterflies) return;
    spawnButterfly(this, cx, cy, W, H);
  }

  faceTurn(e, x, y) {
    let wx = 0;
    let wy = 0;
    if (this.mx != null) {
      const dx = this.mx - x;
      const dy = this.my - y;
      const d = Math.hypot(dx, dy);
      const reach = 300;
      if (d < reach && d > 0.001) {
        const w = 1 - d / reach;
        const s = w * w * (3 - 2 * w) * Math.min(1, d / 40);
        wx = (dx / d) * s;
        wy = (dy / d) * s;
      }
    }
    const c = this.fa[e.id] || [0, 0];
    c[0] += (wx - c[0]) * 0.09;
    c[1] += (wy - c[1]) * 0.09;
    this.fa[e.id] = c;
    return c;
  }

  wpt(st, l, x, y) {
    if (l.birth != null && this._now != null) {
      const t = ((this._now - l.birth) * (st.speed || 1)) / 1000;
      if (t > 0 && t < 2.5) {
        const hh = Math.max(0, (l.y - y) / st.S);
        const dmp = Math.exp(-t * 3.2);
        const dir = l.id % 2 ? 1 : -1;
        x += st.S * 0.07 * hh * dmp * Math.sin(t * 11) * dir;
        y += st.S * 0.035 * hh * dmp * Math.sin(t * 11 + 1.2);
      }
    }
    if (st.face && l.lean) {
      const hh = Math.min(2.5, Math.max(0, (l.y - y) / st.S));
      const f = hh * hh * 0.5 + hh * 0.5;
      x += l.lean[0] * st.S * 0.1 * f;
      y += l.lean[1] * st.S * 0.05 * f;
    }
    return st.warp ? st.warp(x, y, l) : [x, y];
  }

  drawStem(B, e, l, age, kk, st, f, amp, layer, frO) {
    const S = st.S;
    const fr = frO != null ? frO : eo((age - e.d0) / e.dur) * kk;
    if (fr <= 0) return;
    const mode = st.jitterMode || (st.boil ? 'smooth' : 'off');
    const j = jit(e.id, f, amp, mode);
    const nPts = Math.max(1, e.pts.length - 1);
    const P = this._stemPts || (this._stemPts = []);
    P.length = e.pts.length;
    const isSmoothOrShimmer = mode === 'smooth' || mode === 'shimmer';
    const speed = mode === 'shimmer' ? 0.01 : 0.0042;
    for (let idx = 0; idx < e.pts.length; idx++) {
      const p = e.pts[idx];
      if (isSmoothOrShimmer) {
        const u = idx / nPts;
        const wave = Math.sin(f * speed + u * 3.8 + e.id * 1.1) * amp * 0.55 * u;
        P[idx] = this.wpt(st, l, l.x + p[0] * S + j[0] * u + wave, l.y + p[1] * S + j[1] * u);
      } else {
        P[idx] = this.wpt(st, l, l.x + p[0] * S + j[0], l.y + p[1] * S + j[1]);
      }
    }

    const isForeground = layer === 1;
    if (isForeground) {
      const stemBlend = st.isDarkBg ? 'source-over' : (st.stemBlendMode || 'multiply');
      B.setBlendMode(stemBlend);
      B.setAlpha(st.isDarkBg ? 0.96 : 0.85);
    }

    const col = (layer === 0 && st.depthC && !st.isDarkBg) ? st.depthC.blue : st.C.blue;
    for (const sg of e.segs) {
      if (sg.layer !== layer) continue;
      const b = Math.min(sg.u1, fr);
      if (b <= sg.u0) continue;
      const strokeW = Math.max(3.4, S * 0.030 * (e.w || 1));
      strokeRange(B, P, sg.u0, b, col, strokeW);
    }
    const thornC = (layer === 0 && st.depthC && !st.isDarkBg) ? st.depthC : st.C;
    for (const th of e.thorns) {
      if (fr > th.u && this.layerAt(e.segs, th.u) === layer) drawThorn(B, P, th.u, th.s, S, thornC);
    }

    if (isForeground) {
      B.setBlendMode('source-over');
      B.setAlpha(1.0);
    }
  }

  drawEl(B, e, l, age, kk, st, f, amp, flowerType) {
    const S = st.S;
    const mode = st.jitterMode || (st.boil ? 'smooth' : 'off');
    const j = jit(e.id, f, amp, mode);
    const rw = st.rotw ? st.rotw(e, l) : 0;
    const inDepth = e.inDepth != null ? e.inDepth : e.layer === 0;
    const colCtx = inDepth && st.depthC ? st.depthC : st.C;
    const isForeground = !inDepth;

    if (e.t === 'leaf') {
      const sc = spr((age - e.d0) / 1000, 7, 15) * kk;
      if (sc <= 0) return;
      const p = this.wpt(st, l, l.x + e.x * S + j[0], l.y + e.y * S + j[1]);
      const leafLen = e.L * S * sc;
      const leafSway = st.face ? Math.sin(this._now * 0.0022 + e.id * 0.9) * 0.065 : 0;
      if (inDepth) {
        const shadowR = leafLen * 0.42;
        const shadowX = p[0] + Math.cos(e.a) * leafLen * 0.35;
        const shadowY = p[1] + Math.sin(e.a) * leafLen * 0.35 + shadowR * 0.12;
        B.shadow(shadowX, shadowY, shadowR);
      } else {
        B.setAlpha(0.82);
      }
      drawLeaf(B, p[0], p[1], e.a + j[2] + rw + leafSway, leafLen, e.bend, colCtx);
      if (isForeground) B.setAlpha(1.0);
    } else if (e.t === 'rose') {
      const a = l.flowerResetAt != null ? Math.min(age - e.d0, this._now - l.flowerResetAt) : age - e.d0;
      if (a < 0 || kk <= 0.001) return;
      const p = this.wpt(st, l, l.x + e.x * S + j[0], l.y + e.y * S + j[1]);
      const breezeX = st.face ? Math.sin(this._now * 0.0021 + e.ph1) * S * 0.015 : 0;
      const breezeY = st.face ? Math.cos(this._now * 0.0027 + e.ph2) * S * 0.01 : 0;
      const fx = p[0] + breezeX;
      const fy = p[1] + breezeY;
      const tl = st.face ? this.faceTurn(e, fx, fy) : null;
      if ((st.face || st.perchOn) && !l.dead && a > 700) {
        this.perch.push({ id: e.id, x: fx, y: fy, R: e.R * S * kk });
      }
      const flowerR = e.R * S * kk;
      if (inDepth) {
        const bloomScale = Math.min(1, Math.max(0.15, a / 350));
        B.shadow(fx, fy, flowerR * bloomScale);
        drawFlower(B, fx, fy, flowerR, e.rot + j[2] + rw + (tl ? tl[0] * 0.22 : 0), e, a, tl, flowerType, colCtx, st.flowerAnim);
      } else {
        B.setAlpha(0.82);
        drawFlower(B, fx, fy, flowerR, e.rot + j[2] + rw + (tl ? tl[0] * 0.22 : 0), e, a, tl, flowerType, colCtx, st.flowerAnim);
        B.setAlpha(1.0);
      }
    }
  }

  render(B, now, st, flowerType) {
    const S = st.S;
    const L = st.letters;
    const sp = st.speed || 1;
    this._now = now;
    if (st.face) this.perch.length = 0;

    if (st.face) {
      for (const l of L) {
        let tx = 0;
        let ty = 0;
        if (!l.dead && l.ch !== ' ' && this.mx != null) {
          const dx = this.mx - l.x;
          const dy = this.my - (l.y - S * 0.6);
          const d = Math.hypot(dx, dy);
          const reach = Math.max(260, S * 3.2);
          if (d < reach && d > 1) {
            const w = 1 - d / reach;
            const s = w * w * (3 - 2 * w);
            tx = (dx / d) * s;
            ty = (dy / d) * s;
          }
        }
        const c = l.lean || (l.lean = [0, 0]);
        c[0] += (tx - c[0]) * 0.07;
        c[1] += (ty - c[1]) * 0.07;
      }
    }

    const jitterActive = st.jitterMode && st.jitterMode !== 'off';
    const f = (st.boil || jitterActive) ? now : 0;
    const amp = jitterActive ? Math.max(0.8, S * 0.012) : (st.boil ? Math.max(0.8, S * 0.01) : 0);

    // O(N) map of next living letter (reused per frame to avoid allocations)
    const nextLivingMap = this._nextLivingMap || (this._nextLivingMap = new Map());
    nextLivingMap.clear();
    let prevLiving = null;
    for (let i = L.length - 1; i >= 0; i--) {
      const l = L[i];
      if (!l.dead) {
        nextLivingMap.set(l, prevLiving);
        prevLiving = l;
      }
    }

    const drawLayer = (layer) => {
      for (let li = 0; li < L.length; li++) {
        const l = L[li];
        if (l.ch === ' ' || !l.els) continue;
        const age = (now - l.birth) * sp;
        const kk = l.dead ? 1 - eo((now - l.dead) / st.wither) : 1;
        const els = l.els;
        for (let i = 0; i < els.length; i++) {
          const e = els[i];
          if (e.t === 'stem') this.drawStem(B, e, l, age, kk, st, f, amp, layer);
          else if (e.layer === layer) this.drawEl(B, e, l, age, kk, st, f, amp, flowerType);
        }
        const endEls = l.endEls;
        if (endEls) {
          for (let i = 0; i < endEls.length; i++) {
            const e = endEls[i];
            if (e.t === 'stem') this.drawStem(B, e, l, age, kk, st, f, amp, layer);
            else if (e.layer === layer) this.drawEl(B, e, l, age, kk, st, f, amp, flowerType);
          }
        }
        if (l.tend) {
          const nx = nextLivingMap.get(l);
          if (l.dead || !nx || nx.ch === ' ') {
            let fr = eo(((now - l.tb) * sp - 150) / 450);
            if (l.cut != null) fr *= 1 - eo(((now - l.cut) * sp) / 150) * Math.min(0.85, st.recoil / (0.6 * S));
            for (let i = 0; i < l.tend.length; i++) {
              this.drawStem(B, l.tend[i], l, age, kk, st, f, amp, layer, fr * kk);
            }
          }
        }
      }
    };

    drawLayer(0);
    B.setAlpha(1.0);
    B.setBlendMode('source-over');
    for (const l of L) {
      if (l.ch !== ' ' && (st.textAll || !l.dead)) B.text(l.ch, l.x, l.y, S, st.C.text);
    }
    drawLayer(1);
    B.setAlpha(1.0);
    B.setBlendMode('source-over');
  }

  paintBackdrop(g, W, H, palObj, letters, Sd, now, dt) {
    g.fillStyle = palObj.bg;
    g.fillRect(0, 0, W, H);

    if (!palObj.isDarkBg) return;

    const activeLetters = (letters || []).filter((l) => !l.dead && l.ch !== ' ');
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

    if (activeLetters.length > 0) {
      for (const l of activeLetters) {
        const lx = l.x != null ? l.x : (l.tx != null ? l.tx : W / 2);
        const ly = l.y != null ? l.y : (l.ty != null ? l.ty : H / 2);
        const halfW = (l.tw || Sd * 0.5) * 0.6;
        minX = Math.min(minX, lx - halfW);
        maxX = Math.max(maxX, lx + halfW);
        minY = Math.min(minY, ly - Sd * 0.85);
        maxY = Math.max(maxY, ly + Sd * 0.25);
      }
    } else {
      minX = W * 0.35;
      maxX = W * 0.65;
      minY = H * 0.4;
      maxY = H * 0.6;
    }

    const targetCx = (minX + maxX) / 2;
    const targetCy = (minY + maxY) / 2;
    const textW = Math.max(100, maxX - minX);
    const textH = Math.max(80, maxY - minY);

    if (this.vignetteCx == null || !dt) {
      this.vignetteCx = targetCx;
      this.vignetteCy = targetCy;
      this.vignetteW = textW;
      this.vignetteH = textH;
    } else {
      const k = 1 - Math.exp(-dt / 120);
      this.vignetteCx += (targetCx - this.vignetteCx) * k;
      this.vignetteCy += (targetCy - this.vignetteCy) * k;
      this.vignetteW += (textW - this.vignetteW) * k;
      this.vignetteH += (textH - this.vignetteH) * k;
    }

    const cx = this.vignetteCx;
    const cy = this.vignetteCy;
    const bw = this.vignetteW;
    const bh = this.vignetteH;
    const cornerDist = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
    const clusterR = Math.max(bw * 0.65, bh * 1.0, Sd * 1.8, 160);
    const maxRadius = Math.max(clusterR * 2.3, cornerDist * 0.85);
    const pulse = now ? Math.sin(now * 0.0012) * 8 : 0;
    const rOuter = maxRadius + pulse;
    const aspect = Math.min(1.45, Math.max(1.08, (bw + 60) / (bh + 60)));

    g.save();
    g.translate(cx, cy);
    g.scale(aspect, 1.0);

    const grad = g.createRadialGradient(0, 0, 0, 0, 0, rOuter / aspect);
    const vc = palObj.vignetteColors || (palObj.bg === '#000000'
      ? ['#1c1f26', '#181a22', '#13151b', '#0c0d12', '#050608', '#000000']
      : [shadeColor(palObj.bg, 1.45), shadeColor(palObj.bg, 1.25), shadeColor(palObj.bg, 1.08), palObj.bg]);
    if (vc.length === 6) {
      grad.addColorStop(0.00, vc[0]);
      grad.addColorStop(0.16, vc[1]);
      grad.addColorStop(0.32, vc[2]);
      grad.addColorStop(0.52, vc[3]);
      grad.addColorStop(0.74, vc[4]);
      grad.addColorStop(1.00, vc[5]);
    } else {
      grad.addColorStop(0.00, vc[0]);
      grad.addColorStop(0.25, vc[1]);
      grad.addColorStop(0.60, vc[2]);
      grad.addColorStop(1.00, vc[3]);
    }

    g.fillStyle = grad;
    // Fill only the visible viewport bounds in local coordinates (drastic fill-rate speedup)
    const vLeft = -cx / aspect;
    const vRight = (W - cx) / aspect;
    const vTop = -cy;
    const vBottom = H - cy;
    g.fillRect(vLeft, vTop, vRight - vLeft, vBottom - vTop);
    g.restore();
  }

  paintTypeMode(g, W, H, dpr, paletteIndex, flowerType, caretVisible = true) {
    const now = performance.now();
    const dt = Math.min(64, now - (this.lt || now));
    this.lt = now;

    const k = 1 - Math.exp(-dt / 80);
    this.Sd += (this.St - this.Sd) * k;
    this.cx += (this.ctx_ - this.cx) * k;
    this.cy += (this.cty - this.cy) * k;
    for (const l of this.letters) {
      if (!l.dead && l.tx != null) {
        if (l.x == null || !isFinite(l.x)) {
          l.x = l.tx;
          l.y = l.ty;
        } else {
          l.x += (l.tx - l.x) * k;
          l.y += (l.ty - l.y) * k;
        }
      }
    }
    this.letters = this.letters.filter((l) => !(l.dead && now - l.dead > 300));

    if (this.settings.butterflies) {
      if (this.nextFly == null) this.nextFly = now + 4000 + Math.random() * 4000;
      if (now > this.nextFly) {
        this.nextFly = now + CFG.flyEvery * (0.6 + Math.random() * 0.8);
        const free = this.perch.filter((p) => !this.flies.some((f) => f.pid === p.id));
        if (!document.hidden && this.flies.length < 3 && free.length) {
          const p = free[Math.floor(Math.random() * free.length)];
          this.spawnFly(p.x, p.y, W, H);
        }
      }
    }

    this.currentDpr = dpr;
    const palObj = this.getPalette(paletteIndex);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.paintBackdrop(g, W, H, palObj, this.letters, this.Sd, now, dt);

    const B = createCanvasBackend(g, this.shadowSprite, this.getFontFamily());
    const st = {
      letters: this.letters,
      S: this.Sd,
      C: palObj.C,
      depthC: palObj.depthC,
      isLightText: palObj.isLightText,
      isDarkBg: palObj.isDarkBg,
      stemBlendMode: palObj.stemBlendMode,
      boil: this.settings.boil,
      jitterMode: this.settings.jitterMode,
      recoil: this.settings.recoil,
      flowerAnim: this.settings.flowerAnim,
      speed: 1,
      wither: 260,
      face: true,
    };

    this.render(B, now, st, flowerType);
    if (this.settings.butterflies) {
      drawButterflies(this, B, now, st.C, W, H);
    }

    // Atmospheric Particle Systems (Petals, Fireflies, Droplets)
    if (this.particles && this.settings.weather !== 'off') {
      this.particles.update(dt, W, H, this.settings.weather);
      this.particles.draw(g, W, H, this.settings.weather, palObj);
    }

    if (this.isAllSelected) {
      const activeLetters = this.letters.filter((l) => !l.dead && l.ch !== ' ');
      if (activeLetters.length > 0) {
        let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
        for (const l of activeLetters) {
          const w = (l.tw || this.Sd * 0.5) / 2 + 15;
          const h = this.Sd * 0.55;
          minX = Math.min(minX, l.x - w);
          maxX = Math.max(maxX, l.x + w);
          minY = Math.min(minY, l.y - h * 1.35);
          maxY = Math.max(maxY, l.y + h * 0.4);
        }
        if (minX < maxX && minY < maxY) {
          const pad = 14;
          const rx = minX - pad;
          const ry = minY - pad;
          const rw = maxX - minX + pad * 2;
          const rh = maxY - minY + pad * 2;
          g.save();
          g.fillStyle = 'rgba(64, 128, 255, 0.2)';
          g.strokeStyle = 'rgba(64, 128, 255, 0.55)';
          g.lineWidth = 1.5;
          g.beginPath();
          if (g.roundRect) g.roundRect(rx, ry, rw, rh, 10);
          else g.rect(rx, ry, rw, rh);
          g.fill();
          g.stroke();
          g.restore();
        }
      }
    }

    if (this.gifts.length) {
      const LIFE = 5000;
      this.gifts = this.gifts.filter((gf) => now - gf.t0 < LIFE);
      for (const gf of this.gifts) {
        const age = now - gf.t0;
        const w = 1 - eo((age - (LIFE - 2200)) / 2200);
        g.globalAlpha = Math.max(0, w);
        const flowerR = this.Sd * 0.24 * (0.65 + 0.35 * w);
        const flowerX = gf.x * W;
        const flowerY = gf.y * H + (1 - w) * this.Sd * 0.3;
        const inDepth = gf.e.inDepth != null ? gf.e.inDepth : true;
        if (inDepth) B.shadow(flowerX, flowerY, flowerR);
        drawFlower(B, flowerX, flowerY, flowerR, gf.rot + (1 - w) * 0.6, gf.e, age, null, flowerType, inDepth ? (st.depthC || st.C) : st.C, st.flowerAnim);
      }
      g.globalAlpha = 1;
    }

    if (caretVisible) {
      const S = this.Sd;
      const on = now - this.lastKey < 500 || Math.floor(now / 530) % 2 === 0;
      const hf = eo((now - this.t0) / 600);
      if (on && hf > 0 && S > 5 && isFinite(this.cx) && isFinite(this.cy)) {
        const h = 0.8 * S * hf;
        const w = Math.max(2, S * 0.03);
        B.rect(this.cx - w / 2, this.cy - h / 2, w, h, st.C.text);
      }
    }
  }

  setCustomPalette(colors) {
    if (!Array.isArray(colors) || colors.length !== 5) return;
    this.customPalette = [...colors];
    delete this.paletteCache.custom;
  }

  getPalette(idx) {
    if (idx !== 'custom' && this.paletteCache[idx]) return this.paletteCache[idx];
    const p =
      idx === 'custom'
        ? ['Custom', ...this.customPalette]
        : (PAL[idx] || PAL[0]);
    const redDepth = shadeColor(p[2], 0.66);
    const lineDepth = shadeColor(p[4], 0.70);
    const blueDepth = shadeColor(p[3], 0.65);
    const isLightText = isLight(p[5]);
    const isDarkBg = !isLight(p[1]);
    const palObj = {
      name: p[0],
      bg: p[1],
      isLightText,
      isDarkBg,
      stemBlendMode: isLightText ? 'overlay' : 'multiply',
      C: { red: p[2], blue: p[3], line: p[4], text: p[5], vein: p[1], isDepth: false },
      depthC: { red: redDepth, blue: blueDepth, line: lineDepth, text: p[5], vein: p[1], isDepth: true },
      vignetteColors: p[1] === '#000000'
        ? ['#1c1f26', '#181a22', '#13151b', '#0c0d12', '#050608', '#000000']
        : [shadeColor(p[1], 1.45), shadeColor(p[1], 1.25), shadeColor(p[1], 1.08), p[1]],
    };
    this.paletteCache[idx] = palObj;
    return palObj;
  }

  paintMark(g, k, pc) {
    paintLogoMark(g, k, pc, this.shadowSprite);
  }

  buildPoster(text, seed, presetId, ratioId) {
    const pr = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
    const rt = RATIOS.find((r) => r.id === ratioId) || RATIOS[0];
    const PW = rt.w;
    const PH = rt.h;
    const cleanText = (text || '').replace(/\r/g, '').slice(0, 40) || ' ';

    this.flowerSeq = 0;
    this.leafSeq = 0;
    const randFn = rng(seed * 7919 + 1);
    const L = [];
    let prev = null;
    let uid = 1;

    for (const ch of cleanText) {
      if (ch === ' ' || ch === '\n') {
        const sp = { ch: ' ', id: 9000 + uid++, els: [], br: ch === '\n' };
        L.push(sp);
        prev = sp;
        continue;
      }
      const same = prev && prev.ch !== ' ';
      const l = {
        ch,
        id: 9000 + uid++,
        ws: same ? prev.ws : Math.floor(randFn() * 1e9),
        wi: same ? prev.wi + 1 : 0,
        prev: same ? prev : null,
      };
      L.push(l);
      prev = l;
    }

    const n = L.length;
    const step = pr.id === 'grow' ? Math.min(110, 3000 / n) : pr.id === 'typed' ? Math.min(85, 3600 / n) : 0;
    const off = pr.id === 'grow' ? 200 : pr.id === 'typed' ? 300 : 0;
    L.forEach((l, i) => { l.b = off + i * step; });
    if (pr.id === 'scatter') {
      const r = rng(seed * 31 + 5);
      L.forEach((l) => { l.b = 150 + r() * 2400; });
    }
    const wd = Math.min(60, 900 / n);
    L.forEach((l, i) => {
      l.d = pr.id === 'scatter' ? 4700 + i * 8 : 4200 + (n - 1 - i) * wd;
      const nx = L[i + 1];
      l.cutRel = null;
      if (pr.id !== 'scatter' && l.ch !== ' ' && nx && nx.ch === ' ') {
        l.cutRel = Math.max(30, nx.b - l.b);
      }
    });

    const res = this.layoutCore(L, PW, PH, false, PH > PW * 1.2, this.settings.fontSizeScale);
    const S = res.S; // Kept exact same font size S as layoutCore determines

    let tx0 = 1e9, tx1 = -1e9, ty0 = 1e9, ty1 = -1e9;
    for (const l of L) {
      if (l.ch !== ' ') {
        tx0 = Math.min(tx0, l.tx - l.tw / 2);
        tx1 = Math.max(tx1, l.tx + l.tw / 2);
        ty0 = Math.min(ty0, l.ty - 0.78 * S);
        ty1 = Math.max(ty1, l.ty + 0.22 * S);
      }
    }
    const bcx = tx0 < tx1 ? (tx0 + tx1) / 2 : PW / 2;
    const bcy = ty0 < ty1 ? (ty0 + ty1) / 2 : PH / 2;
    const dx = isFinite(bcx) ? PW / 2 - bcx : 0;
    const dy = isFinite(bcy) ? PH / 2 - bcy : 0;

    L.forEach((l) => {
      l.tx += dx;
      l.ty += dy;
      l.x = l.tx;
      l.y = l.ty;
    });

    // Dedicated boundary-aware botanical generator for Poster mode
    this.genPosterBotanicals(L, S, PW, PH, randFn, pr, seed);

    return { letters: L, S, T: pr.T, preset: pr.id, PW, PH, seed };
  }

  genPosterBotanicals(L, S, PW, PH, randFn, pr, seed) {
    const margin = Math.max(50, Math.min(64, Math.min(PW, PH) * 0.052));
    const minX = margin;
    const maxX = PW - margin;
    const minY = margin;
    const maxY = PH - margin;

    // Check if Type mode has active matching letters to preserve identical flower pattern & placement
    const typeLiving = this.letters.filter((l) => !l.dead && l.ch !== ' ');
    const posterLiving = L.filter((l) => l.ch !== ' ');
    const matchesTypeGarden =
      typeLiving.length > 0 &&
      typeLiving.length === posterLiving.length &&
      typeLiving.every((tl, i) => tl.ch === posterLiving[i].ch);

    let livingIdx = 0;
    for (const l of L) {
      if (l.ch === ' ') continue;
      if (matchesTypeGarden && typeLiving[livingIdx]) {
        const src = typeLiving[livingIdx];
        l.els = JSON.parse(JSON.stringify(src.els || []));
        l.endEls = src.endEls ? JSON.parse(JSON.stringify(src.endEls)) : null;
        l.tend = src.tend ? JSON.parse(JSON.stringify(src.tend)) : null;
        l.ws = src.ws;
        l.wi = src.wi;
        livingIdx++;
      } else {
        this.gen(l);
      }
    }

    // If word ends without space in standalone poster mode, generate natural terminal bloom
    const livingLetters = L.filter((l) => l.ch !== ' ');
    const lastLetter = livingLetters[livingLetters.length - 1];
    if (!matchesTypeGarden && lastLetter && (!lastLetter.endEls || lastLetter.endEls.length === 0)) {
      this.genEnd(lastLetter, 120);
    }

    // Softly constrain all botanical points and flowers inside the poster canvas frame
    for (const l of L) {
      if (l.ch === ' ' || !l.els) continue;
      const constrainElement = (e) => {
        if (e.t === 'stem' && e.pts) {
          e.pts = e.pts.map((p) => {
            const rawX = l.tx + p[0] * S;
            const rawY = l.ty + p[1] * S;
            const clampedX = Math.max(minX, Math.min(maxX, rawX));
            const clampedY = Math.max(minY, Math.min(maxY, rawY));
            return [(clampedX - l.tx) / S, (clampedY - l.ty) / S];
          });
        } else if (e.t === 'rose' || e.t === 'leaf') {
          const rPx = (e.R || e.L || 0.14) * S;
          const rawX = l.tx + e.x * S;
          const rawY = l.ty + e.y * S;
          const clampedX = Math.max(minX + rPx + 4, Math.min(maxX - rPx - 4, rawX));
          const clampedY = Math.max(minY + rPx + 4, Math.min(maxY - rPx - 4, rawY));
          e.x = (clampedX - l.tx) / S;
          e.y = (clampedY - l.ty) / S;
        }
      };
      l.els.forEach(constrainElement);
      if (l.endEls) l.endEls.forEach(constrainElement);
      if (l.tend) l.tend.forEach(constrainElement);
    }
  }

  buildPosterState(t, P, pc, B) {
    const PW = P.PW;
    const PH = P.PH;
    const tt = ((t % P.T) + P.T) % P.T;
    const L = P.letters;
    const st = {
      letters: L,
      S: P.S,
      C: pc.C,
      depthC: pc.depthC,
      isLightText: pc.isLightText,
      isDarkBg: pc.isDarkBg,
      stemBlendMode: pc.stemBlendMode,
      boil: this.settings.boil,
      jitterMode: this.settings.jitterMode,
      recoil: this.settings.recoil,
      flowerAnim: this.settings.flowerAnim,
      speed: 1,
      wither: 600,
      textAll: true,
    };

    L.forEach((l) => { l.x = l.tx; l.y = l.ty; l.dead = null; });
    const setBirth = (base) => L.forEach((l) => {
      l.birth = base + l.b;
      l.tb = l.birth;
      l.cut = l.cutRel != null ? l.birth + l.cutRel : null;
    });

    if (P.preset === 'breathe') {
      setBirth(-1e5);
      const ph = (tt / P.T) * Math.PI * 2;
      const S = P.S;
      st.warp = (x, y, l) => {
        const h = Math.max(0, (l.y - y) / S);
        const wx = x + Math.sin(ph + l.x * 0.004 + h * 1.1) * S * 0.03 * h;
        const wy = y + Math.cos(ph + x * 0.003) * S * 0.008 * h;
        return [Math.max(16, Math.min(PW - 16, wx)), Math.max(16, Math.min(PH - 16, wy))];
      };
      st.rotw = (e) => Math.sin(ph + e.id * 0.7) * 0.12;
    } else if (P.preset === 'grow' || P.preset === 'scatter') {
      setBirth(0);
      L.forEach((l) => { if (tt >= l.d) l.dead = l.d; });
    } else if (P.preset === 'wind') {
      setBirth(-1e5);
      const S = P.S;
      const u = tt / P.T;
      const front = -0.35 + u * 1.9;
      st.warp = (x, y, l) => {
        const hh = Math.max(0, (l.y - y) / S);
        const d = l.x / PW - front;
        const gg = d < 0 ? Math.exp(d * 2.2) * Math.cos(-d * 9) : Math.exp(-d * d * 30);
        const idle = Math.sin((tt / 1000) * 1.6 + l.x * 0.01) * 0.012;
        const wx = x + (gg * 0.13 + idle) * S * hh * hh * 0.6 + (gg * 0.13 + idle) * S * hh * 0.4;
        const wy = y + Math.abs(gg) * 0.02 * S * hh;
        return [Math.max(16, Math.min(PW - 16, wx)), Math.max(16, Math.min(PH - 16, wy))];
      };
      st.rotw = (e, l) => {
        const wx = l ? l.x + e.x * S : e.x;
        const d = wx / PW - front;
        return (d < 0 ? Math.exp(d * 2.2) * Math.cos(-d * 9) : Math.exp(-d * d * 30)) * 0.35;
      };
    } else if (P.preset === 'reach') {
      setBirth(-1e5);
      const S = P.S;
      const ph = (tt / P.T) * Math.PI * 2;
      const lx = PW / 2 + Math.sin(ph) * PW * 0.4;
      const ly = PH / 2 + Math.sin(ph * 2) * PH * 0.24;
      this._light = [lx, ly];
      st.warp = (x, y, l) => {
        const dx = lx - l.x;
        const dy = ly - (l.y - S * 0.6);
        const d = Math.hypot(dx, dy) || 1;
        const w = Math.max(0, 1 - d / (560 * Math.max(PW, PH) / 1080));
        const s = w * w * (3 - 2 * w);
        const hh = Math.min(2.5, Math.max(0, (l.y - y) / S));
        const f = hh * hh * 0.5 + hh * 0.5;
        const wx = x + (dx / d) * s * S * 0.12 * f;
        const wy = y + (dy / d) * s * S * 0.06 * f;
        return [Math.max(16, Math.min(PW - 16, wx)), Math.max(16, Math.min(PH - 16, wy))];
      };
      st.rotw = (e, l) => {
        const wx = l ? l.x + e.x * S : e.x;
        const wy = l ? l.y + e.y * S : e.y;
        return Math.sin(Math.atan2(ly - wy, lx - wx)) * 0.15;
      };
    } else if (P.preset === 'visit') {
      setBirth(-1e5);
      st.perchOn = true;
      this.perch = [];
      const ph = (tt / P.T) * Math.PI * 2;
      st.warp = (x, y, l) => {
        const hh = Math.max(0, (l.y - y) / P.S);
        const wx = x + Math.sin(ph + l.x * 0.004 + hh) * P.S * 0.015 * hh;
        return [Math.max(16, Math.min(PW - 16, wx)), y];
      };
    } else {
      if (tt >= 4400) return { tt, st, skip: true };
      setBirth(0);
      st.letters = L.filter((l) => tt >= l.birth);
      st.textAll = false;
    }

    return { tt, st, skip: false, B };
  }

  stepPosterAtmosphere(dt, P) {
    if (!this.particles || !P || this.settings.weather === 'off') return;
    this.particles.update(dt, P.PW, P.PH, this.settings.weather);
  }

  posterDraw(g, t, P, paletteIndex, flowerType, customParticles = null, simTimeSec = null, resolutionScale = 1) {
    if (!P) return;
    const PW = P.PW;
    const PH = P.PH;
    const sc = Math.max(0.25, Math.min(4, Number(resolutionScale) || 1));
    const pc = this.getPalette(paletteIndex);
    g.setTransform(sc, 0, 0, sc, 0, 0);

    g.save();
    g.beginPath();
    g.rect(0, 0, PW, PH);
    g.clip();

    this.paintBackdrop(g, PW, PH, pc, P.letters, P.S, t, 0);

    this.currentDpr = sc;
    const B = createCanvasBackend(g, this.shadowSprite, this.getFontFamily());
    const { tt, st, skip } = this.buildPosterState(t, P, pc, B);
    if (skip) {
      g.restore();
      return;
    }

    this.render(B, tt, st, flowerType);

    if (P.preset === 'reach' && this._light) {
      const [lx, ly] = this._light;
      const r = P.S * 0.09;
      const pts = [];
      for (let k = 0; k < 20; k++) {
        const a = (k / 20) * Math.PI * 2;
        pts.push([lx + Math.cos(a) * r, ly + Math.sin(a) * r]);
      }
      B.fill(pts, st.C.line);
    }
    if (P.preset === 'visit') drawPosterButterfly(this.perch, B, tt, P, st.C);
    if (P.preset === 'typed') {
      const born = st.letters;
      const last = born[born.length - 1];
      const S = P.S;
      if (Math.floor(tt / 400) % 2 === 0 || (last && tt - last.birth < 300)) {
        const x = last ? last.tx + last.tw / 2 + 0.07 * S : PW / 2;
        const y = last ? last.ty - 0.33 * S : PH / 2;
        const w = Math.max(2, S * 0.03);
        const h = 0.8 * S;
        B.rect(x - w / 2, y - h / 2, w, h, st.C.text);
      }
    }

    const particles = customParticles || this.particles;
    if (particles && this.settings.weather !== 'off') {
      particles.draw(g, PW, PH, this.settings.weather, pc, simTimeSec);
    }

    g.restore();
  }

  savePNG(canvas, filename = 'garden.png') {
    saveCanvasPNG(canvas, filename);
  }

  saveSVG(W, H, paletteIndex, flowerType, filename = 'garden.svg') {
    const pc = this.getPalette(paletteIndex);
    const st = {
      letters: this.letters,
      S: this.Sd,
      C: pc.C,
      depthC: pc.depthC,
      isLightText: pc.isLightText,
      isDarkBg: pc.isDarkBg,
      stemBlendMode: pc.stemBlendMode,
      boil: false,
      recoil: this.settings.recoil,
      speed: 1,
      wither: 260,
      face: false,
    };
    return exportSVGDocument({
      width: W,
      height: H,
      palette: pc,
      letters: this.letters,
      filename,
      fontId: this.settings.fontFamily,
      renderToBackend: (B) => this.render(B, performance.now(), st, flowerType),
    });
  }

  savePosterSVG(P, t, paletteIndex, flowerType, filename = 'poster.svg', scale = 1) {
    if (!P) return;
    const pc = this.getPalette(paletteIndex);
    const sc = Math.max(0.25, Math.min(4, Number(scale) || 1));
    return exportSVGDocument({
      width: P.PW,
      height: P.PH,
      outputWidth: Math.round(P.PW * sc),
      outputHeight: Math.round(P.PH * sc),
      palette: pc,
      letters: P.letters,
      filename,
      fontId: this.settings.fontFamily,
      renderToBackend: (B) => {
        const { tt, st, skip } = this.buildPosterState(t, P, pc, B);
        if (!skip) {
          st.boil = false;
          this.render(B, tt, st, flowerType);
          if (this.particles && this.settings.weather !== 'off') {
            this.particles.drawVector(B, this.settings.weather, pc);
          }
        }
      },
    });
  }

  async exportGif(P, paletteIndex, flowerType, onProgress, signal, fps = 20, scale = 1) {
    return exportGifLoop(this, P, paletteIndex, flowerType, onProgress, signal, fps, scale);
  }

  async exportFrames(P, paletteIndex, flowerType, onProgress, signal, fps = 30, scale = 1) {
    return exportPngFramesZip(this, P, paletteIndex, flowerType, onProgress, signal, fps, scale);
  }

  async exportVideo(P, paletteIndex, flowerType, onProgress, signal, fps = 30, scale = 1) {
    return exportVideoLoop(this, P, paletteIndex, flowerType, onProgress, signal, fps, scale);
  }
}
