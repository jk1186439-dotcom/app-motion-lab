import { describe, it, expect } from 'vitest';
import { mockState } from '../../apps/telegram/data';
import {
  advanceStatus, canWrite, deleteMessage, lastMessage, loadState, markRead,
  memoryKV, resetState, saveState, sendMessage, togglePinMessage, toggleSelect, toggleSubscribe,
} from '../../apps/telegram/store';
import { TMA, longPressTriggered, pullOffset, swipeReplyTriggered } from '../../apps/telegram/tokens';

describe('messenger mock data', () => {
  it('>=10 convs, >=50 msgs, >=3 groups, >=3 channels, unique ids, all kinds', () => {
    const s = mockState();
    expect(s.convs.length).toBeGreaterThanOrEqual(10);
    expect(new Set(s.convs.map((c) => c.id)).size).toBe(s.convs.length);
    expect(s.convs.filter((c) => c.type === 'group').length).toBeGreaterThanOrEqual(3);
    expect(s.convs.filter((c) => c.type === 'channel').length).toBeGreaterThanOrEqual(3);
    const all = Object.values(s.messages).flat();
    expect(all.length).toBeGreaterThanOrEqual(50);
    expect(new Set(all.map((m) => m.id)).size).toBe(all.length);
    for (const k of ['text', 'image', 'sticker', 'emoji', 'voice', 'file', 'system']) {
      expect(all.some((m) => m.kind === k), k).toBe(true);
    }
    expect(all.some((m) => m.replyTo)).toBe(true);
    expect(all.some((m) => m.forwarded)).toBe(true);
    expect(all.some((m) => m.edited)).toBe(true);
    for (const c of s.convs) {
      expect(c.name && c.initials && c.color).toBeTruthy();
      expect((s.messages[c.id] ?? []).length).toBeGreaterThan(0);
    }
  });
});

describe('messenger store', () => {
  it('send updates last message and clears unread', () => {
    const s = mockState();
    expect(s.convs.find((c) => c.id === 'p-lin')?.unread).toBe(2);
    const m = sendMessage(s, 'p-lin', '新消息', {}, '10:00');
    expect(m?.status).toBe('sending');
    expect(lastMessage(s, 'p-lin')?.text).toBe('新消息');
    expect(s.convs.find((c) => c.id === 'p-lin')?.unread).toBe(0);
    expect(sendMessage(s, 'p-lin', '   ')).toBeNull();
  });
  it('status flows sending -> sent -> read', () => {
    const s = mockState();
    const m = sendMessage(s, 'p-ana', 'hi') as NonNullable<ReturnType<typeof sendMessage>>;
    expect(advanceStatus(s, 'p-ana', m.id)).toBe('sent');
    expect(advanceStatus(s, 'p-ana', m.id)).toBe('read');
    expect(advanceStatus(s, 'p-ana', m.id)).toBe('read');
  });
  it('reply / delete / pin / multi-select', () => {
    const s = mockState();
    const orig = (s.messages['p-lin'] ?? [])[1] as NonNullable<(typeof s.messages)['p-lin']>[number];
    const r = sendMessage(s, 'p-lin', '回复你', { replyTo: { id: orig.id, sender: '小林', text: orig.text } });
    expect(r?.replyTo?.text).toBe(orig.text);
    expect(togglePinMessage(s, 'p-lin', orig.id)).toBe(true);
    expect(togglePinMessage(s, 'p-lin', orig.id)).toBe(false);
    expect(toggleSelect(s, orig.id)).toBe(1);
    expect(toggleSelect(s, orig.id)).toBe(0);
    const before = (s.messages['p-lin'] ?? []).length;
    expect(deleteMessage(s, 'p-lin', orig.id)).toBe(true);
    expect((s.messages['p-lin'] ?? []).length).toBe(before - 1);
    markRead(s, 'g-product');
    expect(s.convs.find((c) => c.id === 'g-product')?.unread).toBe(0);
  });
  it('channel read-only vs group writable; subscribe toggles', () => {
    const s = mockState();
    expect(canWrite(s, 'ch-design')).toBe(false);
    expect(sendMessage(s, 'ch-design', 'x')).toBeNull();
    expect(canWrite(s, 'g-product')).toBe(true);
    expect(sendMessage(s, 'g-product', '@小林 看一下')).toBeTruthy();
    const before = s.convs.find((c) => c.id === 'ch-photo')?.members ?? 0;
    expect(toggleSubscribe(s, 'ch-photo')).toBe(true);
    expect(s.convs.find((c) => c.id === 'ch-photo')?.members).toBe(before + 1);
    expect(toggleSubscribe(s, 'ch-photo')).toBe(false);
  });
  it('persistence round-trip, corrupt fallback, reset restores mock', () => {
    const kv = memoryKV();
    const s = mockState();
    sendMessage(s, 'p-ken', 'persisted');
    saveState(kv, s);
    expect(lastMessage(loadState(kv), 'p-ken')?.text).toBe('persisted');
    kv.set('state', { bogus: true });
    expect(loadState(kv).convs.length).toBeGreaterThanOrEqual(10);
    const fresh = resetState(kv);
    expect(lastMessage(fresh, 'p-ken')?.text).not.toBe('persisted');
    expect(loadState(memoryKV()).convs.length).toBeGreaterThanOrEqual(10);
  });
});

describe('messenger tokens & thresholds', () => {
  it('exact token values', () => {
    expect(TMA.color.accent).toBe('#0088CC');
    expect(TMA.color.accentActive).toBe('#40A7E3');
    expect(TMA.color.bubbleOut).toBe('#2B86FD');
    expect(TMA.color.canvasDark).toBe('#212121');
    expect(TMA.color.canvasOled).toBe('#000000');
    expect(TMA.size.bubbleRadius).toBe(17);
    expect(TMA.size.bubbleNotch).toBe(6);
    expect(TMA.size.bigEmoji).toBe(72);
    expect(TMA.size.sticker).toBe(128);
    expect(TMA.glass.blur).toBe(20);
    expect(TMA.glass.saturate).toBe(1.8);
    expect(TMA.glass.indicatorMs).toBe(250);
    expect(TMA.motion.pushCurve).toBe('cubic-bezier(0.32, 0.72, 0, 1)');
    expect(TMA.motion.sharedCurve).toBe('cubic-bezier(0.2, 0.0, 0.0, 1.0)');
  });
  it('56px swipe / 150ms long-press / 0.5 pull damping', () => {
    expect(swipeReplyTriggered(-55)).toBe(false);
    expect(swipeReplyTriggered(-56)).toBe(true);
    expect(swipeReplyTriggered(80)).toBe(false);
    expect(longPressTriggered(149)).toBe(false);
    expect(longPressTriggered(150)).toBe(true);
    expect(pullOffset(100)).toBe(50);
    expect(pullOffset(-20)).toBe(0);
  });
});
