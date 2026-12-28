import { btn, h } from '../../lib/dom';
import type { AppModule, Ctx } from '../../lib/types';
import { badgePop, confetti, flipIn, sheet, skeleton } from '../../motion/ui';

interface Product {
  id: string; name: string; emoji: string; grad: string; price: number;
  cat: string; rating: number; sales: number; desc: string;
}
const PRODUCTS: Product[] = [
  { id: 'g1', name: '云朵抱枕', emoji: '☁️', grad: 'linear-gradient(135deg,#a8e6ff,#6d8dff)', price: 59, cat: '家居', rating: 4.8, sales: 3200, desc: '柔软亲肤，午睡神器，抱着就不想撒手。' },
  { id: 'g2', name: '无线降噪耳机', emoji: '🎧', grad: 'linear-gradient(135deg,#b388ff,#6d8dff)', price: 399, cat: '数码', rating: 4.9, sales: 8600, desc: '主动降噪，续航 36 小时，通勤必备。' },
  { id: 'g3', name: '手冲咖啡壶', emoji: '☕', grad: 'linear-gradient(135deg,#ff9f68,#ffd166)', price: 129, cat: '家居', rating: 4.7, sales: 1500, desc: '细嘴壶精准控水，在家也能冲出好咖啡。' },
  { id: 'g4', name: '便携蓝牙音箱', emoji: '🔊', grad: 'linear-gradient(135deg,#3ddc97,#06b6d4)', price: 199, cat: '数码', rating: 4.6, sales: 4300, desc: '小身材大声场，防水防尘，户外也适用。' },
  { id: 'g5', name: '有机燕麦片', emoji: '🌾', grad: 'linear-gradient(135deg,#ffd166,#3ddc97)', price: 39, cat: '食品', rating: 4.8, sales: 12000, desc: '无添加蔗糖，早餐一碗元气满满。' },
  { id: 'g6', name: '多肉植物盆栽', emoji: '🌵', grad: 'linear-gradient(135deg,#06d6a0,#4cc9f0)', price: 29, cat: '家居', rating: 4.5, sales: 980, desc: '好养易活，给桌面添一点绿意。' },
  { id: 'g7', name: '坚果大礼包', emoji: '🥜', grad: 'linear-gradient(135deg,#ff7aa2,#ff9f68)', price: 89, cat: '食品', rating: 4.7, sales: 6700, desc: '每日坚果，独立小包装，分享更方便。' },
  { id: 'g8', name: '机械键盘', emoji: '⌨️', grad: 'linear-gradient(135deg,#6d8dff,#4cc9f0)', price: 299, cat: '数码', rating: 4.9, sales: 2100, desc: '热插拔轴体，RGB 背光，打字手感拉满。' },
];
const CATS = ['全部', '数码', '家居', '食品'];
const SCREENS = ['list', 'detail', 'cart'];
type Sort = 'default' | 'price-asc' | 'price-desc' | 'sales';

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
    let screen = SCREENS.includes(ctx.screen) ? ctx.screen : 'list';
    let selectedId = ctx.storage.get<string>('selectedId', 'g1');
    if (!PRODUCTS.some((p) => p.id === selectedId)) selectedId = 'g1';
    const cart = numRec(ctx.storage.get<unknown>('cart', {}));
    let cat = ctx.storage.get<string>('cat', '全部');
    if (!CATS.includes(cat)) cat = '全部';
    let sort: Sort = 'default';
    let query = '';
    let detailQty = 1;
    let orderSeq = ctx.storage.get<number>('orderSeq', 0);
    let destroyed = false;
    const timers = new Set<number>();
    let disposers: (() => void)[] = [];
    const root = h('div');
    container.replaceChildren(root);

    const later = (fn: () => void, ms: number) => {
      const t = window.setTimeout(() => { timers.delete(t); if (!destroyed) fn(); }, ms);
      timers.add(t);
    };
    const product = (id: string) => PRODUCTS.find((p) => p.id === id) ?? (PRODUCTS[0] as Product);
    const cartCount = () => Object.values(cart).reduce((s, n) => s + n, 0);
    const cartTotal = () => Object.entries(cart).reduce((s, [id, n]) => s + product(id).price * n, 0);
    const persist = () => {
      ctx.storage.set('cart', cart);
      ctx.storage.set('cat', cat);
      ctx.storage.set('selectedId', selectedId);
      ctx.storage.set('orderSeq', orderSeq);
    };
    const report = () => ctx.onState({
      app: 'commerce', screen, selectedId, cat, sort,
      cartCount: cartCount(), cartTotal: cartTotal(), orderSeq,
    });
    const nav = (id: string) => { screen = id; ctx.setScreen(id); render(); };

    function tabbar(): HTMLElement {
      const items: [string, string][] = [['list', '🛍️ 商品'], ['detail', '🔍 详情'], ['cart', '🛒 购物车']];
      return h('nav', { class: 'tabbar', 'aria-label': '电商导航' },
        ...items.map(([id, label]) => {
          const b = btn(id === 'cart' && cartCount() ? `${label} (${cartCount()})` : label, 'tab', () => nav(id), `shop-tab-${id}`);
          if (screen === id) { b.setAttribute('aria-current', 'page'); b.style.fontWeight = '700'; }
          return b;
        }));
    }
    function cartBadge(): HTMLElement {
      return h('span', { class: 'badge', testid: 'cart-count' }, String(cartCount()));
    }
    function header(title: string): HTMLElement {
      const cartBtn = h('button', { class: 'btn btn-ghost', type: 'button', 'aria-label': '打开购物车' },
        '🛒', cartBadge()) as HTMLButtonElement;
      cartBtn.addEventListener('click', () => nav('cart'));
      return h('div', { class: 'scr-head' }, h('div', { class: 'scr-title' }, title), cartBtn);
    }

    function flyToCart(fromEl: HTMLElement): void {
      if (ctx.motion.reduced) return;
      const target = container.querySelector('[data-testid="cart-count"]') as HTMLElement | null;
      if (!target) return;
      const a = fromEl.getBoundingClientRect();
      const b = target.getBoundingClientRect();
      if (!a.width || !b.width) return;
      const dot = h('div', { 'aria-hidden': 'true' }, '🛒');
      dot.style.cssText = `position:fixed;left:${a.left + a.width / 2 - 16}px;top:${a.top}px;width:32px;height:32px;font-size:24px;z-index:999;pointer-events:none`;
      container.append(dot);
      const anim = dot.animate([
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: `translate(${(b.left - a.left) * 0.6}px,${(b.top - a.top) * 0.4 - 60}px) scale(.8)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${b.left + b.width / 2 - (a.left + a.width / 2)}px,${b.top - a.top}px) scale(.3)`, opacity: 0.4 },
      ], { duration: Math.round(650 / Math.max(0.1, ctx.motion.speed)), easing: 'cubic-bezier(.22,1,.36,1)' });
      anim.onfinish = () => { dot.remove(); badgePop(target, ctx.motion.reduced); };
      later(() => dot.remove(), 1200);
    }

    function addToCart(p: Product, qty: number, fromEl?: HTMLElement): void {
      cart[p.id] = (cart[p.id] ?? 0) + qty;
      persist();
      const badge = container.querySelector('[data-testid="cart-count"]') as HTMLElement | null;
      if (badge) badge.textContent = String(cartCount());
      if (fromEl) flyToCart(fromEl);
      else if (badge) badgePop(badge, ctx.motion.reduced);
      ctx.feedback.sound();
      ctx.feedback.toast(`已加入购物车：${p.name}`, { label: '去购物车', fn: () => nav('cart') });
      report();
    }

    function visibleProducts(): Product[] {
      let list = PRODUCTS.filter((p) => (cat === '全部' || p.cat === cat) && p.name.includes(query));
      if (sort === 'price-asc') list = [...list].sort((a, b) => a.price - b.price);
      else if (sort === 'price-desc') list = [...list].sort((a, b) => b.price - a.price);
      else if (sort === 'sales') list = [...list].sort((a, b) => b.sales - a.sales);
      return list;
    }

    function renderList(body: HTMLElement): void {
      const search = h('input', { class: 'input', type: 'search', placeholder: '搜索商品', 'aria-label': '搜索商品', value: query }) as HTMLInputElement;
      search.style.flex = '1'; search.style.minWidth = '0';
      const grid = h('div', { class: 'grid2' });
      const draw = () => {
        grid.replaceChildren();
        const list = visibleProducts();
        if (!list.length) { grid.append(h('div', { class: 'empty' }, '没有符合条件的商品')); return; }
        list.forEach((p, i) => {
          const thumb = btn(p.emoji, 'btn', () => { selectedId = p.id; detailQty = 1; persist(); nav('detail'); });
          thumb.className = 'thumb';
          thumb.style.cssText = `background:${p.grad};min-height:110px;width:100%;display:grid;place-items:center;font-size:52px;border-radius:14px;border:none;cursor:pointer`;
          thumb.setAttribute('aria-label', `查看${p.name}详情`);
          const addBtn = btn('＋ 加入购物车', 'btn btn-primary', () => addToCart(p, 1, thumb),
            i === 0 ? 'shop-add' : undefined);
          const nameBtn = btn(p.name, 'btn btn-ghost', () => { selectedId = p.id; detailQty = 1; persist(); nav('detail'); });
          nameBtn.style.textAlign = 'left';
          grid.append(h('div', { class: 'card col' }, thumb, nameBtn,
            h('div', { class: 'row' }, h('strong', {}, `¥${p.price}`),
              h('span', { class: 'muted' }, `⭐${p.rating} · 已售${p.sales}`)),
            addBtn));
        });
      };
      search.addEventListener('input', () => { query = search.value.trim(); draw(); report(); });
      const chips = h('div', { class: 'row' }, ...CATS.map((c) => {
        const chip = btn(c, 'chip', () => {
          cat = c; persist();
          grid.replaceChildren(skeleton(2));
          later(() => { render(); }, Math.round(320 / Math.max(0.1, ctx.motion.speed)));
        });
        if (c === cat) { chip.setAttribute('aria-pressed', 'true'); chip.style.fontWeight = '700'; }
        return chip;
      }));
      const filterBtn = btn('⚙ 筛选排序', 'btn', () => {
        let close: () => void = () => undefined;
        const opts: [Sort, string][] = [['default', '综合排序'], ['price-asc', '价格从低到高'], ['price-desc', '价格从高到低'], ['sales', '销量优先']];
        const sheetBody = h('div', { class: 'col' }, ...opts.map(([v, label]) =>
          btn(`${sort === v ? '✓ ' : ''}${label}`, 'btn', () => {
            sort = v; close(); render(); ctx.feedback.toast(`已按${label}`);
          })));
        close = sheet(container, '筛选与排序', sheetBody, ctx.motion.reduced, ctx.motion.speed);
        disposers.push(close);
      });
      const refreshBtn = btn('⟳ 刷新', 'btn btn-ghost', () => {
        grid.replaceChildren(skeleton(4));
        later(() => { draw(); ctx.feedback.toast('商品已刷新'); }, Math.round(450 / Math.max(0.1, ctx.motion.speed)));
      });
      body.append(h('div', { class: 'row' }, search, filterBtn, refreshBtn), chips, grid);
      draw();
    }

    function stepper(get: () => number, set: (n: number) => void): HTMLElement {
      const num = h('span', { class: 'badge' }, String(get()));
      const wrap = h('div', { class: 'row' },
        btn('−', 'btn', () => { set(Math.max(0, get() - 1)); num.textContent = String(get()); }),
        num,
        btn('＋', 'btn', () => { set(get() + 1); num.textContent = String(get()); }),
      );
      wrap.querySelectorAll('button').forEach((b) => { (b as HTMLElement).style.minWidth = '44px'; });
      return wrap;
    }

    function renderDetail(body: HTMLElement): void {
      const p = product(selectedId);
      const thumb = h('div', { class: 'thumb' }, p.emoji);
      thumb.style.cssText = `background:${p.grad};min-height:240px;display:grid;place-items:center;font-size:96px;border-radius:18px`;
      body.append(
        thumb,
        h('div', { class: 'scr-title' }, p.name),
        h('div', { class: 'row' }, h('span', { class: 'big-num' }, `¥${p.price}`),
          h('span', { class: 'chip' }, p.cat),
          h('span', { class: 'muted' }, `⭐ ${p.rating} · 已售 ${p.sales}`)),
        h('p', {}, p.desc),
        h('div', { class: 'row' }, h('span', {}, '数量'),
          stepper(() => detailQty, (n) => { detailQty = Math.max(1, n); })),
        h('div', { class: 'row' },
          btn('🛒 加入购物车', 'btn btn-primary', () => addToCart(p, detailQty, thumb)),
          btn('立即购买', 'btn', () => { addToCart(p, detailQty); nav('cart'); })),
        h('div', { class: 'card col' }, h('strong', {}, '服务保障'),
          h('span', { class: 'muted' }, '🚚 极速发货 · ↩️ 七天无理由退换 · 🛡️ 正品保障')),
        btn('‹ 返回商品列表', 'btn btn-ghost', () => nav('list')),
      );
    }

    function renderCart(body: HTMLElement): void {
      const entries = Object.entries(cart).filter(([, n]) => n > 0);
      if (!entries.length) {
        body.append(
          h('div', { class: 'empty' }, '🛒 购物车还是空的'),
          btn('去逛逛', 'btn btn-primary', () => nav('list')),
        );
        return;
      }
      const totalEl = h('span', { class: 'big-num' }, `¥${cartTotal()}`);
      const syncTotal = () => { totalEl.textContent = `¥${cartTotal()}`; };
      for (const [id] of entries) {
        const p = product(id);
        const thumb = h('div', { class: 'thumb' }, p.emoji);
        thumb.style.cssText = `background:${p.grad};width:56px;height:56px;border-radius:12px;display:grid;place-items:center;font-size:28px;flex:none`;
        const row = h('div', { class: 'list-item row' }, thumb,
          h('div', { class: 'col' }, h('strong', {}, p.name), h('span', { class: 'muted' }, `¥${p.price}`)),
          stepper(() => cart[id] ?? 0, (n) => {
            if (n <= 0) delete cart[id]; else cart[id] = n;
            persist(); syncTotal(); report();
            const badge = container.querySelector('[data-testid="cart-count"]') as HTMLElement | null;
            if (badge) badge.textContent = String(cartCount());
            if (n <= 0) render();
          }),
          btn('🗑', 'btn btn-ghost', () => { delete cart[id]; persist(); render(); ctx.feedback.toast('已移除'); }),
        );
        (row.children[1] as HTMLElement).style.flex = '1';
        body.append(row);
      }
      body.append(
        h('div', { class: 'card row' }, h('span', {}, '合计'), totalEl,
          h('span', { class: 'muted' }, `共 ${cartCount()} 件`)),
        btn('🧾 去结算', 'btn btn-primary', () => {
          let close: () => void = () => undefined;
          const sheetBody = h('div', { class: 'col' },
            h('p', {}, `共 ${cartCount()} 件商品，合计 ¥${cartTotal()}（演示结算，不产生真实支付）`),
            btn('确认下单', 'btn btn-primary', () => {
              orderSeq++;
              for (const k of Object.keys(cart)) delete cart[k];
              persist(); close();
              confetti(container, ctx.motion.reduced);
              ctx.feedback.sound(); ctx.feedback.vibrate();
              render();
              ctx.feedback.toast(`下单成功！订单号 DEMO-${orderSeq}`);
              report();
            }),
            btn('再想想', 'btn btn-ghost', () => close()),
          );
          close = sheet(container, '确认订单', sheetBody, ctx.motion.reduced, ctx.motion.speed);
          disposers.push(close);
        }, 'shop-checkout'),
        btn('清空购物车', 'btn btn-ghost', () => {
          for (const k of Object.keys(cart)) delete cart[k];
          persist(); render(); ctx.feedback.toast('购物车已清空');
        }),
      );
    }

    function render(): void {
      disposers.splice(0).forEach((f) => f());
      const body = h('div', { class: 'scr-body col' });
      const title = screen === 'list' ? '🛍️ 商城' : screen === 'detail' ? '商品详情' : '🛒 购物车';
      root.replaceChildren(h('div', { class: 'scr' }, header(title), body, tabbar()));
      if (screen === 'list') renderList(body);
      else if (screen === 'detail') renderDetail(body);
      else renderCart(body);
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
