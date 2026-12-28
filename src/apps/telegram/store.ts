// Local store logic (pure, unit-testable). UI/UX study, not affiliated with Telegram.
import { mockState, type Msg, type MsgKind, type TmaState } from './data';

export const canWrite = (s: TmaState, convId: string): boolean =>
  s.convs.find((c) => c.id === convId)?.type !== 'channel';

export function lastMessage(s: TmaState, convId: string): Msg | undefined {
  const arr = s.messages[convId] ?? [];
  return arr[arr.length - 1];
}

export interface SendOpts { kind?: MsgKind; replyTo?: Msg['replyTo']; silent?: boolean; duration?: number; fileName?: string; fileSize?: string }
export function sendMessage(s: TmaState, convId: string, text: string, opts: SendOpts = {}, time = '现在'): Msg | null {
  if (!canWrite(s, convId)) return null; // channels are read-only
  const kind = opts.kind ?? 'text';
  if (kind === 'text' && !text.trim()) return null;
  const msg: Msg = {
    id: `m${++s.seq}`, convId, from: 'me', kind, text: text.trim(), time, status: 'sending',
    ...(opts.replyTo ? { replyTo: opts.replyTo } : {}),
    ...(opts.silent ? { silent: true } : {}),
    ...(opts.duration ? { duration: opts.duration } : {}),
    ...(opts.fileName ? { fileName: opts.fileName, fileSize: opts.fileSize } : {}),
  };
  (s.messages[convId] ??= []).push(msg);
  const conv = s.convs.find((c) => c.id === convId);
  if (conv) conv.unread = 0;
  return msg;
}

/** sending -> sent -> read */
export function advanceStatus(s: TmaState, convId: string, msgId: string): string | undefined {
  const m = (s.messages[convId] ?? []).find((x) => x.id === msgId);
  if (!m || !m.status) return undefined;
  m.status = m.status === 'sending' ? 'sent' : 'read';
  return m.status;
}

export function markRead(s: TmaState, convId: string): void {
  const c = s.convs.find((x) => x.id === convId);
  if (c) c.unread = 0;
}
export function deleteMessage(s: TmaState, convId: string, msgId: string): boolean {
  const arr = s.messages[convId] ?? [];
  const i = arr.findIndex((m) => m.id === msgId);
  if (i < 0) return false;
  arr.splice(i, 1);
  s.selected = s.selected.filter((id) => id !== msgId);
  return true;
}
export function togglePinMessage(s: TmaState, convId: string, msgId: string): boolean {
  const m = (s.messages[convId] ?? []).find((x) => x.id === msgId);
  if (!m) return false;
  m.pinned = !m.pinned;
  return m.pinned;
}
export function toggleSelect(s: TmaState, msgId: string): number {
  s.selected = s.selected.includes(msgId) ? s.selected.filter((id) => id !== msgId) : [...s.selected, msgId];
  return s.selected.length;
}
export function toggleReaction(s: TmaState, convId: string, msgId: string, emoji = '❤️'): string | undefined {
  const m = (s.messages[convId] ?? []).find((x) => x.id === msgId);
  if (!m) return undefined;
  m.reaction = m.reaction === emoji ? undefined : emoji;
  return m.reaction;
}
export function togglePinConv(s: TmaState, convId: string): boolean {
  const c = s.convs.find((x) => x.id === convId);
  if (!c) return false;
  c.pinned = !c.pinned;
  return c.pinned;
}
export function archiveConv(s: TmaState, convId: string): void {
  const c = s.convs.find((x) => x.id === convId);
  if (c) c.archived = true;
}
export function deleteConv(s: TmaState, convId: string): void {
  s.convs = s.convs.filter((c) => c.id !== convId);
  delete s.messages[convId];
}
export function toggleSubscribe(s: TmaState, convId: string): boolean {
  const c = s.convs.find((x) => x.id === convId);
  if (!c || c.type !== 'channel') return false;
  c.subscribed = !c.subscribed;
  c.members += c.subscribed ? 1 : -1;
  return c.subscribed;
}
export function toggleMute(s: TmaState, convId: string): boolean {
  const c = s.convs.find((x) => x.id === convId);
  if (!c) return false;
  c.muted = !c.muted;
  return c.muted;
}
export function clearHistory(s: TmaState, convId: string): void {
  s.messages[convId] = [];
}
export const unreadTotal = (s: TmaState): number => s.convs.reduce((a, c) => a + (c.archived ? 0 : c.unread), 0);

/** Persistence with validation + memory fallback. */
export interface KV { get<T>(k: string, d: T): T; set(k: string, v: unknown): void; remove(k: string): void }
export function memoryKV(): KV {
  const m = new Map<string, unknown>();
  return {
    get: <T>(k: string, d: T): T => (m.has(k) ? (m.get(k) as T) : d),
    set: (k, v) => { m.set(k, v); },
    remove: (k) => { m.delete(k); },
  };
}
export function loadState(kv: KV): TmaState {
  const raw = kv.get<unknown>('state', null);
  if (typeof raw !== 'object' || raw === null) return mockState();
  const r = raw as Partial<TmaState>;
  if (!Array.isArray(r.convs) || typeof r.messages !== 'object' || r.messages === null) return mockState();
  const ids = new Set(r.convs.map((c) => c?.id));
  if (r.convs.length < 1 || ids.size !== r.convs.length) return mockState();
  return {
    convs: r.convs, messages: r.messages,
    selected: Array.isArray(r.selected) ? r.selected.filter((x) => typeof x === 'string') : [],
    seq: typeof r.seq === 'number' ? r.seq : 1000,
  };
}
export function saveState(kv: KV, s: TmaState): void { kv.set('state', s); }
export function resetState(kv: KV): TmaState {
  kv.remove('state');
  return mockState();
}
