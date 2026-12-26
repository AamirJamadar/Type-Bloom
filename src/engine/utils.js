import { FONT } from './constants.js';

/** Adjust hex color brightness by a multiplicative factor. */
export function shadeColor(hex, factor = 0.68) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#') || hex.length !== 7) return hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(1, 3), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(3, 5), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(5, 7), 16) * factor)));
  return '#' + r.toString(16).padStart(2, '0') + g.toString(16).padStart(2, '0') + b.toString(16).padStart(2, '0');
}

/** Return true if the given #RRGGBB hex color has perceptual luminance > 128. */
export function isLight(hex) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#') || hex.length !== 7) return true;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) > 128;
}

/** Detect low-spec devices (<=4 CPU cores or <=4 GB RAM) from browser hints. */
export function isLowSpecDevice(cores, memory) {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const c = cores !== undefined ? cores : nav?.hardwareConcurrency;
  const m = memory !== undefined ? memory : nav?.deviceMemory;
  return (
    (Number.isFinite(c) && c > 0 && c <= 4) ||
    (Number.isFinite(m) && m > 0 && m <= 4)
  );
}

/** Cap internal canvas DPR on low-spec devices to keep animations smooth without lowering visual design. */
export function getPreferredRenderScale(dpr = 1, cores, memory) {
  const safeDpr = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  return Math.min(safeDpr, isLowSpecDevice(cores, memory) ? 1.5 : 2);
}

/** Deterministic hash in [0, 1). */
export function hash01(n) {
  const x = Math.sin(n) * 43758.5453;
  return x - Math.floor(x);
}

/** Damped spring curve for organic petal/leaf pop-in. */
export function spr(t, k = 7, w = 16) {
  if (t <= 0) return 0;
  return 1 - Math.exp(-t * k) * Math.cos(t * w);
}

/** Cubic ease-out clamped to [0, 1]. */
export function eo(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.pow(1 - t, 3);
}

/** Mulberry32 deterministic PRNG. */
export function rng(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sample a cubic Bezier curve into n+1 points. */
export function bez(a, b, c, d, n) {
  const P = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    P.push([
      u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
      u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1],
    ]);
  }
  return P;
}

/** Return [point, tangentAngle] at normalized arc fraction u along polyline P. */
export function at(P, u) {
  const n = P.length;
  const i = Math.min(n - 2, Math.max(1, Math.round(u * (n - 1))));
  return [P[i], Math.atan2(P[i + 1][1] - P[i - 1][1], P[i + 1][0] - P[i - 1][0])];
}

/**
 * Compute jitter offset [dx, dy, dAngle].
 * Modes: 'smooth' (60fps organic ripple), 'sketch' (3-frame hand-drawn boil),
 * 'shimmer' (delicate high-freq vibration), 'off' (disabled).
 */
export function jit(id, now, amp, mode = 'smooth') {
  if (!amp || mode === 'off') return [0, 0, 0];
  if (mode === 'sketch') {
    const f = Math.floor(now / 120) % 3;
    const s = amp * 0.72;
    return [
      (hash01(id * 1.37 + f * 7.13) * 2 - 1) * s,
      (hash01(id * 2.71 + f * 3.11) * 2 - 1) * s,
      (hash01(id * 5.3 + f * 1.7) * 2 - 1) * 0.028,
    ];
  }
  if (mode === 'shimmer') {
    const t = now * 0.011;
    const s = amp * 0.45;
    return [
      Math.sin(t + id * 2.17) * s,
      Math.cos(t * 1.23 + id * 3.41) * s,
      Math.sin(t * 0.95 + id * 1.8) * 0.018,
    ];
  }
  const t = now * 0.0042;
  return [
    (Math.sin(t + id * 1.37) * 0.65 + Math.sin(t * 1.73 + id * 2.9) * 0.35) * amp,
    (Math.cos(t * 0.91 + id * 2.13) * 0.65 + Math.sin(t * 1.47 + id * 4.1) * 0.35) * amp,
    Math.sin(t * 0.8 + id * 3.7) * 0.032,
  ];
}

/** Emit smooth quadratic-midpoint path segments into a 2D context or SVG path builder. */
export function tracePath(c, p, closed) {
  const n = p.length;
  if (n < 2) return;
  if (closed) {
    const pLast = p[n - 1];
    const p0 = p[0];
    c.moveTo((pLast[0] + p0[0]) * 0.5, (pLast[1] + p0[1]) * 0.5);
    for (let i = 0; i < n; i++) {
      const pi = p[i];
      const pNext = p[(i + 1) % n];
      c.quadraticCurveTo(pi[0], pi[1], (pi[0] + pNext[0]) * 0.5, (pi[1] + pNext[1]) * 0.5);
    }
    c.closePath();
  } else {
    c.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < n - 1; i++) {
      const pi = p[i];
      const pNext = p[i + 1];
      c.quadraticCurveTo(pi[0], pi[1], (pi[0] + pNext[0]) * 0.5, (pi[1] + pNext[1]) * 0.5);
    }
    c.lineTo(p[n - 1][0], p[n - 1][1]);
  }
}

/** Pre-render a soft radial ambient shadow sprite to avoid per-frame gradient allocations. */
export function createShadowSprite() {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const half = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.46)');
  grad.addColorStop(0.35, 'rgba(0, 0, 0, 0.30)');
  grad.addColorStop(0.70, 'rgba(0, 0, 0, 0.10)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(half, half, half, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

/** Create a Canvas 2D drawing backend adapter consumed by the renderer. */
export function createCanvasBackend(g, shadowSprite, fontString = FONT) {
  return {
    setAlpha: (a) => {
      g.globalAlpha = a;
    },
    setBlendMode: (mode) => {
      g.globalCompositeOperation = mode || 'source-over';
    },
    fill: (p, col) => {
      g.beginPath();
      tracePath(g, p, true);
      g.fillStyle = col;
      g.fill();
    },
    stroke: (p, col, w) => {
      g.beginPath();
      tracePath(g, p, false);
      g.strokeStyle = col;
      g.lineWidth = w;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.stroke();
    },
    rect: (x, y, w, h, col) => {
      g.fillStyle = col;
      g.fillRect(x, y, w, h);
    },
    text: (ch, x, y, S, col) => {
      if (!S || S <= 0 || !isFinite(x) || !isFinite(y)) return;
      g.font = `700 ${S}px ${fontString || FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.fillStyle = col;
      g.fillText(ch, x, y);
    },
    shadow: (cx, cy, R) => {
      if (!shadowSprite || R <= 1) return;
      const diam = R * 2.7;
      g.drawImage(shadowSprite, cx - diam * 0.5, cy - diam * 0.46 + R * 0.12, diam, diam);
    },
  };
}
