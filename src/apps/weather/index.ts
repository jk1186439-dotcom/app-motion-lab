import { h, btn, on } from '../../lib/dom';
import type { AppModule, Ctx } from '../../lib/types';
import { flipIn, numberRoll, sheet, skeleton } from '../../motion/ui';
import { pullRefresh, swipe } from '../../motion/gestures';

type Kind = 'sun' | 'rain' | 'cloud' | 'snow';
interface Place { name: string; temp: number; kind: Kind; desc: string; hi: number; lo: number; humidity: number; wind: number }
const PLACES: Place[] = [
  { name: '嘉兴', temp: 26, kind: 'sun', desc: '晴间多云', hi: 29, lo: 21, humidity: 58, wind: 12 },
  { name: '杭州', temp: 24, kind: 'rain', desc: '小雨', hi: 26, lo: 20, humidity: 82, wind: 9 },
  { name: '上海', temp: 28, kind: 'cloud', desc: '多云', hi: 31, lo: 24, humidity: 66, wind: 15 },
  { name: '上饶', temp: 22, kind: 'rain', desc: '阵雨', hi: 25, lo: 19, humidity: 88, wind: 7 },
  { name: '哈尔滨', temp: -3, kind: 'snow', desc: '小雪', hi: 0, lo: -8, humidity: 74, wind: 18 },
];
const SCREENS = [
  { id: 'now', name: '当前天气', icon: '🌦️' },
  { id: 'hourly', name: '小时预报', icon: '🕐' },
  { id: 'places', name: '地点切换', icon: '📍' },
];
const ICON: Record<Kind, string> = { sun: '☀️', rain: '🌧️', cloud: '☁️', snow: '❄️' };

const mod: AppModule = {
  mount(container: HTMLElement, ctx: Ctx) {
    let screen = SCREENS.some((s) => s.id === ctx.screen) ? ctx.screen : 'now';
    let placeIdx = Math.min(PLACES.length - 1, Math.max(0, ctx.storage.get<number>('weather.place', 0)));
    let refreshes = ctx.storage.get<number>('weather.refreshes', 0);
    let disposers: (() => void)[] = [];
    let raf = 0;
    let timers: number[] = [];

    const place = (): Place => PLACES[placeIdx] ?? PLACES[0]!;
    const report = () => ctx.onState({ app: 'weather', screen, place: place().name, temp: place().temp, kind: place().kind, refreshes });

    function particles(canvas: HTMLCanvasElement, kind: Kind) {
      const g = canvas.getContext('2d');
      if (!g) return;
      const W = (canvas.width = 640), H = (canvas.height = 360);
      canvas.style.cssText = 'width:100%;height:180px;border-radius:16px;display:block';
      const drops = Array.from({ length: kind === 'rain' ? 110 : kind === 'snow' ? 80 : 26 }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        s: 1 + Math.random() * 2.4, v: 1 + Math.random() * 3, drift: Math.random() * Math.PI * 2,
      }));
      let t = 0;
      const draw = () => {
        t += 1;
        const grad = g.createLinearGradient(0, 0, 0, H);
        if (kind === 'sun') { grad.addColorStop(0, '#4cc9f0'); grad.addColorStop(1, '#caf0f8'); }
        else if (kind === 'rain') { grad.addColorStop(0, '#4361ee'); grad.addColorStop(1, '#90e0ef'); }
        else if (kind === 'snow') { grad.addColorStop(0, '#8ecae6'); grad.addColorStop(1, '#ffffff'); }
        else { grad.addColorStop(0, '#90a4c8'); grad.addColorStop(1, '#dbe7f5'); }
        g.fillStyle = grad; g.fillRect(0, 0, W, H);
        if (kind === 'sun') {
          const sx = W * 0.78, sy = H * 0.3, r = 42 + Math.sin(t / 24) * 4;
          const sun = g.createRadialGradient(sx, sy, 4, sx, sy, r * 2.2);
          sun.addColorStop(0, 'rgba(255,214,10,.95)'); sun.addColorStop(0.45, 'rgba(255,183,3,.75)'); sun.addColorStop(1, 'rgba(255,183,3,0)');
          g.fillStyle = sun; g.beginPath(); g.arc(sx, sy, r * 2.2, 0, Math.PI * 2); g.fill();
        }
        // clouds
        g.fillStyle = 'rgba(255,255,255,.85)';
        for (let i = 0; i < 4; i++) {
          const cx = ((i * 190 + t * (kind === 'cloud' ? 0.7 : 0.35)) % (W + 180)) - 90;
          const cy = 44 + i * 26;
          g.beginPath();
          g.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
          g.ellipse(cx + 36, cy + 6, 44, 16, 0, 0, Math.PI * 2);
          g.fill();
        }
        if (kind === 'rain') {
          g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.beginPath();
          for (const d of drops) {
            g.moveTo(d.x, d.y); g.lineTo(d.x - 3, d.y + 13);
            d.y += d.v * 4.2; d.x -= 1.1;
            if (d.y > H) { d.y = -14; d.x = Math.random() * W; }
          }
          g.stroke();
        } else if (kind === 'snow') {
          g.fillStyle = 'rgba(255,255,255,.95)';
          for (const d of drops) {
            g.beginPath(); g.arc(d.x + Math.sin(t / 30 + d.drift) * 8, d.y, d.s + 1, 0, Math.PI * 2); g.fill();
            d.y += d.v * 0.8;
            if (d.y > H) { d.y = -6; d.x = Math.random() * W; }
          }
        }
        if (!ctx.motion.reduced) raf = requestAnimationFrame(draw);
      };
      draw();
    }

    function refresh() {
      refreshes += 1;
      ctx.storage.set('weather.refreshes', refreshes);
      ctx.feedback.toast(`已刷新 ${place().name} 天气`);
      ctx.feedback.vibrate();
      render('fade');
      report();
    }

    function switchPlace(next: number) {
      const prevTemp = place().temp;
      placeIdx = ((next % PLACES.length) + PLACES.length) % PLACES.length;
      ctx.storage.set('weather.place', placeIdx);
      render('slide');
      const el = container.querySelector<HTMLElement>('[data-testid="weather-temp"]');
      if (el) numberRoll(el, prevTemp, place().temp, ctx.motion.reduced);
      ctx.feedback.sound();
      report();
    }

    function hourlyRow(): HTMLElement {
      const p = place();
      const row = h('div', { class: 'row', style: 'overflow-x:auto;padding:6px 2px;scroll-snap-type:x mandatory' });
      for (let i = 0; i < 12; i++) {
        const hour = (new Date().getHours() + i) % 24;
        const temp = Math.round(p.temp + Math.sin(i / 3.2) * 3 - i * 0.15);
        const kind: Kind = i % 5 === 4 ? 'cloud' : p.kind;
        row.append(h('div', {
          class: 'card col',
          style: 'min-width:64px;align-items:center;scroll-snap-align:start',
        },
          h('span', { class: 'muted' }, i === 0 ? '现在' : `${hour}时`),
          h('span', { style: 'font-size:22px' }, ICON[kind]),
          h('strong', {}, `${temp}°`)));
      }
      return row;
    }

    function nowBody(): HTMLElement {
      const p = place();
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      const tempEl = h('span', { class: 'big-num', testid: 'weather-temp' }, String(p.temp));
      const wrap = h('div', { class: 'col' },
        h('div', { class: 'card col', style: 'position:relative;overflow:hidden' },
          canvas,
          h('div', { class: 'row' },
            h('span', { style: 'font-size:34px' }, ICON[p.kind]),
            tempEl, h('span', { class: 'big-num' }, '°C')),
          h('div', { class: 'row' },
            h('strong', { testid: 'weather-place-name' }, `📍 ${p.name}`),
            h('span', { class: 'muted' }, `${p.desc} · 最高 ${p.hi}° / 最低 ${p.lo}°`)),
          h('div', { class: 'row' },
            btn('切换地点 →', 'btn btn-primary', () => switchPlace(placeIdx + 1), 'weather-place'),
            btn('↻ 刷新', 'btn', refresh, 'weather-refresh')),
        ),
        h('div', { class: 'grid2' },
          h('div', { class: 'card col' }, h('span', { class: 'muted' }, '💧 湿度'), h('strong', {}, `${p.humidity}%`)),
          h('div', { class: 'card col' }, h('span', { class: 'muted' }, '🌬️ 风速'), h('strong', {}, `${p.wind} km/h`)),
          h('div', { class: 'card col' }, h('span', { class: 'muted' }, '🌡️ 体感'), h('strong', {}, `${p.temp - 1}°C`)),
          h('div', { class: 'card col' }, h('span', { class: 'muted' }, '☀️ 紫外线'), h('strong', {}, p.kind === 'sun' ? '强' : '弱')),
        ),
        h('strong', {}, '🕐 未来 12 小时（横滑）'),
        hourlyRow(),
      );
      requestAnimationFrame(() => particles(canvas, p.kind));
      return wrap;
    }

    function hourlyBody(): HTMLElement {
      const p = place();
      const list = h('div', { class: 'col' });
      for (let i = 0; i < 8; i++) {
        const hour = (new Date().getHours() + i * 3) % 24;
        const temp = Math.round(p.temp + Math.sin(i / 2) * 4);
        const pct = Math.max(8, Math.min(100, ((temp + 10) / 45) * 100));
        list.append(h('div', { class: 'list-item col' },
          h('div', { class: 'row' },
            h('span', {}, `${hour}:00`), h('span', {}, ICON[p.kind]),
            h('strong', {}, `${temp}°C`), h('span', { class: 'muted' }, p.desc)),
          h('div', { class: 'progress' },
            h('div', { class: 'progress-bar', style: `width:${pct}%;background:linear-gradient(90deg,#4cc9f0,#ffb703)` }))));
      }
      return h('div', { class: 'col' },
        h('div', { class: 'card row' },
          h('strong', {}, `📍 ${p.name}`),
          h('span', { class: 'big-num', testid: 'weather-temp' }, String(p.temp)),
          h('span', {}, '°C'),
          btn('切换地点 →', 'btn btn-primary', () => switchPlace(placeIdx + 1), 'weather-place')),
        hourlyRow(), list);
    }

    function placesBody(): HTMLElement {
      const list = h('div', { class: 'col' });
      PLACES.forEach((p, i) => {
        list.append(h('div', { class: 'list-item row' },
          h('span', { class: 'avatar', style: 'background:linear-gradient(135deg,#90e0ef,#4361ee)' }, ICON[p.kind]),
          h('div', { class: 'col', style: 'flex:1' },
            h('strong', {}, p.name), h('span', { class: 'muted' }, `${p.desc} · ${p.lo}° ~ ${p.hi}°`)),
          h('strong', {}, `${p.temp}°`),
          i === placeIdx
            ? h('span', { class: 'badge' }, '当前')
            : btn('查看', 'btn btn-ghost', () => { switchPlace(i); go('now'); }),
        ));
      });
      return h('div', { class: 'col' },
        h('div', { class: 'card row' },
          h('span', { class: 'muted' }, '当前温度'),
          h('span', { class: 'big-num', testid: 'weather-temp' }, String(place().temp)),
          h('span', {}, '°C'),
          btn('切换地点 →', 'btn btn-primary', () => switchPlace(placeIdx + 1), 'weather-place')),
        list,
        btn('＋ 添加地点', 'btn', () => {
          const body = h('div', { class: 'col' },
            h('p', { class: 'muted' }, '演示数据：已内置 5 个城市，点「查看」即可切换粒子天气与温度。'),
            btn('知道了', 'btn btn-primary', () => closeSheet()));
          const closeSheet = sheet(container, '添加地点', body, ctx.motion.reduced, ctx.motion.speed);
          disposers.push(closeSheet);
        }));
    }

    function go(id: string) {
      if (id === screen) return;
      screen = id;
      ctx.setScreen(id);
      render('slide');
      report();
    }

    function render(dir: 'push' | 'pop' | 'fade' | 'slide' = 'fade') {
      cancelAnimationFrame(raf);
      disposers.forEach((d) => d()); disposers = [];
      container.replaceChildren();
      const meta = SCREENS.find((s) => s.id === screen) ?? SCREENS[0]!;
      const body = screen === 'hourly' ? hourlyBody() : screen === 'places' ? placesBody() : nowBody();
      const bodyWrap = h('div', { class: 'scr-body' }, body);
      const tabbar = h('nav', { class: 'tabbar', 'aria-label': '天气导航' },
        ...SCREENS.map((s) => {
          const t = btn(`${s.icon} ${s.name}`, 'tab', () => go(s.id), `weather-tab-${s.id}`);
          if (s.id === screen) { t.setAttribute('aria-selected', 'true'); t.style.fontWeight = '700'; }
          else t.style.opacity = '.55';
          return t;
        }));
      container.append(h('div', { class: 'scr' },
        h('header', { class: 'scr-head' },
          h('h2', { class: 'scr-title' }, `🌦️ 天气 · ${meta.name}`),
          btn('↻', 'btn btn-ghost', refresh, 'weather-refresh-top')),
        bodyWrap, tabbar));
      flipIn(bodyWrap, dir, ctx.motion.reduced, ctx.motion.speed);
      disposers.push(pullRefresh(bodyWrap, refresh));
      const idx = SCREENS.findIndex((s) => s.id === screen);
      disposers.push(swipe(bodyWrap, {
        onLeft: () => { const n = SCREENS[idx + 1]; if (n) go(n.id); },
        onRight: () => { const p = SCREENS[idx - 1]; if (p) go(p.id); },
      }));
      bodyWrap.tabIndex = 0;
      disposers.push(on(bodyWrap, 'keydown', ((e: KeyboardEvent) => {
        if (e.key === 'ArrowRight') { const n = SCREENS[idx + 1]; if (n) go(n.id); }
        if (e.key === 'ArrowLeft') { const p = SCREENS[idx - 1]; if (p) go(p.id); }
        if (e.key.toLowerCase() === 'r') refresh();
      }) as EventListener));
    }

    // brief skeleton on first mount, then real content
    container.append(h('div', { class: 'scr' },
      h('header', { class: 'scr-head' }, h('h2', { class: 'scr-title' }, '🌦️ 天气')),
      h('div', { class: 'scr-body' }, skeleton(3))));
    timers.push(window.setTimeout(() => { render(); report(); }, ctx.motion.reduced ? 0 : 260));
    report();
    return () => {
      timers.forEach((t) => clearTimeout(t)); timers = [];
      cancelAnimationFrame(raf);
      disposers.forEach((d) => d()); disposers = [];
      container.replaceChildren();
    };
  },
};
export default mod;
