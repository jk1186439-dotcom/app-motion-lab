// Local mock data only. UI/UX study, not affiliated with Telegram.
export type ConvType = 'private' | 'group' | 'channel';
export type MsgKind = 'text' | 'image' | 'sticker' | 'emoji' | 'voice' | 'file' | 'system';
export type MsgStatus = 'sending' | 'sent' | 'read';

export interface Conv {
  id: string; name: string; type: ConvType; initials: string; color: string;
  unread: number; pinned: boolean; muted: boolean; archived: boolean;
  online: boolean; typing: boolean; lastSeen: string;
  members: number; subscribed?: boolean; announcement?: string; accent?: string;
}
export interface Msg {
  id: string; convId: string; from: 'me' | 'peer'; sender?: string;
  kind: MsgKind; text: string; time: string; status?: MsgStatus;
  replyTo?: { id: string; sender: string; text: string };
  forwarded?: boolean; edited?: boolean; reaction?: string;
  duration?: number; fileName?: string; fileSize?: string; silent?: boolean; pinned?: boolean;
}
export interface TmaState {
  convs: Conv[]; messages: Record<string, Msg[]>;
  selected: string[]; seq: number;
}

const C = (id: string, name: string, type: ConvType, initials: string, color: string, extra: Partial<Conv> = {}): Conv => ({
  id, name, type, initials, color, unread: 0, pinned: false, muted: false, archived: false,
  online: false, typing: false, lastSeen: '最近在线', members: type === 'private' ? 2 : 128, ...extra,
});

export const MOCK_CONVS: Conv[] = [
  C('p-lin', '小林', 'private', '林', '#7F6DF2', { unread: 2, pinned: true, online: true, lastSeen: '在线' }),
  C('g-product', '产品小分队', 'group', '产', '#F2994A', { unread: 5, pinned: true, members: 24, announcement: '明天 10 点评审，请提前看方案' }),
  C('ch-design', '设计灵感日报', 'channel', '设', '#0088CC', { unread: 12, members: 48200, subscribed: true, accent: '#0088CC' }),
  C('p-zhe', '阿哲', 'private', '哲', '#2B86FD', { typing: true, online: true, lastSeen: '正在输入…' }),
  C('p-mom', '妈妈', 'private', '妈', '#EB5757', { muted: true, lastSeen: '1 小时前在线' }),
  C('g-run', '晨跑打卡群', 'group', '跑', '#27AE60', { unread: 3, members: 86, announcement: '周六 6:30 湖边集合' }),
  C('ch-tech', '前端技术周刊', 'channel', '前', '#9B51E0', { members: 129000, subscribed: true, accent: '#9B51E0' }),
  C('p-ana', 'Ana', 'private', 'A', '#F2C94C', { online: true, lastSeen: '在线' }),
  C('g-trip', '杭州旅行小队', 'group', '杭', '#00B8D9', { members: 6, announcement: '酒店已订，31 号下午集合' }),
  C('ch-photo', '城市摄影', 'channel', '影', '#E91E63', { unread: 4, members: 8600, subscribed: false, accent: '#E91E63' }),
  C('p-ken', 'Ken', 'private', 'K', '#56CCF2', { lastSeen: '昨天在线' }),
  C('g-study', '六级备考互助', 'group', '六', '#BB6BD9', { muted: true, members: 312, announcement: '每日一篇翻译打卡' }),
];

let n = 0;
const M = (convId: string, from: 'me' | 'peer', text: string, time: string, extra: Partial<Msg> = {}): Msg => ({
  id: `m${++n}`, convId, from, kind: 'text', text, time,
  ...(from === 'me' ? { status: 'read' as MsgStatus } : {}), ...extra,
});

function buildMessages(): Record<string, Msg[]> {
  n = 0;
  const out: Record<string, Msg[]> = {};
  const add = (m: Msg) => { (out[m.convId] ??= []).push(m); };
  // p-lin: full message-type showcase
  add(M('p-lin', 'peer', '系统提示：你们已成为好友', '09:30', { kind: 'system' }));
  add(M('p-lin', 'peer', '在吗？周末天气好像不错', '09:41'));
  add(M('p-lin', 'me', '在的，怎么说？', '09:42'));
  add(M('p-lin', 'peer', '周末去爬山吗？山顶看日出那种', '09:42'));
  add(M('p-lin', 'me', '好啊，几点集合', '09:43', { replyTo: { id: 'm4', sender: '小林', text: '周末去爬山吗？山顶看日出那种' } }));
  add(M('p-lin', 'peer', '转发：日出时间 06:12，记得带外套', '09:44', { forwarded: true }));
  add(M('p-lin', 'peer', '路线图发你了', '09:45', { edited: true }));
  add(M('p-lin', 'peer', '山顶风景', '09:46', { kind: 'image' }));
  add(M('p-lin', 'me', '🎉', '09:47', { kind: 'emoji' }));
  add(M('p-lin', 'peer', 'sticker-wave', '09:48', { kind: 'sticker' }));
  add(M('p-lin', 'peer', '语音消息', '09:49', { kind: 'voice', duration: 12 }));
  add(M('p-lin', 'me', '装备清单.pdf', '09:50', { kind: 'file', fileName: '装备清单.pdf', fileSize: '248 KB' }));
  add(M('p-lin', 'peer', '收到！那周六见', '09:51'));
  // other convs: template threads
  const threads: Record<string, [string, string][]> = {
    'g-product': [['阿哲', '方案我改好了，大家看看'], ['小林', '@我 新版动效参数确认一下'], ['Ana', '评审材料已同步到文档'], ['我', '收到，明天带电脑'], ['Ken', '会议室订好了，3 楼']],
    'ch-design': [['编辑', '今日灵感：液态玻璃导航的 5 种用法'], ['编辑', '弹簧曲线参数速查表更新'], ['编辑', '案例：底部弹层拖拽关闭的手感调校'], ['编辑', '本周精选：聊天界面的微交互合集']],
    'p-zhe': [['阿哲', '那个 bug 修了吗'], ['我', '修了，是变量遮蔽'], ['阿哲', '牛，我这边也在改'], ['阿哲', '等下发你截图']],
    'p-mom': [['妈妈', '记得吃早饭'], ['我', '吃了吃了'], ['妈妈', '天冷加衣服'], ['妈妈', '周末回家吗']],
    'g-run': [['队长', '明天 6:30 集合'], ['小林', '我带水'], ['我', '收到'], ['Ana', '新路线 5 公里，配速友好']],
    'ch-tech': [['编辑', '本周：CSS 滚动驱动动画实战'], ['编辑', 'WAAPI 与弹簧物理的取舍'], ['编辑', 'Playwright 全量矩阵测试指南']],
    'p-ana': [['Ana', 'The prototype feels smooth now'], ['我', 'Thanks! Tuned the spring'], ['Ana', 'Ship it 🚀']],
    'g-trip': [['小林', '酒店订好了'], ['我', '火车票也买了'], ['阿哲', '灵隐记得预约'], ['Ana', '我带相机']],
    'ch-photo': [['编辑', '今日作品：湖边晨雾'], ['编辑', '构图技巧：三分法之外'], ['编辑', '征稿：城市夜色主题']],
    'p-ken': [['Ken', 'Demo link works'], ['我', 'Great, pushing update tonight'], ['Ken', '👍']],
    'g-study': [['群主', '今日翻译打卡开始'], ['小林', '已打卡'], ['我', '马上'], ['Ana', '真题解析更新了']],
  };
  for (const [convId, rows] of Object.entries(threads)) {
    rows.forEach(([sender, text], i) => {
      const me = sender === '我';
      add(M(convId, me ? 'me' : 'peer', text, `0${8 + (i % 2)}:${10 + i * 7}`, me ? {} : { sender }));
    });
  }
  return out;
}

export function mockState(): TmaState {
  return { convs: structuredClone(MOCK_CONVS), messages: buildMessages(), selected: [], seq: n };
}
export const EMOJIS = ['😀', '😂', '🥰', '😎', '🤔', '👍', '❤️', '🔥', '🎉', '👏', '🙏', '💪', '🌸', '☀️', '🌙', '⭐'];
export const STICKERS = ['wave', 'heart', 'star', 'rocket', 'cat', 'coffee', 'check', 'party'];
export const MEMBERS = ['小林', '阿哲', 'Ana', 'Ken', '妈妈', '队长'];
