export interface View { k: number; x: number; y: number }
export const HOME: View = { k: 1, x: 0, y: 0 };
export const MAX = 12;

/** Keeps the map covering the frame, so it can never be dragged out of sight. */
export function clamp({ k, x, y }: View, w: number, h: number): View {
  const z = Math.min(MAX, Math.max(1, k));
  return { k: z, x: Math.min(0, Math.max(w * (1 - z), x)), y: Math.min(0, Math.max(h * (1 - z), y)) };
}

/** Zooms by a factor while the map point under (px, py) stays where it is. */
export function zoomAt(v: View, factor: number, px: number, py: number, w: number, h: number): View {
  const k = Math.min(MAX, Math.max(1, v.k * factor)), r = k / v.k;
  return clamp({ k, x: px - (px - v.x) * r, y: py - (py - v.y) * r }, w, h);
}

export function centerOn(k: number, mx: number, my: number, w: number, h: number): View {
  return clamp({ k, x: w / 2 - mx * k, y: h / 2 - my * k }, w, h);
}

export interface Zoom {
  view: () => View;
  set: (v: View) => void;
  /** True right after a drag, so the click that ends it does not pick a country. */
  dragged: () => boolean;
}

export function attachZoom(svg: SVGSVGElement, layer: SVGGElement, w: number, h: number, onChange: (v: View) => void): Zoom {
  let view = HOME, moved = false;
  const fingers = new Map<number, { x: number; y: number }>();
  const toMap = (e: { clientX: number; clientY: number }) => {
    const b = svg.getBoundingClientRect();
    return { x: ((e.clientX - b.left) / b.width) * w, y: ((e.clientY - b.top) / b.height) * h };
  };
  const set = (v: View) => {
    view = v;
    layer.setAttribute('transform', `translate(${v.x} ${v.y}) scale(${v.k})`);
    svg.classList.toggle('zoomed', v.k > 1);
    onChange(v);
  };

  svg.addEventListener('wheel', e => {
    if (!e.ctrlKey && !e.metaKey) return; // plain scrolling belongs to the page
    e.preventDefault();
    const p = toMap(e);
    set(zoomAt(view, Math.exp(-e.deltaY * 0.004), p.x, p.y, w, h));
  }, { passive: false });
  svg.addEventListener('dblclick', e => { const p = toMap(e); set(zoomAt(view, 2, p.x, p.y, w, h)); });

  svg.addEventListener('pointerdown', e => {
    if (fingers.size === 0) moved = false;
    fingers.set(e.pointerId, toMap(e));
  });
  svg.addEventListener('pointermove', e => {
    const from = fingers.get(e.pointerId);
    if (!from) return;
    const to = toMap(e), other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const before = Math.hypot(from.x - other.x, from.y - other.y), after = Math.hypot(to.x - other.x, to.y - other.y);
      moved = true;
      set(zoomAt(view, after / Math.max(before, 1), (to.x + other.x) / 2, (to.y + other.y) / 2, w, h));
    } else if (view.k > 1) {
      if (!moved && Math.hypot(to.x - from.x, to.y - from.y) < 6) return;
      if (!moved) svg.setPointerCapture(e.pointerId);
      moved = true;
      set(clamp({ k: view.k, x: view.x + to.x - from.x, y: view.y + to.y - from.y }, w, h));
    }
    fingers.set(e.pointerId, to);
  });
  for (const end of ['pointerup', 'pointercancel', 'pointerleave'] as const) svg.addEventListener(end, e => fingers.delete(e.pointerId));
  return { view: () => view, set, dragged: () => moved };
}
