import { h, btn, on } from '../../lib/dom';
import type { AppModule, Ctx } from '../../lib/types';
import { badgePop, flipIn, sheet } from '../../motion/ui';
import { longPress, swipe } from '../../motion/gestures';

interface Photo { id: string; name: string; emoji: string; grad: string }
const PHOTOS: Photo[] = [
  { id: 'p1', name: '海边日落', emoji: '🌅', grad: 'linear-gradient(135deg,#ff9f68,#ef476f)' },
  { id: 'p2', name: '山间云海', emoji: '⛰️', grad: 'linear-gradient(135deg,#90e0ef,#4361ee)' },
  { id: 'p3', name: '城市夜景', emoji: '🌃', grad: 'linear-gradient(135deg,#7209b7,#3a0ca3)' },
  { id: 'p4', name: '樱花小径', emoji: '🌸', grad: 'linear-gradient(135deg,#ffc8dd,#ff8fab)' },
  { id: 'p5', name: '森林晨雾', emoji: '🌲', grad: 'linear-gradient(135deg,#06d6a0,#118ab2)' },
  { id: 'p6', name: '沙漠星空', emoji: '🏜️', grad: 'linear-gradient(135deg,#ffd166,#f77f00)' },
  { id: 'p7', name: '湖面倒影', emoji: '🛶', grad: 'linear-gradient(135deg,#4cc9f0,#7209b7)' },
  { id: 'p8', name: '秋日枫叶', emoji: '🍁', grad: 'linear-gradient(135deg,#ef476f,#ffd166)' },
  { id: 'p9', name: '雪山之巅', emoji: '🏔️', grad: 'linear-gradient(135deg,#caf0f8,#90e0ef)' },
];
const SCREENS = [
  { id: 'grid', name: '网格', icon: '🖼️' },
  { id: 'viewer', name: '大图浏览', icon: '🔍' },
  { id: 'select', name: '多选', icon: '☑️' },
];

const mod: AppModule = {
  mount(container: HTMLElement, ctx: Ctx) {
    let screen = SCREENS.some((s) => s.id === ctx.screen) ? ctx.screen : 'grid';
    let index = Math.min(PHOTOS.length - 1, Math.max(0, ctx.storage.get<number>('gallery.index', 0)));
    let favs = new Set<string>(ctx.storage.get<string[]>('gallery.favs', []));
    let selected = new Set<string>();
    let multi = screen === 'select';
    let cols = ctx.storage.get<number>('gallery.cols', 3);
    let disposers: (() => void)[] = [];

    const photo = (): Photo => PHOTOS[index] ?? PHOTOS[0]!;
    const report = () => ctx.onState({
      app: 'gallery', screen, index, photo: photo().id,
      selected: selected.size, fav: favs.has(photo().id), favCount: favs.size, cols, multi,
    });
    const persist = () => {
      ctx.storage.set('gallery.index', index);
      ctx.storage.set('gallery.favs', [...favs]);
      ctx.storage.set('gallery.cols', cols);
    };
    const selectedCountEl = () =>
      h('span', { class: 'badge', testid: 'gallery-selected-count' }, String(selected.size));

    function toggleSelect(id: string) {
      if (selected.has(id)) selected.delete(id); else selected.add(id);
      ctx.feedback.vibrate();
      render('fade'); report();
      const el = container.querySelector<HTMLElement>('[data-testid="gallery-selected-count"]');
      if (el) badgePop(el, ctx.motion.reduced);
    }

    function enterMulti(id?: string) {
      multi = true;
      if (id) selected.add(id);
      if (screen !== 'select') { screen = 'select'; ctx.setScreen('select'); }
      render('fade'); report();
      ctx.feedback.toast('已进入多选，点照片选择');
    }

    function exitMulti() {
      multi = false;
      selected.clear();
      go('grid');
    }

    function thumb(p: Photo, i: number, big = false): HTMLElement {
      const isSel = selected.has(p.id);
      const el = h('button', {
        class: 'thumb', type: 'button',
        ...(i === 0 ? { testid: 'gallery-item' } : {}),
        'aria-label': `${p.name}${multi ? (isSel ? '，已选中' : '，点按选中') : '，点按查看大图'}`,
        'aria-pressed': String(multi ? isSel : false),
        style: `background:${p.grad};border:none;cursor:pointer;border-radius:14px;` +
          `aspect-ratio:1;display:flex;align-items:center;justify-content:center;position:relative;` +
          `font-size:${big ? 30 : 34}px;width:100%;padding:0;` +
          (isSel ? 'outline:3px solid #c77dff;outline-offset:-3px;transform:scale(.96);' : 'transition:transform .2s;'),
      }, p.emoji);
      if (favs.has(p.id)) {
        el.append(h('span', { style: 'position:absolute;top:4px;right:6px;font-size:15px', 'aria-hidden': 'true' }, '❤️'));
      }
      if (multi) {
        el.append(h('span', {
          style: 'position:absolute;top:4px;left:6px;font-size:15px;background:rgba(0,0,0,.35);color:#fff;border-radius:50%;width:22px;height:22px;display:flex;align-items:center;justify-content:center',
          'aria-hidden': 'true',
        }, isSel ? '✓' : '○'));
      }
      disposers.push(on(el, 'click', () => {
        if (multi) { toggleSelect(p.id); return; }
        index = i; persist(); go('viewer');
      }));
      disposers.push(longPress(el, () => { if (!multi) enterMulti(p.id); }));
      return el;
    }

    function gridLike(selectMode: boolean): HTMLElement {
      const grid = h('div', {
        style: `display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px`,
      });
      PHOTOS.forEach((p, i) => grid.append(thumb(p, i)));
      const wrap = h('div', { class: 'col' },
        h('div', { class: 'row' },
          h('strong', {}, selectMode ? '☑️ 选择照片' : '🖼️ 全部照片'),
          h('span', { class: 'muted' }, `已选`),
          selectedCountEl(),
          h('span', { class: 'muted' }, '张')),
        h('div', { class: 'row' },
          selectMode
            ? btn('完成', 'btn btn-primary', exitMulti, 'gallery-multi-done')
            : btn('☑️ 多选', 'btn btn-primary', () => enterMulti(), 'gallery-multi'),
          btn('⊖ 缩小', 'btn', () => {
            cols = Math.min(4, cols + 1); persist(); render('fade'); report();
          }, 'gallery-zoom-out'),
          btn('⊕ 放大', 'btn', () => {
            cols = Math.max(2, cols - 1); persist(); render('fade'); report();
          }, 'gallery-zoom-in'),
          h('span', { class: 'chip' }, `${cols} 列`)),
        grid,
        h('span', { class: 'muted' }, '长按照片也可进入多选；点照片看大图'),
      );
      if (selectMode) {
        wrap.append(h('div', { class: 'row' },
          btn('全选', 'btn', () => {
            selected = new Set(PHOTOS.map((p) => p.id)); render('fade'); report();
          }, 'gallery-select-all'),
          btn('分享所选', 'btn btn-primary', () => shareSheet(`${selected.size} 张照片`), 'gallery-share-selected'),
          btn('取消选择', 'btn btn-ghost', () => {
            selected.clear(); render('fade'); report();
          })));
      }
      return wrap;
    }

    function shareSheet(what: string) {
      const body = h('div', { class: 'col' },
        h('p', {}, `分享${what}（演示，不联网）`),
        h('div', { class: 'row' },
          btn('复制链接', 'btn btn-primary', () => { ctx.feedback.toast('链接已复制（演示）'); closeSheet(); }),
          btn('关闭', 'btn btn-ghost', () => closeSheet())));
      const closeSheet = sheet(container, '分享', body, ctx.motion.reduced, ctx.motion.speed);
      disposers.push(closeSheet);
    }

    function move(delta: number) {
      index = ((index + delta) % PHOTOS.length + PHOTOS.length) % PHOTOS.length;
      persist(); render('slide'); report();
    }

    function viewerBody(): HTMLElement {
      const p = photo();
      const isFav = favs.has(p.id);
      const big = h('div', {
        testid: 'gallery-viewer-photo',
        role: 'img', 'aria-label': p.name, tabindex: '0',
        style: `background:${p.grad};height:320px;border-radius:20px;display:flex;align-items:center;justify-content:center;font-size:110px;touch-action:pan-y;position:relative`,
      }, p.emoji,
        h('span', {
          style: 'position:absolute;bottom:12px;left:14px;color:#fff;font-size:17px;font-weight:700;text-shadow:0 1px 6px rgba(0,0,0,.45)',
        }, p.name));
      disposers.push(swipe(big, { onLeft: () => move(1), onRight: () => move(-1) }));
      disposers.push(on(big, 'keydown', ((e: KeyboardEvent) => {
        if (e.key === 'ArrowRight') move(1);
        if (e.key === 'ArrowLeft') move(-1);
      }) as EventListener));
      const heart = btn(isFav ? '❤️ 已收藏' : '🤍 收藏', 'btn', () => {
        if (favs.has(p.id)) favs.delete(p.id); else favs.add(p.id);
        persist(); ctx.feedback.sound();
        render('fade'); report();
        const el = container.querySelector<HTMLElement>('[data-testid="gallery-fav"]');
        if (el && !ctx.motion.reduced) {
          el.animate(
            [{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }],
            { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' });
        }
      }, 'gallery-fav');
      const strip = h('div', { class: 'row', style: 'overflow-x:auto;padding:4px 2px' },
        ...PHOTOS.map((q, i) => {
          const t = btn(q.emoji, 'btn btn-ghost', () => { index = i; persist(); render('fade'); report(); });
          t.style.cssText = `background:${q.grad};min-width:48px;height:48px;font-size:20px;` +
            (i === index ? 'outline:3px solid #c77dff;' : '');
          t.setAttribute('aria-label', q.name);
          return t;
        }));
      return h('div', { class: 'col' },
        h('div', { class: 'row' },
          btn('← 网格', 'btn btn-ghost', () => go('grid'), 'gallery-back'),
          h('span', { class: 'badge', testid: 'gallery-index' }, `${index + 1} / ${PHOTOS.length}`),
          h('span', { class: 'muted' }, '已选'), selectedCountEl()),
        big,
        h('div', { class: 'row' },
          btn('‹ 上一张', 'btn', () => move(-1), 'gallery-prev'),
          heart,
          btn('分享', 'btn', () => shareSheet(`「${p.name}」`), 'gallery-share'),
          btn('下一张 ›', 'btn btn-primary', () => move(1), 'gallery-next')),
        strip,
        h('span', { class: 'muted' }, '左右滑动大图或用按钮/方向键切换'),
      );
    }

    function go(id: string) {
      multi = id === 'select';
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
      const body = screen === 'viewer' ? viewerBody() : gridLike(screen === 'select');
      const bodyWrap = h('div', { class: 'scr-body' }, body);
      const tabbar = h('nav', { class: 'tabbar', 'aria-label': '相册导航' },
        ...SCREENS.map((s) => {
          const t = btn(`${s.icon} ${s.name}`, 'tab', () => go(s.id), `gallery-tab-${s.id}`);
          if (s.id === screen) { t.setAttribute('aria-selected', 'true'); t.style.fontWeight = '700'; }
          else t.style.opacity = '.55';
          return t;
        }));
      container.append(h('div', { class: 'scr' },
        h('header', { class: 'scr-head' },
          h('h2', { class: 'scr-title' }, `🖼️ 相册 · ${meta.name}`),
          h('span', { class: 'badge' }, `❤️ ${favs.size}`)),
        bodyWrap, tabbar));
      flipIn(bodyWrap, dir, ctx.motion.reduced, ctx.motion.speed);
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
