# ADR032 — Dock分隔线滚动边界

状态：采纳，仅本次已执行范围VERIFIED；整版仍草稿。

## Decision

将分隔线after高度设为auto，由已有上下inset约束，继承宿主横线的1px规则。回归夹具补宿主真实100%高度，审计同时检查底端边界。

## Context

用户报告Dock滚动时内容覆盖顶栏。49171真实页面复现外层scrollTop=42；0033原偏移排除没有清除宿主height:100%，after超出热区并撑大祖先滚动。

## Alternatives

提高整个toolbar的z-index会影响融合页签绘制；禁止所有内容滚动会影响原生编辑和插件。直接约束装饰线尺寸即可修复本轮可重复因果。

## Reason

修复前新增测试失败，修改后专项2/2及完整60/60通过；真实滚轮复验外层scrollHeight=clientHeight=768，右Dock top=42，配色菜单可操作。

## Impact

C48/T8、MV-BUG-0033；修改v-dock-shell.css、appearance夹具/测试、ui-audit。无JS运行时行为、数据或配置变更。0033历史125%/完整矩阵仍待验证。

## Source

用户截图与反馈SOURCE；[复现、截图、命令及限制](../../../../notes/20261109_Dock滚动顶部保护/README.md)OBSERVED/本次范围VERIFIED。

## Date

2026-11-09，Codex。
