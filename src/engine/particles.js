function getFireflySprite() {
  if (typeof document === 'undefined') return null;
  if (ParticleSystem._fireflySprite) return ParticleSystem._fireflySprite;
  const size = 64;
  const half = size / 2;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 245, 170, 0.85)');
  grad.addColorStop(0.35, 'rgba(255, 220, 80, 0.45)');
  grad.addColorStop(1, 'rgba(255, 200, 50, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(half, half, half, 0, Math.PI * 2);
  ctx.fill();
  ParticleSystem._fireflySprite = cv;
  return cv;
}

function drawPetal2D(g, p, petalColor, highlightColor) {
  const sx = Math.sin(p.tilt);
  g.save();
  g.translate(p.x, p.y);
  g.rotate(p.angle);
  g.scale(Math.max(0.12, Math.abs(sx)), 1);

  g.globalAlpha = p.opacity;
  g.fillStyle = sx > 0 ? petalColor : highlightColor;

  // Draw delicate tear-shaped flower petal
  g.beginPath();
  g.moveTo(0, -p.size * 1.1);
  g.bezierCurveTo(p.size * p.aspect, -p.size * 0.6, p.size * p.aspect * 1.2, p.size * 0.4, 0, p.size);
  g.bezierCurveTo(-p.size * p.aspect * 1.2, p.size * 0.4, -p.size * p.aspect, -p.size * 0.6, 0, -p.size * 1.1);
  g.fill();

  g.restore();
}

function drawFirefly2D(g, f, pulse, sprite) {
  if (pulse <= 0.05) return;

  const glowR = f.glowRadius * pulse;
  if (sprite) {
    g.globalAlpha = pulse;
    g.drawImage(sprite, f.x - glowR, f.y - glowR, glowR * 2, glowR * 2);
  } else {
    g.fillStyle = `rgba(255, 235, 120, ${0.45 * pulse})`;
    g.beginPath();
    g.arc(f.x, f.y, glowR, 0, Math.PI * 2);
    g.fill();
  }

  // Tiny white hot core
  g.globalAlpha = 0.9 * pulse;
  g.fillStyle = '#FFFFFF';
  g.beginPath();
  g.arc(f.x, f.y, f.baseRadius * 0.6, 0, Math.PI * 2);
  g.fill();
}

// Atmospheric Particle Systems for Type Garden
// Falling flower petals, glowing fireflies, and watering can splashes

export class ParticleSystem {
  constructor() {
    this.petals = [];
    this.fireflies = [];
    this.splashes = [];
    this.maxPetals = 28;
    this.maxFireflies = 24;
    this.wind = 0;
    this.windTarget = 0;
  }

  init(W, H) {
    this.petals = [];
    this.fireflies = [];
    this.splashes = [];

    // Initialize petals
    for (let i = 0; i < this.maxPetals; i++) {
      this.petals.push(this.createPetal(W, H, true));
    }

    // Initialize fireflies
    for (let i = 0; i < this.maxFireflies; i++) {
      this.fireflies.push(this.createFirefly(W, H));
    }
  }

  createPetal(W, H, randomY = false) {
    return {
      x: Math.random() * (W || 1200),
      y: randomY ? Math.random() * (H || 800) : -30,
      size: 7 + Math.random() * 9,
      vx: -0.3 + Math.random() * 0.6,
      vy: 0.6 + Math.random() * 0.9,
      angle: Math.random() * Math.PI * 2,
      angVel: (-0.03 + Math.random() * 0.06),
      tilt: Math.random() * Math.PI,
      tiltVel: 0.02 + Math.random() * 0.035,
      opacity: 0.55 + Math.random() * 0.35,
      aspect: 0.5 + Math.random() * 0.3, // petal roundness
    };
  }

  createFirefly(W, H) {
    return {
      x: Math.random() * (W || 1200),
      y: Math.random() * (H || 800),
      vx: -0.4 + Math.random() * 0.8,
      vy: -0.3 + Math.random() * 0.6,
      baseRadius: 2.0 + Math.random() * 2.2,
      glowRadius: 10 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      pulseSpeed: 1.2 + Math.random() * 1.8,
      wanderTimer: Math.random() * 100,
    };
  }

  addSplash(x, y, count = 6) {
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * 0.8 + Math.random() * Math.PI * 0.6;
      const speed = 1.8 + Math.random() * 3.5;
      this.splashes.push({
        x: x + (-4 + Math.random() * 8),
        y: y + (-4 + Math.random() * 8),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 1.5 + Math.random() * 2.2,
        life: 1.0,
        decay: 0.025 + Math.random() * 0.03,
      });
    }
  }

  cloneState() {
    const copy = new ParticleSystem();
    copy.maxPetals = this.maxPetals;
    copy.maxFireflies = this.maxFireflies;
    copy.wind = this.wind;
    copy.windTarget = this.windTarget;
    copy.petals = this.petals.map((p) => ({ ...p }));
    copy.fireflies = this.fireflies.map((f) => ({ ...f }));
    copy.splashes = [];
    return copy;
  }

  update(dt, W, H, weather = 'petals', stepScale = 1) {
    if (weather === 'off') return;
    const step = Math.max(0.1, Math.min(4, Number(stepScale) || 1));

    // Wind dynamics
    this.windTarget += (-0.02 + Math.random() * 0.04) * step;
    this.windTarget = Math.max(-0.6, Math.min(0.6, this.windTarget));
    this.wind += (this.windTarget - this.wind) * Math.min(1, 0.02 * step);

    // Update Petals
    if (weather === 'petals') {
      for (const p of this.petals) {
        p.angle += p.angVel * step;
        p.tilt += p.tiltVel * step;
        p.x += (p.vx + this.wind + Math.sin(p.tilt) * 0.6) * step;
        p.y += p.vy * step;

        // Wrap or respawn
        if (p.y > H + 40) {
          Object.assign(p, this.createPetal(W, H, false));
        }
        if (p.x < -40) p.x = W + 30;
        if (p.x > W + 40) p.x = -30;
      }
    }

    // Update Fireflies
    if (weather === 'fireflies') {
      for (const f of this.fireflies) {
        f.wanderTimer += 0.04 * step;
        f.vx += Math.sin(f.wanderTimer * 0.7) * 0.04 * step;
        f.vy += Math.cos(f.wanderTimer * 0.5) * 0.04 * step;
        f.vx = Math.max(-0.9, Math.min(0.9, f.vx));
        f.vy = Math.max(-0.7, Math.min(0.7, f.vy));

        f.x += f.vx * step;
        f.y += f.vy * step;

        if (f.x < -30) f.x = W + 20;
        if (f.x > W + 30) f.x = -20;
        if (f.y < -30) f.y = H + 20;
        if (f.y > H + 30) f.y = -20;
      }
    }

    // Update Water Splashes
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const s = this.splashes[i];
      s.x += s.vx * step;
      s.y += s.vy * step;
      s.vy += 0.16 * step; // gravity
      s.life -= s.decay * step;
      if (s.life <= 0) {
        this.splashes.splice(i, 1);
      }
    }
  }

  drawVector(B, weather = 'petals', palObj, nowSec = null) {
    if (!B || weather === 'off') return;
    const petalColor = (palObj && palObj.C && palObj.C.red) || '#FF6B8B';
    const highlightColor = (palObj && palObj.C && palObj.C.line) || '#FFE4E8';

    if (weather === 'petals') {
      for (const p of this.petals) {
        const sx = Math.sin(p.tilt);
        const rx = Math.max(0.12, Math.abs(sx)) * p.size * p.aspect;
        const cos = Math.cos(p.angle);
        const sin = Math.sin(p.angle);
        const localPts = [
          [0, -p.size * 1.1],
          [rx * 0.92, -p.size * 0.45],
          [rx * 1.05, p.size * 0.28],
          [0, p.size],
          [-rx * 1.05, p.size * 0.28],
          [-rx * 0.92, -p.size * 0.45],
        ];
        const pts = localPts.map(([lx, ly]) => [
          p.x + lx * cos - ly * sin,
          p.y + lx * sin + ly * cos,
        ]);
        B.setAlpha(p.opacity);
        B.fill(pts, sx > 0 ? petalColor : highlightColor);
      }
      B.setAlpha(1);
    }

    if (weather === 'fireflies') {
      const now = nowSec != null ? nowSec : (typeof performance !== 'undefined' ? performance.now() * 0.001 : 0);
      const circlePts = (cx, cy, radius, steps = 12) => {
        const pts = [];
        for (let k = 0; k < steps; k++) {
          const a = (k / steps) * Math.PI * 2;
          pts.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
        }
        return pts;
      };
      for (const f of this.fireflies) {
        const pulse = 0.4 + 0.6 * Math.sin(now * f.pulseSpeed + f.phase);
        if (pulse <= 0.05) continue;
        const outerR = f.glowRadius * pulse;
        const midR = outerR * 0.45;
        B.setAlpha(0.28 * pulse);
        B.fill(circlePts(f.x, f.y, outerR), '#FFDC50');
        B.setAlpha(0.55 * pulse);
        B.fill(circlePts(f.x, f.y, midR, 10), '#FFF5AA');
        B.setAlpha(0.9 * pulse);
        B.fill(circlePts(f.x, f.y, f.baseRadius * 0.6, 8), '#FFFFFF');
      }
      B.setAlpha(1);
    }
  }

  draw(g, W, H, weather = 'petals', palObj, nowSec = null) {
    const petalColor = (palObj && palObj.C && palObj.C.red) || '#FF6B8B';
    const highlightColor = (palObj && palObj.C && palObj.C.line) || '#FFE4E8';

    // Draw Petals
    if (weather === 'petals') {
      g.save();
      for (const p of this.petals) {
        drawPetal2D(g, p, petalColor, highlightColor);
      }
      g.restore();
    }

    // Draw Fireflies
    if (weather === 'fireflies') {
      g.save();
      const now = nowSec != null ? nowSec : performance.now() * 0.001;
      const sprite = getFireflySprite();
      for (const f of this.fireflies) {
        const pulse = 0.4 + 0.6 * Math.sin(now * f.pulseSpeed + f.phase);
        drawFirefly2D(g, f, pulse, sprite);
      }
      g.restore();
    }

    // Draw Splashes (Watering can droplets)
    if (this.splashes.length > 0) {
      g.save();
      for (const s of this.splashes) {
        g.globalAlpha = Math.max(0, s.life * 0.85);
        g.fillStyle = '#67E8F9';
        g.beginPath();
        g.arc(s.x, s.y, s.radius * s.life, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
  }
}
