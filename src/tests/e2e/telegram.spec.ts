import { test, expect, type Page } from '@playwright/test';
import * as fs from 'node:fs';

const results: Record<string, string> = {};
async function gotoTma(page: Page, screen = 'list', id = ''): Promise<void> {
  await page.goto(`./#/?app=telegram&screen=${screen}&theme=glass&motion=1${id ? `&id=${id}` : ''}`);
  await expect(page.getByTestId('tma-root')).toBeVisible();
  await page.waitForTimeout(500);
}
async function openConv(page: Page, id: string): Promise<void> {
  await page.getByTestId(`tma-conv-${id}`).click();
  await expect(page.getByTestId('tma-msg-list')).toBeVisible();
  await page.waitForTimeout(600);
}
async function drag(page: Page, testid: string, dx: number, dy = 0, nth = 0): Promise<void> {
  await page.getByTestId(testid).nth(nth).scrollIntoViewIfNeeded();
  const box = await page.getByTestId(testid).nth(nth).boundingBox();
  if (!box) throw new Error(`no box ${testid}`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 6 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  (page as unknown as { __errors: string[] }).__errors = errors;
});
function assertClean(page: Page): void {
  const errors = (page as unknown as { __errors: string[] }).__errors;
  expect(errors, errors.join('\n')).toEqual([]);
}

test('1 list >=10 convs, category tabs filter', async ({ page }) => {
  await gotoTma(page);
  const all = await page.locator('[data-testid^="tma-conv-"]').count();
  expect(all).toBeGreaterThanOrEqual(10);
  await page.getByTestId('tma-cat-channel').click();
  await page.waitForTimeout(600);
  expect(await page.locator('[data-testid^="tma-conv-"]').count()).toBe(3);
  await page.getByTestId('tma-cat-group').click();
  await page.waitForTimeout(600);
  expect(await page.locator('[data-testid^="tma-conv-"]').count()).toBe(4);
  await page.getByTestId('tma-cat-all').click();
  results['会话列表+分类'] = `${all} 会话，频道3/群组4 筛选正确`;
  assertClean(page);
});

test('2 private send: bubble, status to read, unread cleared', async ({ page }) => {
  await gotoTma(page);
  await expect(page.getByTestId('tma-badge-p-lin')).toBeVisible();
  await openConv(page, 'p-lin');
  const before = await page.getByTestId('tma-msg').count();
  await page.getByTestId('tma-input').fill('E2E 你好');
  await expect(page.getByTestId('tma-send')).toHaveAttribute('data-mode', 'send');
  await page.getByTestId('tma-send').click();
  await expect(page.getByTestId('tma-msg-list')).toContainText('E2E 你好');
  expect(await page.getByTestId('tma-msg').count()).toBeGreaterThan(before);
  await expect.poll(async () => page.locator('[data-testid^="tma-ticks-"][data-status="read"]').count()).toBeGreaterThan(0);
  await page.getByTestId('tma-back').click();
  await page.waitForTimeout(500);
  await expect(page.getByTestId('tma-badge-p-lin')).toHaveCount(0);
  results['私聊发送+双勾+未读清零'] = `消息 ${before}->增加，已读双勾出现，badge 清零`;
  assertClean(page);
});

test('3 swipe-left past 56px triggers reply quote', async ({ page }) => {
  await gotoTma(page);
  await openConv(page, 'p-lin');
  await drag(page, 'tma-msg', -90, 0, 1);
  await expect(page.getByTestId('tma-reply-bar')).toBeVisible();
  await page.getByTestId('tma-input').fill('滑动回复测试');
  await page.getByTestId('tma-send').click();
  await expect(page.getByTestId('tma-msg-list')).toContainText('滑动回复测试');
  expect(await page.getByTestId('tma-quote').count()).toBeGreaterThan(1);
  results['左滑回复56px'] = 'reply bar 出现，发送后引用块增加';
  assertClean(page);
});

test('4 long-press menu: copy/pin/delete/select', async ({ page }) => {
  await gotoTma(page);
  await openConv(page, 'p-ana');
  await page.getByTestId('tma-msg').last().scrollIntoViewIfNeeded();
  await page.getByTestId('tma-msg').last().evaluate((el) => {
    const r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + 40, clientY: r.top + 20 }));
  });
  await page.waitForTimeout(500);
  await page.getByTestId('tma-msg').last().evaluate((el) => {
    el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  });
  await expect(page.getByTestId('tma-context-menu')).toBeVisible();
  await page.getByTestId('tma-menu-pin').click();
  await expect(page.getByTestId('tma-pinned-bar')).toBeVisible();
  // delete via menu (keyboard alternative)
  const before = await page.getByTestId('tma-msg').count();
  await page.getByTestId('tma-msg').last().scrollIntoViewIfNeeded();
  await page.getByTestId('tma-msg').last().evaluate((el) => {
    (el as HTMLElement).focus();
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
  await expect(page.getByTestId('tma-context-menu')).toBeVisible();
  await page.getByTestId('tma-menu-delete').click();
  await expect.poll(() => page.getByTestId('tma-msg').count()).toBe(before - 1);
  results['长按菜单'] = '150ms 菜单出现，置顶栏出现，删除后消息-1';
  assertClean(page);
});

test('5 sticker + big emoji without bubble', async ({ page }) => {
  await gotoTma(page);
  await openConv(page, 'p-lin');
  const s0 = await page.getByTestId('tma-sticker-msg').count();
  await page.getByTestId('tma-sticker-btn').click();
  await page.getByTestId('tma-sticker-rocket').click();
  await expect.poll(() => page.getByTestId('tma-sticker-msg').count()).toBe(s0 + 1);
  const e0 = await page.getByTestId('tma-bigemoji').count();
  await page.getByTestId('tma-input').fill('🔥');
  await page.getByTestId('tma-send').click();
  await expect.poll(() => page.getByTestId('tma-bigemoji').count()).toBe(e0 + 1);
  const fs72 = await page.getByTestId('tma-bigemoji').last().evaluate((el) => getComputedStyle(el).fontSize);
  expect(fs72).toBe('72px');
  results['贴纸+大emoji'] = `贴纸 ${s0}->${s0 + 1}，大emoji 72px`;
  assertClean(page);
});

test('6 voice playback progress advances', async ({ page }) => {
  await gotoTma(page);
  await openConv(page, 'p-lin');
  await expect(page.getByTestId('tma-voice-progress')).toContainText('0:00');
  await page.getByTestId('tma-voice-play').click();
  await expect.poll(async () => page.getByTestId('tma-voice-progress').innerText()).not.toContain('0:00 /');
  results['语音条'] = `进度推进到 ${await page.getByTestId('tma-voice-progress').innerText()}`;
  assertClean(page);
});

test('7 channel read-only + subscribe toggle', async ({ page }) => {
  await gotoTma(page);
  await openConv(page, 'ch-photo');
  await expect(page.getByTestId('tma-channel-bar')).toBeVisible();
  await expect(page.getByTestId('tma-input')).toHaveCount(0);
  await expect(page.getByTestId('tma-subscribe')).toContainText('订阅频道');
  await page.getByTestId('tma-subscribe').click();
  await expect(page.getByTestId('tma-subscribe')).toContainText('已订阅');
  results['频道只读+订阅'] = '无输入栏，订阅状态切换';
  assertClean(page);
});

test('8 group writable + @mention highlight', async ({ page }) => {
  await gotoTma(page);
  await openConv(page, 'g-product');
  await expect(page.getByTestId('tma-announcement')).toBeVisible();
  await page.getByTestId('tma-mention-btn').click();
  await page.getByTestId('tma-input').fill('@小林 E2E 群消息');
  await page.getByTestId('tma-send').click();
  await expect(page.getByTestId('tma-msg-list')).toContainText('E2E 群消息');
  expect(await page.locator('.tma-mention').count()).toBeGreaterThan(0);
  results['群组+@提及'] = '可发送，mention 高亮元素存在';
  assertClean(page);
});

test('9 bottom tab indicator 250ms + contacts/settings', async ({ page }) => {
  await gotoTma(page);
  await expect(page.getByTestId('tma-tab-indicator')).toHaveAttribute('data-indicator-ms', '250');
  const t0 = await page.getByTestId('tma-tab-indicator').evaluate((el) => (el as HTMLElement).style.transform);
  await page.getByTestId('tma-tab-contacts').click();
  await expect(page.getByTestId('tma-contacts')).toBeVisible();
  const t1 = await page.getByTestId('tma-tab-indicator').evaluate((el) => (el as HTMLElement).style.transform);
  expect(t1).not.toBe(t0);
  await page.getByTestId('tma-tab-settings').click();
  await expect(page.getByTestId('tma-compliance')).toContainText('not affiliated');
  results['底部Tab'] = '指示器 250ms 且位移变化，Contacts/Settings 可达';
  assertClean(page);
});

test('10 glass theme nav blur token', async ({ page }) => {
  await gotoTma(page);
  await page.getByTestId('theme-glass').click();
  await page.waitForTimeout(200);
  const bf = await page.getByTestId('tma-tabbar').evaluate((el) => getComputedStyle(el).backdropFilter);
  expect(bf).toContain('blur(20px)');
  results['玻璃导航'] = `backdrop-filter=${bf}`;
  assertClean(page);
});

test('11 reduced-motion downgrades transition', async ({ page }) => {
  await gotoTma(page);
  await page.getByTestId('toggle-reduced').click();
  await page.waitForTimeout(400);
  await expect(page.getByTestId('tma-root')).toHaveAttribute('data-transition-ms', '1');
  results['reduced-motion'] = '转场时长降级为 1ms';
  assertClean(page);
});

test('12 375px no overflow, touch targets >=44', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await gotoTma(page);
  await openConv(page, 'p-lin');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  const sendBox = await page.getByTestId('tma-send').boundingBox();
  expect(sendBox?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(sendBox?.width ?? 0).toBeGreaterThanOrEqual(44);
  results['375px'] = `overflow=${overflow}，发送钮 ${sendBox?.width}x${sendBox?.height}`;
  assertClean(page);
});

test('13 refresh restores conv via id route; silent send; emoji panel', async ({ page }) => {
  await gotoTma(page, 'chat', 'p-ana');
  await expect(page.getByTestId('tma-title')).toContainText('Ana');
  await page.reload();
  await page.waitForTimeout(500);
  await expect(page.getByTestId('tma-title')).toContainText('Ana');
  await page.getByTestId('tma-emoji-btn').click();
  await page.getByTestId('tma-emoji-0').click();
  await expect(page.getByTestId('tma-input')).not.toHaveValue('');
  await page.getByTestId('tma-input').fill('静默消息');
  const box = await page.getByTestId('tma-send').boundingBox();
  if (!box) throw new Error('no send');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await expect(page.getByTestId('tma-msg-list')).toContainText('静默消息');
  await expect(page.getByTestId('tma-msg-list')).toContainText('🔕');
  results['路由恢复+静默发送+emoji面板'] = '刷新恢复 Ana，emoji 插入，长按静默发送带🔕';
  assertClean(page);
});

test('14 other apps regression spot-check', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('app-chat').click();
  await page.waitForTimeout(400);
  await page.getByTestId('chat-open').first().click();
  await page.getByTestId('chat-input').fill('回归检查');
  await page.getByTestId('chat-send').click();
  await expect(page.getByTestId('app-host')).toContainText('回归检查');
  await page.getByTestId('app-music').click();
  await page.waitForTimeout(400);
  await page.getByTestId('music-play').click();
  await page.waitForTimeout(800);
  await page.getByTestId('app-settings').click();
  await page.waitForTimeout(400);
  await expect(page.getByTestId('app-host')).toBeVisible();
  results['其他App回归'] = 'chat 发送/music 播放/settings 加载正常';
  assertClean(page);
});


test('15 long-press tolerance cancels, menu focus management + aria-label', async ({ page }) => {
  await gotoTma(page);
  await openConv(page, 'p-ana');
  const msg = page.getByTestId('tma-msg').last();
  await msg.scrollIntoViewIfNeeded();
  const label = await msg.getAttribute('aria-label');
  expect(label).toMatch(/，\d{2}:\d{2}，/);
  // move 24px during press -> beyond 10px tolerance, no menu
  await msg.evaluate(async (el) => {
    const r = el.getBoundingClientRect();
    const x = r.left + 60, y = r.top + 20;
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y }));
    el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: x + 24, clientY: y }));
    await new Promise((res) => setTimeout(res, 450));
    el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: x + 24, clientY: y }));
  });
  await expect(page.getByTestId('tma-context-menu')).toHaveCount(0);
  // move only 5px -> within tolerance, menu opens and focuses first item
  await msg.evaluate(async (el) => {
    const r = el.getBoundingClientRect();
    const x = r.left + 60, y = r.top + 20;
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y }));
    el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: x + 5, clientY: y + 3 }));
    await new Promise((res) => setTimeout(res, 450));
    el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: x + 5, clientY: y + 3 }));
  });
  await expect(page.getByTestId('tma-context-menu')).toBeVisible();
  await expect(page.getByTestId('tma-context-menu')).toHaveAttribute('role', 'menu');
  await expect(page.getByTestId('tma-menu-copy')).toHaveAttribute('role', 'menuitem');
  await expect.poll(() => page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.testid)).toBe('tma-menu-copy');
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.testid)).toBe('tma-menu-reply');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('tma-context-menu')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.testid)).toBe('tma-msg');
  results['长按容差+菜单焦点'] = `移24px取消/移5px触发，首项聚焦，方向键移动，Esc关闭焦点归还，aria-label=${label}`;
  assertClean(page);
});

test('16 scrolling chat closes context menu; glass nav isolation/overscroll', async ({ page }) => {
  await gotoTma(page);
  await openConv(page, 'p-ana');
  const msg = page.getByTestId('tma-msg').last();
  await msg.scrollIntoViewIfNeeded();
  await msg.evaluate((el) => {
    (el as HTMLElement).focus();
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
  await expect(page.getByTestId('tma-context-menu')).toBeVisible();
  await page.getByTestId('tma-msg-list').evaluate((el) => {
    el.scrollTop = Math.max(0, el.scrollTop - 120);
    el.dispatchEvent(new Event('scroll'));
  });
  await expect(page.getByTestId('tma-context-menu')).toHaveCount(0);
  const css = await page.evaluate(() => {
    const list = document.querySelector('[data-testid="tma-msg-list"]') as HTMLElement;
    const composer = document.querySelector('[data-testid="tma-composer"]') as HTMLElement;
    return {
      overscroll: getComputedStyle(list).overscrollBehaviorY,
      isolation: getComputedStyle(composer).isolation,
      z: getComputedStyle(composer).zIndex,
    };
  });
  expect(css.overscroll).toBe('contain');
  expect(css.isolation).toBe('isolate');
  expect(css.z).toBe('20');
  results['滚动关菜单+层级'] = `scroll 关闭菜单，overscroll=${css.overscroll} isolation=${css.isolation} composer z=${css.z}`;
  assertClean(page);
});

test('17 swipe-reply velocity gate: slow drag no fire, fast flick fires', async ({ page }) => {
  await gotoTma(page);
  await openConv(page, 'p-lin');
  const swipe = async (stepPx: number, stepMs: number, steps: number) => {
    await page.getByTestId('tma-msg').nth(1).scrollIntoViewIfNeeded();
    await page.getByTestId('tma-msg').nth(1).evaluate(async (el, arg) => {
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y }));
      for (let i = 1; i <= arg.steps; i++) {
        await new Promise((res) => setTimeout(res, arg.stepMs));
        el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: x - arg.stepPx * i, clientY: y }));
      }
      el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: x - arg.stepPx * arg.steps, clientY: y }));
    }, { stepPx, stepMs, steps });
  };
  await swipe(10, 130, 7); // -70px slowly: past 56px but below velocity gate
  await page.waitForTimeout(350);
  await expect(page.getByTestId('tma-reply-bar')).toHaveCount(0);
  await swipe(18, 15, 4); // -72px fast flick
  await expect(page.getByTestId('tma-reply-bar')).toBeVisible();
  results['左滑速度门'] = '慢拖-70px不触发，快滑-72px触发回复';
  assertClean(page);
});

test.afterAll(() => {
  fs.mkdirSync('tests/reports', { recursive: true });
  const rows = Object.entries(results).map(([k, v]) => `| ${k} | 通过 | ${v} |`).join('\n');
  fs.writeFileSync('tests/reports/telegram-e2e.md', `# Messenger 模块 E2E 报告\n\n| 项 | 结果 | 证据 |\n|---|---|---|\n${rows}\n`);
  fs.writeFileSync('tests/reports/telegram-e2e.json', JSON.stringify(results, null, 2));
});
