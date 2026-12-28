# Contributing

## 新增 App 类型
1. `src/apps/<id>/index.ts` 导出默认模块 `{ mount(container, ctx) }`，返回 destroy 清理定时器/RAF/监听。
2. `src/apps/registry.ts` 注册元数据：id/name/description/accent/icon/defaultScreen/screens/tags/gestures/effects/testHints/load。
3. 至少 3 页面、1 核心手势（带按钮/键盘替代）、1 状态变化（ctx.onState 上报）、1 动效反馈、1 个 data-testid 断言点。
4. 在 `src/tests/e2e/apps.spec.ts` 增加核心交互用例。

## 新增动效
放 `src/motion/`，参数进 `tokens.ts`，必须响应 reduced-motion，动画优先 transform/opacity。

## 提交 PR
说明改动、测试结果（typecheck/unit/e2e）、可访问性与性能影响。不引入后端、品牌素材、外部资源、大型框架。
