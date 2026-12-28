import { btn, h } from '../../lib/dom';
import type { AppModule, Ctx } from '../../lib/types';
import { confetti, flipIn, numberRoll } from '../../motion/ui';

interface Card { id: string; name: string; last4: string; grad: string; balance: number }
interface Txn { id: string; label: string; amount: number; time: string }
const CARDS: Card[] = [
  { id: 'k1', name: '日常储蓄卡', last4: '6688', grad: 'linear-gradient(135deg,#6d8dff,#b388ff)', balance: 12860.5 },
  { id: 'k2', name: '旅行信用卡', last4: '3021', grad: 'linear-gradient(135deg,#ff7aa2,#ff9f68)', balance: 4520 },
  { id: 'k3', name: '工资卡', last4: '9907', grad: 'linear-gradient(135deg,#3ddc97,#06b6d4)', balance: 23800.75 },
];
const PAYEES = ['☕ 咖啡店', '🍜 面馆', '🚇 地铁', '🛒 超市'];
const SCREENS = ['cards', 'pay', 'success'];

function isTxn(v: unknown): v is Txn {
  if (typeof v !== 'object' || v === null) return false;
  const t = v as Record<string, unknown>;
  return typeof t.id === 'string' && typeof t.label === 'string'
    && typeof t.amount === 'number' && typeof t.time === 'string';
}

const mod: AppModule = {
  mount(container, ctx: Ctx) {
    let screen = SCREENS.includes(ctx.screen) ? ctx.screen : 'cards';
    let cardId = ctx.storage.get<string>('cardId', 'k1');
    if (!CARDS.some((c) => c.id === cardId)) cardId = 'k1';
    const rawTxns = ctx.storage.get<unknown>('txns', []);
    const txns: Txn[] = Array.isArray(rawTxns) ? rawTxns.filter(isTxn) : [
      { id: 'seed1', label: '☕ 咖啡店', amount: 28, time: '今天 09:12' },
      { id: 'seed2', label: '🚇 地铁', amount: 6, time: '昨天 18:40' },
    ];
    let amount = '0';
    let payee = PAYEES[0] as string;
    let flipped = false;
    let lastAmount = ctx.storage.get<number>('lastAmount', 0);
    let destroyed = false;
    let disposers: (() => void)[] = [];

    const style = h('style', {}, `
      .pay-card-scene { perspective: 1000px; }
      .pay-card-inner { position: relative; transition: transform .65s cubic-bezier(.22,1,.36,1); transform-style: preserve-3d; }
      .pay-card-inner.flipped { transform: rotateY(180deg); }
      .pay-card-face { backface-visibility: hidden; -webkit-backface-visibility: hidden; }
      .pay-card-back { position: absolute; inset: 0; transform: rotateY(180deg); }
      @keyframes aml-bio-pulse { 0% { box-shadow: 0 0 0 0 rgba(109,141,255,.5); } 70% { box-shadow: 0 0 0 18px rgba(109,141,255,0); } 100% { box-shadow: 0 0 0 0 rgba(109,141,255,0); } }
      .pay-bio { animation: aml-bio-pulse 1.6s ease-out infinite; }
      @keyframes aml-check-draw { to { stroke-dashoffset: 0; } }
      .pay-check-circle { stroke-dasharray: 290; stroke-dashoffset: 290; animation: aml-check-draw .7s ease-out forwards; }
      .pay-check-mark { stroke-dasharray: 60; stroke-dashoffset: 60; animation: aml-check-draw .45s ease-out .55s forwards; }
    `);
    const root = h('div');
    container.replaceChildren(style, root);
    void destroyed;

    const card = () => CARDS.find((c) => c.id === cardId) ?? (CARDS[0] as Card);
    const amountNum = () => Number.parseFloat(amount) || 0;
    const persist = () => {
      ctx.storage.set('cardId', cardId);
      ctx.storage.set('txns', txns);
      ctx.storage.set('lastAmount', lastAmount);
    };
    const report = () => ctx.onState({
      app: 'payment', screen, cardId, amount: amountNum(),
      payee, txnCount: txns.length, lastAmount, flipped,
    });
    const nav = (id: string) => { screen = id; ctx.setScreen(id); render(); };

    function tabbar(): HTMLElement {
      const items: [string, string][] = [['cards', '💳 卡片'], ['pay', '💸 付款'], ['success', '✅ 结果']];
      return h('nav', { class: 'tabbar', 'aria-label': '支付导航' },
        ...items.map(([id, label]) => {
          const b = btn(label, 'tab', () => nav(id), `pay-tab-${id}`);
          if (screen === id) { b.setAttribute('aria-current', 'page'); b.style.fontWeight = '700'; }
          return b;
        }));
    }

    function cardVisual(c: Card, withFlip: boolean): HTMLElement {
      const front = h('div', { class: 'card col pay-card-face' },
        h('div', { class: 'row' }, h('span', {}, '💳'), h('strong', {}, c.name), h('span', { class: 'chip' }, '演示卡')),
        h('div', {}, `•••• •••• •••• ${c.last4}`),
        h('div', { class: 'row' }, h('span', {}, '余额'), h('strong', {}, `¥${c.balance.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`)),
      );
      front.style.cssText = `background:${c.grad};color:#fff;min-height:190px;justify-content:space-between;padding:22px;border-radius:20px`;
      (front.children[1] as HTMLElement).style.cssText = 'font-size:20px;letter-spacing:1px;font-variant-numeric:tabular-nums';
      if (!withFlip) return front;
      const back = h('div', { class: 'card col pay-card-face pay-card-back' },
        h('div', {}, '签名栏（演示）'),
        h('div', {}, `卡号尾号 ${c.last4} · 安全码 •••`),
        h('span', {}, '本卡片为交互演示，不关联真实账户'),
      );
      back.style.cssText = `background:${c.grad};color:#fff;justify-content:center;gap:12px;padding:22px;border-radius:20px;filter:brightness(.82)`;
      const inner = h('div', { class: flipped ? 'pay-card-inner flipped' : 'pay-card-inner' }, front, back);
      const scene = h('div', { class: 'pay-card-scene', role: 'button', tabindex: 0, 'aria-label': '银行卡，点击翻转查看背面' }, inner);
      const flip = () => {
        flipped = !flipped;
        inner.className = flipped ? 'pay-card-inner flipped' : 'pay-card-inner';
        ctx.feedback.sound();
        report();
      };
      scene.addEventListener('click', flip);
      scene.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); }
      });
      return scene;
    }

    function txnList(): HTMLElement {
      if (!txns.length) return h('div', { class: 'empty' }, '暂无交易记录');
      return h('div', { class: 'col' }, ...txns.slice(0, 8).map((t) =>
        h('div', { class: 'list-item row' },
          h('span', { class: 'avatar' }, '🧾'),
          h('div', { class: 'col' }, h('strong', {}, t.label), h('span', { class: 'muted' }, t.time)),
          h('strong', {}, `-¥${t.amount.toFixed(2)}`),
        )));
    }

    function renderCards(body: HTMLElement): void {
      const balanceEl = h('span', { class: 'big-num' }, '0');
      body.append(
        cardVisual(card(), true),
        h('p', { class: 'muted' }, '点击卡片可翻转查看背面'),
        h('div', { class: 'row' }, ...CARDS.map((c) => {
          const chip = btn(`💳 ${c.name} ··${c.last4}`, 'chip', () => {
            cardId = c.id; flipped = false; persist(); render();
          });
          if (c.id === cardId) { chip.setAttribute('aria-pressed', 'true'); chip.style.fontWeight = '700'; }
          return chip;
        })),
        h('div', { class: 'card row' }, h('span', { class: 'muted' }, '当前卡余额 ¥'), balanceEl),
        btn('💸 去付款', 'btn btn-primary', () => nav('pay')),
        h('strong', {}, '最近交易'),
        txnList(),
      );
      numberRoll(balanceEl, 0, card().balance, ctx.motion.reduced,
        (n) => n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    }

    function renderPay(body: HTMLElement): void {
      const amountEl = h('div', { class: 'big-num', testid: 'pay-amount', 'aria-live': 'polite' }, amount);
      amountEl.style.cssText = 'font-size:52px;text-align:center;font-variant-numeric:tabular-nums';
      const sync = () => { amountEl.textContent = amount; report(); };
      const press = (key: string) => {
        ctx.feedback.sound();
        if (key === '⌫') {
          amount = amount.length > 1 ? amount.slice(0, -1) : '0';
        } else if (key === '.') {
          if (!amount.includes('.')) amount += '.';
        } else if (/^\d$/.test(key)) {
          const [, dec] = amount.split('.');
          if (dec !== undefined && dec.length >= 2) return;
          if (amount.replace('.', '').length >= 9) return;
          amount = amount === '0' ? key : amount + key;
        }
        if (amount === '' || amount === '.') amount = '0';
        sync();
      };
      const confirm = (via: string) => {
        const value = amountNum();
        if (value <= 0) {
          ctx.feedback.toast('请先输入付款金额');
          ctx.feedback.vibrate();
          if (!ctx.motion.reduced) {
            amountEl.animate(
              [{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }],
              { duration: 320 },
            );
          }
          return;
        }
        lastAmount = value;
        const now = new Date();
        txns.unshift({
          id: `t${Date.now()}`,
          label: payee,
          amount: value,
          time: `今天 ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
        });
        persist();
        ctx.feedback.sound();
        ctx.feedback.vibrate();
        void via;
        nav('success');
        confetti(container, ctx.motion.reduced);
      };

      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'];
      const pad = h('div', { class: 'grid2' }, ...keys.map((k) => {
        const b = btn(k, 'btn', () => press(k), `pay-key-${k === '⌫' ? 'del' : k === '.' ? 'dot' : k}`);
        b.style.cssText = 'min-height:56px;font-size:22px';
        b.setAttribute('aria-label', k === '⌫' ? '删除一位' : `数字 ${k}`);
        return b;
      }));
      pad.style.gridTemplateColumns = 'repeat(3,1fr)';

      const onKey = (e: KeyboardEvent) => {
        if (/^\d$/.test(e.key) || e.key === '.') press(e.key);
        else if (e.key === 'Backspace') press('⌫');
        else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) confirm('keyboard');
      };
      container.addEventListener('keydown', onKey);
      disposers.push(() => container.removeEventListener('keydown', onKey));

      const bioBtn = btn('👆 指纹支付', 'btn pay-bio', () => confirm('biometric'), 'pay-biometric');
      bioBtn.style.cssText = 'min-height:56px;border-radius:999px;font-size:17px';

      body.append(
        h('div', { class: 'card col' },
          h('span', { class: 'muted' }, `付款给 · 使用${card().name}（··${card().last4}）`),
          h('div', { class: 'row' }, ...PAYEES.map((p) => {
            const chip = btn(p, 'chip', () => { payee = p; render(); });
            if (p === payee) { chip.setAttribute('aria-pressed', 'true'); chip.style.fontWeight = '700'; }
            return chip;
          })),
          h('span', { class: 'muted' }, '付款金额（元）'),
          amountEl),
        pad,
        btn('确认付款', 'btn btn-primary', () => confirm('button'), 'pay-confirm'),
        bioBtn,
        h('p', { class: 'muted' }, '演示支付，不产生真实扣款；也可用物理键盘输入金额、回车确认'),
        btn('‹ 返回卡片', 'btn btn-ghost', () => nav('cards')),
      );
      sync();
    }

    function renderSuccess(body: HTMLElement): void {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 100 100');
      svg.setAttribute('width', '110');
      svg.setAttribute('height', '110');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', '支付成功');
      svg.innerHTML = `
        <circle class="pay-check-circle" cx="50" cy="50" r="45" fill="none" stroke="#3ddc97" stroke-width="6" stroke-linecap="round" transform="rotate(-90 50 50)"/>
        <path class="pay-check-mark" d="M32 52 L45 65 L70 38" fill="none" stroke="#3ddc97" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
      if (ctx.motion.reduced) {
        svg.querySelectorAll('circle,path').forEach((el) => {
          (el as SVGElement).style.strokeDashoffset = '0';
          (el as SVGElement).style.animation = 'none';
        });
      }
      const wrap = h('div', { class: 'card col', testid: 'pay-success' },
        svg,
        h('div', { class: 'scr-title' }, '支付成功'),
        h('div', { class: 'big-num' }, `¥${lastAmount.toFixed(2)}`),
        h('span', { class: 'muted' }, `${payee} · ${card().name} ··${card().last4}`),
      );
      wrap.style.cssText = 'align-items:center;text-align:center;padding:30px;gap:10px';
      body.append(
        wrap,
        btn('完成，返回卡片', 'btn btn-primary', () => { amount = '0'; nav('cards'); }),
        btn('再付一笔', 'btn', () => { amount = '0'; nav('pay'); }),
        h('strong', {}, '交易记录'),
        txnList(),
      );
    }

    function render(): void {
      disposers.splice(0).forEach((f) => f());
      const body = h('div', { class: 'scr-body col' });
      const title = screen === 'cards' ? '💳 我的卡包' : screen === 'pay' ? '💸 付款' : '✅ 支付结果';
      root.replaceChildren(h('div', { class: 'scr' },
        h('div', { class: 'scr-head' }, h('div', { class: 'scr-title' }, title),
          h('span', { class: 'chip' }, '演示环境')),
        body, tabbar()));
      if (screen === 'cards') renderCards(body);
      else if (screen === 'pay') renderPay(body);
      else renderSuccess(body);
      flipIn(body, 'push', ctx.motion.reduced, ctx.motion.speed);
      root.querySelectorAll('.row').forEach((r) => { (r as HTMLElement).style.flexWrap = 'wrap'; });
      report();
    }

    render();
    return () => {
      destroyed = true;
      disposers.splice(0).forEach((f) => f());
      container.replaceChildren();
    };
  },
};
export default mod;
