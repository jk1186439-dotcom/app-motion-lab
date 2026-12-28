import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import { APPS, appById } from './apps/registry';
import { h, btn } from './lib/dom';
import { store, appStorage, storageAvailable, NS } from './lib/storage';
import { parseRoute, buildHash } from './lib/router';
import { toast, skeleton } from './motion/ui';
import { blip } from './lib/audio';
import type { Ctx, Theme } from './lib/types';

interface Settings { theme: Theme; speed: number; reduced: boolean; sound: boolean }
const route = parseRoute(location.hash);
const saved = store.get<Settings>(`${NS}:settings`, { theme: 'glass', speed: 1, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, sound: false });
const settings: Settings = {
  theme: (['dark', 'light', 'glass'].includes(route.theme ?? '') ? route.theme : saved.theme) as Theme,
  speed: [0.5, 1, 1.5].includes(Number(route.motion)) ? Number(route.motion) : saved.speed,
  reduced: saved.reduced, sound: saved.sound,
};
let currentApp = appById(route.app ?? store.get(`${NS}:lastApp`, 'chat'));
let currentId = route.id;
let currentScreen = route.screen && currentApp.screens.some((s) => s.id === route.screen) ? route.screen : currentApp.defaultScreen;
let destroy: (() => void) | null = null;
let loadSeq = 0;

const root = document.getElementById('app') as HTMLElement;
const switcher = h('nav', { class: 'switcher', 'aria-label': 'App 类型切换' });
const host = h('div', { class: 'app-host', testid: 'app-host' });
const screenEl = h('div', { class: 'screen' }, host);
const status = h('div', { class: 'statusbar', 'aria-live': 'polite', testid: 'statusbar' });
const panel = h('aside', { class: 'panel', 'aria-label': '控制面板' });
root.append(h('div', { class: 'shell' },
  h('header', { class: 'brand' }, h('h1', {}, 'AppMotion Lab'), h('p', {}, '应用交互动效实验室 · 选一个 App 类型，体验真实可操作的交互与动效')),
  switcher,
  h('main', { class: 'stage' }, h('div', { class: 'device' }, screenEl), status),
  panel,
));

function applySettings(): void {
  document.documentElement.dataset.theme = settings.theme;
  document.documentElement.classList.toggle('reduced', settings.reduced);
  document.documentElement.style.setProperty('--dur', `${Math.round(280 / settings.speed)}ms`);
  store.set(`${NS}:settings`, settings);
  store.set(`${NS}:theme`, settings.theme);
  store.set(`${NS}:motion`, settings.speed);
  renderPanel(); renderStatus();
}
function syncUrl(): void {
  const hashId = new URLSearchParams(location.hash.replace(/^#\/?\??/, '')).get('id');
  if (hashId) currentId = hashId;
  history.replaceState(null, '', buildHash({ app: currentApp.id, screen: currentScreen, theme: settings.theme, motion: String(settings.speed), ...(currentApp.id === 'telegram' && currentId ? { id: currentId } : {}) }));
}
function renderStatus(): void {
  const scr = currentApp.screens.find((s) => s.id === currentScreen);
  status.textContent = `${currentApp.icon} ${currentApp.name} · ${scr?.name ?? currentScreen} · 主题 ${settings.theme} · 动效 ${settings.speed}x${settings.reduced ? ' · 减少动态' : ''}${storageAvailable() ? '' : ' · 本次状态不会保留'}`;
  document.documentElement.style.setProperty('--accent', currentApp.accent);
}
function renderSwitcher(): void {
  switcher.replaceChildren(...APPS.map((a) => {
    const b = h('button', { type: 'button', testid: `app-${a.id}`, 'aria-current': String(a.id === currentApp.id), 'aria-label': `${a.name}：${a.description}` },
      h('span', { class: 'ic', 'aria-hidden': 'true' }, a.icon),
      h('span', {}, a.name, h('small', {}, a.description)));
    b.addEventListener('click', () => void switchApp(a.id));
    return b;
  }));
}
function seg<T extends string | number>(label: string, values: { v: T; label: string; testid: string }[], cur: T, fn: (v: T) => void): HTMLElement {
  return h('div', { class: 'group' }, h('span', {}, label),
    h('div', { class: 'seg' }, ...values.map(({ v, label: l, testid }) => {
      const b = btn(l, '', () => fn(v), testid);
      b.setAttribute('aria-pressed', String(v === cur));
      return b;
    })));
}
function toggleRow(label: string, testid: string, cur: boolean, fn: (v: boolean) => void): HTMLElement {
  const sw = h('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': String(cur), 'aria-label': label, testid });
  sw.addEventListener('click', () => fn(!cur));
  return h('div', { class: 'row' }, h('span', { style: 'flex:1' }, label), sw);
}
function renderPanel(): void {
  const sel = h('select', { testid: 'screen-select', 'aria-label': '页面切换' }) as HTMLSelectElement;
  for (const s of currentApp.screens) {
    const o = document.createElement('option');
    o.value = s.id; o.textContent = s.name; o.selected = s.id === currentScreen;
    sel.append(o);
  }
  sel.addEventListener('change', () => void switchApp(currentApp.id, sel.value));
  panel.replaceChildren(
    h('h2', {}, '控制面板'),
    h('div', { class: 'group' }, h('span', {}, '页面'), sel),
    seg('主题', [{ v: 'light' as Theme, label: '浅色', testid: 'theme-light' }, { v: 'dark' as Theme, label: '深色', testid: 'theme-dark' }, { v: 'glass' as Theme, label: '液态玻璃', testid: 'theme-glass' }], settings.theme,
      (t) => { settings.theme = t; applySettings(); syncUrl(); }),
    seg('动效速度', [{ v: 0.5, label: '0.5x', testid: 'motion-0.5' }, { v: 1, label: '1x', testid: 'motion-1' }, { v: 1.5, label: '1.5x', testid: 'motion-1.5' }], settings.speed,
      (v) => { settings.speed = v; applySettings(); syncUrl(); void switchApp(currentApp.id, currentScreen); }),
    toggleRow('减少动态效果', 'toggle-reduced', settings.reduced, (v) => { settings.reduced = v; applySettings(); void switchApp(currentApp.id, currentScreen); }),
    toggleRow('音效', 'toggle-sound', settings.sound, (v) => { settings.sound = v; applySettings(); blip(v); }),
    btn('重置当前 App', 'btn', () => {
      const prefix = `${NS}:app:${currentApp.id}:`;
      try { for (const k of Object.keys(localStorage)) if (k.startsWith(prefix)) localStorage.removeItem(k); } catch { /* memory fallback */ }
      toast(screenEl, '已重置当前 App', settings.reduced, settings.speed);
      void switchApp(currentApp.id, currentApp.defaultScreen);
    }, 'reset-app'),
    btn('复制当前状态链接', 'btn btn-primary', () => {
      syncUrl();
      void navigator.clipboard?.writeText(location.href).then(
        () => toast(screenEl, '链接已复制', settings.reduced, settings.speed),
        () => toast(screenEl, location.href, settings.reduced, settings.speed));
    }, 'copy-link'),
    h('p', { class: 'muted' }, `${currentApp.description}。手势：${currentApp.gestures.join('、')}；动效：${currentApp.effects.join('、')}。`),
  );
}

async function switchApp(id: string, screen?: string): Promise<void> {
  const seq = ++loadSeq;
  destroy?.(); destroy = null;
  currentApp = appById(id);
  currentScreen = screen && currentApp.screens.some((s) => s.id === screen) ? screen : currentApp.defaultScreen;
  store.set(`${NS}:lastApp`, id);
  renderSwitcher(); renderPanel(); renderStatus(); syncUrl();
  host.replaceChildren(h('div', { class: 'scr' }, h('div', { class: 'scr-head' }, h('h2', { class: 'scr-title' }, currentApp.name)), h('div', { class: 'scr-body' }, skeleton(4))));
  try {
    if (new URLSearchParams(location.search).get('fail') === id) throw new Error('模拟加载失败');
    const mod = await currentApp.load();
    if (seq !== loadSeq) return;
    host.replaceChildren();
    const ctx: Ctx = {
      screen: currentScreen,
      storage: appStorage(id),
      motion: { reduced: settings.reduced, speed: settings.speed },
      feedback: {
        toast: (msg, action) => toast(screenEl, msg, settings.reduced, settings.speed, action),
        sound: () => blip(settings.sound),
        vibrate: () => { try { navigator.vibrate?.(12); } catch { /* noop */ } },
      },
      onState: (s) => { window.__APP_STATE__ = { app: id, screen: currentScreen, ...s }; },
      setScreen: (sid) => { currentScreen = sid; renderPanel(); renderStatus(); syncUrl(); },
      setTheme: (t) => { settings.theme = t; applySettings(); syncUrl(); },
    };
    const d = mod.default.mount(host, ctx);
    destroy = typeof d === 'function' ? d : null;
    window.__APP_STATE__ = { app: id, screen: currentScreen, mounted: true };
  } catch (err) {
    if (seq !== loadSeq) return;
    host.replaceChildren(h('div', { class: 'error-card', role: 'alert', testid: 'load-error' },
      h('h2', {}, '加载失败'), h('p', { class: 'muted' }, err instanceof Error ? err.message : '未知错误'),
      btn('重试', 'btn btn-primary', () => { location.search = ''; void switchApp(id, currentScreen); }, 'load-retry')));
  }
}

window.addEventListener('hashchange', () => {
  const r = parseRoute(location.hash);
  if (r.app && (r.app !== currentApp.id || (r.screen && r.screen !== currentScreen))) void switchApp(r.app, r.screen);
});

// eco: sustained low fps -> reduce blur/shadow
let frames = 0, ecoStart = performance.now();
function fpsLoop(t: number): void {
  frames++;
  if (t - ecoStart >= 3000) {
    if (frames / ((t - ecoStart) / 1000) < 30) document.documentElement.classList.add('eco');
    frames = 0; ecoStart = t;
  }
  if (!document.hidden) requestAnimationFrame(fpsLoop);
  else setTimeout(() => requestAnimationFrame(fpsLoop), 1000);
}
requestAnimationFrame(fpsLoop);

applySettings();
void switchApp(currentApp.id, currentScreen);
