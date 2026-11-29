import React, { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import { InkBleedController } from '../engine/inkBleed';

export function getEventOrigin(e) {
  if (!e) return undefined;
  if (typeof e.clientX === 'number' && typeof e.clientY === 'number' && (e.clientX !== 0 || e.clientY !== 0)) {
    return { x: e.clientX, y: e.clientY };
  }
  const el = e.currentTarget;
  if (el && typeof el.getBoundingClientRect === 'function') {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  return undefined;
}

const InkBleedOverlay = forwardRef(function InkBleedOverlay(
  { className = 'ink-bleed-overlay', style },
  ref
) {
  const canvasRef = useRef(null);
  const controllerRef = useRef(null);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return undefined;
    const ctrl = new InkBleedController(cv);
    controllerRef.current = ctrl;
    ctrl.resize();

    const onResize = () => ctrl.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      ctrl.destroy();
      controllerRef.current = null;
    };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      trigger(sourceCanvas, nextPalette, origin, matchTargetBounds = false) {
        const cv = canvasRef.current;
        const ctrl = controllerRef.current;
        if (!cv || !ctrl || !sourceCanvas) return;
        if (matchTargetBounds) {
          cv.style.left = `${sourceCanvas.offsetLeft}px`;
          cv.style.top = `${sourceCanvas.offsetTop}px`;
          cv.style.width = `${sourceCanvas.offsetWidth}px`;
          cv.style.height = `${sourceCanvas.offsetHeight}px`;
        }
        ctrl.trigger(sourceCanvas, nextPalette, origin);
      },
      cancel() {
        controllerRef.current?.cancel();
      },
    }),
    []
  );

  return (
    <canvas
      ref={canvasRef}
      className={className}
      aria-hidden="true"
      style={{
        display: 'none',
        pointerEvents: 'none',
        ...style,
      }}
    />
  );
});

export default InkBleedOverlay;
