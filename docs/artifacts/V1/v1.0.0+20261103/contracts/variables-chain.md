# 契约 — 变量链三层覆盖（variables-chain）

> 版本：v1.0.0 | 更新：20261103 | 状态：生效（正式）
>
> 变更记录：
> - 20261103 首次建立（依据勘察 notes P2/P3/P4 差集）
> - 20261103 实现验证通过：theme-check 0/0/0（dangling/missingOfficial/perThemeMissing），运行时探针 22 格颜色变量全解析

## 契约正文

### C1 闭包性质（单一事实源，机器可校验）

设 `Define(L)` 为作用域 L 中「定义的自定义属性名集合」，`Consume(F)` 为文件 F 中 `var(--X)` 引用且未在本文件内定义的名字集合：

1. `Consume(styles/my-theme-config.css) ∪ Consume(styles/my-theme-config-dk.css)` 中属于 VLOOK 层的变量（--v-*、--ac-*、--d-*、--h-*、--tbl-*、--kbd-*、--code-*、--pn-*、--std-*、--bq-*、--img-*、--toc-*、--d-f-c、--v-d-f-c）⊆ `Define(vlook-30-<mode>.css)`（对应 :root 的 light 集与 html[data-theme-mode="dark"] 的 dark 集，成对补齐）。
2. `Consume(styles/theme-conifg.css) ∪ Consume(styles/theme-conifg-dk.css)` ⊆ `Define(my-theme-config.css) ∪ Define(my-theme-config-dk.css) ∪ Define(vlook-30-<mode>.css)`。
3. `Define(官方 daylight) ∪ Define(官方 midnight)` 中全部 `--b3-*` ⊆ `Define(theme-conifg.css) ∪ Define(theme-conifg-dk.css)`。
4. `styles/` 全目录（含 theme.css 自身规则、v-dock-*、v-block-*、custom-*、custom-plugin*）不存在悬空变量：`Consume(任意文件) ⊆ Define(全部文件按作用域合并)`。

校验器：`tools/theme-check.mjs`（exit 0 = 通过）。违反 C1 的变更不得合入。

### C2 成对作用域（P2 修复方式约束）

凡 -lg/-dk 成对语义的变量，必须在 `:root` 定义 light 值并在 `html[data-theme-mode="dark"]` 定义 dark 值（或 `:root` 内 `--X: var(--X-lg)` + dark 块 `--X: var(--X-dk)`）；只出现单侧视为违反 C1。

### C3 配色值一致性（抽样契约）

同步后每个配色文件满足：对映射表内变量 N，`value(vlook-30-N, 作用域) === value(源文件对应变量, 对应侧)`（字符串精确相等；允许仅大小写/空白的归一化差异）。抽样不少于每文件 10 个变量，含 --ac-t1/t2、--pn-c、背景/前景、6 强调色。

### C4 接口稳定性

- `script/theme-load-switchbutton.js` 的 `themeColorOptions` 数组为对外接口：每项含 `id/label/styleId/href/mode`，styleId 前缀 `theme-color-style-MiniVook-`，href 指向 `styles/vlook/vlook-30-*.css`。
- `window.theme.config` 仅允许白名单键（`mvButton*` 与后续显式登记键），禁止混入 API 响应字段（code/msg/data）。
