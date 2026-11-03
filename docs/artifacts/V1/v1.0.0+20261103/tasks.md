# Tasks — mini-vlook 主题修复与配色更新（v1.0.0+20261103）

> 状态：草稿（随实现更新状态字段） | 责任人：bug320（Agent 执行） | 评审日期：未评审 | 来源引用：proposal.md、design.md | 适用范围：本版本全部实施与验证任务

## 任务索引

| ID | 任务 | 依赖 | 执行方式 | 状态 |
|---|---|---|---|---|
| T001 | 配置加载链修复（P1） | 无 | 可执行 | DONE（regress pass=true，配置自愈验证） |
| T002 | vlook-30 变量链补洞（P2/P3，10 文件） | T004 工具先行可并行 | 可并行 | DONE（dangling 9→0，perTheme 326→0） |
| T003 | theme-conifg 补齐官方 --b3-*（P4/P5） | 无 | 可并行 | DONE（missingOfficial 100→0） |
| T004 | tools/theme-check.mjs 静态校验器 | 无 | 可执行 | DONE（0/0/0 exit 0） |
| T005 | tools/palette-sync.mjs + 映射表落地 | T004 | 串行 | DONE（fill/sync/derive-note 三阶段） |
| T006 | 9 套配色同步执行（6 released + 3 定制构建；owl 不动） | T002、T005 | 串行 | DONE（204-220 值/主题 + C3 抽样 9/9 PASS） |
| T007 | note 主题移植 + switchbutton 注册（ADR-003） | T002、T005 | 可并行 | DONE（260.6KB，抽样 10/10，工具栏可见） |
| T008 | CDP 断言脚本 + bug320 基线测试（亮/暗 × 四区域） | T001-T004 | 串行 | DONE（smoke/ui/blocks/settings 命令） |
| T009 | 全矩阵测试（11 配色 × 亮/暗）+ 截图证据 + 回归（重启恢复） | T006、T007、T008 | 串行 | DONE（22 格探针 0 未解析，regress pass，24+ 张截图） |
| T010 | theme.json 3.7.3 + README 变更记录 + spec_index 转正式 | T009 | 串行 | DONE（3.7.3 已写入，spec_index 随本行更新） |
| T011 | 复查轮：工具缺陷修复（R1-R7）+ 全量验证 + 重测 | T010 | 串行 | DONE（见 notes 复查轮记录；全量 verify 10/10、矩阵 22 格 exit 0、regress pass） |

状态注记规则：实现完成后把 TODO 更新为 DONE 并在「验证标准」后补实测命令与结果摘要；BLOCKED 必须注明阻塞条件。

## 依赖图

```mermaid
flowchart LR
    T001 --> T008
    T002 --> T006
    T002 --> T007
    T003 --> T008
    T004 --> T005
    T004 --> T008
    T005 --> T006
    T005 --> T007
    T006 --> T009
    T007 --> T009
    T008 --> T009
    T009 --> T010
```

## 执行阶段表

| 阶段 | 任务 | 并行度 | 预估时长 | 说明 |
|---|---|---|---|---|
| P1 规范 | specs 建立（本目录） | - | - | 已完成（草稿） |
| P2 基础 | T001、T003、T004 | 3 | 40min | 相互独立，可并行 |
| P3 工具 | T005 | 1 | 40min | 依赖 T004 |
| P4 应用 | T002、T006、T007 | 2（T002→T006 串行；T007 并行） | 60min | 主体代码变更 |
| P5 验证 | T008、T009 | 1 | 60min | CDP 需完全权限批准 |
| P6 收尾 | T010 | 1 | 15min | 文档与版本推进 |

## 任务明细

### T001 配置加载链修复（P1）

- 描述：`script/api.js` `获取文件Savor` 增加 code 校验；`script/theme-load-by-config.js` 载入后清洗配置（白名单 `mvButton*`），首启自愈重写 `/data/snippets/MiniVlook.config.json`。
- 前置：无。输入：api.js:70-89、theme-load-by-config.js:49-89。输出：修复后脚本。
- 验证标准： getFile 返回 {code:404} 时回调收到 null；损坏配置载入后被清洗并在 200ms 内写回干净 JSON（仅白名单键）；切换 Fancy → 重载 UI → Fancy 恢复。
- 状态：TODO

### T002 vlook-30 变量链补洞（P2/P3）

- 描述：10 个 vlook-30 文件补 `--tbl-h-bd/-lg/-dk`、`--tbl-td-bg/-lg/-dk`、`--h-box-shadow/-lg/-dk`（x-aurora 仅缺 light）、`--v-f-fm-title(-local)`→`--v-f-fm-h`、`--v-f-fm-subtitle(-local)`→`--v-f-fm-stt`、`--d-f-c`、`--v-d-f-c`（:root 与 dark 块各置值）；x-bug320 补 `--h-box-shadow-lg`。
- 前置：T005 值表（或先以 v27 语义占位，T006 覆盖）。
- 验证标准：theme-check 对 10 文件 0 缺口；`v-block-para-heading.css` 消费点 computed border-top-width=5px。
- 状态：TODO

### T003 官方 --b3-* 补齐（P4/P5）

- 描述：theme-conifg.css 与 theme-conifg-dk.css 补 mindmap 20 变量、`--b3-pdf-background1..7-light/-dark`（映射 --m-ac-*）、`--b3-pdf-selection-dark`、`--b3-protyle-inline-u-color`、`--b3-theme-on-surface-lighter`、`--b3-font-family-kbd/-default/-emoji-reset`；删除 `:81` 死代码与 `:204-205` 重复；修 `my-theme-config.css:288` 笔误。
- 前置：无。验证标准：theme-check 官方覆盖集 0 缺口（light+dark）。
- 状态：TODO

### T004 tools/theme-check.mjs

- 描述：静态校验器：①解析三层文件 var() 引用闭包 ②比对官方 daylight/midnight --b3-* 覆盖集 ③悬空变量扫描（styles/ 全目录）。exit 0/1，输出缺口清单。
- 验证标准：对当前（修复前）代码运行输出已知缺口（P2/P3/P4），修复后输出 0 缺口。
- 状态：TODO

### T005 tools/palette-sync.mjs

- 描述：解析 released light/dark 与定制构建 → 变量值表 → 按映射表（design「旧→新映射表」）写回 vlook-30 对应作用域；写前备份 tools/.backup/；输出同步/忽略清单。
- 验证标准：单主题 dry-run 输出变更值清单；抽样 6 强调色与源一致。
- 状态：TODO

### T006 配色同步执行

- 描述：fancy/geek/hope/joint/solaris/thinking ← released 各自 light+dark；x-bug320/x-aurora/x-frost ← 定制构建；owl 跳过（无源，ADR-001）。
- 验证标准：11 文件 theme-check 0 缺口；每文件同步清单留档 notes/evidence。
- 状态：TODO

### T007 note 主题移植（ADR-003）

- 描述：以 vlook-30 现有结构为骨架生成 `styles/vlook/vlook-30-note.css`（值 ← released vlook-note-light/dark 经映射）；switchbutton 增 `mvButtonNote`（label "Note 配色"）。
- 验证标准：按钮出现且可切换；文件 ≤300KB；theme-check 0 缺口。
- 状态：TODO

### T008 CDP 基线测试

- 描述：无头 Edge `--remote-debugging-port` 后台任务 + Node CDP 脚本（tools/cdp-test.mjs）：bug320 配色 × 亮/暗 × 四区域断言 + 官方变量探针。
- 验证标准：断言全通过；探针 0 未解析；截图存档。
- 状态：TODO

### T009 全矩阵测试 + 回归

- 描述：11 配色 × 亮/暗执行 T008 断言集；重载回归验证 T001。
- 验证标准：22 格全通过或问题清单清零；证据索引完整。
- 状态：TODO

### T010 收尾

- 描述：theme.json → 3.7.3；README 变更记录；spec_index 行转「正式」。
- 验证标准：spec_index 状态与文件一致；README 含变更摘要。
- 状态：TODO
