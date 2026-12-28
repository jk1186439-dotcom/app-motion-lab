import { btn, h } from '../../lib/dom';
import type { AppModule, Ctx } from '../../lib/types';
import { badgePop, flipIn, sheet, skeleton } from '../../motion/ui';
import { pullRefresh } from '../../motion/gestures';

interface Post {
  id: string; author: string; emoji: string; grad: string; text: string;
  likes: number; comments: string[]; time: string;
}
const POSTS: Post[] = [
  { id: 'p1', author: '小满', emoji: '🌅', grad: 'linear-gradient(135deg,#ff9f68,#ff7aa2)', text: '清晨的海边，风里都是咸咸的味道。今天也要元气满满！', likes: 128, comments: ['太美了！', '这是哪里呀？'], time: '2 小时前' },
  { id: 'p2', author: '阿哲', emoji: '🏔️', grad: 'linear-gradient(135deg,#4cc9f0,#6d8dff)', text: '爬到山顶才发现，云海比想象中还要壮观。', likes: 86, comments: ['下次带我一个'], time: '5 小时前' },
  { id: 'p3', author: '团子', emoji: '🍰', grad: 'linear-gradient(135deg,#ffd166,#ff9f68)', text: '第一次做草莓蛋糕，卖相一般但味道绝了。', likes: 203, comments: ['求配方！', '看着就好吃', '手艺人'], time: '昨天' },
  { id: 'p4', author: '老白', emoji: '🌿', grad: 'linear-gradient(135deg,#3ddc97,#06b6d4)', text: '阳台的薄荷长疯了，摘一把泡水喝。', likes: 45, comments: [], time: '昨天' },
];
const STORIES: [string, string, string][] = [
  ['小满', '🌅', 'linear-gradient(135deg,#ff9f68,#ff7aa2)'],
  ['阿哲', '🏔️', 'linear-gradient(135deg,#4cc9f0,#6d8dff)'],
  ['团子', '🍰', 'linear-gradient(135deg,#ffd166,#ff9f68)'],
  ['老白', '🌿', 'linear-gradient(135deg,#3ddc97,#06b6d4)'],
  ['小鱼', '🐠', 'linear-gradient(135deg,#b388ff,#ff7aa2)'],
];
const SCREENS = ['home', 'detail', 'profile'];

function strArr(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}
function numRec(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (typeof v === 'object' && v !== null) {
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (typeof val === 'number') out[k] = val;
    }
  }
  return out;
}
function strRecArr(v: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (typeof v === 'object' && v !== null) {
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) out[k] = strArr(val);
  }
  return out;
}

const mod: AppModule = {
  mount(container, ctx: Ctx) {
    let screen = SCREENS.includes(ctx.screen) ? ctx.screen : 'home';
    let selectedId = ctx.storage.get<string>('selectedId', 'p1');
    if (!POSTS.some((p) => p.id === selectedId)) selectedId = 'p1';
    const liked = new Set(strArr(ctx.storage.get<unknown>('liked', [])));
    const likeDelta = numRec(ctx.storage.get<unknown>('likeDelta', {}));
    const myComments = strRecArr(ctx.storage.get<unknown>('myComments', {}));
    const following = new Set(strArr(ctx.storage.get<unknown>('following', [])));
    let refreshCount = 0;
    let destroyed = false;
    const timers = new Set<number>();
    const intervals = new Set<number>();
    let disposers: (() => void)[] = [];
    const root = h('div');
    container.replaceChildren(root);

    const later = (fn: () => void, ms: number) => {
      const t = window.setTimeout(() => { timers.delete(t); if (!destroyed) fn(); }, ms);
      timers.add(t);
    };
    const post = (id: string) => POSTS.find((p) => p.id === id) ?? (POSTS[0] as Post);
    const likeCount = (p: Post) => p.likes + (likeDelta[p.id] ?? 0);
    const commentsOf = (p: Post) => [...p.comments, ...(myComments[p.id] ?? [])];
    const persist = () => {
      ctx.storage.set('liked', [...liked]);
      ctx.storage.set('likeDelta', likeDelta);
      ctx.storage.set('myComments', myComments);
      ctx.storage.set('following', [...following]);
      ctx.storage.set('selectedId', selectedId);
    };
    const report = () => ctx.onState({
      app: 'feed', screen, selectedId, likedCount: liked.size,
      firstLikeCount: likeCount(POSTS[0] as Post), refreshCount,
      commentCount: commentsOf(post(selectedId)).length,
    });
    const nav = (id: string) => { screen = id; ctx.setScreen(id); render(); };

    function tabbar(): HTMLElement {
      const items: [string, string][] = [['home', '📰 动态'], ['detail', '🔍 详情'], ['profile', '👤 主页']];
      return h('nav', { class: 'tabbar', 'aria-label': '动态导航' },
        ...items.map(([id, label]) => {
          const b = btn(label, 'tab', () => nav(id), `feed-tab-${id}`);
          if (screen === id) { b.setAttribute('aria-current', 'page'); b.style.fontWeight = '700'; }
          return b;
        }));
    }

    function toggleLike(p: Post, heartEl?: HTMLElement, countEl?: HTMLElement): void {
      if (liked.has(p.id)) {
        liked.delete(p.id);
        likeDelta[p.id] = (likeDelta[p.id] ?? 0) - 1;
      } else {
        liked.add(p.id);
        likeDelta[p.id] = (likeDelta[p.id] ?? 0) + 1;
        ctx.feedback.sound(); ctx.feedback.vibrate();
        if (heartEl && !ctx.motion.reduced) {
          heartEl.animate(
            [{ transform: 'scale(1)' }, { transform: 'scale(1.6) rotate(-8deg)' }, { transform: 'scale(1)' }],
            { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' },
          );
        }
      }
      persist();
      if (heartEl) heartEl.textContent = liked.has(p.id) ? '❤️' : '🤍';
      if (countEl) { countEl.textContent = String(likeCount(p)); badgePop(countEl, ctx.motion.reduced); }
      report();
    }

    function openComments(p: Post): void {
      let close: () => void = () => undefined;
      const list = h('div', { class: 'col' });
      const draw = () => {
        list.replaceChildren(...commentsOf(p).map((c) =>
          h('div', { class: 'list-item row' }, h('span', { class: 'avatar' }, '💬'), h('span', {}, c))));
        if (!commentsOf(p).length) list.append(h('div', { class: 'empty' }, '还没有评论，来抢沙发'));
      };
      const input = h('input', { class: 'input', type: 'text', placeholder: '写下你的评论…', 'aria-label': '评论输入' }) as HTMLInputElement;
      input.style.flex = '1';
      const send = () => {
        const v = input.value.trim();
        if (!v) return;
        (myComments[p.id] ??= []).push(v);
        input.value = '';
        persist(); draw(); report(); ctx.feedback.toast('评论已发布');
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
      draw();
      const body = h('div', { class: 'col' }, list, h('div', { class: 'row' }, input, btn('发布', 'btn btn-primary', send)));
      close = sheet(container, `评论 · ${commentsOf(p).length}`, body, ctx.motion.reduced, ctx.motion.speed);
      disposers.push(close);
      void close;
    }

    function openShare(p: Post): void {
      let close: () => void = () => undefined;
      const opts: [string, string][] = [['🔗', '复制链接'], ['💬', '转发给好友'], ['⭐', '收藏'], ['🚩', '举报']];
      const body = h('div', { class: 'grid2' }, ...opts.map(([icon, label]) =>
        btn(`${icon} ${label}`, 'btn', () => {
          if (label === '复制链接') void navigator.clipboard?.writeText(`https://example.invalid/feed/${p.id}`).catch(() => undefined);
          ctx.feedback.toast(label === '复制链接' ? '链接已复制' : `已${label}`);
          close();
        })));
      close = sheet(container, '分享这条动态', body, ctx.motion.reduced, ctx.motion.speed);
      disposers.push(close);
    }

    function openStory(name: string, emoji: string, grad: string): void {
      let close: () => void = () => undefined;
      const bar = h('div', { class: 'progress-bar' });
      bar.style.width = '0%';
      const stage = h('div', { class: 'card col' },
        h('div', { class: 'progress' }, bar),
        h('div', {}, emoji), h('strong', {}, `${name} 的故事`));
      stage.style.cssText = `background:${grad};min-height:260px;display:grid;place-items:center;font-size:64px;color:#fff;text-align:center`;
      (stage.children[1] as HTMLElement).style.fontSize = '72px';
      (stage.children[2] as HTMLElement).style.fontSize = '18px';
      const body = h('div', { class: 'col' }, stage, btn('关闭', 'btn', () => close()));
      close = sheet(container, '故事', body, ctx.motion.reduced, ctx.motion.speed);
      disposers.push(close);
      let pct = 0;
      const iv = window.setInterval(() => {
        pct += 4;
        bar.style.width = `${Math.min(100, pct)}%`;
        if (pct >= 100) { clearInterval(iv); intervals.delete(iv); close(); }
      }, 120);
      intervals.add(iv);
      disposers.push(() => { clearInterval(iv); intervals.delete(iv); });
    }

    function postCard(p: Post, isFirst: boolean): HTMLElement {
      const heart = h('span', {}, liked.has(p.id) ? '❤️' : '🤍');
      const count = h('span', isFirst ? { testid: 'feed-like-count' } : {}, String(likeCount(p)));
      const likeBtn = h('button', {
        class: 'btn btn-ghost', type: 'button', 'aria-label': `点赞，当前 ${likeCount(p)}`,
        ...(isFirst ? { testid: 'feed-like' } : {}),
      }, heart, count) as HTMLButtonElement;
      likeBtn.addEventListener('click', () => toggleLike(p, heart, count));
      const thumb = h('div', { class: 'thumb', role: 'img', 'aria-label': `${p.author}的配图` }, p.emoji);
      thumb.style.cssText = `background:${p.grad};min-height:180px;display:grid;place-items:center;font-size:72px;border-radius:16px;cursor:pointer;user-select:none`;
      thumb.addEventListener('dblclick', () => { if (!liked.has(p.id)) toggleLike(p, heart, count); });
      const followBtn = btn(following.has(p.author) ? '已关注' : '关注', 'btn btn-ghost', () => {
        if (following.has(p.author)) following.delete(p.author); else following.add(p.author);
        followBtn.textContent = following.has(p.author) ? '已关注' : '关注';
        persist(); report();
      });
      const textBtn = btn(p.text, 'btn btn-ghost', () => { selectedId = p.id; persist(); nav('detail'); });
      textBtn.style.textAlign = 'left';
      return h('article', { class: 'card col' },
        h('div', { class: 'row' },
          h('span', { class: 'avatar' }, p.emoji),
          h('div', { class: 'col' }, h('strong', {}, p.author), h('span', { class: 'muted' }, p.time)),
          followBtn),
        thumb, textBtn,
        h('div', { class: 'row' },
          likeBtn,
          btn(`💬 ${commentsOf(p).length}`, 'btn btn-ghost', () => openComments(p)),
          btn('↗ 分享', 'btn btn-ghost', () => openShare(p)),
          btn('详情 ›', 'btn btn-ghost', () => { selectedId = p.id; persist(); nav('detail'); }),
        ),
        h('span', { class: 'muted' }, '双击图片也可以点赞'),
      );
    }

    function doRefresh(body: HTMLElement): void {
      body.replaceChildren(skeleton(4));
      later(() => {
        refreshCount++;
        render();
        ctx.feedback.toast('已刷新动态');
        report();
      }, Math.round(650 / Math.max(0.1, ctx.motion.speed)));
    }

    function renderHome(body: HTMLElement): void {
      const stories = h('div', { class: 'row' }, ...STORIES.map(([name, emoji, grad]) => {
        const b = btn(emoji, 'btn btn-ghost', () => openStory(name, emoji, grad));
        b.setAttribute('aria-label', `查看${name}的故事`);
        b.style.cssText = `background:${grad};border-radius:50%;width:56px;height:56px;font-size:26px;flex:none`;
        const wrap = h('div', { class: 'col' }, b, h('span', { class: 'muted' }, name));
        wrap.style.alignItems = 'center';
        return wrap;
      }));
      stories.style.overflowX = 'auto';
      body.append(stories, ...POSTS.map((p, i) => postCard(p, i === 0)));
      disposers.push(pullRefresh(body, () => doRefresh(body)));
    }

    function renderDetail(body: HTMLElement): void {
      const p = post(selectedId);
      const heart = h('span', {}, liked.has(p.id) ? '❤️' : '🤍');
      const count = h('span', {}, String(likeCount(p)));
      const likeBtn = h('button', { class: 'btn btn-primary', type: 'button' }, heart, count) as HTMLButtonElement;
      likeBtn.addEventListener('click', () => toggleLike(p, heart, count));
      const thumb = h('div', { class: 'thumb' }, p.emoji);
      thumb.style.cssText = `background:${p.grad};min-height:260px;display:grid;place-items:center;font-size:96px;border-radius:16px`;
      body.append(
        h('div', { class: 'card col' },
          h('div', { class: 'row' }, h('span', { class: 'avatar' }, p.emoji),
            h('div', { class: 'col' }, h('strong', {}, p.author), h('span', { class: 'muted' }, p.time))),
          thumb, h('p', {}, p.text),
          h('div', { class: 'row' }, likeBtn,
            btn('💬 评论', 'btn', () => openComments(p)),
            btn('↗ 分享', 'btn', () => openShare(p)))),
        h('strong', {}, `全部评论 · ${commentsOf(p).length}`),
        ...(commentsOf(p).length
          ? commentsOf(p).map((c) => h('div', { class: 'list-item row' }, h('span', { class: 'avatar' }, '💬'), h('span', {}, c)))
          : [h('div', { class: 'empty' }, '还没有评论')]),
        btn('‹ 返回动态', 'btn btn-ghost', () => nav('home')),
      );
    }

    function renderProfile(body: HTMLElement): void {
      const totalLikes = POSTS.reduce((s, p) => s + likeCount(p), 0);
      const avatarEl = h('div', { class: 'avatar' }, '🦊');
      avatarEl.style.cssText = 'width:76px;height:76px;font-size:38px;background:linear-gradient(135deg,#ff7aa2,#b388ff);display:grid;place-items:center';
      const headCard = h('div', { class: 'card col' }, avatarEl, h('div', { class: 'scr-title' }, '小林'),
        h('span', { class: 'muted' }, '记录生活，分享热爱'));
      headCard.style.alignItems = 'center';
      body.append(
        headCard,
        h('div', { class: 'grid2' },
          h('div', { class: 'card col' }, h('div', { class: 'big-num' }, String(liked.size)), h('span', { class: 'muted' }, '我点赞的')),
          h('div', { class: 'card col' }, h('div', { class: 'big-num' }, String(totalLikes)), h('span', { class: 'muted' }, '动态总赞')),
          h('div', { class: 'card col' }, h('div', { class: 'big-num' }, String(following.size)), h('span', { class: 'muted' }, '关注中')),
          h('div', { class: 'card col' }, h('div', { class: 'big-num' }, String(refreshCount)), h('span', { class: 'muted' }, '刷新次数')),
        ),
        h('strong', {}, '我的动态'),
        h('div', { class: 'grid2' }, ...POSTS.map((p) => {
          const t = btn(p.emoji, 'btn', () => { selectedId = p.id; persist(); nav('detail'); });
          t.style.cssText = `background:${p.grad};min-height:110px;font-size:48px;border-radius:16px`;
          t.setAttribute('aria-label', `打开动态：${p.text}`);
          return t;
        })),
      );
    }

    function render(): void {
      disposers.splice(0).forEach((f) => f());
      const body = h('div', { class: 'scr-body col' });
      const title = screen === 'home' ? '📰 动态' : screen === 'detail' ? '动态详情' : '👤 我的主页';
      const actions: HTMLElement[] = [];
      if (screen === 'home') actions.push(btn('⟳ 刷新', 'btn btn-ghost', () => doRefresh(body), 'feed-refresh'));
      if (screen !== 'home') actions.push(btn('‹ 返回', 'btn btn-ghost', () => nav('home')));
      root.replaceChildren(h('div', { class: 'scr' },
        h('div', { class: 'scr-head' }, h('div', { class: 'scr-title' }, title), h('div', { class: 'row' }, ...actions)),
        body, tabbar()));
      if (screen === 'home') renderHome(body);
      else if (screen === 'detail') renderDetail(body);
      else renderProfile(body);
      flipIn(body, 'fade', ctx.motion.reduced, ctx.motion.speed);
      root.querySelectorAll('.row').forEach((r) => { (r as HTMLElement).style.flexWrap = 'wrap'; });
      report();
    }

    render();
    return () => {
      destroyed = true;
      timers.forEach((t) => clearTimeout(t));
      intervals.forEach((t) => clearInterval(t));
      timers.clear(); intervals.clear();
      disposers.splice(0).forEach((f) => f());
      container.replaceChildren();
    };
  },
};
export default mod;
