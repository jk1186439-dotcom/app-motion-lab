/** Pointer gestures with button/keyboard alternatives provided by callers. */
export function swipe(el: HTMLElement, opts: { onLeft?: () => void; onRight?: () => void; onUp?: () => void; onDown?: () => void; threshold?: number }): () => void {
  let x = 0, y = 0, active = false;
  const down = (e: PointerEvent) => { x = e.clientX; y = e.clientY; active = true; };
  const up = (e: PointerEvent) => {
    if (!active) return; active = false;
    const dx = e.clientX - x, dy = e.clientY - y, t = opts.threshold ?? 42;
    if (Math.abs(dx) > Math.abs(dy)) { if (dx < -t) opts.onLeft?.(); else if (dx > t) opts.onRight?.(); }
    else if (dy < -t) opts.onUp?.(); else if (dy > t) opts.onDown?.();
  };
  el.addEventListener('pointerdown', down); el.addEventListener('pointerup', up);
  return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointerup', up); };
}
export function longPress(el: HTMLElement, fn: () => void, ms = 520): () => void {
  let timer = 0;
  const start = () => { timer = window.setTimeout(fn, ms); };
  const cancel = () => clearTimeout(timer);
  el.addEventListener('pointerdown', start);
  el.addEventListener('pointerup', cancel); el.addEventListener('pointerleave', cancel);
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); fn(); });
  return () => { cancel(); el.removeEventListener('pointerdown', start); el.removeEventListener('pointerup', cancel); el.removeEventListener('pointerleave', cancel); };
}
export function pullRefresh(el: HTMLElement, fn: () => void): () => void {
  let y = 0, pulling = false;
  const down = (e: PointerEvent) => { if (el.scrollTop <= 0) { y = e.clientY; pulling = true; } };
  const up = (e: PointerEvent) => { if (pulling && e.clientY - y > 70) fn(); pulling = false; };
  el.addEventListener('pointerdown', down); el.addEventListener('pointerup', up);
  return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointerup', up); };
}
export function dragInertia(el: HTMLElement, onMove: (dx: number, dy: number) => void, onEnd?: (vx: number, vy: number) => void): () => void {
  let lx = 0, ly = 0, lt = 0, vx = 0, vy = 0, active = false;
  const down = (e: PointerEvent) => { active = true; lx = e.clientX; ly = e.clientY; lt = performance.now(); el.setPointerCapture?.(e.pointerId); };
  const move = (e: PointerEvent) => {
    if (!active) return;
    const now = performance.now(), dt = Math.max(1, now - lt);
    vx = (e.clientX - lx) / dt * 16; vy = (e.clientY - ly) / dt * 16;
    onMove(e.clientX - lx, e.clientY - ly);
    lx = e.clientX; ly = e.clientY; lt = now;
  };
  const up = () => { if (active) onEnd?.(vx, vy); active = false; };
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up);
  return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); };
}
export function parallax(el: HTMLElement, target: HTMLElement, depth = 8): () => void {
  const move = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    target.style.transform = `translate(${px * depth}px,${py * depth}px)`;
    el.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
    el.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
  };
  el.addEventListener('pointermove', move);
  return () => el.removeEventListener('pointermove', move);
}
