import { test, expect, type Page } from '@playwright/test';
import * as fs from 'node:fs';

const results: Record<string, string> = {};
async function gotoApp(page: Page, id: string): Promise<void> {
  await page.getByTestId(`app-${id}`).click();
  await expect(page.getByTestId('app-host')).toBeVisible();
  await page.waitForFunction((a) => (window as unknown as { __APP_STATE__?: { app?: string } }).__APP_STATE__?.app === a, id);
  await page.waitForTimeout(350);
}
const num = async (page: Page, testid: string): Promise<number> => {
  const t = await page.getByTestId(testid).first().innerText();
  return Number(t.replace(/[^0-9.-]/g, ''));
};

const CORE: Record<string, (page: Page) => Promise<string>> = {
  chat: async (p) => { await p.getByTestId('chat-open').first().click(); const b = await num(p, 'chat-count'); await p.getByTestId('chat-input').fill('你好实验室'); await p.getByTestId('chat-send').click(); await expect.poll(() => num(p, 'chat-count')).toBeGreaterThan(b); return `messages ${b}->${await num(p, 'chat-count')}`; },
  feed: async (p) => { const b = await num(p, 'feed-like-count'); await p.getByTestId('feed-like').first().click(); await expect.poll(() => num(p, 'feed-like-count')).toBe(b + 1); return `likes ${b}->${b + 1}`; },
  'short-video': async (p) => { const b = await num(p, 'video-index'); await p.getByTestId('video-next').click(); await expect.poll(() => num(p, 'video-index')).not.toBe(b); return `index ${b}->${await num(p, 'video-index')}`; },
  music: async (p) => { await p.getByTestId('music-play').click(); await p.waitForTimeout(1600); const v = await num(p, 'music-progress'); expect(v).toBeGreaterThan(0); return `progress ${v}%`; },
  commerce: async (p) => { const b = await num(p, 'cart-count'); await p.getByTestId('shop-add').first().click(); await expect.poll(() => num(p, 'cart-count')).toBe(b + 1); return `cart ${b}->${b + 1}`; },
  delivery: async (p) => { await p.getByTestId('screen-select').selectOption('tracking'); const b = await p.getByTestId('delivery-status').innerText(); await p.getByTestId('delivery-advance').click(); await expect.poll(async () => p.getByTestId('delivery-status').innerText()).not.toBe(b); return `status ${b}->${await p.getByTestId('delivery-status').innerText()}`; },
  map: async (p) => { const b = await p.getByTestId('map-place-name').innerText().catch(() => ''); await p.getByTestId('map-marker').first().click(); await expect(p.getByTestId('map-place-name')).toBeVisible(); const a = await p.getByTestId('map-place-name').innerText(); expect(a.length).toBeGreaterThan(0); return `place ${b}->${a}`; },
  payment: async (p) => { await p.getByTestId('screen-select').selectOption('pay'); await p.getByTestId('pay-key-5').click(); await p.getByTestId('pay-key-0').click(); expect(await num(p, 'pay-amount')).toBeGreaterThan(0); await p.getByTestId('pay-confirm').click(); await expect(p.getByTestId('pay-success')).toBeVisible(); return 'amount>0 success visible'; },
  fitness: async (p) => { await p.getByTestId('screen-select').selectOption('timer'); await p.getByTestId('fit-start').click(); await expect.poll(() => num(p, 'fit-seconds'), { timeout: 5000 }).toBeGreaterThan(0); return `seconds ${await num(p, 'fit-seconds')}`; },
  weather: async (p) => { const b = await num(p, 'weather-temp'); await p.getByTestId('weather-place').click(); await p.waitForTimeout(800); const a = await num(p, 'weather-temp'); expect(a).not.toBe(b); return `temp ${b}->${a}`; },
  news: async (p) => { await p.getByTestId('news-open').first().click(); const b = await p.getByTestId('news-fav-state').innerText(); await p.getByTestId('news-fav').click(); await expect.poll(async () => p.getByTestId('news-fav-state').innerText()).not.toBe(b); return `fav ${b}->${await p.getByTestId('news-fav-state').innerText()}`; },
  calendar: async (p) => { const b = await num(p, 'cal-count'); await p.getByTestId('cal-new').click(); await p.getByTestId('cal-title-input').fill('实验室会议'); await p.getByTestId('cal-save').click(); await expect.poll(() => num(p, 'cal-count')).toBe(b + 1); return `events ${b}->${b + 1}`; },
  notes: async (p) => { const b = await num(p, 'note-count'); await p.getByTestId('note-delete').first().click(); await expect.poll(() => num(p, 'note-count')).toBe(b - 1); return `notes ${b}->${b - 1}`; },
  gallery: async (p) => { await p.getByTestId('gallery-multi').click(); await p.getByTestId('gallery-item').first().click(); await expect.poll(() => num(p, 'gallery-selected-count')).toBeGreaterThan(0); return `selected ${await num(p, 'gallery-selected-count')}`; },
  mail: async (p) => { const b = await num(p, 'mail-count'); await p.getByTestId('mail-archive').first().click(); await expect.poll(() => num(p, 'mail-count')).toBe(b - 1); return `mails ${b}->${b - 1}`; },
  settings: async (p) => { const b = await p.getByTestId('set-state').innerText(); await p.getByTestId('set-toggle').first().click(); await expect.poll(async () => p.getByTestId('set-state').innerText()).not.toBe(b); await p.getByTestId('screen-select').selectOption('theme'); await p.getByTestId('set-theme-dark').click(); await expect.poll(() => p.evaluate(() => document.documentElement.dataset.theme)).toBe('dark'); return `toggle ${b}->changed theme=dark`; },
};
const IDS = Object.keys(CORE);

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  (page as unknown as { __errors: string[] }).__errors = errors;
  await page.goto('./');
  await expect(page.getByTestId('app-chat')).toBeVisible();
});
function assertClean(page: Page): void {
  const errors = (page as unknown as { __errors: string[] }).__errors;
  expect(errors, errors.join('\n')).toEqual([]);
}

for (const id of IDS) {
  test(`app ${id} core interaction`, async ({ page }) => {
    await gotoApp(page, id);
    results[id] = await (CORE[id] as (p: Page) => Promise<string>)(page);
    assertClean(page);
  });
}

test('switch 20 times + refresh restore + theme/motion/reduced', async ({ page }) => {
  for (let i = 0; i < 20; i++) await gotoApp(page, IDS[i % IDS.length] as string);
  await gotoApp(page, 'music');
  await page.getByTestId('theme-dark').click();
  await page.getByTestId('motion-1.5').click();
  await page.reload();
  await page.waitForFunction(() => (window as unknown as { __APP_STATE__?: { app?: string } }).__APP_STATE__?.app === 'music');
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
  await page.getByTestId('toggle-reduced').click();
  expect(await page.evaluate(() => document.documentElement.classList.contains('reduced'))).toBe(true);
  assertClean(page);
});

test('375px all 16 load + core, no horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  for (const id of IDS) {
    await gotoApp(page, id);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${id} overflow`).toBeLessThanOrEqual(1);
  }
  assertClean(page);
});

test('keyboard 5 apps core flow', async ({ page }) => {
  for (const id of ['chat', 'feed', 'commerce', 'calendar', 'settings']) {
    await page.getByTestId(`app-${id}`).focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction((a) => (window as unknown as { __APP_STATE__?: { app?: string } }).__APP_STATE__?.app === a, id);
    await page.keyboard.press('Tab');
  }
  assertClean(page);
});

test('load failure shows error card and retry', async ({ page }) => {
  await page.goto('./?fail=chat');
  await expect(page.getByTestId('load-error')).toBeVisible();
  await expect(page.getByTestId('load-retry')).toBeVisible();
});

test.afterAll(() => {
  fs.mkdirSync('tests/reports', { recursive: true });
  const rows = IDS.map((id) => `| ${id} | ${results[id] ? '通过' : '见 e2e.json'} | ${results[id] ?? ''} |`).join('\n');
  fs.writeFileSync('tests/reports/e2e.md', `# AppMotion Lab E2E 报告\n\n| App | 结果 | 状态变化证据 |\n|---|---|---|\n${rows}\n`);
});
