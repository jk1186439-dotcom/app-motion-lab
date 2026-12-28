// Messenger — high-fidelity IM interaction study.
// UI/UX study, not affiliated with Telegram. No brand assets; all data is local mock.
import { btn, h } from '../../lib/dom';
import type { AppModule, Ctx, Theme } from '../../lib/types';
import { badgePop } from '../../motion/ui';
import { TMA, longPressWithinTolerance, pullOffset, swipeReplyTriggered } from './tokens';
import { EMOJIS, MEMBERS, STICKERS, type Conv, type Msg, type TmaState } from './data';
import {
  advanceStatus, archiveConv, canWrite, clearHistory, deleteConv, deleteMessage,
  lastMessage, loadState, markRead, resetState, saveState, sendMessage, toggleMute,
  togglePinConv, togglePinMessage, toggleReaction, toggleSelect, toggleSubscribe, unreadTotal,
} from './store';

const CSS = `
.tma{--tma-glass-saturate:${TMA.glass.saturate};isolation:isolate;height:100%;display:flex;flex-direction:column;overflow:hidden;background:${TMA.color.canvasLight};color:${TMA.color.textLight};font-size:${TMA.size.fontBubble}px;position:relative}
html[data-theme="dark"] .tma{background:${TMA.color.canvasDark};color:${TMA.color.textDark}}
html[data-theme="glass"] .tma{background:rgba(255,255,255,.35);color:${TMA.color.textLight}}
.tma *{box-sizing:border-box;min-width:0}
.tma button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;min-height:${TMA.size.touchMin}px}
.tma button:focus-visible,.tma input:focus-visible,.tma [tabindex]:focus-visible{outline:2px solid ${TMA.color.accent};outline-offset:2px}
.tma-top{display:flex;align-items:center;gap:4px;padding:8px 10px;min-height:56px;position:relative;z-index:${TMA.z.nav};isolation:isolate;border-bottom:1px solid rgba(142,142,147,.25);flex:none}
.tma-top h2{font-size:20px;margin:0;flex:1}
.tma-icon{width:${TMA.size.touchMin}px;height:${TMA.size.touchMin}px;border-radius:50%;display:grid;place-items:center;font-size:19px;flex:none;color:${TMA.color.accent}}
.tma-icon:active{background:rgba(0,136,204,.14)}
.tma-search{flex:1;height:40px;border:0;border-radius:12px;padding:0 12px;background:rgba(142,142,147,.16);color:inherit;font-size:16px}
.tma-cats{display:flex;gap:6px;padding:6px 10px;overflow-x:auto;flex:none;scrollbar-width:none;overscroll-behavior:contain}
.tma-chip{padding:0 14px;border-radius:999px;background:rgba(142,142,147,.16);font-size:15px;white-space:nowrap}
.tma-chip[aria-pressed="true"]{background:${TMA.color.accent};color:#fff;font-weight:600}
.tma-scroll{flex:1;overflow-y:auto;overflow-x:hidden;position:relative;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
.tma-pull{text-align:center;color:${TMA.color.secondary};font-size:13px;height:0;overflow:hidden}
.tma-rowwrap{position:relative;overflow:hidden}
.tma-rowactions{position:absolute;right:0;top:0;bottom:0;display:flex}
.tma-rowactions button{width:56px;color:#fff;font-size:14px}
.tma-row{display:flex;gap:12px;align-items:center;padding:8px 12px;min-height:72px;background:${TMA.color.canvasLight};position:relative;touch-action:pan-y;cursor:pointer}
html[data-theme="dark"] .tma-row{background:${TMA.color.canvasDark}}
html[data-theme="glass"] .tma-row{background:rgba(255,255,255,.45)}
.tma-row.pinned{background:rgba(0,136,204,.07)}
.tma-avatar{border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:600;flex:none;position:relative}
.tma-online{position:absolute;right:0;bottom:1px;width:13px;height:13px;border-radius:50%;background:${TMA.color.success};border:2px solid #fff}
.tma-rowmain{flex:1;display:flex;flex-direction:column;gap:2px}
.tma-rowline{display:flex;align-items:center;gap:6px}
.tma-name{font-weight:600;font-size:${TMA.size.fontName}px;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tma-preview{color:${TMA.color.secondary};font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
html[data-theme="dark"] .tma-preview{color:${TMA.color.secondaryDark}}
.tma-preview.typing{color:${TMA.color.accent}}
.tma-time{color:${TMA.color.secondary};font-size:${TMA.size.fontTime}px;flex:none}
.tma-badge{background:${TMA.color.accent};color:#fff;border-radius:999px;min-width:22px;height:22px;padding:0 6px;display:grid;place-items:center;font-size:13px;font-weight:600;flex:none}
.tma-badge.muted{background:${TMA.color.secondary}}
.tma-tabbar{height:${TMA.size.navHeight}px;flex:none;display:flex;position:relative;z-index:${TMA.z.nav};isolation:isolate;border-top:1px solid rgba(142,142,147,.25);background:rgba(255,255,255,.82);padding-bottom:env(safe-area-inset-bottom)}
html[data-theme="dark"] .tma-tabbar{background:rgba(33,33,33,.85)}
html[data-theme="glass"] .tma-tabbar{background:rgba(255,255,255,.42);backdrop-filter:blur(${TMA.glass.blur}px) saturate(var(--tma-glass-saturate));-webkit-backdrop-filter:blur(${TMA.glass.blur}px) saturate(var(--tma-glass-saturate))}
@supports not (backdrop-filter:blur(1px)){html[data-theme="glass"] .tma-tabbar{background:rgba(255,255,255,.92)}}
.tma-tab{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;font-size:12px;color:${TMA.color.secondary};position:relative;z-index:1;transition:color ${TMA.glass.indicatorMs}ms}
.tma-tab[aria-current="page"]{color:${TMA.color.accentActive}}
.tma-tab .ic{font-size:22px;line-height:1}
.tma-indicator{position:absolute;top:6px;height:52px;border-radius:16px;background:rgba(64,167,227,.18);transition:transform ${TMA.glass.indicatorMs}ms ${TMA.motion.easeOutBack};z-index:0}
.tma-chatbg{flex:1;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;padding:12px 10px 16px;background:${TMA.color.chatBgLight};display:flex;flex-direction:column;gap:3px}
html[data-theme="dark"] .tma-chatbg{background:${TMA.color.chatBgDark}}
html[data-theme="glass"] .tma-chatbg{background:rgba(230,235,238,.55)}
.tma-msgrow{display:flex;position:relative;touch-action:pan-y}
.tma-msgrow.me{justify-content:flex-end}
.tma-replymark{position:absolute;right:2px;top:50%;transform:translateY(-50%);width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:rgba(142,142,147,.25);color:#fff;opacity:0;font-size:15px}
.tma-bubble{max-width:78%;padding:7px 10px 5px;border-radius:${TMA.size.bubbleRadius}px;font-size:${TMA.size.fontBubble}px;line-height:1.32;position:relative;word-break:break-word;box-shadow:0 1px 1px rgba(0,0,0,.08)}
.tma-msgrow.peer .tma-bubble{background:${TMA.color.bubbleInLight};border-bottom-left-radius:${TMA.size.bubbleNotch}px}
html[data-theme="dark"] .tma-msgrow.peer .tma-bubble{background:${TMA.color.bubbleInDark}}
.tma-msgrow.me .tma-bubble{background:${TMA.color.bubbleOut};color:#fff;border-bottom-right-radius:${TMA.size.bubbleNotch}px}
.tma-meta{float:right;margin:8px 0 0 8px;font-size:${TMA.size.fontTime}px;opacity:.75;display:inline-flex;gap:2px;align-items:center}
.tma-ticks{letter-spacing:-3px;font-weight:700}
.tma-ticks.read{color:#BFE3FF}
.tma-msgrow.peer .tma-ticks.read{color:${TMA.color.accent}}
.tma-sender{font-size:14px;font-weight:600;color:${TMA.color.accent}}
.tma-quote{border-left:3px solid ${TMA.color.accent};padding:2px 8px;margin-bottom:4px;background:rgba(0,136,204,.1);border-radius:6px;font-size:14px}
.tma-quote b{display:block;color:${TMA.color.accent};font-size:13px}
.tma-system{align-self:center;background:rgba(0,0,0,.28);color:#fff;border-radius:999px;padding:3px 12px;font-size:13px;margin:6px 0}
.tma-bigemoji{font-size:${TMA.size.bigEmoji}px;line-height:1.1}
.tma-sticker{width:${TMA.size.sticker}px;height:${TMA.size.sticker}px;display:grid;place-items:center}
.tma-reaction{position:absolute;bottom:-10px;right:8px;background:#fff;border-radius:999px;padding:0 6px;font-size:14px;box-shadow:0 1px 4px rgba(0,0,0,.2)}
.tma-voice{display:flex;align-items:center;gap:8px;min-width:190px}
.tma-voice .play{width:44px;height:44px;border-radius:50%;background:${TMA.color.accent};color:#fff;display:grid;place-items:center;flex:none;font-size:16px}
.tma-bars{display:flex;gap:2px;align-items:center;flex:1}
.tma-bars i{width:3px;border-radius:2px;background:currentColor;opacity:.45;display:block}
.tma-bars i.on{opacity:1}
.tma-file{display:flex;gap:10px;align-items:center;min-width:200px}
.tma-file .fic{width:44px;height:44px;border-radius:50%;background:${TMA.color.accent};color:#fff;display:grid;place-items:center;font-size:19px;flex:none}
.tma-image{width:220px;max-width:70vw;height:150px;border-radius:14px;background:linear-gradient(160deg,#7EC8E3,#2B86FD 55%,#0B3D66);display:grid;place-items:center;color:#fff;font-size:34px;border:0}
.tma-msgrow.me .tma-preview{color:rgba(255,255,255,.78)}
.tma-mention{color:${TMA.color.accent};font-weight:600}
.tma-msgrow.me .tma-msgrow.me .tma-preview{color:rgba(255,255,255,.78)}
.tma-mention{color:#D6EFFF;text-decoration:underline}
.tma-pinnedbar{flex:none;position:relative;z-index:${TMA.z.nav};display:flex;gap:8px;align-items:center;padding:6px 12px;background:rgba(255,255,255,.9);border-bottom:1px solid rgba(142,142,147,.25);font-size:14px}
html[data-theme="dark"] .tma-pinnedbar{background:rgba(33,33,33,.92)}
.tma-composer{flex:none;position:relative;z-index:${TMA.z.nav};isolation:isolate;display:flex;align-items:flex-end;gap:2px;padding:4px 6px calc(4px + env(safe-area-inset-bottom));background:rgba(255,255,255,.94);border-top:1px solid rgba(142,142,147,.25)}
html[data-theme="dark"] .tma-composer{background:rgba(33,33,33,.95)}
html[data-theme="glass"] .tma-composer{background:rgba(255,255,255,.5);backdrop-filter:blur(${TMA.glass.blur}px) saturate(var(--tma-glass-saturate));-webkit-backdrop-filter:blur(${TMA.glass.blur}px) saturate(var(--tma-glass-saturate))}
.tma-input{flex:1;min-height:${TMA.size.composerHeight}px;max-height:110px;border:0;background:transparent;color:inherit;font-size:17px;padding:10px 6px;resize:none;font-family:inherit}
.tma-send{width:44px;height:44px;border-radius:50%;background:${TMA.color.accentActive};color:#fff;display:grid;place-items:center;font-size:19px;flex:none;transition:transform 180ms ${TMA.motion.easeOutBack},background 180ms}
.tma-send.mic{background:transparent;color:${TMA.color.accent};font-size:22px}
.tma-replybar{flex:none;position:relative;z-index:${TMA.z.nav};display:flex;align-items:center;gap:8px;padding:6px 12px;background:rgba(255,255,255,.94);font-size:14px;border-top:1px solid rgba(142,142,147,.2)}
html[data-theme="dark"] .tma-replybar{background:rgba(33,33,33,.95)}
.tma-panel{flex:none;position:relative;z-index:${TMA.z.nav};max-height:264px;overflow-y:auto;overscroll-behavior:contain;background:rgba(255,255,255,.96);border-top:1px solid rgba(142,142,147,.25);padding:8px}
html[data-theme="dark"] .tma-panel{background:rgba(33,33,33,.97)}
.tma-paneltabs{display:flex;gap:6px;margin-bottom:6px}
.tma-emojigrid{display:grid;grid-template-columns:repeat(8,1fr)}
.tma-emojigrid button{font-size:26px;border-radius:10px}
.tma-stickergrid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.tma-stickergrid button{height:76px;border-radius:14px;background:rgba(0,136,204,.08);display:grid;place-items:center}
.tma-menuwrap{position:absolute;inset:0;z-index:${TMA.z.menu};isolation:isolate;background:rgba(0,0,0,.32);display:grid;place-items:center;padding:20px}
.tma-menu{background:rgba(255,255,255,.92);backdrop-filter:blur(20px) saturate(1.8);border-radius:18px;min-width:230px;overflow:hidden;color:#000;box-shadow:0 16px 44px rgba(0,0,0,.3)}
html[data-theme="dark"] .tma-menu{background:rgba(44,44,46,.94);color:#fff}
.tma-menu button{display:flex;width:100%;align-items:center;gap:10px;padding:0 16px;font-size:16px;text-align:left}
.tma-menu button+button{border-top:1px solid rgba(142,142,147,.25)}
.tma-menu .danger{color:${TMA.color.danger}}
.tma-channelbar{flex:none;position:relative;z-index:${TMA.z.nav};isolation:isolate;display:flex;gap:8px;align-items:center;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:rgba(255,255,255,.94);border-top:1px solid rgba(142,142,147,.25)}
html[data-theme="dark"] .tma-channelbar{background:rgba(33,33,33,.95)}
.tma-primary{background:${TMA.color.accent};color:#fff;border-radius:12px;padding:0 20px;font-weight:600;flex:1}
.tma-ghostbtn{border:1px solid rgba(142,142,147,.5);border-radius:12px;padding:0 16px}
.tma-section{padding:14px 16px;display:flex;flex-direction:column;gap:8px}
.tma-mediagrid{display:grid;grid-template-columns:repeat(3,1fr);gap:3px}
.tma-mediagrid div{aspect-ratio:1;border-radius:6px}
.tma-setrow{display:flex;align-items:center;gap:10px;min-height:52px;border-bottom:1px solid rgba(142,142,147,.2)}
.tma-setrow span{flex:1}
.tma-switch{width:52px;height:32px;min-height:32px;border-radius:999px;background:rgba(142,142,147,.4);position:relative;transition:background 200ms;flex:none}
.tma-switch::after{content:"";position:absolute;top:2px;left:2px;width:28px;height:28px;border-radius:50%;background:#fff;transition:transform 220ms ${TMA.motion.easeOutBack};box-shadow:0 1px 4px rgba(0,0,0,.3)}
.tma-switch[aria-checked="true"]{background:${TMA.color.success}}
.tma-switch[aria-checked="true"]::after{transform:translateX(20px)}
.tma-typing{align-self:flex-start;background:#fff;border-radius:17px;border-bottom-left-radius:6px;padding:12px 14px;display:flex;gap:4px}
html[data-theme="dark"] .tma-typing{background:${TMA.color.bubbleInDark}}
.tma-typing i{width:7px;height:7px;border-radius:50%;background:${TMA.color.secondary};animation:tmaBlink 1.1s infinite}
.tma-typing i:nth-child(2){animation-delay:.18s}.tma-typing i:nth-child(3){animation-delay:.36s}
@keyframes tmaBlink{0%,60%,100%{opacity:.3;transform:translateY(0)}30%{opacity:1;transform:translateY(-3px)}}
.tma-overlay{position:absolute;inset:0;z-index:${TMA.z.overlay};isolation:isolate;background:rgba(0,0,0,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:#fff}
.tma-overlay .big{width:82%;height:52%;border-radius:16px;background:linear-gradient(160deg,#7EC8E3,#2B86FD 55%,#0B3D66);display:grid;place-items:center;font-size:64px;transition:transform 240ms}
.tma-empty{text-align:center;color:${TMA.color.secondary};padding:36px 20px}
.tma-selbar{flex:none;position:relative;z-index:${TMA.z.nav};display:flex;align-items:center;gap:8px;padding:6px 12px;background:rgba(255,255,255,.95);border-top:1px solid rgba(142,142,147,.25)}
html[data-theme="dark"] .tma-selbar{background:rgba(33,33,33,.96)}
@media (prefers-reduced-motion:reduce){.tma *{animation-duration:.01ms!important;transition-duration:.01ms!important}}
`;

const STICKER_SVG: Record<string, string> = {
  wave: '👋', heart: '💙', star: '⭐', rocket: '🚀', cat: '🐱', coffee: '☕', check: '✅', party: '🎊',
};
const CATS: [string, string][] = [['all', '全部'], ['unread', '未读'], ['private', '私聊'], ['group', '群组'], ['channel', '频道']];
const REPLIES = ['收到！', '哈哈，确实', '好，就这么定', '我刚想跟你说这件事', '马上回你'];
const nowTime = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const previewOf = (m: Msg | undefined): string => {
  if (!m) return '暂无消息';
  const who = m.from === 'me' ? '你: ' : m.sender ? `${m.sender}: ` : '';
  const body = m.kind === 'voice' ? '🎤 语音消息' : m.kind === 'image' ? '🖼 图片' : m.kind === 'sticker' ? '贴纸' : m.kind === 'file' ? `📎 ${m.fileName ?? '文件'}` : m.text;
  return who + body;
};

const mod: AppModule = {
  mount(container, ctx) {
    let state: TmaState = loadState(ctx.storage);
    const reducedLocal = { v: ctx.storage.get<boolean>('reducedLocal', false) };
    const soundLocal = { v: ctx.storage.get<boolean>('soundLocal', true) };
    const reduced = () => ctx.motion.reduced || reducedLocal.v;
    const dur = (ms: number) => (reduced() ? 1 : Math.round(ms / Math.max(0.1, ctx.motion.speed)));
    const hashId = new URLSearchParams(location.hash.replace(/^#\/?\??/, '')).get('id');
    let activeId = hashId && state.convs.some((c) => c.id === hashId) ? hashId : ctx.storage.get<string>('activeId', 'p-lin');
    if (!state.convs.some((c) => c.id === activeId)) activeId = state.convs[0]?.id ?? 'p-lin';
    let screen = ['list', 'chat', 'info', 'settings', 'contacts'].includes(ctx.screen) ? ctx.screen : 'list';
    let cat = 'all'; let query = ''; let editMode = false;
    let replyTo: Msg | null = null; let panel: '' | 'emoji' | 'sticker' = '';
    let chatSearch = ''; let showChatSearch = false;
    let destroyed = false; let replyIdx = 0;
    const timers = new Set<number>(); const intervals = new Set<number>();
    const later = (fn: () => void, ms: number) => { const t = window.setTimeout(() => { timers.delete(t); if (!destroyed) fn(); }, ms); timers.add(t); };
    const every = (fn: () => void, ms: number) => { const t = window.setInterval(() => { if (!destroyed && !document.hidden) fn(); }, ms); intervals.add(t); return t; };
    const stopEvery = (t: number) => { clearInterval(t); intervals.delete(t); };

    const style = h('style', {}, CSS);
    const root = h('div', { class: 'tma', testid: 'tma-root' });
    root.dataset.transitionMs = String(dur(TMA.motion.pushMs));
    container.replaceChildren(style, root);
    const conv = (): Conv => state.convs.find((c) => c.id === activeId) ?? (state.convs[0] as Conv);
    const msgs = (): Msg[] => state.messages[activeId] ?? [];
    const persist = () => { saveState(ctx.storage, state); ctx.storage.set('activeId', activeId); };
    const report = () => ctx.onState({
      app: 'telegram', screen, activeId, convCount: state.convs.length,
      messageCount: msgs().length, unreadTotal: unreadTotal(state),
      selectedCount: state.selected.length, subscribed: conv()?.subscribed ?? null,
      convType: conv()?.type, reduced: reduced(),
    });
    const syncId = () => {
      const [path, qs] = location.hash.split('?');
      const p = new URLSearchParams(qs ?? '');
      p.set('app', 'telegram'); p.set('screen', screen); p.set('id', activeId);
      history.replaceState(null, '', `${path ?? '#/'}?${p.toString()}`);
    };
    const nav = (id: string, dir: 'push' | 'pop' = 'push') => {
      screen = id; ctx.setScreen(id); syncId(); render(dir);
    };
    const openConv = (id: string, fromEl?: HTMLElement) => {
      const fromRect = fromEl?.getBoundingClientRect();
      activeId = id; markRead(state, id); replyTo = null; panel = ''; chatSearch = ''; showChatSearch = false;
      persist(); nav('chat');
      if (fromRect && !reduced()) {
        const target = root.querySelector<HTMLElement>('[data-testid="tma-head-avatar"]');
        if (target) {
          const b = target.getBoundingClientRect();
          const clone = h('div', { class: 'tma-avatar', 'aria-hidden': 'true' }, conv().initials);
          clone.style.cssText = `position:fixed;left:${fromRect.left}px;top:${fromRect.top}px;width:${fromRect.width}px;height:${fromRect.height}px;background:${conv().color};z-index:999;pointer-events:none;font-size:20px`;
          document.body.append(clone);
          clone.animate([
            { transform: 'none' },
            { transform: `translate(${b.left - fromRect.left}px,${b.top - fromRect.top}px) scale(${b.width / fromRect.width})` },
          ], { duration: dur(TMA.motion.pushMs), easing: TMA.motion.sharedCurve, fill: 'both' }).onfinish = () => clone.remove();
        }
      }
    };
    const avatar = (c: Conv, size: number, testid?: string): HTMLElement => {
      const a = h('div', { class: 'tma-avatar', 'aria-hidden': 'true', ...(testid ? { testid } : {}) }, c.initials);
      a.style.cssText = `width:${size}px;height:${size}px;background:${c.color};font-size:${Math.round(size * 0.42)}px`;
      if (c.online && c.type === 'private') a.append(h('span', { class: 'tma-online' }));
      return a;
    };
    const toast = (m: string) => { ctx.feedback.toast(m); if (soundLocal.v) ctx.feedback.sound(); };

    function tabbar(): HTMLElement {
      const items: [string, string, string][] = [['list', '💬', 'Chats'], ['contacts', '👤', 'Contacts'], ['settings', '⚙️', 'Settings']];
      const idx = Math.max(0, items.findIndex(([id]) => id === screen));
      const bar = h('nav', { class: 'tma-tabbar', 'aria-label': 'Messenger 导航', testid: 'tma-tabbar' });
      const ind = h('div', { class: 'tma-indicator', 'aria-hidden': 'true', testid: 'tma-tab-indicator' });
      ind.style.width = 'calc(33.333% - 16px)';
      ind.style.left = '8px';
      ind.style.transform = `translateX(calc(${idx * 100}% + ${idx * 16}px))`;
      ind.dataset.indicatorMs = String(reduced() ? 1 : TMA.glass.indicatorMs);
      bar.append(ind);
      for (const [id, ic, label] of items) {
        const b = h('button', { class: 'tma-tab', type: 'button', testid: `tma-tab-${id}`, 'aria-label': label, ...(screen === id ? { 'aria-current': 'page' } : {}) },
          h('span', { class: 'ic', 'aria-hidden': 'true' }, ic), h('span', {}, label));
        if (id === 'list' && unreadTotal(state) > 0) {
          const bd = h('span', { class: 'tma-badge', testid: 'tma-unread-total' }, String(unreadTotal(state)));
          bd.style.cssText = 'position:absolute;top:2px;right:calc(50% - 26px)';
          b.append(bd);
        }
        b.addEventListener('click', () => nav(id, 'pop'));
        bar.append(b);
      }
      return bar;
    }

    function renderList(): HTMLElement {
      const wrap = h('div', { style: 'display:flex;flex-direction:column;height:100%' });
      const search = h('input', { class: 'tma-search', type: 'search', placeholder: '搜索', 'aria-label': '搜索会话', testid: 'tma-search', value: query }) as HTMLInputElement;
      const listEl = h('div', { class: 'tma-scroll', testid: 'tma-list' });
      const pull = h('div', { class: 'tma-pull', 'aria-hidden': 'true' }, '下拉刷新');
      const draw = () => {
        listEl.replaceChildren(pull);
        const shown = state.convs.filter((c) => !c.archived)
          .filter((c) => cat === 'all' || (cat === 'unread' ? c.unread > 0 : c.type === cat))
          .filter((c) => c.name.includes(query))
          .sort((a, b) => Number(b.pinned) - Number(a.pinned));
        if (!shown.length) listEl.append(h('div', { class: 'tma-empty' }, '没有符合条件的会话'));
        for (const c of shown) {
          const last = lastMessage(state, c.id);
          const actions = h('div', { class: 'tma-rowactions' },
            btn(c.pinned ? '取消置顶' : '置顶', '', () => { togglePinConv(state, c.id); persist(); draw(); report(); }, `tma-pin-${c.id}`),
            btn('归档', '', () => { archiveConv(state, c.id); persist(); toast('已归档'); draw(); report(); }, `tma-archive-${c.id}`),
            btn('删除', '', () => { deleteConv(state, c.id); persist(); toast('会话已删除'); draw(); report(); }, `tma-delconv-${c.id}`));
          (actions.children[0] as HTMLElement).style.background = '#8E8E93';
          (actions.children[1] as HTMLElement).style.background = '#F2994A';
          (actions.children[2] as HTMLElement).style.background = TMA.color.danger;
          const main = h('div', { class: 'tma-rowmain' },
            h('div', { class: 'tma-rowline' },
              h('span', { class: 'tma-name' }, `${c.pinned ? '📌 ' : ''}${c.name}${c.type === 'channel' ? ' 📣' : c.type === 'group' ? ' 👥' : ''}`),
              h('span', { class: 'tma-time' }, last?.time ?? '')),
            h('div', { class: 'tma-rowline' },
              h('span', { class: `tma-preview${c.typing ? ' typing' : ''}`, style: 'flex:1' }, c.typing ? '正在输入…' : previewOf(last)),
              ...(c.muted ? [h('span', { 'aria-label': '免打扰' }, '🔕')] : []),
              ...(c.unread > 0 ? [h('span', { class: `tma-badge${c.muted ? ' muted' : ''}`, testid: `tma-badge-${c.id}` }, String(c.unread))] : [])));
          const row = h('div', {
            class: `tma-row${c.pinned ? ' pinned' : ''}`, role: 'button', tabindex: 0,
            'aria-label': `打开${c.name}`, testid: `tma-conv-${c.id}`,
          }, avatar(c, TMA.size.avatar), main);
          if (editMode) {
            const del = btn('删除', 'tma-ghostbtn', (e?: Event) => { e?.stopPropagation(); deleteConv(state, c.id); persist(); draw(); report(); }, `tma-editdel-${c.id}`);
            del.style.color = TMA.color.danger;
            row.append(del);
          }
          let sx = 0, dx = 0, dragged = false;
          row.addEventListener('pointerdown', (e) => { sx = e.clientX; dx = 0; dragged = false; });
          row.addEventListener('pointermove', (e) => {
            if (!sx) return;
            dx = Math.min(0, Math.max(-168, e.clientX - sx));
            if (Math.abs(dx) > 8) dragged = true;
            row.style.transform = `translateX(${dx}px)`;
          });
          row.addEventListener('pointerup', () => {
            row.style.transition = reduced() ? 'none' : `transform ${dur(220)}ms ${TMA.motion.easeOutBack}`;
            row.style.transform = dx < -60 ? 'translateX(-168px)' : '';
            later(() => { row.style.transition = ''; }, 260);
            sx = 0;
          });
          row.addEventListener('click', (e) => {
            if (dragged || (e.target as HTMLElement).closest('.tma-rowactions')) return;
            openConv(c.id, row.querySelector('.tma-avatar') as HTMLElement);
          });
          row.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openConv(c.id); } });
          listEl.append(h('div', { class: 'tma-rowwrap' }, actions, row));
        }
      };
      search.addEventListener('input', () => { query = search.value; draw(); });
      // pull to refresh (damping 0.5)
      let py = 0, pulling = false;
      listEl.addEventListener('pointerdown', (e) => { if (listEl.scrollTop <= 0) { py = e.clientY; pulling = true; } });
      listEl.addEventListener('pointermove', (e) => {
        if (!pulling) return;
        const off = pullOffset(e.clientY - py);
        pull.style.height = `${off}px`;
        pull.textContent = off > TMA.motion.pullThreshold ? '释放刷新' : '下拉刷新';
      });
      listEl.addEventListener('pointerup', (e) => {
        if (pulling && pullOffset(e.clientY - py) > TMA.motion.pullThreshold) doRefresh();
        pull.style.height = '0'; pulling = false;
      });
      const doRefresh = () => {
        toast('已刷新');
        const b = root.querySelector('[data-testid="tma-unread-total"]') as HTMLElement | null;
        if (b) badgePop(b, reduced());
        draw(); report();
      };
      const cats = h('div', { class: 'tma-cats', role: 'tablist', 'aria-label': '会话分类' },
        ...CATS.map(([id, label]) => {
          const b = btn(label, 'tma-chip', () => { cat = id; render('pop'); }, `tma-cat-${id}`);
          b.setAttribute('aria-pressed', String(cat === id));
          return b;
        }));
      wrap.append(
        h('div', { class: 'tma-top' },
          btn(editMode ? '完成' : '编辑', '', () => { editMode = !editMode; render('pop'); }, 'tma-edit'),
          h('h2', {}, 'Messenger'),
          btn('⟳', 'tma-icon', doRefresh, 'tma-refresh'),
          btn('✎', 'tma-icon', () => {
            const id = `p-new-${Date.now()}`;
            state.convs.unshift({ id, name: `新朋友 ${state.convs.length}`, type: 'private', initials: '新', color: '#0088CC', unread: 0, pinned: false, muted: false, archived: false, online: true, typing: false, lastSeen: '在线', members: 2 });
            state.messages[id] = [];
            persist(); openConv(id);
          }, 'tma-new')),
        h('div', { style: 'padding:0 12px 4px;flex:none' }, search),
        cats, listEl, tabbar());
      (wrap.querySelector('[data-testid="tma-refresh"]') as HTMLElement).setAttribute('aria-label', '刷新');
      (wrap.querySelector('[data-testid="tma-new"]') as HTMLElement).setAttribute('aria-label', '新建会话');
      draw();
      return wrap;
    }

    function renderContacts(): HTMLElement {
      const wrap = h('div', { style: 'display:flex;flex-direction:column;height:100%' });
      const list = h('div', { class: 'tma-scroll', testid: 'tma-contacts' });
      for (const name of MEMBERS) {
        const target = state.convs.find((c) => c.type === 'private' && c.name === name);
        const row = h('div', { class: 'tma-row', role: 'button', tabindex: 0, 'aria-label': `与${name}聊天`, testid: `tma-contact-${name}` },
          avatar({ initials: name[0] ?? '?', color: '#0088CC', online: true, type: 'private' } as Conv, TMA.size.avatar),
          h('div', { class: 'tma-rowmain' }, h('span', { class: 'tma-name' }, name),
            h('span', { class: 'tma-preview' }, target?.lastSeen ?? '最近在线')));
        const go = () => { if (target) openConv(target.id); else toast(`${name} 暂无会话`); };
        row.addEventListener('click', go);
        row.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
        list.append(row);
      }
      wrap.append(h('div', { class: 'tma-top' }, h('h2', {}, 'Contacts')), list, tabbar());
      return wrap;
    }

    function ticks(m: Msg): HTMLElement {
      const t = h('span', { class: `tma-ticks${m.status === 'read' ? ' read' : ''}`, testid: `tma-ticks-${m.id}`, 'aria-label': m.status ?? '' },
        m.status === 'sending' ? '◷' : m.status === 'sent' ? '✓' : '✓✓');
      t.dataset.status = m.status ?? '';
      return t;
    }
    function richText(text: string): (Node | string)[] {
      return text.split(/(@\S+)/g).map((p) => (p.startsWith('@') ? h('span', { class: 'tma-mention' }, p) : p));
    }
    function bubbleBody(m: Msg): HTMLElement {
      const meta = h('span', { class: 'tma-meta' },
        ...(m.edited ? [h('span', {}, '已编辑')] : []),
        ...(m.silent ? [h('span', { 'aria-label': '静默发送' }, '🔕')] : []),
        h('span', {}, m.time),
        ...(m.from === 'me' && m.status ? [ticks(m)] : []));
      if (m.kind === 'emoji') return h('div', {}, h('div', { class: 'tma-bigemoji', testid: 'tma-bigemoji' }, m.text), meta);
      if (m.kind === 'sticker') {
        const s = h('div', { class: 'tma-sticker', testid: 'tma-sticker-msg', role: 'img', 'aria-label': `贴纸 ${m.text}` },
          h('span', { style: 'font-size:96px;line-height:1' }, STICKERS.includes(m.text.replace('sticker-', '')) ? (STICKER_SVG[m.text.replace('sticker-', '')] ?? '⭐') : '⭐'));
        if (!reduced()) s.animate([{ transform: 'scale(.6) rotate(-8deg)' }, { transform: 'scale(1.08) rotate(3deg)' }, { transform: 'scale(1)' }], { duration: dur(600), easing: TMA.motion.easeOutBack });
        return h('div', {}, s, meta);
      }
      if (m.kind === 'image') {
        const img = btn('🏔', 'tma-image', () => showImage(), 'tma-image-msg');
        img.setAttribute('aria-label', `图片：${m.text}，点击放大`);
        return h('div', {}, img, h('div', {}, m.text, meta));
      }
      if (m.kind === 'voice') {
        const total = m.duration ?? 8;
        const bars = h('span', { class: 'tma-bars', 'aria-hidden': 'true' },
          ...Array.from({ length: 22 }, (_, i) => { const b = h('i', {}); b.style.height = `${6 + ((i * 7) % 16)}px`; return b; }));
        const label = h('span', { testid: 'tma-voice-progress' }, `0:00 / 0:${String(total).padStart(2, '0')}`);
        let playing = false; let elapsed = 0; let iv = 0;
        const play = btn('▶', 'play', () => {
          if (playing) { playing = false; play.textContent = '▶'; stopEvery(iv); return; }
          playing = true; play.textContent = '⏸';
          iv = every(() => {
            elapsed = Math.min(total, elapsed + 0.25);
            label.textContent = `0:${String(Math.floor(elapsed)).padStart(2, '0')} / 0:${String(total).padStart(2, '0')}`;
            [...bars.children].forEach((b, i) => b.classList.toggle('on', i / 22 <= elapsed / total));
            if (elapsed >= total) { playing = false; play.textContent = '▶'; stopEvery(iv); elapsed = 0; }
          }, 250);
        }, 'tma-voice-play');
        play.setAttribute('aria-label', '播放语音');
        return h('div', { class: 'tma-bubble' }, h('div', { class: 'tma-voice' }, play, h('div', { style: 'flex:1' }, bars, label)), meta);
      }
      if (m.kind === 'file') {
        const dl = btn('⬇', 'fic', () => toast('模拟下载完成'), 'tma-file-download');
        dl.setAttribute('aria-label', `下载 ${m.fileName ?? '文件'}`);
        return h('div', { class: 'tma-bubble' }, h('div', { class: 'tma-file' }, dl,
          h('div', {}, h('div', { style: 'font-weight:600' }, m.fileName ?? m.text), h('div', { class: 'tma-preview' }, m.fileSize ?? ''))), meta);
      }
      const body = h('div', { class: 'tma-bubble' });
      if (m.sender && conv().type !== 'private') body.append(h('div', { class: 'tma-sender' }, m.sender));
      if (m.forwarded) body.append(h('div', { class: 'tma-preview' }, '转发消息'));
      if (m.replyTo) body.append(h('div', { class: 'tma-quote', testid: 'tma-quote' }, h('b', {}, m.replyTo.sender), m.replyTo.text));
      body.append(h('span', {}, ...richText(m.text)), meta);
      return body;
    }
    function showImage(): void {
      let scale = 1;
      const big = h('div', { class: 'big', 'aria-hidden': 'true' }, '🏔');
      const ov = h('div', { class: 'tma-overlay', role: 'dialog', 'aria-label': '图片预览', testid: 'tma-image-overlay' }, big,
        h('div', { style: 'display:flex;gap:10px' },
          btn('－ 缩小', 'tma-ghostbtn', () => { scale = Math.max(0.6, scale - 0.25); big.style.transform = `scale(${scale})`; }, 'tma-zoom-out'),
          btn('＋ 放大', 'tma-ghostbtn', () => { scale = Math.min(2.4, scale + 0.25); big.style.transform = `scale(${scale})`; }, 'tma-zoom-in'),
          btn('关闭', 'tma-ghostbtn', () => ov.remove(), 'tma-image-close')));
      root.append(ov);
      (ov.querySelector('[data-testid="tma-image-close"]') as HTMLElement).focus();
    }
    function contextMenu(m: Msg, trigger?: HTMLElement): void {
      const items: [string, string, () => void, boolean?][] = [
        ['copy', '📋 复制', () => { void navigator.clipboard?.writeText(m.text).catch(() => undefined); toast('已复制'); }],
        ['reply', '↩ 回复', () => { replyTo = m; render('pop'); }],
        ['forward', '➡ 转发', () => {
          const target = state.convs.find((c) => c.type === 'private' && c.id !== activeId);
          if (target) { const f = sendMessage(state, target.id, m.text, {}, nowTime()); if (f) f.forwarded = true; persist(); }
          toast(`已转发给 ${target?.name ?? ''}`); report();
        }],
        ['pin', m.pinned ? '📌 取消置顶' : '📌 置顶', () => { togglePinMessage(state, activeId, m.id); persist(); render('pop'); }],
        ['select', '☑ 多选', () => { toggleSelect(state, m.id); persist(); render('pop'); }],
        ['delete', '🗑 删除', () => { deleteMessage(state, activeId, m.id); persist(); toast('消息已删除'); render('pop'); }, true],
      ];
      const menu = h('div', { class: 'tma-menu', role: 'menu', 'aria-label': '消息操作', testid: 'tma-context-menu' });
      const wrap = h('div', { class: 'tma-menuwrap', testid: 'tma-menu-wrap' }, menu);
      const closeMenu = (restoreFocus = true) => {
        wrap.remove();
        if (restoreFocus && trigger?.isConnected) trigger.focus({ preventScroll: true });
      };
      (wrap as HTMLElement & { __closeMenu?: () => void }).__closeMenu = () => closeMenu(false);
      for (const [id, label, fn, danger] of items) {
        const b = btn(label, danger ? 'danger' : '', () => {
          closeMenu();
          fn();
          // actions that re-render replace the row; refocus the same message
          const again = root.querySelector<HTMLElement>(`[data-testid="tma-msg"][data-id="${m.id}"]`);
          if (again && document.activeElement === document.body) again.focus({ preventScroll: true });
        }, `tma-menu-${id}`);
        b.setAttribute('role', 'menuitem');
        menu.append(b);
      }
      wrap.addEventListener('click', (e) => { if (e.target === wrap) closeMenu(); });
      wrap.addEventListener('keydown', (e) => {
        const itemEls = [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')];
        const at = itemEls.indexOf(document.activeElement as HTMLElement);
        if (e.key === 'Escape') { e.preventDefault(); closeMenu(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); itemEls[(at + 1) % itemEls.length]?.focus({ preventScroll: true }); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); itemEls[(at - 1 + itemEls.length) % itemEls.length]?.focus({ preventScroll: true }); }
      });
      root.append(wrap);
      if (!reduced()) menu.animate([{ transform: 'scale(.86)', opacity: 0, filter: 'blur(6px)' }, { transform: 'scale(1)', opacity: 1, filter: 'blur(0)' }], { duration: dur(220), easing: TMA.motion.easeOutBack, fill: 'both' });
      (menu.querySelector('button') as HTMLElement | null)?.focus({ preventScroll: true });
    }

    function renderChat(): HTMLElement {
      const c = conv();
      const wrap = h('div', { style: 'display:flex;flex-direction:column;height:100%' });
      const titleBtn = h('button', { type: 'button', testid: 'tma-title', 'aria-label': `${c.name} 信息`, style: 'display:flex;align-items:center;gap:10px;flex:1;text-align:left;padding:0' },
        avatar(c, TMA.size.avatarSmall, 'tma-head-avatar'),
        h('span', { style: 'display:flex;flex-direction:column' },
          h('strong', { style: 'font-size:17px' }, `${c.name}${c.type === 'channel' ? ' 📣' : c.type === 'group' ? ' 👥' : ''}`),
          h('small', { style: `color:${c.typing ? TMA.color.accent : TMA.color.secondary};font-size:13px`, testid: 'tma-presence' },
            c.type === 'channel' ? `${c.members.toLocaleString()} 位订阅者` : c.type === 'group' ? `${c.members} 位成员` : c.lastSeen)));
      titleBtn.addEventListener('click', () => nav('info'));
      const moreBtn = btn('⋯', 'tma-icon', () => {
        const menu = h('div', { class: 'tma-menu', role: 'menu', testid: 'tma-more-menu' },
          btn('ℹ️ 查看信息', '', () => { wrapMenu.remove(); nav('info'); }, 'tma-more-info'),
          btn(c.muted ? '🔔 取消免打扰' : '🔕 免打扰', '', () => { toggleMute(state, c.id); persist(); wrapMenu.remove(); toast(c.muted ? '已开启免打扰' : '已取消免打扰'); render('pop'); }, 'tma-more-mute'),
          btn('🧹 清空记录', 'danger', () => { clearHistory(state, c.id); persist(); wrapMenu.remove(); toast('记录已清空'); render('pop'); }, 'tma-more-clear'));
        const wrapMenu = h('div', { class: 'tma-menuwrap' }, menu);
        wrapMenu.addEventListener('click', (e) => { if (e.target === wrapMenu) wrapMenu.remove(); });
        root.append(wrapMenu);
      }, 'tma-more');
      moreBtn.setAttribute('aria-label', '更多');
      const searchBtn = btn('🔍', 'tma-icon', () => { showChatSearch = !showChatSearch; render('pop'); }, 'tma-chat-search-btn');
      searchBtn.setAttribute('aria-label', '搜索消息');
      const pinBtn = btn('📌', 'tma-icon', () => { const v = togglePinConv(state, c.id); persist(); toast(v ? '会话已置顶' : '已取消置顶'); report(); }, 'tma-head-pin');
      pinBtn.setAttribute('aria-label', '置顶会话');
      const backBtn = btn('‹', 'tma-icon', () => nav('list', 'pop'), 'tma-back');
      backBtn.setAttribute('aria-label', '返回会话列表');
      backBtn.style.fontSize = '30px';
      wrap.append(h('div', { class: 'tma-top' }, backBtn, titleBtn, searchBtn, pinBtn, moreBtn));
      if (showChatSearch) {
        const inp = h('input', { class: 'tma-search', type: 'search', placeholder: '搜索本会话消息', 'aria-label': '搜索本会话消息', testid: 'tma-chat-search', value: chatSearch }) as HTMLInputElement;
        const count = h('span', { testid: 'tma-chat-search-count', 'aria-live': 'polite' }, '');
        inp.addEventListener('input', () => {
          chatSearch = inp.value;
          const nFound = chatSearch ? msgs().filter((m) => m.text.includes(chatSearch)).length : 0;
          count.textContent = chatSearch ? `${nFound} 条` : '';
        });
        wrap.append(h('div', { style: 'display:flex;gap:8px;align-items:center;padding:6px 12px;flex:none' }, inp, count));
      }
      const pinnedMsg = msgs().find((m) => m.pinned);
      if (pinnedMsg) wrap.append(h('div', { class: 'tma-pinnedbar', testid: 'tma-pinned-bar' }, h('span', {}, '📌'), h('span', { style: 'flex:1' }, `置顶消息：${pinnedMsg.text}`)));
      if (c.type === 'group' && c.announcement) wrap.append(h('div', { class: 'tma-pinnedbar', testid: 'tma-announcement' }, h('span', {}, '📢'), h('span', { style: 'flex:1' }, `群公告：${c.announcement}`)));

      const list = h('div', { class: 'tma-chatbg', testid: 'tma-msg-list', 'aria-live': 'polite' });
      const countEl = h('span', { testid: 'tma-msg-count', 'aria-hidden': 'true', style: 'position:absolute;left:-9999px' }, String(msgs().length));
      list.append(countEl);
      for (const m of msgs()) {
        if (m.kind === 'system') { list.append(h('div', { class: 'tma-system', testid: 'tma-system-msg' }, m.text)); continue; }
        const mark = h('span', { class: 'tma-replymark', 'aria-hidden': 'true' }, '↩');
        const summary = m.kind === 'voice' ? '语音消息' : m.kind === 'sticker' ? '贴纸' : m.kind === 'image' ? `图片：${m.text}` : m.kind === 'file' ? `文件 ${m.fileName ?? m.text}` : m.text;
        const row = h('div', { class: `tma-msgrow ${m.from}`, testid: 'tma-msg', 'data-id': m.id, tabindex: 0, 'aria-label': `${m.from === 'me' ? '我' : m.sender ?? c.name}，${m.time}，${summary}` });
        const inner = h('div', { style: 'position:relative;max-width:100%' }, bubbleBody(m),
          ...(m.reaction ? [h('span', { class: 'tma-reaction', testid: 'tma-reaction' }, m.reaction)] : []),
          ...(state.selected.includes(m.id) ? [h('span', { class: 'tma-reaction', style: 'right:auto;left:-8px;background:#0088CC;color:#fff' }, '✓')] : []));
        row.append(inner, mark);
        // swipe-left to reply (56px threshold) + long-press menu (150ms) + dblclick reaction
        let sx = 0, sy = 0, dx = 0, lpTimer = 0, lpFired = false, lpPending = false;
        let samples: { x: number; t: number }[] = [];
        const endVelocity = (): number => {
          // leftward speed (px/ms) over the last 100ms of the gesture
          const last = samples[samples.length - 1];
          if (!last) return 0;
          const first = samples.find((s) => last.t - s.t <= 100) ?? last;
          const dt = last.t - first.t;
          if (dt <= 0) return first.x > last.x ? Number.POSITIVE_INFINITY : 0;
          return (first.x - last.x) / dt;
        };
        row.addEventListener('pointerdown', (e) => {
          sx = e.clientX; sy = e.clientY; dx = 0; lpFired = false; lpPending = true;
          samples = [{ x: e.clientX, t: e.timeStamp }];
          lpTimer = window.setTimeout(() => {
            if (!lpPending) return;
            lpFired = true;
            inner.style.transform = `scale(${TMA.motion.longPressScale})`;
            ctx.feedback.vibrate();
            later(() => { inner.style.transform = ''; if (lpPending) contextMenu(m, row); }, reduced() ? 1 : 90);
          }, TMA.motion.longPressMs);
        });
        row.addEventListener('pointermove', (e) => {
          if (!sx) return;
          dx = e.clientX - sx;
          samples.push({ x: e.clientX, t: e.timeStamp });
          if (samples.length > 24) samples.shift();
          if (!longPressWithinTolerance(dx, e.clientY - sy)) { lpPending = false; clearTimeout(lpTimer); }
          if (dx < 0 && Math.abs(dx) > Math.abs(e.clientY - sy)) {
            inner.style.transform = `translateX(${Math.max(-110, dx)}px)`;
            mark.style.opacity = String(Math.min(1, Math.abs(dx) / TMA.motion.swipeReplyPx));
            mark.style.background = swipeReplyTriggered(dx, endVelocity()) ? TMA.color.accent : 'rgba(142,142,147,.45)';
          }
        });
        const release = () => {
          clearTimeout(lpTimer);
          lpPending = false;
          if (!lpFired && swipeReplyTriggered(dx, endVelocity()) && canWrite(state, activeId)) {
            replyTo = m; ctx.feedback.vibrate(); render('pop');
            return;
          }
          inner.style.transition = reduced() ? 'none' : `transform ${dur(240)}ms ${TMA.motion.easeOutBack}`;
          inner.style.transform = ''; mark.style.opacity = '0';
          later(() => { inner.style.transition = ''; }, 280);
          sx = 0; dx = 0; samples = [];
        };
        row.addEventListener('pointerup', release);
        row.addEventListener('pointercancel', release);
        row.addEventListener('contextmenu', (e) => { e.preventDefault(); contextMenu(m, row); });
        row.addEventListener('dblclick', () => { toggleReaction(state, activeId, m.id); persist(); render('pop'); });
        row.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') contextMenu(m, row);
          if (e.key.toLowerCase() === 'r' && canWrite(state, activeId)) { replyTo = m; render('pop'); }
        });
        list.append(row);
      }
      if (c.typing && c.type === 'private') list.append(h('div', { class: 'tma-typing', testid: 'tma-typing', 'aria-label': '对方正在输入' }, h('i', {}), h('i', {}), h('i', {})));
      list.addEventListener('scroll', () => {
        const open = root.querySelector<HTMLElement & { __closeMenu?: () => void }>('[data-testid="tma-menu-wrap"]');
        open?.__closeMenu?.();
      }, { passive: true });
      // edge swipe-right back
      let ex = 0;
      list.addEventListener('pointerdown', (e) => { ex = e.clientX < 28 ? e.clientX : 0; });
      list.addEventListener('pointermove', (e) => { if (ex) wrap.style.transform = `translateX(${Math.max(0, (e.clientX - ex) * 0.6)}px)`; });
      list.addEventListener('pointerup', (e) => {
        const d = ex ? e.clientX - ex : 0;
        wrap.style.transform = ''; ex = 0;
        if (d > 90) nav('list', 'pop');
      });
      wrap.append(list);
      later(() => { list.scrollTop = list.scrollHeight; }, 30);

      if (state.selected.length) {
        wrap.append(h('div', { class: 'tma-selbar', testid: 'tma-selbar' },
          h('span', { testid: 'tma-selected-count', style: 'flex:1' }, `已选 ${state.selected.length} 条`),
          btn('删除所选', 'tma-ghostbtn', () => {
            for (const id of [...state.selected]) deleteMessage(state, activeId, id);
            state.selected = []; persist(); toast('已删除所选消息'); render('pop');
          }, 'tma-delete-selected'),
          btn('完成', 'tma-ghostbtn', () => { state.selected = []; persist(); render('pop'); }, 'tma-select-done')));
      }

      if (!canWrite(state, activeId)) {
        const sub = btn(c.subscribed ? '已订阅 ✓' : '订阅频道', 'tma-primary', () => {
          const v = toggleSubscribe(state, c.id); persist();
          toast(v ? '已订阅频道' : '已取消订阅'); render('pop');
        }, 'tma-subscribe');
        const mute = btn(c.muted ? '取消静音' : '静音', 'tma-ghostbtn', () => { toggleMute(state, c.id); persist(); render('pop'); }, 'tma-channel-mute');
        wrap.append(h('div', { class: 'tma-channelbar', testid: 'tma-channel-bar' }, sub, mute));
        return wrap;
      }

      if (replyTo) {
        wrap.append(h('div', { class: 'tma-replybar', testid: 'tma-reply-bar' },
          h('span', { style: 'flex:1' }, `回复 ${replyTo.from === 'me' ? '我' : replyTo.sender ?? c.name}：${replyTo.text}`),
          btn('✕', 'tma-icon', () => { replyTo = null; render('pop'); }, 'tma-reply-cancel')));
      }
      if (panel) wrap.append(renderPanel());
      wrap.append(renderComposer());
      return wrap;
    }

    function afterSend(msg: Msg, silent = false): void {
      persist(); render('pop');
      later(() => { advanceStatus(state, activeId, msg.id); persist(); syncTicks(msg); }, dur(420));
      later(() => { advanceStatus(state, activeId, msg.id); persist(); syncTicks(msg); report(); }, dur(1050));
      const c = conv();
      if (c.type === 'private' && !silent) {
        later(() => { c.typing = true; if (screen === 'chat') render('pop'); }, dur(700));
        later(() => {
          c.typing = false;
          const arr = state.messages[activeId] ?? (state.messages[activeId] = []);
          arr.push({ id: `m${++state.seq}`, convId: activeId, from: 'peer', kind: 'text', text: REPLIES[replyIdx++ % REPLIES.length] as string, time: nowTime() });
          persist(); if (screen === 'chat') render('pop'); report();
        }, dur(1900));
      }
      report();
    }
    function syncTicks(msg: Msg): void {
      const el = root.querySelector(`[data-testid="tma-ticks-${msg.id}"]`) as HTMLElement | null;
      if (el) {
        el.textContent = msg.status === 'sending' ? '◷' : msg.status === 'sent' ? '✓' : '✓✓';
        el.classList.toggle('read', msg.status === 'read');
        el.dataset.status = msg.status ?? '';
      }
    }
    function doSend(text: string, opts: { silent?: boolean; kind?: Msg['kind'] } = {}): void {
      const singleEmoji = !opts.kind && /^\p{Extended_Pictographic}\uFE0F?$/u.test(text.trim());
      const msg = sendMessage(state, activeId, text, {
        kind: opts.kind ?? (singleEmoji ? 'emoji' : undefined), silent: opts.silent,
        ...(replyTo ? { replyTo: { id: replyTo.id, sender: replyTo.from === 'me' ? '我' : replyTo.sender ?? conv().name, text: replyTo.text } } : {}),
      }, nowTime());
      replyTo = null; panel = '';
      if (!msg) { toast('频道为只读，无法发送'); return; }
      if (opts.silent) toast('已静默发送');
      afterSend(msg, opts.silent);
    }
    function renderPanel(): HTMLElement {
      const tabs = h('div', { class: 'tma-paneltabs' },
        btn('😀 Emoji', 'tma-chip', () => { panel = 'emoji'; render('pop'); }, 'tma-panel-emoji'),
        btn('🎨 贴纸', 'tma-chip', () => { panel = 'sticker'; render('pop'); }, 'tma-panel-sticker'));
      (tabs.children[0] as HTMLElement).setAttribute('aria-pressed', String(panel === 'emoji'));
      (tabs.children[1] as HTMLElement).setAttribute('aria-pressed', String(panel === 'sticker'));
      const body = panel === 'emoji'
        ? h('div', { class: 'tma-emojigrid', testid: 'tma-emoji-grid' },
            ...EMOJIS.map((e, i) => btn(e, '', () => {
              const inp = root.querySelector('[data-testid="tma-input"]') as HTMLTextAreaElement | null;
              if (inp) { inp.value += e; inp.dispatchEvent(new Event('input')); inp.focus(); }
            }, `tma-emoji-${i}`)))
        : h('div', { class: 'tma-stickergrid', testid: 'tma-sticker-grid' },
            ...STICKERS.map((s) => {
              const b = btn(STICKER_SVG[s] ?? '⭐', '', () => doSend(s, { kind: 'sticker' }), `tma-sticker-${s}`);
              b.style.fontSize = '44px';
              b.setAttribute('aria-label', `发送贴纸 ${s}`);
              return b;
            }));
      const p = h('div', { class: 'tma-panel', testid: 'tma-panel' }, tabs, body);
      if (!reduced()) p.animate([{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: dur(240), easing: TMA.motion.pushCurve, fill: 'both' });
      return p;
    }
    function renderComposer(): HTMLElement {
      const input = h('textarea', {
        class: 'tma-input', rows: 1, placeholder: '消息', 'aria-label': '输入消息', testid: 'tma-input',
      }) as HTMLTextAreaElement;
      const sendBtn = h('button', { class: 'tma-send mic', type: 'button', testid: 'tma-send', 'aria-label': '录制语音，长按静默发送' }, '🎤') as HTMLButtonElement;
      let silentFired = false; let lp = 0;
      const refreshSend = () => {
        const has = input.value.trim().length > 0;
        sendBtn.textContent = has ? '➤' : '🎤';
        sendBtn.classList.toggle('mic', !has);
        sendBtn.setAttribute('aria-label', has ? '发送，长按静默发送' : '录制语音');
        sendBtn.dataset.mode = has ? 'send' : 'mic';
      };
      input.addEventListener('input', refreshSend);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (input.value.trim()) doSend(input.value); }
      });
      sendBtn.addEventListener('pointerdown', () => {
        silentFired = false;
        lp = window.setTimeout(() => {
          if (input.value.trim()) { silentFired = true; ctx.feedback.vibrate(); doSend(input.value, { silent: true }); }
        }, 480);
      });
      sendBtn.addEventListener('pointerup', () => clearTimeout(lp));
      sendBtn.addEventListener('pointerleave', () => clearTimeout(lp));
      sendBtn.addEventListener('click', () => {
        if (silentFired) { silentFired = false; return; }
        if (input.value.trim()) doSend(input.value);
        else {
          const msg = sendMessage(state, activeId, '语音消息', { kind: 'voice', duration: 5 }, nowTime());
          if (msg) afterSend(msg);
        }
      });
      const attach = btn('📎', 'tma-icon', () => {
        const msg = sendMessage(state, activeId, '行程单.pdf', { kind: 'file', fileName: '行程单.pdf', fileSize: '512 KB' }, nowTime());
        if (msg) afterSend(msg);
      }, 'tma-attach');
      attach.setAttribute('aria-label', '发送附件');
      const emojiBtn = btn('😀', 'tma-icon', () => { panel = panel === 'emoji' ? '' : 'emoji'; render('pop'); }, 'tma-emoji-btn');
      emojiBtn.setAttribute('aria-label', 'Emoji 面板');
      const stickerBtn = btn('🎨', 'tma-icon', () => { panel = panel === 'sticker' ? '' : 'sticker'; render('pop'); }, 'tma-sticker-btn');
      stickerBtn.setAttribute('aria-label', '贴纸面板');
      const mentionBtn = btn('@', 'tma-icon', () => {
        input.value += '@小林 ';
        input.dispatchEvent(new Event('input')); input.focus();
      }, 'tma-mention-btn');
      mentionBtn.setAttribute('aria-label', '提及成员');
      refreshSend();
      return h('div', { class: 'tma-composer', testid: 'tma-composer' }, attach, input, emojiBtn, stickerBtn,
        ...(conv().type === 'group' ? [mentionBtn] : []), sendBtn);
    }

    function renderInfo(): HTMLElement {
      const c = conv();
      const wrap = h('div', { style: 'display:flex;flex-direction:column;height:100%' });
      const back = btn('‹', 'tma-icon', () => nav('chat', 'pop'), 'tma-info-back');
      back.setAttribute('aria-label', '返回聊天'); back.style.fontSize = '30px';
      const pinnedMsg = msgs().find((m) => m.pinned);
      const media = h('div', { class: 'tma-mediagrid', testid: 'tma-media-grid', 'aria-label': '共享媒体' },
        ...Array.from({ length: 9 }, (_, i) => {
          const d = h('div', { 'aria-hidden': 'true' });
          d.style.background = `linear-gradient(140deg,hsl(${200 + i * 18} 80% 62%),hsl(${230 + i * 14} 75% 42%))`;
          return d;
        }));
      const muteSw = h('button', { class: 'tma-switch', type: 'button', role: 'switch', 'aria-checked': String(c.muted), 'aria-label': '免打扰', testid: 'tma-mute' });
      muteSw.addEventListener('click', () => { toggleMute(state, c.id); persist(); render('pop'); });
      const body = h('div', { class: 'tma-scroll' },
        h('div', { class: 'tma-section', style: 'align-items:center;text-align:center' },
          avatar(c, 92),
          h('strong', { style: 'font-size:22px', testid: 'tma-info-name' }, c.name),
          h('span', { class: 'tma-preview', testid: 'tma-info-meta' },
            c.type === 'channel' ? `${c.members.toLocaleString()} 位订阅者 · 频道只读` : c.type === 'group' ? `${c.members} 位成员` : c.lastSeen)),
        h('div', { class: 'tma-section' },
          h('div', { class: 'tma-setrow' }, h('span', {}, '免打扰'), muteSw),
          h('div', { class: 'tma-setrow' }, h('span', {}, pinnedMsg ? `置顶消息：${pinnedMsg.text}` : '暂无置顶消息')),
          ...(c.type === 'group' ? [
            h('div', { class: 'tma-setrow', testid: 'tma-members' }, h('span', {}, `成员：${MEMBERS.join('、')}`)),
            h('div', { class: 'tma-setrow' }, h('span', {}, `群公告：${c.announcement ?? '无'}`)),
            btn('管理员工具（演示）', 'tma-ghostbtn', () => toast('管理员工具为本地演示'), 'tma-admin'),
          ] : []),
          ...(c.type === 'channel' ? [
            btn(c.subscribed ? '已订阅 ✓' : '订阅频道', 'tma-primary', () => { toggleSubscribe(state, c.id); persist(); render('pop'); }, 'tma-info-subscribe'),
          ] : []),
          btn('清空聊天记录', 'tma-ghostbtn', () => { clearHistory(state, c.id); persist(); toast('记录已清空'); render('pop'); }, 'tma-clear')),
        h('div', { class: 'tma-section' }, h('strong', {}, '共享媒体'), media));
      (body.querySelector('[data-testid="tma-clear"]') as HTMLElement).style.color = TMA.color.danger;
      wrap.append(h('div', { class: 'tma-top' }, back, h('h2', {}, '信息')), body);
      return wrap;
    }

    function renderSettings(): HTMLElement {
      const wrap = h('div', { style: 'display:flex;flex-direction:column;height:100%' });
      const themeRow = h('div', { class: 'tma-setrow' }, h('span', {}, '主题'),
        ...(['light', 'dark', 'glass'] as Theme[]).map((t) =>
          btn(t === 'light' ? '浅色' : t === 'dark' ? '深色' : '玻璃', 'tma-chip', () => { ctx.setTheme(t); render('pop'); }, `tma-theme-${t}`)));
      const redSw = h('button', { class: 'tma-switch', type: 'button', role: 'switch', 'aria-checked': String(reduced()), 'aria-label': '减少动态效果', testid: 'tma-reduced' });
      redSw.addEventListener('click', () => {
        reducedLocal.v = !reducedLocal.v;
        ctx.storage.set('reducedLocal', reducedLocal.v);
        root.dataset.transitionMs = String(dur(TMA.motion.pushMs));
        render('pop');
      });
      const sndSw = h('button', { class: 'tma-switch', type: 'button', role: 'switch', 'aria-checked': String(soundLocal.v), 'aria-label': '音效', testid: 'tma-sound' });
      sndSw.addEventListener('click', () => { soundLocal.v = !soundLocal.v; ctx.storage.set('soundLocal', soundLocal.v); render('pop'); });
      const body = h('div', { class: 'tma-scroll' },
        h('div', { class: 'tma-section', style: 'align-items:center;text-align:center' },
          h('div', { class: 'tma-avatar', 'aria-hidden': 'true', style: `width:84px;height:84px;background:${TMA.color.accent};font-size:34px` }, '◆'),
          h('strong', { style: 'font-size:21px' }, 'Messenger'),
          h('span', { class: 'tma-preview' }, '本地模拟 · 无账号 · 无网络请求')),
        h('div', { class: 'tma-section' },
          themeRow,
          h('div', { class: 'tma-setrow' }, h('span', {}, `动效速度（控制面板）`), h('strong', { testid: 'tma-motion-speed' }, `${ctx.motion.speed}x`)),
          h('div', { class: 'tma-setrow' }, h('span', {}, '减少动态效果'), redSw),
          h('div', { class: 'tma-setrow' }, h('span', {}, '音效'), sndSw),
          btn('清空本地数据并恢复演示', 'tma-ghostbtn', () => {
            state = resetState(ctx.storage);
            activeId = 'p-lin'; replyTo = null; panel = '';
            persist(); toast('已恢复演示数据'); nav('list', 'pop');
          }, 'tma-clear-data'),
          h('p', { class: 'tma-preview', testid: 'tma-compliance' }, 'UI/UX study, not affiliated with Telegram.')));
      (body.querySelector('[data-testid="tma-clear-data"]') as HTMLElement).style.color = TMA.color.danger;
      wrap.append(h('div', { class: 'tma-top' }, h('h2', {}, 'Settings')), body, tabbar());
      return wrap;
    }

    function render(dir: 'push' | 'pop' = 'push'): void {
      const view = screen === 'chat' ? renderChat()
        : screen === 'info' ? renderInfo()
        : screen === 'settings' ? renderSettings()
        : screen === 'contacts' ? renderContacts()
        : renderList();
      root.replaceChildren(view);
      root.dataset.transitionMs = String(dur(TMA.motion.pushMs));
      if (reduced()) view.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, fill: 'both' });
      else view.animate(
        [{ transform: `translateX(${dir === 'push' ? 36 : -28}px)`, opacity: 0.4 }, { transform: 'none', opacity: 1 }],
        { duration: dur(TMA.motion.pushMs), easing: TMA.motion.pushCurve, fill: 'both' });
      report();
    }

    persist();
    render('pop');
    return () => {
      destroyed = true;
      for (const t of timers) clearTimeout(t);
      for (const t of intervals) clearInterval(t);
      timers.clear(); intervals.clear();
    };
  },
};
export default mod;
