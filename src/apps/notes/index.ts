import { h, btn, on } from '../../lib/dom';
import type { AppModule, Ctx } from '../../lib/types';
import { flipIn, sharedElement } from '../../motion/ui';
import { swipe } from '../../motion/gestures';

interface CheckItem { text: string; done: boolean }
interface Note { id: string; title: string; body: string; emoji: string; grad: string; checks: CheckItem[] }
const SEED: Note[] = [
  { id: 'n1', title: '周末采购清单', body: '去超市前核对一遍，别漏了猫粮。', emoji: '🛒', grad: 'linear-gradient(135deg,#ffd60a,#ff9f68)', checks: [{ text: '牛奶和鸡蛋', done: false }, { text: '猫粮', done: false }, { text: '新鲜蔬菜', done: true }] },
  { id: 'n2', title: '旅行灵感', body: '想去看海：清晨的码头、傍晚的灯塔、夜市的小吃街。记得带相机和薄外套。', emoji: '🌊', grad: 'linear-gradient(135deg,#4cc9f0,#4361ee)', checks: [] },
  { id: 'n3', title: '读书摘抄', body: '「把每一个平凡的日子，过成值得纪念的时光。」', emoji: '📖', grad: 'linear-gradient(135deg,#c77dff,#7209b7)', checks: [{ text: '读完第三章', done: false }] },
  { id: 'n4', title: '健身计划', body: '周一力量、周三有氧、周五瑜伽，周末户外骑行。', emoji: '🏃', grad: 'linear-gradient(135deg,#06d6a0,#118ab2)', checks: [{ text: '周一力量', done: true }, { text: '周三有氧', done: false }] },
];
const SCREENS = [
  { id: 'list', name: '笔记列表', icon: '📝' },
  { id: 'detail', name: '详情', icon: '📄' },
  { id: 'edit', name: '编辑', icon: '✏️' },
];

const mod: AppModule = {
  mount(container: HTMLElement, ctx: Ctx) {
    let screen = SCREENS.some((s) => s.id === ctx.screen) ? ctx.screen : 'list';
    let notes = ctx.storage.get<Note[]>('notes.items', SEED);
    if (!Array.isArray(notes) || !notes.length) notes = SEED;
    let currentId = ctx.storage.get<string>('notes.current', notes[0]?.id ?? 'n1');
    let query = '';
    let lastDeleted: { note: Note; index: number } | null = null;
    let disposers: (() => void)[] = [];

    const current = (): Note => notes.find((n) => n.id === currentId) ?? notes[0] ?? SEED[0]!;
    const report = () => ctx.onState({
      app: 'notes', screen, count: notes.length, current: currentId,
      checked: current().checks.filter((c) => c.done).length,
    });
    const persist = () => {
      ctx.storage.set('notes.items', notes);
      ctx.storage.set('notes.current', currentId);
    };
    const countEl = () => h('span', { class: 'badge', testid: 'note-count' }, String(notes.length));

    function deleteNote(id: string) {
      const index = notes.findIndex((n) => n.id === id);
      if (index < 0) return;
      const note = notes[index]!;
      lastDeleted = { note, index };
      notes = notes.filter((n) => n.id !== id);
      if (currentId === id) currentId = notes[0]?.id ?? '';
      persist(); report();
      if (screen !== 'list') { screen = 'list'; ctx.setScreen('list'); }
      render('fade');
      ctx.feedback.toast(`已删除「${note.title}」`, {
        label: '撤销',
        fn: () => {
          if (!lastDeleted) return;
          notes.splice(Math.min(lastDeleted.index, notes.length), 0, lastDeleted.note);
          currentId = lastDeleted.note.id;
          lastDeleted = null;
          persist(); render('fade'); report();
          ctx.feedback.toast('已恢复笔记');
        },
      });
      ctx.feedback.vibrate();
    }

    function checkRow(note: Note, item: CheckItem, idx: number, first: boolean): HTMLElement {
      const box = h('input', {
        type: 'checkbox', ...(first ? { testid: 'note-check' } : {}),
        'aria-label': item.text,
      }) as HTMLInputElement;
      box.checked = item.done;
      const label = h('span', { style: item.done ? 'text-decoration:line-through;opacity:.55' : '' }, item.text);
      disposers.push(on(box, 'change', () => {
        item.done = box.checked;
        label.style.cssText = item.done ? 'text-decoration:line-through;opacity:.55' : '';
        persist(); report();
        ctx.feedback.sound();
        ctx.onState({ app: 'notes', screen, count: notes.length, checkedItem: item.text, checked: item.done });
      }));
      void idx;
      return h('label', { class: 'row', style: 'cursor:pointer;padding:4px 0' }, box, label);
    }

    function listBody(): HTMLElement {
      const visible = notes.filter((n) => !query || `${n.title}${n.body}`.includes(query));
      const search = h('input', {
        class: 'input', type: 'search', placeholder: '🔍 搜索笔记…',
        value: query, testid: 'note-search', 'aria-label': '搜索笔记',
      }) as HTMLInputElement;
      disposers.push(on(search, 'input', () => {
        query = search.value.trim();
        render('fade');
        const el = container.querySelector<HTMLInputElement>('[data-testid="note-search"]');
        if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
      }));
      const wrap = h('div', { class: 'col' },
        h('div', { class: 'row' },
          h('strong', {}, '📝 全部笔记'), countEl(),
          btn('＋ 新建', 'btn btn-primary', () => {
            const note: Note = {
              id: `n${Date.now()}`, title: '未命名笔记', body: '', emoji: '🗒️',
              grad: 'linear-gradient(135deg,#ffd60a,#ff9f68)', checks: [],
            };
            notes = [note, ...notes];
            currentId = note.id;
            persist(); go('edit'); report();
          }, 'note-new')),
        search,
        h('span', { class: 'muted' }, '左滑条目也可删除（有删除按钮替代）'),
      );
      if (!visible.length) wrap.append(h('div', { class: 'empty' }, '没有匹配的笔记'));
      visible.forEach((n, i) => {
        const card = h('article', { class: 'card col', style: 'touch-action:pan-y' },
          h('div', { class: 'row' },
            h('span', { class: 'avatar', style: `background:${n.grad}` }, n.emoji),
            h('strong', { style: 'flex:1' }, n.title),
            btn('打开', 'btn btn-ghost', ( ) => openNote(n.id, card), i === 0 ? 'note-open' : undefined),
            btn('🗑 删除', 'btn btn-ghost', () => deleteNote(n.id), i === 0 ? 'note-delete' : undefined)),
          h('span', { class: 'muted' }, n.body || '（暂无正文）'),
        );
        n.checks.forEach((c, ci) => card.append(checkRow(n, c, ci, i === 0 && ci === 0)));
        disposers.push(swipe(card, { onLeft: () => deleteNote(n.id) }));
        wrap.append(card);
      });
      return wrap;
    }

    function openNote(id: string, fromEl?: HTMLElement) {
      currentId = id;
      persist();
      go('detail');
      if (fromEl) {
        const target = container.querySelector<HTMLElement>('[data-testid="note-detail-card"]');
        if (target) sharedElement(fromEl, target, ctx.motion.reduced, ctx.motion.speed);
      }
    }

    function detailBody(): HTMLElement {
      const n = current();
      const card = h('article', { class: 'card col', testid: 'note-detail-card' },
        h('div', {
          class: 'thumb',
          style: `background:${n.grad};height:110px;display:flex;align-items:center;justify-content:center;font-size:48px;border-radius:16px`,
          'aria-hidden': 'true',
        }, n.emoji),
        h('h3', { style: 'margin:4px 0' }, n.title),
        h('p', { style: 'line-height:1.75;margin:4px 0' }, n.body || '（暂无正文，点编辑添加）'),
      );
      if (n.checks.length) {
        card.append(h('strong', {}, '✅ 清单'));
        n.checks.forEach((c, ci) => card.append(checkRow(n, c, ci, ci === 0)));
      }
      return h('div', { class: 'col' },
        h('div', { class: 'row' },
          btn('← 返回列表', 'btn btn-ghost', () => go('list'), 'note-back'),
          countEl()),
        card,
        h('div', { class: 'row' },
          btn('✏️ 编辑', 'btn btn-primary', () => go('edit'), 'note-edit'),
          btn('🗑 删除这篇', 'btn', () => deleteNote(n.id), 'note-delete')),
      );
    }

    function editBody(): HTMLElement {
      const n = current();
      const title = h('input', {
        class: 'input', type: 'text', value: n.title,
        testid: 'note-title-input', 'aria-label': '笔记标题', placeholder: '标题',
      }) as HTMLInputElement;
      const body = h('textarea', {
        class: 'input', rows: '6', testid: 'note-body-input',
        'aria-label': '笔记正文', placeholder: '写点什么…',
      }) as HTMLTextAreaElement;
      body.value = n.body;
      const newCheck = h('input', {
        class: 'input', type: 'text', placeholder: '新增清单项，回车添加',
        testid: 'note-check-input', 'aria-label': '新增清单项',
      }) as HTMLInputElement;
      disposers.push(on(newCheck, 'keydown', ((e: KeyboardEvent) => {
        if (e.key !== 'Enter' || !newCheck.value.trim()) return;
        n.checks.push({ text: newCheck.value.trim(), done: false });
        persist(); render('fade'); report();
      }) as EventListener));
      return h('div', { class: 'col' },
        h('div', { class: 'card col' },
          h('label', { class: 'muted' }, '标题'), title,
          h('label', { class: 'muted' }, '正文'), body,
          h('label', { class: 'muted' }, '清单'), newCheck,
          h('div', { class: 'row' },
            btn('💾 保存', 'btn btn-primary', () => {
              n.title = title.value.trim() || '未命名笔记';
              n.body = body.value;
              persist();
              ctx.feedback.toast('✅ 笔记已保存');
              ctx.feedback.sound();
              go('detail'); report();
            }, 'note-save'),
            btn('取消', 'btn btn-ghost', () => go('list')),
            countEl())),
      );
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
      const body = screen === 'detail' ? detailBody() : screen === 'edit' ? editBody() : listBody();
      const bodyWrap = h('div', { class: 'scr-body' }, body);
      const tabbar = h('nav', { class: 'tabbar', 'aria-label': '笔记导航' },
        ...SCREENS.map((s) => {
          const t = btn(`${s.icon} ${s.name}`, 'tab', () => go(s.id), `note-tab-${s.id}`);
          if (s.id === screen) { t.setAttribute('aria-selected', 'true'); t.style.fontWeight = '700'; }
          else t.style.opacity = '.55';
          return t;
        }));
      container.append(h('div', { class: 'scr' },
        h('header', { class: 'scr-head' },
          h('h2', { class: 'scr-title' }, `📝 笔记 · ${meta.name}`),
          h('span', { class: 'badge' }, `${notes.length} 篇`)),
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
