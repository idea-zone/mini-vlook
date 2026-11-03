# SDD 规范入口（mini-vlook 主题）

本目录是 AEN SDD 工作流的知识资产入口。当前会话（2026-11-03）按照 `.aen/standards/sdd-structure.md` 建立。

## 目录职责

- `docs/sources/`：原始输入（用户需求原文等，SOURCE 级，只读优先）
- `docs/notes/`：过程认知（勘察记录、分析结论，默认 ≤ ANALYZED 级）
- `docs/artifacts/`：已确认成果（版本化快照，≥ VERIFIED 级才可进入）
  - `spec_index.md`：跨版本索引（每次版本目录创建/状态变更后由执行 Agent 自动追加）
  - `V{MAJOR}/v{M}.{m}.{p}+{yyyyMMdd}/`：版本目录（proposal / design / tasks 三件套 + 同级 `contracts/`、`adrs/`）

## 首个版本

- `V1/v1.0.0+20261103/`：mini-vlook 主题修复与配色更新（配置加载链修复、变量链修复、官方缺失 --b3-* 补充、VLOOK 2026.10.1 配色同步、新增 note 主题）
- 版本关系：Previous 无（首版）；Current v1.0.0+20261103；详见该版本目录内 proposal.md。

## 相关规范

- `.aen/standards/sdd-structure.md`（目录与版本化规范）
- `.aen/standards/sdd-documents.md`（文档字段规范）
- 根目录 `AGENTS.md`（仓库规则与 SDD Workflow Rules）
