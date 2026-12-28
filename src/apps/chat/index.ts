import { btn, h } from '../../lib/dom';
import type { AppModule, Ctx } from '../../lib/types';
import { badgePop, flipIn, sheet } from '../../motion/ui';
import { longPress, swipe } from '../../motion/gestures';

interface Msg { id: number; from: 'me' | 'peer'; text: string; time: string }
interface Conv { id: string; name: string; emoji: string; grad: string; preview: string }

const CONVS: Conv[] = [
  { id: 'c1', name: '小林', emoji: '🦊', grad: 'linear-gradient(135deg,#3ddc97,#06b6d4)', preview: '周末去爬山吗？' },
  { id: 'c2', name: '阿哲', emoji: '🐼', grad: 'linear-gradient(135deg,#6d8dff,#b388ff)', preview: '方案我改好了' },
  { id: 'c3', name: '产品小分队', emoji: '🚀', grad: 'linear-gradient(135deg,#ff9f68,#ff7aa2)', preview: '明天 10 点评审' },
  { id: 'c4', name: '妈妈', emoji: '🌸', grad: 'linear-gradient(135deg,#ffd166,#ff9f68)', preview: '记得吃早饭' },
];
const REPLIES = ['收到！这个想法不错 👍', '哈哈哈，确实是这样', '好，就这么定了', '我刚想跟你说这件事', '等我一下，马上回你'];
const DEFAULT_MSGS: Record<string, Msg[]> = {
  c1: [
    { id: 1, from: 'peer', text: '在吗？周末天气好像不错', time: '09:41' },
    { id: 2, from: 'me', text: '在的，怎么说？', time: '09:42' },
    { id: 3, from: 'peer', text: '周末去爬山吗？', time: '09:42' },
  ],
  c2: [{ id: 1, from: 'peer', text: '方案我改好了，你看看', time: '昨天' }],
  c3: [{ id: 1, from: 'peer', text: '明天 10 点评审，别迟到', time: '昨天' }],
  c4: [{ id: 1, from: 'peer', text: '记得吃早饭', time: '周一' }],
};
const SCREENS = ['list', 'conversation', 'profile'];

function isMsg(v: unknown): v is Msg {
  if (typeof v !== 'object' || v === null) return false;
  const m = v as Record<string, unknown>;
  return typeof m.id === 'number' && (m.from === 'me' || m.from === 'peer') && typeof m.text === 'string';
}
function loadMsgs(ctx: Ctx): Record<string, Msg[]> {
  const raw = ctx.storage.get<unknown>('messages', null);
  if (typeof raw !== 'object' || raw === null) return structuredClone(DEFAULT_MSGS);
  const out: Record<string, Msg[]> = {};
  for (const c of CONVS) {
    const arr = (raw as Record<string, unknown>)[c.id];
    out[c.id] = Array.isArray(arr) ? arr.filter(isMsg).map((m) => ({ ...m, time: typeof m.time === 'string' ? m.time : '' })) : structuredClone(DEFAULT_MSGS[c.id] ?? []);
  }
  return out;
}

const mod: AppModule = {
  mount(container, ctx) {
    let screen = SCREENS.includes(ctx.screen) ? ctx.screen : 'list';
    let activeId = ctx.storage.get<string>('activeId', 'c1');
    if (!CONVS.some((c) => c.id === activeId)) activeId = 'c1';
    const messages = loadMsgs(ctx);
    const unreadRaw = ctx.storage.get<unknown>('unread', null);
    const unread: Record<string, number> = { c1: 2, c2: 1, c3: 5, c4: 0 };
    if (typeof unreadRaw === 'object' && unreadRaw !== null) {
      for (const c of CONVS) {
        const v = (unreadRaw as Record<string, unknown>)[c.id];
        if (typeof v === 'number' && v >= 0) unread[c.id] = v;
      }
    }
    let notify = ctx.storage.get<boolean>('notify', true);
    let replyTo: Msg | null = null;
    let replyIdx = 0;
    let destroyed = false;
    const timers = new Set<number>();
    let disposers: (() => void)[] = [];

    const root = h('div');
    container.replaceChildren(root);
    const later = (fn: () => void, ms: number) => {
      const t = window.setTimeout(() => { timers.delete(t); if (!destroyed) fn(); }, ms);
      timers.add(t);
    };
    const conv = () => CONVS.find((c) => c.id === activeId) ?? (CONVS[0] as Conv);
    const msgs = () => messages[activeId] ?? (messages[activeId] = []);
    const unreadTotal = () => CONVS.reduce((s, c) => s + (unread[c.id] ?? 0), 0);
    const persist = () => {
      ctx.storage.set('messages', messages);
      ctx.storage.set('unread', unread);
      ctx.storage.set('activeId', activeId);
      ctx.storage.set('notify', notify);
    };
    const report = () => ctx.onState({
      app: 'chat', screen, activeId, messageCount: msgs().length,
      totalMessages: CONVS.reduce((s, c) => s + (messages[c.id]?.length ?? 0), 0),
      unreadTotal: unreadTotal(), notify,
    });
    const nav = (id: string) => { screen = id; ctx.setScreen(id); render(); };

    function tabbar(): HTMLElement {
      const items: [string, string][] = [['list', '💬 会话'], ['conversation', '✉️ 聊天'], ['profile', '👤 资料']];
      return h('nav', { class: 'tabbar', 'aria-label': '聊天导航' },
        ...items.map(([id, label]) => {
          const b = btn(label, 'tab', () => nav(id), `chat-tab-${id}`);
          if (screen === id) { b.setAttribute('aria-current', 'page'); b.style.fontWeight = '700'; }
          return b;
        }));
    }
    function head(title: string, ...actions: HTMLElement[]): HTMLElement {
      return h('div', { class: 'scr-head' }, h('div', { class: 'scr-title' }, title), h('div', { class: 'row' }, ...actions));
    }
    function avatar(c: Conv, size = 44): HTMLElement {
      const a = h('div', { class: 'avatar', 'aria-hidden': 'true' }, c.emoji);
      a.style.cssText = `width:${size}px;height:${size}px;background:${c.grad};display:grid;place-items:center;font-size:${Math.round(size * 0.5)}px;flex:none`;
      return a;
    }

    function renderList(body: HTMLElement): void {
      const search = h('input', { class: 'input', type: 'search', placeholder: '搜索会话', 'aria-label': '搜索会话' }) as HTMLInputElement;
      const listEl = h('div', { class: 'col' });
      const draw = (q: string) => {
        listEl.replaceChildren();
        const shown = CONVS.filter((c) => c.name.includes(q));
        if (!shown.length) { listEl.append(h('div', { class: 'empty' }, '没有找到会话')); return; }
        shown.forEach((c, i) => {
          const convMsgs = messages[c.id] ?? [];
          const last = convMsgs[convMsgs.length - 1];
          const row = h('div', {
            class: 'list-item row', role: 'button', tabindex: 0,
            'aria-label': `打开与${c.name}的会话`,
            ...(i === 0 && q === '' ? { testid: 'chat-open' } : {}),
          }, avatar(c));
          const mid = h('div', { class: 'col' }, h('strong', {}, c.name),
            h('span', { class: 'muted' }, last ? last.text : c.preview));
          mid.style.flex = '1'; mid.style.minWidth = '0';
          row.append(mid);
          const n = unread[c.id] ?? 0;
          if (n > 0) {
            const badge = h('span', { class: 'badge', ...(c.id === 'c1' ? { testid: 'chat-unread' } : {}) }, String(n));
            row.append(badge);
            if (c.id === 'c1') later(() => badgePop(badge, ctx.motion.reduced), 60);
          }
          const open = () => {
            activeId = c.id; unread[c.id] = 0; persist(); ctx.feedback.sound(); nav('conversation');
          };
          row.addEventListener('click', open);
          row.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
          disposers.push(swipe(row, {
            onLeft: () => { unread[c.id] = 0; persist(); report(); draw(q); ctx.feedback.toast(`已标记${c.name}为已读`); },
          }));
          listEl.append(row);
        });
      };
      search.addEventListener('input', () => draw(search.value.trim()));
      draw('');
      body.append(search, h('p', { class: 'muted' }, '左滑会话可标记已读，点击进入聊天'), listEl);
    }

    function renderConversation(body: HTMLElement): void {
      const c = conv();
      const count = h('span', { class: 'badge', testid: 'chat-count' }, String(msgs().length));
      const meta = h('div', { class: 'row' }, h('span', { class: 'muted' }, '消息数'), count);
      const listEl = h('div', { class: 'col', 'aria-live': 'polite' });
      listEl.style.gap = '8px';
      const typing = h('div', { class: 'muted', testid: 'chat-typing' }, `${c.name} 正在输入…`);
      typing.style.display = 'none';
      const replyBar = h('div', { class: 'row' });
      const input = h('input', { class: 'input', type: 'text', placeholder: '输入消息…', testid: 'chat-input', 'aria-label': '输入消息' }) as HTMLInputElement;
      input.style.flex = '1'; input.style.minWidth = '0';

      const drawReplyBar = () => {
        replyBar.replaceChildren();
        if (!replyTo) return;
        replyBar.append(
          h('span', { class: 'chip' }, `↩ 回复：${replyTo.text.slice(0, 18)}`),
          btn('取消回复', 'btn btn-ghost', () => { replyTo = null; drawReplyBar(); }),
        );
      };

      const openMenu = (m: Msg) => {
        ctx.feedback.vibrate();
        let close: () => void = () => undefined;
        const menu = h('div', { class: 'col' },
          btn('↩ 回复这条', 'btn', () => { replyTo = m; drawReplyBar(); close(); input.focus(); }),
          btn('📋 复制文本', 'btn', () => {
            void navigator.clipboard?.writeText(m.text).catch(() => undefined);
            ctx.feedback.toast('已复制'); close();
          }),
          btn('🗑 删除这条', 'btn', () => {
            messages[activeId] = msgs().filter((x) => x.id !== m.id);
            persist(); drawMsgs(); report(); close(); ctx.feedback.toast('已删除');
          }),
        );
        close = sheet(container, '消息操作', menu, ctx.motion.reduced, ctx.motion.speed);
        disposers.push(close);
      };

      const drawMsgs = () => {
        count.textContent = String(msgs().length);
        listEl.replaceChildren();
        for (const m of msgs()) {
          const mine = m.from === 'me';
          const bubble = h('div', { class: 'card' }, h('div', {}, m.text), h('div', { class: 'muted' }, m.time));
          bubble.style.cssText = `max-width:60%;padding:10px 12px;${mine
            ? 'background:linear-gradient(135deg,#3ddc97,#06b6d4);color:#06281c;border-radius:16px 16px 4px 16px'
            : 'border-radius:16px 16px 16px 4px'}`;
          if (!ctx.motion.reduced) {
            bubble.animate(
              [{ transform: `translateX(${mine ? 18 : -18}px) scale(.96)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
              { duration: Math.round(260 / Math.max(0.1, ctx.motion.speed)), easing: 'cubic-bezier(.34,1.56,.64,1)' },
            );
          }
          const actions = h('div', { class: 'row' },
            btn('↩', 'btn btn-ghost', () => { replyTo = m; drawReplyBar(); input.focus(); }),
            btn('⋯', 'btn btn-ghost', () => openMenu(m)),
            btn('🗑', 'btn btn-ghost', () => {
              messages[activeId] = msgs().filter((x) => x.id !== m.id);
              persist(); drawMsgs(); report(); ctx.feedback.toast('已删除');
            }),
          );
          actions.querySelectorAll('button').forEach((b) => {
            (b as HTMLElement).style.minWidth = '40px';
            (b as HTMLElement).setAttribute('aria-label', b.textContent === '↩' ? '回复' : b.textContent === '⋯' ? '更多操作' : '删除');
          });
          const wrap = h('div', { class: 'row' }, ...(mine ? [actions, bubble] : [avatar(c, 32), bubble, actions]));
          wrap.style.justifyContent = mine ? 'flex-end' : 'flex-start';
          wrap.style.alignItems = 'flex-end';
          disposers.push(longPress(bubble, () => openMenu(m)));
          disposers.push(swipe(bubble, {
            onRight: () => { replyTo = m; drawReplyBar(); input.focus(); },
            onLeft: () => openMenu(m),
          }));
          listEl.append(wrap);
        }
        listEl.scrollTop = listEl.scrollHeight;
      };

      const send = () => {
        const text = input.value.trim();
        if (!text) { ctx.feedback.toast('先输入点内容吧'); input.focus(); return; }
        const now = new Date();
        const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        msgs().push({ id: Date.now(), from: 'me', text: replyTo ? `↩「${replyTo.text.slice(0, 12)}」${text}` : text, time });
        replyTo = null; drawReplyBar();
        input.value = '';
        persist(); drawMsgs(); report();
        ctx.feedback.sound();
        later(() => { typing.style.display = ''; }, 350);
        later(() => {
          typing.style.display = 'none';
          msgs().push({ id: Date.now() + 1, from: 'peer', text: REPLIES[replyIdx++ % REPLIES.length] as string, time });
          persist(); drawMsgs(); report();
          if (notify) ctx.feedback.toast(`${c.name} 回复了你`);
        }, 1300);
        input.focus();
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
      const emojiBtn = btn('😀', 'btn btn-ghost', () => { input.value += '😀'; input.focus(); });
      emojiBtn.setAttribute('aria-label', '插入表情');
      const composer = h('div', { class: 'row' }, emojiBtn, input, btn('发送', 'btn btn-primary', send, 'chat-send'));
      body.append(meta, listEl, typing, replyBar, composer,
        h('p', { class: 'muted' }, '长按或右滑气泡可回复，左滑打开菜单；按钮同样可用'));
      drawMsgs();
    }

    function renderProfile(body: HTMLElement): void {
      const c = conv();
      const total = CONVS.reduce((s, x) => s + (messages[x.id]?.length ?? 0), 0);
      const sw = h('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': String(notify), 'aria-label': '消息通知' }) as HTMLButtonElement;
      sw.textContent = notify ? '开' : '关';
      sw.addEventListener('click', () => {
        notify = !notify; sw.setAttribute('aria-checked', String(notify)); sw.textContent = notify ? '开' : '关';
        persist(); report(); ctx.feedback.toast(notify ? '通知已开启' : '通知已关闭');
      });
      const card = h('div', { class: 'card col' }, avatar(c, 72), h('div', { class: 'scr-title' }, c.name),
        h('div', { class: 'muted' }, '这个人很懒，什么都没留下'));
      card.style.alignItems = 'center';
      body.append(
        card,
        h('div', { class: 'grid2' },
          h('div', { class: 'card col' }, h('div', { class: 'big-num' }, String(total)), h('span', { class: 'muted' }, '全部消息')),
          h('div', { class: 'card col' }, h('div', { class: 'big-num' }, String(unreadTotal())), h('span', { class: 'muted' }, '未读消息')),
        ),
        h('div', { class: 'list-item row' }, h('span', {}, '🔔 消息通知'), sw),
        btn(`💬 给${c.name}发消息`, 'btn btn-primary', () => nav('conversation')),
        btn('🧹 清除全部聊天记录', 'btn', () => {
          let close: () => void = () => undefined;
          const confirm = h('div', { class: 'col' },
            h('p', {}, '确定要清除全部聊天记录吗？此操作不可撤销。'),
            btn('确认清除', 'btn btn-primary', () => {
              for (const x of CONVS) { messages[x.id] = []; unread[x.id] = 0; }
              persist(); close(); render(); ctx.feedback.toast('已清除');
            }),
            btn('取消', 'btn btn-ghost', () => close()),
          );
          close = sheet(container, '清除记录', confirm, ctx.motion.reduced, ctx.motion.speed);
          disposers.push(close);
        }),
        h('div', { class: 'col' }, h('strong', {}, '切换联系人'),
          ...CONVS.map((x) => btn(`${x.emoji} ${x.name}`, 'btn', () => { activeId = x.id; persist(); render(); }))),
      );
    }

    function render(): void {
      disposers.splice(0).forEach((f) => f());
      const body = h('div', { class: 'scr-body col' });
      const title = screen === 'list' ? '💬 聊天' : screen === 'conversation' ? conv().name : '👤 资料';
      const actions: HTMLElement[] = [];
      if (screen !== 'list') actions.push(btn('‹ 返回', 'btn btn-ghost', () => nav('list')));
      if (screen === 'conversation') actions.push(btn('资料', 'btn btn-ghost', () => nav('profile')));
      root.replaceChildren(h('div', { class: 'scr' }, head(title, ...actions), body, tabbar()));
      if (screen === 'list') renderList(body);
      else if (screen === 'conversation') renderConversation(body);
      else renderProfile(body);
      flipIn(body, 'push', ctx.motion.reduced, ctx.motion.speed);
      root.querySelectorAll('.row').forEach((r) => { (r as HTMLElement).style.flexWrap = 'wrap'; });
      report();
    }

    render();
    return () => {
      destroyed = true;
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
      disposers.splice(0).forEach((f) => f());
      container.replaceChildren();
    };
  },
};
export default mod;
