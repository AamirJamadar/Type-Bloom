import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  PRESETS,
  RATIOS,
  FLOWERS,
  PAL,
  FLOWER_ANIMS,
  JITTER_MODES,
  FONT_OPTIONS,
  WEATHER_MODES,
} from '../engine/constants';
import CustomPaletteEditor from './CustomPaletteEditor';
import InkBleedOverlay, { getEventOrigin } from './InkBleedOverlay';
import { isLight } from '../engine/utils';
import { loadSessionPosterState, saveSessionPosterState } from '../engine/session';
import {
  createPixiGardenRenderer,
  destroyPixiRendererOnCanvas,
} from '../engine/pixiRenderer';

export default function PosterMode({
  engine,
  paletteIndex,
  setPaletteIndex,
  customPalette,
  onUpdateCustomPalette,
  flowerType,
  setFlowerType,
  text,
  setText,
  settings,
  onUpdateSettings,
  active,
  onSwitchMode,
  seed: externalSeed,
  setSeed: externalSetSeed,
  gardenVersion,
  onRegrow,
  onOpenSuggestions,
}) {
  const initialPoster = useRef(loadSessionPosterState()).current;
  const [ratioId, setRatioId] = useState(initialPoster.ratioId);
  const [presetId, setPresetId] = useState(initialPoster.presetId);
  const [internalSeed, setInternalSeed] = useState(42);
  const seed = externalSeed !== undefined ? externalSeed : internalSeed;
  const setSeed = externalSetSeed || setInternalSeed;
  const [exportFps, setExportFps] = useState(initialPoster.exportFps);
  const [resolutionScale, setResolutionScale] = useState(initialPoster.resolutionScale);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [paused, setPaused] = useState(initialPoster.paused);
  const [copied, setCopied] = useState(false);
  const [fontVersion, setFontVersion] = useState(0);

  // Temporarily persist Poster Studio controls in sessionStorage until site close
  useEffect(() => {
    saveSessionPosterState({
      ratioId,
      presetId,
      exportFps,
      resolutionScale,
      paused,
    });
  }, [ratioId, presetId, exportFps, resolutionScale, paused]);

  const canvasRef = useRef(null);
  const posterInkRef = useRef(null);
  const posterDataRef = useRef(null);
  const rafRef = useRef(null);
  const ctxRef = useRef(null);
  const pixiRef = useRef(null);
  const pixiStateRef = useRef('pending');
  const elapsedRef = useRef(0);
  const abortControllerRef = useRef(null);
  const drawArgsRef = useRef({ paletteIndex, flowerType });

  useEffect(() => {
    drawArgsRef.current = { paletteIndex, flowerType };
  }, [paletteIndex, flowerType]);

  const drawPosterFrame = useCallback(
    (t = elapsedRef.current, pData = posterDataRef.current, pal = paletteIndex, flw = flowerType) => {
      const cv = canvasRef.current;
      if (!cv || !pData) return;
      if (pixiRef.current && pixiStateRef.current === 'ready') {
        pixiRef.current.paintPosterMode(engine, t, pData, pal, flw);
      } else if (pixiStateRef.current === 'fallback') {
        if (cv.width !== pData.PW || cv.height !== pData.PH) {
          cv.width = pData.PW;
          cv.height = pData.PH;
          ctxRef.current = null;
        }
        if (!ctxRef.current) ctxRef.current = cv.getContext('2d');
        if (ctxRef.current) {
          engine.posterDraw(ctxRef.current, t, pData, pal, flw);
        }
      }
    },
    [engine, paletteIndex, flowerType]
  );

  // Initialize GPU PixiJS renderer for Poster Studio canvas
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return undefined;

    const controller = new AbortController();
    let mountedInstance = null;
    pixiStateRef.current = 'pending';

    const initW = posterDataRef.current?.PW || currentRatio.w;
    const initH = posterDataRef.current?.PH || currentRatio.h;

    createPixiGardenRenderer(cv, { width: initW, height: initH, dpr: 1 }, controller.signal).then(
      (instance) => {
        if (controller.signal.aborted) {
          if (instance) destroyPixiRendererOnCanvas(cv, instance);
          return;
        }
        if (instance) {
          mountedInstance = instance;
          pixiRef.current = instance;
          pixiStateRef.current = 'ready';
          if (posterDataRef.current) {
            const { paletteIndex: pal, flowerType: flw } = drawArgsRef.current;
            instance.paintPosterMode(engine, elapsedRef.current, posterDataRef.current, pal, flw);
          }
        } else {
          pixiStateRef.current = 'fallback';
          if (posterDataRef.current) {
            cv.width = posterDataRef.current.PW;
            cv.height = posterDataRef.current.PH;
            ctxRef.current = cv.getContext('2d');
            const { paletteIndex: pal, flowerType: flw } = drawArgsRef.current;
            if (ctxRef.current) {
              engine.posterDraw(ctxRef.current, elapsedRef.current, posterDataRef.current, pal, flw);
            }
          }
        }
      }
    );

    return () => {
      controller.abort();
      pixiRef.current = null;
      if (mountedInstance) {
        destroyPixiRendererOnCanvas(cv, mountedInstance);
        mountedInstance = null;
      }
    };
  }, [engine]);

  // Re-measure and rebuild when Google Font finishes loading
  useEffect(() => {
    if (typeof document !== 'undefined' && document.fonts && settings?.fontFamily) {
      const opt = FONT_OPTIONS.find((f) => f.id === settings.fontFamily);
      if (opt) {
        document.fonts.load(`700 100px ${opt.family}`).then(() => {
          engine.cache = {};
          setFontVersion((v) => v + 1);
        }).catch(() => {});
      }
    }
  }, [settings?.fontFamily, engine]);

  const handleSelectPosterPalette = (nextIdx, e) => {
    if (nextIdx === paletteIndex) return;
    if (active && canvasRef.current && posterInkRef.current) {
      posterInkRef.current.trigger(
        canvasRef.current,
        engine.getPalette(nextIdx),
        getEventOrigin(e),
        true
      );
    }
    setPaletteIndex(nextIdx);
  };

  const handleUpdateCustomPosterPalette = (nextColors, selectCustom = true, e) => {
    if (e && active && canvasRef.current && posterInkRef.current) {
      posterInkRef.current.trigger(
        canvasRef.current,
        {
          bg: nextColors[0],
          isDarkBg: !isLight(nextColors[0]),
          C: {
            red: nextColors[1],
            blue: nextColors[3],
          },
        },
        getEventOrigin(e),
        true
      );
    }
    onUpdateCustomPalette(nextColors, selectCustom, e);
  };

  const currentPreset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
  const currentRatio = RATIOS.find((r) => r.id === ratioId) || RATIOS[0];

  const handleCopyText = async () => {
    if (!text) return;
    let ok = false;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {}
    if (!ok && typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        ta.style.top = '-9999px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {}
    }
    setCopied(true);
    setStatus('Copied text to clipboard');
    setTimeout(() => {
      setCopied(false);
      setStatus('');
    }, 1800);
  };

  const handlePasteText = async () => {
    let pasted = '';
    try {
      if (navigator?.clipboard?.readText) {
        pasted = await navigator.clipboard.readText();
      }
    } catch {}
    if (!pasted) {
      const p = prompt('Paste your words here:', text);
      if (p != null) pasted = p;
    }
    if (pasted) {
      setText(pasted);
      engine.insertText(pasted, true);
      const W = (typeof window !== 'undefined' ? window.innerWidth : 1200) || 1200;
      const H = (typeof window !== 'undefined' ? window.innerHeight : 800) || 800;
      engine.layout(W, H, false, false, true);
      setStatus('Pasted text');
      setTimeout(() => setStatus(''), 1800);
    }
  };

  const handleRegrow = () => {
    elapsedRef.current = 0;
    if (onRegrow) {
      onRegrow();
    } else {
      const W = (typeof window !== 'undefined' ? window.innerWidth : 1200) || 1200;
      const H = (typeof window !== 'undefined' ? window.innerHeight : 800) || 800;
      engine.regrow(W, H);
      setSeed(Math.floor(Math.random() * 999999) + 1);
    }
    setStatus('Garden regrown');
    setTimeout(() => setStatus(''), 1800);
  };

  const handleSelectPreset = (id) => {
    setPresetId(id);
    elapsedRef.current = 0;
  };

  const handleSelectFlowerAnim = (animId) => {
    onUpdateSettings({ flowerAnim: animId });
    elapsedRef.current = 0;
    drawPosterFrame(0);
  };

  const handleSelectJitter = (modeId) => {
    onUpdateSettings({ jitterMode: modeId });
    if (paused) {
      drawPosterFrame(elapsedRef.current);
    }
  };

  const handleSelectAtmosphere = (weatherId) => {
    onUpdateSettings({ weather: weatherId });
    if (paused) {
      drawPosterFrame(elapsedRef.current);
    }
  };

  useEffect(() => {
    if (!active) return;
    const pData = engine.buildPoster(text, seed, presetId, ratioId);
    posterDataRef.current = pData;
    drawPosterFrame(elapsedRef.current, pData, paletteIndex, flowerType);
  }, [engine, text, seed, gardenVersion, active, presetId, ratioId, paletteIndex, customPalette, flowerType, settings?.fontFamily, fontVersion, drawPosterFrame]);

  // Immediate redraw on setting/palette updates when paused
  useEffect(() => {
    if (paused && active) {
      drawPosterFrame(elapsedRef.current);
    }
  }, [paused, active, settings?.flowerAnim, settings?.jitterMode, settings?.weather, paletteIndex, flowerType, drawPosterFrame]);

  // Animation Loop for Poster Preview (supports Play/Pause & pauses on hidden tab)
  useEffect(() => {
    if (!active) return;

    let running = true;
    let lastTs = performance.now();

    const loop = (ts) => {
      if (!running) return;
      const dt = Math.min(64, ts - lastTs);
      lastTs = ts;
      if (!paused && !busy && !document.hidden) {
        elapsedRef.current += dt;
        engine.stepPosterAtmosphere(dt, posterDataRef.current);
        drawPosterFrame(elapsedRef.current);
      }
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);

    return () => {
      running = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [engine, paletteIndex, flowerType, busy, paused, active]);

  // Cancel in-flight ink bleed if Poster mode is deactivated
  useEffect(() => {
    if (!active) posterInkRef.current?.cancel();
  }, [active]);

  // Cancel any in-flight export if component unmounts
  useEffect(() => {
    return () => {
      posterInkRef.current?.cancel();
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, []);

  const runExport = async (initialMsg, runner) => {
    if (busy) return;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    try {
      setBusy(true);
      setStatus(initialMsg);
      const summary = await runner(controller.signal);
      setStatus(summary);
    } catch (e) {
      if (e && e.name === 'AbortError') {
        setStatus('Export cancelled');
      } else {
        console.error(e);
        setStatus('Export error: ' + (e.message || 'failed'));
      }
    } finally {
      abortControllerRef.current = null;
      setBusy(false);
    }
  };

  const handleCancelExport = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  const handleExportVideo = () =>
    runExport(`Recording ${exportFps} fps…`, async (signal) => {
      const pData = posterDataRef.current;
      const res = await engine.exportVideo(pData, paletteIndex, flowerType, (msg) => setStatus(msg), signal, exportFps);
      return `Saved ${res.ext.toUpperCase()} · ${res.N} frames · ${exportFps} fps`;
    });

  const handleExportGif = () =>
    runExport(`Rendering GIF (${Math.min(30, exportFps)} fps)…`, async (signal) => {
      const pData = posterDataRef.current;
      const gifFps = Math.min(30, exportFps);
      const blob = await engine.exportGif(pData, paletteIndex, flowerType, (msg) => setStatus(msg), signal, gifFps);
      const sizeMB = (blob.size / 1048576).toFixed(1);
      return `Saved GIF · ${Math.round((currentPreset.T / 1000) * gifFps)} frames · ${gifFps} fps · ${sizeMB} MB`;
    });

  const handleExportFrames = () =>
    runExport(`Rendering ${exportFps} fps frames…`, async (signal) => {
      const pData = posterDataRef.current;
      const res = await engine.exportFrames(pData, paletteIndex, flowerType, (msg) => setStatus(msg), signal, exportFps);
      const count = typeof res === 'object' ? res.N : res;
      return `Saved ${count} PNG frames · ${exportFps} fps`;
    });

  const handleExportPNG = () => {
    const cv = canvasRef.current;
    if (cv) {
      if (resolutionScale === 1) {
        engine.savePNG(cv, `poster-${presetId}-${ratioId.replace(':', 'x')}.png`);
      } else {
        const offscreen = document.createElement('canvas');
        offscreen.width = Math.round(cv.width * resolutionScale);
        offscreen.height = Math.round(cv.height * resolutionScale);
        const offCtx = offscreen.getContext('2d');
        if (offCtx) {
          offCtx.imageSmoothingEnabled = true;
          offCtx.imageSmoothingQuality = 'high';
          offCtx.drawImage(cv, 0, 0, offscreen.width, offscreen.height);
          engine.savePNG(offscreen, `poster-${presetId}-${ratioId.replace(':', 'x')}@${resolutionScale}x.png`);
        } else {
          engine.savePNG(cv, `poster-${presetId}-${ratioId.replace(':', 'x')}.png`);
        }
      }
      setStatus(`Saved PNG snapshot (${resolutionScale}x)`);
    }
  };

  const handleExportSVG = () => {
    const pData = posterDataRef.current;
    if (pData) {
      engine.savePosterSVG(
        pData,
        elapsedRef.current,
        paletteIndex,
        flowerType,
        `poster-${presetId}-${ratioId.replace(':', 'x')}.svg`
      );
      setStatus('Saved SVG snapshot');
    }
  };

  const charCount = text.replace(/\r/g, '').length;

  return (
    <div data-tg="poster" style={{ display: active ? 'grid' : 'none' }}>
      <div data-tg="panel" data-lg="" className="tg-ui-scroll">
        <div className="sec" style={{ gap: '4px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <div className="ttl">Poster</div>
            <button
              type="button"
              className="ghost"
              aria-pressed={paused}
              onClick={() => setPaused((p) => !p)}
              style={{ padding: '6px 12px', fontSize: '11px' }}
            >
              {paused ? '▶ Play' : '❚❚ Pause'}
            </button>
          </div>
          <div className="sub">
            {currentRatio.id} · {currentPreset.T / 1000}s loop · {exportFps} fps
          </div>
        </div>

        {/* Text Input */}
        <div className="sec">
          <div className="lbl">Words</div>
          <textarea
            id="ptext"
            rows={2}
            value={text}
            onChange={(e) => {
              const val = e.target.value;
              setText(val);
              engine.insertText(val, true);
              const W = (typeof window !== 'undefined' ? window.innerWidth : 1200) || 1200;
              const H = (typeof window !== 'undefined' ? window.innerHeight : 800) || 800;
              engine.layout(W, H, false, false, true);
            }}
            spellCheck="false"
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="sub">Enter starts a new line</div>
            <div className="sub" style={{ color: charCount > 40 ? '#FF8A65' : undefined }}>
              {Math.min(charCount, 40)} / 40{charCount > 40 ? ' (trimmed)' : ''}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="ghost" onClick={handleRegrow}>
              Regrow garden
            </button>
            <button type="button" className="ghost" onClick={handleCopyText}>
              {copied ? '✓ Copied' : 'Copy'}
            </button>
            <button type="button" className="ghost" onClick={handlePasteText}>
              Paste
            </button>
            {onSwitchMode && (
              <button
                type="button"
                className="ghost"
                onClick={() => onSwitchMode('type')}
                title="Switch to Type Mode with these words"
              >
                Open in Type mode ↗
              </button>
            )}
          </div>
        </div>

        {/* Ratio Format */}
        <div className="sec">
          <div className="lbl">Format</div>
          <div className="grid2">
            {RATIOS.map((r) => {
              const selected = ratioId === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={selected}
                  className={`preset ${selected ? 'selected' : ''}`}
                  onClick={() => setRatioId(r.id)}
                >
                  <span style={{ fontSize: '13px', fontWeight: 500 }}>{r.label}</span>
                  <small>{r.sub}</small>
                </button>
              );
            })}
          </div>
        </div>

        {/* Typography & Font Scaling */}
        {settings && onUpdateSettings && (
          <>
            <div className="sec">
              <div className="lbl" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Typography</span>
                <span style={{ opacity: 0.65, fontSize: '11px', textTransform: 'none', fontWeight: 400 }}>
                  {FONT_OPTIONS.find((f) => f.id === (settings.fontFamily || 'fraunces'))?.category}
                </span>
              </div>
              <div className="grid2">
                {FONT_OPTIONS.map((f) => {
                  const selected = (settings.fontFamily || 'fraunces') === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={selected}
                      className={`preset ${selected ? 'selected' : ''}`}
                      onClick={() => onUpdateSettings({ fontFamily: f.id })}
                    >
                      <span style={{ fontFamily: f.family, fontSize: '14px', fontWeight: 600 }}>{f.label}</span>
                      <small>{f.sub}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* Flower Selector */}
        <div className="sec">
          <div className="lbl">Flowers</div>
          <div className="grid2">
            {FLOWERS.map(([id, label]) => {
              const selected = flowerType === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={selected}
                  className={`preset ${selected ? 'selected' : ''}`}
                  onClick={() => setFlowerType(id)}
                >
                  <span style={{ fontSize: '13px' }}>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Motion Presets */}
        <div className="sec">
          <div className="lbl">Motion</div>
          <div className="grid2">
            {PRESETS.map((p) => {
              const selected = presetId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={selected}
                  className={`preset ${selected ? 'selected' : ''}`}
                  onClick={() => handleSelectPreset(p.id)}
                >
                  <span style={{ fontSize: '13px', fontWeight: 500 }}>{p.label}</span>
                  <small>{p.sub}</small>
                </button>
              );
            })}
          </div>
        </div>

        {/* Flower Bloom Animation */}
        {settings && onUpdateSettings && (
          <>
            <div className="sec">
              <div className="lbl">Flower Animation</div>
              <div className="grid2">
                {FLOWER_ANIMS.map(([id, label]) => {
                  const selected = (settings.flowerAnim || 'unfurl') === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={selected}
                      className={`preset ${selected ? 'selected' : ''}`}
                      onClick={() => handleSelectFlowerAnim(id)}
                    >
                      <span style={{ fontSize: '13px' }}>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sec">
              <div className="lbl">Jitter</div>
              <div className="grid2">
                {JITTER_MODES.map(([id, label]) => {
                  const selected = (settings.jitterMode || 'smooth') === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={selected}
                      className={`preset ${selected ? 'selected' : ''}`}
                      onClick={() => handleSelectJitter(id)}
                    >
                      <span style={{ fontSize: '13px' }}>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sec">
              <div className="lbl">Atmosphere</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                {WEATHER_MODES.map((w) => {
                  const selected = (settings.weather || 'petals') === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      aria-pressed={selected}
                      className={`preset ${selected ? 'selected' : ''}`}
                      onClick={() => handleSelectAtmosphere(w.id)}
                      style={{
                        padding: '8px 6px',
                        alignItems: 'center',
                        textAlign: 'center',
                      }}
                    >
                      <span style={{ fontSize: '12.5px', fontWeight: 500 }}>{w.label}</span>
                      <small style={{ fontSize: '10px', lineHeight: 1.25 }}>{w.sub}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* Palette Cards */}
        <div className="sec">
          <div className="lbl">Palette</div>
          <div className="grid2">
            {PAL.map((p, i) => {
              const selected = paletteIndex === i;
              return (
                <button
                  key={p[0]}
                  type="button"
                  aria-pressed={selected}
                  className={`pcard ${selected ? 'selected' : ''}`}
                  onClick={(e) => handleSelectPosterPalette(i, e)}
                  aria-label={p[0]}
                >
                  <span className="sw2" style={{ background: p[1] }}>
                    <span style={{ width: '18px', height: '18px', borderRadius: '50%', background: p[2] }} />
                    <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: p[3], marginLeft: '-4px' }} />
                    <span
                      style={{
                        fontFamily: "'Fraunces', Georgia, serif",
                        fontWeight: 700,
                        fontSize: '18px',
                        color: p[5],
                        marginLeft: '8px',
                      }}
                    >
                      Aa
                    </span>
                  </span>
                  <span style={{ padding: '0 4px', fontSize: '12px' }}>{p[0]}</span>
                </button>
              );
            })}

            <button
              type="button"
              aria-pressed={paletteIndex === 'custom'}
              className={`pcard ${paletteIndex === 'custom' ? 'selected' : ''}`}
              onClick={(e) => handleSelectPosterPalette('custom', e)}
              aria-label="Custom palette"
            >
              <span className="sw2" style={{ background: (customPalette && customPalette[0]) || '#0F172A' }}>
                <span style={{ width: '18px', height: '18px', borderRadius: '50%', background: (customPalette && customPalette[1]) || '#FB7185' }} />
                <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: (customPalette && customPalette[2]) || '#34D399', marginLeft: '-4px' }} />
                <span
                  style={{
                    fontFamily: "'Fraunces', Georgia, serif",
                    fontWeight: 700,
                    fontSize: '18px',
                    color: (customPalette && customPalette[4]) || '#F8FAFC',
                    marginLeft: '8px',
                  }}
                >
                  Aa
                </span>
              </span>
              <span style={{ padding: '0 4px', fontSize: '12px' }}>Custom</span>
            </button>
          </div>

          {paletteIndex === 'custom' && customPalette && onUpdateCustomPalette && (
            <div style={{ marginTop: '6px' }}>
              <CustomPaletteEditor
                compact
                customPalette={customPalette}
                onUpdateCustomPalette={handleUpdateCustomPosterPalette}
              />
            </div>
          )}
        </div>

        {/* Export Actions & Downloadable Resolution / FPS */}
        <div className="sec exp">
          <div className="lbl" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Export · {currentRatio.w * resolutionScale} × {currentRatio.h * resolutionScale}</span>
            <span style={{ fontSize: '11px', opacity: 0.75, fontWeight: 500 }}>{exportFps} FPS</span>
          </div>

          {/* Resolution Selector (1x, 2x, 3x) */}
          <div style={{ marginBottom: '8px' }}>
            <div className="sub" style={{ marginBottom: '6px', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Resolution
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
              {[
                { scale: 1, label: '1x', sub: `${currentRatio.w} × ${currentRatio.h}` },
                { scale: 2, label: '2x', sub: `${currentRatio.w * 2} × ${currentRatio.h * 2}` },
                { scale: 3, label: '3x', sub: `${currentRatio.w * 3} × ${currentRatio.h * 3}` },
              ].map((r) => {
                const selected = resolutionScale === r.scale;
                return (
                  <button
                    key={r.scale}
                    type="button"
                    aria-pressed={selected}
                    className={`preset ${selected ? 'selected' : ''}`}
                    onClick={() => setResolutionScale(r.scale)}
                    style={{
                      padding: '7px 4px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      textAlign: 'center',
                      borderRadius: '10px',
                    }}
                  >
                    <span style={{ fontSize: '13px', fontWeight: 600 }}>{r.label}</span>
                    <small style={{ fontSize: '10px' }}>{r.sub}</small>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ marginBottom: '8px' }}>
            <div className="sub" style={{ marginBottom: '6px', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Downloadable Frame Rate
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
              {[
                { value: 15, label: '15 fps', sub: 'Fast' },
                { value: 24, label: '24 fps', sub: 'Film' },
                { value: 30, label: '30 fps', sub: 'Default' },
                { value: 60, label: '60 fps', sub: 'Smooth' },
              ].map((f) => {
                const selected = exportFps === f.value;
                return (
                  <button
                    key={f.value}
                    type="button"
                    aria-pressed={selected}
                    className={`preset ${selected ? 'selected' : ''}`}
                    onClick={() => setExportFps(f.value)}
                    style={{
                      padding: '7px 4px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      textAlign: 'center',
                      borderRadius: '10px',
                    }}
                  >
                    <span style={{ fontSize: '13px', fontWeight: 600 }}>{f.value}</span>
                    <small style={{ fontSize: '10px' }}>{f.sub}</small>
                  </button>
                );
              })}
            </div>
          </div>

          <button type="button" id="vid" onClick={handleExportVideo} disabled={busy}>
            {busy ? 'Exporting…' : `Export MP4 / WebM loop (${exportFps} fps)`}
          </button>
          <button type="button" id="gifbtn" onClick={handleExportGif} disabled={busy}>
            {`GIF loop · ${Math.round(currentRatio.w / 2)} × ${Math.round(currentRatio.h / 2)} (${Math.min(30, exportFps)} fps)`}
          </button>
          <button type="button" id="frames" onClick={handleExportFrames} disabled={busy}>
            {`PNG frames (.zip · ${exportFps} fps)`}
          </button>
          <div className="grid2">
            <button type="button" className="ghost" onClick={handleExportPNG} disabled={busy}>
              PNG frame ({resolutionScale}x)
            </button>
            <button type="button" className="ghost" onClick={handleExportSVG} disabled={busy}>
              SVG frame
            </button>
          </div>
          {busy && (
            <button type="button" className="ghost" onClick={handleCancelExport} style={{ borderColor: '#FF5A4E', color: '#FF8A80' }}>
              Cancel export
            </button>
          )}
          <div className="sub" style={{ minHeight: '16px' }}>
            {status}
          </div>
        </div>

        {onOpenSuggestions && (
          <div className="poster-suggestions-footer">
            <button
              type="button"
              className="ghost poster-suggestions-btn"
              onClick={onOpenSuggestions}
              title="Send suggestions or improvements via email"
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                <polyline points="22,6 12,13 2,6" />
              </svg>
              <span>Suggestions & Improvements</span>
            </button>
          </div>
        )}
      </div>

      <div data-tg="stage">
        <canvas id="pcv" ref={canvasRef} />
        <InkBleedOverlay ref={posterInkRef} className="poster-ink-overlay" />
      </div>
    </div>
  );
}
