import { h, btn, on } from '../../lib/dom';
import type { AppModule, Ctx } from '../../lib/types';
import { badgePop, flipIn } from '../../motion/ui';
import { swipe } from '../../motion/gestures';

interface Mail { id: string; from: string; subject: string; preview: string; body: string; time: string; unread: boolean; emoji: string }
const SEED: Mail[] = [
  { id: 'm1', from: '项目组', subject: '周五演示安排确认', preview: '演示顺序和设备清单已更新，请查收附件说明…', body: '大家好：\n\n周五演示的顺序已经排定，我们组第三个上场。请提前 15 分钟到场调试设备，演示文件请在周四晚前提交到共享目录。\n\n如有冲突请尽快回复本邮件。\n\n—— 项目组', time: '09:12', unread: true, emoji: '💼' },
  { id: 'm2', from: '图书馆', subject: '借阅到期提醒', preview: '您借阅的《设计心理学》将于 3 天后到期…', body: '您好：\n\n您借阅的《设计心理学》将于 3 天后到期。如需续借，可在图书馆小程序中操作，或到馆办理。\n\n祝阅读愉快！', time: '08:40', unread: true, emoji: '📚' },
  { id: 'm3', from: '旅行预订', subject: '行程单：周末高铁票', preview: '去程与返程车次、座位信息都在这里…', body: '您的行程单：\n\n去程：周六 08:05 出发，10:20 到达，靠窗座位。\n返程：周日 18:40 出发，20:55 到达。\n\n请提前 30 分钟到站，携带身份证件检票。', time: '昨天', unread: true, emoji: '🚄' },
  { id: 'm4', from: '健身房', subject: '本月课程表更新', preview: '新增晚间瑜伽与周末骑行课，名额有限…', body: '本月课程表已更新：新增周二、周四晚间瑜伽课，以及周六上午的户外骑行。会员可免费预约，名额有限，先到先得。', time: '昨天', unread: false, emoji: '🏃' },
  { id: 'm5', from: '社区通知', subject: '周末市集招募摊主', preview: '手作、旧书、绿植都可以报名参加…', body: '社区周末市集开始招募摊主：手作、旧书、绿植、二手好物均可报名。摊位免费，报名截止周三。', time: '周一', unread: false, emoji: '🏮' },
];
const SCREENS = [
  { id: 'inbox', name: '收件箱', icon: '📥' },
  { id: 'detail', name: '邮件详情', icon: '📧' },
  { id: 'compose', name: '写邮件', icon: '✏️' },
];

const mod: AppModule = {
  mount(container: HTMLElement, ctx: Ctx) {
    let screen = SCREENS.some((s) => s.id === ctx.screen) ? ctx.screen : 'inbox';
    let mails = ctx.storage.get<Mail[]>('mail.items', SEED);
    if (!Array.isArray(mails)) mails = SEED;
    let currentId = ctx.storage.get<string>('mail.current', mails[0]?.id ?? 'm1');
    let query = '';
    let sending = false;
    let disposers: (() => void)[] = [];
    let timers: number[] = [];

    const unread = () => mails.filter((m) => m.unread).length;
    const current = (): Mail | undefined => mails.find((m) => m.id === currentId) ?? mails[0];
    const report = () => ctx.onState({
      app: 'mail', screen, count: mails.length, unread: unread(), current: currentId, sending,
    });
    const persist = () => {
      ctx.storage.set('mail.items', mails);
      ctx.storage.set('mail.current', currentId);
    };
    const countEl = () => h('span', { class: 'badge', testid: 'mail-count' }, String(mails.length));
    const unreadEl = () => h('span', { class: 'badge', testid: 'mail-unread' }, String(unread()));

    function archive(id: string) {
      const mail = mails.find((m) => m.id === id);
      if (!mail) return;
      mails = mails.filter((m) => m.id !== id);
      if (currentId === id) currentId = mails[0]?.id ?? '';
      persist();
      if (screen !== 'inbox') { screen = 'inbox'; ctx.setScreen('inbox'); }
      render('fade'); report();
      ctx.feedback.toast(`📦 已归档「${mail.subject}」`);
      ctx.feedback.vibrate();
      const el = container.querySelector<HTMLElement>('[data-testid="mail-count"]');
      if (el) badgePop(el, ctx.motion.reduced);
    }

    function openMail(id: string) {
      currentId = id;
      const mail = mails.find((m) => m.id === id);
      if (mail) mail.unread = false;
      persist();
      go('detail');
    }

    function inboxBody(): HTMLElement {
      const visible = mails.filter((m) => !query || `${m.from}${m.subject}${m.preview}`.includes(query));
      const search = h('input', {
        class: 'input', type: 'search', placeholder: '🔍 搜索邮件…',
        value: query, testid: 'mail-search', 'aria-label': '搜索邮件',
      }) as HTMLInputElement;
      disposers.push(on(search, 'input', () => {
        query = search.value.trim();
        render('fade');
        const el = container.querySelector<HTMLInputElement>('[data-testid="mail-search"]');
        if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
      }));
      const wrap = h('div', { class: 'col' },
        h('div', { class: 'row' },
          h('strong', {}, '📥 收件箱'),
          h('span', { class: 'muted' }, '共'), countEl(), h('span', { class: 'muted' }, '封 · 未读'), unreadEl(),
          btn('✏️ 写邮件', 'btn btn-primary', () => go('compose'), 'mail-compose')),
        search,
        h('span', { class: 'muted' }, '左滑邮件也可归档（有归档按钮替代）'),
      );
      if (!visible.length) {
        wrap.append(h('div', { class: 'empty' }, mails.length ? '没有匹配的邮件' : '🎉 收件箱已清空'),
          btn('恢复演示邮件', 'btn', () => {
            mails = SEED.map((m) => ({ ...m }));
            currentId = mails[0]?.id ?? '';
            persist(); render('fade'); report();
          }, 'mail-restore'));
      }
      visible.forEach((m, i) => {
        const row = h('article', {
          class: 'list-item row', style: 'touch-action:pan-y;align-items:flex-start',
        },
          h('span', {
            class: 'avatar',
            style: 'background:linear-gradient(135deg,#48cae4,#4361ee)',
          }, m.emoji),
          h('div', { class: 'col', style: 'flex:1;min-width:0' },
            h('div', { class: 'row' },
              h('strong', { style: m.unread ? '' : 'opacity:.75' }, m.from),
              m.unread ? h('span', { class: 'badge', 'aria-label': '未读' }, '● 未读') : h('span', {}),
              h('span', { class: 'muted' }, m.time)),
            h('span', { style: m.unread ? 'font-weight:700' : '' }, m.subject),
            h('span', { class: 'muted' }, m.preview)),
          h('div', { class: 'col' },
            btn('打开', 'btn btn-ghost', () => openMail(m.id), i === 0 ? 'mail-open' : undefined),
            btn('📦 归档', 'btn btn-ghost', () => archive(m.id), i === 0 ? 'mail-archive' : undefined)),
        );
        disposers.push(swipe(row, { onLeft: () => archive(m.id) }));
        wrap.append(row);
      });
      return wrap;
    }

    function detailBody(): HTMLElement {
      const m = current();
      if (!m) {
        return h('div', { class: 'col' },
          h('div', { class: 'empty' }, '没有可查看的邮件'),
          btn('← 返回收件箱', 'btn btn-primary', () => go('inbox')));
      }
      return h('div', { class: 'col' },
        h('div', { class: 'row' },
          btn('← 收件箱', 'btn btn-ghost', () => go('inbox'), 'mail-back'),
          h('span', { class: 'muted' }, '共'), countEl(),
          h('span', { class: 'muted' }, '封 · 未读'), unreadEl()),
        h('article', { class: 'card col', testid: 'mail-detail-card' },
          h('h3', { style: 'margin:4px 0' }, m.subject),
          h('div', { class: 'row' },
            h('span', { class: 'avatar', style: 'background:linear-gradient(135deg,#48cae4,#4361ee)' }, m.emoji),
            h('div', { class: 'col' },
              h('strong', {}, m.from),
              h('span', { class: 'muted' }, `${m.time} · 发给 我`))),
          ...m.body.split('\n').filter(Boolean).map((p) =>
            h('p', { style: 'line-height:1.75;margin:5px 0' }, p)),
        ),
        h('div', { class: 'row' },
          btn('↩ 回复', 'btn btn-primary', () => go('compose'), 'mail-reply'),
          btn('📦 归档这封', 'btn', () => archive(m.id), 'mail-archive'),
          btn('标为未读', 'btn btn-ghost', () => {
            m.unread = true; persist(); render('fade'); report();
            ctx.feedback.toast('已标为未读');
          }, 'mail-mark-unread')),
      );
    }

    function composeBody(): HTMLElement {
      const to = h('input', {
        class: 'input', type: 'text', placeholder: '收件人，如：朋友',
        testid: 'mail-to-input', 'aria-label': '收件人',
      }) as HTMLInputElement;
      const subject = h('input', {
        class: 'input', type: 'text', placeholder: '主题',
        testid: 'mail-subject-input', 'aria-label': '主题',
      }) as HTMLInputElement;
      const body = h('textarea', {
        class: 'input', rows: '6', placeholder: '正文…',
        testid: 'mail-body-input', 'aria-label': '正文',
      }) as HTMLTextAreaElement;
      const bar = h('div', {
        class: 'progress-bar', testid: 'mail-send-bar',
        style: 'width:0%;background:linear-gradient(90deg,#48cae4,#4361ee);transition:width .25s',
      });
      const status = h('span', { class: 'muted', testid: 'mail-send-state' }, '未发送');
      const sendBtn = btn('📤 发送', 'btn btn-primary', () => {
        if (sending) return;
        sending = true;
        sendBtn.disabled = true;
        status.textContent = '发送中… 0%';
        report();
        let pct = 0;
        const step = () => {
          pct = Math.min(100, pct + 20);
          bar.style.width = `${pct}%`;
          status.textContent = pct >= 100 ? '✅ 发送成功' : `发送中… ${pct}%`;
          if (pct < 100) {
            timers.push(window.setTimeout(step, ctx.motion.reduced ? 30 : 180));
          } else {
            sending = false;
            const sent: Mail = {
              id: `m${Date.now()}`,
              from: '我',
              subject: subject.value.trim() || '（无主题）',
              preview: body.value.trim().slice(0, 30) || '…',
              body: body.value,
              time: '刚刚', unread: false, emoji: '📤',
            };
            mails = [sent, ...mails];
            currentId = sent.id;
            persist(); report();
            ctx.feedback.toast('✅ 邮件已发送（演示，已存入收件箱顶部）');
            ctx.feedback.sound();
            timers.push(window.setTimeout(() => go('inbox'), 650));
          }
        };
        timers.push(window.setTimeout(step, 60));
      }, 'mail-send');
      return h('div', { class: 'col' },
        h('div', { class: 'card col' },
          h('label', { class: 'muted' }, '收件人'), to,
          h('label', { class: 'muted' }, '主题'), subject,
          h('label', { class: 'muted' }, '正文'), body,
          h('div', { class: 'progress' }, bar),
          h('div', { class: 'row' }, sendBtn, status,
            btn('取消', 'btn btn-ghost', () => go('inbox'))),
          h('div', { class: 'row' },
            h('span', { class: 'muted' }, '收件箱共'), countEl(),
            h('span', { class: 'muted' }, '封 · 未读'), unreadEl()),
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
      const body = screen === 'detail' ? detailBody() : screen === 'compose' ? composeBody() : inboxBody();
      const bodyWrap = h('div', { class: 'scr-body' }, body);
      const tabbar = h('nav', { class: 'tabbar', 'aria-label': '邮件导航' },
        ...SCREENS.map((s) => {
          const t = btn(`${s.icon} ${s.name}`, 'tab', () => go(s.id), `mail-tab-${s.id}`);
          if (s.id === screen) { t.setAttribute('aria-selected', 'true'); t.style.fontWeight = '700'; }
          else t.style.opacity = '.55';
          return t;
        }));
      container.append(h('div', { class: 'scr' },
        h('header', { class: 'scr-head' },
          h('h2', { class: 'scr-title' }, `✉️ 邮件 · ${meta.name}`),
          h('span', { class: 'badge' }, `未读 ${unread()}`)),
        bodyWrap, tabbar));
      flipIn(bodyWrap, dir, ctx.motion.reduced, ctx.motion.speed);
    }

    render();
    report();
    return () => {
      timers.forEach((t) => clearTimeout(t)); timers = [];
      disposers.forEach((d) => d()); disposers = [];
      container.replaceChildren();
    };
  },
};
export default mod;
