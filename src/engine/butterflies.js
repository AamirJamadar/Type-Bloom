import { eo } from './utils.js';

/** Render a butterfly at (x, y) with wing openness o in [0, 1]. */
export function drawButterfly(B, x, y, s, ang, o, C) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const T = (px, py) => [x + (px * ca - py * sa) * s, y + (px * sa + py * ca) * s];

  const wing = (cx, cy, rx, ry, a, side) => {
    const pts = [];
    const c = Math.cos(a);
    const sn = Math.sin(a);
    for (let k = 0; k < 22; k++) {
      const th = (k / 22) * Math.PI * 2;
      const r = 1 + 0.08 * Math.sin(th * 3);
      const lx = Math.cos(th) * rx * r;
      const ly = Math.sin(th) * ry * r;
      pts.push(T(side * (cx + lx * c - ly * sn) * (0.12 + 0.88 * o), cy + lx * sn + ly * c));
    }
    return pts;
  };

  for (const sd of [-1, 1]) {
    B.fill(wing(0.46, 0.28, 0.36, 0.3, 0.5 * sd * sd, sd), C.text);
    B.fill(wing(0.55, -0.32, 0.55, 0.36, -0.55, sd), C.text);
    if (o > 0.35) B.fill(wing(0.66, -0.4, 0.13, 0.11, 0, sd), C.red);
  }

  const body = [];
  for (let k = 0; k < 18; k++) {
    const th = (k / 18) * Math.PI * 2;
    body.push(T(Math.cos(th) * 0.08, Math.sin(th) * 0.48));
  }
  B.fill(body, C.blue);

  const lw = Math.max(0.8, s * 0.05);
  B.stroke([T(0, -0.42), T(-0.14, -0.72), T(-0.24, -0.86)], C.blue, lw);
  B.stroke([T(0, -0.42), T(0.14, -0.72), T(0.24, -0.86)], C.blue, lw);
}

/** Spawn a butterfly flying toward the nearest unoccupied flower perch. */
export function spawnButterfly(engine, cx, cy, W, H) {
  if (engine.flies.length >= 6) {
    const o = engine.flies.find((f) => f.st !== 'leave');
    if (o) flyOffButterfly(o, W, H);
  }
  const taken = new Set(engine.flies.filter((f) => f.st !== 'leave').map((f) => f.pid));
  let best = null;
  let bd = 1e9;
  for (const p of engine.perch) {
    if (taken.has(p.id)) continue;
    const d = Math.hypot(p.x - cx, p.y - cy);
    if (d < bd) { bd = d; best = p; }
  }
  const left = cx < W / 2;
  const sz = Math.max(9, engine.Sd * 0.09);
  engine.flies.push({
    x: left ? -40 : W + 40,
    y: cy + (Math.random() - 0.5) * H * 0.4,
    vx: 0,
    vy: 0,
    st: best ? 'fly' : 'wander',
    pid: best ? best.id : null,
    hx: cx,
    hy: cy,
    t0: performance.now(),
    ph: Math.random() * 6,
    sz,
    seed: Math.random() * 100,
    ang: 0,
  });
}

/** Send a butterfly flying off-screen. */
export function flyOffButterfly(f, W, H) {
  f.st = 'leave';
  f.pid = null;
  f.ex = f.x < W / 2 ? -80 : W + 80;
  f.ey = f.y - H * 0.3;
}

/** Update and render all active Type Mode butterflies. */
export function drawButterflies(engine, B, now, C, W, H) {
  const dt = Math.min(48, now - (engine._fl || now));
  engine._fl = now;
  const byId = {};
  for (const p of engine.perch) byId[p.id] = p;

  engine.flies = engine.flies.filter((f) => {
    const t = (now - f.t0) / 1000;
    let tx, ty;
    if (f.st === 'sit' || f.st === 'fly') {
      const p = byId[f.pid];
      if (!p) {
        flyOffButterfly(f, W, H);
      } else {
        tx = p.x + p.R * 0.05;
        ty = p.y - p.R * 0.55;
      }
    }
    if (f.st === 'wander') {
      tx = f.hx + Math.sin(t * 1.3 + f.seed) * 70;
      ty = f.hy + Math.sin(t * 2.1 + f.seed) * 40;
      if (t > 3.5) flyOffButterfly(f, W, H);
    }
    if (f.st === 'leave') {
      tx = f.ex;
      ty = f.ey;
    }

    if (f.st === 'sit') {
      if (now > f.until) {
        flyOffButterfly(f, W, H);
        return true;
      }
      f.x += (tx - f.x) * 0.35;
      f.y += (ty - f.y) * 0.35;
      f.ang *= 0.85;
      f.ph += dt * 0.004;
      const burst = Math.sin((now / 1000) * 0.9 + f.seed) > 0.75;
      f.open = burst
        ? 0.2 + 0.8 * Math.abs(Math.cos((now / 1000) * 9 + f.seed))
        : 0.25 + 0.15 * Math.sin(f.ph);
    } else {
      const dx = tx - f.x;
      const dy = ty - f.y;
      const d = Math.hypot(dx, dy) || 1;
      const sp = f.st === 'leave' ? 0.42 : Math.min(0.34, 0.06 + d * 0.0016);
      const flut = Math.sin(t * 7 + f.seed) * 0.12;
      const wob = Math.cos(t * 4.3 + f.seed) * 0.1;
      const ax = (dx / d) * sp + wob - f.vx;
      const ay = (dy / d) * sp + flut - f.vy;
      f.vx += (ax * 0.06 * dt) / 16;
      f.vy += (ay * 0.06 * dt) / 16;
      f.x += f.vx * dt;
      f.y += f.vy * dt + Math.sin(t * 13 + f.seed) * 0.6;
      f.ang += (Math.max(-0.5, Math.min(0.5, f.vx * 1.4)) - f.ang) * 0.1;
      f.open = Math.abs(Math.cos(t * 17 + f.seed));
      if (f.st === 'fly' && d < 5) {
        f.st = 'sit';
        f.ph = 0;
        f.until = now + 3000 + Math.random() * 3500;
      }
      if (f.st === 'leave' && (f.x < -60 || f.x > W + 60 || f.y < -60)) return false;
    }

    drawButterfly(B, f.x, f.y, f.sz, f.ang, f.open, C);
    return true;
  });
}

/** Deterministic butterfly tour path used by the Poster Mode "Visitor" preset. */
export function drawPosterButterfly(perch, B, tt, P, C) {
  const ps = perch.slice().sort((a, b) => a.x - b.x);
  if (!ps.length) return;
  const p1 = ps[Math.floor(ps.length * 0.25)];
  const p2 = ps[Math.min(ps.length - 1, Math.floor(ps.length * 0.75))];
  const A = [-80, P.PH * 0.28];
  const s1 = [p1.x, p1.y - p1.R * 0.55];
  const s2 = [p2.x, p2.y - p2.R * 0.55];
  const E = [P.PW + 80, P.PH * 0.24];
  const sz = Math.max(12, P.S * 0.09);
  const t = tt / 1000;
  const clampEo = (v) => eo(Math.max(0, Math.min(1, v)));
  const leg = (a, b, u, lift) => {
    const e = clampEo(u);
    return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e - Math.sin(e * Math.PI) * lift];
  };

  let p;
  let flying = true;
  let vx = 0;
  if (t < 1.8) { p = leg(A, s1, t / 1.8, 160); vx = 1; }
  else if (t < 3.4) { p = s1; flying = false; }
  else if (t < 4.6) { p = leg(s1, s2, (t - 3.4) / 1.2, 140); vx = s2[0] > s1[0] ? 1 : -1; }
  else if (t < 5.8) { p = s2; flying = false; }
  else { p = leg(s2, E, (t - 5.8) / 1.2, 60); vx = 1; }

  let o, ang;
  if (flying) {
    o = Math.abs(Math.cos(t * 17));
    p = [p[0] + Math.sin(t * 7) * 6, p[1] + Math.sin(t * 13) * 4];
    ang = vx * 0.3;
  } else {
    const burst = (t > 2.4 && t < 2.8) || (t > 5 && t < 5.3);
    o = burst ? 0.2 + 0.8 * Math.abs(Math.cos(t * 9)) : 0.3 + 0.1 * Math.sin(t * 3);
    ang = 0;
  }
  drawButterfly(B, p[0], p[1], sz, ang, o, C);
}
