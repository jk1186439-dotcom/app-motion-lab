import { btn, h } from '../../lib/dom';
import type { AppModule, Ctx } from '../../lib/types';
import { badgePop, flipIn, sheet } from '../../motion/ui';
import { swipe } from '../../motion/gestures';

interface Video { id: string; title: string; author: string; emoji: string; grad: string; likes: number; comments: string[] }
const VIDEOS: Video[] = [
  { id: 'v1', title: '海边日落延时摄影', author: '小满', emoji: '🌅', grad: 'linear-gradient(160deg,#ff9f68,#ff7aa2 55%,#b388ff)', likes: 3200, comments: ['太治愈了', '求原图做壁纸'] },
  { id: 'v2', title: '猫咪的迷惑行为大赏', author: '团子', emoji: '🐱', grad: 'linear-gradient(160deg,#ffd166,#ff9f68 55%,#ff7aa2)', likes: 9800, comments: ['哈哈哈哈', '我家猫也这样', '已转发'] },
  { id: 'v3', title: '三分钟学会手冲咖啡', author: '老白', emoji: '☕', grad: 'linear-gradient(160deg,#3ddc97,#06b6d4 55%,#6d8dff)', likes: 1500, comments: ['学到了'] },
  { id: 'v4', title: '城市夜跑第一视角', author: '阿哲', emoji: '🏃', grad: 'linear-gradient(160deg,#4cc9f0,#6d8dff 55%,#b388ff)', likes: 2600, comments: ['配速多少？', '夜景绝了'] },
  { id: 'v5', title: '阳台小花园改造记', author: '小鱼', emoji: '🌻', grad: 'linear-gradient(160deg,#06d6a0,#3ddc97 55%,#ffd166)', likes: 870, comments: [] },
];
const SCREENS = ['player', 'comments', 'share'];

function strArr(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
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
    let screen = SCREENS.includes(ctx.screen) ? ctx.screen : 'player';
    let index = ctx.storage.get<number>('index', 0);
    if (!Number.isInteger(index) || index < 0 || index >= VIDEOS.length) index = 0;
    const liked = new Set(strArr(ctx.storage.get<unknown>('liked', [])));
    const myComments = strRecArr(ctx.storage.get<unknown>('myComments', {}));
    let muted = ctx.storage.get<boolean>('muted', false);
    let playing = true;
    let progress = 0;
    let shareCount = ctx.storage.get<number>('shareCount', 0);
    let destroyed = false;
    const intervals = new Set<number>();
    let disposers: (() => void)[] = [];
    const root = h('div');
    container.replaceChildren(root);

    const video = () => VIDEOS[index] ?? (VIDEOS[0] as Video);
    const commentsOf = (v: Video) => [...v.comments, ...(myComments[v.id] ?? [])];
    const likeCount = (v: Video) => v.likes + (liked.has(v.id) ? 1 : 0);
    const persist = () => {
      ctx.storage.set('index', index);
      ctx.storage.set('liked', [...liked]);
      ctx.storage.set('myComments', myComments);
      ctx.storage.set('muted', muted);
      ctx.storage.set('shareCount', shareCount);
    };
    const report = () => ctx.onState({
      app: 'short-video', screen, index, videoId: video().id,
      liked: liked.has(video().id), likedCount: liked.size,
      muted, playing, progress: Math.round(progress), shareCount,
    });
    const nav = (id: string) => { screen = id; ctx.setScreen(id); render(); };
    const go = (delta: number) => {
      index = (index + delta + VIDEOS.length) % VIDEOS.length;
      progress = 0;
      playing = true;
      persist();
      ctx.feedback.sound();
      render();
    };

    function tabbar(): HTMLElement {
      const items: [string, string][] = [['player', '🎬 播放'], ['comments', '💬 评论'], ['share', '↗ 分享']];
      return h('nav', { class: 'tabbar', 'aria-label': '短视频导航' },
        ...items.map(([id, label]) => {
          const b = btn(label, 'tab', () => nav(id), `video-tab-${id}`);
          if (screen === id) { b.setAttribute('aria-current', 'page'); b.style.fontWeight = '700'; }
          return b;
        }));
    }

    function toggleLike(heart?: HTMLElement, count?: HTMLElement): void {
      const v = video();
      if (liked.has(v.id)) liked.delete(v.id);
      else { liked.add(v.id); ctx.feedback.sound(); ctx.feedback.vibrate(); }
      persist();
      if (heart) {
        heart.textContent = liked.has(v.id) ? '❤️' : '🤍';
        if (!ctx.motion.reduced) {
          heart.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.7)' }, { transform: 'scale(1)' }],
            { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' });
        }
      }
      if (count) { count.textContent = String(likeCount(v)); badgePop(count, ctx.motion.reduced); }
      report();
    }

    function renderPlayer(body: HTMLElement): void {
      const v = video();
      const heart = h('span', {}, liked.has(v.id) ? '❤️' : '🤍');
      const likeNum = h('span', {}, String(likeCount(v)));
      const likeBtn = h('button', { class: 'btn', type: 'button', testid: 'video-like', 'aria-label': '点赞' }, heart, likeNum) as HTMLButtonElement;
      likeBtn.addEventListener('click', () => toggleLike(heart, likeNum));
      const muteBtn = btn(muted ? '🔇 已静音' : '🔊 有声', 'btn', () => {
        muted = !muted;
        muteBtn.textContent = muted ? '🔇 已静音' : '🔊 有声';
        persist(); report();
        ctx.feedback.toast(muted ? '已静音' : '已取消静音');
      }, 'video-mute');
      const playBtn = btn(playing ? '⏸ 暂停' : '▶ 播放', 'btn', () => {
        playing = !playing;
        playBtn.textContent = playing ? '⏸ 暂停' : '▶ 播放';
        report();
      }, 'video-play');

      const bar = h('div', { class: 'progress-bar' });
      bar.style.width = `${progress}%`;
      const pct = h('span', { testid: 'video-progress' }, `${Math.round(progress)}%`);
      const bigEmoji = h('div', { 'aria-hidden': 'true' }, v.emoji);
      bigEmoji.style.cssText = 'font-size:110px;line-height:1;text-align:center;filter:drop-shadow(0 12px 24px rgba(0,0,0,.35))';
      if (!ctx.motion.reduced) {
        bigEmoji.animate(
          [{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-14px) scale(1.05)' }, { transform: 'translateY(0) scale(1)' }],
          { duration: 2400, iterations: Infinity, easing: 'ease-in-out' },
        );
      }
      const rail = h('div', { class: 'col' },
        likeBtn,
        btn(`💬 ${commentsOf(v).length}`, 'btn', () => nav('comments')),
        btn('↗ 分享', 'btn', () => nav('share')),
        muteBtn,
      );
      rail.style.cssText = 'position:absolute;right:12px;bottom:96px;align-items:stretch';
      const info = h('div', { class: 'col' },
        h('strong', {}, `@${v.author}`),
        h('span', {}, v.title),
        h('span', { class: 'muted' }, muted ? '🔇 静音播放中' : '🎵 原创音乐 · 轻快节奏'),
      );
      info.style.cssText = 'position:absolute;left:16px;bottom:96px;color:#fff;max-width:65%';
      const card = h('div', {
        class: 'card', tabindex: 0, role: 'region',
        'aria-label': `短视频：${v.title}，上下滑动或用方向键切换`,
      }, bigEmoji, info, rail);
      card.style.cssText = `position:relative;background:${v.grad};min-height:520px;display:grid;place-items:center;border-radius:20px;overflow:hidden;touch-action:pan-x;user-select:none`;
      disposers.push(swipe(card, { onUp: () => go(1), onDown: () => go(-1) }));
      card.addEventListener('dblclick', () => { if (!liked.has(v.id)) toggleLike(heart, likeNum); });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); go(1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); go(-1); }
        else if (e.key === ' ') { e.preventDefault(); playBtn.click(); }
      });

      const indexEl = h('span', { class: 'badge', testid: 'video-index' }, String(index));
      const controls = h('div', { class: 'row' },
        btn('▲ 上一条', 'btn', () => go(-1), 'video-prev'),
        playBtn,
        btn('下一条 ▼', 'btn btn-primary', () => go(1), 'video-next'),
      );
      body.append(
        card,
        h('div', { class: 'row' }, h('span', { class: 'muted' }, '当前索引'), indexEl,
          h('span', { class: 'muted' }, `/ 共 ${VIDEOS.length} 条`), pct),
        h('div', { class: 'progress' }, bar),
        controls,
        h('p', { class: 'muted' }, '上滑下一条、下滑上一条、双击点赞；按钮和方向键同样可用'),
      );

      const iv = window.setInterval(() => {
        if (!playing || destroyed) return;
        progress += 0.8 * Math.max(0.1, ctx.motion.speed);
        if (progress >= 100) progress = 0;
        bar.style.width = `${progress}%`;
        pct.textContent = `${Math.round(progress)}%`;
        if (Math.round(progress) % 10 === 0) report();
      }, 200);
      intervals.add(iv);
      disposers.push(() => { clearInterval(iv); intervals.delete(iv); });
    }

    function renderComments(body: HTMLElement): void {
      const v = video();
      const list = h('div', { class: 'col' });
      const draw = () => {
        list.replaceChildren(...commentsOf(v).map((c) =>
          h('div', { class: 'list-item row' }, h('span', { class: 'avatar' }, '💬'), h('span', {}, c))));
        if (!commentsOf(v).length) list.append(h('div', { class: 'empty' }, '还没有评论，来抢沙发'));
      };
      const input = h('input', { class: 'input', type: 'text', placeholder: '说点什么…', 'aria-label': '评论输入' }) as HTMLInputElement;
      input.style.flex = '1';
      const send = () => {
        const val = input.value.trim();
        if (!val) return;
        (myComments[v.id] ??= []).push(val);
        input.value = '';
        persist(); draw(); report(); ctx.feedback.toast('评论已发布');
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
      draw();
      body.append(
        h('div', { class: 'card row' }, h('span', { class: 'avatar' }, v.emoji),
          h('div', { class: 'col' }, h('strong', {}, v.title), h('span', { class: 'muted' }, `@${v.author}`))),
        list,
        h('div', { class: 'row' }, input, btn('发布', 'btn btn-primary', send)),
        btn('‹ 返回播放', 'btn btn-ghost', () => nav('player')),
      );
    }

    function renderShare(body: HTMLElement): void {
      const v = video();
      const opts: [string, string][] = [['🔗', '复制链接'], ['💬', '发给好友'], ['⭐', '收藏视频'], ['📥', '保存到相册']];
      body.append(
        h('div', { class: 'card col' },
          h('div', {}, v.emoji), h('strong', {}, v.title),
          h('span', { class: 'muted' }, `已被分享 ${shareCount} 次`)),
        h('div', { class: 'grid2' }, ...opts.map(([icon, label]) =>
          btn(`${icon} ${label}`, 'btn', () => {
            shareCount++;
            if (label === '复制链接') void navigator.clipboard?.writeText(`https://example.invalid/video/${v.id}`).catch(() => undefined);
            persist(); report();
            ctx.feedback.toast(label === '复制链接' ? '链接已复制' : `已${label}`);
            render();
          }))),
        btn('更多分享方式', 'btn', () => {
          let close: () => void = () => undefined;
          const sheetBody = h('div', { class: 'col' },
            btn('生成分享海报', 'btn', () => { ctx.feedback.toast('海报已生成'); close(); }),
            btn('分享到动态', 'btn', () => { ctx.feedback.toast('已分享到动态'); close(); }),
          );
          close = sheet(container, '更多分享', sheetBody, ctx.motion.reduced, ctx.motion.speed);
          disposers.push(close);
        }),
        btn('‹ 返回播放', 'btn btn-ghost', () => nav('player')),
      );
      const cardEl = body.querySelector('.card') as HTMLElement | null;
      if (cardEl) {
        cardEl.style.cssText = `background:${v.grad};color:#fff;text-align:center;align-items:center;padding:28px`;
        (cardEl.children[0] as HTMLElement).style.fontSize = '64px';
      }
    }

    function render(): void {
      disposers.splice(0).forEach((f) => f());
      const body = h('div', { class: 'scr-body col' });
      const title = screen === 'player' ? '🎬 短视频' : screen === 'comments' ? '💬 评论' : '↗ 分享';
      root.replaceChildren(h('div', { class: 'scr' },
        h('div', { class: 'scr-head' }, h('div', { class: 'scr-title' }, title),
          screen !== 'player' ? btn('‹ 返回', 'btn btn-ghost', () => nav('player')) : h('span', { class: 'chip' }, '推荐')),
        body, tabbar()));
      if (screen === 'player') renderPlayer(body);
      else if (screen === 'comments') renderComments(body);
      else renderShare(body);
      flipIn(body, 'slide', ctx.motion.reduced, ctx.motion.speed);
      root.querySelectorAll('.row').forEach((r) => { (r as HTMLElement).style.flexWrap = 'wrap'; });
      report();
    }

    render();
    return () => {
      destroyed = true;
      intervals.forEach((t) => clearInterval(t));
      intervals.clear();
      disposers.splice(0).forEach((f) => f());
      container.replaceChildren();
    };
  },
};
export default mod;
