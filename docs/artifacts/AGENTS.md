<!-- aen:begin -->
# SDD Artifacts Rules

- 目录只保存已确认事实、已验证结论、最终设计、交付内容与验证过的流程。
- 版本目录格式 `V{MAJOR}/v{MAJOR}.{MINOR}.{PATCH}+{yyyyMMdd}`；SemVer 语义照常，日期只是标识，不参与版本号语义。
- 已形成的版本不可覆盖：设计变化时新建版本目录，旧版本保持可读可追溯。
- 每个版本至少含 `proposal.md`、`design.md`、`tasks.md`；与三件套同级的可增设 `contracts/`（本版本生效契约：数据模型/接口签名/消息格式）、`adrs/`（本版本采纳的决策）与 `tasks/`（大任务拆分，由 `tasks.md` 承担索引与依赖入口）。
- `contracts/` 契约文件以版本头开头（`> 版本：v{MAJOR}.{MINOR}.{PATCH} | 更新：{yyyyMMdd} | 状态：生效/已取代`）并保留变更记录；契约变更必须配套 ADR，禁止无记录改写。
- `adrs/` 追加式编号 `NNN-<主题>.md`：七项字段（Decision/Context/Alternatives/Reason/Impact/Source/Date）+ 状态 + 影响清单；历史 ADR 不得改写，被取代用状态标注；实现期发现规范或接口缺陷必须写 ADR 并同步契约与任务验收标准，禁止只在代码层打补丁。
- `docs/artifacts/spec_index.md` 为跨版本索引：每次版本目录创建或状态变更（草稿/正式/废弃）后自动追加/更新一行（版本号、日期、重要变更内容、状态、文件路径），并刷新「最新版文档入口」与「ADR 汇总」；变更内容一行简述，禁止流水账与大段摘录；由执行变更的 Agent 完成，无需人工手动维护。
- 每个新版本写明 Previous、Current、Change Summary、Reason、Impact。
- 每份产物写明标题、状态、责任人、评审日期、来源引用与适用范围；不保留 AI 草稿与与最终版矛盾的内容。
- 发布前确认脱敏、链接可达、引用一致、过期声明清楚；发布时同步更新 spec_index.md 对应行状态。
<!-- aen:end -->
