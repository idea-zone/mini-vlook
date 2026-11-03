# ADR-003 新增 note 主题（第 11 套配色）

> 状态：采纳（用户确认） | 日期：2026-11-03

## Decision

将 VLOOK 2026.10.1 新增的 note 家族移植为 mini-vlook 第 11 套配色：新建 styles/vlook/vlook-30-note.css 并在 switchbutton 注册 mvButtonNote（label「Note 配色」）。

## Context

released 2026.10.1 含 7 家族（fancy/geek/hope/joint/note/solaris/thinking），mini-vlook 现有 10 套中无 note（owl 无对应源）。经 ask_user_question 二选一，用户选择「新增 note 主题」。

## Alternatives

| 方案 | 优点 | 缺点 |
|---|---|---|
| A 新增 note（选定） | 与 released 家族对齐 | 源文件 718KB 需裁剪，注意体积预算 |
| B 暂不新增 | 零成本 | 与 released 家族不对齐 |

## Reason

用户显式决策；note 为 2026.10.1 官方家族，补齐后 6/7 家族直系对齐（owl 保留为历史配色）。

## Impact

- 模块：styles/vlook/vlook-30-note.css（新）、script/theme-load-switchbutton.js（+1 项）、theme.json 版本号。
- 契约：C4（themeColorOptions 项结构）；C1/C3 对 note 同样适用。
- 任务：T007；体积预算 ≤300KB（proposal 性能验收）。

## Source

- 用户答复（ask_user_question，2026-11-03）；released vlook-note-light/dark.css

## Date

2026-11-03
