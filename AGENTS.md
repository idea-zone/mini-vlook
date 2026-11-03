<!-- aen:begin -->
# Repository Rules

- 修改前先阅读相关代码和测试。
- 行为变更必须更新测试。
- 完成时报告实际执行的验证命令。

# SDD Workflow Rules

- `docs/sdd/` 是规范入口：开始复杂任务前先读它，再读 `docs/artifacts/spec_index.md`（版本索引）、当前版本 Artifact（proposal/design/tasks 及其 `contracts/`、`adrs/`）、必要 Notes 与 Sources，最后才读代码。
- 知识资产按 `docs/sources/`（原始输入）→ `docs/notes/`（过程认知）→ `docs/artifacts/`（已确认成果）单向流转，不反向写回；契约与决策作为版本快照存放在版本目录内（与 proposal/design/tasks 同级的 `contracts/`、`adrs/`）。
- 每次版本目录创建或状态变更（草稿/正式/废弃）后，自动在 `docs/artifacts/spec_index.md` 追加或更新一行（版本号、日期、重要变更内容、状态、文件路径），并刷新「最新版文档入口」与「ADR 汇总」；由执行变更的 Agent 完成，无需人工手动维护；变更内容一行简述，禁止流水账与大段摘录。
- `docs/` 只放知识资产；源码、测试、迁移脚本和可执行文件放项目源码目录。
- 未验证的内容不得写入 `docs/artifacts/`，也不得表述为事实、最终设计或用户决策。
- 信息不足时停下询问，不猜测、不补全、不假设用户已同意；必须保留时用「待确认 / 假设 / 推测 / 风险 / 未知」显式标注。
- 区分信息等级：SOURCE → OBSERVED → ANALYZED → VERIFIED → DECIDED → ARTIFACT，引用时说明当前等级与来源。
- 两层 Spec：顶层 Spec（稳定：proposal、契约、ADR，位于版本目录内）与底层 Spec（易变：详细设计、任务明细）分层维护；底层 Spec 验证稳定后灰度晋升为顶层 Spec，晋升沿用信息等级，未验证内容不得直接进入顶层。
- 重要决策写成版本目录内 `adrs/NNN-<主题>.md` 独立文件（七项字段 + 状态 + 影响清单）；实现期发现规范或接口缺陷必须写 ADR 并同步契约与任务验收标准，禁止只在代码层打补丁。
- 只有具备实际信息价值时才建文档；不为凑目录生成空壳文件。
- 本模块与 `workspace` 模块互斥：`workspace` 使用根级 `sources/ notes/ artifacts/` 并禁止 `docs/`，两者不得出现在同一 profile；选型裁决见 `sdd-structure.md` 的互斥裁决矩阵。
<!-- aen:end -->
