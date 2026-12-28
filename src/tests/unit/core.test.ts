import { describe, it, expect } from 'vitest';
import { APPS } from '../../apps/registry';
import { parseRoute, buildHash } from '../../lib/router';
import { store, appStorage } from '../../lib/storage';
import { springStep, scaled } from '../../motion/tokens';

describe('registry', () => {
  it('17 apps, unique ids, complete fields', () => {
    expect(APPS).toHaveLength(17);
    expect(new Set(APPS.map((a) => a.id)).size).toBe(17);
    for (const a of APPS) {
      expect(a.name && a.description && a.accent && a.icon).toBeTruthy();
      expect(a.screens.length).toBeGreaterThanOrEqual(3);
      expect(a.screens.some((s) => s.id === a.defaultScreen)).toBe(true);
      expect(typeof a.load).toBe('function');
    }
  });
});
describe('router', () => {
  it('parses and builds hash route', () => {
    expect(parseRoute('#/?app=chat&screen=conversation&theme=glass&motion=1')).toEqual({ app: 'chat', screen: 'conversation', theme: 'glass', motion: '1' });
    expect(buildHash({ app: 'music', screen: 'queue', theme: 'dark', motion: '1.5' })).toContain('app=music');
    expect(parseRoute('')).toEqual({});
  });
});
describe('storage', () => {
  it('round-trips and namespaces per app (memory fallback in node)', () => {
    store.set('app-motion-lab:test', { a: 1 });
    expect(store.get('app-motion-lab:test', null)).toEqual({ a: 1 });
    const s = appStorage('chat');
    s.set('count', 3);
    expect(s.get('count', 0)).toBe(3);
    expect(appStorage('feed').get('count', 0)).toBe(0);
    s.remove('count');
    expect(s.get('count', 0)).toBe(0);
  });
  it('settings persistence shape', () => {
    store.set('app-motion-lab:settings', { theme: 'dark', speed: 1.5, reduced: true, sound: false });
    expect(store.get<{ theme: string }>('app-motion-lab:settings', { theme: 'glass' }).theme).toBe('dark');
  });
});
describe('motion math', () => {
  it('spring converges to target', () => {
    let x = 0, v = 0;
    for (let i = 0; i < 600; i++) ({ x, v } = springStep(x, v, 100));
    expect(Math.abs(x - 100)).toBeLessThan(0.5);
  });
  it('time scale', () => {
    expect(scaled(280, 1)).toBe(280);
    expect(scaled(280, 0.5)).toBe(560);
    expect(scaled(280, 1.5)).toBe(187);
  });
});
