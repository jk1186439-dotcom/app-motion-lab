# Messenger 模块 E2E 报告

| 项 | 结果 | 证据 |
|---|---|---|
| 会话列表+分类 | 通过 | 12 会话，频道3/群组4 筛选正确 |
| 私聊发送+双勾+未读清零 | 通过 | 消息 12->增加，已读双勾出现，badge 清零 |
| 左滑回复56px | 通过 | reply bar 出现，发送后引用块增加 |
| 长按菜单 | 通过 | 150ms 菜单出现，置顶栏出现，删除后消息-1 |
| 贴纸+大emoji | 通过 | 贴纸 1->2，大emoji 72px |
| 语音条 | 通过 | 进度推进到 0:01 / 0:12 |
| 频道只读+订阅 | 通过 | 无输入栏，订阅状态切换 |
| 群组+@提及 | 通过 | 可发送，mention 高亮元素存在 |
| 底部Tab | 通过 | 指示器 250ms 且位移变化，Contacts/Settings 可达 |
| 玻璃导航 | 通过 | backdrop-filter=blur(20px) saturate(1.8) |
| reduced-motion | 通过 | 转场时长降级为 1ms |
| 375px | 通过 | overflow=0，发送钮 44x44 |
| 路由恢复+静默发送+emoji面板 | 通过 | 刷新恢复 Ana，emoji 插入，长按静默发送带🔕 |
| 其他App回归 | 通过 | chat 发送/music 播放/settings 加载正常 |
| 长按容差+菜单焦点 | 通过 | 移24px取消/移5px触发，首项聚焦，方向键移动，Esc关闭焦点归还，aria-label=Ana，08:24，Ship it 🚀 |
| 滚动关菜单+层级 | 通过 | scroll 关闭菜单，overscroll=contain isolation=isolate composer z=20 |
| 左滑速度门 | 通过 | 慢拖-70px不触发，快滑-72px触发回复 |
