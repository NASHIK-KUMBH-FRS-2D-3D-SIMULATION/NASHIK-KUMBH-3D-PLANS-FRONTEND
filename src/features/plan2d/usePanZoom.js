import { useCallback, useEffect, useRef, useState } from 'react';
import { WORLD } from '../../data/frame.js';

/**
 * Compute an aspect-fitted SVG viewBox around a `[x0, y0, x1, y1]` box.
 * @param {readonly [number, number, number, number]} b
 * @param {number} aspect
 * @param {number} [pad]
 */
export function boxView(b, aspect, pad = 0.06) {
  const [x0, y0, x1, y1] = b;
  let w = (x1 - x0) * (1 + pad * 2);
  let h = (y1 - y0) * (1 + pad * 2);
  if (w / h < aspect) w = h * aspect;
  else h = w / aspect;
  return {
    x: (x0 + x1) / 2 - w / 2,
    y: (y0 + y1) / 2 - h / 2,
    w,
    h,
  };
}

/**
 * Manage SVG pan, wheel-zoom, pinch-zoom, double-click zoom, and animated viewBox transitions.
 * @param {import('react').RefObject<SVGSVGElement | null>} svgRef
 * @param {readonly [number, number, number, number]} [world] what the first view frames (the plan
 *   by default; the railway's drawing for a station whose 2D plan is the railway's line diagram)
 */
export function usePanZoom(svgRef, world = WORLD) {
  const [size, setSize] = useState({ w: 1200, h: 700 });
  const [vb, setVb] = useState(() => boxView(world, 1200 / 700, 0.01));
  const vbRef = useRef(vb);
  vbRef.current = vb;
  const animRef = useRef(0);
  const ptrsRef = useRef(new Map());
  const dragRef = useRef(null);
  const movedRef = useRef(false);

  const aspect = useCallback(() => {
    const svg = svgRef.current;
    const w = svg?.clientWidth || size.w || 1200;
    const h = svg?.clientHeight || size.h || 700;
    return w / Math.max(1, h);
  }, [size.h, size.w, svgRef]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const updateSize = () => {
      const w = svg.clientWidth || window.innerWidth;
      const h = svg.clientHeight || Math.max(1, window.innerHeight - 106);
      setSize({ w, h });
      const cur = vbRef.current;
      const a = w / Math.max(1, h);
      const nextH = cur.w / a;
      const cy = cur.y + cur.h / 2;
      setVb({ x: cur.x, y: cy - nextH / 2, w: cur.w, h: nextH });
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [svgRef]);

  const cancelAnim = useCallback(() => {
    if (animRef.current) {
      cancelAnimationFrame(animRef.current);
      animRef.current = 0;
    }
  }, []);

  const goTo = useCallback(
    (target, ms = 550) => {
      cancelAnim();
      const from = { ...vbRef.current };
      const t0 = performance.now();
      const step = (now) => {
        const u = Math.min(1, (now - t0) / ms);
        const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        setVb({
          x: from.x + (target.x - from.x) * e,
          y: from.y + (target.y - from.y) * e,
          w: from.w + (target.w - from.w) * e,
          h: from.h + (target.h - from.h) * e,
        });
        if (u < 1) {
          animRef.current = requestAnimationFrame(step);
        } else {
          animRef.current = 0;
        }
      };
      animRef.current = requestAnimationFrame(step);
    },
    [cancelAnim]
  );

  const focusBox = useCallback(
    (box, pad = 0.08, ms = 550) => {
      goTo(boxView(box, aspect(), pad), ms);
    },
    [aspect, goTo]
  );

  const zoomAt = useCallback(
    (factor, clientX, clientY) => {
      const svg = svgRef.current;
      const rect = svg?.getBoundingClientRect();
      const px = clientX != null && rect?.width ? (clientX - rect.left) / rect.width : 0.5;
      const py = clientY != null && rect?.height ? (clientY - rect.top) / rect.height : 0.5;
      const cur = vbRef.current;
      const w = Math.max(30, Math.min(3200, cur.w * factor));
      const h = w / aspect();
      setVb({
        x: cur.x + (cur.w - w) * px,
        y: cur.y + (cur.h - h) * py,
        w,
        h,
      });
    },
    [aspect, svgRef]
  );

  const onWheel = useCallback(
    (e) => {
      e.preventDefault();
      cancelAnim();
      zoomAt(Math.exp(e.deltaY * 0.0015), e.clientX, e.clientY);
    },
    [cancelAnim, zoomAt]
  );

  const onPointerDown = useCallback(
    (e) => {
      ptrsRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore in jsdom
      }
      cancelAnim();
      movedRef.current = false;
      dragRef.current = { x: e.clientX, y: e.clientY, vb: { ...vbRef.current } };
    },
    [cancelAnim]
  );

  const onPointerMove = useCallback(
    (e) => {
      const ptrs = ptrsRef.current;
      if (!ptrs.has(e.pointerId)) return false;
      const prev = ptrs.get(e.pointerId);
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 2) {
        const vals = [...ptrs.values()];
        const other = [...ptrs.entries()].find(([id]) => id !== e.pointerId)?.[1];
        if (other) {
          const d1 = Math.hypot(prev.x - other.x, prev.y - other.y);
          const d2 = Math.hypot(vals[0].x - vals[1].x, vals[0].y - vals[1].y);
          if (d1 > 0) {
            zoomAt(d1 / d2, (vals[0].x + vals[1].x) / 2, (vals[0].y + vals[1].y) / 2);
          }
        }
        movedRef.current = true;
        dragRef.current = null;
        return true;
      }
      if (!dragRef.current) return false;
      const dx = e.clientX - dragRef.current.x;
      const dy = e.clientY - dragRef.current.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) movedRef.current = true;
      const svgW = svgRef.current?.clientWidth || size.w || 1200;
      const s = dragRef.current.vb.w / svgW;
      setVb({
        ...dragRef.current.vb,
        x: dragRef.current.vb.x - dx * s,
        y: dragRef.current.vb.y - dy * s,
      });
      return true;
    },
    [size.w, svgRef, zoomAt]
  );

  const onPointerUp = useCallback((e) => {
    ptrsRef.current.delete(e.pointerId);
    if (!ptrsRef.current.size) {
      dragRef.current = null;
    }
    return movedRef.current;
  }, []);

  useEffect(() => () => cancelAnim(), [cancelAnim]);

  const scalePxPerUnit = (size.w || 1200) / Math.max(1, vb.w);

  return {
    vb,
    scalePxPerUnit,
    aspect,
    goTo,
    focusBox,
    zoomAt,
    onWheel,
    onPointerDown,
    onPointerMove,
    onPointerUp,
  };
}
