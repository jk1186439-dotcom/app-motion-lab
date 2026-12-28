# AppMotion Lab · 应用交互动效实验室

在浏览器里模拟主流 App 的高频交互与动态效果：选一个 App 类型，进入模拟设备，真实点击、拖拽、滑动、触发。

在线演示：https://jk1186439-dotcom.github.io/app-motion-lab/

![桌面端](docs/screenshot-desktop.png)

![移动端](docs/screenshot-mobile.png)

## 17 类 App

聊天、Messenger（高保真 IM 复刻，UI/UX study, not affiliated with Telegram）、社交动态、短视频、音乐播放器、电商、外卖、地图、支付银行、健身、天气、新闻、日历、笔记、相册、邮件、设置。每类 ≥3 页面、核心手势（均有按钮/键盘替代）、真实状态变化、动效反馈，状态经 localStorage 持久化。

## 功能亮点

- 壳层 + 注册表 + 动态 import 按需加载，切换时 destroy 清理定时器/RAF/监听，加载骨架与错误卡重试
- 共享动效库：转场、共享元素（FLIP）、底部弹层（拖拽关闭+焦点陷阱）、Toast（可撤销）、骨架屏、Ripple、下拉刷新、滑动操作、长按菜单、拖拽惯性、弹簧、轮播吸附、视差、数字滚动、Badge 弹跳、Confetti、脉冲、波形、成功勾选、卡片翻转、进度环、图表绘制、液态玻璃光斑、主题 morph
- 主题 dark/light/glass，动效速度 0.5/1/1.5x，减少动态效果开关，Web Audio 合成音效，重置当前 App，复制状态链接
- Hash 路由恢复状态：`#/?app=chat&screen=conversation&theme=glass&motion=1`
- 低帧率自动 eco 降级；localStorage 不可用降级内存；无后端、无品牌素材、无外部资源

## 本地运行

```bash
npm install
npm run dev
```

## 测试

```bash
npm run typecheck
npm run test        # Vitest 单元测试
npm run build
npm run test:e2e    # Playwright 全 16 类核心交互（需先 build，preview 自动启动）
```

## 部署

GitHub Pages：Vite `base: '/app-motion-lab/'`，hash 路由避免刷新 404。`.github/workflows/deploy.yml` 提供 Actions 构建部署；也可将 `dist/` 推到 `gh-pages` 分支。

## 目录结构

```
src/shell 壳层逻辑在 src/main.ts；src/apps/registry.ts 注册表，src/apps/{id}/ 各 App 模块
src/motion 动效库；src/lib 存储/路由/音频/DOM；src/styles 设计令牌与组件；src/tests 单元+E2E
```

## 新增 App 类型

在 `src/apps/<id>/index.ts` 导出 `{ mount(container, ctx) { return destroy } }`，在 `registry.ts` 加一条元数据（screens/gestures/effects/load），壳层自动出现入口。ctx 提供 storage/feedback/motion/onState/setScreen/setTheme。

## License

MIT
