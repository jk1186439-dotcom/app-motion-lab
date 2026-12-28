import { h, btn, on } from '../../lib/dom';
import type { AppModule, Ctx, Theme } from '../../lib/types';
import { flipIn, sheet } from '../../motion/ui';

const SCREENS = [
  { id: 'list', name: '设置列表', icon: '⚙️' },
  { id: 'theme', name: '主题页', icon: '🎨' },
  { id: 'about', name: '关于', icon: 'ℹ️' },
];

interface SettingDef { key: string; icon: string; name: string; desc: string; def: boolean }
const SETTINGS: SettingDef[] = [
  { key: 'notify', icon: '🔔', name: '通知提醒', desc: '新消息与日程提醒', def: true },
  { key: 'sound', icon: '🔊', name: '音效', desc: '点击与完成时的提示音', def: true },
  { key: 'vibrate', icon: '📳', name: '震动反馈', desc: '操作成功时轻震一下', def: false },
  { key: 'reduced', icon: '🐢', name: '减少动态效果', desc: '减弱动画，护眼省电', def: false },
  { key: 'autoplay', icon: '▶️', name: '自动播放视频', desc: '信息流中自动播放', def: false },
  { key: 'sync', icon: '☁️', name: '云同步', desc: '多设备同步设置与收藏', def: true },
];

const mod: AppModule = {
  mount(container: HTMLElement, ctx: Ctx) {
    let screen = SCREENS.some((s) => s.id === ctx.screen) ? ctx.screen : 'list';
    const values: Record<string, boolean> = {};
    for (const s of SETTINGS) {
      values[s.key] = ctx.storage.get<boolean>(`settings.${s.key}`, s.def);
    }
    let theme = ctx.storage.get<Theme>('settings.theme', 'light');
    let disposers: (() => void)[] = [];
    let timers: number[] = [];

    const report = () => ctx.onState({
      app: 'settings', screen, theme,
      notify: values['notify'], sound: values['sound'], reduced: values['reduced'],
      values: { ...values },
    });

    function toggle(def: SettingDef, first: boolean): HTMLElement {
      const onState = values[def.key] ?? def.def;
      const stateEl = h('span', {
        class: 'badge',
        ...(first ? { testid: 'set-state' } : {}),
      }, onState ? '已开启' : '已关闭');
      const sw = h('button', {
        class: 'switch', type: 'button', role: 'switch',
        'aria-checked': String(onState),
        'aria-label': def.name,
        ...(first ? { testid: 'set-toggle' } : { testid: `set-toggle-${def.key}` }),
        style: 'cursor:pointer;flex:none;width:52px;height:30px;min-width:52px;border-radius:999px;position:relative;padding:0',
      }) as HTMLButtonElement;
      const knob = h('span', {
        'aria-hidden': 'true',
        style: 'position:absolute;top:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.3);transition:left .3s cubic-bezier(.34,1.56,.64,1);' +
          (onState ? 'left:25px' : 'left:3px'),
      });
      sw.append(knob);
      if (onState) sw.classList.add('on');
      sw.setAttribute('data-on', String(onState));
      disposers.push(on(sw, 'click', () => {
        const next = !(values[def.key] ?? def.def);
        values[def.key] = next;
        ctx.storage.set(`settings.${def.key}`, next);
        sw.setAttribute('aria-checked', String(next));
        sw.setAttribute('data-on', String(next));
        sw.classList.toggle('on', next);
        knob.style.left = next ? '25px' : '3px';
        stateEl.textContent = next ? '已开启' : '已关闭';
        if (!ctx.motion.reduced) {
          sw.animate(
            [{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }],
            { duration: 360, easing: 'cubic-bezier(.34,1.56,.64,1)' });
        }
        if (def.key === 'sound' && next) ctx.feedback.sound();
        if (def.key === 'vibrate' && next) ctx.feedback.vibrate();
        ctx.feedback.toast(`${def.icon} ${def.name}已${next ? '开启' : '关闭'}`);
        report();
      }));
      return h('div', { class: 'list-item row' },
        h('span', { class: 'avatar', style: 'background:linear-gradient(135deg,#adb5bd,#6c757d)' }, def.icon),
        h('div', { class: 'col', style: 'flex:1' },
          h('strong', {}, def.name),
          h('span', { class: 'muted' }, def.desc)),
        stateEl, sw);
    }

    function stagger(wrap: HTMLElement) {
      if (ctx.motion.reduced) return;
      [...wrap.children].forEach((child, i) => {
        (child as HTMLElement).animate(
          [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
          { duration: 420, delay: i * 70, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' });
      });
    }

    function listBody(): HTMLElement {
      const wrap = h('div', { class: 'col' },
        h('div', { class: 'card row' },
          h('span', { class: 'avatar', style: 'background:linear-gradient(135deg,#6d8dff,#b388ff);font-size:22px' }, '🧑‍🎨'),
          h('div', { class: 'col', style: 'flex:1' },
            h('strong', {}, '演示用户'),
            h('span', { class: 'muted' }, '本地演示账号 · 无需登录')),
          h('span', { class: 'badge' }, 'Pro')),
      );
      SETTINGS.forEach((s, i) => wrap.append(toggle(s, i === 0)));
      wrap.append(
        btn('🎨 外观与主题 →', 'btn btn-primary', () => go('theme'), 'set-open-theme'),
        btn('ℹ️ 关于本应用', 'btn', () => go('about'), 'set-open-about'),
      );
      requestAnimationFrame(() => stagger(wrap));
      return wrap;
    }

    function applyTheme(t: Theme) {
      theme = t;
      ctx.storage.set('settings.theme', t);
      ctx.setTheme(t);
      ctx.feedback.sound();
      ctx.feedback.toast(`🎨 已切换为${t === 'dark' ? '深色' : t === 'glass' ? '液态玻璃' : '浅色'}主题`);
      render('fade');
      report();
    }

    function themeBody(): HTMLElement {
      const options: { id: Theme; name: string; emoji: string; grad: string; desc: string }[] = [
        { id: 'light', name: '浅色', emoji: '☀️', grad: 'linear-gradient(135deg,#ffffff,#caf0f8)', desc: '明亮清爽，默认推荐' },
        { id: 'dark', name: '深色', emoji: '🌙', grad: 'linear-gradient(135deg,#212529,#4361ee)', desc: '夜间护眼，沉浸专注' },
        { id: 'glass', name: '液态玻璃', emoji: '🫧', grad: 'linear-gradient(135deg,#c77dff,#4cc9f0)', desc: '半透明毛玻璃质感' },
      ];
      const wrap = h('div', { class: 'col' },
        h('div', { class: 'row' },
          h('strong', {}, '🎨 选择主题（立即生效）'),
          h('span', { class: 'badge', testid: 'set-theme-state' }, theme)));
      for (const o of options) {
        wrap.append(h('div', { class: 'card col' },
          h('div', {
            class: 'thumb',
            style: `background:${o.grad};height:84px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:38px`,
            'aria-hidden': 'true',
          }, o.emoji),
          h('div', { class: 'row' },
            h('div', { class: 'col', style: 'flex:1' },
              h('strong', {}, o.name),
              h('span', { class: 'muted' }, o.desc)),
            theme === o.id ? h('span', { class: 'badge' }, '使用中') : h('span', {}),
            btn(`使用${o.name}`, theme === o.id ? 'btn' : 'btn btn-primary',
              () => applyTheme(o.id), `set-theme-${o.id}`)),
        ));
      }
      requestAnimationFrame(() => stagger(wrap));
      return wrap;
    }

    function aboutSheet() {
      const body = h('div', { class: 'col' },
        h('div', { style: 'font-size:44px;text-align:center' }, '🧪'),
        h('p', { style: 'text-align:center;margin:0' }, h('strong', {}, 'AppMotion Lab')),
        h('p', { class: 'muted', style: 'text-align:center;margin:0' }, '版本 1.0.0 · 演示构建'),
        h('p', { class: 'muted' }, '一个收集 App 交互动效的实验室：手势、转场、粒子与微交互，全部本地运行，无外部资源。'),
        btn('知道了', 'btn btn-primary', () => closeSheet(), 'set-about-close'));
      const closeSheet = sheet(container, '关于', body, ctx.motion.reduced, ctx.motion.speed);
      disposers.push(closeSheet);
    }

    function aboutBody(): HTMLElement {
      const wrap = h('div', { class: 'col' },
        h('div', { class: 'card col', style: 'align-items:center;text-align:center' },
          h('div', { style: 'font-size:56px' }, '🧪'),
          h('strong', { style: 'font-size:20px' }, 'AppMotion Lab'),
          h('span', { class: 'muted' }, '版本 1.0.0（演示）'),
          h('span', { class: 'chip' }, '16 个 App 模块')),
        h('div', { class: 'list-item row' },
          h('span', {}, '📦'), h('span', { style: 'flex:1' }, '构建'), h('span', { class: 'muted' }, '本地演示')),
        h('div', { class: 'list-item row' },
          h('span', {}, '🔒'), h('span', { style: 'flex:1' }, '隐私'), h('span', { class: 'muted' }, '数据只存本地')),
        btn('查看关于弹窗', 'btn btn-primary', aboutSheet, 'set-about-sheet'),
        btn('检查更新', 'btn', () => {
          ctx.feedback.toast('正在检查…');
          timers.push(window.setTimeout(() => ctx.feedback.toast('✅ 已是最新版本'), 600));
        }, 'set-check-update'),
      );
      requestAnimationFrame(() => stagger(wrap));
      return wrap;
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
      const body = screen === 'theme' ? themeBody() : screen === 'about' ? aboutBody() : listBody();
      const bodyWrap = h('div', { class: 'scr-body' }, body);
      const tabbar = h('nav', { class: 'tabbar', 'aria-label': '设置导航' },
        ...SCREENS.map((s) => {
          const t = btn(`${s.icon} ${s.name}`, 'tab', () => go(s.id), `set-tab-${s.id}`);
          if (s.id === screen) { t.setAttribute('aria-selected', 'true'); t.style.fontWeight = '700'; }
          else t.style.opacity = '.55';
          return t;
        }));
      container.append(h('div', { class: 'scr' },
        h('header', { class: 'scr-head' },
          h('h2', { class: 'scr-title' }, `⚙️ 设置 · ${meta.name}`),
          h('span', { class: 'badge' }, theme)),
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
