import { h, btn, on } from '../../lib/dom';
import type { AppModule, Ctx } from '../../lib/types';
import { badgePop, flipIn, sheet, skeleton } from '../../motion/ui';
import { swipe } from '../../motion/gestures';

interface Article { id: string; title: string; source: string; mins: number; emoji: string; grad: string; summary: string; body: string[] }
const ARTICLES: Article[] = [
  { id: 'a1', title: '城市绿道连成环，骑行通勤有了新选择', source: '本地观察', mins: 4, emoji: '🚲', grad: 'linear-gradient(135deg,#06d6a0,#118ab2)', summary: '全长 42 公里的环城绿道今日贯通，沿途设 18 个驿站。', body: ['环城绿道历时两年建设，今天正式全线贯通。绿道串联起湿地公园、老城街区与大学城，骑行一圈约需两小时。', '沿途 18 个驿站提供饮水、维修与休息座椅，夜间照明覆盖率达到九成。不少市民清晨就来打卡，骑行 App 上的轨迹图刷屏社交平台。', '交通部门表示，下一步将把绿道与地铁站接驳点打通，让「地铁 + 骑行」成为更多人的通勤方式。'] },
  { id: 'a2', title: '国产大飞机新增三条航线，覆盖西南地区', source: '航空快讯', mins: 3, emoji: '✈️', grad: 'linear-gradient(135deg,#4cc9f0,#4361ee)', summary: '新航线下月起执飞，首航客座率预计超九成。', body: ['航空公司宣布新增三条由国产大飞机执飞的航线，连接华东与西南主要城市，每日各一班。', '新航线机票已开启预售，首周特价票很快售罄。业内人士认为，机队规模扩大后，票价有望进一步亲民。'] },
  { id: 'a3', title: '夜市开进老街，烟火气里藏着新潮流', source: '生活周刊', mins: 5, emoji: '🏮', grad: 'linear-gradient(135deg,#ff9f68,#ef476f)', summary: '120 个摊位、非遗手作与街头演出，老街夜市人气爆棚。', body: ['傍晚六点，老街的灯笼次第亮起。臭豆腐、糖画、手工银饰……120 个摊位一字排开，空气里都是香味。', '夜市主办方特意为非遗传承人留了免费摊位，年轻人则把露营风、宠物友好等新玩法带了进来。', '据统计，开市首周末客流突破八万人次，周边小店营业额平均增长四成。'] },
  { id: 'a4', title: '科学家在深海热泉发现新物种', source: '科学前沿', mins: 6, emoji: '🦑', grad: 'linear-gradient(135deg,#7209b7,#4361ee)', summary: '科考船带回的样本中，鉴定出 3 个此前未记录的物种。', body: ['科考团队在 2800 米深的海底热泉区采集到一批生物样本，经实验室鉴定，其中 3 个为科学新种。', '这些生物生活在高温、高压且富含硫化物的环境中，为研究极端环境生命提供了新线索。'] },
  { id: 'a5', title: '社区食堂火了：10 元吃饱，还能陪老人聊天', source: '民生记录', mins: 4, emoji: '🍚', grad: 'linear-gradient(135deg,#ffd166,#ff9f68)', summary: '一荤两素 10 元，志愿者陪餐，社区食堂成邻里客厅。', body: ['中午十一点，社区食堂已经排起队。红烧肉、清炒时蔬、番茄蛋汤，一荤两素只要 10 元，老人还有专属折扣。', '食堂还招募了陪餐志愿者，陪独居老人边吃边聊。负责人说，这里卖的不只是饭，更是热闹。'] },
];
const SCREENS = [
  { id: 'list', name: '新闻列表', icon: '🗞️' },
  { id: 'article', name: '文章详情', icon: '📖' },
  { id: 'saved', name: '收藏', icon: '🔖' },
];

const mod: AppModule = {
  mount(container: HTMLElement, ctx: Ctx) {
    let screen = SCREENS.some((s) => s.id === ctx.screen) ? ctx.screen : 'list';
    let currentId = ctx.storage.get<string>('news.current', 'a1');
    let favs = new Set<string>(ctx.storage.get<string[]>('news.favs', []));
    let progress = ctx.storage.get<number>('news.progress', 0);
    let loaded = false;
    let disposers: (() => void)[] = [];
    let timers: number[] = [];

    const current = (): Article => ARTICLES.find((a) => a.id === currentId) ?? ARTICLES[0]!;
    const report = () => ctx.onState({
      app: 'news', screen, article: currentId,
      fav: favs.has(currentId), favCount: favs.size, progress,
    });
    const persist = () => {
      ctx.storage.set('news.favs', [...favs]);
      ctx.storage.set('news.current', currentId);
      ctx.storage.set('news.progress', progress);
    };

    function openArticle(id: string) {
      currentId = id;
      progress = 0;
      persist();
      go('article');
    }

    function toggleFav(id: string) {
      if (favs.has(id)) { favs.delete(id); ctx.feedback.toast('已取消收藏'); }
      else { favs.add(id); ctx.feedback.toast('🔖 已收藏，可在收藏页查看'); ctx.feedback.sound(); }
      persist(); report(); render('fade');
      const el = container.querySelector<HTMLElement>('[data-testid="news-fav-state"]');
      if (el) badgePop(el, ctx.motion.reduced);
    }

    function articleCard(a: Article, first: boolean): HTMLElement {
      return h('article', { class: 'card col' },
        h('div', {
          class: 'thumb',
          style: `background:${a.grad};height:96px;display:flex;align-items:center;justify-content:center;font-size:42px;border-radius:14px`,
          'aria-hidden': 'true',
        }, a.emoji),
        h('strong', {}, a.title),
        h('span', { class: 'muted' }, a.summary),
        h('div', { class: 'row' },
          h('span', { class: 'chip' }, a.source),
          h('span', { class: 'muted' }, `约 ${a.mins} 分钟`),
          favs.has(a.id) ? h('span', { class: 'badge' }, '🔖 已收藏') : h('span', {}),
          btn('阅读 →', 'btn btn-primary', () => openArticle(a.id), first ? 'news-open' : undefined),
        ));
    }

    function listBody(): HTMLElement {
      if (!loaded) return h('div', { class: 'col' }, skeleton(4), h('span', { class: 'muted' }, '正在加载头条…'));
      const wrap = h('div', { class: 'col' },
        h('div', { class: 'row' },
          h('span', { class: 'badge' }, '🔥 头条'),
          h('span', { class: 'muted', testid: 'news-count' }, `${ARTICLES.length} 篇`),
          btn('↻ 刷新', 'btn btn-ghost', () => {
            loaded = false; render('fade');
            timers.push(window.setTimeout(() => { loaded = true; render('fade'); ctx.feedback.toast('已更新'); }, 450));
          }, 'news-refresh')));
      ARTICLES.forEach((a, i) => wrap.append(articleCard(a, i === 0)));
      return wrap;
    }

    function articleBody(): HTMLElement {
      const a = current();
      const isFav = favs.has(a.id);
      const bar = h('div', {
        class: 'progress-bar',
        style: `width:${progress}%;background:linear-gradient(90deg,#f28482,#ef476f);transition:width .3s`,
      });
      const pct = h('span', { testid: 'news-progress' }, `${progress}%`);
      const setProgress = (v: number) => {
        progress = Math.max(0, Math.min(100, Math.round(v)));
        bar.style.width = `${progress}%`;
        pct.textContent = `${progress}%`;
        persist(); report();
        if (progress >= 100) ctx.feedback.toast('🎉 已读完本文');
      };
      const scrollBox = h('div', {
        class: 'col',
        style: 'max-height:46vh;overflow-y:auto;padding-right:4px',
        tabindex: '0', 'aria-label': '文章正文，可滚动阅读',
      },
        h('div', {
          class: 'thumb',
          style: `background:${a.grad};height:130px;display:flex;align-items:center;justify-content:center;font-size:56px;border-radius:16px`,
          'aria-hidden': 'true',
        }, a.emoji),
        h('h3', { style: 'margin:4px 0' }, a.title),
        h('span', { class: 'muted' }, `${a.source} · 约 ${a.mins} 分钟 · 演示文章`),
        ...a.body.map((p) => h('p', { style: 'line-height:1.75;margin:6px 0' }, p)),
        h('p', { class: 'muted' }, '— 全文完 —'),
      );
      disposers.push(on(scrollBox, 'scroll', () => {
        const max = scrollBox.scrollHeight - scrollBox.clientHeight;
        if (max > 0) setProgress((scrollBox.scrollTop / max) * 100);
      }));
      return h('div', { class: 'col' },
        h('div', { class: 'row' },
          btn('← 返回列表', 'btn btn-ghost', () => go('list'), 'news-back'),
          h('span', { class: 'muted' }, '阅读进度'), pct),
        h('div', { class: 'progress' }, bar),
        scrollBox,
        h('div', { class: 'row' },
          btn(isFav ? '🔖 取消收藏' : '🔖 收藏', 'btn btn-primary', () => toggleFav(a.id), 'news-fav'),
          h('span', { class: 'badge', testid: 'news-fav-state' }, isFav ? '已收藏' : '未收藏'),
          btn('继续阅读 ↓', 'btn', () => {
            scrollBox.scrollBy({ top: 160, behavior: ctx.motion.reduced ? 'auto' : 'smooth' });
            setProgress(progress + 25);
          }, 'news-read-more'),
          btn('分享', 'btn', () => {
            const body = h('div', { class: 'col' },
              h('p', {}, `《${a.title}》`),
              h('p', { class: 'muted' }, '演示分享：复制标题或发给朋友（不联网）。'),
              h('div', { class: 'row' },
                btn('复制标题', 'btn btn-primary', () => { ctx.feedback.toast('标题已复制（演示）'); closeSheet(); }),
                btn('关闭', 'btn btn-ghost', () => closeSheet())));
            const closeSheet = sheet(container, '分享文章', body, ctx.motion.reduced, ctx.motion.speed);
            disposers.push(closeSheet);
          }, 'news-share'),
        ));
    }

    function savedBody(): HTMLElement {
      const saved = ARTICLES.filter((a) => favs.has(a.id));
      const wrap = h('div', { class: 'col' },
        h('div', { class: 'row' },
          h('strong', {}, '🔖 我的收藏'),
          h('span', { class: 'badge', testid: 'news-saved-count' }, String(saved.length))));
      if (!saved.length) {
        wrap.append(h('div', { class: 'empty' }, '还没有收藏，去列表里收藏一篇吧'),
          btn('去看新闻 →', 'btn btn-primary', () => go('list')));
      } else {
        saved.forEach((a, i) => wrap.append(articleCard(a, i === 0)));
      }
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
      const body = screen === 'article' ? articleBody() : screen === 'saved' ? savedBody() : listBody();
      const bodyWrap = h('div', { class: 'scr-body' }, body);
      const tabbar = h('nav', { class: 'tabbar', 'aria-label': '新闻导航' },
        ...SCREENS.map((s) => {
          const t = btn(`${s.icon} ${s.name}`, 'tab', () => go(s.id), `news-tab-${s.id}`);
          if (s.id === screen) { t.setAttribute('aria-selected', 'true'); t.style.fontWeight = '700'; }
          else t.style.opacity = '.55';
          return t;
        }));
      container.append(h('div', { class: 'scr' },
        h('header', { class: 'scr-head' },
          h('h2', { class: 'scr-title' }, `🗞️ 新闻 · ${meta.name}`),
          h('span', { class: 'badge' }, `🔖 ${favs.size}`)),
        bodyWrap, tabbar));
      flipIn(bodyWrap, dir, ctx.motion.reduced, ctx.motion.speed);
      const idx = SCREENS.findIndex((s) => s.id === screen);
      disposers.push(swipe(bodyWrap, {
        onLeft: () => { const n = SCREENS[idx + 1]; if (n) go(n.id); },
        onRight: () => { const p = SCREENS[idx - 1]; if (p) go(p.id); },
      }));
      bodyWrap.tabIndex = 0;
      disposers.push(on(bodyWrap, 'keydown', ((e: KeyboardEvent) => {
        if (e.key === 'ArrowRight') { const n = SCREENS[idx + 1]; if (n) go(n.id); }
        if (e.key === 'ArrowLeft') { const p = SCREENS[idx - 1]; if (p) go(p.id); }
      }) as EventListener));
    }

    render();
    timers.push(window.setTimeout(() => {
      loaded = true;
      if (screen === 'list') render('fade');
    }, ctx.motion.reduced ? 60 : 420));
    report();
    return () => {
      timers.forEach((t) => clearTimeout(t)); timers = [];
      disposers.forEach((d) => d()); disposers = [];
      container.replaceChildren();
    };
  },
};
export default mod;
