const TIMESCALE = 90000;

function box(type, ...parts) {
  let payloadLen = 0;
  for (const p of parts) payloadLen += p.byteLength;
  const out = new Uint8Array(8 + payloadLen);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, out.byteLength, false);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  let off = 8;
  for (const p of parts) {
    out.set(p instanceof Uint8Array ? p : new Uint8Array(p.buffer || p), off);
    off += p.byteLength;
  }
  return out;
}

function fullBox(type, version, flags, ...parts) {
  const hdr = new Uint8Array(4);
  hdr[0] = version & 0xFF;
  hdr[1] = (flags >> 16) & 0xFF;
  hdr[2] = (flags >> 8) & 0xFF;
  hdr[3] = flags & 0xFF;
  return box(type, hdr, ...parts);
}

function u32(val) {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, val >>> 0, false);
  return b;
}

function ascii(str) {
  const b = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) b[i] = str.charCodeAt(i);
  return b;
}

const IDENTITY_MATRIX = (() => {
  const b = new Uint8Array(36);
  const dv = new DataView(b.buffer);
  dv.setUint32(0, 0x00010000, false);
  dv.setUint32(16, 0x00010000, false);
  dv.setUint32(32, 0x40000000, false);
  return b;
})();

/**
 * Pack WebCodecs H.264 AVCC chunks into a fast-start CFR MP4 Blob (`ftyp` + `moov` + `mdat`).
 * Uses a 90 kHz clock so 15/24/30/60 FPS have exact integer frame durations with zero drift.
 */
export function buildMp4File({ width, height, fps, chunks, avcConfig }) {
  const N = chunks.length;
  if (!N || !avcConfig || !avcConfig.byteLength) {
    throw new Error('Missing H.264 frames or avcC decoder config');
  }

  const safeFps = Math.max(1, Number(fps) || 30);
  const sampleDelta = Math.max(1, Math.round(TIMESCALE / safeFps));
  const totalDuration = sampleDelta * N;

  const ftyp = box('ftyp', ascii('isom'), u32(0x200), ascii('isomiso2avc1mp41'));

  // mvhd (version 0: 96 payload bytes after 4-byte version/flags)
  const mvhdBody = new Uint8Array(96);
  const mvhdDv = new DataView(mvhdBody.buffer);
  mvhdDv.setUint32(8, TIMESCALE, false);
  mvhdDv.setUint32(12, totalDuration >>> 0, false);
  mvhdDv.setUint32(16, 0x00010000, false);
  mvhdDv.setUint16(20, 0x0100, false);
  mvhdBody.set(IDENTITY_MATRIX, 32);
  mvhdDv.setUint32(92, 2, false);
  const mvhd = fullBox('mvhd', 0, 0, mvhdBody);

  // tkhd (flags = 0x03 enabled + in_movie)
  const tkhdBody = new Uint8Array(80);
  const tkhdDv = new DataView(tkhdBody.buffer);
  tkhdDv.setUint32(8, 1, false);
  tkhdDv.setUint32(16, totalDuration >>> 0, false);
  tkhdBody.set(IDENTITY_MATRIX, 36);
  tkhdDv.setUint32(72, (width << 16) >>> 0, false);
  tkhdDv.setUint32(76, (height << 16) >>> 0, false);
  const tkhd = fullBox('tkhd', 0, 3, tkhdBody);

  // mdhd
  const mdhdBody = new Uint8Array(20);
  const mdhdDv = new DataView(mdhdBody.buffer);
  mdhdDv.setUint32(8, TIMESCALE, false);
  mdhdDv.setUint32(12, totalDuration >>> 0, false);
  mdhdDv.setUint16(16, 0x55C4, false); // 'und'
  const mdhd = fullBox('mdhd', 0, 0, mdhdBody);

  // hdlr
  const hdlrBody = new Uint8Array(20);
  hdlrBody.set(ascii('vide'), 4);
  const hdlr = fullBox('hdlr', 0, 0, hdlrBody, ascii('VideoHandler\0'));

  // vmhd + dinf
  const vmhd = fullBox('vmhd', 0, 1, new Uint8Array(8));
  const urlBox = fullBox('url ', 0, 1);
  const dinf = box('dinf', fullBox('dref', 0, 0, u32(1), urlBox));

  // stsd -> avc1 -> avcC
  const avc1Body = new Uint8Array(78);
  const avc1Dv = new DataView(avc1Body.buffer);
  avc1Dv.setUint16(6, 1, false); // data_reference_index
  avc1Dv.setUint16(24, width, false);
  avc1Dv.setUint16(26, height, false);
  avc1Dv.setUint32(28, 0x00480000, false);
  avc1Dv.setUint32(32, 0x00480000, false);
  avc1Dv.setUint16(40, 1, false); // frame_count
  avc1Dv.setUint16(74, 0x0018, false); // depth 24
  avc1Dv.setInt16(76, -1, false);
  const avcC = box('avcC', avcConfig);
  const stsd = fullBox('stsd', 0, 0, u32(1), box('avc1', avc1Body, avcC));

  // stts (exact uniform CFR delta per frame)
  const sttsBody = new Uint8Array(12);
  const sttsDv = new DataView(sttsBody.buffer);
  sttsDv.setUint32(0, 1, false);
  sttsDv.setUint32(4, N, false);
  sttsDv.setUint32(8, sampleDelta, false);
  const stts = fullBox('stts', 0, 0, sttsBody);

  // stss (keyframe indices, 1-based)
  const syncIds = [];
  for (let i = 0; i < N; i++) {
    if (chunks[i].isKey) syncIds.push(i + 1);
  }
  if (!syncIds.length) syncIds.push(1);
  const stssBody = new Uint8Array(4 + syncIds.length * 4);
  const stssDv = new DataView(stssBody.buffer);
  stssDv.setUint32(0, syncIds.length, false);
  for (let i = 0; i < syncIds.length; i++) {
    stssDv.setUint32(4 + i * 4, syncIds[i], false);
  }
  const stss = fullBox('stss', 0, 0, stssBody);

  // stsc (all samples in one contiguous chunk)
  const stscBody = new Uint8Array(16);
  const stscDv = new DataView(stscBody.buffer);
  stscDv.setUint32(0, 1, false);
  stscDv.setUint32(4, 1, false);
  stscDv.setUint32(8, N, false);
  stscDv.setUint32(12, 1, false);
  const stsc = fullBox('stsc', 0, 0, stscBody);

  // stsz (per-sample byte lengths)
  const stszBody = new Uint8Array(8 + N * 4);
  const stszDv = new DataView(stszBody.buffer);
  stszDv.setUint32(4, N, false);
  let mdatSize = 0;
  for (let i = 0; i < N; i++) {
    const len = chunks[i].data.byteLength;
    stszDv.setUint32(8 + i * 4, len, false);
    mdatSize += len;
  }
  const stsz = fullBox('stsz', 0, 0, stszBody);

  // Build moov once with placeholder stco=0 so exact header offset is known, then patch stco
  const buildMoov = (chunkOffset) => {
    const stcoBody = new Uint8Array(8);
    const stcoDv = new DataView(stcoBody.buffer);
    stcoDv.setUint32(0, 1, false);
    stcoDv.setUint32(4, chunkOffset >>> 0, false);
    const stco = fullBox('stco', 0, 0, stcoBody);
    const stbl = box('stbl', stsd, stts, stss, stsc, stsz, stco);
    const minf = box('minf', vmhd, dinf, stbl);
    const mdia = box('mdia', mdhd, hdlr, minf);
    const trak = box('trak', tkhd, mdia);
    return box('moov', mvhd, trak);
  };

  const probeMoov = buildMoov(0);
  const mdatPayloadOffset = ftyp.byteLength + probeMoov.byteLength + 8;
  const moov = buildMoov(mdatPayloadOffset);

  const mdatHeader = new Uint8Array(8);
  const mdatDv = new DataView(mdatHeader.buffer);
  mdatDv.setUint32(0, 8 + mdatSize, false);
  mdatHeader.set(ascii('mdat'), 4);

  const blobParts = [ftyp, moov, mdatHeader];
  for (let i = 0; i < N; i++) blobParts.push(chunks[i].data);
  return new Blob(blobParts, { type: 'video/mp4' });
}
