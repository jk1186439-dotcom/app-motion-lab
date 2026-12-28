import { h, btn } from '../lib/dom';
import { DUR, EASE, scaled } from './tokens';

export function toast(host: HTMLElement, msg: string, reduced: boolean, speed: number, action?: { label: string; fn: () => void }): void {
  host.querySelector('.aml-toast')?.remove();
  const t = h('div', { class: 'aml-toast', role: 'status', 'aria-live': 'polite' }, h('span', {}, msg));
  if (action) t.append(btn(action.label, 'aml-toast-act', () => { action.fn(); t.remove(); }));
  host.append(t);
  if (!reduced) t.animate([{ transform: 'translate(-50%,16px)', opacity: 0 }, { transform: 'translate(-50%,0)', opacity: 1 }], { duration: scaled(DUR.base, speed), easing: EASE.spring, fill: 'both' });
  setTimeout(() => { t.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }); setTimeout(() => t.remove(), 220); }, 2600);
}

export function sheet(host: HTMLElement, title: string, body: HTMLElement, reduced: boolean, speed: number): () => void {
  const prevFocus = document.activeElement as HTMLElement | null;
  const mask = h('div', { class: 'aml-mask' });
  const panel = h('div', { class: 'aml-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'aml-sheet-grab' }), h('div', { class: 'aml-sheet-title' }, title), body);
  const wrap = h('div', { class: 'aml-sheet-wrap' }, mask, panel);
  host.append(wrap);
  const close = () => { wrap.remove(); prevFocus?.focus?.(); };
  mask.addEventListener('click', close);
  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') {
      const f = [...panel.querySelectorAll<HTMLElement>('button,input,[tabindex]')].filter((x) => !x.hasAttribute('disabled'));
      if (!f.length) return;
      const first = f[0] as HTMLElement, last = f[f.length - 1] as HTMLElement;
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  // drag to close
  let startY = 0, dy = 0;
  panel.addEventListener('pointerdown', (e) => { startY = e.clientY; dy = 0; });
  panel.addEventListener('pointermove', (e) => { if (!startY) return; dy = Math.max(0, e.clientY - startY); panel.style.transform = `translateY(${dy}px)`; });
  panel.addEventListener('pointerup', () => { if (dy > 90) close(); else panel.style.transform = ''; startY = 0; });
  if (!reduced) panel.animate([{ transform: 'translateY(60px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration: scaled(DUR.base, speed), easing: EASE.out, fill: 'both' });
  (panel.querySelector('button,input') as HTMLElement | null)?.focus();
  return close;
}

export function ripple(el: HTMLElement, e: PointerEvent): void {
  const r = el.getBoundingClientRect();
  const s = h('span', { class: 'aml-ripple' });
  const d = Math.max(r.width, r.height) * 2;
  s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  el.append(s);
  s.animate([{ transform: 'scale(0)', opacity: 0.35 }, { transform: 'scale(1)', opacity: 0 }], { duration: 520, easing: EASE.out }).onfinish = () => s.remove();
}

export function skeleton(rows = 4): HTMLElement {
  const w = h('div', { class: 'aml-skel', 'aria-hidden': 'true' });
  for (let i = 0; i < rows; i++) w.append(h('div', { class: 'aml-skel-row' }));
  return w;
}

export function confetti(host: HTMLElement, reduced: boolean): void {
  if (reduced) return;
  const c = document.createElement('canvas');
  c.className = 'aml-confetti'; c.setAttribute('aria-hidden', 'true');
  const r = host.getBoundingClientRect();
  c.width = Math.min(800, r.width); c.height = Math.min(800, r.height);
  host.append(c);
  const ctx = c.getContext('2d'); if (!ctx) { c.remove(); return; }
  const colors = ['#6d8dff', '#ff7aa2', '#ffd166', '#3ddc97', '#b388ff'];
  const ps = Array.from({ length: 90 }, (_, i) => ({ x: c.width / 2, y: c.height * 0.35, vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 8 - 3, s: 4 + Math.random() * 6, col: colors[i % colors.length] as string, rot: Math.random() * 6 }));
  let frames = 0;
  const tick = () => {
    ctx.clearRect(0, 0, c.width, c.height);
    for (const p of ps) { p.x += p.vx; p.y += p.vy; p.vy += 0.28; p.rot += 0.1; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.col; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6); ctx.restore(); }
    if (++frames < 90 && !document.hidden) requestAnimationFrame(tick); else c.remove();
  };
  requestAnimationFrame(tick);
}

export function numberRoll(el: HTMLElement, from: number, to: number, reduced: boolean, fmt: (n: number) => string = (n) => String(Math.round(n))): void {
  if (reduced || from === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const tick = (t: number) => {
    const p = Math.min(1, (t - t0) / 600);
    el.textContent = fmt(from + (to - from) * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function badgePop(el: HTMLElement, reduced: boolean): void {
  if (reduced) return;
  el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.45)' }, { transform: 'scale(1)' }], { duration: 380, easing: EASE.spring });
}

export function flipIn(el: HTMLElement, dir: 'push' | 'pop' | 'fade' | 'slide', reduced: boolean, speed: number): void {
  if (reduced) return;
  const frames: Keyframe[] = dir === 'fade' ? [{ opacity: 0 }, { opacity: 1 }]
    : dir === 'pop' ? [{ transform: 'translateX(-28px)', opacity: 0 }, { transform: 'none', opacity: 1 }]
    : [{ transform: 'translateX(36px)', opacity: 0 }, { transform: 'none', opacity: 1 }];
  el.animate(frames, { duration: scaled(DUR.base, speed), easing: EASE.out, fill: 'both' });
}

/** FLIP shared-element: animate a clone from source rect to target rect. */
export function sharedElement(from: HTMLElement, to: HTMLElement, reduced: boolean, speed: number): void {
  if (reduced) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  if (!a.width || !b.width) return;
  const clone = from.cloneNode(true) as HTMLElement;
  clone.style.cssText = `position:fixed;left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;margin:0;z-index:999;pointer-events:none;overflow:hidden`;
  document.body.append(clone);
  clone.animate([
    { transform: 'none', borderRadius: '16px' },
    { transform: `translate(${b.left - a.left}px,${b.top - a.top}px) scale(${b.width / a.width},${b.height / a.height})`, borderRadius: '20px' },
  ], { duration: scaled(DUR.slow, speed), easing: EASE.out, fill: 'both' }).onfinish = () => clone.remove();
}

export function progressRing(size: number, pct: number, color: string): SVGSVGElement {
  const r = (size - 10) / 2, c = 2 * Math.PI * r;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', String(size)); svg.setAttribute('height', String(size)); svg.setAttribute('class', 'aml-ring');
  svg.innerHTML = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(127,140,170,.25)" stroke-width="9"/><circle class="aml-ring-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, pct))}" transform="rotate(-90 ${size / 2} ${size / 2})"/>`;
  return svg;
}
export function setRing(svg: SVGSVGElement, pct: number): void {
  const fg = svg.querySelector('.aml-ring-fg') as SVGCircleElement | null;
  if (!fg) return;
  const c = Number(fg.getAttribute('stroke-dasharray'));
  fg.style.transition = 'stroke-dashoffset .5s cubic-bezier(.22,1,.36,1)';
  fg.setAttribute('stroke-dashoffset', String(c * (1 - Math.min(1, Math.max(0, pct)))));
}
