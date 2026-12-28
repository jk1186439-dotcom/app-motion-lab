export const DUR = { fast: 160, base: 280, slow: 460 };
export const EASE = { out: 'cubic-bezier(.22,1,.36,1)', spring: 'cubic-bezier(.34,1.56,.64,1)', inOut: 'cubic-bezier(.65,0,.35,1)' };
export function scaled(ms: number, speed: number): number { return Math.round(ms / Math.max(0.1, speed)); }
export function springStep(x: number, v: number, target: number, stiffness = 170, damping = 22, dt = 1 / 60): { x: number; v: number } {
  const f = -stiffness * (x - target) - damping * v;
  const nv = v + f * dt;
  return { x: x + nv * dt, v: nv };
}
export function springTo(el: HTMLElement, from: number, to: number, apply: (v: number) => void, reduced = false): () => void {
  if (reduced) { apply(to); return () => undefined; }
  let x = from, v = 0, raf = 0, last = performance.now(), dead = false;
  const tick = (t: number) => {
    if (dead) return;
    const dt = Math.min(0.032, (t - last) / 1000); last = t;
    ({ x, v } = springStep(x, v, to, 170, 22, dt));
    apply(x);
    if (Math.abs(x - to) > 0.1 || Math.abs(v) > 0.1) raf = requestAnimationFrame(tick);
    else apply(to);
  };
  raf = requestAnimationFrame(tick);
  return () => { dead = true; cancelAnimationFrame(raf); void el; };
}
