import { KINDS } from './constants.js';
import { spr, eo, at, shadeColor, createCanvasBackend } from './utils.js';

/** Stroke a normalized [a, b] sub-range of polyline P. */
function lerpPolylinePoint(P, n, t) {
  const i = Math.max(0, Math.min(n - 1, Math.floor(t)));
  const f = Math.max(0, Math.min(1, t - i));
  const p0 = P[i];
  const p1 = P[i + 1] || p0;
  if (!p0 || !p1) return p0 || p1 || [0, 0];
  return [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f];
}

export function strokeRange(B, P, a, b, col, w) {
  if (!P || P.length < 2) return;
  const u0 = Math.max(0, Math.min(1, a || 0));
  const u1 = Math.max(0, Math.min(1, b || 0));
  if (u1 <= u0) return;
  const n = P.length - 1;
  const ia = u0 * n;
  const ib = u1 * n;
  const pts = [lerpPolylinePoint(P, n, ia)];
  for (let i = Math.floor(ia) + 1; i < ib; i++) {
    if (P[i]) pts.push(P[i]);
  }
  pts.push(lerpPolylinePoint(P, n, ib));
  if (pts.length >= 2) B.stroke(pts, col, w);
}

/** Draw a stem thorn at normalized position u on polyline P. */
export function drawThorn(B, P, u, s, S, cc) {
  const [p, a] = at(P, u);
  const d = a + s * 2.3;
  const L = S * 0.045;
  B.stroke([p, [p[0] + Math.cos(d) * L, p[1] + Math.sin(d) * L]], cc.blue, S * 0.022);
}

/** Draw a curved botanical leaf blade with central vein. */
export function drawLeaf(B, bx, by, a, L, bend, cc) {
  if (L < 0.5) return;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const px = -sa;
  const py = ca;
  const bendAmp = bend * 0.15 * L;
  const hwAmp = L * 0.18;
  const N = 12;
  const base = [bx, by];
  const tip = [bx + ca * L, by + sa * L];
  const outline = new Array(N * 2 + 2);
  outline[0] = base;
  outline[N] = tip;
  outline[N + 1] = tip;
  outline[N * 2 + 1] = base;
  for (let i = 1; i < N; i++) {
    const u = i / N;
    const b = Math.sin(Math.PI * u) * bendAmp;
    const cx = bx + ca * u * L + px * b;
    const cy = by + sa * u * L + py * b;
    const w = hwAmp * Math.sin(Math.PI * Math.pow(u, 0.8));
    outline[i] = [cx + px * w, cy + py * w];
    outline[N * 2 + 1 - i] = [cx - px * w, cy - py * w];
  }
  B.fill(outline, cc.blue);
  if (L > 6) {
    const v = new Array(9);
    for (let i = 0; i <= 8; i++) {
      const u = 0.08 + (0.72 * i) / 8;
      const b = Math.sin(Math.PI * u) * bendAmp;
      v[i] = [bx + ca * u * L + px * b, by + sa * u * L + py * b];
    }
    B.stroke(v, cc.vein, Math.max(0.8, L * 0.03));
  }
}

/** Build 3D-tilted flower projection transform. */
export function mkT(cx, cy, R, rot, tl) {
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const tm = tl ? Math.hypot(tl[0], tl[1]) : 0;
  const ux = tm ? tl[0] / tm : 0;
  const uy = tm ? tl[1] / tm : 0;
  const sq = -0.28 * tm;
  return (x, y, z = 0) => {
    let dx = x * cr - y * sr;
    let dy = x * sr + y * cr;
    if (tm) {
      const k = (dx * ux + dy * uy) * sq;
      dx += k * ux + tl[0] * R * z;
      dy += k * uy + tl[1] * R * z;
    }
    return [cx + dx, cy + dy];
  };
}

/**
 * Compute flower-level and petal-level animation modifiers.
 * Supports: 'unfurl' (default), 'spiral', 'pulse', and 'flutter'.
 */
export function createFlowerAnimator(a, e, R, flowerAnim = 'unfurl', staticPose = false) {
  if (staticPose) {
    return {
      rScaled: R,
      rotOffset: 0,
      petalSpr: () => 1,
      petalAng: (baseAng) => baseAng,
      centerFr: () => 1,
    };
  }

  const ph1 = e?.ph1 || 0;
  const ph2 = e?.ph2 || 0;
  const mode = flowerAnim || 'unfurl';
  const bloomProg = eo(a / 800);

  let breathe = 1;
  let rotOffset = 0;

  if (mode === 'spiral') {
    breathe = 1 + 0.055 * Math.sin(a * 0.0028 + ph2);
    rotOffset = (1 - eo(a / 950)) * -2.2 + a * 0.00055 * (ph1 % 2 > 1 ? 1 : -1);
  } else if (mode === 'pulse') {
    breathe = 1 + 0.11 * Math.sin(a * 0.0046 + ph1);
    rotOffset = (1 - bloomProg) * -0.45 + Math.sin(a * 0.0024 + ph2) * 0.08;
  } else if (mode === 'flutter') {
    breathe = 1 + 0.05 * Math.sin(a * 0.0052 + ph1);
    rotOffset = (1 - bloomProg) * -0.6 + Math.sin(a * 0.004 + ph2) * 0.18;
  } else {
    // 'unfurl': Dramatic blossom unfurling + graceful living breeze sway
    breathe = 1 + 0.068 * Math.sin(a * 0.0032 + ph1);
    rotOffset = (1 - bloomProg) * -1.15 + Math.sin(a * 0.0025 + ph1) * 0.15;
  }

  const petalSpr = (delayMs, k = 7.5, w = 14, idx = 0) => {
    if (mode === 'spiral') {
      const s = spr((a - delayMs * 1.45) / 1000, k * 0.85, w * 0.9);
      if (s <= 0) return 0;
      const settle = Math.min(1, Math.max(0, (a - delayMs * 1.45 - 350) / 400));
      return Math.max(0, s * (1 + 0.06 * settle * Math.sin(a * 0.004 - idx * 0.55 + ph1)));
    }
    if (mode === 'pulse') {
      const s = spr((a - delayMs * 0.85) / 1000, k * 0.72, w * 1.3);
      if (s <= 0) return 0;
      const settle = Math.min(1, Math.max(0, (a - delayMs - 300) / 350));
      return Math.max(0, s * (1 + 0.095 * settle * Math.sin(a * 0.0046 - idx * 0.35 + ph1)));
    }
    if (mode === 'flutter') {
      const s = spr((a - delayMs * 0.9) / 1000, k, w * 1.18);
      if (s <= 0) return 0;
      const settle = Math.min(1, Math.max(0, (a - delayMs - 220) / 300));
      return Math.max(0, s * (1 + 0.065 * settle * Math.sin(a * 0.0075 + idx * 1.2 + ph2)));
    }
    const s = spr((a - delayMs) / 1000, k * 0.9, w * 1.05);
    if (s <= 0) return 0;
    const settle = Math.min(1, Math.max(0, (a - delayMs - 280) / 360));
    return Math.max(0, s * (1 + 0.06 * settle * Math.sin(a * 0.0036 - idx * 0.45 + ph2)));
  };

  const petalAng = (baseAng, idx = 0, s = 1) => {
    const opening = Math.max(0, 1 - Math.min(1, s));
    if (mode === 'spiral') {
      return baseAng + opening * 0.75 + Math.sin(a * 0.003 + idx * 0.5 + ph1) * 0.055;
    }
    if (mode === 'flutter') {
      return baseAng + opening * 0.36 + Math.sin(a * 0.0072 + idx * 1.45 + ph1) * 0.13;
    }
    if (mode === 'pulse') {
      return baseAng + opening * 0.28 + Math.sin(a * 0.0046 + idx * 0.3 + ph2) * 0.045;
    }
    return baseAng + opening * 0.48 + Math.sin(a * 0.0038 + idx * 0.75 + ph2) * 0.068;
  };

  const centerFr = (delayMs, durMs) => {
    const mult = mode === 'spiral' ? 1.25 : mode === 'pulse' ? 0.85 : 1;
    return eo((a - delayMs * mult) / durMs);
  };

  return {
    rScaled: R * breathe,
    rotOffset,
    petalSpr,
    petalAng,
    centerFr,
  };
}

function fillCirclePoly(B, T, radius, z, segments, col) {
  const pts = [];
  for (let k = 0; k < segments; k++) {
    const th = (k / segments) * Math.PI * 2;
    pts.push(T(Math.cos(th) * radius, Math.sin(th) * radius, z));
  }
  B.fill(pts, col);
}

/** Compute organic petal contour points. */
export function lottiePetalPts(T, rScaled, ang, s, L, W, notch = 0, ruffle = 0, z = 0, N = 36, teeth = 0) {
  if (s <= 0.001) return null;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const pts = [];
  const effL = L * rScaled * s;
  const effW = W * rScaled * s;

  for (let k = 0; k <= N; k++) {
    const u = k / N;
    const th = u * Math.PI * 2;
    const sinTh = Math.sin(th);
    const cosTh = Math.cos(th);

    let yNorm = (1 - cosTh) * 0.5;
    let wNorm = Math.pow(Math.sin(Math.PI * yNorm), 0.72);

    if (notch !== 0 && yNorm > 0.65) {
      const tipDist = (yNorm - 0.65) / 0.35;
      const notchDent = Math.exp(-Math.pow(sinTh * 4.5, 2)) * notch * tipDist;
      yNorm -= notchDent;
    }

    if (teeth > 0 && yNorm > 0.72) {
      const toothFrac = (yNorm - 0.72) / 0.28;
      const toothWave = Math.abs(Math.sin(sinTh * teeth * Math.PI * 0.5));
      yNorm -= toothWave * 0.14 * toothFrac;
    }

    if (ruffle > 0) {
      wNorm *= 1 + ruffle * Math.sin(th * 3.5);
    }

    const lx = sinTh * effW * 0.5 * wNorm;
    const ly = yNorm * effL;

    const px = ly * ca - lx * sa;
    const py = ly * sa + lx * ca;
    pts.push(T(px, py, z));
  }
  return pts;
}

/** Compute petal center spine points. */
export function lottiePetalSpine(T, rScaled, ang, s, L, lenFrac = 0.8, z = 0) {
  if (s <= 0.3) return null;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const effL = L * rScaled * s * lenFrac;
  const pts = [];
  for (let k = 1; k <= 10; k++) {
    const dist = (k / 10) * effL;
    pts.push(T(ca * dist, sa * dist, z));
  }
  return pts;
}

/** Draw radiating stamen filaments and anther dots. */
export function lottieStamens(B, T, dot, rScaled, a, e, count = 10, radiusFrac = 0.38, delay = 350, cc, lw, anim) {
  const fr = anim ? anim.centerFr(delay, 400) : eo((a - delay) / 400);
  if (fr <= 0 || rScaled < 4) return;
  for (let j = 0; j < count; j++) {
    const stS = anim ? anim.petalSpr(delay + j * 16, 9, 14, j) : spr((a - (delay + j * 16)) / 1000, 9, 14);
    if (stS <= 0.001) continue;
    const baseAng = (j / count) * Math.PI * 2 + e.ph1;
    const stAng = anim ? anim.petalAng(baseAng, j, stS) : baseAng;
    const stLen = rScaled * (radiusFrac * (0.85 + 0.3 * Math.sin(j * 2.1))) * Math.min(1.2, stS);
    const stCa = Math.cos(stAng);
    const stSa = Math.sin(stAng);
    const bend = 0.035 * rScaled * Math.sin(j * 3.3);
    const p0 = T(0, 0, 0.20);
    const p1 = T(stCa * stLen * 0.55 - stSa * bend, stSa * stLen * 0.55 + stCa * bend, 0.22);
    const p2 = T(stCa * stLen, stSa * stLen, 0.24);
    B.stroke([p0, p1, p2], cc.line, lw * 0.65);
    dot((stCa * stLen) / rScaled, (stSa * stLen) / rScaled, 0.26, Math.max(1.1, rScaled * 0.045), cc.line);
  }
  dot(0, 0, 0.28, Math.max(1.6, rScaled * 0.075), cc.line);
}

/** Draw a layered rose blossom with central spiral. */
export function drawRose(B, cx, cy, R, rot, e, a, tl, cc, flowerAnim = 'unfurl', staticPose = false) {
  const anim = createFlowerAnimator(a, e, R, flowerAnim, staticPose);
  const rScaled = anim.rScaled;
  const T = mkT(cx, cy, rScaled, rot + anim.rotOffset, tl);
  const lw = Math.max(0.8, rScaled * 0.045);
  const dot = (x, y, z, w, col) =>
    B.stroke([T(x * rScaled, y * rScaled, z), T(x * rScaled + 0.01, y * rScaled, z)], col || cc.line, w);

  for (let i = 0; i < 5; i++) {
    const s = anim.petalSpr(i * 45, 7, 13, i);
    if (s <= 0.001) continue;
    const ang = anim.petalAng((i / 5) * Math.PI * 2 + e.ph1, i, s);
    const pts = lottiePetalPts(T, rScaled, ang, s, 0.96, 0.76, 0, 0.035, 0.02);
    if (pts) {
      const col = cc.isDepth ? cc.red : (shadeColor(cc.red, 0.85) || cc.red);
      B.fill(pts, col);
      const spine = lottiePetalSpine(T, rScaled, ang, s, 0.96, 0.82, 0.03);
      if (spine && s > 0.35) strokeRange(B, spine, 0, Math.min(1, (s - 0.35) / 0.5), cc.line, lw * 0.65);
    }
  }

  for (let i = 0; i < 5; i++) {
    const s = anim.petalSpr(200 + i * 40, 7.5, 13, i + 5);
    if (s <= 0.001) continue;
    const ang = anim.petalAng(((i + 0.5) / 5) * Math.PI * 2 + e.ph1, i + 5, s);
    const pts = lottiePetalPts(T, rScaled, ang, s, 0.82, 0.68, 0, 0.025, 0.08);
    if (pts) {
      B.fill(pts, cc.red);
      const spine = lottiePetalSpine(T, rScaled, ang, s, 0.82, 0.78, 0.09);
      if (spine && s > 0.35) strokeRange(B, spine, 0, Math.min(1, (s - 0.35) / 0.5), cc.line, lw * 0.6);
    }
  }

  for (let i = 0; i < 4; i++) {
    const s = anim.petalSpr(400 + i * 35, 8, 13, i + 10);
    if (s <= 0.001) continue;
    const ang = anim.petalAng((i / 4) * Math.PI * 2 + e.ph1 + 0.38, i + 10, s);
    const pts = lottiePetalPts(T, rScaled, ang, s, 0.62, 0.56, 0, 0.02, 0.14);
    if (pts) B.fill(pts, cc.red);
  }

  const fr = anim.centerFr(520, 460);
  if (fr > 0 && rScaled > 3) {
    const sp = [];
    const turns = rScaled < 22 ? Math.min(e.turns, 1.4) : e.turns;
    for (let i = 0; i <= 64; i++) {
      const u = i / 64;
      const th = e.ph1 + u * turns * Math.PI * 2;
      const rr = rScaled * (0.06 + 0.42 * u);
      sp.push(T(Math.cos(th) * rr * 1.05, Math.sin(th) * rr * 0.72 - 0.08 * rScaled, 0.32 - 0.22 * u));
    }
    strokeRange(B, sp, 0, fr, cc.line, lw * 0.9);

    if (rScaled >= 14) {
      const scl = [];
      for (let i = 0; i <= 36; i++) {
        const u = i / 36;
        scl.push(T((-0.55 + 1.10 * u) * rScaled, 0.28 * rScaled + 0.12 * rScaled * Math.abs(Math.sin(u * Math.PI * 3)), 0.18));
      }
      strokeRange(B, scl, 0, fr, cc.line, lw * 0.8);
    }
  }

  lottieStamens(B, T, dot, rScaled, a, e, 8, 0.32, 480, cc, lw, anim);
}

/** Draw a two-tier notched sakura blossom. */
export function drawSakura(B, cx, cy, R, rot, e, a, tl, cc, flowerAnim = 'unfurl') {
  const anim = createFlowerAnimator(a, e, R, flowerAnim);
  const rScaled = anim.rScaled;
  const T = mkT(cx, cy, rScaled, rot + anim.rotOffset, tl);
  const lw = Math.max(0.8, rScaled * 0.045);
  const dot = (x, y, z, w, col) =>
    B.stroke([T(x * rScaled, y * rScaled, z), T(x * rScaled + 0.01, y * rScaled, z)], col || cc.line, w);

  const N = 5;
  for (let i = 0; i < N; i++) {
    const s = anim.petalSpr(i * 45, 7.5, 14, i);
    if (s <= 0.001) continue;
    const ang = anim.petalAng((i / N) * Math.PI * 2 + e.ph1, i, s);
    const pts = lottiePetalPts(T, rScaled, ang, s, 0.94, 0.65, 0.22, 0.015, 0.04);
    if (pts) {
      B.fill(pts, cc.red);
      const spine = lottiePetalSpine(T, rScaled, ang, s, 0.94, 0.72, 0.05);
      if (spine && s > 0.35) strokeRange(B, spine, 0, Math.min(1, (s - 0.35) / 0.5), cc.line, lw * 0.7);
    }
  }

  for (let i = 0; i < N; i++) {
    const s = anim.petalSpr(220 + i * 35, 8, 14, i + N);
    if (s <= 0.001) continue;
    const ang = anim.petalAng(((i + 0.5) / N) * Math.PI * 2 + e.ph1, i + N, s);
    const pts = lottiePetalPts(T, rScaled, ang, s, 0.68, 0.50, 0.18, 0.01, 0.10);
    if (pts) {
      const col = cc.isDepth ? cc.red : (shadeColor(cc.red, 1.15) || cc.red);
      B.fill(pts, col);
    }
  }

  lottieStamens(B, T, dot, rScaled, a, e, 10, 0.38, 380, cc, lw, anim);
}

/** Draw a 5-petal crimson poppy blossom with dark center core. */
export function drawPoppy(B, cx, cy, R, rot, e, a, tl, cc, flowerAnim = 'unfurl') {
  const anim = createFlowerAnimator(a, e, R, flowerAnim);
  const rScaled = anim.rScaled;
  const T = mkT(cx, cy, rScaled, rot + anim.rotOffset, tl);
  const lw = Math.max(0.8, rScaled * 0.045);
  const dot = (x, y, z, w, col) =>
    B.stroke([T(x * rScaled, y * rScaled, z), T(x * rScaled + 0.01, y * rScaled, z)], col || cc.line, w);

  const N = 5;
  for (let i = 0; i < N; i++) {
    const s = anim.petalSpr(i * 55, 6.5, 13, i);
    if (s <= 0.001) continue;
    const ang = anim.petalAng((i / N) * Math.PI * 2 + e.ph1, i, s);
    const pts = lottiePetalPts(T, rScaled, ang, s, 0.96, 0.86, 0, 0.05, 0.03 + i * 0.01, 36);
    if (pts) {
      B.fill(pts, cc.red);
      const ink = lottiePetalPts(T, rScaled, ang, s, 0.36, 0.40, 0, 0.02, 0.06 + i * 0.01, 20);
      if (ink) B.fill(ink, cc.blue);
    }
  }
  const fr = anim.centerFr(380, 420);
  if (fr > 0 && rScaled > 3) {
    fillCirclePoly(B, T, 0.22 * rScaled * fr, 0.16, 24, cc.line);
    for (let k = 0; k < 7; k++) {
      const th = (k / 7) * Math.PI * 2 + e.ph1;
      B.stroke([T(0, 0, 0.18), T(Math.cos(th) * 0.19 * rScaled * fr, Math.sin(th) * 0.19 * rScaled * fr, 0.18)], cc.red, lw * 0.8);
    }
  }
  lottieStamens(B, T, dot, rScaled, a, e, 14, 0.36, 400, cc, lw, anim);
}

/** Dispatch procedural flower drawing for all 21 flower varietals (plus mixed). */
export function drawFlower(B, cx, cy, R, rot, e, a, tl, flowerType, cc, flowerAnim = 'unfurl') {
  const kind = flowerType === 'mixed' ? KINDS[Math.floor(e.ph1 * 100) % KINDS.length] : (flowerType || 'poppy');
  if (kind === 'poppy') return drawPoppy(B, cx, cy, R, rot, e, a, tl, cc, flowerAnim);
  if (kind === 'rose') return drawRose(B, cx, cy, R, rot, e, a, tl, cc, flowerAnim);
  if (kind === 'sakura') return drawSakura(B, cx, cy, R, rot, e, a, tl, cc, flowerAnim);

  const anim = createFlowerAnimator(a, e, R, flowerAnim);
  const rScaled = anim.rScaled;
  const T = mkT(cx, cy, rScaled, rot + anim.rotOffset, tl);
  const lw = Math.max(0.8, rScaled * 0.045);
  const dot = (x, y, z, w, col) =>
    B.stroke([T(x * rScaled, y * rScaled, z), T(x * rScaled + 0.01, y * rScaled, z)], col || cc.line, w);

  if (kind === 'gerbera') {
    for (let i = 0; i < 20; i++) {
      const s = anim.petalSpr(i * 18, 8.5, 15, i);
      if (s <= 0.001) continue;
      const ang = anim.petalAng((i / 20) * Math.PI * 2 + e.ph1, i, s);
      const pts = lottiePetalPts(T, rScaled, ang, s, 0.98, 0.18, 0.04, 0.01, 0.03, 24);
      if (pts) {
        B.fill(pts, cc.red);
        const spine = lottiePetalSpine(T, rScaled, ang, s, 0.98, 0.85, 0.04);
        if (spine && s > 0.45) strokeRange(B, spine, 0, Math.min(1, (s - 0.45) / 0.5), cc.line, lw * 0.55);
      }
    }
    for (let i = 0; i < 16; i++) {
      const s = anim.petalSpr(200 + i * 16, 8.5, 15, i + 20);
      if (s <= 0.001) continue;
      const ang = anim.petalAng(((i + 0.5) / 16) * Math.PI * 2 + e.ph1, i + 20, s);
      const pts = lottiePetalPts(T, rScaled, ang, s, 0.80, 0.16, 0.03, 0.01, 0.07, 24);
      if (pts) {
        const col = cc.isDepth ? cc.red : (shadeColor(cc.red, 1.12) || cc.red);
        B.fill(pts, col);
      }
    }
    for (let i = 0; i < 12; i++) {
      const s = anim.petalSpr(380 + i * 14, 9, 15, i + 36);
      if (s <= 0.001) continue;
      const ang = anim.petalAng((i / 12) * Math.PI * 2 + e.ph1, i + 36, s);
      const pts = lottiePetalPts(T, rScaled, ang, s, 0.52, 0.14, 0, 0, 0.10, 20);
      if (pts) B.fill(pts, cc.red);
    }
    const fr = anim.centerFr(460, 400);
    if (fr > 0 && rScaled > 3) {
      fillCirclePoly(B, T, 0.28 * rScaled * fr, 0.14, 24, cc.blue);
      if (rScaled >= 8) {
        for (let k = 0; k < 18; k++) {
          const th = (k / 18) * Math.PI * 2 + e.ph1;
          dot(Math.cos(th) * 0.22 * fr, Math.sin(th) * 0.22 * fr, 0.17, Math.max(0.8, rScaled * 0.035), cc.line);
        }
        for (let k = 0; k < 10; k++) {
          const th = (k / 10) * Math.PI * 2 + e.ph1 + 0.3;
          dot(Math.cos(th) * 0.12 * fr, Math.sin(th) * 0.12 * fr, 0.19, Math.max(0.8, rScaled * 0.032), cc.red);
        }
        dot(0, 0, 0.22, Math.max(1.0, rScaled * 0.05), cc.line);
      }
    }
    return;
  }

  if (kind === 'chrysanthemum') {
    const tiers = [
      { N: 18, L: 0.96, W: 0.20, ruff: 0.03, z: 0.03, delay: 0 },
      { N: 15, L: 0.80, W: 0.19, ruff: 0.04, z: 0.06, delay: 140 },
      { N: 12, L: 0.64, W: 0.17, ruff: 0.04, z: 0.09, delay: 260 },
      { N: 9, L: 0.46, W: 0.15, ruff: 0.05, z: 0.12, delay: 380 },
    ];
    tiers.forEach((t, tIdx) => {
      for (let i = 0; i < t.N; i++) {
        const s = anim.petalSpr(t.delay + i * 14, 8, 14, tIdx * 20 + i);
        if (s <= 0.001) continue;
        const ang = anim.petalAng(((i + (tIdx % 2 ? 0.5 : 0)) / t.N) * Math.PI * 2 + e.ph1, tIdx * 20 + i, s);
        const pts = lottiePetalPts(T, rScaled, ang, s, t.L, t.W, 0, t.ruff, t.z, 24);
        if (pts) {
          const col = tIdx % 2 === 1 && !cc.isDepth ? (shadeColor(cc.red, 1.10) || cc.red) : cc.red;
          B.fill(pts, col);
          if (tIdx <= 1 && s > 0.45) {
            const spine = lottiePetalSpine(T, rScaled, ang, s, t.L, 0.85, t.z + 0.01);
            if (spine) strokeRange(B, spine, 0, Math.min(1, (s - 0.45) / 0.5), cc.line, lw * 0.5);
          }
        }
      }
    });
    const fr = anim.centerFr(460, 380);
    if (fr > 0 && rScaled > 3) {
      fillCirclePoly(B, T, 0.20 * rScaled * fr, 0.16, 20, cc.line);
      if (rScaled >= 8) {
        for (let k = 0; k < 8; k++) {
          const th = (k / 8) * Math.PI * 2 + e.ph1;
          dot(Math.cos(th) * 0.10 * fr, Math.sin(th) * 0.10 * fr, 0.18, Math.max(0.8, rScaled * 0.035), cc.blue);
        }
      }
    }
    return;
  }

  if (kind === 'lily') {
    for (let i = 0; i < 6; i++) {
      const back = i % 2 === 0;
      const s = anim.petalSpr(i * 65, 7.5, 14, i);
      if (s <= 0.001) continue;
      const ang = anim.petalAng((i / 6) * Math.PI * 2 + e.ph1, i, s);
      const pts = lottiePetalPts(T, rScaled, ang, s, back ? 0.98 : 0.88, back ? 0.38 : 0.44, 0, 0.01, back ? 0.04 : 0.08, 28);
      if (pts) {
        B.fill(pts, cc.red);
        const spine = lottiePetalSpine(T, rScaled, ang, s, back ? 0.98 : 0.88, 0.88, 0.09);
        if (spine && s > 0.4) strokeRange(B, spine, 0, Math.min(1, (s - 0.4) / 0.5), cc.line, lw * 0.75);
        if (rScaled >= 12 && s > 0.55) {
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          for (let dotIdx = 1; dotIdx <= 4; dotIdx++) {
            const dist = (0.20 + dotIdx * 0.09) * s;
            const side = (dotIdx % 2 === 0 ? 0.04 : -0.04) * s;
            dot(ca * dist - sa * side, sa * dist + ca * side, 0.11, Math.max(0.8, rScaled * 0.03), cc.blue);
          }
        }
      }
    }
    const fr = anim.centerFr(460, 420);
    if (fr > 0 && rScaled > 4) {
      for (let i = 0; i < 6; i++) {
        const th = anim.petalAng((i / 6) * Math.PI * 2 + e.ph1 + 0.52, i, fr);
        const ca = Math.cos(th);
        const sa = Math.sin(th);
        const midX = (ca * 0.26 - sa * 0.07) * fr * rScaled;
        const midY = (sa * 0.26 + ca * 0.07) * fr * rScaled;
        const tipX = ca * 0.52 * fr * rScaled;
        const tipY = sa * 0.52 * fr * rScaled;
        B.stroke([T(0, 0, 0.18), T(midX, midY, 0.20), T(tipX, tipY, 0.22)], cc.blue, lw * 0.9);
        const px = -sa * 0.06 * rScaled;
        const py = ca * 0.06 * rScaled;
        B.stroke([T(tipX - px, tipY - py, 0.24), T(tipX + px, tipY + py, 0.24)], cc.line, lw * 1.6);
      }
      dot(0, 0, 0.26, Math.max(1.2, rScaled * 0.06), cc.line);
    }
    return;
  }

  if (kind === 'alstroemeria') {
    for (let i = 0; i < 3; i++) {
      const s = anim.petalSpr(i * 60, 7.5, 14, i);
      if (s <= 0.001) continue;
      const ang = anim.petalAng((i / 3) * Math.PI * 2 + e.ph1, i, s);
      const pts = lottiePetalPts(T, rScaled, ang, s, 0.96, 0.52, 0, 0.02, 0.03, 28);
      if (pts) {
        B.fill(pts, cc.red);
        const spine = lottiePetalSpine(T, rScaled, ang, s, 0.96, 0.78, 0.04);
        if (spine && s > 0.4) strokeRange(B, spine, 0, Math.min(1, (s - 0.4) / 0.5), cc.line, lw * 0.6);
      }
    }
    const innerConfig = [
      { ang: 0.55 + e.ph1, tiger: true, L: 0.84, W: 0.38, z: 0.07 },
      { ang: 2.59 + e.ph1, tiger: true, L: 0.84, W: 0.38, z: 0.07 },
      { ang: -1.57 + e.ph1, tiger: false, L: 0.78, W: 0.42, z: 0.07 },
    ];
    innerConfig.forEach((cfg, idx) => {
      const s = anim.petalSpr(200 + idx * 50, 8, 14, idx + 3);
      if (s <= 0.001) return;
      const ang = anim.petalAng(cfg.ang, idx + 3, s);
      const pts = lottiePetalPts(T, rScaled, ang, s, cfg.L, cfg.W, 0, 0.01, cfg.z, 28);
      if (pts) {
        const col = cc.isDepth ? cc.red : (shadeColor(cc.red, 1.15) || cc.red);
        B.fill(pts, col);
        if (cfg.tiger && s > 0.45 && rScaled >= 12) {
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const perpX = -sa * rScaled * 0.045 * s;
          const perpY = ca * rScaled * 0.045 * s;
          for (let w = 1; w <= 5; w++) {
            const d = (0.28 + w * 0.08) * cfg.L * rScaled * s;
            const px = ca * d;
            const py = sa * d;
            B.stroke([T(px - perpX, py - perpY, cfg.z + 0.02), T(px + perpX, py + perpY, cfg.z + 0.02)], cc.line, lw * 0.85);
          }
        }
      }
    });
    lottieStamens(B, T, dot, rScaled, a, e, 6, 0.42, 420, cc, lw, anim);
    return;
  }

  if (kind === 'marigold') {
    const tiers = [
      { N: 16, L: 0.94, W: 0.52, ruff: 0.09, z: 0.03, delay: 0 },
      { N: 12, L: 0.74, W: 0.46, ruff: 0.10, z: 0.07, delay: 160 },
      { N: 8, L: 0.52, W: 0.40, ruff: 0.11, z: 0.11, delay: 300 },
    ];
    tiers.forEach((t, tIdx) => {
      for (let i = 0; i < t.N; i++) {
        const s = anim.petalSpr(t.delay + i * 16, 7.5, 14, tIdx * 16 + i);
        if (s <= 0.001) continue;
        const ang = anim.petalAng(((i + (tIdx % 2 ? 0.5 : 0)) / t.N) * Math.PI * 2 + e.ph1, tIdx * 16 + i, s);
        const pts = lottiePetalPts(T, rScaled, ang, s, t.L, t.W, 0, t.ruff, t.z, 36);
        if (pts) {
          const col = tIdx === 1 && !cc.isDepth ? (shadeColor(cc.red, 1.12) || cc.red) : cc.red;
          B.fill(pts, col);
        }
      }
    });
    const fr = anim.centerFr(460, 400);
    if (fr > 0 && rScaled > 3) {
      const core = [];
      for (let k = 0; k <= 24; k++) {
        const th = (k / 24) * Math.PI * 2;
        const r = 0.24 * (1 + 0.08 * Math.sin(th * 5)) * rScaled * fr;
        core.push(T(Math.cos(th) * r, Math.sin(th) * r, 0.16));
      }
      B.fill(core, cc.line);
      if (rScaled >= 8) {
        for (let k = 0; k < 12; k++) {
          const th = (k / 12) * Math.PI * 2 + e.ph1;
          dot(Math.cos(th) * 0.15 * fr, Math.sin(th) * 0.15 * fr, 0.19, Math.max(0.8, rScaled * 0.035), cc.blue);
        }
      }
    }
    return;
  }

  if (kind === 'petunia') {
    const N = 5;
    for (let i = 0; i < N; i++) {
      const s = anim.petalSpr(i * 50, 7, 14, i);
      if (s <= 0.001) continue;
      const ang = anim.petalAng((i / N) * Math.PI * 2 + e.ph1, i, s);
      const pts = lottiePetalPts(T, rScaled, ang, s, 0.94, 0.78, 0, 0.05, 0.04, 36);
      if (pts) {
        B.fill(pts, cc.red);
        if (s > 0.4) {
          const spine = lottiePetalSpine(T, rScaled, ang, s, 0.94, 0.88, 0.06);
          if (spine) strokeRange(B, spine, 0, Math.min(1, (s - 0.4) / 0.5), cc.line, lw * 0.7);
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const mid = 0.55 * rScaled * s;
          const px = -sa * 0.18 * rScaled * s;
          const py = ca * 0.18 * rScaled * s;
          B.stroke([T(0, 0, 0.05), T(ca * mid + px, sa * mid + py, 0.06)], cc.line, lw * 0.5);
          B.stroke([T(0, 0, 0.05), T(ca * mid - px, sa * mid - py, 0.06)], cc.line, lw * 0.5);
        }
      }
    }
    const fr = anim.centerFr(380, 400);
    if (fr > 0 && rScaled > 3) {
      fillCirclePoly(B, T, 0.28 * rScaled * fr, 0.14, 20, cc.blue);
      for (let k = 0; k < 5; k++) {
        const th = (k / 5) * Math.PI * 2 + e.ph1 + 0.31;
        dot(Math.cos(th) * 0.14 * fr, Math.sin(th) * 0.14 * fr, 0.18, Math.max(0.8, rScaled * 0.038), cc.line);
      }
    }
    return;
  }

  if (kind === 'pansy') {
    [-0.42, 0.42].forEach((offsetAng, idx) => {
      const s = anim.petalSpr(idx * 45, 7.5, 14, idx);
      if (s <= 0.001) return;
      const ang = anim.petalAng(offsetAng + e.ph1 - Math.PI * 0.5, idx, s);
      const pts = lottiePetalPts(T, rScaled, ang, s, 0.94, 0.65, 0, 0.02, 0.03, 30);
      if (pts) {
        const col = cc.isDepth ? cc.red : (shadeColor(cc.red, 1.15) || cc.red);
        B.fill(pts, col);
      }
    });
    [-1.52, 1.52].forEach((offsetAng, idx) => {
      const s = anim.petalSpr(120 + idx * 45, 8, 14, idx + 2);
      if (s <= 0.001) return;
      const ang = anim.petalAng(offsetAng + e.ph1 - Math.PI * 0.5, idx + 2, s);
      const pts = lottiePetalPts(T, rScaled, ang, s, 0.82, 0.58, 0, 0.02, 0.07, 30);
      if (pts) {
        B.fill(pts, cc.red);
        const mask = lottiePetalPts(T, rScaled, ang, s, 0.38, 0.34, 0, 0.01, 0.09, 20);
        if (mask) B.fill(mask, cc.blue);
      }
    });
    const sBot = anim.petalSpr(240, 7.5, 13, 4);
    if (sBot > 0.001) {
      const angBot = anim.petalAng(Math.PI * 0.5 + e.ph1, 4, sBot);
      const ptsBot = lottiePetalPts(T, rScaled, angBot, sBot, 0.92, 0.86, 0.08, 0.03, 0.11, 36);
      if (ptsBot) {
        B.fill(ptsBot, cc.red);
        const maskBot = lottiePetalPts(T, rScaled, angBot, sBot, 0.44, 0.48, 0, 0.01, 0.13, 22);
        if (maskBot) B.fill(maskBot, cc.blue);
        if (sBot > 0.45 && rScaled >= 10) {
          [-0.15, 0, 0.15].forEach((wAng) => {
            const caW = Math.cos(angBot + wAng);
            const saW = Math.sin(angBot + wAng);
            B.stroke([T(0, 0, 0.14), T(caW * 0.38 * rScaled * sBot, saW * 0.38 * rScaled * sBot, 0.15)], cc.line, lw * 0.8);
          });
        }
      }
    }
    const fr = anim.centerFr(380, 360);
    if (fr > 0 && rScaled > 3) {
      dot(0, 0, 0.18, Math.max(1.4, rScaled * 0.07 * fr), cc.line);
      dot(0, 0.04 * rScaled * fr, 0.20, Math.max(0.9, rScaled * 0.045 * fr), cc.red);
    }
    return;
  }

  if (kind === 'sunflower') {
    const rings = [
      { N: 20, L: 0.96, W: 0.19, z: 0.03, delay: 0 },
      { N: 16, L: 0.78, W: 0.17, z: 0.07, delay: 160 },
    ];
    rings.forEach((ring, rIdx) => {
      for (let i = 0; i < ring.N; i++) {
        const s = anim.petalSpr(ring.delay + i * 16, 8, 15, rIdx * 20 + i);
        if (s <= 0.001) continue;
        const ang = anim.petalAng(((i + (ring.N === 16 ? 0.5 : 0)) / ring.N) * Math.PI * 2 + e.ph1, rIdx * 20 + i, s);
        const pts = lottiePetalPts(T, rScaled, ang, s, ring.L, ring.W, 0, 0.01, ring.z, 24);
        if (pts) B.fill(pts, cc.red);
      }
    });
    const fr = anim.centerFr(420, 420);
    if (fr > 0 && rScaled > 3) {
      fillCirclePoly(B, T, 0.42 * rScaled * fr, 0.16, 26, cc.blue);
      const rim = [];
      for (let k = 0; k <= 28; k++) {
        const th = (k / 28) * Math.PI * 2;
        rim.push(T(Math.cos(th) * 0.40 * rScaled * fr, Math.sin(th) * 0.40 * rScaled * fr, 0.17));
      }
      strokeRange(B, rim, 0, fr, cc.line, lw * 0.8);
      if (rScaled >= 8) {
        for (let i = 1; i <= 28; i++) {
          const r = 0.36 * Math.sqrt(i / 28) * fr;
          const th = i * 2.39996 + e.ph1;
          dot(Math.cos(th) * r, Math.sin(th) * r, 0.20, Math.max(0.8, rScaled * 0.038), cc.line);
        }
      }
    }
    return;
  }

  if (kind === 'hydrangea') {
    const florets = [
      { x: 0, y: 0, rFrac: 0.30, delay: 0 },
      { x: 0.38, y: 0, rFrac: 0.28, delay: 80 },
      { x: 0.12, y: 0.36, rFrac: 0.27, delay: 140 },
      { x: -0.31, y: 0.22, rFrac: 0.28, delay: 200 },
      { x: -0.31, y: -0.22, rFrac: 0.27, delay: 260 },
      { x: 0.12, y: -0.36, rFrac: 0.28, delay: 320 },
      { x: 0.68, y: 0.15, rFrac: 0.26, delay: 220 },
      { x: 0.45, y: 0.54, rFrac: 0.25, delay: 270 },
      { x: -0.05, y: 0.68, rFrac: 0.26, delay: 320 },
      { x: -0.55, y: 0.44, rFrac: 0.25, delay: 370 },
      { x: -0.65, y: -0.18, rFrac: 0.26, delay: 420 },
      { x: -0.25, y: -0.64, rFrac: 0.25, delay: 470 },
      { x: 0.35, y: -0.58, rFrac: 0.26, delay: 520 },
    ];
    florets.forEach((fl, fIdx) => {
      const s = anim.petalSpr(fl.delay, 7.5, 14, fIdx);
      if (s <= 0.001) return;
      const fx = fl.x * rScaled;
      const fy = fl.y * rScaled;
      const fRad = fl.rFrac * rScaled * s;
      for (let p = 0; p < 4; p++) {
        const pAng = anim.petalAng((p / 4) * Math.PI * 2 + e.ph1 + fIdx * 0.4, fIdx * 4 + p, s);
        const ca = Math.cos(pAng);
        const sa = Math.sin(pAng);
        const pts = [];
        for (let k = 0; k <= 20; k++) {
          const th = (k / 20) * Math.PI * 2;
          const lx = Math.sin(th) * fRad * 0.42 * Math.pow(Math.sin((1 - Math.cos(th)) * 0.5 * Math.PI), 0.75);
          const ly = (1 - Math.cos(th)) * 0.5 * fRad * 0.95;
          pts.push(T(fx + (ly * ca - lx * sa), fy + (ly * sa + lx * ca), 0.05 + fIdx * 0.008));
        }
        const col = fIdx % 2 === 1 && !cc.isDepth ? (shadeColor(cc.red, 1.12) || cc.red) : cc.red;
        B.fill(pts, col);
      }
      if (s > 0.4) {
        B.stroke([T(fx, fy, 0.16), T(fx + 0.01, fy, 0.16)], cc.line, Math.max(0.8, fRad * 0.25));
      }
    });
    return;
  }

  if (kind === 'geranium') {
    [-0.32, 0.32].forEach((offsetAng, idx) => {
      const s = anim.petalSpr(idx * 45, 7.5, 14, idx);
      if (s <= 0.001) return;
      const ang = anim.petalAng(offsetAng + e.ph1 - Math.PI * 0.5, idx, s);
      const pts = lottiePetalPts(T, rScaled, ang, s, 0.94, 0.46, 0, 0.02, 0.03, 30);
      if (pts) {
        const col = cc.isDepth ? cc.red : (shadeColor(cc.red, 1.12) || cc.red);
        B.fill(pts, col);
        if (s > 0.45 && rScaled >= 10) {
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const mid = 0.50 * rScaled * s;
          B.stroke([T(0, 0, 0.07), T(ca * mid, sa * mid, 0.08)], cc.line, lw * 0.85);
          const perpX = -sa * 0.08 * rScaled * s;
          const perpY = ca * 0.08 * rScaled * s;
          B.stroke([T(ca * mid * 0.5, sa * mid * 0.5, 0.08), T(ca * mid + perpX, sa * mid + perpY, 0.08)], cc.line, lw * 0.6);
          B.stroke([T(ca * mid * 0.5, sa * mid * 0.5, 0.08), T(ca * mid - perpX, sa * mid - perpY, 0.08)], cc.line, lw * 0.6);
        }
      }
    });
    [1.05, 2.09, 3.14].forEach((offsetAng, idx) => {
      const s = anim.petalSpr(120 + idx * 45, 7.5, 14, idx + 2);
      if (s <= 0.001) return;
      const ang = anim.petalAng(offsetAng + e.ph1 - Math.PI * 0.5, idx + 2, s);
      const pts = lottiePetalPts(T, rScaled, ang, s, 0.88, 0.58, 0, 0.02, 0.07, 30);
      if (pts) B.fill(pts, cc.red);
    });
    lottieStamens(B, T, dot, rScaled, a, e, 7, 0.28, 380, cc, lw, anim);
    return;
  }

  if (kind === 'daisy') {
    const N1 = 16;
    const N2 = 12;
    for (let i = 0; i < N1; i++) {
      const s = anim.petalSpr(i * 20, 8.5, 15, i);
      if (s <= 0.001) continue;
      const ang = anim.petalAng((i / N1) * Math.PI * 2 + e.ph1, i, s);
      const pts = lottiePetalPts(T, rScaled, ang, s, 0.96, 0.22, 0, 0, 0.03, 24);
      if (pts) {
        B.fill(pts, cc.red);
        const spine = lottiePetalSpine(T, rScaled, ang, s, 0.96, 0.85, 0.04);
        if (spine && s > 0.45) strokeRange(B, spine, 0, Math.min(1, (s - 0.45) / 0.5), cc.line, lw * 0.6);
      }
    }
    for (let i = 0; i < N2; i++) {
      const s = anim.petalSpr(N1 * 20 + i * 16, 8.5, 15, i + N1);
      if (s <= 0.001) continue;
      const ang = anim.petalAng(((i + 0.5) / N2) * Math.PI * 2 + e.ph1, i + N1, s);
      const pts = lottiePetalPts(T, rScaled, ang, s, 0.74, 0.18, 0, 0, 0.07, 24);
      if (pts) B.fill(pts, cc.red);
    }
    const fr = anim.centerFr(420, 400);
    if (fr > 0 && rScaled > 3) {
      fillCirclePoly(B, T, 0.26 * rScaled * fr, 0.16, 22, cc.line);
      if (rScaled >= 8) {
        for (let i = 1; i <= 16; i++) {
          const r = 0.20 * Math.sqrt(i / 16) * fr;
          const th = i * 2.39996 + e.ph1;
          dot(Math.cos(th) * r, Math.sin(th) * r, 0.20, Math.max(0.8, rScaled * 0.038), cc.red);
        }
      }
    }
    return;
  }

  if (kind === 'daffodil') {
    const N = 6;
    for (let i = 0; i < N; i++) {
      const s = anim.petalSpr(i * 50, 7.5, 14, i);
      if (s <= 0.001) continue;
      const ang = anim.petalAng((i / N) * Math.PI * 2 + e.ph1, i, s);
      const pts = lottiePetalPts(T, rScaled, ang, s, 0.96, 0.48, 0, 0.01, 0.03, 30);
      if (pts) {
        B.fill(pts, cc.red);
        const spine = lottiePetalSpine(T, rScaled, ang, s, 0.96, 0.85, 0.04);
        if (spine && s > 0.4) strokeRange(B, spine, 0, Math.min(1, (s - 0.4) / 0.5), cc.line, lw * 0.65);
      }
    }
    const fr = anim.centerFr(380, 420);
    if (fr > 0 && rScaled > 3) {
      const corona = [];
      for (let k = 0; k <= 32; k++) {
        const th = (k / 32) * Math.PI * 2;
        const r = 0.36 * (1 + 0.07 * Math.sin(th * 6)) * rScaled * fr;
        corona.push(T(Math.cos(th) * r, Math.sin(th) * r, 0.14));
      }
      const col = cc.isDepth ? cc.red : (shadeColor(cc.red, 1.18) || cc.red);
      B.fill(corona, col);
      strokeRange(B, corona, 0, fr, cc.line, lw * 0.85);
      if (rScaled >= 8) {
        fillCirclePoly(B, T, 0.18 * rScaled * fr, 0.18, 18, cc.blue);
        for (let k = 0; k < 3; k++) {
          const th = (k / 3) * Math.PI * 2 + e.ph1 + 0.5;
          dot(Math.cos(th) * 0.10 * fr, Math.sin(th) * 0.10 * fr, 0.22, Math.max(0.9, rScaled * 0.042), cc.line);
        }
      }
    }
    return;
  }

  if (kind === 'tulip') {
    const P = [
      [-0.75, 0.95, 0.52, 0.04],
      [0.75, 0.95, 0.52, 0.04],
      [0.0, 0.98, 0.56, 0.02],
      [-0.38, 0.82, 0.46, 0.09],
      [0.38, 0.82, 0.46, 0.09],
      [0.0, 0.78, 0.48, 0.11],
    ];
    for (let i = 0; i < P.length; i++) {
      const q = P[i];
      const s = anim.petalSpr(i * 60, 6.5, 13, i);
      if (s <= 0.001) continue;
      const ang = anim.petalAng(q[0] + e.ph1, i, s);
      const pts = lottiePetalPts(T, rScaled, ang, s, q[1], q[2], 0, 0.02, q[3], 28);
      if (pts) {
        const col = i >= 3 && !cc.isDepth ? (shadeColor(cc.red, 1.12) || cc.red) : cc.red;
        B.fill(pts, col);
        const spine = lottiePetalSpine(T, rScaled, ang, s, q[1], 0.85, q[3] + 0.01);
        if (spine && s > 0.4) strokeRange(B, spine, 0, Math.min(1, (s - 0.4) / 0.5), cc.line, lw * 0.7);
      }
    }
    const fr = anim.centerFr(450, 420);
    if (fr > 0 && rScaled >= 8) {
      [-0.22, 0, 0.22].forEach((offsetAng, idx) => {
        const ang = anim.petalAng(offsetAng + e.ph1, idx, fr);
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const sx = ca * 0.48 * rScaled * fr;
        const sy = sa * 0.48 * rScaled * fr;
        B.stroke([T(0, 0, 0.14), T(sx, sy, 0.16)], cc.blue, lw * 0.9);
        const px = -sa * 0.06 * rScaled;
        const py = ca * 0.06 * rScaled;
        B.stroke([T(sx - px, sy - py, 0.18), T(sx + px, sy + py, 0.18)], cc.line, lw * 1.5);
      });
    }
    return;
  }

  if (kind === 'dandelion') {
    const tiers = [
      { N: 22, L: 0.96, W: 0.14, teeth: 5, z: 0.03, delay: 0 },
      { N: 16, L: 0.76, W: 0.13, teeth: 4, z: 0.06, delay: 150 },
      { N: 12, L: 0.52, W: 0.12, teeth: 3, z: 0.09, delay: 280 },
    ];
    tiers.forEach((t, tIdx) => {
      for (let i = 0; i < t.N; i++) {
        const s = anim.petalSpr(t.delay + i * 14, 8.5, 15, tIdx * 22 + i);
        if (s <= 0.001) continue;
        const ang = anim.petalAng(((i + (tIdx % 2 ? 0.5 : 0)) / t.N) * Math.PI * 2 + e.ph1, tIdx * 22 + i, s);
        const pts = lottiePetalPts(T, rScaled, ang, s, t.L, t.W, 0, 0, t.z, 24, t.teeth);
        if (pts) {
          const col = tIdx === 1 && !cc.isDepth ? (shadeColor(cc.red, 1.10) || cc.red) : cc.red;
          B.fill(pts, col);
        }
      }
    });
    const fr = anim.centerFr(440, 380);
    if (fr > 0 && rScaled > 3) {
      dot(0, 0, 0.15, Math.max(1.4, rScaled * 0.07 * fr), cc.line);
      if (rScaled >= 8) {
        for (let k = 0; k < 12; k++) {
          const th = (k / 12) * Math.PI * 2 + e.ph1;
          dot(Math.cos(th) * 0.16 * fr, Math.sin(th) * 0.16 * fr, 0.18, Math.max(0.8, rScaled * 0.035), cc.blue);
        }
      }
    }
    return;
  }

  if (kind === 'carnation') {
    const tiers = [
      { N: 12, L: 0.94, W: 0.52, ruff: 0.12, teeth: 6, z: 0.03, delay: 0 },
      { N: 10, L: 0.76, W: 0.48, ruff: 0.13, teeth: 5, z: 0.07, delay: 140 },
      { N: 8, L: 0.58, W: 0.42, ruff: 0.14, teeth: 4, z: 0.11, delay: 260 },
      { N: 6, L: 0.40, W: 0.36, ruff: 0.15, teeth: 3, z: 0.15, delay: 380 },
    ];
    tiers.forEach((t, tIdx) => {
      for (let i = 0; i < t.N; i++) {
        const s = anim.petalSpr(t.delay + i * 20, 7.5, 14, tIdx * 12 + i);
        if (s <= 0.001) continue;
        const ang = anim.petalAng(((i + (tIdx % 2 ? 0.5 : 0)) / t.N) * Math.PI * 2 + e.ph1, tIdx * 12 + i, s);
        const pts = lottiePetalPts(T, rScaled, ang, s, t.L, t.W, 0, t.ruff, t.z, 36, t.teeth);
        if (pts) {
          const col = tIdx % 2 === 1 && !cc.isDepth ? (shadeColor(cc.red, 1.12) || cc.red) : cc.red;
          B.fill(pts, col);
        }
      }
    });
    lottieStamens(B, T, dot, rScaled, a, e, 6, 0.22, 450, cc, lw, anim);
    return;
  }

  if (kind === 'clover') {
    const leafAngs = [Math.PI * 0.5, Math.PI * 1.15, Math.PI * 1.85];
    leafAngs.forEach((lAng, idx) => {
      const s = anim.petalSpr(idx * 40, 8, 14, idx);
      if (s <= 0.001) return;
      const ang = anim.petalAng(lAng + e.ph1, idx, s);
      const pts = lottiePetalPts(T, rScaled, ang, s, 0.46, 0.40, 0.14, 0.01, 0.02, 24);
      if (pts) {
        B.fill(pts, cc.blue);
        if (s > 0.45 && rScaled >= 10) {
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const mid = 0.24 * rScaled * s;
          const px = -sa * 0.10 * rScaled * s;
          const py = ca * 0.10 * rScaled * s;
          B.stroke([T(ca * mid - px, sa * mid - py, 0.04), T(ca * mid, sa * mid, 0.04), T(ca * mid + px, sa * mid + py, 0.04)], cc.line, lw * 0.6);
        }
      }
    });
    const N = 24;
    for (let i = 0; i < N; i++) {
      const s = anim.petalSpr(150 + i * 16, 8, 14, i + 3);
      if (s <= 0.001) continue;
      const u = i / (N - 1);
      const ang = anim.petalAng(-Math.PI * 0.78 + u * Math.PI * 1.56 + e.ph1, i + 3, s);
      const len = (0.75 + 0.22 * Math.sin(u * Math.PI)) * (i % 2 === 0 ? 0.96 : 0.82);
      const pts = lottiePetalPts(T, rScaled, ang, s, len, 0.18, 0, 0.02, 0.06 + (i % 3) * 0.02, 22);
      if (pts) {
        const col = i % 2 === 1 && !cc.isDepth ? (shadeColor(cc.red, 1.15) || cc.red) : cc.red;
        B.fill(pts, col);
        if (s > 0.5 && rScaled >= 8) {
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const d = len * rScaled * s * 0.95;
          dot(ca * d, sa * d, 0.12, Math.max(0.7, rScaled * 0.028), cc.line);
        }
      }
    }
    return;
  }

  if (kind === 'lotus') {
    const tiers = [
      { N: 5, L: 0.94, W: 0.44, z: 0.03, delay: 0 },
      { N: 4, L: 0.80, W: 0.38, z: 0.07, delay: 180 },
      { N: 3, L: 0.64, W: 0.32, z: 0.11, delay: 340 },
    ];
    tiers.forEach((tier, tIdx) => {
      for (let i = 0; i < tier.N; i++) {
        const s = anim.petalSpr(tier.delay + i * 40, 6.5, 13, tIdx * 6 + i);
        if (s <= 0.001) continue;
        const ang = anim.petalAng(((i + (tier.N % 2 === 0 ? 0.5 : 0)) / tier.N) * Math.PI * 2 + e.ph1, tIdx * 6 + i, s);
        const pts = lottiePetalPts(T, rScaled, ang, s, tier.L, tier.W, -0.09, 0, tier.z, 28);
        if (pts) {
          B.fill(pts, cc.red);
          const spine = lottiePetalSpine(T, rScaled, ang, s, tier.L, 0.82, tier.z + 0.01);
          if (spine && s > 0.4) strokeRange(B, spine, 0, Math.min(1, (s - 0.4) / 0.5), cc.line, lw * 0.65);
        }
      }
    });
    const fr = anim.centerFr(500, 400);
    if (fr > 0 && rScaled > 4) {
      fillCirclePoly(B, T, 0.24 * rScaled * fr, 0.18, 22, cc.line);
      if (rScaled >= 10) {
        for (let i = 0; i < 7; i++) {
          const th = (i / 7) * Math.PI * 2 + e.ph1;
          dot(Math.cos(th) * 0.13 * fr, Math.sin(th) * 0.13 * fr, 0.22, Math.max(0.8, rScaled * 0.04), cc.blue);
        }
        dot(0, 0, 0.24, Math.max(1.0, rScaled * 0.05), cc.red);
      }
    }
    return;
  }

  if (kind === 'cosmos') {
    const N = 8;
    for (let i = 0; i < N; i++) {
      const s = anim.petalSpr(i * 40, 8.5, 15, i);
      if (s <= 0.001) continue;
      const ang = anim.petalAng((i / N) * Math.PI * 2 + e.ph1, i, s);
      const pts = lottiePetalPts(T, rScaled, ang, s, 0.94, 0.52, 0.12, 0.04, 0.05, 30);
      if (pts) {
        B.fill(pts, cc.red);
        const spine = lottiePetalSpine(T, rScaled, ang, s, 0.94, 0.80, 0.07);
        if (spine && s > 0.45) strokeRange(B, spine, 0, Math.min(1, (s - 0.45) / 0.5), cc.line, lw * 0.6);
      }
    }
    lottieStamens(B, T, dot, rScaled, a, e, 8, 0.24, 380, cc, lw, anim);
    return;
  }

  return drawPoppy(B, cx, cy, R, rot, e, a, tl, cc, flowerAnim);
}

/** Paint the small botanical favicon / brand mark. */
export function paintLogoMark(g, k, pc, shadowSprite) {
  g.setTransform(k, 0, 0, k, 0, 0);
  const B = createCanvasBackend(g, shadowSprite);
  const C = pc.C;
  B.stroke([[22, 42], [20.5, 33], [22, 25]], C.blue, 2.2);
  drawLeaf(B, 21, 36, -0.5, 12, 0.3, C);
  drawLeaf(B, 21.5, 31, -2.6, 10, -0.3, C);
  drawRose(B, 22, 15, 13, 0.15, { ph1: 1.2, ph2: 2.1, turns: 2.2 }, 5000, null, C, 'unfurl', true);
}
