import { btn, h } from '../../lib/dom';
import type { AppModule, Ctx } from '../../lib/types';
import { flipIn, sheet } from '../../motion/ui';

interface Track { id: string; title: string; artist: string; emoji: string; grad: string; dur: number }
const TRACKS: Track[] = [
  { id: 't1', title: '海边漫步', artist: '林小满', emoji: '🌊', grad: 'linear-gradient(135deg,#4cc9f0,#6d8dff)', dur: 214 },
  { id: 't2', title: '午后咖啡', artist: '老白乐队', emoji: '☕', grad: 'linear-gradient(135deg,#ff9f68,#ffd166)', dur: 187 },
  { id: 't3', title: '山间清风', artist: '阿哲', emoji: '🍃', grad: 'linear-gradient(135deg,#3ddc97,#06b6d4)', dur: 243 },
  { id: 't4', title: '星空信件', artist: '团子', emoji: '✨', grad: 'linear-gradient(135deg,#b388ff,#ff7aa2)', dur: 198 },
  { id: 't5', title: '城市霓虹', artist: '夜行者', emoji: '🌃', grad: 'linear-gradient(135deg,#6d8dff,#b388ff)', dur: 176 },
  { id: 't6', title: '向日葵田', artist: '小鱼', emoji: '🌻', grad: 'linear-gradient(135deg,#ffd166,#3ddc97)', dur: 205 },
];
const SCREENS = ['player', 'queue', 'library'];
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function strArr(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

const mod: AppModule = {
  mount(container, ctx: Ctx) {
    let screen = SCREENS.includes(ctx.screen) ? ctx.screen : 'player';
    let index = ctx.storage.get<number>('index', 0);
    if (!Number.isInteger(index) || index < 0 || index >= TRACKS.length) index = 0;
    let pct = ctx.storage.get<number>('pct', 0);
    if (typeof pct !== 'number' || pct < 0 || pct >= 100) pct = 0;
    let playing = false;
    let shuffle = ctx.storage.get<boolean>('shuffle', false);
    let repeat = ctx.storage.get<boolean>('repeat', false);
    const liked = new Set(strArr(ctx.storage.get<unknown>('liked', [])));
    const queueIds = strArr(ctx.storage.get<unknown>('queue', [])).filter((id) => TRACKS.some((t) => t.id === id));
    let queue: string[] = queueIds.length ? queueIds : TRACKS.map((t) => t.id);
    let destroyed = false;
    const intervals = new Set<number>();
    let disposers: (() => void)[] = [];

    const style = h('style', {}, `
      @keyframes aml-disc-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      .music-disc { animation: aml-disc-spin 9s linear infinite; }
      @keyframes aml-wave { 0%,100% { transform: scaleY(.35); } 50% { transform: scaleY(1); } }
      .music-wave-bar { transform-origin: center; }
      .music-wave-on .music-wave-bar { animation: aml-wave .9s ease-in-out infinite; }
    `);
    const root = h('div');
    container.replaceChildren(style, root);

    const track = () => TRACKS[index] ?? (TRACKS[0] as Track);
    const persist = () => {
      ctx.storage.set('index', index);
      ctx.storage.set('pct', Math.round(pct));
      ctx.storage.set('liked', [...liked]);
      ctx.storage.set('queue', queue);
      ctx.storage.set('shuffle', shuffle);
      ctx.storage.set('repeat', repeat);
    };
    const report = () => ctx.onState({
      app: 'music', screen, index, trackId: track().id, playing,
      progress: Math.round(pct), likedCount: liked.size, shuffle, repeat, queueLength: queue.length,
    });
    const nav = (id: string) => { screen = id; ctx.setScreen(id); render(); };
    const playTrack = (i: number, autoplay = true) => {
      index = ((i % TRACKS.length) + TRACKS.length) % TRACKS.length;
      pct = 0;
      playing = autoplay;
      persist();
      ctx.feedback.sound();
      if (screen !== 'player') nav('player'); else render();
    };
    const next = () => {
      if (shuffle) {
        let n = index;
        while (TRACKS.length > 1 && n === index) n = Math.floor(Math.random() * TRACKS.length);
        playTrack(n, playing);
      } else playTrack(index + 1, playing);
    };

    function tabbar(): HTMLElement {
      const items: [string, string][] = [['player', '🎵 播放'], ['queue', '☰ 队列'], ['library', '📚 曲库']];
      return h('nav', { class: 'tabbar', 'aria-label': '音乐导航' },
        ...items.map(([id, label]) => {
          const b = btn(label, 'tab', () => nav(id), `music-tab-${id}`);
          if (screen === id) { b.setAttribute('aria-current', 'page'); b.style.fontWeight = '700'; }
          return b;
        }));
    }

    function queueList(onPick: () => void): HTMLElement {
      const list = h('div', { class: 'col' });
      queue.forEach((id, qi) => {
        const t = TRACKS.find((x) => x.id === id);
        if (!t) return;
        const isCur = t.id === track().id;
        const row = h('div', { class: 'list-item row' },
          h('span', { class: 'avatar' }, t.emoji),
          h('div', { class: 'col' }, h('strong', {}, `${isCur ? '▶ ' : ''}${t.title}`),
            h('span', { class: 'muted' }, `${t.artist} · ${fmt(t.dur)}`)),
          btn('播放', 'btn btn-ghost', () => { playTrack(TRACKS.indexOf(t)); onPick(); }),
          btn('✕', 'btn btn-ghost', () => {
            queue = queue.filter((_, i) => i !== qi);
            if (!queue.length) queue = TRACKS.map((x) => x.id);
            persist(); report(); render();
          }),
        );
        (row.children[1] as HTMLElement).style.flex = '1';
        if (isCur) row.style.outline = '2px solid currentColor';
        list.append(row);
      });
      return list;
    }

    function renderPlayer(body: HTMLElement): void {
      const t = track();
      const disc = h('div', { class: 'music-disc', role: 'img', 'aria-label': `${t.title}唱片` }, t.emoji);
      disc.style.cssText = `width:220px;height:220px;border-radius:50%;background:radial-gradient(circle at center,#1c1c22 0 18%,transparent 19%),${t.grad};display:grid;place-items:center;font-size:76px;margin:8px auto;box-shadow:0 18px 40px rgba(0,0,0,.28);animation-play-state:${playing && !ctx.motion.reduced ? 'running' : 'paused'}`;
      const wave = h('div', { class: playing ? 'row music-wave-on' : 'row', 'aria-hidden': 'true' });
      wave.style.cssText = 'align-items:center;justify-content:center;height:44px;gap:3px';
      for (let i = 0; i < 28; i++) {
        const barEl = h('span', { class: 'music-wave-bar' });
        const height = 8 + Math.abs(Math.sin(i * 1.7)) * 32;
        barEl.style.cssText = `width:4px;height:${height}px;border-radius:2px;background:${t.grad};animation-delay:${(i % 7) * 0.11}s`;
        wave.append(barEl);
      }
      const pctEl = h('span', { class: 'badge', testid: 'music-progress' }, `${Math.round(pct)}%`);
      const timeEl = h('span', { class: 'muted' }, `${fmt((pct / 100) * t.dur)} / ${fmt(t.dur)}`);
      const range = h('input', {
        type: 'range', min: 0, max: 100, step: 1, value: Math.round(pct),
        'aria-label': '播放进度', testid: 'music-seek',
      }) as HTMLInputElement;
      range.style.width = '100%';
      const syncProgress = () => {
        pctEl.textContent = `${Math.round(pct)}%`;
        timeEl.textContent = `${fmt((pct / 100) * t.dur)} / ${fmt(t.dur)}`;
        if (document.activeElement !== range) range.value = String(Math.round(pct));
      };
      range.addEventListener('input', () => {
        pct = Number(range.value);
        syncProgress(); persist(); report();
      });

      const playBtn = btn(playing ? '⏸ 暂停' : '▶ 播放', 'btn btn-primary', () => {
        playing = !playing;
        playBtn.textContent = playing ? '⏸ 暂停' : '▶ 播放';
        disc.style.animationPlayState = playing && !ctx.motion.reduced ? 'running' : 'paused';
        wave.className = playing ? 'row music-wave-on' : 'row';
        if (playing) ctx.feedback.sound();
        persist(); report();
      }, 'music-play');
      playBtn.style.cssText = 'min-width:104px;min-height:52px;font-size:17px';

      const likeBtn = btn(liked.has(t.id) ? '❤️ 已喜欢' : '🤍 喜欢', 'btn btn-ghost', () => {
        if (liked.has(t.id)) liked.delete(t.id); else { liked.add(t.id); ctx.feedback.vibrate(); }
        likeBtn.textContent = liked.has(t.id) ? '❤️ 已喜欢' : '🤍 喜欢';
        persist(); report();
      });
      const shuffleBtn = btn(shuffle ? '🔀 随机开' : '🔀 随机关', 'btn btn-ghost', () => {
        shuffle = !shuffle; shuffleBtn.textContent = shuffle ? '🔀 随机开' : '🔀 随机关'; persist(); report();
      });
      const repeatBtn = btn(repeat ? '🔁 单曲开' : '🔁 单曲关', 'btn btn-ghost', () => {
        repeat = !repeat; repeatBtn.textContent = repeat ? '🔁 单曲开' : '🔁 单曲关'; persist(); report();
      });

      body.append(
        disc,
        h('div', { class: 'col' }, h('div', { class: 'scr-title' }, t.title), h('span', { class: 'muted' }, t.artist)),
        wave,
        h('div', { class: 'row' }, h('span', { class: 'muted' }, '进度'), pctEl, timeEl),
        range,
        h('div', { class: 'row' },
          btn('⏮ 上一首', 'btn', () => playTrack(index - 1, playing), 'music-prev'),
          playBtn,
          btn('下一首 ⏭', 'btn', next, 'music-next'),
        ),
        h('div', { class: 'row' }, likeBtn, shuffleBtn, repeatBtn,
          btn('☰ 队列', 'btn btn-ghost', () => {
            let close: () => void = () => undefined;
            close = sheet(container, '播放队列', queueList(() => close()), ctx.motion.reduced, ctx.motion.speed);
            disposers.push(close);
          })),
      );
      (body.children[1] as HTMLElement).style.textAlign = 'center';
      body.querySelectorAll('.row').forEach((r) => { (r as HTMLElement).style.justifyContent = 'center'; (r as HTMLElement).style.flexWrap = 'wrap'; });

      const iv = window.setInterval(() => {
        if (!playing || destroyed) return;
        pct += 0.7 * Math.max(0.1, ctx.motion.speed);
        if (pct >= 100) {
          if (repeat) { pct = 0; syncProgress(); persist(); report(); }
          else { clearInterval(iv); intervals.delete(iv); playTrack(index + 1, true); }
          return;
        }
        syncProgress();
        if (Math.round(pct) % 5 === 0) report();
      }, 200);
      intervals.add(iv);
      disposers.push(() => { clearInterval(iv); intervals.delete(iv); });
    }

    function renderQueue(body: HTMLElement): void {
      body.append(
        h('p', { class: 'muted' }, `共 ${queue.length} 首，正在播放「${track().title}」`),
        queueList(() => undefined),
        btn('↺ 恢复全部歌曲', 'btn', () => { queue = TRACKS.map((t) => t.id); persist(); render(); }),
        btn('‹ 返回播放页', 'btn btn-ghost', () => nav('player')),
      );
    }

    function renderLibrary(body: HTMLElement): void {
      const search = h('input', { class: 'input', type: 'search', placeholder: '搜索歌曲或歌手', 'aria-label': '搜索歌曲' }) as HTMLInputElement;
      const list = h('div', { class: 'col' });
      const draw = (q: string) => {
        list.replaceChildren();
        const shown = TRACKS.filter((t) => t.title.includes(q) || t.artist.includes(q));
        if (!shown.length) { list.append(h('div', { class: 'empty' }, '没有找到歌曲')); return; }
        for (const t of shown) {
          const thumb = h('div', { class: 'thumb' }, t.emoji);
          thumb.style.cssText = `background:${t.grad};width:52px;height:52px;border-radius:12px;display:grid;place-items:center;font-size:26px;flex:none`;
          const row = h('div', { class: 'list-item row' }, thumb,
            h('div', { class: 'col' }, h('strong', {}, t.title), h('span', { class: 'muted' }, `${t.artist} · ${fmt(t.dur)}`)),
            h('span', {}, liked.has(t.id) ? '❤️' : ''),
            btn('▶ 播放', 'btn btn-primary', () => playTrack(TRACKS.indexOf(t))),
          );
          (row.children[1] as HTMLElement).style.flex = '1';
          list.append(row);
        }
      };
      search.addEventListener('input', () => draw(search.value.trim()));
      draw('');
      body.append(search, list);
    }

    function render(): void {
      disposers.splice(0).forEach((f) => f());
      const body = h('div', { class: 'scr-body col' });
      const title = screen === 'player' ? '🎵 音乐' : screen === 'queue' ? '☰ 播放队列' : '📚 曲库';
      root.replaceChildren(h('div', { class: 'scr' },
        h('div', { class: 'scr-head' }, h('div', { class: 'scr-title' }, title),
          h('span', { class: 'chip' }, playing ? '▶ 播放中' : '⏸ 已暂停')),
        body, tabbar()));
      if (screen === 'player') renderPlayer(body);
      else if (screen === 'queue') renderQueue(body);
      else renderLibrary(body);
      flipIn(body, 'fade', ctx.motion.reduced, ctx.motion.speed);
      root.querySelectorAll('.row').forEach((r) => { (r as HTMLElement).style.flexWrap = 'wrap'; });
      report();
    }

    render();
    return () => {
      destroyed = true;
      intervals.forEach((t) => clearInterval(t));
      intervals.clear();
      disposers.splice(0).forEach((f) => f());
      persist();
      container.replaceChildren();
    };
  },
};
export default mod;
