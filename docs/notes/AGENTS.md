<!-- aen:begin -->
# SDD Notes Rules

- 目录保存过程认知：调研、方案比较、实验、问题与风险分析、临时决策、未确认设计。
- 目录名用 `yyyyMMdd_主题分类_活动摘要/`；文件名用 `类别_主要内容摘要_yyyyMMdd_HHmmss.md`，避免 test、tmp、new、misc 这类低信息量命名。
- 每个文档开头写「文档摘要」块：用途、当前状态（草稿/调研中/已验证/已决策/已归档）、变更信息、200 字以内摘要，随后给 10～15 条每条不超过 30 字的核心列表。
- 本次新增或修订的条目标注 `[新增 yyyyMMdd]`、`[修订 yyyyMMdd]`；无变化不强行标注。
- Notes 不是交付物：结论经验证后晋升到 `docs/artifacts/`，并在原 Note 保留引用。
- 实验与原型必须可复现：写明目标、输入、命令、输出与结论。
- 不写入密钥、生产数据导出与个人敏感信息。
- 活动化：`docs/notes/` 的每次活动对应一类软件工程活动（活动词表：需求分析 / 概要设计 / 详细设计 / 任务拆解 / 技术预研 / 代码走读 / 功能测试 / 部署处理 / 评审，可扩展登记）；只有实际发生的活动才建活动文件夹，不为凑数。
- 活动五件套：活动文件夹按「简报 / 方法 / 产物 / 证据 / 结论」组织（短活动可裁剪为简报 + 产物 + 结论三件）；结论必须含「回写清单」节（验证结果 + 更新 proposal/design/tasks/adrs 的映射执行记录）。
- 回写铁律：活动结论经评审（≥VERIFIED）后才按回写清单更新 artifacts；当前版本为草稿时版本内直接回写，已正式发布时新建版本目录并配套 ADR 与 spec_index 行；禁止直接在 artifacts 生成文档再补 notes。
- 活动配套：每类活动有对应 skill（sdd-requirements / sdd-architecture / sdd-design / sdd-task-decomposition / sdd-tech-spike / sdd-code-review / sdd-test / sdd-deploy / sdd-review）承载活动卡（触发/SOP/产物骨架/验证/回写映射），执行时优先调用。
- 归档：已完成的任务文件夹（结论已晋升 `docs/artifacts/` 或已落库为规范/教程/交付物）移入 `docs/notes/archive/`；归档区只读，不继续编辑、不反向晋升；归档保留原文件夹命名与引用，便于检索与追溯。
<!-- aen:end -->
