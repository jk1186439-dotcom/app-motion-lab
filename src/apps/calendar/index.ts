import { h, btn, on } from '../../lib/dom';
import type { AppModule, Ctx } from '../../lib/types';
import { badgePop, flipIn, ripple } from '../../motion/ui';
import { swipe } from '../../motion/gestures';

interface CalEvent { id: string; title: string; date: string; time: string; emoji: string }
const SCREENS = [
  { id: 'month', name: '月视图', icon: '📅' },
  { id: 'agenda', name: '日程列表', icon: '🗓️' },
  { id: 'create', name: '新建事件', icon: '➕' },
];
const pad = (n: number) => String(n).padStart(2, '0');
const keyOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

const mod: AppModule = {
  mount(container: HTMLElement, ctx: Ctx) {
    const today = new Date();
    let screen = SCREENS.some((s) => s.id === ctx.screen) ? ctx.screen : 'month';
    let viewY = today.getFullYear();
    let viewM = today.getMonth();
    let selected = keyOf(today.getFullYear(), today.getMonth(), today.getDate());
    const seed: CalEvent[] = [
      { id: 'e1', title: '团队周会', date: selected, time: '10:00', emoji: '💼' },
      { id: 'e2', title: '健身房锻炼', date: selected, time: '18:30', emoji: '🏃' },
      { id: 'e3', title: '给妈妈打电话', date: keyOf(today.getFullYear(), today.getMonth(), Math.min(28, today.getDate() + 2)), time: '20:00', emoji: '📞' },
    ];
    let events = ctx.storage.get<CalEvent[]>('calendar.events', seed);
    if (!Array.isArray(events)) events = seed;
    let disposers: (() => void)[] = [];

    const report = () => ctx.onState({ app: 'calendar', screen, count: events.length, selected, month: `${viewY}-${pad(viewM + 1)}` });
    const persist = () => ctx.storage.set('calendar.events', events);
    const countEl = () => h('span', { class: 'badge', testid: 'cal-count' }, String(events.length));

    function shiftMonth(delta: number) {
      viewM += delta;
      if (viewM < 0) { viewM = 11; viewY -= 1; }
      if (viewM > 11) { viewM = 0; viewY += 1; }
      render('slide'); report();
    }

    function eventRow(e: CalEvent): HTMLElement {
      return h('div', { class: 'list-item row' },
        h('span', { class: 'avatar', style: 'background:linear-gradient(135deg,#ef476f,#ffd166)' }, e.emoji),
        h('div', { class: 'col', style: 'flex:1' },
          h('strong', {}, e.title),
          h('span', { class: 'muted' }, `${e.date} · ${e.time}`)),
        btn('删除', 'btn btn-ghost', () => {
          events = events.filter((x) => x.id !== e.id);
          persist(); ctx.feedback.toast(`已删除「${e.title}」`); render('fade'); report();
        }));
    }

    function monthBody(): HTMLElement {
      const first = new Date(viewY, viewM, 1);
      const startDay = (first.getDay() + 6) % 7; // Monday first
      const days = new Date(viewY, viewM + 1, 0).getDate();
      const grid = h('div', { style: 'display:grid;grid-template-columns:repeat(7,1fr);gap:6px' });
      ['一', '二', '三', '四', '五', '六', '日'].forEach((d) =>
        grid.append(h('div', { class: 'muted', style: 'text-align:center;font-size:12px' }, d)));
      for (let i = 0; i < startDay; i++) grid.append(h('div', {}));
      const todayKey = keyOf(today.getFullYear(), today.getMonth(), today.getDate());
      for (let d = 1; d <= days; d++) {
        const k = keyOf(viewY, viewM, d);
        const has = events.some((e) => e.date === k);
        const cell = btn(`${d}${has ? ' •' : ''}`, 'btn btn-ghost', () => {
          selected = k; render('fade'); report();
        }, k === selected ? 'cal-selected-day' : undefined);
        cell.style.cssText = 'position:relative;overflow:hidden;padding:9px 0;border-radius:12px;' +
          (k === selected ? 'background:linear-gradient(135deg,#ef476f,#ff9f68);color:#fff;font-weight:700;' : '') +
          (k === todayKey && k !== selected ? 'outline:2px solid #ef476f;' : '');
        cell.setAttribute('aria-label', `${viewY}年${viewM + 1}月${d}日${has ? '，有日程' : ''}`);
        disposers.push(on(cell, 'pointerdown', ((e: PointerEvent) => ripple(cell, e)) as EventListener));
        grid.append(cell);
      }
      const dayEvents = events.filter((e) => e.date === selected);
      const wrap = h('div', { class: 'col' },
        h('div', { class: 'card col' },
          h('div', { class: 'row' },
            btn('‹ 上月', 'btn btn-ghost', () => shiftMonth(-1), 'cal-prev'),
            h('strong', { style: 'flex:1;text-align:center', testid: 'cal-month-label' }, `${viewY} 年 ${viewM + 1} 月`),
            btn('下月 ›', 'btn btn-ghost', () => shiftMonth(1), 'cal-next')),
          grid,
          h('div', { class: 'row' },
            btn('今天', 'btn', () => {
              viewY = today.getFullYear(); viewM = today.getMonth();
              selected = todayKey; render('fade'); report();
              ctx.feedback.toast('已回到今天');
            }, 'cal-today'),
            h('span', { class: 'muted' }, '左右滑动也可切换月份'))),
        h('div', { class: 'row' },
          h('strong', {}, `📌 ${selected} 的日程`),
          countEl(),
          btn('＋ 新建', 'btn btn-primary', () => go('create'), 'cal-new')),
      );
      if (!dayEvents.length) wrap.append(h('div', { class: 'empty' }, '这一天还没有日程'));
      dayEvents.forEach((e) => wrap.append(eventRow(e)));
      return wrap;
    }

    function agendaBody(): HTMLElement {
      const sorted = [...events].sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
      const wrap = h('div', { class: 'col' },
        h('div', { class: 'row' },
          h('strong', {}, '🗓️ 全部日程'),
          countEl(),
          btn('＋ 新建事件', 'btn btn-primary', () => go('create'), 'cal-new')));
      if (!sorted.length) wrap.append(h('div', { class: 'empty' }, '暂无日程，点新建添加'));
      sorted.forEach((e) => wrap.append(eventRow(e)));
      return wrap;
    }

    function createBody(): HTMLElement {
      const title = h('input', {
        class: 'input', testid: 'cal-title-input', type: 'text',
        placeholder: '事件标题，如：和朋友吃饭', 'aria-label': '事件标题',
      }) as HTMLInputElement;
      const date = h('input', {
        class: 'input', testid: 'cal-date-input', type: 'date', value: selected, 'aria-label': '日期',
      }) as HTMLInputElement;
      const time = h('input', {
        class: 'input', testid: 'cal-time-input', type: 'time', value: '12:00', 'aria-label': '时间',
      }) as HTMLInputElement;
      const emojis = ['📌', '💼', '🎂', '🏃', '✈️', '📚'];
      let emoji = emojis[0]!;
      const emojiRow = h('div', { class: 'row' },
        ...emojis.map((em) => {
          const b = btn(em, 'btn btn-ghost', () => {
            emoji = em;
            [...emojiRow.children].forEach((c) => ((c as HTMLElement).style.outline = ''));
            b.style.outline = '2px solid #ef476f';
          });
          if (em === emoji) b.style.outline = '2px solid #ef476f';
          return b;
        }));
      const save = () => {
        const t = title.value.trim() || '未命名事件';
        const ev: CalEvent = {
          id: `e${Date.now()}`,
          title: t,
          date: date.value || selected,
          time: time.value || '12:00',
          emoji,
        };
        events = [...events, ev];
        selected = ev.date;
        const [y, m] = ev.date.split('-').map(Number);
        if (y && m) { viewY = y; viewM = m - 1; }
        persist();
        ctx.feedback.toast(`✅ 已创建「${t}」`);
        ctx.feedback.sound(); ctx.feedback.vibrate();
        go('agenda');
        const c = container.querySelector<HTMLElement>('[data-testid="cal-count"]');
        if (c) badgePop(c, ctx.motion.reduced);
        report();
      };
      disposers.push(on(title, 'keydown', ((e: KeyboardEvent) => {
        if (e.key === 'Enter') save();
      }) as EventListener));
      return h('div', { class: 'col' },
        h('div', { class: 'card col' },
          h('label', { class: 'muted' }, '标题'), title,
          h('label', { class: 'muted' }, '日期'), date,
          h('label', { class: 'muted' }, '时间'), time,
          h('label', { class: 'muted' }, '图标'), emojiRow,
          h('div', { class: 'row' },
            btn('💾 保存事件', 'btn btn-primary', save, 'cal-save'),
            btn('取消', 'btn btn-ghost', () => go('month'))),
          h('div', { class: 'row' }, h('span', { class: 'muted' }, '当前事件总数'), countEl()),
        ));
    }

    function go(id: string) {
      if (id === screen) { render('fade'); return; }
      screen = id;
      ctx.setScreen(id);
      render('slide');
      report();
    }

    function render(dir: 'push' | 'pop' | 'fade' | 'slide' = 'fade') {
      disposers.forEach((d) => d()); disposers = [];
      container.replaceChildren();
      const meta = SCREENS.find((s) => s.id === screen) ?? SCREENS[0]!;
      const body = screen === 'agenda' ? agendaBody() : screen === 'create' ? createBody() : monthBody();
      const bodyWrap = h('div', { class: 'scr-body' }, body);
      const tabbar = h('nav', { class: 'tabbar', 'aria-label': '日历导航' },
        ...SCREENS.map((s) => {
          const t = btn(`${s.icon} ${s.name}`, 'tab', () => go(s.id), `cal-tab-${s.id}`);
          if (s.id === screen) { t.setAttribute('aria-selected', 'true'); t.style.fontWeight = '700'; }
          else t.style.opacity = '.55';
          return t;
        }));
      container.append(h('div', { class: 'scr' },
        h('header', { class: 'scr-head' },
          h('h2', { class: 'scr-title' }, `📅 日历 · ${meta.name}`),
          h('span', { class: 'badge' }, `${events.length} 个日程`)),
        bodyWrap, tabbar));
      flipIn(bodyWrap, dir, ctx.motion.reduced, ctx.motion.speed);
      if (screen === 'month') {
        disposers.push(swipe(bodyWrap, {
          onLeft: () => shiftMonth(1),
          onRight: () => shiftMonth(-1),
        }));
      }
      bodyWrap.tabIndex = 0;
      disposers.push(on(bodyWrap, 'keydown', ((e: KeyboardEvent) => {
        if (screen !== 'month') return;
        if (e.key === 'ArrowRight') shiftMonth(1);
        if (e.key === 'ArrowLeft') shiftMonth(-1);
      }) as EventListener));
    }

    render();
    report();
    return () => {
      disposers.forEach((d) => d()); disposers = [];
      container.replaceChildren();
    };
  },
};
export default mod;
