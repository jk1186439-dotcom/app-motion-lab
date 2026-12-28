import { btn, h } from '../../lib/dom';
import type { AppModule, Ctx } from '../../lib/types';
import { badgePop, confetti, flipIn, sheet } from '../../motion/ui';

interface Dish { id: string; name: string; emoji: string; price: number }
interface Shop { id: string; name: string; emoji: string; grad: string; rating: number; mins: number; fee: number; x: number; y: number; menu: Dish[] }
const SHOPS: Shop[] = [
  {
    id: 's1', name: '老街面馆', emoji: '🍜', grad: 'linear-gradient(135deg,#ffb703,#ff9f68)', rating: 4.8, mins: 25, fee: 3, x: 24, y: 32,
    menu: [
      { id: 'd1', name: '招牌牛肉面', emoji: '🍜', price: 22 },
      { id: 'd2', name: '葱油拌面', emoji: '🍝', price: 14 },
      { id: 'd3', name: '卤蛋', emoji: '🥚', price: 3 },
      { id: 'd4', name: '酸梅汤', emoji: '🥤', price: 6 },
    ],
  },
  {
    id: 's2', name: '轻食沙拉吧', emoji: '🥗', grad: 'linear-gradient(135deg,#3ddc97,#06b6d4)', rating: 4.7, mins: 20, fee: 2, x: 68, y: 24,
    menu: [
      { id: 'd5', name: '鸡胸肉沙拉', emoji: '🥗', price: 28 },
      { id: 'd6', name: '牛油果吐司', emoji: '🥑', price: 24 },
      { id: 'd7', name: '鲜榨橙汁', emoji: '🍊', price: 12 },
    ],
  },
  {
    id: 's3', name: '深夜烧烤', emoji: '🍢', grad: 'linear-gradient(135deg,#ff7aa2,#b388ff)', rating: 4.6, mins: 40, fee: 5, x: 46, y: 66,
    menu: [
      { id: 'd8', name: '烤羊肉串', emoji: '🍢', price: 5 },
      { id: 'd9', name: '烤玉米', emoji: '🌽', price: 8 },
      { id: 'd10', name: '烤茄子', emoji: '🍆', price: 12 },
    ],
  },
  {
    id: 's4', name: '甜心烘焙', emoji: '🧁', grad: 'linear-gradient(135deg,#ffd166,#ff7aa2)', rating: 4.9, mins: 30, fee: 4, x: 80, y: 58,
    menu: [
      { id: 'd11', name: '草莓蛋糕', emoji: '🍰', price: 32 },
      { id: 'd12', name: '可颂', emoji: '🥐', price: 15 },
      { id: 'd13', name: '拿铁', emoji: '☕', price: 18 },
    ],
  },
];
const STATUSES = ['已下单', '商家备餐中', '骑手已取餐', '配送中', '已送达'];
const STATUS_ICONS = ['🧾', '👨‍🍳', '🛵', '📍', '✅'];
const SCREENS = ['shops', 'menu', 'tracking'];

function numRec(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (typeof v === 'object' && v !== null) {
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (typeof val === 'number' && val > 0) out[k] = Math.floor(val);
    }
  }
  return out;
}

const mod: AppModule = {
  mount(container, ctx: Ctx) {
    let screen = SCREENS.includes(ctx.screen) ? ctx.screen : 'shops';
    let shopId = ctx.storage.get<string>('shopId', 's1');
    if (!SHOPS.some((s) => s.id === shopId)) shopId = 's1';
    const cart = numRec(ctx.storage.get<unknown>('cart', {}));
    let statusIndex = ctx.storage.get<number>('statusIndex', 0);
    if (!Number.isInteger(statusIndex) || statusIndex < 0 || statusIndex >= STATUSES.length) statusIndex = 0;
    let viewMode: 'list' | 'map' = ctx.storage.get<string>('viewMode', 'list') === 'map' ? 'map' : 'list';
    let destroyed = false;
    const timers = new Set<number>();
    let disposers: (() => void)[] = [];

    const style = h('style', {}, `
      @keyframes aml-pulse-dot { 0% { box-shadow: 0 0 0 0 rgba(255,183,3,.55); } 70% { box-shadow: 0 0 0 14px rgba(255,183,3,0); } 100% { box-shadow: 0 0 0 0 rgba(255,183,3,0); } }
      .delivery-pulse { animation: aml-pulse-dot 1.4s ease-out infinite; }
    `);
    const root = h('div');
    container.replaceChildren(style, root);
    void destroyed;

    const shop = () => SHOPS.find((s) => s.id === shopId) ?? (SHOPS[0] as Shop);
    const allDishes = SHOPS.flatMap((s) => s.menu);
    const dish = (id: string) => allDishes.find((d) => d.id === id);
    const cartCount = () => Object.values(cart).reduce((s, n) => s + n, 0);
    const cartTotal = () => Object.entries(cart).reduce((s, [id, n]) => s + (dish(id)?.price ?? 0) * n, 0);
    const persist = () => {
      ctx.storage.set('shopId', shopId);
      ctx.storage.set('cart', cart);
      ctx.storage.set('statusIndex', statusIndex);
      ctx.storage.set('viewMode', viewMode);
    };
    const report = () => ctx.onState({
      app: 'delivery', screen, shopId, viewMode,
      status: STATUSES[statusIndex], statusIndex,
      cartCount: cartCount(), cartTotal: cartTotal(),
    });
    const nav = (id: string) => { screen = id; ctx.setScreen(id); render(); };

    function tabbar(): HTMLElement {
      const items: [string, string][] = [['shops', '🏪 商家'], ['menu', '📋 菜单'], ['tracking', '🛵 追踪']];
      return h('nav', { class: 'tabbar', 'aria-label': '外卖导航' },
        ...items.map(([id, label]) => {
          const b = btn(label, 'tab', () => nav(id), `delivery-tab-${id}`);
          if (screen === id) { b.setAttribute('aria-current', 'page'); b.style.fontWeight = '700'; }
          return b;
        }));
    }

    function shopCard(s: Shop): HTMLElement {
      const thumb = h('div', { class: 'thumb' }, s.emoji);
      thumb.style.cssText = `background:${s.grad};width:64px;height:64px;border-radius:14px;display:grid;place-items:center;font-size:32px;flex:none`;
      const info = h('div', { class: 'col' }, h('strong', {}, s.name),
        h('span', { class: 'muted' }, `⭐ ${s.rating} · 约 ${s.mins} 分钟 · 配送费 ¥${s.fee}`));
      info.style.flex = '1';
      return h('div', { class: 'list-item row' }, thumb, info,
        btn('进店 ›', 'btn btn-primary', () => { shopId = s.id; persist(); nav('menu'); }));
    }

    function renderShops(body: HTMLElement): void {
      const toggle = h('div', { class: 'row' },
        btn(viewMode === 'list' ? '✓ 列表视图' : '列表视图', 'chip', () => { viewMode = 'list'; persist(); render(); }),
        btn(viewMode === 'map' ? '✓ 地图视图' : '地图视图', 'chip', () => { viewMode = 'map'; persist(); render(); }, 'delivery-view-map'),
      );
      body.append(toggle);
      if (viewMode === 'map') {
        const mapEl = h('div', { class: 'card', role: 'region', 'aria-label': '商家地图' });
        mapEl.style.cssText = 'position:relative;min-height:320px;background:linear-gradient(150deg,#d8f3dc,#bde0fe 60%,#ffc8dd);border-radius:18px;overflow:hidden';
        for (const s of SHOPS) {
          const pin = btn(`${s.emoji} ${s.name}`, 'btn', () => { shopId = s.id; persist(); nav('menu'); });
          pin.style.cssText = `position:absolute;left:${s.x}%;top:${s.y}%;transform:translate(-50%,-50%);background:${s.grad};color:#222;border-radius:999px;font-weight:600`;
          mapEl.append(pin);
        }
        const me = h('div', { class: 'delivery-pulse', 'aria-label': '我的位置' }, '📍我');
        me.style.cssText = 'position:absolute;left:50%;top:48%;transform:translate(-50%,-50%);background:#fff;border-radius:999px;padding:4px 10px;font-weight:700';
        mapEl.append(me);
        body.append(mapEl, h('p', { class: 'muted' }, '点击地图上的商家进入菜单'));
      }
      body.append(...SHOPS.map(shopCard));
    }

    function renderMenu(body: HTMLElement): void {
      const s = shop();
      const banner = h('div', { class: 'card col' }, h('div', {}, s.emoji),
        h('div', { class: 'scr-title' }, s.name),
        h('span', {}, `⭐ ${s.rating} · 约 ${s.mins} 分钟送达 · 配送费 ¥${s.fee}`));
      banner.style.cssText = `background:${s.grad};color:#222;text-align:center;align-items:center;padding:22px`;
      (banner.children[0] as HTMLElement).style.fontSize = '52px';
      body.append(banner);
      const barCount = h('span', { class: 'badge' }, String(cartCount()));
      const barTotal = h('span', { class: 'big-num' }, `¥${cartTotal() + (cartCount() ? s.fee : 0)}`);
      const syncBar = () => {
        barCount.textContent = String(cartCount());
        barTotal.textContent = `¥${cartTotal() + (cartCount() ? s.fee : 0)}`;
        badgePop(barCount, ctx.motion.reduced);
      };
      for (const d of s.menu) {
        const num = h('span', { class: 'badge' }, String(cart[d.id] ?? 0));
        const setQty = (n: number) => {
          if (n <= 0) delete cart[d.id]; else cart[d.id] = n;
          num.textContent = String(cart[d.id] ?? 0);
          persist(); syncBar(); report();
          if (n > 0) ctx.feedback.sound();
        };
        const row = h('div', { class: 'list-item row' },
          h('span', { class: 'avatar' }, d.emoji),
          h('div', { class: 'col' }, h('strong', {}, d.name), h('span', { class: 'muted' }, `¥${d.price}`)),
          btn('−', 'btn', () => setQty((cart[d.id] ?? 0) - 1)),
          num,
          btn('＋', 'btn btn-primary', () => setQty((cart[d.id] ?? 0) + 1)),
        );
        (row.children[1] as HTMLElement).style.flex = '1';
        row.querySelectorAll('button').forEach((b) => {
          (b as HTMLElement).style.minWidth = '44px';
          (b as HTMLElement).setAttribute('aria-label', `${b.textContent === '＋' ? '加一份' : '减一份'}${d.name}`);
        });
        body.append(row);
      }
      body.append(
        h('div', { class: 'card row' }, h('span', {}, '🛒 已选'), barCount,
          h('span', { class: 'muted' }, '含配送费'), barTotal),
        btn('🧾 下单并追踪订单', 'btn btn-primary', () => {
          if (!cartCount()) { ctx.feedback.toast('先加几道菜吧'); return; }
          statusIndex = 0;
          persist();
          ctx.feedback.sound(); ctx.feedback.vibrate();
          nav('tracking');
          ctx.feedback.toast('下单成功，商家接单中');
        }, 'delivery-order'),
        btn('‹ 返回商家列表', 'btn btn-ghost', () => nav('shops')),
      );
    }

    function renderTracking(body: HTMLElement): void {
      const s = shop();
      const statusEl = h('span', { class: 'big-num', testid: 'delivery-status' }, STATUSES[statusIndex] as string);
      const pct = Math.round((statusIndex / (STATUSES.length - 1)) * 100);
      const bar = h('div', { class: 'progress-bar' });
      bar.style.width = `${pct}%`;
      const eta = statusIndex >= STATUSES.length - 1 ? '已送达，祝用餐愉快 🎉' : `预计还需 ${Math.max(3, s.mins - statusIndex * 6)} 分钟`;
      const route = h('div', { class: 'card', 'aria-hidden': 'true' });
      route.style.cssText = 'position:relative;min-height:150px;background:linear-gradient(150deg,#d8f3dc,#bde0fe);border-radius:16px;overflow:hidden';
      const rider = h('div', { class: 'delivery-pulse' }, '🛵');
      rider.style.cssText = `position:absolute;top:42%;left:${8 + pct * 0.8}%;font-size:34px;transition:left .6s cubic-bezier(.22,1,.36,1)`;
      const from = h('span', {}, `${s.emoji} ${s.name}`);
      from.style.cssText = 'position:absolute;left:10px;bottom:10px;font-weight:600';
      const to = h('span', {}, '🏠 我家');
      to.style.cssText = 'position:absolute;right:10px;bottom:10px;font-weight:600';
      route.append(rider, from, to);

      const timeline = h('div', { class: 'col' }, ...STATUSES.map((st, i) => {
        const done = i < statusIndex;
        const current = i === statusIndex;
        const dot = h('span', { class: current ? 'avatar delivery-pulse' : 'avatar' },
          done ? '✓' : (STATUS_ICONS[i] as string));
        const row = h('div', { class: 'list-item row' }, dot,
          h('div', { class: 'col' },
            h('strong', {}, st),
            h('span', { class: 'muted' }, done ? '已完成' : current ? '进行中…' : '待进行')));
        if (!done && !current) row.style.opacity = '0.55';
        return row;
      }));

      const items = Object.entries(cart).filter(([, n]) => n > 0);
      body.append(
        h('div', { class: 'card col' },
          h('span', { class: 'muted' }, `${s.name} · 订单状态`),
          h('div', { class: 'row' }, h('span', {}, STATUS_ICONS[statusIndex] as string), statusEl),
          h('span', { class: 'muted' }, eta),
          h('div', { class: 'progress' }, bar)),
        route,
        timeline,
        ...(items.length
          ? [h('div', { class: 'card col' }, h('strong', {}, '订单明细'),
              ...items.map(([id, n]) => h('div', { class: 'row' },
                h('span', {}, `${dish(id)?.emoji ?? ''} ${dish(id)?.name ?? id} × ${n}`),
                h('span', { class: 'muted' }, `¥${(dish(id)?.price ?? 0) * n}`))),
              h('div', { class: 'row' }, h('strong', {}, '合计（含配送费）'), h('strong', {}, `¥${cartTotal() + s.fee}`)))]
          : [h('div', { class: 'empty' }, '暂无订单明细，先去菜单点餐吧')]),
        btn(statusIndex >= STATUSES.length - 1 ? '↺ 模拟新订单' : '⏩ 推进订单状态', 'btn btn-primary', () => {
          statusIndex = statusIndex >= STATUSES.length - 1 ? 0 : statusIndex + 1;
          persist();
          ctx.feedback.sound();
          if (statusIndex === STATUSES.length - 1) {
            confetti(container, ctx.motion.reduced);
            ctx.feedback.vibrate();
            ctx.feedback.toast('🎉 订单已送达');
          }
          render();
        }, 'delivery-advance'),
        btn('联系骑手', 'btn', () => {
          let close: () => void = () => undefined;
          const sheetBody = h('div', { class: 'col' },
            h('p', {}, '骑手小哥正在赶来的路上（演示）'),
            btn('📞 拨打电话（演示）', 'btn btn-primary', () => { ctx.feedback.toast('演示环境不拨打真实电话'); close(); }),
            btn('💬 发消息：放门口就好', 'btn', () => { ctx.feedback.toast('消息已发送'); close(); }),
          );
          close = sheet(container, '联系骑手', sheetBody, ctx.motion.reduced, ctx.motion.speed);
          disposers.push(close);
        }),
      );
    }

    function render(): void {
      disposers.splice(0).forEach((f) => f());
      const body = h('div', { class: 'scr-body col' });
      const title = screen === 'shops' ? '🍜 外卖' : screen === 'menu' ? shop().name : '🛵 订单追踪';
      root.replaceChildren(h('div', { class: 'scr' },
        h('div', { class: 'scr-head' }, h('div', { class: 'scr-title' }, title),
          h('span', { class: 'chip' }, `🛒 ${cartCount()}`)),
        body, tabbar()));
      if (screen === 'shops') renderShops(body);
      else if (screen === 'menu') renderMenu(body);
      else renderTracking(body);
      flipIn(body, 'push', ctx.motion.reduced, ctx.motion.speed);
      root.querySelectorAll('.row').forEach((r) => { (r as HTMLElement).style.flexWrap = 'wrap'; });
      report();
    }

    render();
    return () => {
      destroyed = true;
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
      disposers.splice(0).forEach((f) => f());
      container.replaceChildren();
    };
  },
};
export default mod;
