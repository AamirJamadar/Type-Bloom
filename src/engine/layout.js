import { CFG, FONT } from './constants.js';

/** Measure normalized character advance width relative to font size S. */
export function measureCharWidth(measureCtx, cache, ch, fontString = FONT) {
  if (cache && cache[ch] != null) return cache[ch];
  if (!measureCtx) return cache ? (cache[ch] = ch === ' ' ? 0.35 : 0.6) : (ch === ' ' ? 0.35 : 0.6);
  measureCtx.font = `700 100px ${fontString || FONT}`;
  let w = measureCtx.measureText(ch).width / 100;
  if (!w || w <= 0) w = ch === ' ' ? 0.35 : 0.6;
  if (ch === ' ') w *= 1.4;
  return cache ? (cache[ch] = w) : w;
}

/** Core word-wrapping and font-sizing algorithm for both Type and Poster modes. */
export function layoutCore(A, W, H, prevWrapped, tall, measureFn, scale = 1.0) {
  const isMobile = W < 600;
  const clampedScale = Math.max(0.5, Math.min(2.0, Number.isFinite(scale) ? scale : 1.0));
  const maxW = (isMobile ? W * 0.72 : W * 0.82) * Math.min(1.15, Math.max(0.8, Math.sqrt(clampedScale)));
  const S0 = Math.min(H * 0.28, isMobile ? W * 0.24 : H * 0.28) * clampedScale;
  const LH = CFG.lineHeight;
  const ws = A.map((l) => (l.br ? 0 : measureFn(l.ch)));

  const words = [];
  let cur = null;
  A.forEach((l, i) => {
    if (l.br) {
      if (cur) { words.push(cur); cur = null; }
      words.push({ br: true, idx: [i] });
    } else if (l.ch === ' ') {
      if (cur) { words.push(cur); cur = null; }
      words.push({ sp: true, idx: [i] });
    } else {
      if (!cur) cur = { idx: [] };
      cur.idx.push(i);
    }
  });
  if (cur) words.push(cur);

  const lineW = (li, S) => {
    let e = li.length;
    while (e > 0 && A[li[e - 1]].ch === ' ') e--;
    let w = 0;
    for (let k = 0; k < e; k++) w += ws[li[k]];
    return w * S;
  };

  const wrap = (S) => {
    const lines = [[]];
    let lw = 0;
    for (const w of words) {
      if (w.br) {
        lines.push([]);
        lw = 0;
        lines[lines.length - 1].push(...w.idx);
        continue;
      }
      const ww = w.idx.reduce((s, i) => s + ws[i], 0) * S;
      if (!w.sp && lw > 0 && lw + ww > maxW) {
        lines.push([]);
        lw = 0;
      }
      lines[lines.length - 1].push(...w.idx);
      lw += ww;
    }
    return lines;
  };

  let lines = [A.map((_, i) => i)];
  const unit = lineW(lines[0], 1);
  let S = unit > 0 ? Math.min(S0, maxW / unit) : S0;
  const multi = words.filter((w) => !w.sp && !w.br).length > 1;
  const hasBr = words.some((w) => w.br);
  let wrapped = hasBr || (multi && (tall || S < H * 0.1 || (prevWrapped && S < H * 0.14)));

  if (wrapped) {
    let lo = H * 0.03 * clampedScale;
    let hi = (isMobile ? Math.min(H * 0.12, W * 0.18) : H * 0.15) * clampedScale;
    for (let k = 0; k < 22; k++) {
      const mid = (lo + hi) / 2;
      const ls = wrap(mid);
      const ok = ls.every((li) => lineW(li, mid) <= maxW) && ls.length * LH * mid <= H * 0.82;
      if (ok) lo = mid;
      else hi = mid;
    }
    S = lo;
    lines = wrap(S);
    if (lines.length < 2 && !hasBr) wrapped = false;
  } else {
    lines = wrap(S);
  }

  const n = lines.length;
  const lh = LH * S;
  lines.forEach((li, k) => {
    let x = W / 2 - lineW(li, S) / 2;
    const y = H / 2 + (k - (n - 1) / 2) * lh + 0.33 * S;
    li.forEach((i) => {
      const l = A[i];
      const w = ws[i] * S;
      l.tx = x + w / 2;
      l.ty = y;
      l.tw = w;
      l.line = k;
      x += w;
    });
  });

  return { S, wrapped, n };
}

/** Fit laid-out letters and botanical bounding boxes safely inside the viewport. */
export function computeLayout(engine, W, H, isTouch = false, hasKb = false, snap = false) {
  if (!W || !H || W <= 0 || H <= 0) {
    W = (typeof window !== 'undefined' ? window.innerWidth : 1200) || 1200;
    H = (typeof window !== 'undefined' ? window.innerHeight : 800) || 800;
  }
  engine.W = W;
  engine.H = H;
  const A = engine.letters.filter((l) => !l.dead);
  const isMobile = W < 600 || isTouch;
  const scale = (engine.settings && engine.settings.fontSizeScale) || 1.0;
  const res = engine.layoutCore(A, W, H, engine.wrapped, isMobile || H > W * 1.25, scale);
  engine.wrapped = res.wrapped;

  const topPad = isMobile ? 64 : 50;
  const botPad = hasKb ? 24 : isMobile ? 150 : 80;
  const sidePad = isMobile ? Math.max(12, W * 0.04) : Math.max(16, 32 - (scale - 1) * 20);

  const availW = Math.max(100, W - sidePad * 2);
  const availH = Math.max(100, H - topPad - botPad);
  const targetCenterX = W / 2;
  const targetCenterY = topPad + availH / 2;

  const baselineShift = targetCenterY - H / 2;
  A.forEach((l) => { l.ty += baselineShift; });

  let S = res.S;
  if (A.length > 0) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const addP = (l, x, y, r) => {
      const X = l.tx + x * S;
      const Y = l.ty + y * S;
      const R = (r || 0) * S;
      x0 = Math.min(x0, X - R);
      x1 = Math.max(x1, X + R);
      y0 = Math.min(y0, Y - R);
      y1 = Math.max(y1, Y + R);
    };

    for (const l of A) {
      if (l.ch === ' ') continue;
      addP(l, -l.tw / S / 2, -0.75);
      addP(l, l.tw / S / 2, 0.1);
      const all = [...(l.els || []), ...(l.endEls || [])];
      for (const e of all) {
        if (e.t === 'stem') (e.pts || []).forEach((q) => addP(l, q[0], q[1], 0.03));
        else if (e.t === 'leaf') addP(l, e.x, e.y, e.L || 0.1);
        else if (e.t === 'rose') addP(l, e.x, e.y, (e.R || 12) / S);
      }
    }

    if (x0 < x1 && y0 < y1) {
      const gw = x1 - x0;
      const gh = y1 - y0;
      const fitW = availW / gw;
      const fitH = availH / gh;
      const fit = Math.min(1, fitW, fitH);
      if (fit < 1) {
        S *= fit;
        const ox = targetCenterX - (x0 + gw / 2) * fit;
        const oy = targetCenterY - (y0 + gh / 2) * fit;
        A.forEach((l) => {
          l.tx = l.tx * fit + ox;
          l.ty = l.ty * fit + oy;
          l.tw *= fit;
        });
      }
    }
  }

  A.forEach((l) => {
    if (l.x == null || !isFinite(l.x)) {
      l.x = l.tx;
      l.y = l.ty;
    }
  });

  const last = A[A.length - 1];
  engine.St = S;
  engine.ctx_ = last ? (last.br ? last.tx : last.tx + last.tw / 2 + 0.07 * S) : W / 2;
  engine.cty = last ? last.ty - 0.33 * S : targetCenterY;

  if (snap || !engine.Sd || engine.Sd < 10) {
    engine.Sd = S;
    engine.cx = engine.ctx_;
    engine.cy = engine.cty;
    A.forEach((l) => { l.x = l.tx; l.y = l.ty; });
  }
}
