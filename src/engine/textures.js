// Procedural Paper Backdrops for Type Garden
// Generates lightweight tileable textures (watercolor, washi, parchment, linen)

const textureCache = new Map();

export const TEXTURE_OPTIONS = [
  { id: 'none', label: 'Clean Matte', sub: 'Pure minimalist backdrop' },
  { id: 'watercolor', label: 'Cold-Press Watercolor', sub: 'Tactile cotton paper tooth' },
  { id: 'washi', label: 'Mulberry Washi', sub: 'Japanese handmade fibers' },
  { id: 'parchment', label: 'Vintage Parchment', sub: 'Botanical manuscript warmth' },
  { id: 'linen', label: 'Woven Linen', sub: 'Textured canvas weave' },
];

function createTileCanvas(size = 256) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

export function getPaperPattern(g, textureId = 'none') {
  if (!g || !textureId || textureId === 'none' || typeof document === 'undefined') return null;

  if (textureCache.has(textureId)) {
    const tile = textureCache.get(textureId);
    return g.createPattern(tile, 'repeat');
  }

  const size = 256;
  const tile = createTileCanvas(size);
  if (!tile) return null;
  const ctx = tile.getContext('2d');

  if (textureId === 'watercolor') {
    // Cold-press stipple & paper grain
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const noise = (Math.random() - 0.5) * 28;
      const v = Math.max(0, Math.min(255, 128 + noise));
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = Math.floor(Math.random() * 22 + 8); // Very subtle alpha
    }
    ctx.putImageData(imgData, 0, 0);

    // Add faint watercolor washes
    for (let k = 0; k < 12; k++) {
      const cx = Math.random() * size;
      const cy = Math.random() * size;
      const r = 20 + Math.random() * 40;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0.03)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (textureId === 'washi') {
    // Washi handmade paper fibers
    ctx.fillStyle = 'rgba(255, 255, 255, 0.01)';
    ctx.fillRect(0, 0, size, size);

    // Random scattered organic mulberry fibers
    for (let i = 0; i < 70; i++) {
      const x0 = Math.random() * size;
      const y0 = Math.random() * size;
      const len = 8 + Math.random() * 24;
      const ang = Math.random() * Math.PI * 2;
      const curve = (-0.4 + Math.random() * 0.8);

      ctx.beginPath();
      ctx.moveTo(x0, y0);
      const mx = x0 + Math.cos(ang) * (len * 0.5) + Math.cos(ang + Math.PI / 2) * (curve * 10);
      const my = y0 + Math.sin(ang) * (len * 0.5) + Math.sin(ang + Math.PI / 2) * (curve * 10);
      const ex = x0 + Math.cos(ang) * len;
      const ey = y0 + Math.sin(ang) * len;
      ctx.quadraticCurveTo(mx, my, ex, ey);

      ctx.strokeStyle = Math.random() > 0.4 ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.06)';
      ctx.lineWidth = 0.6 + Math.random() * 0.8;
      ctx.stroke();
    }
  } else if (textureId === 'parchment') {
    // Aged parchment vignette & warm grain
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const x = (i / 4) % size;
      const y = Math.floor((i / 4) / size);
      const dx = (x - size / 2) / (size / 2);
      const dy = (y - size / 2) / (size / 2);
      const dist = Math.sqrt(dx * dx + dy * dy);

      const noise = (Math.random() - 0.5) * 20;
      data[i] = 230 + noise;
      data[i + 1] = 210 + noise;
      data[i + 2] = 180 + noise;
      data[i + 3] = Math.floor(dist * 18 + Math.random() * 8);
    }
    ctx.putImageData(imgData, 0, 0);
  } else if (textureId === 'linen') {
    // Fine woven canvas
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 0.8;
    for (let x = 0; x < size; x += 4) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.03)';
    for (let y = 0; y < size; y += 4) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
  }

  textureCache.set(textureId, tile);
  return g.createPattern(tile, 'repeat');
}
