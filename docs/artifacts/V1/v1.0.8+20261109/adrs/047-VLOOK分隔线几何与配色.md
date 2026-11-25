# ADR047 — VLOOK 分隔线几何与配色

状态：采纳，自动及所见范围 VERIFIED，真实扩展待验证；版本草稿保持。

## Decision

在内容适配层统一编辑器 .hr 和阅读预览 hr 的上下 8px margin、0 padding，移除旧 top:13px 与宿主内层占位。复用既有 mini-vlook-mode 保留各配色线形，默认正文色 10% alpha，悬停使用 --a-o-c。

## Context

用户反馈分隔线上下内容间隔过大。旧主题绘制线条时仍叠加宿主 min-height 与外层 padding。用户选择保留各配色原版差异，Owl 接受 2px 实线回退。

## Alternatives

统一所有配色线形不符合批准方案；仅减少外层 padding 仍残留内层最小高度。Typora 连续分隔线多栏规则依赖另一套文档结构，不迁移。

## Reason

132 组自动样式组合通过，Bug320 高度 2px、上下 margin 各 8px，完整回归 82/82。60414 真实 Bug320 明暗及五种代表配色、选中和原生块菜单已观察，减少占位与保留变体可以同时成立。

## Impact

MV-BUG-0054/C67/T27；styles/v-block-inline-style.css、styles/vlook-content.css 和管理浏览器回归。不新增 API、配置、监听器或数据迁移，不改变其他正文块间距。回退时撤销内容层 HR 规则并恢复旧绘制段。真实阅读预览、连续/嵌套线及实际拖放仍待验证，缺陷不整体关闭。

## Source

[需求和本地 VLOOK 参考](../../../../sources/20261112_VLOOK分隔线/需求.md)为 SOURCE/DECIDED；[本轮命令、截图和限制](../../../../notes/20261112_VLOOK分隔线/README.md)为限定范围 VERIFIED。

## Date

2026-11-12，Codex。
