import { PAL, FONT_OPTIONS } from './constants.js';
import { tracePath } from './utils.js';
import { buildMp4File } from './mp4Muxer.js';

/** Trigger a browser download for a non-empty Blob. */
export function downloadBlob(blob, name) {
  if (!blob || blob.size === 0) return;
  if (typeof document === 'undefined' || !document.createElement) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/** Normalize per-frame export progress into (statusMessage, 0..1 ratio) for synced UI fills. */
export function reportFrameProgress(onProgress, verb, frameIndex, totalFrames, extra = '') {
  if (!onProgress) return 0;
  const total = Math.max(1, Number(totalFrames) || 1);
  const current = Math.max(0, Math.min(total, (Number(frameIndex) || 0) + 1));
  const ratio = current / total;
  const pct = Math.round(ratio * 100);
  const suffix = extra ? ` ${extra}` : '';
  onProgress(`${verb} ${pct}%${suffix}`, ratio);
  return ratio;
}

const RESOLUTION_LONG_EDGE = {
  720: 720,
  1080: 1080,
  1440: 1440,
  2160: 2160,
};

const GIF_LONG_EDGE = {
  720: 480,
  1080: 540,
  1440: 720,
  2160: 960,
};

function resolveEdgeTarget(resolution, table) {
  if (typeof resolution === 'number' && !table[resolution]) {
    return null;
  }
  const key = String(resolution || '1080');
  return table[key] || table[1080];
}

/** Compute exact even integer pixel dimensions for Poster exports given a resolution ('720'|'1080'|'1440'|'2160') or numeric scale. */
export function getExportDimensions(P, resolution = '1080') {
  const targetEdge = resolveEdgeTarget(resolution, RESOLUTION_LONG_EDGE);
  const sc = targetEdge ? targetEdge / Math.max(P.PW, P.PH) : Math.max(0.25, Math.min(4, Number(resolution) || 1));
  return {
    scale: sc,
    width: Math.max(2, Math.round(P.PW * sc) & ~1),
    height: Math.max(2, Math.round(P.PH * sc) & ~1),
  };
}

/** Map selected Poster resolution ('720', '1080', '1440', '2160') to smooth, crisp GIF pixel dimensions. */
export function getGifExportDimensions(P, resolution = '1080') {
  const targetEdge = resolveEdgeTarget(resolution, GIF_LONG_EDGE);
  const gifScale = targetEdge
    ? targetEdge / Math.max(P.PW, P.PH)
    : Math.max(0.25, Math.min(1, Number(resolution) || 0.5));
  return {
    scale: gifScale,
    width: Math.max(2, Math.round(P.PW * gifScale) & ~1),
    height: Math.max(2, Math.round(P.PH * gifScale) & ~1),
  };
}

/** Save a canvas snapshot as PNG. */
export function saveCanvasPNG(canvas, filename = 'garden.png') {
  canvas.toBlob((b) => b && downloadBlob(b, filename));
}

/** Build an SVG string from a render callback and download it. */
export function exportSVGDocument({
  width,
  height,
  outputWidth = width,
  outputHeight = height,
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

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${n(outputWidth)}" height="${n(outputHeight)}" viewBox="0 0 ${n(width)} ${n(height)}"><defs><style>@import url('${fontImportUrl}');</style><filter id="botanical-depth-shadow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>${bgDef}</defs><rect width="100%" height="100%" fill="${bgFill}"/>${parts.join('')}</svg>`;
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

/** Encode an animated GIF loop at resolution-matched scale directly via vector transform. */
export async function exportGifLoop(engine, P, paletteIndex, flowerType, onProgress, signal, fps = 20, scale = 1) {
  const { scale: gifScale, width: GW, height: GH } = getGifExportDimensions(P, scale);
  const FPS = Math.min(30, Math.max(10, Number(fps) || 20));
  const N = Math.round((P.T / 1000) * FPS);
  const delay = Math.max(2, Math.round(100 / FPS));

  const dst = document.createElement('canvas');
  dst.width = GW;
  dst.height = GH;
  const dg = dst.getContext('2d', { willReadFrequently: true, alpha: false });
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
    engine.posterDraw(dg, (f * 1000) / FPS, P, paletteIndex, flowerType, ps, f / FPS, gifScale);
    const d = dg.getImageData(0, 0, GW, GH).data;
    let lk = -1;
    let lv = 0;
    for (let i = 0, j = 0; i < d.length; i += 4, j++) {
      const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
      if (key !== lk) {
        let v = cache.get(key);
        if (v === undefined) {
          v = near(d[i], d[i + 1], d[i + 2]);
          if (cache.size > 40000) cache.clear();
          cache.set(key, v);
        }
        lk = key;
        lv = v;
      }
      idx[j] = lv;
    }

    const data = lzw(idx);
    // Distribute 30ms/40ms GIF centiseconds cleanly at 30fps so loops keep exact real-time duration
    const frameDelay = FPS === 30 ? (f % 3 === 0 ? 4 : 3) : delay;
    const out = [0x21, 0xF9, 0x04, 0x04, ...u16(frameDelay), 0, 0, 0x2C, 0, 0, 0, 0, ...u16(GW), ...u16(GH), 0, 8];
    for (let o = 0; o < data.length; o += 255) {
      const chunk = data.slice(o, o + 255);
      out.push(chunk.length, ...chunk);
    }
    out.push(0);
    parts.push(new Uint8Array(out));

    if (onProgress && (f % 2 === 0 || f === N - 1)) {
      reportFrameProgress(onProgress, 'Encoding GIF', f, N);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  checkAborted(signal);
  parts.push(new Uint8Array([0x3B]));
  const blob = new Blob(parts, { type: 'image/gif' });
  downloadBlob(blob, `garden-${P.preset}-${GW}x${GH}-${FPS}fps.gif`);
  return blob;
}

/** Export a sequence of PNG frames at selected resolution & FPS packed into a ZIP archive. */
export async function exportPngFramesZip(engine, P, paletteIndex, flowerType, onProgress, signal, fps = 30, scale = 1) {
  const FPS = Math.max(1, Math.min(120, Number(fps) || 30));
  const { scale: sc, width, height } = getExportDimensions(P, scale);
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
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
    engine.posterDraw(g, (i * 1000) / FPS, P, paletteIndex, flowerType, ps, i / FPS, sc);
    const b = await new Promise((r) => c.toBlob(r, 'image/png'));
    if (!b) throw new Error(`PNG frame ${i + 1} failed to encode at ${width}×${height}`);
    files.push({
      name: `frame_${String(i + 1).padStart(4, '0')}.png`,
      data: new Uint8Array(await b.arrayBuffer()),
    });
    reportFrameProgress(onProgress, 'Rendering', i, N, `(${i + 1}/${N})`);
    if (i % 10 === 0 || i === N - 1) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  checkAborted(signal);
  const zipBlob = buildZip(files);
  downloadBlob(zipBlob, `garden-${P.preset}-frames-${width}x${height}-${FPS}fps.zip`);
  return { N, fps: FPS, width, height };
}

/** Order MediaRecorder MIME types for smooth high-FPS / high-res playback without low-profile Baseline chokes. */
export function getVideoCodecCandidates(width, height, isSupported = (m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) {
  const highRes = Math.max(width, height) > 1080;
  const order = highRes
    ? [
        'video/webm;codecs=vp9',
        'video/mp4;codecs=avc1.640033',
        'video/mp4;codecs=vp09.00.51.08',
        'video/webm;codecs=vp8',
        'video/webm',
        'video/mp4',
      ]
    : [
        'video/mp4;codecs=avc1.4D402A',
        'video/mp4;codecs=avc1.640028',
        'video/mp4',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
        'video/mp4;codecs=avc1.42E01E',
      ];
  return order.filter((m) => isSupported(m));
}

async function waitUntilDeadline(targetMs) {
  const rem = targetMs - performance.now();
  if (rem <= 1) return false;
  if (rem > 18) {
    await new Promise((r) => setTimeout(r, Math.floor(rem - 12)));
  }
  while (performance.now() < targetMs - 1) {
    if (typeof requestAnimationFrame === 'function' && (typeof document === 'undefined' || !document.hidden)) {
      await new Promise((r) => requestAnimationFrame(r));
    } else {
      const left = Math.max(1, Math.floor(targetMs - performance.now()));
      await new Promise((r) => setTimeout(r, Math.min(left, 16)));
    }
  }
  return true;
}

async function recordCanvasWithCodec(engine, P, paletteIndex, flowerType, onProgress, signal, fps, scale, width, height, vmime) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d', { alpha: false });
  // Use manual captureStream(0) + requestFrame() paced to fixed deadlines for smooth CFR-like timestamps
  const stream = c.captureStream(0);
  const track = stream.getVideoTracks()[0];
  const canRequestFrame = !!(track && typeof track.requestFrame === 'function');
  const recStream = canRequestFrame ? stream : c.captureStream(fps);
  const recTrack = recStream.getVideoTracks()[0];
  const videoBitsPerSecond = calcVideoBitrate(width, height, fps);
  const rec = new MediaRecorder(recStream, {
    mimeType: vmime,
    videoBitsPerSecond,
  });
  const chunks = [];
  let recError = null;
  rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
  rec.onerror = (e) => {
    recError = e?.error || new Error('MediaRecorder encoding failed');
  };
  const done = new Promise((r) => { rec.onstop = r; });

  const weather = engine.settings?.weather || 'petals';
  const ps = weather !== 'off' && engine.particles ? engine.particles.cloneState() : null;
  const stepMs = 1000 / fps;
  const stepScale = stepMs / 16.6667;
  engine.posterDraw(g, 0, P, paletteIndex, flowerType, ps, 0, scale);
  rec.start(1000);
  if (recTrack && recTrack.requestFrame) recTrack.requestFrame();
  const startTs = performance.now();
  let lastFrameTs = startTs;
  const N = Math.round((P.T / 1000) * fps);
  let lastUiTs = startTs;
  reportFrameProgress(onProgress, 'Recording', 0, N, `(1/${N})`);

  try {
    for (let i = 1; i < N; i++) {
      checkAborted(signal);
      if (recError) throw recError;
      if (ps) ps.update(stepMs, P.PW, P.PH, weather, stepScale);
      engine.posterDraw(g, i * stepMs, P, paletteIndex, flowerType, ps, i / fps, scale);

      // Guarantee minimum spacing since lastFrameTs so MediaRecorder never drops catch-up frames
      const nextTarget = Math.max(startTs + i * stepMs, lastFrameTs + stepMs * 0.9);
      const slept = await waitUntilDeadline(nextTarget);
      if (!slept && (i & 3) === 0) {
        // Yield briefly on slow frames so MediaRecorder flushes chunks without sleeping a full frame interval
        await new Promise((r) => setTimeout(r, 0));
      }
      checkAborted(signal);
      if (recError) throw recError;

      if (recTrack && recTrack.requestFrame) recTrack.requestFrame();
      lastFrameTs = performance.now();
      const now = lastFrameTs;
      if (i === N - 1 || now - lastUiTs >= 65) {
        lastUiTs = now;
        reportFrameProgress(onProgress, 'Recording', i, N, `(${i + 1}/${N})`);
      }
    }
    await waitUntilDeadline(lastFrameTs + stepMs);
    if (rec.state === 'recording' && typeof rec.requestData === 'function') {
      rec.requestData();
    }
    await new Promise((r) => setTimeout(r, 250));
  } catch (err) {
    if (rec.state !== 'inactive') rec.stop();
    await done;
    recStream.getTracks().forEach((t) => t.stop());
    stream.getTracks().forEach((t) => t.stop());
    throw err;
  }

  if (rec.state !== 'inactive') rec.stop();
  await done;
  recStream.getTracks().forEach((t) => t.stop());
  stream.getTracks().forEach((t) => t.stop());
  checkAborted(signal);
  if (recError) throw recError;

  const blob = new Blob(chunks, { type: vmime.split(';')[0] });
  if (blob.size < 256) {
    throw new Error(`Encoder ${vmime} returned empty output at ${width}×${height}`);
  }
  return { blob, N };
}

function calcVideoBitrate(width, height, fps) {
  const pixelScale = (width * height) / (1080 * 1080);
  return Math.min(16e6, Math.max(4e6, Math.round(6e6 * pixelScale * (fps >= 48 ? 1.25 : 1))));
}

/** Encode exact CFR MP4 offline via WebCodecs so slow renders never cause choppy timestamps. */
async function encodeVideoWithWebCodecs(engine, P, paletteIndex, flowerType, onProgress, signal, fps, scale, width, height) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return null;
  }

  const bitrate = calcVideoBitrate(width, height, fps);
  const codecs = ['avc1.4D4033', 'avc1.640033', 'avc1.42E033', 'avc1.4D402A', 'avc1.42E028'];
  let activeConfig = null;
  for (const codec of codecs) {
    const candidate = {
      codec,
      width,
      height,
      framerate: fps,
      bitrate,
      bitrateMode: 'variable',
      avc: { format: 'avc' },
      latencyMode: 'realtime',
    };
    try {
      const support = await VideoEncoder.isConfigSupported(candidate);
      if (support && support.supported) {
        activeConfig = support.config || candidate;
        break;
      }
    } catch {
      // Try next H.264 profile/level
    }
  }
  if (!activeConfig) return null;

  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d', { alpha: false });

  const chunks = [];
  let avcConfig = null;
  let encError = null;

  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      if (meta?.decoderConfig?.description && !avcConfig) {
        const desc = meta.decoderConfig.description;
        avcConfig = desc instanceof Uint8Array ? new Uint8Array(desc) : new Uint8Array(desc);
      }
      const buf = new Uint8Array(chunk.byteLength);
      chunk.copyTo(buf);
      chunks.push({ data: buf, isKey: chunk.type === 'key' });
    },
    error: (err) => {
      encError = err || new Error('VideoEncoder failed');
    },
  });

  const N = Math.round((P.T / 1000) * fps);
  const weather = engine.settings?.weather || 'petals';
  const ps = weather !== 'off' && engine.particles ? engine.particles.cloneState() : null;
  const stepMs = 1000 / fps;
  const stepScale = stepMs / 16.6667;
  const frameDurationUs = Math.round(1e6 / fps);
  const keyInterval = Math.max(15, Math.round(fps));
  let lastUiTs = 0;

  try {
    encoder.configure(activeConfig);
    for (let i = 0; i < N; i++) {
      checkAborted(signal);
      if (encError) throw encError;
      if (i > 0 && ps) ps.update(stepMs, P.PW, P.PH, weather, stepScale);
      engine.posterDraw(g, i * stepMs, P, paletteIndex, flowerType, ps, i / fps, scale);

      while (encoder.encodeQueueSize > 3) {
        checkAborted(signal);
        if (encError) throw encError;
        await new Promise((r) => setTimeout(r, 4));
      }

      const frame = new VideoFrame(c, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs,
      });
      encoder.encode(frame, { keyFrame: i === 0 || i % keyInterval === 0 });
      frame.close();

      const now = performance.now();
      if (i === 0 || i === N - 1 || now - lastUiTs >= 45) {
        lastUiTs = now;
        reportFrameProgress(onProgress, 'Encoding MP4', i, N, `(${i + 1}/${N})`);
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    await encoder.flush();
    checkAborted(signal);
    if (encError) throw encError;
    const blob = buildMp4File({ width, height, fps, chunks, avcConfig });
    return { blob, N };
  } finally {
    if (encoder.state !== 'closed') {
      try { encoder.close(); } catch {}
    }
  }
}

/** Record an MP4 or WebM video loop at selected resolution & FPS (WebCodecs CFR first, MediaRecorder fallback). */
export async function exportVideoLoop(engine, P, paletteIndex, flowerType, onProgress, signal, fps = 30, scale = 1) {
  const FPS = Math.max(1, Math.min(120, Number(fps) || 30));
  const dims = getExportDimensions(P, scale);
  // YUV420 hardware/software video encoders require even dimensions
  const width = Math.max(2, dims.width & ~1);
  const height = Math.max(2, dims.height & ~1);

  try {
    const fast = await encodeVideoWithWebCodecs(
      engine, P, paletteIndex, flowerType, onProgress, signal, FPS, dims.scale, width, height
    );
    if (fast) {
      downloadBlob(fast.blob, `garden-${P.preset}-${width}x${height}-${FPS}fps.mp4`);
      return { ext: 'mp4', N: fast.N, fps: FPS, width, height };
    }
  } catch (err) {
    if (err && err.name === 'AbortError') throw err;
    // Fall back cleanly to MediaRecorder if WebCodecs rejects a profile
  }

  const candidates = getVideoCodecCandidates(width, height);
  if (candidates.length === 0) {
    throw new Error('Video recording not supported in this browser');
  }

  let lastErr = null;
  for (const vmime of candidates) {
    checkAborted(signal);
    if (lastErr && onProgress) {
      onProgress(`Retrying encoder (${vmime.split(';')[0]})…`, 0);
    }
    try {
      const { blob, N } = await recordCanvasWithCodec(
        engine, P, paletteIndex, flowerType, onProgress, signal, FPS, dims.scale, width, height, vmime
      );
      const ext = vmime.includes('mp4') ? 'mp4' : 'webm';
      downloadBlob(blob, `garden-${P.preset}-${width}x${height}-${FPS}fps.${ext}`);
      return { ext, N, fps: FPS, width, height };
    } catch (err) {
      if (err && err.name === 'AbortError') throw err;
      lastErr = err;
    }
  }

  throw lastErr || new Error(`Could not encode video at ${width}×${height}`);
}
