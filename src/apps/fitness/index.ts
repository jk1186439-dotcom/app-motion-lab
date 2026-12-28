import { h, btn, on } from '../../lib/dom';
import type { AppModule, Ctx } from '../../lib/types';
import { confetti, flipIn, numberRoll, progressRing, setRing, badgePop } from '../../motion/ui';
import { swipe } from '../../motion/gestures';

const SCREENS = [
  { id: 'today', name: '今日概览', icon: '🏃' },
  { id: 'workout', name: '训练详情', icon: '💪' },
  { id: 'timer', name: '计时器', icon: '⏱️' },
];
const WEEK = [4200, 6800, 5100, 9200, 7300, 10800, 8600];
const DAYS = ['一', '二', '三', '四', '五', '六', '日'];

const mod: AppModule = {
  mount(container: HTMLElement, ctx: Ctx) {
    let screen = SCREENS.some((s) => s.id === ctx.screen) ? ctx.screen : 'today';
    let steps = ctx.storage.get<number>('fitness.steps', 8600);
    let seconds = ctx.storage.get<number>('fitness.seconds', 0);
    let running = false;
    let done = ctx.storage.get<boolean>('fitness.done', false);
    let interval = 0;
    let disposers: (() => void)[] = [];
    let destroyed = false;

    const report = () => ctx.onState({ app: 'fitness', screen, steps, seconds, running, done });
    const persist = () => {
      ctx.storage.set('fitness.steps', steps);
      ctx.storage.set('fitness.seconds', seconds);
      ctx.storage.set('fitness.done', done);
    };

    function stopTimer() {
      if (interval) { window.clearInterval(interval); interval = 0; }
      running = false;
    }

    function startTimer(secEl: HTMLElement, startBtn: HTMLButtonElement) {
      if (running) return;
      running = true;
      startBtn.textContent = '计时中…';
      ctx.feedback.sound();
      report();
      interval = window.setInterval(() => {
        seconds += 1;
        secEl.textContent = String(seconds);
        if (seconds % 5 === 0) persist();
        report();
      }, 1000);
    }

    function timerCard(): HTMLElement {
      const secEl = h('div', { class: 'big-num', testid: 'fit-seconds', 'aria-live': 'polite' }, String(seconds));
      const startBtn = btn(running ? '计时中…' : '▶ 开始计时', 'btn btn-primary', () => startTimer(secEl, startBtn), 'fit-start');
      const pauseBtn = btn('⏸ 暂停', 'btn', () => {
        stopTimer(); persist(); ctx.feedback.vibrate(); report(); render('fade');
      }, 'fit-pause');
      const resetBtn = btn('↺ 重置', 'btn btn-ghost', () => {
        stopTimer(); seconds = 0; done = false; persist(); report(); render('fade');
      }, 'fit-reset');
      const finishBtn = btn('✔ 完成训练', 'btn', () => {
        stopTimer(); done = true; steps += seconds * 2; persist();
        confetti(container, ctx.motion.reduced);
        ctx.feedback.toast(`训练完成！用时 ${seconds} 秒`);
        ctx.feedback.sound(); ctx.feedback.vibrate(); report(); render('fade');
      }, 'fit-finish');
      return h('div', { class: 'card col' },
        h('div', { class: 'muted' }, '训练计时（秒）'),
        secEl,
        h('div', { class: 'row' }, startBtn, pauseBtn),
        h('div', { class: 'row' }, resetBtn, finishBtn),
        done ? h('span', { class: 'badge', testid: 'fit-done' }, '✅ 已完成') : h('span', { class: 'muted' }, '目标 60 秒'),
      );
    }

    function chart(): HTMLElement {
      const max = Math.max(...WEEK);
      const W = 320, H = 130, bw = 30, gap = (W - bw * 7) / 8;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', `0 0 ${W} ${H + 22}`);
      svg.setAttribute('width', '100%');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', '本周步数柱状图');
      WEEK.forEach((v, i) => {
        const bh = Math.round((v / max) * H);
        const x = gap + i * (bw + gap);
        const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        rect.setAttribute('x', String(x)); rect.setAttribute('width', String(bw));
        rect.setAttribute('rx', '7');
        rect.setAttribute('fill', i === 6 ? '#06d6a0' : 'rgba(6,214,160,.45)');
        rect.setAttribute('y', String(H)); rect.setAttribute('height', '0');
        svg.append(rect);
        const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        label.setAttribute('x', String(x + bw / 2)); label.setAttribute('y', String(H + 17));
        label.setAttribute('text-anchor', 'middle'); label.setAttribute('font-size', '12');
        label.setAttribute('fill', 'currentColor'); label.textContent = DAYS[i] ?? '';
        svg.append(label);
        requestAnimationFrame(() => {
          rect.style.transition = ctx.motion.reduced ? 'none' : `all .7s cubic-bezier(.22,1,.36,1) ${i * 60}ms`;
          rect.setAttribute('y', String(H - bh)); rect.setAttribute('height', String(bh));
        });
      });
      return h('div', { class: 'card col' }, h('strong', {}, '📊 本周活动（步）'), svg as unknown as HTMLElement);
    }

    function todayBody(): HTMLElement {
      const goal = 10000;
      const ring = progressRing(150, steps / goal, '#06d6a0');
      const stepEl = h('div', { class: 'big-num', testid: 'fit-steps' }, '0');
      numberRoll(stepEl, 0, steps, ctx.motion.reduced);
      const addBtn = btn('＋ 记录 500 步', 'btn btn-primary', () => {
        steps += 500; persist();
        setRing(ring, steps / goal);
        numberRoll(stepEl, steps - 500, steps, ctx.motion.reduced);
        badgePop(stepEl, ctx.motion.reduced);
        if (steps >= goal && !done) { confetti(container, ctx.motion.reduced); ctx.feedback.toast('🎉 今日步数目标达成！'); }
        ctx.feedback.vibrate(); report();
      }, 'fit-add-steps');
      const ringWrap = h('div', { class: 'col', style: 'align-items:center;position:relative' },
        ring as unknown as HTMLElement,
        h('div', { class: 'muted' }, `目标 ${goal} 步 · ${Math.min(100, Math.round((steps / goal) * 100))}%`));
      return h('div', { class: 'col' },
        h('div', { class: 'card col' }, h('strong', {}, '👟 今日步数'), stepEl, ringWrap, addBtn),
        chart(),
        timerCard(),
      );
    }

    function workoutBody(): HTMLElement {
      const items = [
        { icon: '🏃', name: '晨跑', detail: '5.2 公里 · 28 分钟 · 配速 5′23″', kcal: 342 },
        { icon: '🚴', name: '骑行', detail: '12 公里 · 35 分钟', kcal: 286 },
        { icon: '🧘', name: '瑜伽拉伸', detail: '20 分钟 · 柔韧', kcal: 96 },
        { icon: '🏋️', name: '力量训练', detail: '深蹲 4 组 · 卧推 4 组', kcal: 210 },
      ];
      const list = h('div', { class: 'col' });
      items.forEach((it, i) => {
        const row = h('div', { class: 'list-item row' },
          h('span', { class: 'avatar', style: 'background:linear-gradient(135deg,#06d6a0,#118ab2)' }, it.icon),
          h('div', { class: 'col', style: 'flex:1' }, h('strong', {}, it.name), h('span', { class: 'muted' }, it.detail)),
          h('span', { class: 'badge' }, `${it.kcal} 千卡`),
          btn('详情', 'btn btn-ghost', () => {
            ctx.feedback.toast(`${it.name}：${it.detail}，消耗 ${it.kcal} 千卡`);
            ctx.onState({ app: 'fitness', screen, workout: it.name });
          }, i === 0 ? 'fit-workout-open' : undefined),
        );
        list.append(row);
      });
      return h('div', { class: 'col' },
        h('div', { class: 'card row' },
          h('span', { class: 'big-num' }, '934'), h('span', { class: 'muted' }, '今日总消耗（千卡）')),
        list,
        btn('去计时训练 →', 'btn btn-primary', () => go('timer')),
      );
    }

    function timerBody(): HTMLElement {
      return h('div', { class: 'col' },
        h('div', { class: 'card col' },
          h('strong', {}, '⏱️ 间歇训练'),
          h('span', { class: 'muted' }, '开始后秒数实时变化；暂停保留进度，重置清零，完成撒花庆祝。')),
        timerCard(),
        h('div', { class: 'row' },
          h('span', { class: 'chip' }, '热身 5′'), h('span', { class: 'chip' }, '冲刺 30″'),
          h('span', { class: 'chip' }, '恢复 60″'), h('span', { class: 'chip' }, '× 6 组')),
      );
    }

    function go(id: string) {
      if (id === screen) return;
      screen = id;
      ctx.setScreen(id);
      render('slide');
      report();
    }

    function render(dir: 'push' | 'pop' | 'fade' | 'slide' = 'fade') {
      disposers.forEach((d) => d()); disposers = [];
      container.replaceChildren();
      const meta = SCREENS.find((s) => s.id === screen) ?? SCREENS[0]!;
      const body = screen === 'workout' ? workoutBody() : screen === 'timer' ? timerBody() : todayBody();
      const bodyWrap = h('div', { class: 'scr-body' }, body);
      const tabbar = h('nav', { class: 'tabbar', 'aria-label': '健身导航' },
        ...SCREENS.map((s) => {
          const t = btn(`${s.icon} ${s.name}`, 'tab', () => go(s.id), `fit-tab-${s.id}`);
          if (s.id === screen) { t.setAttribute('aria-selected', 'true'); t.style.fontWeight = '700'; t.style.opacity = '1'; }
          else t.style.opacity = '.55';
          return t;
        }));
      const scr = h('div', { class: 'scr' },
        h('header', { class: 'scr-head' },
          h('h2', { class: 'scr-title' }, `🏃 健身 · ${meta.name}`),
          done ? h('span', { class: 'badge' }, '✅') : h('span', { class: 'badge' }, '🔥 6 天')),
        bodyWrap, tabbar);
      container.append(scr);
      flipIn(bodyWrap, dir, ctx.motion.reduced, ctx.motion.speed);
      const idx = SCREENS.findIndex((s) => s.id === screen);
      disposers.push(swipe(bodyWrap, {
        onLeft: () => { const n = SCREENS[idx + 1]; if (n) go(n.id); },
        onRight: () => { const p = SCREENS[idx - 1]; if (p) go(p.id); },
      }));
      disposers.push(on(bodyWrap, 'keydown', ((e: KeyboardEvent) => {
        if (e.key === 'ArrowRight') { const n = SCREENS[idx + 1]; if (n) go(n.id); }
        if (e.key === 'ArrowLeft') { const p = SCREENS[idx - 1]; if (p) go(p.id); }
      }) as EventListener));
      bodyWrap.tabIndex = 0;
    }

    render();
    report();
    return () => {
      destroyed = true;
      void destroyed;
      stopTimer();
      persist();
      disposers.forEach((d) => d()); disposers = [];
      container.replaceChildren();
    };
  },
};
export default mod;
