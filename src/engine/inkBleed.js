import { shadeColor, isLowSpecDevice } from './utils.js';

/** Cap ink-bleed overlay internal resolution on low-spec/mobile devices (soft shader edge stays visually identical). */
export function getPreferredInkScale(dpr = 1, cores, memory, isMobile = false) {
  const safeDpr = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  if (isMobile || isLowSpecDevice(cores, memory)) return 1;
  return Math.min(safeDpr, 1.5);
}

export const NOISE_SIZE = 256;
export const NOISE_CELLS = 32;

export const INK_SPREAD = {
  duration: 1.35,
  growth: 0.7,
  cleanupFrom: 0.45,
  cleanupReach: 0.4,
  cleanupPow: 2,
  fadeOut: 0.14,
  cssFadeMs: 360,
  tendril: 1.0,
  noiseScale: 1.0,
  softness: 1.4,
  drift: 1.0,
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildNoiseChannel(rand) {
  const gx = new Float32Array(NOISE_CELLS * NOISE_CELLS);
  const gy = new Float32Array(NOISE_CELLS * NOISE_CELLS);
  for (let i = 0; i < gx.length; i++) {
    const a = rand() * Math.PI * 2;
    gx[i] = Math.cos(a);
    gy[i] = Math.sin(a);
  }
  const texelsPerCell = NOISE_SIZE / NOISE_CELLS;
  const out = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const at = (cx, cy) =>
    ((cy + NOISE_CELLS) % NOISE_CELLS) * NOISE_CELLS + ((cx + NOISE_CELLS) % NOISE_CELLS);

  for (let y = 0; y < NOISE_SIZE; y++) {
    const py = (y + 0.5) / texelsPerCell;
    const cy = Math.floor(py);
    const v = fade(py - cy);
    for (let x = 0; x < NOISE_SIZE; x++) {
      const px = (x + 0.5) / texelsPerCell;
      const cx = Math.floor(px);
      const u = fade(px - cx);
      const fx = px - cx;
      const fy = py - cy;
      const i00 = at(cx, cy);
      const i10 = at(cx + 1, cy);
      const i01 = at(cx, cy + 1);
      const i11 = at(cx + 1, cy + 1);
      const n00 = gx[i00] * fx + gy[i00] * fy;
      const n10 = gx[i10] * (fx - 1) + gy[i10] * fy;
      const n01 = gx[i01] * fx + gy[i01] * (fy - 1);
      const n11 = gx[i11] * (fx - 1) + gy[i11] * (fy - 1);
      const nx0 = n00 + (n10 - n00) * u;
      const nx1 = n01 + (n11 - n01) * u;
      out[y * NOISE_SIZE + x] = Math.max(-1, Math.min(1, (nx0 + (nx1 - nx0) * v) * 1.45));
    }
  }
  return out;
}

let cachedNoiseData = null;

/** Generate precomputed 256x256 tileable 4-channel Perlin noise RGBA8 byte array (cached singleton). */
export function generateTileableNoiseData() {
  if (cachedNoiseData) return cachedNoiseData;
  const rand = mulberry32(0x1b1eed);
  const channels = [
    buildNoiseChannel(rand),
    buildNoiseChannel(rand),
    buildNoiseChannel(rand),
    buildNoiseChannel(rand),
  ];
  const data = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i++) {
    for (let c = 0; c < 4; c++) {
      data[i * 4 + c] = Math.round((channels[c][i] * 0.5 + 0.5) * 255);
    }
  }
  cachedNoiseData = data;
  return data;
}

function hexToRgb01(hex) {
  if (!hex || typeof hex !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hex)) {
    return [0.02, 0.03, 0.06];
  }
  return [
    parseInt(hex.slice(1, 3), 16) / 255,
    parseInt(hex.slice(3, 5), 16) / 255,
    parseInt(hex.slice(5, 7), 16) / 255,
  ];
}

/**
 * Derive a pooled pigment rim color for the advancing ink frontier from the target palette.
 * Dark themes pool dense tinted ink; light themes pool bright bleach/parchment edge.
 */
export function computeInkRimColor(palObj) {
  if (!palObj || !palObj.bg) return [0.02, 0.02, 0.04];
  const bgRgb = hexToRgb01(palObj.bg);
  const stemRgb = hexToRgb01((palObj.C && palObj.C.blue) || palObj.bg);
  const flowerRgb = hexToRgb01((palObj.C && palObj.C.red) || palObj.bg);

  if (palObj.isDarkBg) {
    const deepBg = hexToRgb01(shadeColor(palObj.bg, 0.55));
    return [
      Math.min(1, deepBg[0] * 0.72 + stemRgb[0] * 0.18 + flowerRgb[0] * 0.10),
      Math.min(1, deepBg[1] * 0.72 + stemRgb[1] * 0.18 + flowerRgb[1] * 0.10),
      Math.min(1, deepBg[2] * 0.72 + stemRgb[2] * 0.18 + flowerRgb[2] * 0.10),
    ];
  }

  return [
    Math.min(1, bgRgb[0] * 0.45 + 0.55),
    Math.min(1, bgRgb[1] * 0.45 + 0.55),
    Math.min(1, bgRgb[2] * 0.45 + 0.55),
  ];
}

const FULLSCREEN_VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

const INK_FRAG = `#version 300 es
precision mediump float;
precision highp int;

uniform sampler2D uFrom;
uniform sampler2D uTo;
uniform sampler2D uNoise;
uniform float uFromFlipY;
uniform float uCompositeMode;
uniform highp float uCanvasScale;
uniform highp vec2 uRes;

uniform highp vec2 uCenter;
uniform highp float uRadius;
uniform highp float uCleanup;
uniform highp float uTime;
uniform highp float uRef;
uniform highp vec2 uSeed;
uniform mat2 uSeedRot;

uniform float uTendril;
uniform float uNoiseScale;
uniform float uSoftness;
uniform float uDrift;
uniform vec3 uRimColor;

out vec4 outColor;

const float A_LOBE = 0.22;
const float A_BLOB = 0.20;
const float A_SUM = A_LOBE + A_BLOB;
const float TENDRIL_REACH = 0.24;
const float FIBRE_PX = 1.8;
const float THIN_MAX_PX = 26.0;
const float SPECK_PX = 18.0;
const float HAZE_PX = 16.0;
const float INV_CELLS = 1.0 / ${NOISE_CELLS.toFixed(1)};

float gnoise(highp vec2 p) {
  return textureLod(uNoise, p * INV_CELLS, 0.0).r * 2.0 - 1.0;
}

float gnoise2(highp vec2 p) {
  return textureLod(uNoise, p * INV_CELLS, 0.0).g * 2.0 - 1.0;
}

const mat2 OCT = mat2(0.8, 0.6, -0.6, 0.8) * 2.03;

float fbm3(highp vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { s += a * gnoise(p); p = OCT * p + 17.13; a *= 0.5; }
  return s / 0.875;
}

float fbm4(highp vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * gnoise(p); p = OCT * p + 17.13; a *= 0.5; }
  return s / 0.9375;
}

float fbm5(highp vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += a * gnoise(p); p = OCT * p + 17.13; a *= 0.5; }
  return s / 0.96875;
}

vec3 sampleTex(sampler2D tex, float flipY, highp vec2 uvTopLeft) {
  highp vec2 uv = flipY > 0.5 ? vec2(uvTopLeft.x, 1.0 - uvTopLeft.y) : uvTopLeft;
  return texture(tex, clamp(uv, vec2(0.001), vec2(0.999))).rgb;
}

void main() {
  highp vec2 devPx = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  highp vec2 uvTopLeft = devPx / max(uRes, vec2(1.0));
  highp vec2 css = devPx / max(uCanvasScale, 0.1);
  highp vec2 rel = css - uCenter;
  highp float d = length(rel);
  highp float R = uRadius;
  highp float cleanup = uCleanup;

  highp float inner = R * (1.0 - A_SUM) + cleanup - FIBRE_PX - THIN_MAX_PX - uSoftness * 2.0;
  highp float outer = R * (1.0 + A_SUM) * (1.0 + TENDRIL_REACH * uTendril) + cleanup + FIBRE_PX + SPECK_PX + uSoftness * 2.0;

  if (d < inner) {
    if (uCompositeMode > 0.5) {
      outColor = vec4(sampleTex(uTo, 0.0, uvTopLeft), 1.0);
    } else {
      outColor = vec4(0.0, 0.0, 0.0, 0.0);
    }
    return;
  }

  if (d > outer) {
    outColor = vec4(sampleTex(uFrom, uFromFlipY, uvTopLeft), 1.0);
    return;
  }

  highp float t = uTime * uDrift;
  highp vec2 p = rel / max(uRef, 1.0);
  highp vec2 dir = uSeedRot * (rel / max(d, 1e-3));
  float ns = uNoiseScale;

  highp vec2 q = p * (2.4 * ns) + uSeed;
  vec2 w = vec2(
    fbm3(q + vec2(0.0, 0.31 * t)),
    fbm3(q + vec2(5.2, 1.3) - vec2(0.27 * t, 0.0))
  );

  float blob = fbm5(q + 2.3 * w + vec2(0.12 * t, -0.08 * t));
  highp vec2 lq = dir * 0.9 + uSeed.yx * 0.37 + vec2(0.06 * t);
  float lobes = gnoise(lq) * 0.75 + gnoise(lq * 2.1 + 9.1) * 0.25;
  float reach = clamp(1.0 + A_LOBE * 1.6 * lobes + A_BLOB * 1.5 * blob, 1.0 - A_SUM, 1.0 + A_SUM);
  highp float f = d - R * reach;

  float gate = smoothstep(-0.35, 0.4, fbm3(dir * 1.6 + uSeed * 0.61 + 3.7));
  highp vec2 tq = dir * (2.2 * ns) + (d / max(uRef, 1.0)) * vec2(2.6, -1.9) * ns + 1.2 * w + uSeed * 1.7 + vec2(0.0, 0.18 * t);
  float n = fbm4(tq);
  highp float ridgePx = abs(n) * max(d, 24.0) / (4.0 * ns);
  float lenN = gnoise(dir * 3.1 + uSeed * 0.43 + vec2(0.1 * t)) * 0.5 + 0.5;
  highp float L = uTendril * TENDRIL_REACH * R * gate * (0.35 + 0.65 * lenN);
  float along = clamp(f / max(L, 1.0), 0.0, 1.0);
  float width = clamp(R * 0.022, 1.5, 9.0) * (1.0 - along * along) * gate;
  highp float ft = max(f - L, ridgePx - width);
  float k = 6.0;
  float hh = clamp(0.5 + 0.5 * (ft - f) / k, 0.0, 1.0);
  f = mix(ft, f, hh) - k * hh * (1.0 - hh);

  highp vec2 fq = css * 0.34 + uSeed * 13.0;
  float fibre = gnoise2(fq) * 0.65 + gnoise2(OCT * fq + 5.3) * 0.35;
  f += fibre * FIBRE_PX;
  f -= cleanup;

  float soft = max(uSoftness, 0.6);
  float inked = 1.0 - smoothstep(-soft, soft, f);

  float thinW = mix(3.0, THIN_MAX_PX, clamp(blob * 0.8 + 0.3, 0.0, 1.0));
  float density = mix(0.6, 1.0, smoothstep(0.0, thinW, -f));
  float cov = inked * density;

  float hazeW = mix(4.0, HAZE_PX, clamp(0.5 + 0.5 * blob, 0.0, 1.0));
  float haze = (1.0 - smoothstep(0.0, hazeW, f)) * smoothstep(-0.3, 0.6, 0.35 * fibre + w.x);
  cov = max(cov, haze * 0.24 * step(0.0, f));

  float ahead = clamp(f / SPECK_PX, 0.0, 1.0);
  if (f > 0.0 && ahead < 1.0) {
    float sn = gnoise2(css * 0.55 + uSeed * 7.0 + 41.0) * 0.5 + 0.5;
    float th = mix(0.80, 0.96, ahead);
    cov = max(cov, smoothstep(th, th + 0.04, sn) * 0.75 * (1.0 - ahead));
  }

  float rimX = (f + soft * 1.1) / (soft * 1.4 + 1.2);
  float rim = exp(-rimX * rimX) * inked;
  float rimW = rim * 0.48;
  vec3 from = sampleTex(uFrom, uFromFlipY, uvTopLeft);

  if (uCompositeMode > 0.5) {
    vec3 to = sampleTex(uTo, 0.0, uvTopLeft);
    vec3 col = mix(from, to, cov);
    col = mix(col, uRimColor, rimW);
    outColor = vec4(col, 1.0);
  } else {
    float passThrough = clamp((1.0 - rimW) * cov, 0.0, 1.0);
    float outA = 1.0 - passThrough;
    vec3 premRGB = max(vec3(0.0), (1.0 - rimW) * (1.0 - cov) * from + rimW * uRimColor);
    outColor = vec4(premRGB, outA);
  }
}
`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  if (!s) throw new Error('createShader failed');
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
    const log = gl.getShaderInfoLog(s) || '';
    gl.deleteShader(s);
    throw new Error(`Shader compile error: ${log}`);
  }
  return s;
}

function createProgram(gl, vert, frag) {
  const program = gl.createProgram();
  if (!program) throw new Error('createProgram failed');
  const vs = compileShader(gl, gl.VERTEX_SHADER, vert);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, frag);
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    const log = gl.getProgramInfoLog(program) || '';
    gl.deleteProgram(program);
    throw new Error(`Program link error: ${log}`);
  }
  const cache = new Map();
  return {
    program,
    uniform(name) {
      if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name));
      return cache.get(name);
    },
  };
}

/** WebGL2 live-canvas ink bleed controller with reduced-motion and fallback support. */
export class InkBleedController {
  constructor(overlayCanvas) {
    this.canvas = overlayCanvas;
    this.gl = null;
    this.program = null;
    this.vao = null;
    this.noiseTex = null;
    this.fromTex = null;
    this.toTex = null;
    this.fromSize = { w: 0, h: 0 };
    this.toSize = { w: 0, h: 0 };
    this.seedRot = new Float32Array(4);
    this.fallbackCanvas = null;
    this.composites = [];
    this.activeComposite = -1;
    this.lost = false;
    this.canvasScale = 1;
    this.cssW = 1;
    this.cssH = 1;

    this.activeFrame = null;
    this.rafId = null;
    this.fadeStart = 0;

    this.initWebGL();
  }

  initWebGL() {
    if (!this.canvas || typeof window === 'undefined') return;
    let gl = null;
    try {
      gl = this.canvas.getContext('webgl2', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: false,
        powerPreference: 'default',
      });
    } catch {
      gl = null;
    }
    if (!gl) return;

    try {
      this.gl = gl;
      this.program = createProgram(gl, FULLSCREEN_VERT, INK_FRAG);
      this.vao = gl.createVertexArray();
      this.noiseTex = this.createTexture(gl.REPEAT);
      gl.bindTexture(gl.TEXTURE_2D, this.noiseTex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA8,
        NOISE_SIZE,
        NOISE_SIZE,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        generateTileableNoiseData()
      );
      this.fromTex = this.createTexture(gl.CLAMP_TO_EDGE);
      this.toTex = this.createTexture(gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);

      this.onContextLost = (e) => {
        e.preventDefault();
        this.lost = true;
        this.cancel();
      };
      this.onContextRestored = () => {
        this.lost = false;
        this.composites = [];
        this.activeComposite = -1;
        this.fromSize.w = 0;
        this.fromSize.h = 0;
        this.toSize.w = 0;
        this.toSize.h = 0;
        this.initWebGL();
      };
      this.canvas.addEventListener('webglcontextlost', this.onContextLost);
      this.canvas.addEventListener('webglcontextrestored', this.onContextRestored);
    } catch (err) {
      console.error('[ink] WebGL2 init failed, using fallback:', err);
      this.gl = null;
    }
  }

  createTexture(wrapMode) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapMode);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapMode);
    return tex;
  }

  ensureComposite(index) {
    const gl = this.gl;
    const w = this.canvas.width;
    const h = this.canvas.height;
    let c = this.composites[index];
    if (!c) {
      const fb = gl.createFramebuffer();
      c = { texture: this.createTexture(gl.CLAMP_TO_EDGE), framebuffer: fb, width: 0, height: 0 };
      this.composites[index] = c;
    }
    if (c.width !== w || c.height !== h) {
      gl.bindTexture(gl.TEXTURE_2D, c.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, c.framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c.texture, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      c.width = w;
      c.height = h;
    }
    return c;
  }

  releaseComposites() {
    if (!this.gl || !this.composites || this.composites.length === 0) return;
    try {
      const gl = this.gl;
      for (const c of this.composites) {
        if (c.texture) gl.deleteTexture(c.texture);
        if (c.framebuffer) gl.deleteFramebuffer(c.framebuffer);
      }
    } catch {
      // Ignore GL teardown errors on context loss
    }
    this.composites = [];
    this.activeComposite = -1;
  }

  uploadCanvasTexture(tex, sizeTracker, sourceCanvas) {
    const gl = this.gl;
    const sw = sourceCanvas.width;
    const sh = sourceCanvas.height;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (sizeTracker.w === sw && sizeTracker.h === sh) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
      sizeTracker.w = sw;
      sizeTracker.h = sh;
    }
  }

  resize() {
    if (!this.canvas || typeof window === 'undefined') return null;
    const rect = this.canvas.getBoundingClientRect();
    const cssW = rect.width > 0 ? rect.width : window.innerWidth || 1200;
    const cssH = rect.height > 0 ? rect.height : window.innerHeight || 800;
    const isMobile =
      cssW <= 820 ||
      (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
    const scale = getPreferredInkScale(window.devicePixelRatio || 1, undefined, undefined, isMobile);
    const w = Math.max(1, Math.round(cssW * scale));
    const h = Math.max(1, Math.round(cssH * scale));
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    this.cssW = cssW;
    this.cssH = cssH;
    this.canvasScale = cssW > 0 ? w / cssW : scale;
    return rect;
  }

  prefersReducedMotion() {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  /**
   * Capture `sourceCanvas` right before switching palette and spread organic ink from `origin`.
   */
  trigger(sourceCanvas, nextPalette, origin) {
    if (!this.canvas || !sourceCanvas) return;
    if (this.prefersReducedMotion()) {
      this.cancel();
      return;
    }

    // Ensure the overlay is laid out before measuring bounds once for origin coordinates.
    this.canvas.style.transition = 'none';
    this.canvas.style.display = 'block';
    const rect = this.resize() || { left: 0, top: 0 };
    const localPoint = origin
      ? { x: origin.x - rect.left, y: origin.y - rect.top }
      : { x: this.cssW / 2, y: this.cssH / 2 };

    const clampedPoint = {
      x: Math.max(0, Math.min(this.cssW, localPoint.x)),
      y: Math.max(0, Math.min(this.cssH, localPoint.y)),
    };

    const canWebGL =
      this.gl &&
      !this.lost &&
      sourceCanvas.width > 0 &&
      sourceCanvas.height > 0;

    if (!canWebGL) {
      this.runFallback(sourceCanvas);
      return;
    }

    const gl = this.gl;
    let useComposite = false;

    if (this.activeFrame && this.fadeStart === 0) {
      // Interrupted mid-spread: bake current mid-spread state into an offscreen FBO.
      try {
        this.uploadCanvasTexture(this.toTex, this.toSize, sourceCanvas);

        const nextIdx = this.activeComposite === 0 ? 1 : 0;
        const target = this.ensureComposite(nextIdx);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
        this.renderCurrentFrame(performance.now(), true);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        this.activeComposite = nextIdx;
        useComposite = true;
      } catch {
        useComposite = false;
      }
    }

    if (!useComposite) {
      try {
        this.uploadCanvasTexture(this.fromTex, this.fromSize, sourceCanvas);
      } catch {
        this.runFallback(sourceCanvas);
        return;
      }
    }

    const maxDist =
      Math.max(
        Math.hypot(clampedPoint.x, clampedPoint.y),
        Math.hypot(this.cssW - clampedPoint.x, clampedPoint.y),
        Math.hypot(clampedPoint.x, this.cssH - clampedPoint.y),
        Math.hypot(this.cssW - clampedPoint.x, this.cssH - clampedPoint.y)
      ) + 4;

    const angle = Math.random() * Math.PI * 2;
    this.activeFrame = {
      fromFlipY: useComposite ? 1 : 0,
      fromTexture: useComposite ? this.composites[this.activeComposite].texture : this.fromTex,
      center: clampedPoint,
      maxDist,
      startTime: performance.now(),
      seed: {
        x: Math.random() * 64 - 32,
        y: Math.random() * 64 - 32,
        cos: Math.cos(angle),
        sin: Math.sin(angle),
      },
      rimColor: computeInkRimColor(nextPalette),
    };
    this.fadeStart = 0;

    this.canvas.style.transition = 'none';
    this.canvas.style.opacity = '1';
    this.canvas.style.display = 'block';

    // Synchronously paint initial frame (100% old canvas) so React theme flip underneath has 0 flicker.
    this.renderCurrentFrame(this.activeFrame.startTime, false);

    if (this.rafId) cancelAnimationFrame(this.rafId);
    const tick = (now) => {
      if (!this.activeFrame) {
        this.rafId = null;
        return;
      }
      if (this.fadeStart > 0) {
        const fadeElapsed = (now - this.fadeStart) / 1000;
        const alpha = Math.max(0, 1 - fadeElapsed / INK_SPREAD.fadeOut);
        this.canvas.style.opacity = String(alpha);
        if (fadeElapsed >= INK_SPREAD.fadeOut) {
          this.hide();
          return;
        }
        this.rafId = requestAnimationFrame(tick);
        return;
      }

      const elapsed = Math.max(0, (now - this.activeFrame.startTime) / 1000);
      this.renderCurrentFrame(now, false);
      if (elapsed >= INK_SPREAD.duration) {
        this.fadeStart = now;
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  renderCurrentFrame(now, compositeMode) {
    if (!this.gl || this.lost || !this.activeFrame) return;
    const gl = this.gl;
    const f = this.activeFrame;
    const timeSec = Math.max(0, (now - f.startTime) / 1000);
    const linear = Math.min(1, timeSec / INK_SPREAD.duration);
    const progress = 1 - Math.pow(1 - linear, 3);
    const ramp = Math.max(0, Math.min(1, (linear - INK_SPREAD.cleanupFrom) / (1 - INK_SPREAD.cleanupFrom)));
    const cleanup =
      Math.pow(ramp, INK_SPREAD.cleanupPow) * f.maxDist * INK_SPREAD.cleanupReach +
      Math.max(0, (linear - 0.97) / 0.03) * f.maxDist;
    const radius = progress * f.maxDist * INK_SPREAD.growth;

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.program.program);
    gl.bindVertexArray(this.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, f.fromTexture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.toTex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.noiseTex);

    const u = (name) => this.program.uniform(name);
    gl.uniform1i(u('uFrom'), 0);
    gl.uniform1i(u('uTo'), 1);
    gl.uniform1i(u('uNoise'), 2);
    gl.uniform1f(u('uFromFlipY'), f.fromFlipY);
    gl.uniform1f(u('uCompositeMode'), compositeMode ? 1 : 0);
    gl.uniform1f(u('uCanvasScale'), this.canvasScale);
    gl.uniform2f(u('uRes'), this.canvas.width, this.canvas.height);
    gl.uniform2f(u('uCenter'), f.center.x, f.center.y);
    gl.uniform1f(u('uRadius'), radius);
    gl.uniform1f(u('uCleanup'), cleanup);
    gl.uniform1f(u('uTime'), timeSec);
    gl.uniform1f(u('uRef'), Math.max(this.cssW, this.cssH));
    gl.uniform2f(u('uSeed'), f.seed.x, f.seed.y);
    this.seedRot[0] = f.seed.cos;
    this.seedRot[1] = f.seed.sin;
    this.seedRot[2] = -f.seed.sin;
    this.seedRot[3] = f.seed.cos;
    gl.uniformMatrix2fv(u('uSeedRot'), false, this.seedRot);
    gl.uniform1f(u('uTendril'), INK_SPREAD.tendril);
    gl.uniform1f(u('uNoiseScale'), INK_SPREAD.noiseScale);
    gl.uniform1f(u('uSoftness'), INK_SPREAD.softness);
    gl.uniform1f(u('uDrift'), INK_SPREAD.drift);
    gl.uniform3fv(u('uRimColor'), f.rimColor);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Lightweight 2D snapshot cross-fade fallback when WebGL2 is unavailable or lost. */
  runFallback(sourceCanvas) {
    this.cancel();
    if (!this.canvas || !sourceCanvas) return;
    if (this.prefersReducedMotion()) return;
    // WebGL-locked canvases return null for getContext('2d'); use a sibling 2D canvas so the cross-fade always works.
    let targetCanvas = this.canvas;
    let ctx = null;
    try {
      ctx = targetCanvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx && typeof document !== 'undefined') {
      if (!this.fallbackCanvas) {
        const fb = document.createElement('canvas');
        fb.className = this.canvas.className;
        fb.setAttribute('aria-hidden', 'true');
        this.canvas.parentNode?.insertBefore(fb, this.canvas.nextSibling);
        this.fallbackCanvas = fb;
      }
      targetCanvas = this.fallbackCanvas;
      targetCanvas.width = this.canvas.width || Math.max(1, sourceCanvas.width);
      targetCanvas.height = this.canvas.height || Math.max(1, sourceCanvas.height);
      ctx = targetCanvas.getContext('2d');
      this.canvas.style.display = 'none';
    }
    if (!ctx) {
      this.hide();
      return;
    }
    targetCanvas.style.transition = 'none';
    targetCanvas.style.opacity = '1';
    targetCanvas.style.display = 'block';
    ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
    try {
      ctx.drawImage(sourceCanvas, 0, 0, targetCanvas.width, targetCanvas.height);
    } catch {
      this.hide();
      return;
    }
    requestAnimationFrame(() => {
      if (!targetCanvas) return;
      targetCanvas.style.transition = `opacity ${INK_SPREAD.cssFadeMs}ms ease-out`;
      targetCanvas.style.opacity = '0';
      this.fallbackTimer = setTimeout(() => this.hide(), INK_SPREAD.cssFadeMs + 40);
    });
  }

  cancel() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.fallbackTimer) {
      clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    this.hide();
  }

  hide() {
    this.activeFrame = null;
    this.fadeStart = 0;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.canvas) {
      this.canvas.style.display = 'none';
      this.canvas.style.opacity = '0';
    }
    if (this.fallbackCanvas) {
      this.fallbackCanvas.style.display = 'none';
      this.fallbackCanvas.style.opacity = '0';
    }
    this.releaseComposites();
  }

  destroy() {
    this.cancel();
    if (this.fallbackCanvas) {
      this.fallbackCanvas.remove?.();
      this.fallbackCanvas = null;
    }
    if (this.gl) {
      try {
        const gl = this.gl;
        if (this.noiseTex) gl.deleteTexture(this.noiseTex);
        if (this.fromTex) gl.deleteTexture(this.fromTex);
        if (this.toTex) gl.deleteTexture(this.toTex);
        this.releaseComposites();
        if (this.vao) gl.deleteVertexArray(this.vao);
        if (this.program?.program) gl.deleteProgram(this.program.program);
      } catch {
        // Ignore GL teardown errors on context loss
      }
    }
    if (this.canvas) {
      if (this.onContextLost) this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
      if (this.onContextRestored) this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    }
    this.gl = null;
    this.canvas = null;
  }
}
