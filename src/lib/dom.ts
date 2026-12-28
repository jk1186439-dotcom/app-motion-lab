type Attrs = Record<string, string | number | boolean | undefined>;
export function h(tag: string, attrs: Attrs = {}, ...children: (Node | string)[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k === 'testid') el.dataset.testid = String(v);
    else if (k === 'html') el.innerHTML = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) el.append(c);
  return el;
}
export function btn(label: string, cls: string, fn: () => void, testid?: string): HTMLButtonElement {
  const b = h('button', { class: cls, type: 'button', ...(testid ? { testid } : {}) }, label) as HTMLButtonElement;
  b.addEventListener('click', fn);
  return b;
}
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
export function on(el: HTMLElement, ev: string, fn: EventListener, opts?: AddEventListenerOptions): () => void {
  el.addEventListener(ev, fn, opts);
  return () => el.removeEventListener(ev, fn, opts);
}
