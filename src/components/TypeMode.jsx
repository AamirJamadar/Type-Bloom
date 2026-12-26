import React, { useState, useEffect, useRef } from 'react';
import {
  createPixiGardenRenderer,
  destroyPixiRendererOnCanvas,
} from '../engine/pixiRenderer';
import { getPreferredRenderScale } from '../engine/utils';

const SENT = String.fromCharCode(0x200b);

export default function TypeMode({
  engine,
  paletteIndex,
  flowerType,
  onTextChange,
  onCopy,
  onNotify,
  canvasRef: externalCanvasRef,
  active,
}) {
  const internalCanvasRef = useRef(null);
  const canvasRef = externalCanvasRef || internalCanvasRef;
  const inputRef = useRef(null);
  const lastTapRef = useRef(null);
  const lastPlantRef = useRef(0);
  const touchStartRef = useRef(null);
  const lastTouchFocusRef = useRef(0);
  const pendingFlyTimerRef = useRef(null);
  const rafRef = useRef(null);
  const kdRef = useRef(false);
  const ivRef = useRef(SENT);
  const composingRef = useRef(false);
  const [isAllSelected, setIsAllSelected] = useState(false);
  const isAllSelectedRef = useRef(false);

  const onTextChangeRef = useRef(onTextChange);
  const onCopyRef = useRef(onCopy);
  const onNotifyRef = useRef(onNotify);
  const prevFlowerTypeRef = useRef(flowerType);
  useEffect(() => { onTextChangeRef.current = onTextChange; }, [onTextChange]);
  useEffect(() => { onCopyRef.current = onCopy; }, [onCopy]);
  useEffect(() => { onNotifyRef.current = onNotify; }, [onNotify]);

  // Replay staggered flower bloom whenever user switches flower type in Type Mode
  useEffect(() => {
    if (prevFlowerTypeRef.current !== flowerType) {
      prevFlowerTypeRef.current = flowerType;
      if (active) engine.replayFlowerBloom();
    }
  }, [flowerType, active, engine]);

  useEffect(() => {
    isAllSelectedRef.current = isAllSelected;
    engine.isAllSelected = isAllSelected;
  }, [isAllSelected, engine]);

  useEffect(() => {
    const handleSelectAllCustom = () => {
      setIsAllSelected(true);
      isAllSelectedRef.current = true;
      engine.isAllSelected = true;
      if (onNotifyRef.current) onNotifyRef.current('All text selected');
    };
    window.addEventListener('tg-select-all', handleSelectAllCustom);
    return () => window.removeEventListener('tg-select-all', handleSelectAllCustom);
  }, [engine]);

  const dimsRef = useRef({ width: window.innerWidth, height: window.innerHeight, dpr: 1 });
  const ctxRef = useRef(null);
  const pixiRef = useRef(null);
  const pixiStateRef = useRef('pending'); // 'pending' | 'ready' | 'fallback'
  const contextLostRef = useRef(false);
  const activePropsRef = useRef({ paletteIndex, flowerType, active });

  useEffect(() => {
    activePropsRef.current = { paletteIndex, flowerType, active };
  }, [paletteIndex, flowerType, active]);

  // Initialize GPU-accelerated PixiJS renderer on the TypeMode canvas
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return undefined;

    const controller = new AbortController();
    let mountedInstance = null;
    pixiStateRef.current = 'pending';

    const parent = cv.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : cv.getBoundingClientRect();
    const dpr = getPreferredRenderScale(window.devicePixelRatio || 1);
    const width = (rect.width > 0 ? rect.width : window.innerWidth) || 1200;
    const height = (rect.height > 0 ? rect.height : window.innerHeight) || 800;
    dimsRef.current = { width, height, dpr };

    const onContextLost = (e) => {
      e.preventDefault();
      contextLostRef.current = true;
    };
    const onContextRestored = () => {
      contextLostRef.current = false;
      engine.lt = performance.now();
    };
    cv.addEventListener('webglcontextlost', onContextLost);
    cv.addEventListener('webglcontextrestored', onContextRestored);

    createPixiGardenRenderer(cv, { width, height, dpr }, controller.signal).then((instance) => {
      if (controller.signal.aborted) {
        if (instance) destroyPixiRendererOnCanvas(cv, instance);
        return;
      }
      if (instance) {
        mountedInstance = instance;
        pixiRef.current = instance;
        pixiStateRef.current = 'ready';
        const { width: w, height: h, dpr: r } = dimsRef.current;
        instance.resize(w, h, r);
        const cur = activePropsRef.current;
        if (cur.active) {
          instance.paintTypeMode(engine, w, h, r, cur.paletteIndex, cur.flowerType, true);
        }
      } else {
        pixiStateRef.current = 'fallback';
        const { width: w, height: h, dpr: r } = dimsRef.current;
        cv.width = Math.round(w * r);
        cv.height = Math.round(h * r);
        ctxRef.current = cv.getContext('2d');
      }
    });

    return () => {
      controller.abort();
      cv.removeEventListener('webglcontextlost', onContextLost);
      cv.removeEventListener('webglcontextrestored', onContextRestored);
      contextLostRef.current = false;
      pixiRef.current = null;
      if (mountedInstance) {
        destroyPixiRendererOnCanvas(cv, mountedInstance);
        mountedInstance = null;
      }
    };
  }, [engine, canvasRef]);

  useEffect(() => {
    const handleResize = () => {
      const cv = canvasRef.current;
      if (!cv) return;
      const parent = cv.parentElement;
      const rect = parent ? parent.getBoundingClientRect() : cv.getBoundingClientRect();
      const dpr = getPreferredRenderScale(window.devicePixelRatio || 1);
      const width = (rect.width > 0 ? rect.width : window.innerWidth) || 1200;
      const height = (rect.height > 0 ? rect.height : window.innerHeight) || 800;
      dimsRef.current = { width, height, dpr };

      if (pixiRef.current) {
        pixiRef.current.resize(width, height, dpr);
      } else if (pixiStateRef.current === 'fallback') {
        cv.width = Math.round(width * dpr);
        cv.height = Math.round(height * dpr);
        ctxRef.current = cv.getContext('2d');
      }
      engine.layout(width, height, false, false, !engine.Sd || engine.Sd < 10);
    };

    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, [engine, canvasRef]);

  useEffect(() => {
    if (!active) return;
    const cv = canvasRef.current;
    if (cv) {
      const parent = cv.parentElement;
      const rect = parent ? parent.getBoundingClientRect() : cv.getBoundingClientRect();
      const dpr = getPreferredRenderScale(window.devicePixelRatio || 1);
      const width = (rect.width > 0 ? rect.width : window.innerWidth) || 1200;
      const height = (rect.height > 0 ? rect.height : window.innerHeight) || 800;
      dimsRef.current = { width, height, dpr };
      if (pixiRef.current) {
        pixiRef.current.resize(width, height, dpr);
      } else if (pixiStateRef.current === 'fallback') {
        cv.width = Math.round(width * dpr);
        cv.height = Math.round(height * dpr);
        ctxRef.current = cv.getContext('2d');
      }
      engine.layout(width, height, false, false, true);
    }
    if (inputRef.current) {
      inputRef.current.focus({ preventScroll: true });
    }
  }, [active, engine, canvasRef]);

  // Animation Loop (PixiJS WebGL primary, Canvas 2D automatic fallback; pauses while tab hidden)
  useEffect(() => {
    if (!active) return;

    let running = true;
    const loop = () => {
      if (!running) return;
      if (!document.hidden && !contextLostRef.current) {
        try {
          const cv = canvasRef.current;
          const { width, height, dpr } = dimsRef.current;
          if (pixiRef.current && pixiStateRef.current === 'ready') {
            pixiRef.current.paintTypeMode(engine, width, height, dpr, paletteIndex, flowerType, true);
          } else if (cv && pixiStateRef.current === 'fallback') {
            if (!ctxRef.current) ctxRef.current = cv.getContext('2d');
            const ctx = ctxRef.current;
            if (ctx) {
              engine.paintTypeMode(ctx, width, height, dpr, paletteIndex, flowerType, true);
            }
          }
        } catch (err) {
          console.error('TypeMode paint error:', err);
        }
      }
      rafRef.current = requestAnimationFrame(loop);
    };

    const onVisibilityChange = () => {
      if (!document.hidden) engine.lt = performance.now();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    loop();

    return () => {
      running = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [engine, paletteIndex, flowerType, active, canvasRef]);

  // Global Pointer tracking
  useEffect(() => {
    if (!active) return;

    const onPointerMove = (e) => {
      engine.mx = e.clientX;
      engine.my = e.clientY;
    };
    const onPointerLeave = () => {
      engine.mx = null;
      engine.my = null;
    };
    const onMouseOut = (e) => {
      if (!e.relatedTarget) {
        engine.mx = null;
        engine.my = null;
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });
    document.addEventListener('mouseout', onMouseOut, { passive: true });

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('mouseout', onMouseOut);
    };
  }, [engine, active]);

  // Clear pending butterfly timer on unmount
  useEffect(() => {
    return () => {
      if (pendingFlyTimerRef.current) clearTimeout(pendingFlyTimerRef.current);
    };
  }, []);

  // Keyboard & Clipboard Handler
  useEffect(() => {
    if (!active) return;

    const handleKeyDown = (e) => {
      if (e.target && e.target.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) {
        return;
      }
      if (
        e.target &&
        (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT' || e.target.isContentEditable) &&
        e.target !== inputRef.current
      ) {
        return;
      }

      if (e.metaKey || e.ctrlKey) {
        const key = e.key.toLowerCase();
        if (key === 'a') {
          e.preventDefault();
          setIsAllSelected(true);
          isAllSelectedRef.current = true;
          engine.isAllSelected = true;
          if (onNotifyRef.current) onNotifyRef.current('All text selected');
          return;
        }
        if (key === 'c') {
          if (onCopyRef.current) onCopyRef.current();
          return;
        }
        if (key === 'v') {
          return;
        }
        if (key === 's') {
          e.preventDefault();
        }
        return;
      }
      if (e.altKey) return;

      const now = performance.now();
      engine.lastKey = now;
      const cv = canvasRef.current;
      const W = cv && cv.clientWidth > 0 ? cv.clientWidth : (window.innerWidth || 1200);
      const H = cv && cv.clientHeight > 0 ? cv.clientHeight : (window.innerHeight || 800);

      if (isAllSelectedRef.current) {
        if (e.key === 'Backspace' || e.key === 'Delete') {
          e.preventDefault();
          engine.clear();
          setIsAllSelected(false);
          isAllSelectedRef.current = false;
          engine.isAllSelected = false;
          engine.layout(W, H, false, false, true);
          if (onTextChangeRef.current) onTextChangeRef.current('');
          return;
        }
        if (e.key === 'Escape' || ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
          setIsAllSelected(false);
          isAllSelectedRef.current = false;
          engine.isAllSelected = false;
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          engine.clear();
          setIsAllSelected(false);
          isAllSelectedRef.current = false;
          engine.isAllSelected = false;
          engine.addNewLine(now);
          engine.layout(W, H, false, false, true);
          if (onTextChangeRef.current) onTextChangeRef.current(engine.getLiveText());
          return;
        }
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          engine.clear();
          setIsAllSelected(false);
          isAllSelectedRef.current = false;
          engine.isAllSelected = false;
          engine.addLetter(e.key, now);
          engine.layout(W, H, false, false, true);
          if (onTextChangeRef.current) onTextChangeRef.current(engine.getLiveText());
          return;
        }
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        kdRef.current = true;
        setTimeout(() => { kdRef.current = false; }, 25);
        engine.wither(now);
        engine.layout(W, H);
        if (onTextChangeRef.current) onTextChangeRef.current(engine.getLiveText());
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        kdRef.current = true;
        setTimeout(() => { kdRef.current = false; }, 25);
        engine.addNewLine(now);
        engine.layout(W, H);
        if (onTextChangeRef.current) onTextChangeRef.current(engine.getLiveText());
        return;
      }

      if (e.key.length === 1) {
        e.preventDefault();
        kdRef.current = true;
        setTimeout(() => { kdRef.current = false; }, 25);
        engine.addLetter(e.key, now);
        const shouldSnap = !engine.Sd || engine.Sd < 10;
        engine.layout(W, H, false, false, shouldSnap);
        if (onTextChangeRef.current) onTextChangeRef.current(engine.getLiveText());
      }
    };

    const handlePaste = (e) => {
      if (
        e.target &&
        (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) &&
        e.target !== inputRef.current
      ) {
        return;
      }
      const pasted = (e.clipboardData || window.clipboardData)?.getData('text');
      if (pasted) {
        e.preventDefault();
        const cv = canvasRef.current;
        const W = cv && cv.clientWidth > 0 ? cv.clientWidth : (window.innerWidth || 1200);
        const H = cv && cv.clientHeight > 0 ? cv.clientHeight : (window.innerHeight || 800);
        if (isAllSelectedRef.current) {
          engine.clear();
          setIsAllSelected(false);
          isAllSelectedRef.current = false;
          engine.isAllSelected = false;
        }
        engine.insertText(pasted, false);
        engine.layout(W, H, false, false, true);
        const live = engine.getLiveText();
        if (onTextChangeRef.current) onTextChangeRef.current(live);
        if (onNotifyRef.current) onNotifyRef.current(`Pasted "${pasted.slice(0, 16)}${pasted.length > 16 ? '…' : ''}"`);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('paste', handlePaste);
    };
  }, [engine, active, canvasRef]);

  // Focus hidden input reliably across desktop, iOS Safari, and Android Chrome.
  const focusInput = (allowRefocus = false) => {
    const inp = inputRef.current;
    if (!inp) return;
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    const keyboardOpen = vv ? vv.height < window.innerHeight * 0.85 : false;
    if (allowRefocus && !keyboardOpen && document.activeElement === inp && !composingRef.current) {
      inp.blur();
    }
    inp.focus({ preventScroll: true });
  };

  const handleTouchStart = (e) => {
    const t = e.touches && e.touches[0];
    if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e) => {
    if (!active) return;
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const t = e.changedTouches && e.changedTouches[0];
    if (start && t && Math.hypot(t.clientX - start.x, t.clientY - start.y) > 16) return;
    lastTouchFocusRef.current = performance.now();
    focusInput(true);
  };

  const handleClick = () => {
    if (!active) return;
    if (performance.now() - lastTouchFocusRef.current < 400) return;
    focusInput(false);
  };

  // Pointer interactions: handles typing taps, butterfly spawn, and planting flowers
  const handlePointerDown = (e) => {
    if (!active) return;
    const cv = canvasRef.current;
    if (!cv) return;

    if (isAllSelectedRef.current) {
      setIsAllSelected(false);
      isAllSelectedRef.current = false;
      engine.isAllSelected = false;
    }

    const rect = cv.getBoundingClientRect();
    const cx = e.clientX;
    const cy = e.clientY;

    if (e.pointerType !== 'touch') {
      focusInput(false);
    }

    const now = performance.now();
    const lp = lastTapRef.current;
    lastTapRef.current = { t: now, x: cx, y: cy };

    if (
      lp &&
      now - lp.t < 340 &&
      Math.hypot(cx - lp.x, cy - lp.y) < 40 &&
      now - lastPlantRef.current > 1500
    ) {
      if (pendingFlyTimerRef.current) {
        clearTimeout(pendingFlyTimerRef.current);
        pendingFlyTimerRef.current = null;
      }
      lastPlantRef.current = now;
      lastTapRef.current = null;
      engine.plantRose(cx / rect.width, cy / rect.height);
      return;
    }

    if (pendingFlyTimerRef.current) clearTimeout(pendingFlyTimerRef.current);
    pendingFlyTimerRef.current = setTimeout(() => {
      pendingFlyTimerRef.current = null;
      engine.spawnFly(cx, cy, rect.width, rect.height);
    }, 230);
  };

  // Virtual keyboard / IME input diff handler
  const handleInputChange = (e) => {
    if (!e || !e.target) return;
    if (kdRef.current) {
      if (!composingRef.current) {
        if (inputRef.current) inputRef.current.value = SENT;
        ivRef.current = SENT;
      }
      return;
    }
    const cur = e.target.value;
    const old = ivRef.current || SENT;
    const now = performance.now();
    engine.lastKey = now;
    const cv = canvasRef.current;
    const W = cv && cv.clientWidth > 0 ? cv.clientWidth : (window.innerWidth || 1200);
    const H = cv && cv.clientHeight > 0 ? cv.clientHeight : (window.innerHeight || 800);

    if (isAllSelectedRef.current) {
      engine.clear();
      setIsAllSelected(false);
      isAllSelectedRef.current = false;
      engine.isAllSelected = false;
    }

    let p = 0;
    while (p < old.length && p < cur.length && old[p] === cur[p]) p++;
    let dels = old.length - p;
    if (p === 0 && old[0] === SENT && old.length > 1) dels -= 1;

    for (let i = 0; i < dels; i++) {
      engine.wither(now);
    }

    for (const ch of cur.slice(p)) {
      if (ch === SENT) continue;
      if (ch.charCodeAt(0) === 10 || ch === '\n') {
        engine.addNewLine(now);
      } else {
        engine.addLetter(ch, now);
      }
    }

    if (composingRef.current) {
      ivRef.current = cur;
    } else {
      ivRef.current = SENT;
      if (inputRef.current) inputRef.current.value = SENT;
    }

    const shouldSnap = !engine.Sd || engine.Sd < 10;
    engine.layout(W, H, false, false, shouldSnap);
    if (onTextChangeRef.current) onTextChangeRef.current(engine.getLiveText());
  };

  return (
    <div
      className="garden-type-wrap"
      style={{
        position: 'absolute',
        inset: 0,
        display: active ? 'block' : 'none',
      }}
      onPointerDown={handlePointerDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onClick={handleClick}
    >
      <canvas id="cv" ref={canvasRef} />
      <input
        ref={inputRef}
        id="inp"
        inputMode="text"
        enterKeyHint="enter"
        defaultValue={SENT}
        onChange={handleInputChange}
        onCompositionStart={() => { composingRef.current = true; }}
        onCompositionEnd={() => {
          composingRef.current = false;
          setTimeout(() => {
            if (!composingRef.current && inputRef.current) {
              handleInputChange({ target: inputRef.current });
            }
          }, 0);
        }}
        aria-label="Type to grow a garden"
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck="false"
      />
    </div>
  );
}
