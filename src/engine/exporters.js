import { PAL, FONT_OPTIONS } from './constants.js';
import { tracePath } from './utils.js';

/** Trigger a browser download for a Blob. */
export function downloadBlob(blob, name) {
  if (typeof document === 'undefined' || !document.createElement) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/** Save a canvas snapshot as PNG. */
export function saveCanvasPNG(canvas, filename = 'garden.png') {
  canvas.toBlob((b) => b && downloadBlob(b, filename));
}

/** Build an SVG string from a render callback and download it. */
export function exportSVGDocument({
  width,
  height,
  palette,
  letters,
  renderToBackend,
  filename = 'garden.svg',
  fontId = 'fraunces',
}) {
  const parts = [];
  const n = (v) => Math.round(v * 100) / 100;
  const pb = () => ({
    d: '',
    moveTo(x, y) { this.d += `M${n(x)} ${n(y)}`; },
    lineTo(x, y) { this.d += `L${n(x)} ${n(y)}`; },
    quadraticCurveTo(a, b, x, y) { this.d += `Q${n(a)} ${n(b)} ${n(x)} ${n(y)}`; },
    closePath() { this.d += 'Z'; },
  });
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const fontOpt = FONT_OPTIONS.find((f) => f.id === fontId) || FONT_OPTIONS[0];
  const svgFontFamily = fontOpt.family.replace(/"/g, "'");
  const fontImportUrl = fontOpt.googleFont
    ? `https://fonts.googleapis.com/css2?family=${fontOpt.googleFont}&amp;display=swap`
    : 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,700&amp;display=swap';

  let currentAlpha = 1;
  let currentBlendMode = null;

  const B = {
    setAlpha: (a) => { currentAlpha = a; },
    setBlendMode: (m) => { currentBlendMode = m === 'source-over' ? null : m; },
    fill: (p, col) => {
      const b = pb();
      tracePath(b, p, true);
      const style = [
        currentBlendMode ? `mix-blend-mode:${currentBlendMode}` : '',
        currentAlpha < 1 ? `opacity:${currentAlpha}` : '',
      ].filter(Boolean).join(';');
      parts.push(`<path d="${b.d}" fill="${col}"${style ? ` style="${style}"` : ''}/>`);
    },
    stroke: (p, col, w) => {
      const b = pb();
      tracePath(b, p, false);
      const style = [
        currentBlendMode ? `mix-blend-mode:${currentBlendMode}` : '',
        currentAlpha < 1 ? `opacity:${currentAlpha}` : '',
      ].filter(Boolean).join(';');
      parts.push(`<path d="${b.d}" fill="none" stroke="${col}" stroke-width="${n(w)}" stroke-linecap="round" stroke-linejoin="round"${style ? ` style="${style}"` : ''}/>`);
    },
    rect: () => {},
    text: (ch, x, y, S, col) => {
      parts.push(`<text x="${n(x)}" y="${n(y)}" text-anchor="middle" font-family="${svgFontFamily}" font-weight="700" font-size="${n(S)}" fill="${col}">${esc(ch)}</text>`);
    },
    shadow: (cx, cy, R) => {
      if (R <= 1) return;
      parts.push(`<circle cx="${n(cx)}" cy="${n(cy + R * 0.12)}" r="${n(R * 1.05)}" fill="#000000" opacity="0.32" filter="url(#botanical-depth-shadow)"/>`);
    },
  };

  renderToBackend(B);

  let bgDef = '';
  let bgFill = palette.bg;
  if (palette.bg === '#000000') {
    const activeLetters = (letters || []).filter((l) => !l.dead && l.ch !== ' ');
    let cx = width / 2;
    let cy = height / 2;
    if (activeLetters.length > 0) {
      const sumX = activeLetters.reduce((s, l) => s + (l.x != null ? l.x : (l.tx || width / 2)), 0);
      const sumY = activeLetters.reduce((s, l) => s + (l.y != null ? l.y : (l.ty || height / 2)), 0);
      cx = sumX / activeLetters.length;
      cy = sumY / activeLetters.length;
    }
    const cxPct = ((cx / width) * 100).toFixed(1);
    const cyPct = ((cy / height) * 100).toFixed(1);
    bgDef = `<radialGradient id="vignette-backdrop" cx="${cxPct}%" cy="${cyPct}%" r="70%" fx="${cxPct}%" fy="${cyPct}%"><stop offset="0%" stop-color="#1c1f26"/><stop offset="16%" stop-color="#181a22"/><stop offset="32%" stop-color="#13151b"/><stop offset="52%" stop-color="#0c0d12"/><stop offset="74%" stop-color="#050608"/><stop offset="100%" stop-color="#000000"/></radialGradient>`;
    bgFill = 'url(#vignette-backdrop)';
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width)}" height="${n(height)}" viewBox="0 0 ${n(width)} ${n(height)}"><defs><style>@import url('${fontImportUrl}');</style><filter id="botanical-depth-shadow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>${bgDef}</defs><rect width="100%" height="100%" fill="${bgFill}"/>${parts.join('')}</svg>`;
  downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), filename);
  return svg;
}

/** Generate a 256-color interpolated palette for GIF quantization. */
export function gifPalette(paletteIndex, customPalette = null, weather = 'petals') {
  const p = paletteIndex === 'custom' && Array.isArray(customPalette) && customPalette.length === 5
    ? ['Custom', ...customPalette]
    : (PAL[paletteIndex] || PAL[0]);
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const base = [];
  const sourceHex = weather === 'fireflies'
    ? [p[1], p[2], p[3], p[4], p[5], '#FFF5AA', '#FFDC50']
    : [p[1], p[2], p[3], p[4], p[5]];
  for (const c of sourceHex.map(hex)) {
    if (!base.some((b) => b[0] === c[0] && b[1] === c[1] && b[2] === c[2])) base.push(c);
  }
  const pal = base.slice();
  const steps = 16;
  for (let i = 0; i < base.length; i++) {
    for (let j = i + 1; j < base.length; j++) {
      for (let k = 1; k < steps; k++) {
        const t = k / steps;
        pal.push(base[i].map((v, c) => Math.round(v + (base[j][c] - v) * t)));
      }
    }
  }
  return pal.slice(0, 256);
}

/** LZW encoder for 8-bit indexed GIF frames. */
export function lzw(idx) {
  const bytes = [];
  let cur = 0;
  let nb = 0;
  let size = 9;
  let next = 258;

  const emit = (code, sz) => {
    cur |= code << nb;
    nb += sz;
    while (nb >= 8) {
      bytes.push(cur & 255);
      cur >>>= 8;
      nb -= 8;
    }
  };

  const dict = new Map();
  emit(256, size);
  let prefix = idx[0];

  for (let i = 1; i < idx.length; i++) {
    const k = idx[i];
    const key = (prefix << 8) | k;
    const c = dict.get(key);
    if (c !== undefined) {
      prefix = c;
      continue;
    }
    emit(prefix, size);
    if (next > (1 << size) - 1 && size < 12) size++;
    if (next < 4096) dict.set(key, next++);
    else {
      emit(256, size);
      dict.clear();
      next = 258;
      size = 9;
    }
    prefix = k;
  }

  emit(prefix, size);
  if (next > (1 << size) - 1 && size < 12) size++;
  emit(257, size);
  if (nb > 0) bytes.push(cur & 255);
  return bytes;
}

let cachedCrcTable = null;
function getCrcTable() {
  if (cachedCrcTable) return cachedCrcTable;
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  cachedCrcTable = t;
  return t;
}

/** Build an uncompressed (STORE) ZIP archive from { name, data: Uint8Array } entries. */
export function buildZip(files) {
  const crcT = getCrcTable();
  const crc = (d) => {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < d.length; i++) c = crcT[(c ^ d[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  };

  const enc = new TextEncoder();
  const parts = [];
  const cen = [];
  let off = 0;

  for (const f of files) {
    const nm = enc.encode(f.name);
    const cr = crc(f.data);
    const sz = f.data.length;

    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint16(8, 0, true);
    h.setUint16(12, 33, true);
    h.setUint32(14, cr, true);
    h.setUint32(18, sz, true);
    h.setUint32(22, sz, true);
    h.setUint16(26, nm.length, true);
    parts.push(h.buffer, nm, f.data);

    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(14, 33, true);
    c.setUint32(16, cr, true);
    c.setUint32(20, sz, true);
    c.setUint32(24, sz, true);
    c.setUint16(28, nm.length, true);
    c.setUint32(42, off, true);
    cen.push(c.buffer, nm);

    off += 30 + nm.length + sz;
  }

  const cs = cen.reduce((s, b) => s + (b.byteLength || b.length), 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, files.length, true);
  e.setUint16(10, files.length, true);
  e.setUint32(12, cs, true);
  e.setUint32(16, off, true);

  return new Blob([...parts, ...cen, e.buffer], { type: 'application/zip' });
}

function checkAborted(signal) {
  if (signal && signal.aborted) {
    throw new DOMException('Export cancelled', 'AbortError');
  }
}

/** Encode an animated GIF loop at half poster resolution (default 20 fps, capped at 30). */
export async function exportGifLoop(engine, P, paletteIndex, flowerType, onProgress, signal, fps = 20) {
  const GW = Math.round(P.PW / 2);
  const GH = Math.round(P.PH / 2);
  const FPS = Math.min(30, Math.max(10, Number(fps) || 20));
  const N = Math.round((P.T / 1000) * FPS);
  const delay = Math.round(100 / FPS);

  const src = document.createElement('canvas');
  src.width = P.PW;
  src.height = P.PH;
  const sg = src.getContext('2d');

  const dst = document.createElement('canvas');
  dst.width = GW;
  dst.height = GH;
  const dg = dst.getContext('2d', { willReadFrequently: true });
  dg.imageSmoothingQuality = 'high';

  const pal = gifPalette(paletteIndex, engine.customPalette, engine.settings?.weather);
  const cache = new Map();
  const n = pal.length;
  const near = (r, g, b) => {
    let best = 0;
    let bd = 1e9;
    for (let i = 0; i < n; i++) {
      const q = pal[i];
      const d = (q[0] - r) * (q[0] - r) + (q[1] - g) * (q[1] - g) + (q[2] - b) * (q[2] - b);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };

  const u16 = (v) => [v & 255, (v >> 8) & 255];
  const ascii = (s) => [...s].map((c) => c.charCodeAt(0));
  const flat = [];
  for (let i = 0; i < 256; i++) {
    const q = pal[i] || [0, 0, 0];
    flat.push(q[0], q[1], q[2]);
  }

  const parts = [new Uint8Array([
    ...ascii('GIF89a'),
    ...u16(GW),
    ...u16(GH),
    0xF7, 0, 0,
    ...flat,
    0x21, 0xFF, 0x0B,
    ...ascii('NETSCAPE2.0'),
    0x03, 0x01, 0, 0, 0,
  ])];

  const weather = engine.settings?.weather || 'petals';
  const ps = weather !== 'off' && engine.particles ? engine.particles.cloneState() : null;
  const stepMs = 1000 / FPS;
  const stepScale = stepMs / 16.6667;
  const idx = new Uint8Array(GW * GH);
  for (let f = 0; f < N; f++) {
    checkAborted(signal);
    if (f > 0 && ps) ps.update(stepMs, P.PW, P.PH, weather, stepScale);
    engine.posterDraw(sg, (f * 1000) / FPS, P, paletteIndex, flowerType, ps, f / FPS);
    dg.drawImage(src, 0, 0, GW, GH);
    const d = dg.getImageData(0, 0, GW, GH).data;
    let lk = -1;
    let lv = 0;
    for (let i = 0, j = 0; i < d.length; i += 4, j++) {
      const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
      if (key !== lk) {
        let v = cache.get(key);
        if (v === undefined) {
          v = near(d[i], d[i + 1], d[i + 2]);
          cache.set(key, v);
        }
        lk = key;
        lv = v;
      }
      idx[j] = lv;
    }

    const data = lzw(idx);
    const out = [0x21, 0xF9, 0x04, 0x04, ...u16(delay), 0, 0, 0x2C, 0, 0, 0, 0, ...u16(GW), ...u16(GH), 0, 8];
    for (let o = 0; o < data.length; o += 255) {
      const chunk = data.slice(o, o + 255);
      out.push(chunk.length, ...chunk);
    }
    out.push(0);
    parts.push(new Uint8Array(out));

    if (f % 3 === 0 && onProgress) {
      onProgress(`Encoding GIF ${Math.round((f / N) * 100)}%`);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  checkAborted(signal);
  parts.push(new Uint8Array([0x3B]));
  const blob = new Blob(parts, { type: 'image/gif' });
  downloadBlob(blob, `garden-${P.preset}-${FPS}fps.gif`);
  return blob;
}

/** Export a sequence of PNG frames at specified FPS packed into a ZIP archive. */
export async function exportPngFramesZip(engine, P, paletteIndex, flowerType, onProgress, signal, fps = 30) {
  const FPS = Math.max(1, Math.min(120, Number(fps) || 30));
  const c = document.createElement('canvas');
  c.width = P.PW;
  c.height = P.PH;
  const g = c.getContext('2d');
  const N = Math.round((P.T / 1000) * FPS);
  const weather = engine.settings?.weather || 'petals';
  const ps = weather !== 'off' && engine.particles ? engine.particles.cloneState() : null;
  const stepMs = 1000 / FPS;
  const stepScale = stepMs / 16.6667;
  const files = [];

  for (let i = 0; i < N; i++) {
    checkAborted(signal);
    if (i > 0 && ps) ps.update(stepMs, P.PW, P.PH, weather, stepScale);
    engine.posterDraw(g, (i * 1000) / FPS, P, paletteIndex, flowerType, ps, i / FPS);
    const b = await new Promise((r) => c.toBlob(r, 'image/png'));
    files.push({
      name: `frame_${String(i + 1).padStart(4, '0')}.png`,
      data: new Uint8Array(await b.arrayBuffer()),
    });
    if (i % 10 === 0 && onProgress) {
      onProgress(`Rendering ${Math.round((i / N) * 100)}% (${i + 1}/${N})`);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  checkAborted(signal);
  const zipBlob = buildZip(files);
  downloadBlob(zipBlob, `garden-${P.preset}-frames-${FPS}fps.zip`);
  return { N, fps: FPS };
}

/** Record an MP4 or WebM video loop at specified FPS via MediaRecorder. */
export async function exportVideoLoop(engine, P, paletteIndex, flowerType, onProgress, signal, fps = 30) {
  const FPS = Math.max(1, Math.min(120, Number(fps) || 30));
  const vmime = typeof MediaRecorder !== 'undefined'
    ? ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m))
    : null;
  if (!vmime) throw new Error('Video recording not supported in this browser');

  const c = document.createElement('canvas');
  c.width = P.PW;
  c.height = P.PH;
  const g = c.getContext('2d');
  const stream = c.captureStream(FPS);
  const track = stream.getVideoTracks()[0];
  const rec = new MediaRecorder(stream, { mimeType: vmime, videoBitsPerSecond: 14e6 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
  const done = new Promise((r) => { rec.onstop = r; });

  const weather = engine.settings?.weather || 'petals';
  const ps = weather !== 'off' && engine.particles ? engine.particles.cloneState() : null;
  const stepMs = 1000 / FPS;
  const stepScale = stepMs / 16.6667;
  engine.posterDraw(g, 0, P, paletteIndex, flowerType, ps, 0);
  rec.start();
  const N = Math.round((P.T / 1000) * FPS);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const t0 = performance.now();

  try {
    for (let i = 0; i < N; i++) {
      checkAborted(signal);
      if (i > 0 && ps) ps.update(stepMs, P.PW, P.PH, weather, stepScale);
      engine.posterDraw(g, (i * 1000) / FPS, P, paletteIndex, flowerType, ps, i / FPS);
      if (track && track.requestFrame) track.requestFrame();
      if (i % 15 === 0 && onProgress) onProgress(`Recording ${Math.round((i / N) * 100)}% (${i + 1}/${N})`);
      const target = t0 + ((i + 1) * 1000) / FPS;
      await wait(Math.max(0, target - performance.now()));
    }
  } catch (err) {
    if (rec.state !== 'inactive') rec.stop();
    await done;
    throw err;
  }

  rec.stop();
  await done;
  checkAborted(signal);
  const ext = vmime.includes('mp4') ? 'mp4' : 'webm';
  const blob = new Blob(chunks, { type: vmime.split(';')[0] });
  downloadBlob(blob, `garden-${P.preset}-${FPS}fps.${ext}`);
  return { ext, N, fps: FPS };
}
