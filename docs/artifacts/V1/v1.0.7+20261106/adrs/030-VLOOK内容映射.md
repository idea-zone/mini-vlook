# ADR030 — VLOOK内容映射

状态：采纳；VERIFIED限已执行范围。整版仍草稿，2026-11-07，Codex。

## Decision
复用现有来源变量，增加仅正文范围的vlook-content.css；原生页签按实际DOM映射，Alert采用流式标题背景。配置UI与导出插件不在本轮实现范围。

## Context
MV-BUG-0046：早期原型引用不存在字体token、遗漏spellcheck=false，页签选择器与实际结构不符。静态字符串断言无法证明渲染。

## Alternatives
复制Typora选择器不能命中思源结构；修改宿主DOM会扩大编辑行为影响。采用现有变量和原生内容块选择器。

## Reason
本机2026.10.1官方源码、真实DOM和截图可交叉核对。保留宿主编辑/布局，将外观迁移与发布插件能力分开。

## Impact
C45、T5、MV-BUG-0046；theme.css、styles/vlook-content.css、tools/tests/vlook-content.test.mjs。无JS/配置存储结构变更。取消import可回退内容层。真实卡片/表格/纹理与全配色内容视觉未验证，不能视为整版放行。

## Source
用户批准迁移计划（SOURCE）；[分析与证据](../../../../notes/20261107_VLOOK样式迁移/README.md)；54/54回归及56文件检查通过，CU代表截图，61563新入口浅色复核。

## Date
2026-11-07。
