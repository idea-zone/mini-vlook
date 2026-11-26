# ADR067 — GitHub Style Alert 外观

状态为采纳，实施与代表场景已验证。

2026-11-26，[ADR071](071-引述外观与宽度.md) 更新枚举、默认值及旧式 Alert 的归属。

## Decision

在内容样式设置中增加 GitHub Style Alert 分组。引述块与提示块各有主题默认、简约、扁平、扁平_up、强调五档，各自实时预览并保存。

## Context

思源支持普通引述与原生提示。mini-vlook 还可通过 `custom-bqstyle` 为引述设置 GitHub Alert 分类。旧提示块偏好包含主题、柔和填充与标题分区。

## Alternatives

| 方案 | 影响 |
| --- | --- |
| 两组全局偏好 | 引述与原生提示可独立选择，沿用已部署的内容设置 |
| 单组全局偏好 | 一次应用到两类内容，两者只能共用一个档位 |

## Reason

两组独立偏好支持同一文档中引述与提示的不同用途。预览复用正文样式，分类色沿用当前配色。无标题的引述以粗侧线强调，原生及旧式提示标题采用独立色带。

## Impact

关联 MV-BUG-0046 / C87 / T51。沿用配置版本 1，新增 `quote` 并扩展 `alert`。旧 `soft`、`split` 分别映射至扁平_up 和强调。引述设置覆盖普通引述和带 `custom-bqstyle` 的引述。提示设置覆盖原生提示。设置只写主题偏好。

## Source

用户文字与附图（SOURCE）、[VLOOK 指南](https://madmaxchow.github.io/VLOOK/guide2.html#github-style-alert)及[自动与真实界面验收](../../../../notes/20261125_功能测试_GitHubStyleAlert/README.md)（VERIFIED）。

## Date

2026-11-25。
