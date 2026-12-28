import { btn, h } from '../../lib/dom';
import type { AppModule, Ctx } from '../../lib/types';
import { flipIn } from '../../motion/ui';
import { dragInertia } from '../../motion/gestures';

interface Place {
  id: string; name: string; emoji: string; cat: string; rating: number;
  dist: string; desc: string; x: number; y: number; grad: string;
}
const PLACES: Place[] = [
  { id: 'm1', name: '湖心公园', emoji: '🌳', cat: '公园', rating: 4.8, dist: '800m', desc: '湖光山色，适合散步和野餐，周末还有市集。', x: 28, y: 34, grad: 'linear-gradient(135deg,#3ddc97,#06b6d4)' },
  { id: 'm2', name: '老城咖啡馆', emoji: '☕', cat: '咖啡', rating: 4.7, dist: '1.2km', desc: '藏在巷子里的手冲咖啡，窗边位置最受欢迎。', x: 58, y: 26, grad: 'linear-gradient(135deg,#ff9f68,#ffd166)' },
  { id: 'm3', name: '市立图书馆', emoji: '📚', cat: '文化', rating: 4.9, dist: '1.6km', desc: '五层阅读空间，自习区需要提前预约。', x: 74, y: 52, grad: 'linear-gradient(135deg,#6d8dff,#b388ff)' },
  { id: 'm4', name: '夜市小吃街', emoji: '🍢', cat: '美食', rating: 4.6, dist: '2.1km', desc: '傍晚开市，烤串和糖水是招牌。', x: 40, y: 68, grad: 'linear-gradient(135deg,#ff7aa2,#ff9f68)' },
  { id: 'm5', name: '江边观景台', emoji: '🌉', cat: '景点', rating: 4.8, dist: '2.8km', desc: '看日落和夜景的绝佳位置，风大记得带外套。', x: 16, y: 78, grad: 'linear-gradient(135deg,#4cc9f0,#6d8dff)' },
];
const SCREENS = ['map', 'place', 'route'];
const MODES: [string, string, string][] = [
  ['walk', '🚶 步行', '18 分钟'],
  ['bike', '🚲 骑行', '7 分钟'],
  ['car', '🚗 驾车', '5 分钟'],
];

function strArr(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

const mod: AppModule = {
  mount(container, ctx: Ctx) {
    let screen = SCREENS.includes(ctx.screen) ? ctx.screen : 'map';
    let selectedId = ctx.storage.get<string>('selectedId', 'm2');
    if (!PLACES.some((p) => p.id === selectedId)) selectedId = 'm2';
    const favorites = new Set(strArr(ctx.storage.get<unknown>('favorites', [])));
    let zoom = ctx.storage.get<number>('zoom', 1);
    if (typeof zoom !== 'number' || zoom < 0.6 || zoom > 2.4) zoom = 1;
    let panX = 0;
    let panY = 0;
    let mode = 'walk';
    let routePct = 0;
    let routePlaying = false;
    let destroyed = false;
    const intervals = new Set<number>();
    const timers = new Set<number>();
    let disposers: (() => void)[] = [];

    const style = h('style', {}, `
      @keyframes aml-locate-ripple { 0% { transform: translate(-50%,-50%) scale(.3); opacity:.8; } 100% { transform: translate(-50%,-50%) scale(2.6); opacity:0; } }
      .map-ripple { animation: aml-locate-ripple 1.1s ease-out 2; }
      @keyframes aml-marker-pop { 0% { transform: translate(-50%,-100%) scale(.4); } 60% { transform: translate(-50%,-115%) scale(1.15); } 100% { transform: translate(-50%,-100%) scale(1); } }
      .map-marker { animation: aml-marker-pop .45s cubic-bezier(.34,1.56,.64,1) both; }
    `);
    const root = h('div');
    container.replaceChildren(style, root);

    const place = () => PLACES.find((p) => p.id === selectedId) ?? (PLACES[0] as Place);
    const persist = () => {
      ctx.storage.set('selectedId', selectedId);
      ctx.storage.set('favorites', [...favorites]);
      ctx.storage.set('zoom', zoom);
    };
    const report = () => ctx.onState({
      app: 'map', screen, selectedId, placeName: place().name,
      zoom: Math.round(zoom * 100) / 100, favorites: favorites.size,
      mode, routeProgress: Math.round(routePct), routePlaying,
    });
    const nav = (id: string) => { screen = id; ctx.setScreen(id); render(); };
    const select = (p: Place, goDetail: boolean) => {
      selectedId = p.id;
      persist();
      ctx.feedback.sound();
      if (goDetail) nav('place'); else { render(); }
      report();
    };

    function tabbar(): HTMLElement {
      const items: [string, string][] = [['map', '🗺️ 地图'], ['place', '📍 地点'], ['route', '🧭 路线']];
      return h('nav', { class: 'tabbar', 'aria-label': '地图导航' },
        ...items.map(([id, label]) => {
          const b = btn(label, 'tab', () => nav(id), `map-tab-${id}`);
          if (screen === id) { b.setAttribute('aria-current', 'page'); b.style.fontWeight = '700'; }
          return b;
        }));
    }

    function mapSvg(): SVGSVGElement {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 400 400');
      svg.setAttribute('aria-hidden', 'true');
      svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
      svg.innerHTML = `
        <rect width="400" height="400" fill="#dff2e3"/>
        <path d="M-10 300 C90 260 150 330 250 300 C330 276 380 310 410 290 L410 410 L-10 410 Z" fill="#a8d8f0"/>
        <ellipse cx="105" cy="130" rx="78" ry="52" fill="#b7e4c7"/>
        <ellipse cx="320" cy="90" rx="66" ry="44" fill="#cdeac0"/>
        <rect x="230" y="180" width="90" height="64" rx="10" fill="#f1e3c6"/>
        <rect x="40" y="210" width="70" height="52" rx="10" fill="#f6d8d8"/>
        <g stroke="#ffffff" stroke-width="13" stroke-linecap="round" fill="none">
          <path d="M0 120 H400"/><path d="M0 240 H400"/>
          <path d="M110 0 V400"/><path d="M250 0 V400"/>
          <path d="M0 370 C120 320 280 350 400 300"/>
        </g>
        <g stroke="#ffd166" stroke-width="4" stroke-dasharray="12 9" fill="none">
          <path d="M0 120 H400"/><path d="M250 0 V400"/>
        </g>`;
      return svg;
    }

    function renderMap(body: HTMLElement): void {
      const inner = h('div');
      inner.style.cssText = 'position:absolute;inset:0;transform-origin:center';
      const applyTransform = () => {
        inner.style.transform = `translate(${panX}px,${panY}px) scale(${zoom})`;
      };
      inner.append(mapSvg());
      PLACES.forEach((p, i) => {
        const marker = btn(`${p.emoji}`, 'btn', () => select(p, true), i === 0 ? 'map-marker' : undefined);
        marker.className = 'btn map-marker';
        marker.setAttribute('aria-label', `查看${p.name}`);
        marker.style.cssText = `position:absolute;left:${p.x}%;top:${p.y}%;transform:translate(-50%,-100%);background:${p.grad};border-radius:50% 50% 50% 4px;width:46px;height:46px;font-size:22px;animation-delay:${i * 70}ms;${p.id === selectedId ? 'outline:3px solid #222;' : ''}`;
        marker.addEventListener('pointerdown', (e) => e.stopPropagation());
        const label = h('span', {}, p.name);
        label.style.cssText = `position:absolute;left:${p.x}%;top:calc(${p.y}% + 4px);transform:translateX(-50%);background:rgba(255,255,255,.88);border-radius:999px;padding:1px 8px;font-size:12px;font-weight:600;pointer-events:none;white-space:nowrap`;
        inner.append(marker, label);
      });
      const me = h('div', { 'aria-label': '我的位置' }, '🔵');
      me.style.cssText = 'position:absolute;left:48%;top:46%;transform:translate(-50%,-50%);font-size:20px;pointer-events:none';
      inner.append(me);

      const viewport = h('div', { class: 'card', role: 'region', 'aria-label': '地图区域，可拖拽平移' }, inner);
      viewport.style.cssText = 'position:relative;height:420px;border-radius:18px;overflow:hidden;touch-action:none;cursor:grab;padding:0';
      applyTransform();
      disposers.push(dragInertia(viewport,
        (dx, dy) => { panX += dx; panY += dy; applyTransform(); },
        (vx, vy) => {
          if (ctx.motion.reduced) { report(); return; }
          let cx = vx; let cy = vy;
          const iv = window.setInterval(() => {
            panX += cx; panY += cy; cx *= 0.88; cy *= 0.88;
            applyTransform();
            if (Math.abs(cx) < 0.4 && Math.abs(cy) < 0.4) { clearInterval(iv); intervals.delete(iv); report(); }
          }, 16);
          intervals.add(iv);
          disposers.push(() => { clearInterval(iv); intervals.delete(iv); });
        }));

      const zoomLabel = h('span', { class: 'badge' }, `${Math.round(zoom * 100)}%`);
      const setZoom = (z: number) => {
        zoom = Math.min(2.4, Math.max(0.6, Math.round(z * 10) / 10));
        zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
        applyTransform(); persist(); report();
      };
      body.append(
        h('div', { class: 'card row' },
          h('span', { class: 'muted' }, '当前地点'),
          h('strong', { testid: 'map-place-name' }, place().name),
          h('span', { class: 'chip' }, place().cat),
          h('span', { class: 'muted' }, `⭐ ${place().rating} · ${place().dist}`)),
        viewport,
        h('div', { class: 'row' },
          btn('＋ 放大', 'btn', () => setZoom(zoom + 0.2), 'map-zoom-in'),
          btn('− 缩小', 'btn', () => setZoom(zoom - 0.2), 'map-zoom-out'),
          zoomLabel,
          btn('◎ 定位', 'btn', () => {
            panX = 0; panY = 0; setZoom(1);
            const ripple = h('div', { class: 'map-ripple', 'aria-hidden': 'true' });
            ripple.style.cssText = 'position:absolute;left:48%;top:46%;width:56px;height:56px;border:3px solid #4cc9f0;border-radius:50%;pointer-events:none';
            viewport.append(ripple);
            const t = window.setTimeout(() => { ripple.remove(); timers.delete(t); }, 2400);
            timers.add(t);
            ctx.feedback.vibrate();
            ctx.feedback.toast('已定位到当前位置');
          }, 'map-locate'),
          btn('↺ 复位', 'btn btn-ghost', () => { panX = 0; panY = 0; setZoom(1); }),
        ),
        h('strong', {}, '附近地点（按钮选择）'),
        ...PLACES.map((p) => {
          const row = h('div', { class: 'list-item row' },
            h('span', { class: 'avatar' }, p.emoji),
            h('div', { class: 'col' }, h('strong', {}, p.name),
              h('span', { class: 'muted' }, `${p.cat} · ⭐ ${p.rating} · ${p.dist}`)),
            btn('查看 ›', 'btn btn-ghost', () => select(p, true)),
          );
          (row.children[1] as HTMLElement).style.flex = '1';
          return row;
        }),
        h('p', { class: 'muted' }, '拖拽地图可平移（带惯性），点击标记查看详情'),
      );
    }

    function renderPlace(body: HTMLElement): void {
      const p = place();
      const hero = h('div', { class: 'card col' }, h('div', {}, p.emoji),
        h('div', { class: 'scr-title', testid: 'map-place-name' }, p.name),
        h('span', {}, `${p.cat} · ⭐ ${p.rating} · 距离 ${p.dist}`));
      hero.style.cssText = `background:${p.grad};color:#fff;text-align:center;align-items:center;padding:28px`;
      (hero.children[0] as HTMLElement).style.fontSize = '68px';
      const favBtn = btn(favorites.has(p.id) ? '⭐ 已收藏' : '☆ 收藏', 'btn', () => {
        if (favorites.has(p.id)) favorites.delete(p.id);
        else { favorites.add(p.id); ctx.feedback.vibrate(); }
        favBtn.textContent = favorites.has(p.id) ? '⭐ 已收藏' : '☆ 收藏';
        persist(); report();
      });
      body.append(
        hero,
        h('p', {}, p.desc),
        h('div', { class: 'grid2' },
          h('div', { class: 'card col' }, h('div', { class: 'big-num' }, p.dist), h('span', { class: 'muted' }, '直线距离')),
          h('div', { class: 'card col' }, h('div', { class: 'big-num' }, String(p.rating)), h('span', { class: 'muted' }, '综合评分')),
        ),
        h('div', { class: 'row' },
          btn('🧭 导航到这里', 'btn btn-primary', () => { routePct = 0; routePlaying = false; nav('route'); }),
          favBtn,
          btn('↗ 分享', 'btn', () => {
            void navigator.clipboard?.writeText(`https://example.invalid/place/${p.id}`).catch(() => undefined);
            ctx.feedback.toast('地点链接已复制');
          })),
        btn('‹ 返回地图', 'btn btn-ghost', () => nav('map')),
      );
    }

    function renderRoute(body: HTMLElement): void {
      const p = place();
      const modeInfo = MODES.find(([id]) => id === mode) ?? (MODES[0] as [string, string, string]);
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 400 260');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', `前往${p.name}的路线图`);
      svg.style.cssText = 'width:100%;border-radius:16px;background:linear-gradient(150deg,#dff2e3,#bde0fe)';
      svg.innerHTML = `
        <g stroke="#ffffff" stroke-width="12" stroke-linecap="round" fill="none">
          <path d="M0 80 H400"/><path d="M0 180 H400"/><path d="M120 0 V260"/><path d="M280 0 V260"/>
        </g>
        <path id="aml-route-bg" d="M40 220 C120 220 120 90 200 90 C280 90 280 60 360 48" fill="none" stroke="rgba(109,141,255,.3)" stroke-width="9" stroke-linecap="round"/>
        <path id="aml-route-fg" d="M40 220 C120 220 120 90 200 90 C280 90 280 60 360 48" fill="none" stroke="#6d8dff" stroke-width="6" stroke-linecap="round"/>
        <circle cx="40" cy="220" r="10" fill="#3ddc97" stroke="#fff" stroke-width="3"/>
        <circle cx="360" cy="48" r="11" fill="#ff7aa2" stroke="#fff" stroke-width="3"/>
        <circle id="aml-route-dot" cx="40" cy="220" r="8" fill="#222" stroke="#fff" stroke-width="3"/>`;
      const fg = svg.querySelector('#aml-route-fg') as SVGPathElement | null;
      const dot = svg.querySelector('#aml-route-dot') as SVGCircleElement | null;
      const totalLen = fg ? fg.getTotalLength() : 0;
      const pctEl = h('span', { class: 'badge', testid: 'map-route-progress' }, `${Math.round(routePct)}%`);
      const bar = h('div', { class: 'progress-bar' });
      const sync = () => {
        pctEl.textContent = `${Math.round(routePct)}%`;
        bar.style.width = `${routePct}%`;
        if (fg && totalLen) {
          fg.style.strokeDasharray = String(totalLen);
          fg.style.strokeDashoffset = String(totalLen * (1 - routePct / 100));
          const pt = fg.getPointAtLength((routePct / 100) * totalLen);
          dot?.setAttribute('cx', String(pt.x));
          dot?.setAttribute('cy', String(pt.y));
        }
      };
      const playBtn = btn(routePlaying ? '⏸ 暂停' : routePct >= 100 ? '↺ 重新播放' : '▶ 播放路线', 'btn btn-primary', () => {
        if (routePct >= 100) routePct = 0;
        routePlaying = !routePlaying;
        playBtn.textContent = routePlaying ? '⏸ 暂停' : '▶ 播放路线';
        if (routePlaying) ctx.feedback.sound();
        sync(); report();
      }, 'map-route-play');

      body.append(
        h('div', { class: 'card row' },
          h('span', {}, '🔵 我的位置'), h('span', {}, '➜'),
          h('strong', { testid: 'map-place-name' }, p.name),
          h('span', { class: 'muted' }, `${p.dist} · ${modeInfo[2]}`)),
        h('div', { class: 'row' }, ...MODES.map(([id, label]) => {
          const chip = btn(label, 'chip', () => { mode = id; routePct = 0; routePlaying = false; render(); });
          if (id === mode) { chip.setAttribute('aria-pressed', 'true'); chip.style.fontWeight = '700'; }
          return chip;
        })),
        svg,
        h('div', { class: 'row' }, h('span', { class: 'muted' }, '路线进度'), pctEl,
          h('span', { class: 'muted' }, routePct >= 100 ? '已到达目的地 🎉' : `预计 ${modeInfo[2]}`)),
        h('div', { class: 'progress' }, bar),
        h('div', { class: 'row' }, playBtn,
          btn('↺ 重置', 'btn', () => { routePct = 0; routePlaying = false; playBtn.textContent = '▶ 播放路线'; sync(); report(); })),
        h('div', { class: 'col' },
          h('div', { class: 'list-item row' }, h('span', { class: 'avatar' }, '1'), h('span', {}, '从当前位置出发，沿主干道直行')),
          h('div', { class: 'list-item row' }, h('span', { class: 'avatar' }, '2'), h('span', {}, '在第二个路口右转')),
          h('div', { class: 'list-item row' }, h('span', { class: 'avatar' }, '3'), h('span', {}, `到达${p.name}，目的地在右手边`)),
        ),
        btn('‹ 返回地点详情', 'btn btn-ghost', () => nav('place')),
      );
      sync();
      const iv = window.setInterval(() => {
        if (!routePlaying || destroyed) return;
        routePct += 1.6 * Math.max(0.1, ctx.motion.speed);
        if (routePct >= 100) {
          routePct = 100;
          routePlaying = false;
          playBtn.textContent = '↺ 重新播放';
          ctx.feedback.toast(`已到达${p.name} 🎉`);
          ctx.feedback.vibrate();
          render();
          return;
        }
        sync();
        if (Math.round(routePct) % 10 === 0) report();
      }, 160);
      intervals.add(iv);
      disposers.push(() => { clearInterval(iv); intervals.delete(iv); });
    }

    function render(): void {
      disposers.splice(0).forEach((f) => f());
      const body = h('div', { class: 'scr-body col' });
      const title = screen === 'map' ? '🗺️ 地图' : screen === 'place' ? '📍 地点详情' : '🧭 路线规划';
      root.replaceChildren(h('div', { class: 'scr' },
        h('div', { class: 'scr-head' }, h('div', { class: 'scr-title' }, title),
          screen !== 'map' ? btn('‹ 地图', 'btn btn-ghost', () => nav('map')) : h('span', { class: 'chip' }, '附近')),
        body, tabbar()));
      if (screen === 'map') renderMap(body);
      else if (screen === 'place') renderPlace(body);
      else renderRoute(body);
      flipIn(body, 'fade', ctx.motion.reduced, ctx.motion.speed);
      root.querySelectorAll('.row').forEach((r) => { (r as HTMLElement).style.flexWrap = 'wrap'; });
      report();
    }

    render();
    return () => {
      destroyed = true;
      intervals.forEach((t) => clearInterval(t));
      timers.forEach((t) => clearTimeout(t));
      intervals.clear(); timers.clear();
      disposers.splice(0).forEach((f) => f());
      container.replaceChildren();
    };
  },
};
export default mod;
